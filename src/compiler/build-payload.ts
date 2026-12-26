// Compiles the paintings, street, garland, CSS and renderer into a single
// self-contained, zero-CDN CDP evaluation payload with idempotent hash reuse and clean teardown.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ASSETS } from '../shared/assets.ts';
import type { Config } from '../shared/config.ts';
import { mountPage, readActiveConversation, runPageCommand, teardownPage } from './page-bridge.ts';
import type { MountRequest, PageCommand, Telemetry } from '../shared/types.ts';
import { ROOT_DIR } from '../node-runtime.ts';

const RUNTIME_DIR = path.join(ROOT_DIR, 'src', 'runtime');
const CSS_PATH = path.join(RUNTIME_DIR, 'composer-skin.css');
const RUNTIME_PATH = path.join(RUNTIME_DIR, 'lantern-composer.js');
const ASSET_RE = new RegExp('/src/runtime/(' + ASSETS.map(file => file.replace('.', '\\.')).join('|') + ')', 'g');

type Payload = { expression: string; codeHash: string; assetHash: string };
type Sources = { stamp: string; runtimeCode: string; cssJson: string; assetHash: string };

const assetCache = new Map<string, { stamp: string; uri: string }>();
let sourceCache: Sources | null = null;
const hashCache = new Map<string, string>();
const exprCache = new Map<string, Payload>();

function fileStamp(filePath: string) {
  const s = fs.statSync(filePath);
  return `${s.mtimeMs}:${s.size}`;
}

function loadSources(): Sources {
  const stamps = [fileStamp(CSS_PATH), fileStamp(RUNTIME_PATH)];
  for (const file of ASSETS) stamps.push(fileStamp(path.join(RUNTIME_DIR, file)));
  const stamp = stamps.join('|');
  if (sourceCache && sourceCache.stamp === stamp) return sourceCache;

  const dataUri = (file: string) => {
    const full = path.join(RUNTIME_DIR, file);
    const s = fileStamp(full);
    const hit = assetCache.get(file);
    if (hit && hit.stamp === s) return hit.uri;
    const uri = 'data:image/webp;base64,' + fs.readFileSync(full, 'base64');
    assetCache.set(file, { stamp: s, uri });
    return uri;
  };
  const inline = (source: string) => fs.readFileSync(source, 'utf8').replaceAll(ASSET_RE, (_, file) => dataUri(file));
  const cssText = inline(CSS_PATH);
  const runtimeCode = inline(RUNTIME_PATH);
  const cssJson = JSON.stringify(cssText);
  const assetHash = crypto
    .createHash('sha256')
    .update(cssText)
    .update('\0')
    .update(runtimeCode)
    .digest('hex')
    .slice(0, 16);
  sourceCache = { stamp, runtimeCode, cssJson, assetHash };
  hashCache.clear();
  exprCache.clear();
  return sourceCache;
}

export function buildInjectPayload(config: Partial<Config> = {}, initialTelemetry: Partial<Telemetry> | null = null): Payload {
  const src = loadSources();
  const cfgJson = JSON.stringify(config);
  const initial = initialTelemetry?.contextPct;
  const initCtx = typeof initial === 'number' && Number.isFinite(initial) ? initial : 0;

  let codeHash = hashCache.get(cfgJson);
  if (!codeHash) {
    codeHash = crypto
      .createHash('sha256')
      .update(src.assetHash)
      .update('\0')
      .update(cfgJson)
      .digest('hex')
      .slice(0, 16);
    if (hashCache.size > 16) hashCache.clear();
    hashCache.set(cfgJson, codeHash);
  }

  const exprKey = `${codeHash}\0${initCtx}`;
  const cached = exprCache.get(exprKey);
  if (cached) return cached;

  const request: MountRequest = { codeHash, assetHash: src.assetHash, config, initialContextPct: initCtx };
  // Keep the large inline CSS string cached, and skip execution of the browser bundle on reuse.
  const expression = `(${mountPage})(globalThis, ${JSON.stringify(request)}, ${src.cssJson}, () => {
${src.runtimeCode}
})`;

  const result = { expression, codeHash, assetHash: src.assetHash };
  if (exprCache.size > 16) exprCache.clear();
  exprCache.set(exprKey, result);
  return result;
}

function commandExpression(command: PageCommand) {
  return `(${runPageCommand})(globalThis, ${JSON.stringify(command)})`;
}

export function buildConfigSyncExpression(config: Partial<Config> = {}, codeHash = '') {
  return commandExpression({ action: 'syncConfig', config, codeHash });
}

export const LAUNCH_FIREWORK_EXPRESSION = commandExpression({ action: 'launchFirework' });

export function buildTelemetryPushExpression(telemetry: Partial<Telemetry>) {
  const context = telemetry?.contextPct;
  const cache = telemetry?.cacheHitPct;
  return commandExpression({
    action: 'updateTelemetry',
    telemetry: {
      conversationId: String(telemetry?.conversationId || ''),
      contextPct: typeof context === 'number' && Number.isFinite(context) ? context : 0,
      cacheHitPct: typeof cache === 'number' && Number.isFinite(cache) ? cache : null,
      maxTokens: Number(telemetry?.maxTokens || 0),
      latestRequestId: String(telemetry?.latestRequestId || ''),
    },
  });
}

export function buildHeartbeatExpression(ownerToken: string, leaseMs: number) {
  return commandExpression({ action: 'heartbeat', ownerToken, leaseMs });
}

export const READ_ACTIVE_CONV_EXPRESSION = `(${readActiveConversation})(globalThis)`;
export const TEARDOWN_EXPRESSION = `(${teardownPage})(globalThis)`;
