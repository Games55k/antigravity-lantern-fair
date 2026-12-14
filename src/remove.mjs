#!/usr/bin/env node
// Stop verified daemon, wait for real exit, and clean injected artwork/CSS across all open Antigravity windows.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEGACY_PID_FILE,
  PID_FILE,
  isExpectedDaemonProcess,
  isPidAlive,
  readCdpPort,
  readLockInfo,
  resolvePortFile,
  waitForProcessExit,
} from './cdp/port.mjs';
import { CdpSession, listEligiblePages } from './cdp/transport.mjs';
import { TEARDOWN_EXPRESSION } from './compiler/build-payload.mjs';

export async function removeSkinAndDaemon({ quiet = false } = {}) {
  const log = (...args) => { if (!quiet) console.log(...args); };
  const warn = (...args) => { if (!quiet) console.warn(...args); };

  let ok = true;
  let savedPort = null;
  const stoppedPids = [];

  for (const lockPath of [PID_FILE, LEGACY_PID_FILE]) {
    const lock = readLockInfo(lockPath);
    if (!lock) continue;
    if (lock.cdpPort && !savedPort) savedPort = lock.cdpPort;

    if (isExpectedDaemonProcess(lock.pid, lockPath)) {
      try {
        process.kill(lock.pid, 'SIGTERM');
      } catch (err) {
        warn(`[lantern-fair] Failed to signal daemon PID ${lock.pid}:`, err.message);
        ok = false;
        continue;
      }
      const exited = await waitForProcessExit(lock.pid, 4000);
      if (exited) {
        stoppedPids.push(lock.pid);
        log(`[lantern-fair] Stopped background daemon (PID ${lock.pid}).`);
        try { fs.unlinkSync(lockPath); } catch {}
      } else {
        warn(`[lantern-fair] Timed out waiting for daemon PID ${lock.pid} to exit.`);
        ok = false;
      }
    } else if (isPidAlive(lock.pid)) {
      warn(`[lantern-fair] Ignoring stale lock ${path.basename(lockPath)}: PID ${lock.pid} belongs to an unrelated process.`);
      try { fs.unlinkSync(lockPath); } catch {}
    } else {
      try { fs.unlinkSync(lockPath); } catch {}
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
    warn(`[lantern-fair] Could not list Antigravity windows on CDP port ${port}:`, err.message);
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
      warn(`[lantern-fair] Could not clean "${page.title || page.id}":`, err.message);
    } finally {
      session?.close();
    }
  }));

  return { ok, stoppedPids, cleanedWindows, failedWindows, cdpPort: port };
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isMain()) {
  const result = await removeSkinAndDaemon();
  if (!result.ok) process.exitCode = 1;
}
