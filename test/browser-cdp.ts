// End-to-end smoke test. Only connect to a Chrome profile created by this test.
// The fixture serves plain host markup with no renderer or plugin code.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import type { getStatus } from '../src/inject.ts';
import { syncPluginFiles } from '../src/install-plugin.ts';
import { PLUGIN_NAME } from '../src/cdp/port.ts';
import { pluginFixture } from './plugin-fixture.ts';

const { chromium }: typeof import('playwright') = createRequire(import.meta.url)('playwright');

async function listen(server: Server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return address.port;
}

test('Native Node sidecar mounts, hot-syncs, survives navigation and detaches from a local Chrome fixture', async t => {
  const { root, target, daemon, env } = pluginFixture(t);
  syncPluginFiles(undefined, target);
  const dbPath = path.join(env.ANTIGRAVITY_DATA_DIR, 'conversations', 'active.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    db.exec('CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB)');
    db.prepare('INSERT INTO gen_metadata (data) VALUES (?)').run(
      Buffer.from([10, 14, 74, 6, 82, 4, 8, 37, 32, 100, 34, 4, 16, 20, 40, 80]));
  } finally {
    db.close();
  }
  const before = fs.readFileSync(dbPath);
  const profile = path.join(root, 'chrome');
  const browser = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless: true, viewport: { width: 1024, height: 450 },
    args: ['--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0'],
  });
  const host = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(`<!doctype html><html data-theme="light"><title>Antigravity fixture</title>
      <style>
        .surface-composer-card {margin:90px 20px 0;width:766px;height:92px;position:relative}
        .agy-composer-footer {height:36px;position:absolute;bottom:0;left:0}
      </style>
      <section data-cascade-id="active"><div class="surface-composer">
        <div class="surface-composer-card">
          <div contenteditable="true" role="textbox">Offline</div>
          <div class="agy-composer-footer"><button data-testid="send-button">Submit</button></div>
        </div>
      </div></section>`);
  });

  try {
    const origin = 'http://127.0.0.1:' + await listen(host);
    const page = browser.pages()[0];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(8000);
    await page.goto(origin);
    const port = Number(fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
    assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
    env.AG_CDP_PORT = String(port);
    const run = async (...args: string[]) => {
      const { stdout } = await promisify(execFile)(process.execPath, args, { env, cwd: target, timeout: 15000 });
      return stdout;
    };
    const status = async (): Promise<Awaited<ReturnType<typeof getStatus>>> =>
      JSON.parse(await run('src/inject.ts', '--status'));
    const initial = await status();
    assert.equal(initial.eligibleWindows, 1);
    assert.equal(initial.latestTelemetry.contextPct, 37);
    assert.equal(initial.latestTelemetry.cacheHitPct, 80);
    assert.match(await run('src/inject.ts'), /"mounted":true/);
    const meter = page.locator('.ag-cny27-garland[data-pct="37"]');
    await meter.waitFor({ state: 'attached' });

    const viewer = await browser.newPage();
    await viewer.goto(origin + '/viewer/ignored');
    await page.bringToFront();
    const reserved = createServer();
    const panelPort = await listen(reserved);
    await new Promise<void>(resolve => reserved.close(() => resolve()));
    env.AG_LANTERN_UI_PORT = String(panelPort);
    const child = spawn(process.execPath, ['main.ts'], { env, cwd: daemon });
    let log = '';
    child.stdout.on('data', chunk => { log += chunk; });
    child.stderr.on('data', chunk => { log += chunk; });
    const post = async (action: string, body: object = {}) => {
      const result = await fetch('http://127.0.0.1:' + panelPort + '/api/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      assert.ok(result.ok, log);
      return result.json();
    };
    try {
      for (let i = 0; i < 150 && !log.includes('Settings panel listening'); i++) await delay(50);
      assert.match(log, /Settings panel listening/);
      assert.equal((await status()).daemonPid, child.pid);
      const street = await page.locator('.ag-cny27-passage').elementHandle();
      await post('config', { marketHour: 'xu', marketScene: 'summer', marketWeather: 'rain', pollIntervalMs: 800 });
      const active = page.locator('.ag-cny27-stage[data-scene="summer"][data-weather="rain"][data-hour="xu"]');
      await active.waitFor();
      assert.ok(await street.evaluate(node => node.isConnected), 'A config update remounted the street');
      assert.equal(await page.locator('.ag-cny27-stage').count(), 1);
      assert.equal(await viewer.locator('.ag-cny27-stage').count(), 0);
      assert.deepEqual(await post('firework'), { ok: true, windows: 1 });
      await page.locator('.ag-cny27-stage[data-state="complete"]').waitFor();
      await page.reload();
      await active.waitFor();
      await meter.waitFor({ state: 'attached' });
      await post('config', { enabled: false });
      await page.locator('.ag-cny27-stage').waitFor({ state: 'detached' });
      await post('reset');
      await page.locator('.ag-cny27-stage').waitFor();

      fs.writeFileSync(env.AG_HOST_CONFIG_PATH, JSON.stringify({ plugins: { [PLUGIN_NAME]: { enabled: false } } }));
      await page.locator('.ag-cny27-stage').waitFor({ state: 'detached' });
      for (let i = 0; i < 100 && child.exitCode === null; i++) await delay(50);
      assert.equal(child.exitCode, 0, log);
      assert.equal((await status()).daemonRunning, false);
      await page.reload();
      assert.equal(await page.locator('[data-ag-cny27-owned]').count(), 0);
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const closed = once(child, 'exit');
        child.kill();
        await closed;
      }
    }
    fs.writeFileSync(env.AG_HOST_CONFIG_PATH, '{}');
    assert.match(await run('src/inject.ts'), /"mounted":true/);
    assert.match(await run('src/remove.ts'), /"removed":true/);
    assert.equal(await page.locator('[data-ag-cny27-owned]').count(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(fs.readFileSync(dbPath), before);
  } finally {
    await browser.close();
    host.closeAllConnections();
    await new Promise<void>(resolve => host.close(() => resolve()));
  }
});
