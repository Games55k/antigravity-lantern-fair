// Isolated lifecycle, plugin-disable, lock safety, and teardown race tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  DEFAULT_CONFIG,
  isExpectedDaemonProcess,
  isLanternDaemonCommandLine,
  isPluginEnabledInHostConfig,
  readConfig,
  readLockInfo,
  removeLockIfOwner,
  resetConfig,
  resolveDataDir,
  writeConfig,
  writeLockInfo,
} from '../src/cdp/port.mjs';
import { isEligibleAntigravityPage, isLoopbackDebuggerUrl } from '../src/cdp/transport.mjs';
import {
  buildConfigSyncExpression,
  buildHeartbeatExpression,
  buildInjectPayload,
  TEARDOWN_EXPRESSION,
} from '../src/compiler/build-payload.mjs';
import { syncPluginFiles } from '../src/install-plugin.mjs';
import { createWakeableSleeper, shouldRenewLease } from '../src/inject.mjs';
import { createFallbackHttpServer, startPanelServer } from '../sidecars/daemon/panel-server.mjs';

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
  assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'panel-server.mjs')), true);
  assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'panel.html')), true);
  assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'panel.css')), true);
  assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'panel.js')), true);
  assert.equal(fs.existsSync(path.join(target, 'src', 'runtime', 'lantern-composer.js')), true);
  assert.equal(fs.existsSync(path.join(target, 'install.sh')), true);
  assert.equal(fs.existsSync(path.join(target, 'art')), false);
  assert.equal(fs.existsSync(path.join(target, 'test')), false);
});

test('Theme detection ignores transparent body (browser pane punch-through) and preserves auto light/dark switching', () => {
  let pollFn = null;
  const attrs = new Map();
  const htmlClasses = new Set();
  const bodyClasses = new Set();
  const styleMap = new Map();

  let docRef = null;
  const makeNode = (init = {}) => {
    const nodeAttrs = new Map();
    const children = [];
    return {
      isConnected: true,
      get ownerDocument() { return docRef; },
      get firstElementChild() { return children[0] ?? null; },
      className: '',
      dataset: {},
      parentElement: null,
      style: { setProperty() {}, getPropertyValue: () => '' },
      classList: { contains: (c) => (init.classes ? init.classes.has(c) : false) },
      setAttribute(k, v) { nodeAttrs.set(k, String(v)); },
      removeAttribute(k) { nodeAttrs.delete(k); },
      toggleAttribute(k, f) { if (f) nodeAttrs.set(k, ''); else nodeAttrs.delete(k); },
      hasAttribute(k) { return nodeAttrs.has(k); },
      getAttribute(k) { return nodeAttrs.get(k) ?? null; },
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 600, bottom: 120, width: 600, height: 120 }),
      clientWidth: 600,
      clientHeight: 120,
      getContext: () => null,
      appendChild(child) { child.parentElement = this; children.push(child); return child; },
      remove() {},
      contains: () => false,
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      ...init,
    };
  };

  const html = makeNode({
    classes: htmlClasses,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    removeAttribute(k) { attrs.delete(k); },
    getAttribute(k) { return attrs.get(k) ?? null; },
  });
  const body = makeNode({ classes: bodyClasses, parentElement: html });
  const chatPane = makeNode({ parentElement: body });
  const scrim = makeNode({ parentElement: chatPane });
  const shell = makeNode({ parentElement: scrim });
  const card = makeNode({ parentElement: shell, closest: (sel) => (sel === '.surface-composer' ? shell : null) });

  styleMap.set(html, { backgroundColor: 'rgba(0, 0, 0, 0)', colorScheme: 'normal', color: 'rgb(42, 37, 32)' });
  styleMap.set(body, { backgroundColor: 'rgba(0, 0, 0, 0)', colorScheme: 'normal', color: 'rgb(42, 37, 32)' });
  styleMap.set(chatPane, { backgroundColor: 'rgb(250, 247, 242)' });
  styleMap.set(scrim, { backgroundColor: 'rgba(0, 0, 0, 0.15)' });
  styleMap.set(shell, { backgroundColor: 'rgba(0, 0, 0, 0)' });
  styleMap.set(card, { position: 'relative', backgroundColor: 'rgb(33, 25, 24)' });

  const sandbox = {
    performance: { now: () => 1000 },
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    Path2D: class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} closePath() {} },
    Image: class { addEventListener() {} },
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    getComputedStyle: (node) => styleMap.get(node) || { backgroundColor: 'rgba(0, 0, 0, 0)', position: 'static', colorScheme: 'normal', color: '' },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setInterval(fn) { pollFn = fn; return 1; },
    clearInterval() {},
    setTimeout,
    clearTimeout,
    addEventListener() {},
    removeEventListener() {},
    document: {
      readyState: 'complete',
      hidden: false,
      location: { pathname: '/' },
      documentElement: html,
      head: makeNode(),
      body,
      createElement: () => makeNode(),
      getElementById: () => null,
      elementFromPoint: () => null,
      elementsFromPoint: () => [],
      querySelectorAll: (sel) => (sel.includes('surface-composer-card') ? [card] : []),
      addEventListener() {},
      removeEventListener() {},
    },
  };
  docRef = sandbox.document;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  const { expression } = buildInjectPayload();
  const res = vm.runInContext(expression, ctx);
  assert.equal(res.ok, true, res.error || 'mount failed');
  assert.equal(typeof pollFn, 'function');

  // 1. Browser pane open: body is transparent rgba(0, 0, 0, 0) + semi-transparent scrim,
  //    but chatPane is light -> must stay light (previously misdetected as dark).
  assert.equal(attrs.get('data-ag-cny27-theme'), 'light');

  // 2. Host auto-switches to dark mode via html.dark -> must switch to dark.
  htmlClasses.add('dark');
  pollFn();
  assert.equal(attrs.get('data-ag-cny27-theme'), 'dark');

  // 3. Host auto-switches back to light mode -> must return to light.
  htmlClasses.delete('dark');
  pollFn();
  assert.equal(attrs.get('data-ag-cny27-theme'), 'light');

  // 4. Transparent body + opaque dark chatPane (without .dark class) -> must switch to dark.
  styleMap.set(chatPane, { backgroundColor: 'rgb(30, 30, 30)' });
  pollFn();
  assert.equal(attrs.get('data-ag-cny27-theme'), 'dark');

  // 5. All backgrounds transparent -> falls back to colorScheme / dark text color -> light.
  styleMap.set(chatPane, { backgroundColor: 'rgba(0, 0, 0, 0)' });
  pollFn();
  assert.equal(attrs.get('data-ag-cny27-theme'), 'light');

  sandbox.__agCny27Voxel.destroy();
});

test('Warm light-mode background follows theme, skips punch-through & colored panels, detects HSL tokens, and hot-toggles cleanly', () => {
  let pollFn = null;
  let now = 1000;
  const htmlAttrs = new Map();
  const htmlClasses = new Set();
  const styleMap = new Map();

  let docRef = null;
  const makeNode = (init = {}) => {
    const nodeAttrs = new Map();
    const children = [];
    return {
      isConnected: true,
      get ownerDocument() { return docRef; },
      get firstElementChild() { return children[0] ?? null; },
      className: '',
      dataset: {},
      parentElement: null,
      style: { setProperty() {}, getPropertyValue: () => '' },
      classList: { contains: (c) => (init.classes ? init.classes.has(c) : false) },
      setAttribute(k, v) { nodeAttrs.set(k, String(v)); },
      removeAttribute(k) { nodeAttrs.delete(k); },
      toggleAttribute(k, f) { if (f) nodeAttrs.set(k, ''); else nodeAttrs.delete(k); },
      hasAttribute(k) { return nodeAttrs.has(k); },
      getAttribute(k) { return nodeAttrs.get(k) ?? null; },
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 600, bottom: 120, width: 600, height: 120 }),
      clientWidth: 600,
      clientHeight: 120,
      getContext: () => null,
      appendChild(child) { child.parentElement = this; children.push(child); return child; },
      remove() {},
      contains: () => false,
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      ...init,
    };
  };

  const html = makeNode({
    classes: htmlClasses,
    setAttribute(k, v) { htmlAttrs.set(k, String(v)); },
    removeAttribute(k) { htmlAttrs.delete(k); },
    hasAttribute(k) { return htmlAttrs.has(k); },
    getAttribute(k) { return htmlAttrs.get(k) ?? null; },
  });
  const body = makeNode({ parentElement: html });
  const sidebar = makeNode({ parentElement: body });
  const blueBanner = makeNode({ parentElement: body });
  const chatPane = makeNode({ parentElement: body });
  const shell = makeNode({ parentElement: chatPane });
  const card = makeNode({ parentElement: shell, closest: (sel) => (sel === '.surface-composer' ? shell : null) });

  let rootBgVar = '#ffffff';
  styleMap.set(html, {
    backgroundColor: 'rgba(0, 0, 0, 0)',
    colorScheme: 'normal',
    color: 'rgb(35, 35, 35)',
    getPropertyValue: (name) => (name === '--background' ? rootBgVar : ''),
  });
  // Transparent body simulates Electron browser pane punch-through.
  styleMap.set(body, {
    backgroundColor: 'rgba(0, 0, 0, 0)',
    backgroundImage: 'none',
    colorScheme: 'normal',
    color: 'rgb(35, 35, 35)',
    getPropertyValue: () => '',
  });
  styleMap.set(sidebar, { backgroundColor: 'rgb(245, 246, 248)' });
  styleMap.set(blueBanner, { backgroundColor: 'rgb(224, 242, 254)' });
  styleMap.set(chatPane, { backgroundColor: 'rgb(255, 255, 255)' });
  styleMap.set(shell, { backgroundColor: 'rgba(0, 0, 0, 0)' });
  styleMap.set(card, { position: 'relative', backgroundColor: 'rgb(255, 255, 255)' });

  const sandbox = {
    performance: { now: () => now },
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    Path2D: class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} closePath() {} },
    Image: class { addEventListener() {} },
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    getComputedStyle: (node) => {
      const base = styleMap.get(node) || { backgroundColor: 'rgba(0, 0, 0, 0)', position: 'static', colorScheme: 'normal', color: '', getPropertyValue: () => '' };
      // Simulate CSS override effect when warm-bg is active, proving withWarmSuspended prevents self-lock!
      if (htmlAttrs.get('data-ag-cny27-theme') === 'light' && htmlAttrs.has('data-ag-cny27-warm-bg')) {
        if (node.getAttribute?.('data-ag-cny27-warm-surface') === 'main') {
          return { ...base, backgroundColor: 'rgb(251, 244, 230)' };
        }
        if (node.getAttribute?.('data-ag-cny27-warm-surface') === 'chrome') {
          return { ...base, backgroundColor: 'rgb(244, 234, 215)' };
        }
      }
      return base;
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setInterval(fn) { pollFn = fn; return 1; },
    clearInterval() {},
    setTimeout,
    clearTimeout,
    addEventListener() {},
    removeEventListener() {},
    document: {
      readyState: 'complete',
      hidden: false,
      location: { pathname: '/' },
      documentElement: html,
      head: makeNode(),
      body,
      createElement: () => makeNode(),
      getElementById: () => null,
      elementFromPoint: () => null,
      elementsFromPoint: () => [],
      querySelectorAll: (sel) => {
        if (sel.includes('surface-composer-card')) return [card];
        if (sel.includes('aside')) return [sidebar, blueBanner];
        return [];
      },
      addEventListener() {},
      removeEventListener() {},
    },
  };
  docRef = sandbox.document;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  const { expression, codeHash } = buildInjectPayload({ enabled: true, lightWarmBackground: true });
  const res = vm.runInContext(expression, ctx);
  assert.equal(res.mounted, true);
  assert.equal(htmlAttrs.get('data-ag-cny27-theme'), 'light');
  assert.equal(htmlAttrs.get('data-ag-cny27-warm-bg'), 'color');
  assert.equal(chatPane.getAttribute('data-ag-cny27-warm-surface'), 'main');
  assert.equal(sidebar.getAttribute('data-ag-cny27-warm-surface'), 'chrome');
  assert.equal(body.getAttribute('data-ag-cny27-warm-surface'), null, 'Transparent punch-through body must stay untagged');
  assert.equal(blueBanner.getAttribute('data-ag-cny27-warm-surface'), null, 'Colored info banner must not be recolored');

  // Hot-sync config OFF without remounting -> warm attributes disappear cleanly.
  const syncOff = vm.runInContext(buildConfigSyncExpression({ lightWarmBackground: false }, codeHash), ctx);
  assert.equal(syncOff.ok, true);
  assert.equal(htmlAttrs.has('data-ag-cny27-warm-bg'), false);
  assert.equal(chatPane.getAttribute('data-ag-cny27-warm-surface'), null);
  assert.equal(sidebar.getAttribute('data-ag-cny27-warm-surface'), null);

  // Switch host --background to raw Tailwind HSL triplet and re-enable -> picks "hsl" mode.
  rootBgVar = '0 0% 100%';
  const syncOn = vm.runInContext(buildConfigSyncExpression({ lightWarmBackground: true }, codeHash), ctx);
  assert.equal(syncOn.ok, true);
  assert.equal(htmlAttrs.get('data-ag-cny27-warm-bg'), 'hsl');
  assert.equal(chatPane.getAttribute('data-ag-cny27-warm-surface'), 'main');

  // Host switches to dark mode purely via chatPane background (no .dark class) -> must NOT self-lock!
  styleMap.set(chatPane, { backgroundColor: 'rgb(28, 29, 32)' });
  now += 2500;
  pollFn();
  assert.equal(htmlAttrs.get('data-ag-cny27-theme'), 'dark');
  assert.equal(htmlAttrs.has('data-ag-cny27-warm-bg'), false);
  assert.equal(chatPane.getAttribute('data-ag-cny27-warm-surface'), null);

  // Back to light -> warm-bg automatically resumes.
  styleMap.set(chatPane, { backgroundColor: 'rgb(255, 255, 255)' });
  now += 2500;
  pollFn();
  assert.equal(htmlAttrs.get('data-ag-cny27-theme'), 'light');
  assert.equal(htmlAttrs.get('data-ag-cny27-warm-bg'), 'hsl');

  // Re-running buildInjectPayload with different config reuses existing instance via assetHash.
  const second = buildInjectPayload({ enabled: true, lightWarmBackground: false });
  const reused = vm.runInContext(second.expression, ctx);
  assert.equal(reused.reused, true);
  assert.equal(htmlAttrs.has('data-ag-cny27-warm-bg'), false);

  sandbox.__agCny27Voxel.destroy();
  assert.equal(htmlAttrs.has('data-ag-cny27-theme'), false);
  assert.equal(htmlAttrs.has('data-ag-cny27-warm-bg'), false);
  assert.equal(htmlAttrs.has('data-ag-cny27-warm-surfaces'), false);
});

test('Layer 1 discovers custom host CSS variables and Layer 2 harmonizes un-themed #fafafa sticky sidebar headers', () => {
  const htmlAttrs = new Map();
  const styleMap = new Map();
  const headChildren = [];

  let docRef = null;
  const makeNode = (init = {}) => {
    const nodeAttrs = new Map();
    const children = [];
    const node = {
      isConnected: true,
      get ownerDocument() { return docRef; },
      get firstElementChild() { return children[0] ?? null; },
      tagName: 'DIV',
      id: '',
      className: '',
      dataset: {},
      textContent: '',
      parentElement: null,
      children,
      style: { length: 0, setProperty() {}, getPropertyValue: () => '' },
      classList: { contains: () => false },
      setAttribute(k, v) { nodeAttrs.set(k, String(v)); },
      removeAttribute(k) { nodeAttrs.delete(k); },
      toggleAttribute(k, f) { if (f) nodeAttrs.set(k, ''); else nodeAttrs.delete(k); },
      hasAttribute(k) { return nodeAttrs.has(k); },
      getAttribute(k) { return nodeAttrs.get(k) ?? null; },
      matches: () => false,
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 260, bottom: 48, width: 260, height: 48 }),
      clientWidth: 260,
      clientHeight: 48,
      getContext: () => null,
      appendChild(child) { child.parentElement = this; children.push(child); return child; },
      remove() {
        const idx = headChildren.indexOf(this);
        if (idx >= 0) headChildren.splice(idx, 1);
        this.isConnected = false;
      },
      contains(other) {
        let cur = other;
        while (cur) {
          if (cur === this) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      ...init,
    };
    return node;
  };

  const html = makeNode({
    tagName: 'HTML',
    setAttribute(k, v) { htmlAttrs.set(k, String(v)); },
    removeAttribute(k) { htmlAttrs.delete(k); },
    hasAttribute(k) { return htmlAttrs.has(k); },
    getAttribute(k) { return htmlAttrs.get(k) ?? null; },
  });
  htmlAttrs.set('data-theme', 'light');
  const head = makeNode({
    tagName: 'HEAD',
    appendChild(child) { child.parentElement = this; headChildren.push(child); return child; },
  });
  const body = makeNode({ tagName: 'BODY', parentElement: html });
  // Sidebar div already warmed to #f4ead7 by Layer 1 (NOT an <aside> tag).
  const sidebarDiv = makeNode({
    tagName: 'DIV',
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 260, bottom: 800, width: 260, height: 800 }),
  });
  const scrollWrap = makeNode({ tagName: 'DIV' });
  // Hardcoded #fafafa sticky header ("Projects / Antigravity Lantern Fair")
  const stickyProjects = makeNode({ tagName: 'DIV' });
  const projectBtn = makeNode({ tagName: 'BUTTON' });
  const actionPillBtn = makeNode({
    tagName: 'BUTTON',
    getBoundingClientRect: () => ({ left: 16, top: 200, right: 116, bottom: 232, width: 100, height: 32 }),
  });
  const selectedConv = makeNode({ tagName: 'DIV' });
  const mainPane = makeNode({
    tagName: 'DIV',
    getBoundingClientRect: () => ({ left: 260, top: 0, right: 1200, bottom: 800, width: 940, height: 800 }),
  });
  const alreadyWarmCard = makeNode({
    tagName: 'DIV',
    getBoundingClientRect: () => ({ left: 300, top: 80, right: 800, bottom: 200, width: 500, height: 120 }),
  });
  const shell = makeNode({ tagName: 'DIV' });
  const card = makeNode({ tagName: 'DIV', closest: (sel) => (sel === '.surface-composer' ? shell : null) });

  body.appendChild(sidebarDiv);
  sidebarDiv.appendChild(scrollWrap);
  scrollWrap.appendChild(stickyProjects);
  scrollWrap.appendChild(projectBtn);
  scrollWrap.appendChild(actionPillBtn);
  scrollWrap.appendChild(selectedConv);
  body.appendChild(mainPane);
  mainPane.appendChild(alreadyWarmCard);
  mainPane.appendChild(shell);
  shell.appendChild(card);

  const rootVars = {
    '--background': '#f5f6f8',
    '--muted': '#745a44',
    '--accent': '#2563eb',
    '--secondary': '#e6e7e9',
    '--ag-sidebar-header-bg': '#fafafa',
    '--ag-surface-sticky': '#f8f9fa',
    '--ag-sidebar-dynamic': 'light-dark(#fafafa, #1e1e1e)',
    '--ag-accent-blue': '#3b82f6',
  };
  const fakeStyleSheet = {
    ownerNode: { id: 'host-app-css' },
    cssRules: [
      {
        // Simulates Tailwind v4 @layer theme wrapping :root
        cssRules: [
          {
            selectorText: ':root, :host',
            style: Object.assign(['--background', '--muted', '--accent', '--secondary', '--ag-sidebar-header-bg', '--ag-surface-sticky', '--ag-sidebar-dynamic', '--ag-accent-blue'], {}),
          },
        ],
      },
    ],
  };

  styleMap.set(html, {
    backgroundColor: 'rgba(0, 0, 0, 0)',
    getPropertyValue: (name) => rootVars[name] || '',
  });
  styleMap.set(body, { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', getPropertyValue: () => '' });
  styleMap.set(sidebarDiv, { backgroundColor: 'rgb(244, 234, 215)', position: 'relative' });
  styleMap.set(scrollWrap, { backgroundColor: 'rgba(0, 0, 0, 0)', position: 'relative' });
  styleMap.set(stickyProjects, { backgroundColor: 'rgb(250, 250, 250)', position: 'sticky' });
  // Rounded sidebar project header button with transparent border & Tailwind zero-alpha ring reset shadow
  styleMap.set(projectBtn, {
    backgroundColor: 'rgb(250, 250, 250)',
    position: 'static',
    borderRadius: '8px',
    boxShadow: 'rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'rgba(0, 0, 0, 0)',
  });
  // Visibly bordered/shadowed action pill button must stay untouched
  styleMap.set(actionPillBtn, {
    backgroundColor: 'rgb(255, 255, 255)',
    position: 'static',
    borderRadius: '8px',
    boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'rgb(220, 220, 220)',
  });
  styleMap.set(selectedConv, { backgroundColor: 'rgba(0, 0, 0, 0.06)', position: 'static' });
  styleMap.set(mainPane, { backgroundColor: 'rgb(251, 244, 230)', position: 'relative' });
  styleMap.set(alreadyWarmCard, { backgroundColor: 'rgb(255, 250, 240)', position: 'relative' });
  styleMap.set(shell, { backgroundColor: 'rgba(0, 0, 0, 0)' });
  styleMap.set(card, { position: 'relative', backgroundColor: 'rgb(255, 255, 255)' });

  function createTreeWalker(rootNode, _whatToShow, filter) {
    const queue = [];
    const visit = (n) => {
      for (const ch of n.children || []) {
        const verdict = filter.acceptNode(ch);
        if (verdict === 2) continue;
        if (verdict === 1) queue.push(ch);
        visit(ch);
      }
    };
    visit(rootNode);
    let idx = 0;
    return { nextNode: () => (idx < queue.length ? queue[idx++] : null) };
  }

  const sandbox = {
    performance: { now: () => 1000 },
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    Path2D: class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} closePath() {} },
    Image: class { addEventListener() {} },
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    getComputedStyle: (node) => {
      if (styleMap.has(node)) return styleMap.get(node);
      // Simulate browser resolving light-dark(#fafafa, #1e1e1e) on the live probe span
      const resolvedColor = node?.style?.color === 'light-dark(#fafafa, #1e1e1e)' ? 'rgb(250, 250, 250)' : '';
      return {
        backgroundColor: 'rgba(0, 0, 0, 0)',
        position: 'static',
        color: resolvedColor,
        getPropertyValue: (name) => rootVars[name] || '',
      };
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setInterval: () => 1,
    clearInterval() {},
    setTimeout,
    clearTimeout,
    addEventListener() {},
    removeEventListener() {},
    document: {
      readyState: 'complete',
      hidden: false,
      location: { pathname: '/' },
      documentElement: html,
      head,
      body,
      styleSheets: [fakeStyleSheet],
      createTreeWalker,
      createElement: (tag) => makeNode({ tagName: String(tag || 'DIV').toUpperCase() }),
      getElementById: (id) => headChildren.find((n) => n.id === id) || null,
      elementFromPoint: () => null,
      elementsFromPoint: () => [],
      querySelectorAll: (sel) => (sel.includes('surface-composer-card') ? [card] : []),
      addEventListener() {},
      removeEventListener() {},
    },
  };
  docRef = sandbox.document;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  const { expression } = buildInjectPayload({ enabled: true, lightWarmBackground: true });
  const res = vm.runInContext(expression, ctx);
  assert.equal(res.mounted, true);

  // Layer 1 dynamic CSS token style discovered neutral light host tokens,
  // while preserving dark text --muted (#745a44) and chromatic --accent (#2563eb).
  const tokenStyleNode = headChildren.find((n) => n.id === 'ag-cny27-warm-tokens');
  assert.ok(tokenStyleNode, 'Expected dynamic warm token style element');
  assert.match(tokenStyleNode.textContent, /--background:#fbf4e6 !important/);
  assert.match(tokenStyleNode.textContent, /--secondary:#f1e4cd !important/);
  assert.match(tokenStyleNode.textContent, /--ag-sidebar-header-bg:#f4ead7 !important/);
  assert.match(tokenStyleNode.textContent, /--ag-sidebar-dynamic:#f4ead7 !important/);
  assert.match(tokenStyleNode.textContent, /--ag-surface-sticky:#fbf4e6 !important/);
  assert.doesNotMatch(tokenStyleNode.textContent, /--muted:/, 'Dark text --muted must never be overridden');
  assert.doesNotMatch(tokenStyleNode.textContent, /--accent:/, 'Chromatic --accent must never be overridden');
  assert.doesNotMatch(tokenStyleNode.textContent, /--ag-accent-blue/);

  // Layer 2 gap-filler caught #fafafa sticky header & flat sidebar button, preserved pill button, selected row & already-warm card
  assert.equal(htmlAttrs.get('data-ag-cny27-warm-surfaces'), '1');
  assert.equal(stickyProjects.getAttribute('data-ag-cny27-warm-surface'), 'chrome');
  assert.equal(projectBtn.getAttribute('data-ag-cny27-warm-surface'), 'chrome');
  assert.equal(actionPillBtn.getAttribute('data-ag-cny27-warm-surface'), null, 'Rounded bordered pill button must stay native');
  assert.equal(selectedConv.getAttribute('data-ag-cny27-warm-surface'), null, 'Translucent selected pill must stay native');
  assert.equal(alreadyWarmCard.getAttribute('data-ag-cny27-warm-surface'), null, 'Layer-1 already-warmed card must not be re-tagged');

  // Clean destroy removes dynamic token style and all surface tags
  sandbox.__agCny27Voxel.destroy();
  assert.equal(headChildren.some((n) => n.id === 'ag-cny27-warm-tokens'), false);
  assert.equal(htmlAttrs.has('data-ag-cny27-warm-surfaces'), false);
  assert.equal(stickyProjects.getAttribute('data-ag-cny27-warm-surface'), null);
});

test('Sidecar settings panel server persists config, wakes daemon, triggers firework, and enforces loopback origin security', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-panel-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfgPath = path.join(dir, 'config.json');

  // Direct writeConfig / resetConfig round-trip
  const savedDirect = writeConfig({ lightWarmBackground: false, unknownField: 123, targetFps: 999 }, cfgPath);
  assert.equal(savedDirect.lightWarmBackground, false);
  assert.equal(savedDirect.targetFps, 120);
  assert.equal(Object.hasOwn(savedDirect, 'unknownField'), false);
  assert.equal(readConfig(cfgPath).lightWarmBackground, false);
  const resetDirect = resetConfig(cfgPath);
  assert.deepEqual(resetDirect, { ...DEFAULT_CONFIG });

  let wakeCalls = 0;
  let fireworkCalls = 0;
  const server = createFallbackHttpServer({
    configPath: cfgPath,
    getLiveStatus: () => ({ running: true, attachedWindows: 2, cdpPort: 9222 }),
    onConfigChanged: () => { wakeCalls += 1; },
    onTriggerFirework: async () => { fireworkCalls += 1; return { ok: true, windows: 2 }; },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(() => resolve())));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  // Static HTML/CSS/JS/logo routes
  const htmlRes = await fetch(`${base}/`);
  assert.equal(htmlRes.status, 200);
  const htmlText = await htmlRes.text();
  assert.ok(htmlText.includes('白天暖色背景'));
  assert.equal((await fetch(`${base}/panel.css`)).status, 200);
  assert.equal((await fetch(`${base}/panel.js`)).status, 200);
  assert.equal((await fetch(`${base}/logo.svg`)).status, 200);

  // GET /api/state
  const stateRes = await fetch(`${base}/api/state`);
  assert.equal(stateRes.status, 200);
  const stateJson = await stateRes.json();
  assert.equal(stateJson.config.lightWarmBackground, true);
  assert.equal(stateJson.status.attachedWindows, 2);

  // POST /api/config updates config atomically and wakes daemon
  const patchRes = await fetch(`${base}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ lightWarmBackground: false, sparksEnabled: false, targetFps: 45 }),
  });
  assert.equal(patchRes.status, 200);
  const patchJson = await patchRes.json();
  assert.equal(patchJson.config.lightWarmBackground, false);
  assert.equal(patchJson.config.sparksEnabled, false);
  assert.equal(patchJson.config.targetFps, 45);
  assert.equal(wakeCalls, 1);
  assert.equal(readConfig(cfgPath).lightWarmBackground, false);

  // POST /api/firework
  const fwRes = await fetch(`${base}/api/firework`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'plugin://antigravity-lantern-fair--daemon' },
    body: '{}',
  });
  assert.equal(fwRes.status, 200);
  assert.deepEqual(await fwRes.json(), { ok: true, windows: 2 });
  assert.equal(fireworkCalls, 1);

  // POST /api/reset restores default true
  const resetRes = await fetch(`${base}/api/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: '{}',
  });
  assert.equal(resetRes.status, 200);
  assert.equal((await resetRes.json()).config.lightWarmBackground, true);
  assert.equal(wakeCalls, 2);

  // Rejects foreign Origin and invalid JSON
  const evilOrigin = await fetch(`${base}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: JSON.stringify({ enabled: false }),
  });
  assert.equal(evilOrigin.status, 403);
  const badJson = await fetch(`${base}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: '{bad',
  });
  assert.equal(badJson.status, 400);

  // Verify official SidecarApp registration path via mock SDK
  const routes = [];
  let ran = false;
  class MockResponse {
    constructor(body, opts = {}) { this.body = body; this.opts = opts; }
  }
  class MockSidecarApp {
    page(route, handler) { routes.push(['PAGE', route, handler]); }
    api(route, handler, method) { routes.push([method, route, handler]); }
    run() { ran = true; }
  }
  const sdkPanel = await startPanelServer({
    port: 49999,
    useSdk: true,
    configPath: cfgPath,
    loadSdk: async () => ({ SidecarApp: MockSidecarApp, Response: MockResponse }),
  });
  assert.equal(sdkPanel.mode, 'sidecar_sdk');
  assert.equal(ran, true);
  assert.ok(routes.some(([m, r]) => m === 'PAGE' && r === '/'));
  assert.ok(routes.some(([m, r]) => m === 'GET' && r === '/api/state'));
  assert.ok(routes.some(([m, r]) => m === 'POST' && r === '/api/config'));
  assert.ok(routes.some(([m, r]) => m === 'POST' && r === '/api/reset'));
  assert.ok(routes.some(([m, r]) => m === 'POST' && r === '/api/firework'));
});

test('shouldRenewLease immediately renews heartbeat when pollIntervalMs changes lease TTL', () => {
  // Initial mount must renew immediately
  assert.equal(shouldRenewLease({ now: 1000, lastLeaseAt: 0, lastLeaseMs: 0, leaseMs: 30000, leaseRenewInterval: 10000 }), true);
  // Steady state within renewal window skips redundant heartbeat
  assert.equal(shouldRenewLease({ now: 4000, lastLeaseAt: 1000, lastLeaseMs: 30000, leaseMs: 30000, leaseRenewInterval: 10000 }), false);
  // Poll interval raised 2s -> 15s (leaseMs 30s -> 225s, renewInterval -> 75s): must renew immediately!
  assert.equal(shouldRenewLease({ now: 4000, lastLeaseAt: 1000, lastLeaseMs: 30000, leaseMs: 225000, leaseRenewInterval: 75000 }), true);
  // Poll interval lowered 15s -> 2s: must renew immediately to sync shorter TTL too
  assert.equal(shouldRenewLease({ now: 5000, lastLeaseAt: 4000, lastLeaseMs: 225000, leaseMs: 30000, leaseRenewInterval: 10000 }), true);
  // Regular periodic renewal when interval elapses
  assert.equal(shouldRenewLease({ now: 11000, lastLeaseAt: 1000, lastLeaseMs: 30000, leaseMs: 30000, leaseRenewInterval: 10000 }), true);
});

test('createWakeableSleeper preserves wake signals raised during an active poll tick', async () => {
  const sleeper = createWakeableSleeper();

  // Case 1: wake() arrives while tick is busy (before sleep() is entered) -> next sleep returns immediately
  sleeper.consumePending();
  sleeper.wake();
  assert.equal(sleeper.isPending(), true);
  const t0 = Date.now();
  await sleeper.sleep(15000);
  assert.ok(Date.now() - t0 < 200, 'Pending wake signal must skip full poll sleep');

  // Case 2: wake() arrives while actively sleeping -> interrupts timer immediately
  sleeper.consumePending();
  const t1 = Date.now();
  const waiting = sleeper.sleep(15000);
  setTimeout(() => sleeper.wake(), 15);
  await waiting;
  assert.ok(Date.now() - t1 < 500, 'Wake signal during sleep must interrupt timer promptly');
});
