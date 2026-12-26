import { blit, type Sprites } from './sprites.ts';
import type { Config } from '../shared/config.ts';

// Orthographic parts from art/garland.py. Only the articulated braid moves.
// This shares the market's clock and does no extra painting when settled.
function createGarland(canvas: HTMLCanvasElement, motion: MediaQueryList, config: Config, sprites: Sprites) {
  const pen = canvas.getContext('2d');
  const sheet = new Image();
  const anchor = 35, top = 31, pitch = 4.18;
  const clamp = (x: number) => Math.max(0, Math.min(x, 1));
  canvas.width = 192;
  canvas.height = 402;
  pen?.scale(3, 3);
  let ready = false, room = false, visible = false, dirty = true;
  let shown = 0, target = 0, start = 0, age = 0, duration = 0;
  let burning = false, wind = 0, light = 0;
  const flecks: Array<{
    x: number; y: number; vx: number; vy: number; age: number; life: number; spin: number; paper: boolean;
  }> = [];

  function place(available: boolean, clipped?: boolean) {
    // When the right margin vanishes, remove the box immediately so a
    // fading strand cannot create horizontal overflow during a resize.
    if (clipped !== undefined) canvas.toggleAttribute('data-clipped', clipped);
    room = available;
    const next = ready && room && config.contextMeterEnabled !== false;
    if (next === visible) return;
    visible = next;
    canvas.toggleAttribute('data-visible', visible);
    settle();
    if (visible) draw(0);
  }
  sheet.onload = () => {
    ready = Boolean(pen);
    place(room);
  };
  sheet.src = '/src/runtime/garland.webp';

  function settle() {
    duration = 0;
    burning = false;
    shown = target;
    flecks.length = 0;
    dirty = true;
    canvas.dataset.action = 'still';
  }

  function update(pct: number, reset: boolean, compressed: boolean) {
    const next = pct / 5;
    place(room);
    if (!reset && next === target) return;
    target = next;
    canvas.dataset.pct = String(pct);
    canvas.dataset.whole = String(Math.floor(target));
    if (!visible || reset || motion.matches || document.hidden || target === shown) {
      settle();
      draw(0);
      return;
    }
    start = shown;
    age = 0;
    burning = compressed && target < start && config.fireworksEnabled !== false;
    duration = burning ? Math.min(1.35, .42 + (start - target) * .053) :
      Math.min(.72, .22 + Math.abs(start - target) * .08);
    canvas.dataset.action = burning ? 'compact' : target > start ? 'grow' : 'adjust';
    dirty = true;
  }

  function pieces(index: number) {
    const side = index % 2 ? 1 : -1;
    const x = anchor + side * 6, y = top + pitch * index + 4;
    for (let i = 0; i < 12; i++) {
      flecks.push({
        x, y, vx: side * Math.random() * 36 + Math.random() * 16 - 8,
        vy: -8 - Math.random() * 46, age: 0, life: .28 + Math.random() * .44,
        spin: Math.random() * 18 + 5, paper: i % 3 === 0
      });
    }
  }
  function stroke(x: number, y: number, x1: number, y1: number, w: number, color: string) {
    if (!pen) return;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x1, y1);
    pen.lineWidth = w;
    pen.strokeStyle = color;
    pen.stroke();
  }
  function debris(dt: number) {
    if (!pen) return;
    for (let j = flecks.length - 1; j >= 0; j--) {
      const f = flecks[j];
      f.age += dt;
      if (f.age >= f.life) {
        flecks[j] = flecks[flecks.length - 1];
        flecks.pop();
        continue;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 175 * dt;
      const a = clamp((f.life - f.age) * 5);
      if (f.paper) {
        pen.save();
        pen.globalAlpha = a;
        pen.translate(f.x, f.y);
        const ang = f.spin * f.age;
        pen.rotate(ang);
        const ca = Math.cos(ang);
        pen.fillStyle = ca > 0 ? '#d63911' : '#ff9254';
        pen.fillRect(-1, -1.8, ca * 2, 3.6);
        pen.restore();
      } else {
        pen.globalAlpha = a;
        blit(pen, sprites.orange, f.x, f.y, 3, 1);
        stroke(f.x, f.y, f.x - f.vx * .035, f.y - f.vy * .035, .98, '#ffda75');
        pen.globalAlpha = 1;
      }
    }
  }

  function draw(dt: number, intensity = light) {
    if (light !== intensity) {
      light = intensity;
      dirty = true;
    }
    if (!visible || !pen) return;
    if (motion.matches) settle();
    const thinking = light > 0 && !motion.matches;
    if (!dirty && !duration && !thinking && !flecks.length) return;
    wind += dt;
    let swing = thinking ? light * 1.6 * Math.sin(wind * 4.2) : 0;
    if (duration) {
      age += dt;
      const t = clamp(age / duration);
      const old = shown;
      const progress = burning ? t * (1.35 - .35 * t) : 1 - (1 - t) ** 3;
      shown = t === 1 ? target : start + (target - start) * progress;
      swing += Math.sin(t * Math.PI * 2) * (1 - t) * 3.8;
      if (burning && config.sparksEnabled !== false) {
        for (let i = Math.ceil(old) - 1; i >= Math.ceil(shown); i--) pieces(i);
      }
      if (t === 1) {
        duration = 0;
        burning = false;
        canvas.dataset.action = 'still';
      }
    }
    pen.clearRect(0, 0, 64, 134);
    pen.lineCap = 'round';
    pen.drawImage(sheet, 0, 0, 44*8, 24*8, 0, 9, 44, 24);
    const xAt = (y: number) => anchor + swing * (y - top) / 85;
    const end = top + shown * pitch;
    const tip = xAt(end);
    stroke(anchor, top, tip, end + 4, 2.1, '#801607');
    stroke(anchor - .3, top, tip - .3, end + 4, .86, '#ef6629');
    if (target >= 16) blit(pen, sprites.orange, tip, end + 7, 10, .73);
    pen.drawImage(sheet, 92*8, 0, 20*8, 20*8, tip - 10, end + 2, 20, 20);
    for (let i = Math.ceil(shown) - 1; i >= 0; i--) {
      const y = top + pitch * i;
      const portion = clamp(shown - i);
      const right = i % 2;
      pen.save();
      pen.translate(xAt(y), y);
      pen.rotate(-swing / 85);
      pen.globalAlpha = Math.sqrt(portion);
      pen.drawImage(sheet, (right ? 68 : 48)*8, (i & 2 ? 20 : 0)*8, 160, 160,
        right ? -4 : -16, -4, 20, 20);
      pen.restore();
    }
    if (burning) {
      blit(pen, sprites.orange, tip, end + 4, 15, 1);
      blit(pen, sprites.gold, tip, end + 4, 7, 1);
    } else if (thinking) {
      const u = (wind * .85) % 1;
      const y = top - 5 + u * (end - top + 11);
      const a = light * Math.min(1, u*7, (1-u)*7);
      blit(pen, sprites.orange, xAt(y), y, 11, a * .96);
      blit(pen, sprites.gold, xAt(y), y, 4.5, a);
    }
    debris(dt);
    dirty = false;
  }
  return {
    draw, place, update, settle,
    destroy() { sheet.onload = null; flecks.length = 0; }
  };
}

export { createGarland };
