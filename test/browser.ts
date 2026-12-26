// Optional integration suite. Run with Playwright and Chrome available.
// Uses a fresh document without any user data, not a live Antigravity session.
import { checkBrowserPages } from './browser-pages.ts';
import type { Page, Locator } from 'playwright';
import type { Config } from '../src/shared/config.ts';
import type { AnimationState } from '../src/shared/types.ts';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import {
  buildInjectPayload, buildTelemetryPushExpression, READ_ACTIVE_CONV_EXPRESSION, TEARDOWN_EXPRESSION
} from '../src/compiler/build-payload.ts';

declare global {
  interface Window { motionResumed: Promise<void> }
}

interface Frame {
  position: string;
  pointerEvents: string;
  height: number;
  bottom: number;
  ratio: number;
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  assert.ok(result, 'Expected a visible element at ' + locator);
  return result;
}

const { chromium }: typeof import('playwright') = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function checkSidebarButton() {
  const page = await browser.newPage();
  try {
    await page.setContent(`<!doctype html><html data-theme="light"><style>
      body[data-agy-theme] .agy-sidebar-raised {
        background-color: var(--onyx-raised, #fff);
        box-shadow: inset 0 0 0 1px #0001, 0 1px 2px #0001;
      }
      body[data-agy-theme].dark .agy-sidebar-raised { background-color: #15151a }
    </style><body data-agy-theme="onyx">
      <nav data-testid="sidebar-navigation-items">
        <a href="#" data-testid="new-conversation-button" class="agy-sidebar-raised">+ New Conversation</a>
        <a href="#" class="agy-sidebar-raised">Plugins</a>
      </nav></body></html>`);
    const button = page.getByTestId('new-conversation-button');
    const background = (node: Locator) => node.evaluate(el => getComputedStyle(el).backgroundColor);
    const native = await background(button);
    const bounds = await button.boundingBox();
    await page.evaluate(buildInjectPayload().expression);
    assert.equal(await background(button), 'rgb(244, 234, 215)');
    assert.equal(await background(page.getByText('Plugins')), native);
    assert.deepEqual(await button.boundingBox(), bounds);
    await button.hover();
    assert.equal(await background(button), 'rgb(239, 224, 198)');
    await page.mouse.down();
    assert.equal(await background(button), 'rgb(235, 217, 188)');
    await page.mouse.up();
    await page.evaluate(() => window.__agCny27Voxel!.syncConfig({ lightWarmBackground: false }));
    assert.equal(await background(button), native);
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
      document.body.classList.add('dark');
      window.__agCny27Voxel!.syncConfig({ lightWarmBackground: true });
    });
    assert.equal(await background(button), 'rgb(21, 21, 26)');
  } finally {
    await page.close();
  }
}

// Use the composited frame so the roof filters, canvas lamps and the painting
// below the street all count. Ignore the light host background and gray shadows.
async function marketLights(page: Page, street: Locator) {
  const bounds = await box(street);
  const png = await page.screenshot({ clip: { ...bounds, height: bounds.height + 36 } });
  return page.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    function warmPixels(x: number, y: number, width: number, height: number) {
      const pixels = ctx.getImageData(x, y, width, height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] > 180 && pixels[i] - pixels[i + 2] > 65) count++;
      }
      return count;
    }
    // Separate samples on the 766px fixture prevent a bright sign or a
    // single lit window from hiding the loss of a whole row of lanterns.
    return {
      gate: warmPixels(0, 0, 215, 54),
      lanterns: warmPixels(260, 8, 245, 19),
      stalls: warmPixels(260, 28, 245, 24),
      teaHouse: warmPixels(632, 14, 126, 40),
      painting: warmPixels(630, 57, 130, 34),
    };
  }, png.toString('base64'));
}

// Local watches are independent of Beijing festival dates and the host theme.
async function checkMarketHours(markup: string) {
  const page = await browser.newPage({
    viewport: { width: 900, height: 400 }, timezoneId: 'America/Los_Angeles', reducedMotion: 'reduce',
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(3500);
  try {
    const midnight = Date.parse('2027-02-06T00:00:00-08:00');
    await page.clock.install({ time: midnight - 3604000 });
    await page.clock.pauseAt(midnight - 3600300);
    await page.setContent(markup);
    assert.equal((await page.evaluate<{ mounted: boolean }>(buildInjectPayload().expression)).mounted, true);
    const stage = page.locator('.ag-cny27-stage');
    const street = page.locator('.ag-cny27-passage');
    const house = page.locator('.ag-cny27-walkers');
    const sign = page.locator('.ag-cny27-days');
    const sync = (patch: Partial<Config>) => page.evaluate(config => window.__agCny27Voxel!.syncConfig(config), patch);
    const select = (marketHour: Config['marketHour']) => sync({ marketHour });
    const hour = () => stage.getAttribute('data-hour');
    const scene = () => stage.getAttribute('data-scene');
    const weather = () => stage.getAttribute('data-weather');
    const plaque = async () => {
      const value = await sign.getAttribute('data-value');
      assert.ok(value, 'Expected a market sign');
      return value;
    };
    const time = async (ms: number) => {
      await page.clock.setSystemTime(midnight + ms);
      await page.clock.runFor(620);
    };
    const busy = async (on: boolean, cancel = false) => {
      await page.locator('[data-testid=input-cancel-button]').evaluate((stop: HTMLElement, { on, cancel }) => {
        if (cancel) stop.click();
        stop.hidden = !on;
        (stop.previousElementSibling as HTMLElement).hidden = on;
      }, { on, cancel });
      await page.clock.runFor(650);
    };
    const sameStreet = await street.elementHandle();
    assert.equal(await scene(), 'winter');
    assert.equal(await hour(), 'hai');
    assert.equal(await plaque(), '新春大吉');
    await page.clock.runFor(800);
    assert.equal(await hour(), 'zi');
    await time(0);
    assert.equal(await hour(), 'zi');
    await time(3600000);
    assert.equal(await hour(), 'chou');
    await page.locator('.ag-cny27-passage[data-open="3"]').waitFor({ state: 'attached' });

    // The automatic calendar rolls over at local midnight even with a pinned
    // watch. Construct the boundary in the browser so it follows local DST.
    const seasons = ['spring','summer','autumn','winter'] as const;
    await select('shen');
    for (const [i, season] of seasons.entries()) {
      const boundary = await page.evaluate(month => +new Date(2027, month, 1), 2 + 3*i);
      await page.clock.setSystemTime(boundary - 1500);
      await page.clock.runFor(800);
      assert.equal(await scene(), seasons[(i+3)%4]);
      await page.clock.runFor(1500);
      assert.equal(await scene(), season);
      assert.equal(await hour(), 'shen');
    }
    await select('auto');
    // Los Angeles is still on February 19 when Beijing begins Lantern Festival.
    await time(13 * 86400000 + 9 * 3600000);
    assert.equal(await plaque(), '上元灯会');
    await time(14 * 86400000);
    assert.equal(await stage.getAttribute('data-festival'), 'lantern');
    assert.equal(await plaque(), '上元灯会');
    await time(15 * 86400000);
    assert.equal(await stage.getAttribute('data-festival'), '', 'Do not repeat the Lantern Festival');
    assert.equal(await plaque(), '寒夜留灯');
    await time(3600000);
    assert.equal(await stage.getAttribute('data-festival'), '');

    const watches = ['zi','chou','yin','mao','chen','si','wu','wei','shen','you','xu','hai'] as const;
    const evenings = { spring: /^(桃花灯市|杏花微雨)$/, summer: /^夏夜流萤$/,
      autumn: /^桂香满街$/, winter: /^冬夜听雪$/ };
    const roofs = new Set<string>(), noons = new Set<string>();
    for (const season of seasons) {
      const previous = await hour();
      await sync({ marketScene: season });
      assert.equal(await hour(), previous, 'Switching seasons should preserve the active watch');
      for (const key of watches) {
        await select(key);
        assert.equal(await scene(), season);
        assert.equal(await hour(), key);
        assert.equal(await street.getAttribute('data-open'), '3', season + ' ' + key);
        assert.equal((await plaque()).length, 4);
        if (key === 'wu') noons.add(await page.locator('.ag-cny27-horizon').evaluate((c: HTMLCanvasElement) => c.toDataURL()));
        if (season === 'spring' && key === 'mao') {
          assert.equal(await weather(), 'rain');
          assert.equal(await plaque(), '春雨初市');
        }
        if (key === 'xu') {
          assert.match(await plaque(), evenings[season]);
          if (season === 'winter') assert.equal(await weather(), 'snow');
          if (season === 'summer') assert.equal(await weather(), 'clear');
          for (const [area, pixels] of Object.entries(await marketLights(page, street))) {
            assert.ok(pixels > 100, `${season} lost the evening lights in ${area}`);
          }
        }
      }
      // Reduced motion leaves the seasonal scene visible and stationary.
      const url = await page.locator('.ag-cny27-roofs').first().evaluate(async el => {
        const img = new Image();
        img.src = getComputedStyle(el).backgroundImage.slice(5,-2);
        await img.decode();
        return img.src;
      });
      assert.ok(url.startsWith('data:image/webp;base64,'));
      roofs.add(url);
      const frozen = await house.evaluate((c: HTMLCanvasElement) => c.toDataURL());
      await page.clock.runFor(1200);
      assert.ok(await house.evaluate((c: HTMLCanvasElement, frame) => c.toDataURL() === frame, frozen), season);
    }
    assert.equal(roofs.size, 4, 'Each season should have its own street render');
    assert.equal(noons.size, 4, 'Noon scenery should vary between seasons');

    await sync({ marketScene: 'summer', marketHour: 'xu', seasonEffects: false });
    assert.equal(await plaque(), '荷塘月色');
    await sync({ seasonEffects: true });
    assert.equal(await plaque(), '夏夜流萤');
    for (const marketWeather of ['snow','mist','clear','rain'] as const) {
      await sync({ marketWeather });
      assert.equal(await weather(), marketWeather);
      assert.equal(await scene(), 'summer');
      assert.equal(await hour(), 'xu');
    }
    assert.equal(await plaque(), '灯下听雨');
    await sync({ marketScene: 'classic', marketHour: 'auto' });
    assert.equal(await weather(), 'clear');
    assert.equal(await hour(), 'chou');
    assert.equal(await plaque(), '新春大吉');
    await sync({ marketWeather: 'auto' });

    const lights: Record<string, Record<string, number>> = {};
    const landscapes = new Set<string>();
    for (const [i, key] of watches.entries()) {
      await select(key);
      assert.equal(await hour(), key);
      assert.equal(await street.getAttribute('data-stalls'), '3', key);
      assert.equal(await street.getAttribute('data-open'), '3', key);
      if (['zi', 'chou', 'yin', 'xu'].includes(key)) {
        assert.equal(await street.getAttribute('data-shoppers'), key === 'xu' ? '2' : '1', key);
        lights[key] = await marketLights(page, street);
      }
      assert.ok((await plaque()).startsWith('子丑寅卯辰巳午未申酉戌亥'[i]));
      landscapes.add(await page.locator('.ag-cny27-horizon').evaluate((c: HTMLCanvasElement) => c.toDataURL()));
    }
    for (const [area, evening] of Object.entries(lights.xu)) {
      assert.ok(evening > 100, `Missing evening illumination in ${area}`);
      for (const key of ['zi', 'chou', 'yin']) {
        assert.ok(lights[key][area] >= evening * .45,
          `${key} lost warm light in ${area}: ${lights[key][area]} pixels vs ${evening} at dusk`);
      }
    }
    assert.ok(landscapes.size >= 9, 'Expected changing daylight, stars and first light');
    assert.ok(await sameStreet.evaluate(n => n.isConnected), 'The hour switch must not remount the street');
    await time(12 * 3600000);
    assert.equal(await hour(), 'hai', 'The fixed watch must stay pinned');
    await select('auto');
    assert.equal(await hour(), 'wu');
    assert.equal(await street.getAttribute('data-open'), '3');
    await select('zi');
    assert.equal(await street.getAttribute('data-region'), 'inside');
    await sync({ fireworksEnabled: false });
    await busy(true);
    await busy(false);
    await page.clock.runFor(2500);
    assert.equal(await house.getAttribute('data-keep'), 'true', 'Keep a steady lamp even without fireworks');
    await page.locator('[role=combobox]').dispatchEvent('input');
    assert.equal(await house.getAttribute('data-keep'), 'false');
    await busy(true);
    await busy(false, true);
    assert.equal(await house.getAttribute('data-keep'), 'false', 'Cancellation must not leave a signal');

    // Chromium delivers the media event outside Playwright's virtual clock.
    await page.evaluate(() => {
      window.motionResumed = new Promise<void>(resolve =>
        matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => resolve(), { once: true }));
    });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => window.motionResumed);
    await page.clock.runFor(400);
    await busy(true);
    await page.clock.runFor(2600);
    assert.equal(await street.getAttribute('data-region'), 'bridge', 'Night watch leaves the tea house');
    for (const marketScene of [...seasons, 'classic'] as const) {
      await sync({ marketScene });
      await page.clock.runFor(65);
      assert.equal(await street.getAttribute('data-region'), 'bridge', 'Keep the traveller on the bridge');
      assert.equal(await hour(), 'zi');
      assert.equal(await scene(), marketScene);
    }
    await busy(false);
    assert.equal(await house.getAttribute('data-keep'), 'true');
    await select('mao');
    await page.clock.runFor(1650);
    assert.equal(await street.getAttribute('data-open'), '3');
    assert.equal(await street.getAttribute('data-region'), 'bridge', 'Do not reset the journey');
    assert.equal(await house.getAttribute('data-keep'), 'false');
    await select('xu');
    await page.clock.runFor(200);
    await select('chou');
    await page.clock.runFor(1700);
    assert.equal(await hour(), 'chou', 'Interrupted transitions must land on the latest watch');
    assert.equal(await street.getAttribute('data-open'), '3');
    assert.equal(await street.getAttribute('data-shoppers'), '1');
    await page.evaluate(TEARDOWN_EXPRESSION);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

// Drive a full crossing on a separate clock. Keep the real-time tests below
// independent of frame rate and catch even a brief transition at the doorway.
async function checkJourney(markup: string, expression: string) {
  const route = await browser.newPage({ viewport: { width: 900, height: 400 } });
  const errors: string[] = [];
  route.on('pageerror', error => errors.push(error.message));
  route.setDefaultTimeout(3500);
  try {
    const now = Date.now();
    await route.clock.install({ time: now });
    await route.clock.pauseAt(now + 1500);
    await route.setContent(markup);
    assert.equal((await route.evaluate<{ mounted: boolean }>(expression)).mounted, true);
    await route.clock.runFor(200);
    const passage = route.locator('canvas.ag-cny27-passage');
    await route.locator('canvas.ag-cny27-passage[data-region="stall"]').waitFor();
    // The bearer shares the street with independently moving shoppers.
    const position = () => passage.evaluate(canvas => Number(canvas.dataset.bearerX));
    const shoppers = () => passage.evaluate(canvas => Number(canvas.dataset.shoppers));
    const visits = await passage.evaluateHandle(canvas => {
      const history = [canvas.dataset.region];
      new MutationObserver(() => {
        if (canvas.dataset.region !== history.at(-1)) history.push(canvas.dataset.region);
      }).observe(canvas, { attributes: true, attributeFilter: ['data-region'] });
      return history;
    });
    // Sample each bank and the market independently while the bearer is still
    // at the tower. Exclude the overhead lamps, the ram's keeper and the doors.
    const actors = await route.locator('.ag-cny27-frieze').evaluateHandle(rim => {
      const stall = rim.querySelector<HTMLCanvasElement>('canvas.ag-cny27-visitors')!;
      const bridge = rim.querySelector<HTMLCanvasElement>('canvas.ag-cny27-walkers')!;
      const street = rim.querySelector<HTMLCanvasElement>('canvas.ag-cny27-passage')!;
      const sample = (canvas: HTMLCanvasElement, x: number, width: number, y = 22, height = 33) => {
        const k = canvas.width / canvas.clientWidth;
        const left = (x - canvas.offsetLeft) * k;
        return canvas.getContext('2d')!.getImageData(left, y*k, width*k, height*k).data;
      };
      const encounters = new Set<string>();
      const observer = new MutationObserver(() => {
        if (stall.dataset.greeting === 'true') encounters.add('stall');
        if (bridge.dataset.ram === 'curious') encounters.add('ram');
        if (bridge.dataset.yielding === 'true') encounters.add('bridge');
      });
      observer.observe(rim, { subtree: true, attributes: true,
        attributeFilter: ['data-greeting', 'data-ram', 'data-yielding'] });
      return {
        encounters, observer,
        frame: () => ({
          market: sample(street, 280, 208, 31, 20), stall: sample(stall, 128, 40),
          ram: sample(bridge, 10, 29), bridge: sample(bridge, 53, 92)
        })
      };
    });
    const idleFrame = () => actors.evaluateHandle(a => a.frame());
    const early = await idleFrame();
    const thinking = (show: boolean) => route.locator('[data-testid=input-cancel-button]').evaluate((stop: HTMLElement, on) => {
      if (!on) stop.click();
      stop.hidden = !on;
      (stop.previousElementSibling as HTMLElement).hidden = on;
    }, show);
    await route.clock.runFor(2000);
    assert.equal(await passage.getAttribute('data-stalls'), '3');
    assert.equal(await shoppers(), 2, 'Expected two shoppers before thinking');
    const middle = await idleFrame();
    await route.clock.runFor(2000);
    const { solid, changed, active } = await actors.evaluate((a, [early, middle]) => {
      const last = a.frame();
      const difference = (p: Uint8ClampedArray, q: Uint8ClampedArray, minAlpha: number) => {
        let solid = 0, changed = 0;
        for (let i = 0; i < p.length; i += 4) {
          if (p[i+3] > 200) solid++;
          if (Math.max(p[i+3], q[i+3]) < minAlpha) continue;
          if (Math.abs(p[i]-q[i]) + Math.abs(p[i+1]-q[i+1]) +
              Math.abs(p[i+2]-q[i+2]) + Math.abs(p[i+3]-q[i+3]) > 32) changed++;
        }
        return { solid: solid*4/p.length, changed: changed*4/p.length };
      };
      // Silhouettes on the banks should move, not just their soft glows.
      const active = (['stall', 'ram', 'bridge'] as const).filter(k =>
        difference(middle[k], last[k], 192).changed > .001 ||
        difference(early[k], middle[k], 192).changed > .001);
      return { ...difference(middle.market, last.market, 0), active };
    }, [early, middle]);
    await Promise.all([early.dispose(), middle.dispose()]);
    assert.deepEqual(active, ['stall', 'ram', 'bridge'], 'Idle motion is missing on a bank');
    assert.deepEqual(await actors.evaluate(a => [...a.encounters]), [], 'Greeted the traveller before departure');
    assert.ok(solid > .1, 'The middle street should contain visible stalls');
    assert.ok(changed > .003, 'The idle market is frozen');
    assert.deepEqual(await visits.jsonValue(), ['stall'], 'Left the stall before thinking');
    await thinking(true);
    await route.clock.runFor(5000);
    assert.equal(await passage.getAttribute('data-region'), 'street');
    assert.ok(await shoppers() >= 4, 'More visitors should enter during thinking');
    assert.deepEqual(await actors.evaluate(a => [...a.encounters]), ['stall'],
      'Only the nearby stall should respond at departure');
    await thinking(false);
    await route.clock.runFor(1500);
    assert.equal(await route.locator('.ag-cny27-stage').getAttribute('data-state'), 'idle');
    const parked = await position();
    assert.ok(parked > 310 && parked < 380, 'The painted traveller should be between the lamp posts');
    await route.clock.runFor(3500);
    assert.equal(await shoppers(), 2, 'The market should settle back to its idle crowd');
    assert.equal(await position(), parked, 'The painted traveller did not stop');
    assert.deepEqual(await visits.jsonValue(), ['stall', 'street'], 'Moved on after cancellation');
    await thinking(true);
    await route.clock.runFor(1200);
    assert.ok(await position() > parked + 10, 'The traveller did not continue towards the bridge');
    for (let i = 0; i < 15 && !(await visits.jsonValue()).includes('inside'); i++) {
      await route.clock.runFor(2000);
    }
    assert.deepEqual((await visits.jsonValue()).slice(0, 5), ['stall', 'street', 'bridge', 'door', 'inside'],
      'The lantern bearer must resume her walk, cross the bridge and enter the tea house');
    assert.deepEqual(await actors.evaluate(a => {
      a.observer.disconnect();
      return [...a.encounters];
    }), ['stall', 'ram', 'bridge'], 'Missing or out-of-order greetings on the way to the tea house');
    await actors.dispose();
    assert.ok(await route.locator('canvas.ag-cny27-walkers').evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')!.getImageData(159*4,45*4,10*4,2*4).data;
      let solid = 0;
      for (let i = 3; i < pixels.length; i += 4) solid += Number(pixels[i] > 220);
      return solid > .85*pixels.length/4;
    }), 'The two lattice doors should close behind the traveller');
    await route.clock.runFor(6000);
    assert.deepEqual((await visits.jsonValue()).slice(5, 7), ['door', 'bridge'],
      'The traveller must come back out through the door before returning across the bridge');
    await visits.dispose();
    assert.deepEqual(errors, []);
  } finally {
    await route.close();
  }
}

try {
  await checkBrowserPages(browser);
  await checkSidebarButton();
  const page = await browser.newPage({ viewport: { width: 900, height: 400 } });
  page.setDefaultTimeout(3500);
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('request', req => errors.push('Unexpected request: ' + req.url().slice(0, 64)));
  await page.setContent(`<!doctype html><html data-theme="light"><style>
    * { box-sizing:border-box }
    body { margin:0; font:14px/24px sans-serif }
    section { padding-top:90px }
    .surface-composer {
      position:relative; margin:auto; width:min(768px, 100vw - 32px);
      padding:1px; border-radius:21px; background:rgb(249,249,249);
      box-shadow:0 0 0 4px #fff, 0 0 0 5px #ececec;
    }
    .surface-composer-card { padding:4px; overflow:visible; border-radius:20px }
    .input { position:relative }
    [contenteditable=true] { padding:8px; min-height:40px; overflow-wrap:anywhere }
    .pointer-events-none { position:absolute; inset:8px; margin:0; pointer-events:none }
    [contenteditable=true]:not(:empty) + p { display:none }
    .agy-composer-footer { height:32px; display:flex; align-items:center; gap:6px; white-space:nowrap }
    .agy-composer-footer button { border:0; padding:2px; font-size:12px; height:28px }
    .action { width:28px }
    #ag-pulse-status-bar { margin-left:auto }
    @media(max-width:714px) {
      #ag-pulse-status-bar { display:none }
      .tools { margin-left:auto }
    }
    @media(max-width:404px) { .tools, .variant { display:none } .mic { margin-left:auto } }
    </style><body>
    <aside data-cascade-id="not-active"><button aria-label="Stop generating">unrelated</button></aside>
    <section data-cascade-id="current"><div class="surface-composer" data-testid="agent-input-box">
    <div class="surface-composer-card">
    <div class="input">
      <div role="combobox" contenteditable="true"></div>
      <p class="pointer-events-none">Ask anything, @ to mention, / for actions</p>
    </div>
    <div class="agy-composer-footer" data-testid="composer-footer">
      <button>+</button>
      <button data-testid="model-selector-trigger">Gemini<span class="variant"> 4 Neon High</span> ⌄</button>
      <div id="ag-pulse-status-bar"></div>
      <button class="tools">Turbo ⌄</button>
      <button class="mic">Mic</button>
      <button class="action" data-testid="send-button">↑</button>
      <button class="action" data-testid="input-cancel-button" hidden>■</button>
    </div></div></div></section></body></html>`);
  await page.evaluate(() => {
    const shadow = document.getElementById('ag-pulse-status-bar')!.attachShadow({ mode: 'open' });
    for (const [label, title] of [
      ['Token · Cache', '180.5 · 4.7M · 92.4%'], ['Limits', '5h 91% · Wk 54%'],
      ['Context window', 'Ctx 88% (452.5K / 512K)']
    ]) {
      const chip = document.createElement('button');
      chip.setAttribute('aria-label', label);
      chip.title = title;
      chip.textContent = label === 'Context window' ? '88% · 3T' : title;
      shadow.appendChild(chip);
    }
  });
  const shell = page.locator('.surface-composer');
  const card = page.locator('.surface-composer-card');
  const footer = page.locator('.agy-composer-footer');
  const editor = page.locator('[contenteditable=true]');
  const stage = page.locator('.ag-cny27-stage');
  const frieze = card.locator('.ag-cny27-frieze');
  const cancel = page.locator('[data-testid=input-cancel-button]');
  const model = page.locator('[data-testid=model-selector-trigger]');
  const action = footer.locator('.action:visible');
  const geometry = () => Promise.all([shell, card, editor, footer, model, action].map(n => n.boundingBox()));
  const shellPaint = () => shell.evaluate(node => {
    const { backgroundColor, boxShadow } = getComputedStyle(node);
    return { backgroundColor, boxShadow, marked: node.hasAttribute('data-ag-cny27-shell') };
  });
  const nativePaint = await shellPaint();
  assert.equal(nativePaint.backgroundColor, 'rgb(249, 249, 249)');
  assert.notEqual(nativePaint.boxShadow, 'none');
  async function checkFrame() {
    assert.deepEqual(await shellPaint(), {
      backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none', marked: true
    });
    await frieze.waitFor({ state: 'visible' });
    assert.equal(await frieze.getAttribute('aria-hidden'), 'true');
    const frame = await frieze.evaluate(node => new Promise<Frame>(resolve => {
      // Bounding boxes alone miss clipping by an ancestor's overflow or paint containment.
      const observer = new IntersectionObserver(([entry]) => {
        observer.disconnect();
        const { position, pointerEvents } = getComputedStyle(node);
        const { height, bottom } = entry.boundingClientRect;
        resolve({ position, pointerEvents, height, bottom, ratio: entry.intersectionRatio });
      });
      observer.observe(node);
    }));
    assert.equal(frame.position, 'absolute');
    assert.equal(frame.pointerEvents, 'none');
    assert.ok(frame.height >= 24 && frame.bottom <= (await box(card)).y + 2,
      'Frieze must stay above the card except for its two-pixel seam');
    assert.ok(frame.ratio > .98, 'Outer artwork must not be clipped');
    const [west, east] = await Promise.all(['parade', 'garden'].map(side =>
      card.locator('.ag-cny27-' + side).boundingBox()));
    const bounds = await box(card);
    assert.ok(west);
    assert.ok(west.x >= bounds.x && west.x + west.width <= bounds.x + bounds.width);
    if (east) {
      assert.ok(west.x + west.width <= east.x, 'Street halves overlap at ' + bounds.width);
      assert.ok(east.x + east.width <= bounds.x + bounds.width);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const control of [editor, model, action]) {
      assert.ok(await control.evaluate(node => {
        const b = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      }), 'Host controls must still receive clicks');
    }
  }
  const baseline = await geometry();
  const markup = await page.content();
  assert.ok(baseline[1]);
  assert.equal(baseline[1].width, 766);
  assert.equal(baseline[1].height, 80);
  // The original crowd, procession and firework checks need a fully open street.
  const { expression } = buildInjectPayload({ marketScene: 'classic', marketHour: 'xu' }, { contextPct: 14.2 });
  assert.equal(await page.evaluate(READ_ACTIVE_CONV_EXPRESSION), 'current');
  assert.equal((await page.evaluate<{ mounted: boolean }>(expression)).mounted, true);
  assert.deepEqual(await geometry(), baseline);
  await checkFrame();
  // Actions over either the stall or the new central street must stay clickable.
  const parade = card.locator('.ag-cny27-parade');
  const garden = card.locator('.ag-cny27-garden');
  const passage = card.locator('canvas.ag-cny27-passage');
  assert.equal((await box(passage)).width, (await box(frieze)).width);
  assert.equal(await passage.evaluate(n => getComputedStyle(n).pointerEvents), 'none');
  assert.equal(await parade.locator('.ag-cny27-roofs').evaluate(async node => {
    const image = new Image();
    image.src = getComputedStyle(node).backgroundImage.slice(5, -2);
    await image.decode();
    return image.naturalWidth / image.naturalHeight;
  }), 512 / 56);
  const isClear = (node: Locator) => node.evaluate(n => !n.hasAttribute('data-obstructed'));
  assert.ok(await isClear(parade) && await isClear(garden));
  // The new-chat workspace picker sits above the card but inside the shell.
  // It changes the shell height without resizing the card.
  await page.setViewportSize({width:900,height:460});
  await page.locator('section').evaluate(n => n.style.paddingTop = '128px');
  await shell.evaluate(node => {
    const picker = document.createElement('button');
    picker.id = 'workspace-picker';
    picker.style.cssText = 'display:block;width:410px;height:36px';
    picker.onclick = () => picker.remove();
    node.prepend(picker);
  });
  await page.waitForFunction(() => {
    const rim = document.querySelector('.ag-cny27-frieze')!.getBoundingClientRect();
    return rim.bottom <= document.getElementById('workspace-picker')!.getBoundingClientRect().top + 1;
  });
  assert.ok(await isClear(parade) && await isClear(passage) && await isClear(garden));
  await page.locator('#workspace-picker').click();
  await page.waitForFunction(() => {
    const rim = document.querySelector('.ag-cny27-frieze')!.getBoundingClientRect();
    return Math.abs(rim.bottom-document.querySelector('.surface-composer-card')!.getBoundingClientRect().top) < 3;
  });
  await page.locator('section').evaluate(n => n.style.removeProperty('padding-top'));
  const checkFade = async (part: string, entering: boolean) => {
    const result = await card.locator('.ag-cny27-' + part).evaluate(node => {
      const fade = node.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === 'opacity');
      if (!fade?.effect) return null;
      const { delay = 0, duration } = fade.effect.getTiming();
      if (typeof duration !== 'number') return null;
      const sample = (u: number) => {
        fade.currentTime = delay + duration*u;
        return Number(getComputedStyle(node).opacity);
      };
      const samples = [.05, .5, .95].map(sample);
      fade.finish();
      return {samples,duration};
    });
    assert.ok(result, part + ' changed visibility without fading');
    const [a,b,c] = result.samples;
    assert.ok(entering ? a < b && b < c : a > b && b > c, 'Expected a gradual fade');
    return result.duration;
  };
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.ag-cny27-parade')!).opacity === '1');
  for (const [part, x] of [['parade', 12], ['passage', 310]] as const) {
    await shell.evaluate((node, left) => {
      const action = document.createElement('button');
      action.id = 'above';
      action.style.cssText = `position:absolute;bottom:100%;left:${left}px;width:150px;height:42px`;
      action.onclick = () => action.remove();
      node.appendChild(action);
      document.dispatchEvent(new Event('scroll'));
    }, x);
    const covered = card.locator(`.ag-cny27-${part}[data-obstructed]`);
    await covered.waitFor({ state: 'attached' });
    const away = await checkFade(part, false);
    assert.ok(await isClear(garden));
    if (part === 'passage') assert.ok(await isClear(parade));
    await page.locator('#above').click();
    await page.evaluate(() => document.dispatchEvent(new Event('scroll')));
    await covered.waitFor({ state: 'detached' });
    const back = await checkFade(part, true);
    assert.ok(back > away, 'The street should yield quickly and reappear gently');
    assert.ok(await isClear(parade) && await isClear(passage));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.ag-cny27-passage')!).opacity === '1');
  }
  await editor.focus();
  await checkFrame();
  assert.equal((await page.evaluate<{ reused: boolean }>(expression)).reused, true);
  assert.equal(await stage.count(), 1);
  assert.equal(await stage.getAttribute('data-state'), 'idle');
  const walkers = garden.locator('canvas.ag-cny27-walkers');
  await walkers.waitFor();
  assert.deepEqual(await walkers.boundingBox(), await garden.boundingBox());
  assert.deepEqual(await walkers.evaluate((n: HTMLCanvasElement) => [n.width, n.height, getComputedStyle(n).pointerEvents]),
    [1024, 224, 'none']);
  // Compare opaque silhouettes over the arch, ignoring soft glows and other
  // animated layers. Wait for the artwork to decode again after each remount.
  async function bridgeFrame() {
    const frame = await page.waitForFunction(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.ag-cny27-garden canvas.ag-cny27-walkers');
      if (!canvas) return false;
      const { data, width } = canvas.getContext('2d')!.getImageData(50 * 4, 13 * 4, 84 * 4, 43 * 4);
      const columns = new Array<number>(width).fill(0);
      for (let i = 0; i < data.length / 4; i++) {
        if (data[i * 4 + 3] >= 192) columns[i % width]++;
      }
      return columns.some(Boolean) && columns;
    }, null, { polling: 50 });
    const pixels = await frame.jsonValue();
    await frame.dispose();
    assert.ok(pixels);
    return pixels;
  }
  async function expectParked(reason: string) {
    await page.waitForTimeout(1100);
    const parked = await passage.getAttribute('data-bearer-x');
    assert.ok(parked, 'Expected the bearer to be on the street');
    await page.waitForTimeout(200);
    assert.equal(await passage.getAttribute('data-bearer-x'), parked, reason);
  }
  const resting = await bridgeFrame();
  assert.ok(resting.some(height => height < 43 * 4), 'Walkers must leave the sky transparent');
  const strand = card.locator('.ag-cny27-garland');
  const expectLevel = async (pct: number) => {
    await page.waitForFunction(p => {
      const target = document.querySelector<HTMLElement>('.ag-cny27-garland')!.dataset;
      return target.pct === String(p) && target.whole === String(Math.floor(p / 5)) &&
        document.querySelector<HTMLElement>('.ag-cny27-sparks')!.dataset.lit === '10';
    }, pct);
  };
  const compacting = card.locator('.ag-cny27-garland[data-action="compact"]');
  const panel = page.locator('[aria-label="Context window"]');
  const setPanel = (pct: number, cap = 512) => panel.evaluate((node: HTMLElement, [value, cap]) => {
    node.title = 'Ctx ' + value + '% (used / ' + cap + 'K)';
    node.textContent = value + '% · 3T';
  }, [pct, cap]);
  await strand.waitFor({ state: 'visible' });
  await expectLevel(88);
  assert.ok((await box(strand)).x + (await box(strand)).width < 900);
  assert.equal(await strand.evaluate(n => getComputedStyle(n).pointerEvents), 'none');
  assert.equal(await card.locator('.ag-cny27-track, .ag-cny27-meter').count(), 0);
  await page.evaluate(buildTelemetryPushExpression({ conversationId: 'current', contextPct: 26 }));
  await expectLevel(88);
  await setPanel(100);
  await expectLevel(100);
  assert.equal(await compacting.count(), 0);
  assert.equal(await passage.getAttribute('data-region'), 'stall', 'Bearer left the stall while idle');
  await setPanel(12);
  await compacting.waitFor();
  await expectLevel(12);
  await compacting.waitFor({ state: 'detached' });
  await setPanel(92);
  await expectLevel(92);
  await setPanel(12,1024);
  await expectLevel(12);
  assert.equal(await compacting.count(), 0, 'Capacity changed');
  await setPanel(85);
  await expectLevel(85);
  const dashboard = await page.locator('#ag-pulse-status-bar').evaluateHandle(node => {
    node.remove();
    return node;
  });
  await expectLevel(26);
  assert.equal(await compacting.count(), 0, 'Source changed');
  await page.locator('section').evaluate(node => node.dataset.cascadeId = 'next');
  await expectLevel(0);
  await page.evaluate(buildTelemetryPushExpression({ conversationId: 'current', contextPct: 55 }));
  await expectLevel(0);
  await page.evaluate(buildTelemetryPushExpression({ conversationId: 'next', contextPct: 100 }));
  await expectLevel(100);
  await footer.evaluate((node, panel) => node.querySelector('.tools')!.before(panel), dashboard);
  await expectLevel(85);
  assert.equal(await compacting.count(), 0);
  await dashboard.dispose();

  const busy = (on: boolean) => cancel.evaluate((node: HTMLElement, show) => {
    node.hidden = !show;
    (node.previousElementSibling as HTMLElement).hidden = show;
  }, on);
  const until = (state: AnimationState) => page.locator('.ag-cny27-stage[data-state="' + state + '"]').waitFor();
  await busy(true);
  await until('thinking');
  await expectLevel(85);
  await checkFrame();
  await busy(false);
  await page.waitForTimeout(100);
  await busy(true);
  const crossing = await bridgeFrame();
  await page.waitForTimeout(450);
  assert.equal(await stage.getAttribute('data-state'), 'thinking');
  assert.notDeepEqual(await bridgeFrame(), crossing, 'No visible steps during thinking');
  await busy(false);
  await until('complete');
  await expectParked('Bearer kept moving after completion');
  await busy(true);
  await until('thinking');
  const resumed = await bridgeFrame();
  await page.waitForTimeout(300);
  assert.notDeepEqual(await bridgeFrame(), resumed, 'Walkers did not resume on the next request');
  await cancel.click();
  await busy(false);
  await until('idle');
  await expectParked('Bearer kept moving after cancellation');

  for (const width of [766, 681, 680, 576, 575, 520, 466, 465, 386, 385, 376, 371, 370, 354, 352, 332, 331]) {
    // 16px page gutters, plus a 1px shell on either side.
    await page.setViewportSize({ width: width + 34, height: 400 });
    if (width < 766) {
      await strand.waitFor({ state: 'hidden' });
      assert.equal(await card.locator('.ag-cny27-track, .ag-cny27-meter').count(), 0);
    }
    assert.equal((await box(card)).width, width);
    if (width === 520) {
      await page.waitForFunction(() => {
        const street = document.querySelector<HTMLCanvasElement>('canvas.ag-cny27-passage');
        return street && Number(street.dataset.stalls) < 3;
      });
    }
    if (width <= 385) assert.equal(await passage.isVisible(), false);
    if (width > 331 && width <= 385) {
      for (const marketScene of ['spring', 'summer', 'autumn', 'winter'] as const) {
        await page.evaluate(marketScene => window.__agCny27Voxel!.syncConfig({marketScene}),marketScene);
        await frieze.locator('.ag-cny27-visitors[data-booth="' + marketScene + '"]').waitFor();
        await checkFrame();
      }
      await page.evaluate(() => window.__agCny27Voxel!.syncConfig({marketScene:'classic'}));
    }
    assert.equal(await page.locator('#ag-pulse-status-bar').isVisible(), width > 680);
    assert.equal(await page.locator('.tools').isVisible(), width > 370);
    for (const text of ['', '使用长文本检查遮挡。'.repeat(10)]) {
      await editor.fill(text);
      await page.waitForTimeout(110);
      await checkFrame();
      const art = await box(page.locator('.ag-cny27-painting'));
      assert.ok(art.y + art.height <= (await box(footer)).y);
      const painted = await geometry();
      await page.evaluate(() => window.__agCny27Voxel!.syncConfig({ enabled: false }));
      assert.deepEqual(await geometry(), painted);
      assert.deepEqual(await shellPaint(), nativePaint);
      assert.equal(await frieze.count(), 0);
      await page.evaluate(() => window.__agCny27Voxel!.syncConfig({ enabled: true }));
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 900, height: 440 });
  await strand.waitFor({ state: 'visible' });
  await page.locator('canvas.ag-cny27-passage[data-stalls="3"]').waitFor();
  await setPanel(20);
  await expectLevel(20);
  assert.equal(await strand.getAttribute('data-action'), 'still');
  const still = await bridgeFrame();
  const actorCanvases = frieze.locator('canvas.ag-cny27-passage, canvas.ag-cny27-visitors, canvas.ag-cny27-walkers');
  assert.equal(await actorCanvases.count(), 3);
  // Warm up readback first. Chrome can switch the backing store to the CPU
  // on the second read, rounding translucent colors differently by one bit.
  const parked = await frieze.evaluateHandle(rim => {
    const canvases = rim.querySelectorAll<HTMLCanvasElement>('canvas.ag-cny27-passage, canvas.ag-cny27-visitors, canvas.ag-cny27-walkers');
    return Array.from(canvases, canvas => {
      const pixels = () => canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height).data;
      pixels();
      const before = pixels();
      return () => {
        const after = pixels();
        return canvas.isConnected && after.length === before.length &&
          after.every((value, i) => value === before[i]);
      };
    });
  });
  await busy(true);
  await until('thinking');
  await page.waitForTimeout(450);
  assert.deepEqual(await bridgeFrame(), still, 'Walkers ignored reduced motion');
  assert.deepEqual(await parked.evaluate(checks => checks.map(check => check())), [true,true,true],
    'The street, stall or bridge ignored reduced motion');
  await parked.dispose();
  await page.evaluate(() => window.__agCny27Voxel!.syncConfig({contextMeterEnabled:false}));
  assert.equal(await strand.isVisible(), false);
  assert.equal(await card.locator('.ag-cny27-track, .ag-cny27-meter').count(), 0);
  assert.equal(await frieze.evaluate(n => n.getAnimations({subtree: true}).length), 0);
  await page.evaluate(TEARDOWN_EXPRESSION);
  assert.deepEqual(await shellPaint(), nativePaint);
  assert.equal(await page.locator('.ag-cny27-stage, .ag-cny27-frieze, [data-ag-cny27-card], [data-ag-cny27-owned]').count(), 0);
  assert.deepEqual(errors, []);
  await checkMarketHours(markup);
  await checkJourney(markup, expression);
  console.log('PASS: four seasons × twelve watches, local calendar changes, weather, warm market lights, tea-house lamp, host geometry, shell, frieze, controls, dashboard, session changes, market activity, tea house journey, thinking, cancellation and teardown');
} finally {
  await browser.close();
}
