// Exercise the shipped JS through the same HTTP routes used by preview and the sidecar.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import type { Server } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { createPreviewServer } from '../preview/serve.ts';
import { createFallbackHttpServer } from '../sidecars/daemon/panel-server.ts';
import { DEFAULT_CONFIG, readConfig } from '../src/cdp/port.ts';

async function withPage(browser: Browser, server: Server, check: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1024, height: 820 } });
  const errors: string[] = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const origin = 'http://127.0.0.1:' + address.port;
    page.on('request', request => {
      if (new URL(request.url()).origin !== origin) errors.push('Unexpected request to ' + request.url());
    });
    await page.goto(origin);
    await check(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

async function checkPreview(page: Page) {
  const stage = page.locator('.ag-cny27-stage');
  await stage.waitFor();
  assert.equal(await page.locator('#hours button').count(), 12);
  await page.click('#scenes [data-scene="winter"]');
  await page.click('#weather [data-weather="snow"]');
  await page.click('#hours [data-hour="hai"]');
  await page.keyboard.press('ArrowRight');
  assert.equal(await stage.getAttribute('data-hour'), 'zi');
  assert.equal(await stage.getAttribute('data-scene'), 'winter');
  assert.equal(await stage.getAttribute('data-weather'), 'snow');
  await page.click('#scenes [data-scene="classic"]');
  assert.ok(await page.isDisabled('#b-effects'));
  await page.click('#b-season-tour');
  assert.equal(await stage.getAttribute('data-scene'), 'spring');
  assert.equal(await stage.getAttribute('data-weather'), 'snow');
  await page.click('#b-tour');
  assert.equal(await page.getAttribute('#b-season-tour', 'aria-pressed'), 'false');
  assert.equal(await stage.getAttribute('data-hour'), 'chou');
  await page.click('#b-local');
  assert.equal(await page.getAttribute('#b-tour', 'aria-pressed'), 'false');
  await page.click('#b-high');
  assert.equal(await page.textContent('#mock-level'), '92%');
  await page.click('#b-compact');
  assert.equal(await page.textContent('#mock-level'), '20%');
  await page.fill('.mock-editor', '上元灯市');
  await page.press('.mock-editor', 'Enter');
  assert.equal(await page.textContent('.mock-editor'), '');
  await page.click('#b-think');
  await page.locator('.ag-cny27-stage[data-state="thinking"]').waitFor();
  await page.click('#b-think');
  assert.equal(await page.textContent('#mock-level'), '35%');
  await page.click('#native');
  assert.equal(await stage.count(), 0);
  await page.click('#fair');
  await stage.waitFor();
  assert.equal(await stage.getAttribute('data-scene'), 'spring');
  assert.equal(await stage.getAttribute('data-weather'), 'snow');
}

export async function checkBrowserPages(browser: Browser) {
  await withPage(browser, createPreviewServer(), checkPreview);

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-panel-ui-'));
  const configPath = path.join(temp, 'config.json');
  let fireworks = 0;
  const server = createFallbackHttpServer({
    configPath,
    getLiveStatus: () => ({ running: true, attachedWindows: 2, cdpPort: 9222 }),
    onTriggerFirework: async () => ({ ok: true, windows: ++fireworks }),
  });
  try {
    await withPage(browser, server, async page => {
      await page.locator('#status-pill[data-tone="ok"]').waitFor();
      assert.equal(await page.textContent('#status-text'), '已连接 2 个窗口');
      assert.equal(await page.locator('#market-hours input').count(), 12);
      const click = async (selector: string, endpoint = 'config') => {
        const [posted] = await Promise.all([
          page.waitForResponse(response =>
            response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/' + endpoint),
          page.click(selector),
        ]);
        assert.ok(posted.ok());
        await page.locator('#btn-reset:enabled').waitFor();
      };

      await click('[name=marketScene][value=summer]');
      await click('[name=marketWeather][value=rain]');
      await click('[name=marketHour][value=you]');
      await click('[data-fps="45"]');
      await click('#sw-warm-bg');
      assert.deepEqual(readConfig(configPath), {
        ...DEFAULT_CONFIG, marketScene: 'summer', marketWeather: 'rain', marketHour: 'you',
        targetFps: 45, lightWarmBackground: false,
      });
      await click('[name=marketScene][value=classic]');
      assert.ok(await page.isDisabled('[name=marketWeather][value=rain]'));
      assert.ok(await page.isDisabled('#sw-season-effects'));
      await click('[name=marketScene][value=autumn]');
      assert.ok(await page.isChecked('[name=marketWeather][value=rain]'));
      assert.ok(await page.isChecked('[name=marketHour][value=you]'));
      await click('#sw-local-time');
      assert.equal(readConfig(configPath).marketHour, 'auto');
      await click('#btn-firework', 'firework');
      assert.equal(fireworks, 1);
      await click('#sw-enabled');
      assert.ok(await page.isDisabled('#btn-firework'));
      assert.ok(await page.isDisabled('[data-fps="45"]'));
      await click('#btn-reset', 'reset');
      assert.deepEqual(readConfig(configPath), DEFAULT_CONFIG);
      assert.ok(await page.isEnabled('#btn-firework'));
      assert.equal(await page.textContent('#fps-label'), '30 FPS');
    });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log('PASS: preview controls, keyboard, tours and sidecar settings, persistence, reset and firework');
}
