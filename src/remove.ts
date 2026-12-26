#!/usr/bin/env node
// Stop verified daemon, wait for real exit, and clean injected artwork/CSS across all open Antigravity windows.

import path from 'node:path';
import {
  LOCK_PATHS,
  isExpectedDaemonProcess,
  isPidAlive,
  readCdpPort,
  readLockInfo,
  resolvePortFile,
} from './cdp/port.ts';
import { discardLock, stopDaemon } from './daemon-lock.ts';
import { CdpSession, listEligiblePages } from './cdp/transport.ts';
import { TEARDOWN_EXPRESSION } from './compiler/build-payload.ts';

export async function removeSkinAndDaemon({ quiet = false } = {}) {
  const log = (...args: unknown[]) => { if (!quiet) console.log(...args); };
  const warn = (...args: unknown[]) => { if (!quiet) console.warn(...args); };

  let ok = true;
  let savedPort = null;
  const stoppedPids: number[] = [];

  for (const lockPath of LOCK_PATHS) {
    const lock = readLockInfo(lockPath);
    if (!lock) continue;
    const daemon = { lock, lockPath };
    if (!isExpectedDaemonProcess(lock.pid, lockPath)) {
      if (isPidAlive(lock.pid)) {
        warn('[lantern-fair] Ignoring unrelated process for ' + path.basename(lockPath));
      }
      discardLock(daemon);
      continue;
    }
    if (lock.cdpPort && !savedPort) savedPort = lock.cdpPort;
    try {
      await stopDaemon(daemon);
      stoppedPids.push(lock.pid);
      log('[lantern-fair] Stopped background daemon (PID ' + lock.pid + ').');
    } catch (err) {
      warn('[lantern-fair] Failed to stop daemon:', err instanceof Error ? err.message : String(err));
      ok = false;
    }
  }

  const port = readCdpPort(resolvePortFile(), process.env, savedPort);
  if (!port) {
    log('[lantern-fair] No active Antigravity CDP port found. Cleanup complete.');
    return { ok, stoppedPids, cleanedWindows: 0, failedWindows: 0, cdpPort: null };
  }

  let pages;
  try {
    pages = await listEligiblePages(port);
  } catch (err) {
    warn(`[lantern-fair] Could not list Antigravity windows on CDP port ${port}:`, err instanceof Error ? err.message : String(err));
    return { ok: false, stoppedPids, cleanedWindows: 0, failedWindows: 1, cdpPort: port };
  }

  let cleanedWindows = 0;
  let failedWindows = 0;

  await Promise.all(pages.map(async (page) => {
    let session = null;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl, 2500);
      const res = await session.evaluate(TEARDOWN_EXPRESSION, 3500);
      if (res?.ok && res?.removed) {
        cleanedWindows += 1;
        log(`[lantern-fair] Removed from "${(page.title || 'Antigravity').slice(0, 48)}":`, JSON.stringify(res));
      } else {
        failedWindows += 1;
        ok = false;
        warn(`[lantern-fair] Teardown did not confirm removal on "${page.title || page.id}":`, JSON.stringify(res));
      }
    } catch (err) {
      failedWindows += 1;
      ok = false;
      warn(`[lantern-fair] Could not clean "${page.title || page.id}":`, err instanceof Error ? err.message : String(err));
    } finally {
      session?.close();
    }
  }));

  return { ok, stoppedPids, cleanedWindows, failedWindows, cdpPort: port };
}

if (import.meta.main) {
  const result = await removeSkinAndDaemon();
  if (!result.ok) process.exitCode = 1;
}
