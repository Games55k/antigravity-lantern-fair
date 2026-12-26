#!/usr/bin/env node
// Antigravity Lantern Fair (上元灯市) — CDP Injector & Watch/Sidecar Daemon.
// Usage:
//   node src/inject.ts           # One-shot inject into active Antigravity windows
//   node src/inject.ts --watch   # Background daemon: auto-inject new windows + heartbeat lease + read-only telemetry
//   node src/inject.ts --status  # Inspect CDP port, plugin status, daemon PID, and latest read-only telemetry

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_DIR,
  LEGACY_PID_FILE,
  PID_FILE,
  PLUGIN_DIR,
  PLUGIN_NAME,
  ROOT_DIR,
  isExpectedDaemonProcess,
  isPidAlive,
  isPluginEnabledInHostConfig,
  readCdpPort,
  readConfig,
  readLockInfo,
  removeLockIfOwner,
  resolvePortFile,
  waitForProcessExit,
  writeLockInfo,
} from './cdp/port.ts';
import type { LiveStatus, Telemetry } from './shared/types.ts';
import { CdpSession, listEligiblePages, type PageTarget } from './cdp/transport.ts';
import { readActiveTelemetry, isSqliteAvailable } from './telemetry/context-reader.ts';
import {
  buildConfigSyncExpression,
  buildHeartbeatExpression,
  buildInjectPayload,
  buildTelemetryPushExpression,
  LAUNCH_FIREWORK_EXPRESSION,
  READ_ACTIVE_CONV_EXPRESSION,
  TEARDOWN_EXPRESSION,
} from './compiler/build-payload.ts';

interface DaemonOptions {
  managedBySidecar?: boolean;
  replaceExisting?: boolean;
  webUiPort?: number | null;
  onShutdown?: (() => Promise<void> | void) | null;
}

interface AttachedWindow {
  session: CdpSession;
  scriptId: string | null;
  lastAssetHash: string;
  lastHash: string;
  lastPushKey: string;
  lastLeaseAt: number;
  lastLeaseMs: number;
}

function log(...parts: unknown[]) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[lantern-fair ${ts}]`, ...parts);
}

export async function getStatus() {
  const portFile = resolvePortFile();
  const lock = readLockInfo(PID_FILE) || readLockInfo(LEGACY_PID_FILE);
  const lockPath = readLockInfo(PID_FILE) ? PID_FILE : LEGACY_PID_FILE;
  const pid = lock?.pid ?? null;
  const alive = pid ? isExpectedDaemonProcess(pid, lockPath) : false;
  const port = readCdpPort(portFile, process.env, alive ? lock?.cdpPort : null);
  const telemetry = readActiveTelemetry();

  let pages: PageTarget[] = [];
  if (port) {
    try {
      pages = await listEligiblePages(port);
    } catch {}
  }

  return {
    plugin: PLUGIN_NAME,
    pluginDir: PLUGIN_DIR,
    pluginInstalled: fs.existsSync(path.join(PLUGIN_DIR, 'plugin.json')),
    pluginEnabledInHost: isPluginEnabledInHostConfig({ rootDir: fs.existsSync(path.join(PLUGIN_DIR, 'plugin.json')) ? PLUGIN_DIR : ROOT_DIR }),
    dataDir: DATA_DIR,
    cdpPortFile: portFile,
    cdpPort: port,
    eligibleWindows: pages.length,
    daemonPid: alive ? pid : null,
    daemonRunning: alive,
    webUiPort: alive ? lock?.webUiPort ?? null : null,
    sqliteReadOnlyAvailable: isSqliteAvailable(),
    latestTelemetry: {
      conversationId: telemetry.conversationId ? `${telemetry.conversationId.slice(0, 8)}...` : '',
      contextPct: telemetry.contextPct,
      cacheHitPct: telemetry.cacheHitPct,
    },
  };
}

// The window may change conversations between the DOM lookup and SQLite
// read. Check again in the same JS turn as the update before painting it.
function boundPush(telemetry: Telemetry) {
  return `(${READ_ACTIVE_CONV_EXPRESSION} === ${JSON.stringify(telemetry.conversationId)}
    ? ${buildTelemetryPushExpression(telemetry)}
    : { ok: false, changed: true })`;
}

export async function runOnce() {
  const port = readCdpPort();
  if (!port) {
    console.error('[lantern-fair] Antigravity CDP port not found. Make sure Antigravity is running with remote debugging enabled (or set AG_CDP_PORT).');
    process.exitCode = 1;
    return { ok: false, injected: 0 };
  }

  const pages = await listEligiblePages(port);
  if (!pages.length) {
    log(`Connected to CDP port ${port}, but no eligible Antigravity window found.`);
    return { ok: true, injected: 0 };
  }

  const cfg = readConfig();
  let injected = 0;

  for (const page of pages) {
    let session = null;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl);
      const conversationId = await session.evaluate<string>(READ_ACTIVE_CONV_EXPRESSION, 2500);
      let telemetry = readActiveTelemetry({ conversationId, allowLatest: false });
      const { expression, codeHash } = buildInjectPayload(cfg, telemetry);
      const res = await session.evaluate(expression, 8000);
      const pushed = await session.evaluate(boundPush(telemetry), 4000);
      if (pushed?.changed) {
        const current = await session.evaluate<string>(READ_ACTIVE_CONV_EXPRESSION, 2500);
        telemetry = readActiveTelemetry({ conversationId: current, allowLatest: false });
        await session.evaluate(boundPush(telemetry), 4000);
      }
      if (res?.ok) injected += 1;
      log(`Injected "${(page.title || 'Antigravity').slice(0, 48)}" ->`, JSON.stringify(res), `(hash=${codeHash}, ctx=${telemetry.contextPct}%)`);
    } catch (err) {
      log(`Failed on target "${page.title || page.id}":`, err instanceof Error ? err.message : String(err));
    } finally {
      session?.close();
    }
  }
  return { ok: injected > 0, injected };
}

export function shouldRenewLease({ now, lastLeaseAt = 0, lastLeaseMs = 0, leaseMs = 0, leaseRenewInterval = 0 }: {
  now: number;
  lastLeaseAt?: number;
  lastLeaseMs?: number;
  leaseMs?: number;
  leaseRenewInterval?: number;
}) {
  if (!lastLeaseAt) return true;
  if (lastLeaseMs !== leaseMs) return true;
  return now - lastLeaseAt >= leaseRenewInterval;
}

export function createWakeableSleeper() {
  let pending = false;
  let wakeActive: (() => void) | null = null;

  return {
    wake() {
      pending = true;
      if (wakeActive) {
        const fn = wakeActive;
        wakeActive = null;
        fn();
      }
    },
    consumePending() {
      pending = false;
    },
    isPending() {
      return pending;
    },
    sleep(ms: number, isStopping = () => false): Promise<void> {
      if (pending || isStopping()) return Promise.resolve();
      return new Promise<void>((resolve) => {
        if (pending || isStopping()) {
          resolve();
          return;
        }
        let timer: NodeJS.Timeout | null = null;
        const finish = () => {
          if (timer) {
            clearTimeout(timer);
            timer = null;
          }
          if (wakeActive === finish) wakeActive = null;
          resolve();
        };
        wakeActive = finish;
        // This timer may be the daemon's only live handle while CDP is offline.
        timer = setTimeout(finish, ms);
      });
    },
  };
}

export function startWatchDaemon({
  managedBySidecar = false,
  replaceExisting = managedBySidecar,
  webUiPort = null,
  onShutdown = null,
}: DaemonOptions = {}) {
  const ownerToken = crypto.randomBytes(12).toString('hex');
  const sessions = new Map<string, AttachedWindow>();
  let stopping = false;
  const sleeper = createWakeableSleeper();
  let currentPort = readCdpPort();

  const wakeSleep = () => sleeper.wake();

  const cleanup = async ({ teardownPages = false, exitCode = 0 } = {}) => {
    if (stopping) return;
    stopping = true;
    wakeSleep();
    const entries = [...sessions.values()];
    sessions.clear();

    const perSession = entries.map(async (entry) => {
      try {
        if (entry.scriptId) {
          await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.scriptId }, 1500).catch(() => {});
        }
        if (teardownPages && !entry.session.closed) {
          await entry.session.evaluate(TEARDOWN_EXPRESSION, 1800).catch(() => {});
        }
      } catch {} finally {
        entry.session.close();
      }
    });

    // Bounded overall shutdown deadline so signal exit never hangs on a frozen tab.
    await Promise.race([
      Promise.allSettled([
        ...perSession,
        Promise.resolve().then(() => onShutdown?.()).catch(() => {}),
      ]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);

    removeLockIfOwner(PID_FILE, ownerToken);
    process.exit(exitCode);
  };

  const triggerFirework = async () => {
    let triggered = 0;
    const tasks = [...sessions.values()].map(async (entry) => {
      if (entry.session.closed) return;
      try {
        const res = await entry.session.evaluate(LAUNCH_FIREWORK_EXPRESSION, 2000);
        if (res?.ok) triggered += 1;
      } catch {}
    });
    await Promise.allSettled(tasks);
    return { ok: triggered > 0, windows: triggered };
  };

  const getLiveStatus = (): LiveStatus => ({
    running: !stopping,
    pid: process.pid,
    cdpPort: currentPort,
    attachedWindows: sessions.size,
    webUiPort: Number.isInteger(Number(webUiPort)) && Number(webUiPort) > 0 ? Number(webUiPort) : null,
  });

  const done = (async () => {
    // Check existing lock files (new DATA_DIR lock + legacy ROOT_DIR lock).
    for (const lockPath of [PID_FILE, LEGACY_PID_FILE]) {
      const existing = readLockInfo(lockPath);
      if (!existing || existing.pid === process.pid) continue;
      if (isExpectedDaemonProcess(existing.pid, lockPath)) {
        if (!replaceExisting) {
          log(`Daemon already running (PID ${existing.pid}).`);
          return;
        }
        try {
          process.kill(existing.pid, 'SIGTERM');
          await waitForProcessExit(existing.pid, 3500);
        } catch {}
      }
      if (lockPath === LEGACY_PID_FILE && !isPidAlive(existing.pid)) {
        try { fs.unlinkSync(lockPath); } catch {}
      }
    }

    const writeOwnLock = () => {
      writeLockInfo(PID_FILE, {
        pid: process.pid,
        token: ownerToken,
        startedAt: Date.now(),
        cdpPort: currentPort,
        webUiPort: Number.isInteger(Number(webUiPort)) && Number(webUiPort) > 0 ? Number(webUiPort) : null,
        rootDir: ROOT_DIR,
      });
    };
    writeOwnLock();

    const isCurrentOwner = () => {
      const cur = readLockInfo(PID_FILE);
      return !cur || !cur.token || cur.token === ownerToken;
    };

    const handleSignal = () => {
      const disabled = !isPluginEnabledInHostConfig({ rootDir: ROOT_DIR });
      void cleanup({ teardownPages: disabled });
    };
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
      try { process.on(sig, handleSignal); } catch {}
    }
    let stdinIsPipe = false;
    if (managedBySidecar && !process.stdin.isTTY) {
      try {
        const st = fs.fstatSync(0);
        stdinIsPipe = st.isFIFO() || st.isSocket();
      } catch {}
    }
    if (stdinIsPipe) {
      process.stdin.resume();
      process.stdin.once('end', handleSignal);
      process.stdin.once('close', handleSignal);
    }

    log(`Watch daemon started (PID ${process.pid}, mode=${managedBySidecar ? 'sidecar' : 'cli'}${webUiPort ? `, uiPort=${webUiPort}` : ''}). Polling Antigravity CDP & read-only context telemetry...`);

    while (!stopping) {
      if (!isCurrentOwner()) {
        log('Another daemon instance claimed ownership; exiting cleanly without tearing down active windows.');
        await cleanup({ teardownPages: false, exitCode: 0 });
        return;
      }

      if (!isPluginEnabledInHostConfig({ rootDir: ROOT_DIR })) {
        log('Plugin disabled or uninstalled in Antigravity host config; tearing down open windows and exiting.');
        await cleanup({ teardownPages: true, exitCode: 0 });
        return;
      }

      sleeper.consumePending();
      const cfg = readConfig();
      const pollMs = cfg.pollIntervalMs || 2000;
      const leaseMs = Math.max(30000, pollMs * 15);
      const leaseRenewInterval = Math.max(6000, Math.floor(leaseMs / 3));
      const port = readCdpPort();
      if (port && port !== currentPort) {
        currentPort = port;
        writeOwnLock();
      }

      if (port) {
        try {
          const pages = await listEligiblePages(port);
          const liveIds = new Set(pages.map((p) => p.id));

          // Close stale sessions
          for (const [id, entry] of sessions.entries()) {
            if (!liveIds.has(id) || entry.session.closed) {
              entry.session.close();
              sessions.delete(id);
            }
          }

          // This script is shared across windows and future navigations. Start
          // empty and only push the data belonging to the active document.
          const { expression, codeHash, assetHash } = buildInjectPayload(cfg);
          const configSyncExpr = buildConfigSyncExpression(cfg, codeHash);
          const heartbeatExpr = buildHeartbeatExpression(ownerToken, leaseMs);

          for (const page of pages) {
            if (stopping) break;
            let entry = sessions.get(page.id);
            if (!entry) {
              try {
                const session = await CdpSession.connect(page.webSocketDebuggerUrl);
                entry = { session, scriptId: null, lastAssetHash: '', lastHash: '', lastPushKey: '', lastLeaseAt: 0, lastLeaseMs: 0 };
                session.onClose = () => sessions.delete(page.id);
                sessions.set(page.id, entry);
                log(`Attached window: "${(page.title || 'Antigravity').slice(0, 48)}"`);
              } catch {
                continue;
              }
            }

            try {
              if (entry.lastAssetHash !== assetHash) {
                if (entry.scriptId) {
                  await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.scriptId }).catch(() => {});
                  entry.scriptId = null;
                }
                const added = await entry.session.send('Page.addScriptToEvaluateOnNewDocument', { source: expression }).catch(() => null);
                entry.scriptId = added?.identifier || null;
                await entry.session.evaluate(expression, 8000);
                entry.lastAssetHash = assetHash;
                entry.lastHash = codeHash;
                entry.lastPushKey = '';
                entry.lastLeaseAt = 0;
                entry.lastLeaseMs = 0;
              } else if (entry.lastHash !== codeHash) {
                const synced = await entry.session.evaluate(configSyncExpr, 3000);
                if (entry.scriptId) {
                  await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.scriptId }).catch(() => {});
                  entry.scriptId = null;
                }
                const added = await entry.session.send('Page.addScriptToEvaluateOnNewDocument', { source: expression }).catch(() => null);
                entry.scriptId = added?.identifier || null;
                if (synced && synced.unmounted) {
                  await entry.session.evaluate(expression, 8000);
                  entry.lastPushKey = '';
                  entry.lastLeaseAt = 0;
                  entry.lastLeaseMs = 0;
                }
                entry.lastHash = codeHash;
              }

              // Renew page-side heartbeat lease on schedule or immediately when lease TTL changes.
              const now = Date.now();
              if (shouldRenewLease({ now, lastLeaseAt: entry.lastLeaseAt, lastLeaseMs: entry.lastLeaseMs, leaseMs, leaseRenewInterval })) {
                const hb = await entry.session.evaluate(heartbeatExpr, 2500);
                if (hb && hb.unmounted) {
                  entry.lastAssetHash = '';
                  entry.lastHash = '';
                  entry.lastLeaseAt = 0;
                  entry.lastLeaseMs = 0;
                  continue;
                }
                if (hb?.ok) {
                  entry.lastLeaseAt = now;
                  entry.lastLeaseMs = leaseMs;
                }
              }

              // A page reload can keep the target ID but create a fresh controller.
              const [documentStart, conversationId] = await entry.session.evaluate<[number, string]>(
                `[performance.timeOrigin, ${READ_ACTIVE_CONV_EXPRESSION}]`, 2500
              );
              const telemetry = readActiveTelemetry({ conversationId, allowLatest: false });
              const pushKey = JSON.stringify([documentStart, telemetry]);
              if (pushKey !== entry.lastPushKey) {
                const res = await entry.session.evaluate(boundPush(telemetry), 3000);
                if (res && res.unmounted) {
                  entry.lastAssetHash = '';
                  entry.lastHash = '';
                  entry.lastLeaseAt = 0;
                  entry.lastLeaseMs = 0;
                } else if (res?.ok) {
                  entry.lastPushKey = pushKey;
                }
              }
            } catch {
              entry.session.close();
              sessions.delete(page.id);
            }
          }
        } catch {
          // Antigravity may be restarting; retry smoothly next tick
        }
      }

      if (stopping) break;
      await sleeper.sleep(pollMs, () => stopping);
    }
  })();

  return {
    wake: wakeSleep,
    triggerFirework,
    getLiveStatus,
    stop: cleanup,
    done,
  };
}

export async function runWatchDaemon(options: DaemonOptions = {}) {
  return startWatchDaemon(options).done;
}

if (import.meta.main) {
  const args = new Set(process.argv.slice(2));
  if (args.has('--status')) {
    console.log(JSON.stringify(await getStatus(), null, 2));
  } else if (args.has('--watch')) {
    await runWatchDaemon({ managedBySidecar: false });
  } else {
    await runOnce();
  }
}
