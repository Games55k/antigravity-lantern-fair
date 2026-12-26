// Strictly READ-ONLY SQLite context & cache-hit telemetry reader for Antigravity Desktop.
// HARD INVARIANT: Opens conversations/*.db ONLY with { readOnly: true } + PRAGMA query_only = ON.
// Never executes any SQL write or DDL, and never touches host state.vscdb.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Telemetry } from '../shared/types.ts';
import { decodeFields, fieldNumber, nestedFields, fieldString } from './protobuf-lite.ts';

let DatabaseSync: typeof import('node:sqlite').DatabaseSync | null = null;
try {
  const mod =
    (typeof process.getBuiltinModule === 'function' && process.getBuiltinModule('node:sqlite')) ||
    createRequire(import.meta.url)('node:sqlite');
  DatabaseSync = mod?.DatabaseSync || null;
} catch {
  DatabaseSync = null;
}

const DB_NAME_RE = /^[\w-]+\.db$/;
const parseCache = new Map<string, { cacheKey: string; value: Telemetry }>();

function emptyTelemetry(conversationId = ''): Telemetry {
  return { conversationId, contextPct: 0, cacheHitPct: null, maxTokens: 0, latestRequestId: '' };
}

export function isSqliteAvailable() {
  return typeof DatabaseSync === 'function';
}

function resolveConversationsDir(env = process.env) {
  const base = env.ANTIGRAVITY_DATA_DIR
    ? path.resolve(env.ANTIGRAVITY_DATA_DIR)
    : path.join(os.homedir(), '.gemini', 'antigravity');
  return path.join(base, 'conversations');
}

function decodeLatestGenMeta(bytes: Uint8Array, needContext = true, needGeneration = true) {
  const gen = decodeFields(bytes);
  const chat = nestedFields(gen, 1);

  let cacheHitPct = null;
  let requestId = '';
  if (needGeneration) {
    const usage = nestedFields(chat, 4);
    const inputTokens = fieldNumber(usage, 2);
    const cacheReadTokens = fieldNumber(usage, 5);
    const totalInput = inputTokens + cacheReadTokens;
    cacheHitPct = totalInput > 0 ? Number(((cacheReadTokens / totalInput) * 100).toFixed(1)) : null;

    for (const rawEntry of chat.get(20) || []) {
      if (typeof rawEntry === 'number') continue;
      const entry = decodeFields(rawEntry);
      if (fieldString(entry, 1) === 'request_id') {
        requestId = fieldString(entry, 2);
        break;
      }
    }
  }

  let maxTokens = 0;
  let contextPct = null;
  if (needContext) {
    const start = nestedFields(chat, 9);
    const context = nestedFields(start, 10);
    const usedTokens = fieldNumber(context, 1);
    maxTokens = fieldNumber(context, 4);
    contextPct =
      maxTokens > 0
        ? Math.max(0, Math.min(100, Number(((usedTokens / maxTokens) * 100).toFixed(1))))
        : null;
  }

  return {
    requestId,
    maxTokens,
    contextPct,
    cacheHitPct,
  };
}

function readConversationTelemetry(dbPath: string, conversationId: string): Telemetry | null {
  if (!DatabaseSync || !dbPath) return null;
  let stat;
  try {
    stat = fs.statSync(dbPath);
  } catch {
    return null;
  }
  // Check WAL mtime too so live updates are picked up immediately
  let walMtime = 0;
  try {
    walMtime = fs.statSync(`${dbPath}-wal`).mtimeMs;
  } catch {}
  const cacheKey = `${stat.mtimeMs}:${stat.size}:${walMtime}`;
  const cached = parseCache.get(dbPath);
  if (cached && cached.cacheKey === cacheKey) return cached.value;

  let db = null;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    db.exec('PRAGMA query_only = ON');

    let rows;
    try {
      rows = db.prepare('SELECT data FROM gen_metadata ORDER BY idx DESC LIMIT 12').all();
    } catch (err) {
      if (err instanceof Error && /no such table/i.test(err.message)) {
        const empty = emptyTelemetry(conversationId);
        parseCache.set(dbPath, { cacheKey, value: empty });
        return empty;
      }
      throw err;
    }

    let latestContext = null;
    let latestGeneration = null;

    for (const row of rows) {
      try {
        if (!(row.data instanceof Uint8Array)) continue;
        const meta = decodeLatestGenMeta(row.data, latestContext === null, !latestGeneration);
        // A new generation may already have its ID but not its usage. Never
        // attribute a previous request's cache hit to the new generation.
        if (!latestGeneration && (meta.requestId || meta.cacheHitPct !== null)) {
          latestGeneration = meta;
        }
        if (latestContext === null && meta.contextPct !== null) {
          latestContext = {
            contextPct: meta.contextPct,
            maxTokens: meta.maxTokens,
          };
        }
        if (latestContext && latestGeneration) break;
      } catch {
        // Ignore partially written record
      }
    }

    const result = {
      conversationId,
      contextPct: latestContext ? latestContext.contextPct : 0,
      maxTokens: latestContext ? latestContext.maxTokens : 0,
      cacheHitPct: latestGeneration?.cacheHitPct ?? null,
      latestRequestId: latestGeneration?.requestId ?? '',
    };
    if (parseCache.size > 128) parseCache.clear();
    parseCache.set(dbPath, { cacheKey, value: result });
    return result;
  } catch {
    return null;
  } finally {
    try { db?.close?.(); } catch {}
  }
}

/**
 * An explicit conversation is authoritative, even before its DB exists.
 * Only unbound callers such as --status may opt into the latest DB.
 */
export function readActiveTelemetry({
  conversationId = '', conversationsDir = resolveConversationsDir(), allowLatest = true,
} = {}): Telemetry & { available: boolean } {
  const available = isSqliteAvailable();
  const id = typeof conversationId === 'string' && /^[\w-]+$/.test(conversationId) ? conversationId : '';
  if (!available || conversationId || !allowLatest) {
    const direct = available && id ? readConversationTelemetry(path.join(conversationsDir, `${id}.db`), id) : null;
    return { available, ...(direct ?? emptyTelemetry(id)) };
  }

  // Otherwise pick the most recently active conversation DB (checking both .db and -wal mtime)
  let entries = [];
  try {
    entries = fs
      .readdirSync(conversationsDir)
      .filter((name) => DB_NAME_RE.test(name))
      .map((name) => {
        const full = path.join(conversationsDir, name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs;
          try {
            const walMs = fs.statSync(`${full}-wal`).mtimeMs;
            if (walMs > mtimeMs) mtimeMs = walMs;
          } catch {}
        } catch {}
        return { name, full, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch {
    return { available, ...emptyTelemetry() };
  }

  for (const item of entries.slice(0, 5)) {
    const id = item.name.slice(0, -3);
    const data = readConversationTelemetry(item.full, id);
    if (data) return { available: true, ...data };
  }

  return { available, ...emptyTelemetry() };
}
