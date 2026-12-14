// Isolated lifecycle, plugin-disable, lock safety, and teardown race tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  isExpectedDaemonProcess,
  isLanternDaemonCommandLine,
  isPluginEnabledInHostConfig,
  readLockInfo,
  removeLockIfOwner,
  resolveDataDir,
  writeLockInfo,
} from '../src/cdp/port.mjs';
import { isEligibleAntigravityPage, isLoopbackDebuggerUrl } from '../src/cdp/transport.mjs';
import {
  buildHeartbeatExpression,
  buildInjectPayload,
  TEARDOWN_EXPRESSION,
} from '../src/compiler/build-payload.mjs';
import { syncPluginFiles } from '../src/install-plugin.mjs';

test('TEARDOWN_EXPRESSION cancels deferred DOMContentLoaded mount (no resurrection)', () => {
  const listeners = new Map();
  let stylesAdded = 0;
  let intervalsCreated = 0;

  const sandbox = {
    document: {
      readyState: 'loading',
      documentElement: {
        removeAttribute() {},
        appendChild() { stylesAdded += 1; },
      },
      head: { appendChild() { stylesAdded += 1; } },
      addEventListener(type, fn) {
        listeners.set(type, fn);
      },
      removeEventListener(type, fn) {
        if (listeners.get(type) === fn) listeners.delete(type);
      },
      getElementById() { return null; },
      querySelectorAll() { return []; },
    },
    setInterval() {
      intervalsCreated += 1;
      return 1;
    },
    clearInterval() {},
  };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  const { expression } = buildInjectPayload();
  const deferredRes = vm.runInContext(expression, ctx);
  assert.equal(deferredRes.deferred, true);
  assert.equal(listeners.has('DOMContentLoaded'), true);

  const teardownRes = vm.runInContext(TEARDOWN_EXPRESSION, ctx);
  assert.equal(teardownRes.removed, true);
  assert.equal(listeners.has('DOMContentLoaded'), false);

  // Even if the listener had been retained externally and fired late, epoch guard blocks mount.
  sandbox.document.readyState = 'complete';
  const lateListener = listeners.get('DOMContentLoaded');
  if (lateListener) lateListener();

  assert.equal(sandbox.__agCny27Voxel, undefined);
  assert.equal(stylesAdded, 0);
  assert.equal(intervalsCreated, 0);
});

test('Page-side heartbeat lease auto-destroys runtime after daemon disappears', () => {
  let now = 1000;
  let pollFn = null;
  let clearedInterval = false;
  let styleRemoved = false;
  const docListeners = [];

  const el = () => ({
    className: '',
    dataset: {},
    style: { setProperty() {}, getPropertyValue: () => '' },
    setAttribute() {},
    removeAttribute() {},
    toggleAttribute() {},
    hasAttribute: () => false,
    getAttribute: () => null,
    getContext: () => null,
    appendChild() {},
    remove() { styleRemoved = true; },
    querySelector: () => null,
    querySelectorAll: () => [],
  });

  const sandbox = {
    performance: { now: () => now },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    addEventListener() {},
    removeEventListener() {},
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval(fn) { pollFn = fn; return 42; },
    clearInterval() { clearedInterval = true; },
    document: {
      hidden: false,
      readyState: 'complete',
      location: { pathname: '/' },
      documentElement: el(),
      head: el(),
      body: el(),
      createElement: () => el(),
      querySelectorAll: () => [],
      addEventListener(name, fn) { docListeners.push([name, fn]); },
      removeEventListener() {},
    },
  };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  const { expression } = buildInjectPayload();
  const mounted = vm.runInContext(expression, ctx);
  assert.equal(mounted.mounted, true);
  assert.ok(sandbox.__agCny27Voxel);

  // Without heartbeat (one-shot mode), advancing time far forward does NOT destroy.
  now += 3_600_000;
  pollFn();
  assert.ok(sandbox.__agCny27Voxel);
  assert.equal(clearedInterval, false);

  // Enable heartbeat lease (15s) -> still alive before expiry.
  const hb = vm.runInContext(buildHeartbeatExpression('tok-1', 15000), ctx);
  assert.equal(hb.ok, true);
  now += 10000;
  pollFn();
  assert.ok(sandbox.__agCny27Voxel);
  assert.equal(clearedInterval, false);

  // Expire lease without renewal -> self-destroys cleanly.
  now += 6000;
  pollFn();
  assert.equal(sandbox.__agCny27Voxel, undefined);
  assert.equal(clearedInterval, true);
  assert.equal(styleRemoved, true);
});

test('isPluginEnabledInHostConfig detects enabled:false and disabled:true cleanly', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-hostcfg-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfgPath = path.join(dir, 'config.json');

  assert.equal(isPluginEnabledInHostConfig({ hostConfigPath: cfgPath, rootDir: dir }), true);

  fs.writeFileSync(cfgPath, JSON.stringify({ plugins: { 'antigravity-lantern-fair': { enabled: true } } }));
  assert.equal(isPluginEnabledInHostConfig({ hostConfigPath: cfgPath, rootDir: dir }), true);

  fs.writeFileSync(cfgPath, JSON.stringify({ plugins: { 'antigravity-lantern-fair': { enabled: false } } }));
  assert.equal(isPluginEnabledInHostConfig({ hostConfigPath: cfgPath, rootDir: dir }), false);

  fs.writeFileSync(cfgPath, JSON.stringify({ plugins: { 'antigravity-lantern-fair': { disabled: true } } }));
  assert.equal(isPluginEnabledInHostConfig({ hostConfigPath: cfgPath, rootDir: dir }), false);
});

test('JSON PID lock verifies token ownership and rejects unrelated command lines', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-lock-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lockPath = path.join(dir, 'daemon.lock.json');

  writeLockInfo(lockPath, { pid: process.pid, token: 'tok-A', startedAt: Date.now(), cdpPort: 9333, rootDir: dir });
  const info = readLockInfo(lockPath);
  assert.equal(info.pid, process.pid);
  assert.equal(info.token, 'tok-A');
  assert.equal(info.cdpPort, 9333);

  // Wrong token cannot delete lock.
  removeLockIfOwner(lockPath, 'tok-B');
  assert.equal(fs.existsSync(lockPath), true);

  // Command line verification accepts our daemons and rejects unrelated processes.
  assert.equal(isLanternDaemonCommandLine('/opt/homebrew/bin/node /repo/src/inject.mjs --watch'), true);
  assert.equal(isLanternDaemonCommandLine('/app/bin/agy-node /plugins/antigravity-lantern-fair/sidecars/daemon/main.mjs'), true);
  assert.equal(isLanternDaemonCommandLine('/usr/bin/python3 -m http.server'), false);
  assert.equal(isLanternDaemonCommandLine('Electron --type=renderer main.mjs'), false);

  if (process.platform !== 'win32') {
    assert.equal(isExpectedDaemonProcess(process.pid, lockPath, { queryCmd: () => '/usr/bin/python3 unrelated.py' }), false);
    assert.equal(isExpectedDaemonProcess(process.pid, lockPath, { queryCmd: () => 'node sidecars/daemon/main.mjs' }), true);
  }

  removeLockIfOwner(lockPath, 'tok-A');
  assert.equal(fs.existsSync(lockPath), false);
});

test('CDP debugger URL validation enforces loopback host and expected port', () => {
  assert.equal(isLoopbackDebuggerUrl('ws://127.0.0.1:9222/devtools/page/1', 9222), true);
  assert.equal(isLoopbackDebuggerUrl('ws://localhost:9222/devtools/page/1', 9222), true);
  assert.equal(isLoopbackDebuggerUrl('ws://127.0.0.1:9999/devtools/page/1', 9222), false);
  assert.equal(isLoopbackDebuggerUrl('ws://192.168.1.9:9222/devtools/page/1', 9222), false);
  assert.equal(isLoopbackDebuggerUrl('http://127.0.0.1:9222/devtools/page/1', 9222), false);
  assert.equal(
    isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://evil.example:9222/x', url: 'app://antigravity/index.html', title: 'Antigravity' }, 9222),
    false
  );
});

test('resolveDataDir ignores foreign PLUGIN_DATA from other plugins', () => {
  const foreign = resolveDataDir({
    PLUGIN_DATA: '/tmp/plugin_data/antigravity-pulse',
    PLUGIN_ROOT: '/tmp/plugins/antigravity-pulse',
  }, '/tmp/plugins/antigravity-lantern-fair');
  assert.equal(path.basename(foreign), 'antigravity-lantern-fair');

  const own = resolveDataDir({
    PLUGIN_DATA: '/tmp/plugin_data/custom-lantern-dir',
    PLUGIN_ROOT: '/tmp/plugins/antigravity-lantern-fair',
  }, '/tmp/plugins/antigravity-lantern-fair');
  assert.equal(own, path.resolve('/tmp/plugin_data/custom-lantern-dir'));
});

test('syncPluginFiles copies lean plugin + sidecar bundle without dev/art files', (t) => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-plugin-sync-'));
  t.after(() => fs.rmSync(target, { recursive: true, force: true }));

  syncPluginFiles(undefined, target);
  assert.equal(fs.existsSync(path.join(target, 'plugin.json')), true);
  assert.equal(fs.existsSync(path.join(target, 'assets', 'logo.svg')), true);
  assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'sidecar.json')), true);
  assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'main.mjs')), true);
  assert.equal(fs.existsSync(path.join(target, 'src', 'runtime', 'lantern-composer.js')), true);
  assert.equal(fs.existsSync(path.join(target, 'install.sh')), true);
  assert.equal(fs.existsSync(path.join(target, 'art')), false);
  assert.equal(fs.existsSync(path.join(target, 'test')), false);
});
