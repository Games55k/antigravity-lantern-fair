// 7.5 s, 30 fps, transparent 1800x400. Pass frame numbers for proof renders.
// Run npm ci in the repository before running node film/product.ts.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

declare global {
  interface Window { tick(): void }
}

const { chromium }: typeof import('playwright') = createRequire(import.meta.url)('playwright');
const output = new URL('out/product/', import.meta.url);
const selected = new Set(process.argv.slice(2).map(Number));
const fps = 30;
const count = fps * 7.5;
for (const n of selected) assert(Number.isInteger(n) && n >= 0 && n < count);
await mkdir(output, { recursive: true });

// Use the actual preview and serve its assets from disk, including the runtime
// script and sprite atlases. No live browser profile or listening socket.
const browser = await chromium.launch({ channel: process.env.FILM_BROWSER || 'chrome' });
try {
  const page = await browser.newPage({
    viewport: { width: 900, height: 200 }, deviceScaleFactor: 2, reducedMotion: 'no-preference',
    timezoneId: 'Asia/Shanghai',
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== 'https://preview.invalid' ||
        !(pathname === '/' || pathname === '/preview.js' || /^\/src\/runtime\/[\w-]+\.(webp|js|css)$/.test(pathname))) {
      return route.abort();
    }
    const file = pathname === '/' ? '/preview/index.html'
      : pathname === '/preview.js' ? '/preview/preview.js' : pathname;
    return route.fulfill({ path: fileURLToPath(new URL('..' + file, import.meta.url)) });
  });

  // Set the tablet to its lunar new year greeting. Keep timers and the Canvas
  // animation on the same clock, with one rAF per exported frame.
  const day = Date.parse('2027-02-06T20:00:00+08:00');
  await page.clock.install({ time: day });
  await page.clock.pauseAt(day + 1000);
  await page.addInitScript(() => {
    let seed = 2027, id = 0;
    Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const callbacks = new Map<number, FrameRequestCallback>();
    window.requestAnimationFrame = fn => { callbacks.set(++id, fn); return id; };
    window.cancelAnimationFrame = n => callbacks.delete(n);
    const starts = new WeakMap<Animation, number>();
    window.tick = () => {
      const now = performance.now();
      for (const [key, callback] of [...callbacks]) if (callbacks.delete(key)) callback(now);
      for (const anim of document.getAnimations()) {
        if (!starts.has(anim)) {
          anim.pause();
          starts.set(anim, now);
        }
        anim.currentTime = now - starts.get(anim)!;
      }
    };
  });
  await page.goto('https://preview.invalid/');
  await page.addStyleTag({ content: `
    html, body { background: transparent; color-scheme: normal; }
    header, footer { display: none; }
    main { position:absolute; left:24px; top:85px; width:828px; padding:0; }
  ` });
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    const editor = document.querySelector('.mock-editor')!;
    editor.textContent = '写一首关于上元灯市的诗';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    const context = document.querySelector<HTMLInputElement>('#s-ctx')!;
    context.value = '70';
    context.dispatchEvent(new Event('input'));
    document.querySelector<HTMLElement>('#b-think')!.click();
    window.__agCny27Voxel!.syncConfig();
    window.tick();
  });

  // Photograph both themes at identical actor positions. A feathered wipe
  // keeps most of the lettering legible while the text colour reverses.
  async function capture(theme: 'light' | 'dark') {
    await page.evaluate(theme => {
      if (document.documentElement.dataset.theme !== theme) {
        document.querySelector<HTMLElement>('#b-theme')!.click();
        window.__agCny27Voxel!.syncConfig();
      }
    }, theme);
    return page.screenshot({ omitBackground: true });
  }
  async function frame(n: number) {
    if (n <= 123) return capture('dark');
    if (n >= 147) return capture('light');
    const dark = await capture('dark');
    const light = await capture('light');
    const pixels = await page.evaluate(async ({ a, b, u }) => {
      const canvas = document.createElement('canvas');
      canvas.width = innerWidth * devicePixelRatio;
      canvas.height = innerHeight * devicePixelRatio;
      const g = canvas.getContext('2d')!;
      const feather = 300;
      const x = u * u * (3 - 2 * u) * (canvas.width + feather);
      const mask = g.createLinearGradient(x - feather, 0, x, 0);
      mask.addColorStop(0, 'black');
      mask.addColorStop(1, 'transparent');
      async function masked(source: string, operation: GlobalCompositeOperation) {
        const layer = new Image();
        layer.src = 'data:image/png;base64,' + source;
        await layer.decode();
        const ctx = (canvas.cloneNode() as HTMLCanvasElement).getContext('2d')!;
        ctx.drawImage(layer, 0, 0);
        ctx.globalCompositeOperation = operation;
        ctx.fillStyle = mask;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        g.drawImage(ctx.canvas, 0, 0);
      }
      g.globalCompositeOperation = 'lighter';
      await masked(a, 'destination-out');
      await masked(b, 'destination-in');
      return canvas.toDataURL().split(',')[1];
    }, { a: dark.toString('base64'), b: light.toString('base64'), u: (n - 123) / 24 });
    return Buffer.from(pixels, 'base64');
  }

  // Start the shot as the traveller leaves the ram and steps onto the bridge.
  const regions: Record<number, string> = { 0: 'street', 90: 'bridge', 171: 'door', 224: 'inside' };
  const leadIn = 610;
  const ms = (i: number) => Math.round(1000 * i / fps);
  for (let n = 1 - leadIn; n < count; n++) {
    // The plugin waits 380 ms after the stop button disappears.
    if (n === 160) await page.evaluate(() => {
      document.querySelector<HTMLElement>('#b-think')!.click();
      window.__agCny27Voxel!.syncConfig();
    });
    await page.clock.runFor(ms(n + leadIn) - ms(n + leadIn - 1));
    await page.evaluate(() => window.tick());
    if (n < 0) continue;
    if ([0, 90, 171, count - 1].includes(n)) {
      const [state, region, garland] = await page.evaluate(() => [
        document.querySelector<HTMLElement>('.ag-cny27-stage')!.dataset.state,
        document.querySelector<HTMLElement>('.ag-cny27-passage')!.dataset.region,
        document.querySelector<HTMLElement>('.ag-cny27-garland')!.hasAttribute('data-visible'),
      ]);
      console.log(n, state, region);
      assert(garland, 'The strand must fit in the viewport');
      assert.equal(state, n < 171 ? 'thinking' : n === 171 ? 'complete' : 'idle');
      assert.equal(region, regions[n]);
    }
    if (selected.size && !selected.has(n)) continue;
    const filename = String(n).padStart(4, '0') + '.png';
    await writeFile(new URL(filename, output), await frame(n));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
