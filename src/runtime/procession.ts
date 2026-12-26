import { blit, type Sprites } from './sprites.ts';
import { lanternLight } from './calendar.ts';
import type { createGarland } from './garland.ts';
import type { createWalkers } from './walkers.ts';
import type { createMarketClock } from './clock.ts';
import { FPS, type Config } from '../shared/config.ts';
import type { AnimationState } from '../shared/types.ts';

type Spark = { x: number; y: number; dx: number; dy: number; life: number; pale: boolean };

function createProcession(
  canvas: HTMLCanvasElement, motion: MediaQueryList, embers: HTMLCanvasElement,
  garland: ReturnType<typeof createGarland>, walkers: ReturnType<typeof createWalkers>,
  sprites: Sprites, clock: ReturnType<typeof createMarketClock>,
) {
  const sky = clock.sky;
  const doc = canvas.ownerDocument;
  const g = canvas.getContext('2d');
  const lamp = embers.getContext('2d');
  embers.width = 128;
  embers.height = 112;
  lamp?.scale(2, 2);
  let w = 0, h = 0, stall = 0, count = 0, request = 0, last = 0, time = 0;
  let state: AnimationState = 'idle', config: Partial<Config> = {}, visible = false, stream = 0, embersDirty = false;
  let lead = 1.1, bloom = -10, activity = 0, intensity = 0, emberPhase = 0;
  let cordPath: Path2D | null = null, lampPos: {u: number; x: number; y: number}[] = [], lampRadius = 0, lampDrawW = 0, lampDrawH = 0;
  let lampBase: HTMLCanvasElement | null = null, lampLit: HTMLCanvasElement | null = null, lampHot: HTMLCanvasElement | null = null;
  const sparks: Spark[] = [];
  const sparkBuckets: Spark[][] = [[], [], [], [], [], [], [], []];
  const tau = Math.PI * 2;

  function rebuildCanopy(dpr: number) {
    lampPos = [];
    cordPath = null;
    lampBase = lampLit = lampHot = null;
    if (!count || !w || !h) return;
    const x0 = w * .287, span = w - stall * .77 - x0;
    lampRadius = Math.min(6.1, h * .127, span / count * .332);
    const strand = (u: number) => -1 + Math.sin(Math.PI * u) * h * .285;
    cordPath = new Path2D();
    for (let i = 0; i <= 60; i++) cordPath.lineTo(x0 + span * i / 60, strand(i / 60));
    for (let i = 0; i < count; i++) {
      const u = (i + .5) / count;
      lampPos.push({ u, x: x0 + span * u, y: strand(u) });
    }
    const s = Math.max(1, lampRadius * dpr);
    const cw = Math.ceil(2.8 * s), ch = Math.ceil(4.3 * s);
    lampDrawW = cw * lampRadius / s;
    lampDrawH = ch * lampRadius / s;
    const make = (fn: (ctx: CanvasRenderingContext2D) => void) => {
      const c = doc.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.scale(s, s);
        ctx.translate(1.4, .2);
        fn(ctx);
      }
      return c;
    };
    lampBase = make(ctx => {
      ctx.fillStyle = '#482117';
      ctx.fillRect(-.07, 0, .14, .92);
      ctx.fillStyle = '#f5aa47';
      ctx.fillRect(-.36, .68, .72, .24);
      ctx.fillRect(-.36, 2.65, .72, .22);
      ctx.fillStyle = '#eb5121';
      ctx.fillRect(-.12, 2.88, .24, 1.01);
      ctx.fillStyle = '#ffc966';
      ctx.fillRect(-.15, 3.08, .3, .18);
      const ink = ctx.createRadialGradient(-.11, 1.65, 0, 0, 1.77, 1.19);
      ink.addColorStop(0, '#ad4833');
      ink.addColorStop(.7, '#701f1b');
      ink.addColorStop(1, '#481619');
      ctx.beginPath();
      ctx.ellipse(0, 1.76, 1.04, 1, 0, 0, tau);
      ctx.fillStyle = ink;
      ctx.fill();
    });
    const makeSilk = (hot: boolean) => make(ctx => {
      const silk = ctx.createRadialGradient(-.11, 1.65, .05, 0, 1.77, 1.16);
      silk.addColorStop(0, hot ? '#fffece' : '#ffcd64');
      silk.addColorStop(.46, '#ff6517');
      silk.addColorStop(.84, '#d8270b');
      silk.addColorStop(1, '#9e2b10');
      ctx.beginPath();
      ctx.ellipse(0, 1.76, 1.04, 1, 0, 0, tau);
      ctx.fillStyle = silk;
      ctx.fill();
      ctx.lineWidth = .09;
      ctx.strokeStyle = '#ffbc6380';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 1.76, .54, .97, 0, 0, tau);
      ctx.strokeStyle = '#83251277';
      ctx.stroke();
    });
    lampLit = makeSilk(false);
    lampHot = makeSilk(true);
  }

  function spray(n: number, force: number) {
    // The performer's two hands are at 36% and 43% in the market artwork.
    for (let i = 0; i < n && sparks.length < 150; i++) {
      const side = Math.random() > .5 ? 1 : -1;
      const speed = (.54 + Math.random() * .7) * force * h;
      const angle = Math.random() * 1.34;
      sparks.push({
        x: w - stall * (.605 - side * .03), y: h * (.65 - side * .02),
        dx: side * Math.sin(angle) * speed, dy: -Math.cos(angle) * speed,
        life: .32 + Math.random() * .65, pale: Math.random() < .33
      });
    }
  }

  function fire(t: number, dt: number) {
    if (!g) return;
    if (config.sparksEnabled !== false && !motion.matches) {
      stream += dt * (10 * sky.lamps + intensity*36) * (1 - sky.late);
      if (stream >= 1) {
        spray(Math.floor(stream), 1 + intensity*.35);
        stream %= 1;
      }
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    const pulse = Math.max(0, 1 - (t - bloom) * 1.6);
    blit(g, sprites.fire, w - stall * .265, h * .46, h * .58, (.16 + .09 * Math.sin(3*t)) * sky.lamps + pulse * .52);
    if (pulse) blit(g, sprites.fire, w - stall * .605, h * .65, h * .6, pulse * .72);
    if (sparks.length) {
      for (let b = 0; b < 8; b++) sparkBuckets[b].length = 0;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= dt;
        p.x += p.dx * dt;
        p.y += p.dy * dt;
        p.dy += 2.05 * h * dt;
        if (p.life <= 0 || p.y > h) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }
        const a = Math.min(1, p.life * 2.5);
        const tier = a >= .75 ? 3 : a >= .5 ? 2 : a >= .25 ? 1 : 0;
        sparkBuckets[(p.pale ? 4 : 0) + tier].push(p);
      }
      g.lineCap = 'round';
      const alphas = [.18, .38, .63, .92];
      for (let c = 0; c < 2; c++) {
        g.strokeStyle = c ? '#fff4bc' : '#ff9724';
        g.lineWidth = c ? 1.1 : .75;
        for (let tier = 0; tier < 4; tier++) {
          const list = sparkBuckets[c * 4 + tier];
          if (!list.length) continue;
          g.globalAlpha = alphas[tier];
          g.beginPath();
          for (let j = 0; j < list.length; j++) {
            const p = list[j];
            g.moveTo(p.x, p.y);
            g.lineTo(p.x - p.dx * .035, p.y - p.dy * .035);
          }
          g.stroke();
        }
      }
    }
    g.restore();
  }

  function canopy(t: number) {
    if (!g || !cordPath || !lampBase || !lampLit || !lampHot) return;
    g.lineWidth = 1.45;
    g.strokeStyle = '#47251d';
    g.stroke(cordPath);
    g.lineWidth = .62;
    g.strokeStyle = '#ffbb60';
    g.stroke(cordPath);
    const drawX = -1.4 * lampRadius, drawY = -.2 * lampRadius;
    const auraY = 1.8 * lampRadius, auraR = 3.3 * lampRadius;
    for (let i = 0; i < lampPos.length; i++) {
      const p = lampPos[i];
      const shine = Math.max(0, 1 - Math.abs(p.u - lead) * 7);
      // At dusk the flame travels from the gate to the tea house.
      const lit = lanternLight(sky, p.u);
      const strength = Math.max(lit * (.84 + .06 * Math.sin(t * 2.55 + i)), shine);
      const tilt = .085 * sky.tempo * Math.sin(t * 1.6 - i * .52) + shine * .15;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(tilt);
      blit(g, sprites.orange, 0, auraY, auraR, .63 * strength);
      g.drawImage(lampBase, drawX, drawY, lampDrawW, lampDrawH);
      g.globalAlpha = strength;
      g.drawImage(shine > .35 ? lampHot : lampLit, drawX, drawY, lampDrawW, lampDrawH);
      g.restore();
    }
    if (lead > 0 && lead < 1) {
      const x0 = w * .287, span = w - stall * .77 - x0;
      const x = x0 + span * lead, y = -1 + Math.sin(Math.PI * lead) * h * .285;
      const a = Math.min(1, lead * 10, (1 - lead) * 10);
      blit(g, sprites.gold, x, y, 12, a * .9);
      g.globalAlpha = a;
      g.fillStyle = '#fffce4';
      g.beginPath();
      g.arc(x, y, 1.65, 0, tau);
      g.fill();
      g.globalAlpha = 1;
    }
  }

  // A pair of distant swifts crosses the moon, then disappears among
  // the rooftops. The more frequent sky lanterns signal ongoing work.
  function flight(t: number) {
    if (!g) return;
    if (!count || motion.matches) return;
    const phase = (t + 1) % 14;
    if (phase < 6 && sky.late < 1) {
      g.lineWidth = 1;
      g.strokeStyle = '#261613';
      for (let i = 0; i < 3; i++) {
        const u = phase / 6 - i * .071;
        const a = .88 * (1 - sky.late) * Math.max(0, Math.min(1, u * 6, (1 - u) * 8));
        if (a <= 0) continue;
        const x = (.048 + u * .23) * w;
        const y = (.61 - u * .35 + Math.sin(i * 4.45 + u) * .115) * h;
        const wing = 1.3 + Math.cos(7.6 * t + i) * 1.8;
        g.globalAlpha = a;
        g.beginPath();
        g.moveTo(x - 4, y - wing);
        g.quadraticCurveTo(x - 2, y - wing - .8, x, y);
        g.quadraticCurveTo(x + 1.5, y - wing - .5, x + 3, y - wing);
        g.stroke();
      }
    }
    if (intensity && config.sparksEnabled !== false) {
      for (let i = 0; i < 4; i++) {
        const age = (t * .28 + i * .25) % 1;
        const x = (.255 + i * .062 + age * .045) * w;
        const y = h * (.97 - .96 * age);
        const a = intensity * sky.lamps * Math.sin(age * Math.PI);
        blit(g, sprites.orange, x, y, 6, a * .88);
        g.globalAlpha = a;
        g.fillStyle = '#ff9936';
        g.fillRect(x - 1.6, y - 2, 3.2, 4);
        g.fillStyle = '#fff7c3';
        g.fillRect(x - 1, y, 2, 1.6);
      }
    }
    g.globalAlpha = 1;
  }

  // Falling gold from the lotus crown. Its wick is at (188,33) in the
  // western half of the model. Ballistic arcs start at the petal tips.
  const lotusHalo: number[] = [], lotusWarm: number[] = [], lotusPale: number[] = [];
  function lotus(t: number) {
    if (!lamp) return;
    if (motion.matches || !embers.isConnected || !embers.clientWidth ||
        embers.parentElement?.hasAttribute('data-obstructed')) {
      if (embersDirty) {
        lamp.clearRect(0, 0, 64, 56);
        embersDirty = false;
      }
      return;
    }
    const celebrating = t - bloom;
    const steady = config.sparksEnabled === false ? 0 : Math.round((intensity ? 24 : 7) * sky.lamps * (1 - sky.late));
    const burst = celebrating < 1.19 ? 52 : 0;
    const total = steady + burst;
    if (!total) {
      if (embersDirty) {
        lamp.clearRect(0, 0, 64, 56);
        embersDirty = false;
      }
      return;
    }
    lamp.clearRect(0, 0, 64, 56);
    embersDirty = true;
    lotusHalo.length = lotusWarm.length = lotusPale.length = 0;
    for (let i = 0; i < total; i++) {
      const flare = i >= steady;
      const seed = i * 2.39996;
      const age = flare ? celebrating - .095 * (1 + Math.cos(seed)) :
        (emberPhase + i * .618) % 1;
      if (age < 0 || age > 1) continue;
      const alpha = Math.min(1, age * 10, (1 - age) * 3) * (flare || i < 7 ? 1 : intensity);
      if (alpha < .03) continue;
      const vx = Math.sin(seed) * (flare ? 27 : 16);
      const vy = (flare ? -29 : -11) + Math.cos(i * 7) * 8;
      const x = 32 + Math.sign(vx) * 5 + vx * age;
      const y = 18 + vy * age + 51 * age * age;
      const x2 = x - vx * .034, y2 = y - (vy + 102 * age) * .034;
      const tier = alpha > .62 ? 1 : 0;
      lotusHalo.push(tier, x, y, x2, y2);
      (i % 3 ? lotusWarm : lotusPale).push(tier, x, y, x2, y2);
    }
    lamp.lineCap = 'round';
    const flush = (list: number[], color: string, width: number, a0: number, a1: number) => {
      if (!list.length) return;
      lamp.strokeStyle = color;
      lamp.lineWidth = width;
      for (let tier = 0; tier < 2; tier++) {
        let open = false;
        for (let k = 0; k < list.length; k += 5) {
          if (list[k] !== tier) continue;
          if (!open) { lamp.beginPath(); open = true; }
          lamp.moveTo(list[k + 1], list[k + 2]);
          lamp.lineTo(list[k + 3], list[k + 4]);
        }
        if (open) {
          lamp.globalAlpha = tier ? a1 : a0;
          lamp.stroke();
        }
      }
    };
    flush(lotusHalo, '#ff8f1d', 2.4, .14, .34);
    flush(lotusWarm, '#ffd07a', .86, .45, .95);
    flush(lotusPale, '#fff3b6', .86, .45, .95);
    lamp.globalAlpha = 1;
  }

  function draw(dt: number, redrawStreet = true) {
    if (!g || !w || !h) return;
    // Integrate phase instead of multiplying absolute time by a speed
    // that changes mid-flight. Reversals pick up at the current brightness.
    const active = state === 'sending' || state === 'thinking';
    activity = Math.min(1, Math.max(0, activity + dt*(active ? 1/.55 : -1/.84)));
    intensity = activity*activity*(3-2*activity);
    emberPhase += dt*(.72 + intensity*.5);
    if (lead < 1.09) lead += dt*(state === 'sending' ? 1.53 : .56);
    if (lead >= 1.09 && state === 'thinking' && !motion.matches) lead -= 1.18;
    g.clearRect(0, 0, w, h);
    clock.advance(dt);
    flight(time);
    canopy(time);
    fire(time, dt);
    lotus(time);
    garland.draw(dt, intensity);
    if (redrawStreet) walkers.draw(state, dt);
  }
  function frame(now: number) {
    request = requestAnimationFrame(frame);
    const interval = 1000 / Math.min(FPS.renderMax, Math.max(FPS.min, Number(config.targetFps) || FPS.default));
    if (now - last < interval - 1) return;
    const dt = Math.min(.08, (now - last) / 1000);
    last = now;
    time += dt;
    draw(dt);
  }
  function sync() {
    if (!g || !w || !visible || motion.matches || document.hidden) {
      cancelAnimationFrame(request);
      request = 0;
      sparks.length = 0;
      garland.settle();
      if (motion.matches) {
        lead = 1.1;
        activity = intensity = 0;
        bloom = -10;
        draw(0);
      }
    } else if (!request) {
      last = performance.now();
      request = requestAnimationFrame(frame);
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  return {
    resize(width: number, height: number, marketWidth: number) {
      clock.resize(width, height);
      walkers.resize();
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      w = width;
      h = height;
      stall = marketWidth;
      count = w >= 295 ? 10 : 0;
      canvas.dataset.lit = String(count);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g?.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildCanopy(dpr);
      sparks.length = 0;
      sync();
    },
    reveal() {
      walkers.paint();
    },
    update(next: AnimationState, options: Config, redrawStreet: boolean) {
      config = options;
      if (state !== next && (next === 'thinking' || next === 'sending') &&
        lead >= 1.09 && !motion.matches) lead = -.09;
      state = next;
      if (motion.matches) draw(0, redrawStreet);
    },
    burst() {
      if (motion.matches || !visible || document.hidden) return;
      spray(96, 1.63);
      bloom = time;
    },
    destroy() {
      observer.disconnect();
      garland.destroy();
      walkers.destroy();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      w = 0;
      sync();
    }
  };
}

export { createProcession };
