#!/usr/bin/env node
// Zero-dependency Antigravity Plugin + Sidecar installer/uninstaller for 上元灯市.
// Usage:
//   node src/install-plugin.ts --install              # Sync into ~/.gemini/config/plugins/antigravity-lantern-fair and start daemon
//   node src/install-plugin.ts --uninstall [--purge-data]
//   node src/install-plugin.ts --status

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  DATA_DIR,
  LOG_FILE,
  PID_FILE,
  PLUGIN_DIR,
  ROOT_DIR,
  isExpectedDaemonProcess,
  isPluginEnabledInHostConfig,
  readLockInfo,
  waitForProcessExit,
} from './cdp/port.ts';
import { samePath } from './node-runtime.ts';
import { ASSETS } from './shared/assets.ts';
import { getStatus } from './inject.ts';
import { removeSkinAndDaemon } from './remove.ts';

const SYNC_FILES = [
  'plugin.json',
  'package.json',
  'LICENSE',
  'config.example.json',
  'install.sh',
  'README.md',
  path.join('assets', 'logo.svg'),
  path.join('docs', 'AGENT_INSTALL.md'),
  path.join('sidecars', 'daemon', 'sidecar.json'),
  path.join('sidecars', 'daemon', 'main.ts'),
  path.join('sidecars', 'daemon', 'panel-server.ts'),
  path.join('sidecars', 'daemon', 'panel.html'),
  path.join('sidecars', 'daemon', 'panel.css'),
  path.join('sidecars', 'daemon', 'panel.js'),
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

  copySources(sourceDir, targetDir);
  // Only retire the sidecar files shipped by the previous JavaScript release.
  for (const legacy of ['main.mjs', 'panel-server.mjs']) {
    fs.rmSync(path.join(targetDir, 'sidecars', 'daemon', legacy), { force: true });
  }
  return targetDir;
}

export async function installPlugin({ sourceDir = ROOT_DIR, targetDir = PLUGIN_DIR, startDaemon = true } = {}) {
  // 1. Stop any running daemon cleanly first so we replace it deterministically.
  const prev = readLockInfo(PID_FILE);
  if (prev && isExpectedDaemonProcess(prev.pid, PID_FILE)) {
    try {
      process.kill(prev.pid, 'SIGTERM');
      await waitForProcessExit(prev.pid, 3500);
    } catch {}
  }

  // 2. Sync runtime + Sidecar bundle into Antigravity's plugins directory.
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

  // 3. Start detached sidecar daemon from the installed plugin dir for immediate effect.
  const entry = path.join(targetDir, 'sidecars', 'daemon', 'main.ts');
  const logFd = fs.openSync(LOG_FILE, 'a');
  try {
    const child = spawn(process.execPath, [entry], {
      cwd: path.dirname(entry),
      detached: true,
      windowsHide: true,
      stdio: ['ignore', logFd, logFd],
      env: { ...process.env, PLUGIN_ROOT: targetDir, PLUGIN_DATA: DATA_DIR },
    });
    child.unref();
  } finally {
    fs.closeSync(logFd);
  }

  // Give the daemon a brief moment to acquire its lock and inject open windows.
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const cur = readLockInfo(PID_FILE);
    if (cur && isExpectedDaemonProcess(cur.pid, PID_FILE)) break;
  }

  const status = await getStatus();
  console.log(JSON.stringify(status, null, 2));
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
  if (purgeData && fs.existsSync(DATA_DIR)) {
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
    console.log(`[lantern-fair] Purged data directory: ${DATA_DIR}`);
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
