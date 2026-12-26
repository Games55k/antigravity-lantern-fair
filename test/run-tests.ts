#!/usr/bin/env node
// Automated verification suite for antigravity-lantern-fair (zero external dependencies).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CONFIG, ROOT_DIR, readConfig } from '../src/cdp/port.ts';
import { isEligibleAntigravityPage } from '../src/cdp/transport.ts';
import { decodeFields, firstField, fieldString } from '../src/telemetry/protobuf-lite.ts';
import { readActiveTelemetry, isSqliteAvailable } from '../src/telemetry/context-reader.ts';
import {
  buildConfigSyncExpression,
  buildInjectPayload,
  buildTelemetryPushExpression,
  LAUNCH_FIREWORK_EXPRESSION,
  TEARDOWN_EXPRESSION,
} from '../src/compiler/build-payload.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running antigravity-lantern-fair test suite...\n');

test('CDP target filter accepts Antigravity pages and rejects devtools/launchpad/plugin', () => {
  assert.equal(isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'vscode-file://vscode-app/workbench.html', title: 'Antigravity' }), true);
  assert.equal(isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'app://antigravity/index.html', title: 'Antigravity' }), true);
  assert.equal(isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'http://127.0.0.1:3000/', title: 'Antigravity' }), true);
  assert.equal(isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'devtools://devtools/bundled/inspector.html', title: 'DevTools' }), false);
  assert.equal(isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'plugin://swarm--swarm_board-1/', title: 'Swarm' }), false);
  assert.equal(isEligibleAntigravityPage({ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'file:///app/launchpad.html', title: 'Launchpad' }), false);
  assert.equal(isEligibleAntigravityPage({ type: 'iframe', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x', url: 'app://antigravity/index.html', title: 'Antigravity' }), false);
});

test('Protobuf wire decoder decodes varint and string fields cleanly', () => {
  // field 1 (varint 42) + field 2 (string "hi")
  const buf = Buffer.from([0x08, 42, 0x12, 0x02, 0x68, 0x69]);
  const map = decodeFields(buf);
  assert.equal(firstField(map, 1), 42);
  assert.equal(fieldString(map, 2), 'hi');
});

test('Read-only SQLite telemetry reader executes safely without throwing', () => {
  const data = readActiveTelemetry({ allowLatest: false });
  assert.equal(typeof data.contextPct, 'number');
  assert.ok(data.contextPct >= 0 && data.contextPct <= 100);
  if (isSqliteAvailable()) {
    assert.equal(data.available, true);
  }
});

test('Bundle compiler produces valid zero-syntax-error CDP eval expressions', () => {
  const example = path.join(ROOT_DIR, 'config.example.json');
  const cfg = readConfig(example);
  assert.deepEqual(JSON.parse(fs.readFileSync(example, 'utf8')), DEFAULT_CONFIG);
  assert.equal(cfg.lightWarmBackground, true);
  const { expression, codeHash, assetHash } = buildInjectPayload(cfg, { contextPct: 45 });
  assert.ok(codeHash.length === 16);
  assert.ok(assetHash.length === 16);
  assert.ok(expression.includes('__agCny27VoxelFactory'));
  new Function(expression);
  new Function(buildConfigSyncExpression(cfg, codeHash));
  new Function(LAUNCH_FIREWORK_EXPRESSION);
  new Function(buildTelemetryPushExpression({ conversationId: 'test', contextPct: 68, cacheHitPct: 92 }));
  new Function(TEARDOWN_EXPRESSION);
});

test('The paintings, street, walking cycles and garland are embedded offline', () => {
  const { expression } = buildInjectPayload();
  const images = [...expression.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)];
  const assets = ['lantern-fair.webp', 'moon-city.webp', 'market-rim.webp', 'garland.webp', 'walkers.webp',
    'lane.webp', 'stalls.webp', 'vendors.webp', 'shoppers.webp', 'neighbors.webp', 'ram-poses.webp',
    'season-props.webp', 'shoppers-winter.webp', ...['spring','summer','autumn','winter'].flatMap(key =>
      [`market-rim-${key}.webp`, `stalls-${key}.webp`])];
  assert.equal(images.length, assets.length);
  for (const file of assets) {
    const bytes = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', file));
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.ok(images.some(([, value]) => Buffer.from(value, 'base64').equals(bytes)));
  }
  const rim = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'market-rim.webp'));
  assert.equal(rim.toString('ascii', 12, 16), 'VP8X');
  assert.ok(rim[20] & 0x10, 'The street needs a transparent silhouette');
  assert.equal((rim.readUIntLE(24, 3) + 1) / (rim.readUIntLE(27, 3) + 1), 512 / 56);
  const garland = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'garland.webp'));
  assert.ok(garland[20] & 0x10);
  assert.equal(garland.readUIntLE(24, 3) + 1, 112 * 8);
  assert.equal(garland.readUIntLE(27, 3) + 1, 40 * 8);
  const walkers = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'walkers.webp'));
  assert.ok(walkers[20] & 0x10);
  assert.equal(walkers.readUIntLE(24, 3) + 1, 16 * 28 * 4);
  assert.equal(walkers.readUIntLE(27, 3) + 1, 13 * 32 * 4);
  const lane = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'lane.webp'));
  assert.ok(lane[20] & 0x10);
  assert.equal(lane.readUIntLE(24, 3) + 1, 192 * 4);
  assert.equal(lane.readUIntLE(27, 3) + 1, 56 * 4);
  type Atlas = [name: string, width: number, height: number];
  const atlases: Atlas[] = [
    ['season-props', 128, 32], ['shoppers-winter', 448, 192],
    ...['spring','summer','autumn','winter'].flatMap<Atlas>(key =>
      [[`market-rim-${key}`, 512, 56], [`stalls-${key}`, 192, 80]]),
    ['stalls', 192, 80], ['vendors', 288, 84], ['shoppers', 448, 192],
    ['neighbors', 16*28, 7*32], ['ram-poses', 16*40, 4*32]
  ];
  for (const [file, width, height] of atlases) {
    const atlas = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', file + '.webp'));
    assert.ok(atlas[20] & 0x10, file + ' must have a transparent background');
    assert.equal(atlas.readUIntLE(24, 3) + 1, width*4);
    assert.equal(atlas.readUIntLE(27, 3) + 1, height*4);
  }
  assert.equal(expression.includes('/src/runtime/'), false);
});

test('Only configuration and assets invalidate the live skin, not telemetry', () => {
  const first = buildInjectPayload({ sparksEnabled: true, lightWarmBackground: true }, { contextPct: 10 });
  const update = buildInjectPayload({ sparksEnabled: true, lightWarmBackground: true }, { contextPct: 60 });
  const quiet = buildInjectPayload({ sparksEnabled: false, lightWarmBackground: false }, { contextPct: 60 });
  assert.equal(first.codeHash, update.codeHash);
  assert.notEqual(first.codeHash, quiet.codeHash);
  assert.equal(first.assetHash, quiet.assetHash);
});

test('The skin never reserves a banner or changes the host box size', () => {
  const css = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'composer-skin.css'), 'utf8');
  for (const [, selectors, rules] of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    if (!/\[data-ag-cny27-(card|shell)/.test(selectors)) continue;
    assert.doesNotMatch(rules, /(?:^|;)\s*(?:margin|padding|border-width|border|(?:min-|max-)?(?:width|height))\s*:/);
  }
  assert.match(css, /\.ag-cny27-stage\s*\{[^}]*position:\s*absolute/);
  assert.match(css, /\.ag-cny27-frieze\s*\{[^}]*position:\s*absolute/);
});

test('Security & hygiene gates: zero innerHTML, zero :has(), 100% ASCII CSS, no blind host var overrides', () => {
  const css = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'composer-skin.css'), 'utf8');
  const runtime = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'lantern-composer.js'), 'utf8');
  const panelJs = fs.readFileSync(path.join(ROOT_DIR, 'sidecars', 'daemon', 'panel.js'), 'utf8');
  assert.equal(/:has\s*\(/.test(css), false, 'CSS must not use :has()');
  assert.equal(/[^\x00-\x7F]/.test(css), false, 'CSS must be 100% ASCII');
  assert.equal(/(?:^|[;\s])--(?:muted|accent|secondary|background)\s*:/.test(css), false, 'CSS must not blindly override host tokens statically');
  assert.equal(/innerHTML/.test(runtime), false, 'Runtime must not use innerHTML');
  assert.equal(/innerHTML/.test(panelJs), false, 'Panel UI must not use innerHTML');
});

console.log(`\nAll ${passed} tests passed!`);
