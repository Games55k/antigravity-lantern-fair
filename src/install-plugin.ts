#!/usr/bin/env node
// Zero-dependency Antigravity Plugin + Sidecar installer/uninstaller for 上元灯市.
// Usage:
//   node src/install-plugin.ts --install              # Sync into ~/.gemini/config/plugins/antigravity-lantern-fair and start daemon
//   node src/install-plugin.ts --uninstall [--purge-data]
//   node src/install-plugin.ts --status

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import {
  DATA_DIR,
  DATA_DIRS,
  LOG_FILE,
  PLUGIN_DIR,
  ROOT_DIR,
  isPluginEnabledInHostConfig,
  readCdpPort,
} from './cdp/port.ts';
import { samePath } from './node-runtime.ts';
import { ASSETS } from './shared/assets.ts';
import { runningDaemons, stopDaemon } from './daemon-lock.ts';
import { getStatus } from './inject.ts';
import { removeSkinAndDaemon } from './remove.ts';

const SYNC_FILES = [
  'package.json',
  'LICENSE',
  'config.example.json',
  'install.sh',
  'README.md',
  path.join('assets', 'logo.svg'),
  path.join('docs', 'AGENT_INSTALL.md'),
  path.join('sidecars', 'daemon', 'main.ts'),
  path.join('sidecars', 'daemon', 'panel-server.ts'),
  path.join('sidecars', 'daemon', 'panel.html'),
  path.join('sidecars', 'daemon', 'panel.css'),
  path.join('sidecars', 'daemon', 'panel.js'),
  // Publish the watched manifests only when the entry points are in place.
  path.join('sidecars', 'daemon', 'sidecar.json'),
  'plugin.json',
];

// The target runs native Node TypeScript. Only the browser uses prebuilt JavaScript.
const RUNTIME_FILES = new Set<string>(['lantern-composer.js', 'composer-skin.css', ...ASSETS]);

function copySources(sourceDir: string, targetDir: string) {
  const source = path.join(sourceDir, 'src');
  const destination = path.join(targetDir, 'src');
  const runtime = path.join(source, 'runtime');
  if (!fs.existsSync(source)) return;
  fs.rmSync(destination, { recursive: true, force: true });
  fs.cpSync(source, destination, {
    recursive: true,
    filter(file) {
      const stat = fs.lstatSync(file);
      if (path.dirname(file) === runtime) return stat.isFile() && RUNTIME_FILES.has(path.basename(file));
      return stat.isDirectory() || (stat.isFile() && file.endsWith('.ts'));
    },
  });
}

export function syncPluginFiles(sourceDir = ROOT_DIR, targetDir = PLUGIN_DIR) {
  if (samePath(sourceDir, targetDir)) return targetDir;
  fs.mkdirSync(targetDir, { recursive: true });

  copySources(sourceDir, targetDir);
  for (const rel of SYNC_FILES) {
    const src = path.join(sourceDir, rel);
    if (!fs.existsSync(src)) continue;
    const dst = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    if (rel === 'install.sh' || rel.endsWith('main.ts')) {
      try { fs.chmodSync(dst, 0o755); } catch {}
    }
  }

  // Only retire the sidecar files shipped by the previous JavaScript release.
  for (const legacy of ['main.mjs', 'panel-server.mjs']) {
    fs.rmSync(path.join(targetDir, 'sidecars', 'daemon', legacy), { force: true });
  }
  return targetDir;
}

async function waitForDaemon(timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (!runningDaemons().length) {
    if (Date.now() >= deadline) return false;
    await delay(100);
  }
  return true;
}

function launchFallback(targetDir: string) {
  const entry = path.join(targetDir, 'sidecars', 'daemon', 'main.ts');
  const logFd = fs.openSync(LOG_FILE, 'a');
  try {
    const child = spawn(process.execPath, [entry], {
      cwd: path.dirname(entry),
      detached: true,
      windowsHide: true,
      stdio: ['ignore', logFd, logFd],
      env: {
        ...process.env, PLUGIN_ROOT: targetDir, PLUGIN_DATA: DATA_DIR,
        ANTIGRAVITY_SIDECAR_WEB_PORT: undefined, ANTIGRAVITY_LS_ADDRESS: undefined, AG_LANTERN_UI_PORT: undefined,
      },
    });
    child.unref();
  } finally {
    fs.closeSync(logFd);
  }
}

export async function installPlugin({ sourceDir = ROOT_DIR, targetDir = PLUGIN_DIR, startDaemon = true } = {}) {
  // The host supervises its own sidecar. Only retire standalone instances,
  // including the old installer daemon when both data directories have locks.
  const previous = runningDaemons();
  for (const daemon of previous) {
    if (!daemon.lock.managedByHost) await stopDaemon(daemon);
  }

  syncPluginFiles(sourceDir, targetDir);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log(`[lantern-fair] Synced plugin bundle to ${targetDir}`);

  const hostEnabled = isPluginEnabledInHostConfig({ rootDir: targetDir });
  if (!hostEnabled) {
    console.log('[lantern-fair] Note: This plugin is currently disabled in Antigravity host config.');
    console.log('[lantern-fair] Re-enable "上元灯市 · Antigravity Lantern Fair" in Antigravity Plugins settings to activate it.');
    return { ok: true, targetDir, started: false, hostEnabled: false };
  }

  if (!startDaemon) {
    return { ok: true, targetDir, started: false, hostEnabled: true };
  }

  // Let the host react to the manifest change before starting a fallback.
  // If it starts later, its sidecar takes over the same lock.
  const expectHost = previous.some(d => d.lock.managedByHost) || readCdpPort() !== null;
  if (!await waitForDaemon(expectHost ? 2000 : 0)) {
    launchFallback(targetDir);
    await waitForDaemon(3500);
  }

  const status = await getStatus();
  console.log(JSON.stringify(status, null, 2));
  if (!status.daemonRunning) {
    console.error('[lantern-fair] Daemon failed to start. Check ' + LOG_FILE);
    return { ok: false, targetDir, started: false, status };
  }
  const uninstallCmd = process.platform === 'win32'
    ? `node "${path.join(targetDir, 'src', 'install-plugin.ts')}" --uninstall`
    : `sh "${path.join(targetDir, 'install.sh')}" --uninstall`;
  console.log(`[lantern-fair] Ready! Plugin: ${targetDir}`);
  console.log(`[lantern-fair] Data & logs: ${DATA_DIR}`);
  console.log('[lantern-fair] Settings panel: open "上元灯市" from the Antigravity side pane (+) menu.');
  console.log(`[lantern-fair] Uninstall anytime via Antigravity Plugins UI or: ${uninstallCmd}`);
  return { ok: true, targetDir, started: status.daemonRunning, status };
}

export async function uninstallPlugin({ targetDir = PLUGIN_DIR, purgeData = false } = {}) {
  const removed = await removeSkinAndDaemon();
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    console.log(`[lantern-fair] Removed plugin directory: ${targetDir}`);
  }
  if (purgeData) {
    for (const dir of DATA_DIRS) {
      fs.rmSync(dir, { recursive: true, force: true });
      console.log('[lantern-fair] Purged data directory: ' + dir);
    }
  }
  return { ok: removed.ok, removed, targetDir, purged: purgeData };
}

if (import.meta.main) {
  const args = new Set(process.argv.slice(2));
  if (args.has('--help') || args.has('-h')) {
    console.log(`Usage: node src/install-plugin.ts [--install | --uninstall [--purge-data] | --status]`);
  } else if (args.has('--status')) {
    console.log(JSON.stringify(await getStatus(), null, 2));
  } else if (args.has('--uninstall')) {
    const res = await uninstallPlugin({ purgeData: args.has('--purge-data') });
    if (!res.ok) process.exitCode = 1;
  } else {
    const res = await installPlugin();
    if (!res.ok) process.exitCode = 1;
  }
}
