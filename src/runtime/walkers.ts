import { blit, blitOval, type Sprites } from './sprites.ts';
import { unit, lanternLight, type Sky } from './calendar.ts';
import { createBazaar } from './bazaar.ts';
import type { AnimationState } from '../shared/types.ts';

interface Layout {
  start: number; end: number; a: number; b: number;
  length: number; scale: number; width: number; pk: number; hidden: boolean;
}
interface Lamp { i: number; at: number; y: number; size: number; fish: boolean; red: boolean }
interface LaneCache {
  left: number; span: number; depth: number;
  pavingCanvas: HTMLCanvasElement; pavingW: number; pavingH: number;
  wireCanvas: HTMLCanvasElement | null; wireW: number; wireH: number;
  lamps: Lamp[];
}
type Stop = 'turn' | 'walk' | 'offer' | 'enter' | 'inside' | 'exit';
interface Visitor { row: number; path: number; size: number; courtesy: number }
interface Pose {
  x: number; y: number; size: number; row: number; frame: number;
  doorway?: number;
}
interface Walker extends Pose {
  depth: number; opacity?: number; courtesy?: number; back?: boolean; facing?: number;
}

// The lotus lamp and the market share a single, frame-limited clock.
// The far rail is part of the street. The near rail, rendered from the
// same camera, goes on last so the walkers pass behind individual posts.
function createWalkers(
  bridge: HTMLCanvasElement, tower: HTMLCanvasElement, passage: HTMLCanvasElement,
  motion: MediaQueryList, sprites: Sprites, sky: Sky,
) {
  const doc = bridge.ownerDocument;
  const sheet = new Image();
  // All painting is gated by the three contexts in the sheet's load handler.
  const east = bridge.getContext('2d')!, west = tower.getContext('2d')!;
  bridge.width = 1024;
  bridge.height = 224;
  east?.scale(4, 4);
  let towerScale = 0;
  function syncTowerScale() {
    const tk = Math.min(2, globalThis.devicePixelRatio || 1);
    if (tk === towerScale) return;
    towerScale = tk;
    tower.width = Math.round(256 * tk);
    tower.height = Math.round(56 * tk);
    west?.setTransform(tk, 0, 0, tk, 0, 0);
  }
  syncTowerScale();
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const neighbors = new Image(), ram = new Image();
  const visitors = [
    { row: 3, path: 134, size: .91, courtesy: 0 },
    { row: 6, path: 21, size: .98, courtesy: 0 }
  ];
  let ready = false, pace = 0, elapsed = 0;
  let greeting = 0, approach = 0, nod = 0, glance = 0, welcome = 0;

  function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, opacity: number) {
    blit(g, sprites.warm, x, y, r, opacity);
  }

  // Four independent 32px Blender cells, pivoting about the handle or stem.
  const accessories = new Image();
  function prop(g: CanvasRenderingContext2D, index: number, x: number, y: number, scale: number, pivot: number, angle = 0, flip = false) {
    if (!accessories.naturalWidth) return;
    g.save();
    g.translate(x,y);
    g.rotate(angle);
    g.scale(flip ? -scale : scale,scale);
    g.drawImage(accessories,index*128,0,128,128,-16,-pivot,32,32);
    g.restore();
  }

  // Keep weather inside each street canvas. It inherits that bank's
  // occlusion, scale, visibility and reduced-motion clock.
  function snowfall(g: CanvasRenderingContext2D, span: number, seed: number) {
    const n = Math.min(100, Math.ceil(span / 8.5));
    for (let j = 0; j < n; j++) {
      const i = j + seed;
      const near = (i * .41421) % 1;
      const phase = i * 2.39996;
      const age = (i * .7319 + elapsed * (.134 + .148 * near)) % 1;
      const x = span * ((i * .61803) % 1) + 9 * (age - .5) +
        2.8 * Math.sin(phase + 6 * age) + 2.4 * Math.sin(.73 * elapsed);
      const y = age * 56;
      const alpha = (.47 + .5 * near) * Math.min(1, age * 10, (1 - age) * 4);
      blit(g, sprites.snow, x, y, .96 + 1.42 * near, alpha * sky.snow);
    }
  }

  function weather(g: CanvasRenderingContext2D, span: number, seed: number) {
    if (sky.snow) snowfall(g, span, seed);
    if (sky.rain) {
      g.save();
      // Backlit threads and the blue shadow stay faint on both host themes.
      g.globalAlpha *= sky.rain * .66;
      g.beginPath();
      const drops = Math.min(110, Math.ceil(span / 7.8));
      for (let j = 0; j < drops; j++) {
        const i = j + seed;
        const near = i * .41421 % 1;
        const t = (i * .7319 + elapsed * (1.03 + .63 * near)) % 1;
        const x = span * (i * .61803 % 1) - 8 * (t - .5);
        const y = 62*t - 4;
        g.moveTo(x,y);
        g.lineTo(x-.42-.31*near,y+2.9+2.4*near);
      }
      g.lineWidth = 1.12;
      g.strokeStyle = '#45699151';
      g.stroke();
      g.lineWidth = .68;
      g.strokeStyle = '#c4e1f4ac';
      g.stroke();
      g.restore();
    }
    if (sky.mist || sky.rain) {
      const fog = .17*sky.mist + .034*sky.rain;
      for (let i = 0; i < 4; i++) {
        const x = span*(.21+i*.19+.032*Math.sin(elapsed*.22+i));
        blitOval(g,sprites.mist,x,32+10*Math.sin(i*7+seed),span*.22,15,fog);
      }
    }
  }

  // Maple leaves occasionally show their edge in the breeze. Petals
  // follow a gentler arc, settling on the paving or just below the arch.
  function windfall(g: CanvasRenderingContext2D, x: number, span: number, count: number, seed: number) {
    if (!sky.effects || (sky.scene !== 'spring' && sky.scene !== 'autumn')) return;
    const maple = sky.scene === 'autumn';
    const wind = Math.sin(.73*elapsed) * 3;
    const colors = maple ? ['#faac36','#d85216','#ffd465'] : ['#ff8eaf','#ffbcc9','#eb6488'];
    for (let j = 0; j < count; j++) {
      const i = seed + j, phase = i * 2.39996;
      // One leaf floats within reach of the sheep before blowing away.
      const landing = g === east && j === 0;
      const t = landing ? bankDrift() : (i*.61803+elapsed*(.117+.075*(i*.713%1)))%1;
      const f = unit(t*1.16);
      const spin = Math.cos(f*10+phase);
      const u = landing ? 35 - 16*f + 4*Math.sin(f*6.28) - 10*ease((t-.86)/.14)
        : x+span*(i*.413%1)+f*(14+wind)+6*Math.sin(f*7+phase);
      const v = 10+6*(i*.571%1)+f*36+3*Math.sin(f*6.28+phase)*(1-f);
      g.save();
      g.globalAlpha *= Math.min(1,t*7,(1-t)*9) * (.9-.26*sky.late);
      g.translate(u,v);
      g.rotate(phase+f*(maple ? 7 : 4));
      g.scale(.49+.51*Math.abs(spin),1);
      g.fillStyle = colors[i%3];
      g.beginPath();
      if (maple) {
        g.moveTo(-2.3,-.52);
        g.lineTo(-.86,-.32);
        g.lineTo(0,-2.86);
        g.lineTo(.78,-.4);
        g.lineTo(2.14,-.83);
        g.lineTo(.47,1.72);
        g.lineTo(-.55,1.67);
      } else {
        g.ellipse(0,0,1.2,2.23,.3,0,Math.PI*2);
      }
      g.fill();
      g.strokeStyle = maple ? '#8c3119aa' : '#bc49778c';
      g.lineWidth = .46;
      g.beginPath();
      g.moveTo(0,maple ? 2.64 : 2);
      g.lineTo(0,-.86);
      g.stroke();
      g.restore();
    }
  }

  function firefly(g: CanvasRenderingContext2D, x: number, y: number, i: number, radius = 8) {
    const phase = i * 2.39996;
    const t = elapsed * (.85 + .08 * (i % 4));
    const pulse = .5 + .5 * Math.sin(2.18 * t + phase);
    const lit = .18 + .82 * pulse * pulse;
    const u = x + 6.8 * Math.sin(.83 * t + phase) + 2.5 * Math.cos(t * 1.72);
    const v = y + 4.6 * Math.cos(1.19 * t + phase) + 1.4 * Math.sin(t * 2.16);
    blit(g, sprites.firefly, u, v, radius * (.6 + .28 * pulse), lit * sky.flies);
    blit(g, sprites.firefly, u, v, radius * .5, (.44 + .56 * pulse) * sky.flies);
  }

  function hearth() {
    // The kettle spout projects to (180,44) on the tea-house render.
    const flicker = .48 + .12 * Math.sin(6 * elapsed) + .07 * Math.sin(11 * elapsed);
    blit(east, sprites.fire, 186, 49, 10, flicker);
    blitOval(east, sprites.warm, 186, 54, 10, 2, flicker);
    for (let i = 0; i < 7; i++) {
      const t = (elapsed * .37 + i / 7) % 1;
      const x = 180 - 5 * t + 1.1 * Math.sin(8 * t + elapsed * 2.3);
      blit(east, sprites.steam, x, 44 - t * 19, 1.6 + t * 3.4, (1 - t) * .9);
    }
  }

  // The stretch under the silk lamps changes length with the composer.
  // On the far bank we switch to the bridge model's coordinates, so the
  // same traveller can go behind the stone rail and through the tea door.
  const street = passage.getContext('2d')!;
  const props = new Image();
  const join = 20, steps = 159, departure = 215;
  let layout: Layout | undefined, laneCache: LaneCache | null = null, road = 0, direction = 1, stride = 0;
  let stop: Stop = 'turn', clock = 0, departed = false;
  const offering = 1.85, turnTime = .78;

  // Before the first journey, the night watch starts behind the tea-house
  // doors. Once walking, keep the same road position across changes of hour.
  function placeBearer() {
    if (departed || !layout || layout.hidden) return;
    stop = sky.quiet ? 'inside' : 'turn';
    road = sky.quiet ? layout.length + steps - join : 0;
    clock = sky.quiet ? 2.46 : 0;
  }

  function rebuildLaneCache() {
    laneCache = null;
    if (!layout || layout.hidden || !props.naturalWidth) return;
    const { start, end, a, b, scale, pk } = layout;
    const left = start + (244 - departure) * a, right = end - (join - 11) * b;
    const span = (right - left) / scale;
    if (span < 1) return;
    const res = scale * pk;
    const depth = span >= 64 ? 6 : 4;
    const pavingCanvas = doc.createElement('canvas');
    pavingCanvas.width = Math.max(1, Math.ceil((span + 2) * res));
    pavingCanvas.height = Math.max(1, Math.ceil((depth + 1) * res));
    const pc = pavingCanvas.getContext('2d');
    if (pc) {
      pc.scale(res, res);
      pc.translate(1, 0);
      const n = Math.max(1, Math.round(span / 64));
      for (let i = 0; i < n; i++) {
        pc.drawImage(props, 128 * 4, 50 * 4, 64 * 4, 6 * 4, i * span / n - .35, 0, span / n + .7, depth);
      }
    }
    let wireCanvas = null, wireW = 0, wireH = 0;
    const lamps: Lamp[] = [];
    if (span >= 58) {
      const inset = Math.min(14, span * .12), length = span - 2 * inset;
      const sag = Math.min(4.5, length * .04);
      wireCanvas = doc.createElement('canvas');
      wireCanvas.width = Math.max(1, Math.ceil((span + 32) * res));
      wireCanvas.height = Math.max(1, Math.ceil(56 * res));
      wireW = wireCanvas.width / res;
      wireH = wireCanvas.height / res;
      const wc = wireCanvas.getContext('2d');
      if (wc) {
        wc.scale(res, res);
        wc.translate(16, 0);
        for (const post of [inset, span - inset]) {
          wc.drawImage(props, 0, 0, 32 * 4, 56 * 4, post - 16, 0, 32, 56);
        }
        wc.lineWidth = 1.05;
        wc.strokeStyle = '#784120';
        wc.beginPath();
        wc.moveTo(inset, 9);
        wc.quadraticCurveTo(span / 2, 9 + 2 * sag, span - inset, 9);
        wc.stroke();
        wc.lineWidth = .44;
        wc.strokeStyle = '#e7aa5c';
        wc.stroke();
      }
      // Odd count leaves a wider central bay for the suspended carp.
      const pairs = Math.min(10, Math.max(0, Math.floor((length - 35) / 46)));
      for (let i = -pairs; i <= pairs; i++) {
        const fish = !i, red = Math.abs(i) % 2 === 1;
        const u = .5 + i / (2 * pairs + 2);
        lamps.push({
          i, fish, red,
          at: inset + u * length,
          y: 9 + 4 * sag * u * (1 - u),
          size: fish ? .8 : .88
        });
      }
    }
    laneCache = {
      left, span, depth,
      pavingCanvas, pavingW: pavingCanvas.width / res, pavingH: pavingCanvas.height / res,
      wireCanvas, wireW, wireH, lamps
    };
  }

  function resize() {
    syncTowerScale();
    const rect = passage.getBoundingClientRect();
    if (!rect.width) {
      if (layout) layout.hidden = true;
      laneCache = null;
      paint();
      return;
    }
    if (!tower.parentElement || !bridge.parentElement) return;
    const left = tower.parentElement.getBoundingClientRect();
    const right = bridge.parentElement.getBoundingClientRect();
    const width = passage.clientWidth;
    const ratio = width / rect.width;
    const a = left.width * ratio / 256, b = right.width * ratio / 256;
    const start = (left.left - rect.left) * ratio + departure*a;
    const end = (right.left - rect.left) * ratio + join*b;
    const scale = (a+b)/2, length = (end-start)/scale;
    // Preserve normalized progress on the variable span and the absolute
    // location on the fixed bridge, even across container breakpoints.
    if (layout) road = stop === 'offer' ? length + 2 - join :
      road < layout.length ? road / layout.length * length : length + road - layout.length;
    const pk = Math.min(2, globalThis.devicePixelRatio || 1);
    layout = { start, end, a, b, length, scale, width, pk, hidden: false };
    placeBearer();
    passage.width = Math.max(1, Math.round(width * pk));
    passage.height = Math.round(56 * pk);
    street?.setTransform(pk, 0, 0, pk, 0, 0);
    rebuildLaneCache();
    paint();
  }

  function advance(dt: number) {
    if (!layout || layout.hidden) return;
    const limit = layout.length + steps - join;
    if (stop === 'walk') {
      const delta = dt*pace*22;
      const bank = layout.length + 2 - join;
      const next = Math.max(0, Math.min(limit, road + delta*direction));
      if (direction > 0 && road < bank && next >= bank) {
        // The lamp reaches the ram's muzzle at x=13 on the east bank.
        stop = 'offer';
        road = bank;
      } else road = next;
      stride += delta;
      if (direction > 0 && road === limit) stop = 'enter';
      if (direction < 0 && road === 0) stop = 'turn';
      clock = 0;
    } else {
      // Finish a threshold crossing before resting. Time inside the shop
      // advances only while the host is thinking.
      clock += dt * (stop === 'inside' || stop === 'turn' ? pace : 1);
      const duration = stop === 'inside' ? 2.7 : stop === 'turn' ? turnTime :
        stop === 'offer' ? offering : 1.65;
      if (clock < duration) return;
      if (stop === 'enter') stop = 'inside';
      else if (stop === 'inside') stop = 'exit';
      else {
        direction = stop === 'exit' ? -1 : 1;
        stop = 'walk';
        stride = 0;
      }
      clock = 0;
    }
  }

  function lane(x: number) {
    if (!laneCache || !layout) return;
    const { scale } = layout;
    const { left, span, depth, pavingCanvas, pavingW, pavingH, wireCanvas, wireW, wireH, lamps } = laneCache;
    const g = street;
    g.save();
    g.translate(left, 56 * (1 - scale));
    g.scale(scale, scale);
    g.drawImage(pavingCanvas, -1, 56 - depth, pavingW, pavingH);
    if (sky.scene === 'winter') {
      // Patches of snow along the back edge leave the busy path clear.
      for (let i = 8; i < span; i += 34) {
        blitOval(g, sprites.snow, i, 57 - depth, 12 + 4*Math.cos(i), 1.45, .68);
      }
    }
    const lightX = (x - left) / scale;
    bazaar.paint(g, span, lightX);
    if (wireCanvas) {
      g.drawImage(wireCanvas, -16, 0, wireW, wireH);
      const bt = bazaar.time * 1.55;
      const be = bazaar.energy;
      const swayAmp = .036 * sky.tempo + .045 * be;
      const reduced = motion.matches;
      for (let idx = 0; idx < lamps.length; idx++) {
        const item = lamps[idx];
        // The lantern bearer adds a moving highlight to the steady firelight.
        const near = ease(1 - Math.abs(lightX - item.at) / 46) * (.22 + .78*pace);
        const lit = lanternLight(sky, item.at / span);
        const angle = reduced ? 0 :
          swayAmp * Math.sin(bt + item.i * .65) + pace * near * .09 * direction;
        g.save();
        g.translate(item.at, item.y);
        if (angle) g.rotate(angle);
        g.scale(item.size, item.size);
        const w = item.fish ? 48 : 24, h = item.fish ? 24 : 20;
        const sx = (item.fish ? 80 : item.red ? 32 : 56)*4;
        const y = item.fish ? 10 : 7;
        glow(g, 0, y, item.fish ? 18 : 12, (.29 + .11*be)*lit + .58*near);
        g.drawImage(props, sx, 0, w*4, h*4, -w/2, -2, w, h);
        glow(g, 0, y, item.fish ? 8 : 5, .2*lit + near*.56);
        g.restore();
        blitOval(g, sprites.warm, item.at, 53, 16, 3.84, .15*lit + near*.36);
      }
    }
    if (lightX > -12 && lightX < span + 12) {
      blitOval(g, sprites.warm, lightX + 5 * direction, 53.4, 16, 3.2, .55);
    }
    windfall(g, 0, Math.max(1,span-14), Math.min(12,Math.floor(span/48)), 93);
    weather(g, span, 93);
    if (sky.flies) {
      for (let i = 0; i < Math.min(8, Math.floor(span / 74)); i++) {
        firefly(g, (i + .56) * 74, 33 + 7 * Math.cos(i * 2.7), i + 17, 7);
      }
    }
    g.restore();
  }

  // A pair of sliding lattice panels. The doorway follows the angled
  // storefront. The light falls onto the steps before the visitor turns.
  function doors(open: number, occupied: number) {
    east.save();
    east.translate(164.4,49.25);
    east.transform(1,.079,0,1,0,0);
    east.beginPath();
    east.rect(-6.15,-21.6,12.3,21.9);
    east.clip();
    for (const sign of [-1,1]) {
      east.save();
      east.scale(sign,1);
      east.drawImage(sheet,176*4,384*4,16*4,32*4,-6.4*open-10.85,-28.7,15.5,31.5);
      east.restore();
    }
    east.restore();
    if (open || occupied) {
      glow(east,164,39,14,.10*open+.21*occupied);
      glow(east,162,51,10,.32*open);
    }
  }

  function teaHouse() {
    tag(bridge,'keep',String(sky.keep > sky.late*.5));
    if (!sky.late) return;
    const light = Math.max(sky.keep, sky.late*welcome);
    // A single warm shade under the eaves and a pool of light on the
    // steps linger after the traveller stops, even with motion reduced.
    glow(east,170,33,18,.48*light);
    if (props.naturalWidth) {
      east.globalAlpha = light;
      east.drawImage(props, 56*4,0,24*4,20*4,161,26.7,18,15);
      east.globalAlpha = 1;
    }
    blit(east,sprites.gold,170,33.5,4.5,.74*light);
    blitOval(east,sprites.warm,165,51.5,18,4,.64*light);
    blitOval(east,sprites.gold,164,40,5,12,.45*light);
  }

  function traveller(drawMid: boolean): Walker | undefined {
    if (!layout || layout.hidden) return;
    const { start, end, length, a, b, width } = layout;
    const local = join + road-length;
    const u = clamp(road/length);
    const x = start + (end-start)*u + Math.max(0,road-length)*b;
    const region = stop === 'inside' ? 'inside' : local >= 139 ? 'door' :
      local >= 50 ? 'bridge' : road > 244-departure ? 'street' : 'stall';
    if (passage.dataset.region !== region) passage.dataset.region = region;
    const carrierX = road < length ? x.toFixed(2) : '';
    if (passage.dataset.bearerX !== carrierX) passage.dataset.bearerX = carrierX;
    if (drawMid) {
      street.clearRect(0, 0, width, 56);
      lane(x);
    }
    if (stop === 'inside') return;
    if (stop === 'enter' || stop === 'exit') {
      const arriving = stop === 'enter';
      const t = clamp((clock-(arriving ? 0 : .43))/1.22);
      const up = arriving ? t : 1-t;
      return { x: steps+5.5*ease(up), y: 54.1-6.5*up,
        row: arriving ? 10 : 11, frame: Math.round(t*15), size: 1-.17*up,
        depth: 0, doorway: ease((up-.57)/.43) };
    }
    const turn = stop === 'turn';
    const walking = stop === 'walk' && pace > .15;
    const row = turn ? 9 : walking ? Number(direction < 0) : 2;
    const frame = turn ? Math.round(15*(1-ease(clock/turnTime))) :
      walking ? Math.round(stride*16/14.55)%16 : direction > 0 ? 0 : 15;
    if (road < length) {
      if (!drawMid) return;
      const size = a + (b-a)*u;
      const y = 56-1.9*size;
      if (stop === 'offer' && neighbors.naturalWidth) {
        const reach = ease(clock/.7) * ease((offering-clock)/.56);
        neighbor(street,6,reach,x,y,size);
        const fx = x + (6.55+4.43*reach)*size;
        const fy = y - (10.92+.49*reach+.91*Math.sin(Math.PI*reach))*size;
        glow(street,fx,fy,10*size,.73);
        glow(street,fx,fy,2.6*size,.94);
      } else person(street, { x, y, row, frame, size });
      return;
    }
    const arch = 9.5*Math.max(0,1-((local-92)/41)**2);
    const level = ease((local-40)/11)*ease((143-local)/10);
    return { x: local, y: 54.1 - 2*level - arch*.96126, size: 1, row, frame, depth: 6 };
  }

  function toward(value: number, target: number, amount: number) {
    return value + Math.max(-amount,Math.min(amount,target-value));
  }

  function bankDrift() {
    return (elapsed*.129+.32)%1;
  }

  // Spread the welcome over a few beats. Only an actual encounter changes
  // the pose: a long answer at the tea house never wakes the west stall.
  function updateBanks(dt: number) {
    elapsed += dt * sky.tempo;
    const compact = !layout || layout.hidden;
    const active = pace > .05 && !passage.hasAttribute('data-obstructed');
    const x = !layout || layout.hidden ? position(compactVisitor).x : join + road-layout.length;
    const atStall = active && (compact || road < 33);
    greeting = toward(greeting, atStall ? 1 : 0, dt*(atStall ? 1.05 : .68));
    welcome = toward(welcome, !compact && (stop === 'enter' || stop === 'exit' ||
      (active && x > 134 && stop !== 'inside')) ? 1 : 0, dt*1.06);

    // One short approach, a sniff of the lantern, then a glance over
    // the shoulder. Return to the keeper after the light has passed.
    const offeringLight = !compact && stop === 'offer';
    const coming = active && !compact && x > -35 && x < 55;
    const approaching = offeringLight || coming;
    const drift = sky.effects && !active && !sky.snow ? bankDrift() : 0;
    const chase = sky.scene === 'autumn' && drift > .66 && drift < .94;
    const target = approaching || chase ? 1 : 0;
    const walking = Math.abs(target-approach) > .001;
    // Raise the head to spot the light, then lower the muzzle to the wick.
    // A low-flying firefly visits the ram between lantern journeys.
    const tracking = sky.flies && !active ? sky.flies*ease((Math.sin(elapsed*.71) - .45) * 2) : 0;
    const shake = sky.effects && sky.snow && !active ? elapsed % 14 - 6 : -1;
    const flick = shake >= 0 && shake < .92 ? Math.sin(shake * Math.PI / .92) ** 2 : 0;
    const look = offeringLight ? .67-.65*ease(clock/.7)*ease((offering-clock)/.56) :
      coming && x > -12 && x < 14 ? .67 : .68 * tracking + .82*flick;
    const follow = coming && x >= 19 && x < 49;
    const sniff = sky.scene === 'spring' && drift > .6 ? ease((drift-.6)/.22) :
      .5-.5*Math.cos(elapsed*1.14);
    nod = toward(nod, walking || follow ? 0 : look ? look :
      approaching ? 0 : -.88*sniff*sniff, (flick ? 4.5 : 2.25)*dt);
    glance = toward(glance, follow ? 1 : 0, dt*2.1);
    if (Math.abs(nod) < .1 && glance < .1) {
      approach = toward(approach, target, dt*(approaching || chase ? 1.04 : .64));
    }

    compactVisitor.path = (compactVisitor.path + dt*16*pace) % (2*legLength);
    for (const v of visitors) {
      const guest = position(v);
      const gap = Math.abs(guest.x-x);
      const passing = active && (compact || stop === 'walk') && gap < 31 &&
        v.path % legLength < crossingLength && (x < 145 || v.courtesy > 0);
      v.courtesy = toward(v.courtesy, passing ? 1 : 0, dt*(passing ? 1.58 : 1.22));
      if (!v.courtesy) v.path = (v.path + dt*(8.2*sky.tempo+5.7*pace)) % (2*legLength);
    }
  }

  function neighbor(g: CanvasRenderingContext2D, row: number, amount: number, x: number, y: number, size: number, flip=false) {
    if (!neighbors.naturalWidth) return;
    g.save();
    g.translate(x,y);
    g.scale(flip ? -size : size,size);
    if (row !== 2) shadow(g,0,0,4.6);
    g.drawImage(neighbors,Math.round(15*clamp(amount))*112,row*128,112,128,-14,-28,28,32);
    g.restore();
  }

  function shadow(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
    g.fillStyle = '#270e0699';
    g.beginPath();
    g.ellipse(x,y,r,r*.18,0,0,Math.PI*2);
    g.fill();
  }

  function tag(node: HTMLElement, key: string, value: string) {
    if (node.dataset[key] !== value) node.dataset[key] = value;
  }

  function lanternStall(compact: boolean) {
    // Normally the three are taking turns looking at the wares.
    const lift = Math.max(ease(greeting*1.7), .42+.38*Math.sin(1.36*elapsed));
    const jade = Math.max(ease((greeting-.21)*1.45), .21+.2*Math.sin(.97*elapsed-1));
    const bow = Math.max(ease((greeting-.37)*1.6), .12+.12*Math.sin(1.63*elapsed+1));
    const attendance = bazaar.crowd;
    west.globalAlpha = attendance[0];
    neighbor(west,2,lift,146.9,50.4,.76);
    bazaar.counter(west);
    glow(west,151.3+1.9*lift,43.83-5.3*lift,7,(.35+lift*.45)*sky.lamps);
    west.globalAlpha = attendance[2];
    neighbor(west,1,bow,158,54.2,.86);
    west.globalAlpha = attendance[1];
    neighbor(west,0,jade,137,54.4,.9);
    tag(tower,'greeting',String(greeting > .25 && attendance[0] > .5));

    // The scholar steps out of the near lane and follows the lamp.
    const near = compact ? greeting : ease(1-Math.abs(road-19)/28)*pace;
    const turn = compact ? greeting : ease((road-7)/24);
    west.globalAlpha = attendance[0];
    person(west,{x:compact ? 217 : 234, y:53.35-2.9*near, size:.96,
      row:8, frame:Math.round(15*(1-turn))});
    west.globalAlpha = 1;
    if (compact) person(west,{x:232,y:54.2,size:.94,row:9,frame:Math.round(15*greeting)});
  }

  function westBank(compact: boolean) {
    west.clearRect(0, 0, 256, 56);
    const small = compact && tower.parentElement && tower.parentElement.clientWidth < 256;
    tag(tower,'booth',small ? sky.scene : 'lantern');
    if (small) {
      if (props.naturalWidth) west.drawImage(props,512,200,256,24,120,50,58,6);
      bazaar.compact(west);
    } else {
      lanternStall(compact);
    }
    if (sky.scene === 'autumn') glow(west,114,44,8,.34*sky.lamps);
    windfall(west, 90, 127, 4, 35);
    weather(west, 245, 35);
    if (sky.flies) {
      firefly(west, 8, 39, 7);
      firefly(west, 114, 19, 8);
      firefly(west, 121, 35, 9);
      firefly(west, 224, 27, 10);
    }
  }

  function riverbank() {
    // Leave the animal in front of its keeper, behind the lamp bearer.
    const beckon = Math.max(.21+.19*Math.sin(elapsed*1.49+.9),ease(approach));
    east.globalAlpha = bazaar.crowd[0];
    neighbor(east,3,beckon,46.5,53.55,.96);
    east.globalAlpha = 1;
    if (ram.naturalWidth) {
      const x = 33-4.1*approach;
      const walking = approach > 0 && approach < 1;
      const row = walking ? 2 : glance > .01 ? 3 : nod > 0 ? 1 : 0;
      const frame = walking ? Math.round(approach*8) :
        Math.round(15*(row === 3 ? glance : Math.abs(nod)));
      shadow(east,x,54,9);
      east.drawImage(ram,frame*160,row*128,160,128,x-20,26.3,40,32);
      if (nod > 0 && (sky.scene === 'classic' || pace)) glow(east,x-12,40,7,.29*nod);
      if (sky.effects && sky.snow && !pace) {
        // A quick flick of the ears scatters the flakes on the wool.
        const age = elapsed % 14 - 6.28;
        for (let i = 0; i < 6 && age < 1.2; i++) {
          const t = clamp(age - i * .035);
          const dx = (i - 2.5) * (2 + 5 * t);
          const y = 40.33 + .66*Math.cos(2.33*i) - (20 + i * 3) * t + 46 * t * t;
          const settled = age < 0 ? ease(-age / (4 + i)) : 1;
          blit(east, sprites.snow, x + dx, y, 1.25 + (i%3)*.27, .74 * settled * (1 - t));
        }
      }
      tag(bridge,'ram',walking ? 'step' : row === 3 ? 'watch' :
        nod > .35 || stop === 'offer' ? 'curious' : 'rest');
    }
    // A guest by the tea counter turns to acknowledge the new arrival.
    east.globalAlpha = bazaar.crowd[2];
    neighbor(east,5,.1+.1*Math.sin(elapsed*.92)+.8*welcome,208,54.3,.94,true);
    east.globalAlpha = 1;
  }

  // Independent round trips between the plum and the tea house. The
  // last 18 units of each leg turn the walker into the opposite lane.
  const crossingLength = 82, legLength = crossingLength + 18;
  const compactVisitor = {row:0,path:15,size:1.03,courtesy:0};
  function position(visitor: Visitor): Walker {
    const {path,courtesy,size} = visitor;
    const back = path >= legLength;
    const leg = path % legLength;
    const track = Math.min(crossingLength,leg);
    const x = 55+(back ? crossingLength-track : track);
    const turn = ease((leg-crossingLength)/18);
    const facing = back ? 1-turn : turn;
    // Match the bridge's 16-degree camera tilt. Step back to the far rail.
    const arch = 2.1 + 9.5*Math.max(0,1-((x-92)/41)**2);
    const lane = 7.6+6.8*facing;
    const depth = lane + (16-lane)*ease(courtesy) - 4*ease((x-132)/14);
    const y = 56-arch*.96126-depth*.27564;
    const walking = leg < crossingLength && (visitor.row !== 0 || pace > .15);
    const row = visitor.row + (walking ? Number(back) : 2);
    const frame = walking ? Math.round(track/(14.55*size)*16)%16 : Math.round(facing*15);
    return {x,y,depth,row,frame,size,courtesy,back,facing};
  }

  function person(g: CanvasRenderingContext2D, { x, y, size, row, frame, doorway = 0 }: Pose) {
    // Let the warm interior soften the silhouette as the doors slide
    // across it. Retain the figure until the panels meet.
    if (doorway) {
      g.save();
      g.globalAlpha = 1-.52*doorway;
    }
    shadow(g,x,y,4.6*size);
    g.drawImage(sheet, frame*112, row*128, 112, 128,
      x-14*size, y-28*size, 28*size, 32*size);
    if (row > 2 && row < 9) return;
    // Follow the wrist through each stride and the turn towards the tower.
    const u = frame / 15;
    const yaw = row === 10 ? 1.36 + (Math.PI-.28-1.36)*ease(u) :
      row === 11 ? -.28-1.08*ease(u) :
      row === 9 ? .84-2.2*u : row === 2 ? 1.36*(1-2*u) : row ? -1.36 : 1.36;
    const lift = row === 9 ? .235 * Math.sin(u*Math.PI*.7) : 0;
    const reach = .236 + (row < 2 ? .073*Math.cos(frame*Math.PI/8) : .19*lift);
    const fx = x + 24*size*(.201*Math.cos(yaw) + reach*Math.sin(yaw));
    const fy = y - 24*size*((.431+lift)*.96126 + (.201*Math.sin(yaw)-reach*Math.cos(yaw))*.27564);
    glow(g, fx, fy, 9*size, row >= 10 ? .31 : .54 + pace*.31);
    glow(g, fx, fy, 2.6*size, .93);
    if (doorway) g.restore();
    return { x: fx, y };
  }

  const crowd: Walker[] = [];

  function dressVisitor(v: Walker) {
    // The bridge visitor's hand holds the parasol clear of the railing.
    // Keep her face visible when turning, or when making way for the light.
    const facing = 1-2*(v.facing ?? 0);
    const stride = v.row % 3 === 2 ? 0 : Math.sin(v.frame * Math.PI / 8);
    const x = v.x + 4.6*facing*v.size, y = v.y - (14+.35*stride*stride)*v.size;
    if (sky.rain > .38) {
      prop(east,0,x,y,1.03*v.size,22,-.16*facing+.014*stride);
    } else if (sky.scene === 'summer' && sky.night < .65) {
      const sway = sky.effects ? Math.sin(elapsed*4.5) : 0;
      prop(east,2,x,y+.8,.45*v.size,27,facing*(.68+.43*sway));
    } else if (sky.festival === 'moon' || sky.festival === 'lantern') {
      prop(east,1,x,y,.49*v.size,4,.09*stride,facing>0);
      glow(east,x,y+7,7,.62*sky.lamps);
    }
  }

  function festivalLights() {
    if (sky.festival === 'stars') {
      // Two lights meet above the arch on the seventh night.
      const gap = 4 + 20*(.5+.5*Math.cos(elapsed*.62));
      for (const side of [-1,1]) {
        const x = 92+gap*side, y = 9+gap*.16;
        blit(east, sprites.gold, x,y,7,.62*sky.night);
        blit(east, sprites.snow, x,y,2.6,sky.night);
      }
    } else if (sky.festival === 'dragon') {
      // Dragon Boat Festival: a palm-sized boat crossing under the arch.
      const t = (elapsed*.059+.5)%1;
      east.save();
      east.translate(67+50*t,53.5+.36*Math.sin(elapsed*4));
      east.globalAlpha = Math.min(1, t*6, (1-t)*6);
      east.fillStyle = '#c54318';
      east.beginPath();
      east.moveTo(-12,-2); east.lineTo(-8,1); east.lineTo(8,1);
      east.lineTo(11,-4); east.lineTo(6,-2); east.fill();
      east.fillStyle = '#ffca53';
      east.fillRect(8,-5,5,2.4);
      for (let i = -7; i <= 6; i += 3) {
        east.fillRect(i,-3,2,1.4);
        east.fillRect(i+Math.cos(elapsed*5),-.5,.68,2.2);
      }
      east.restore();
    }
  }

  function paint() {
    if (!ready) return;
    const midVisible = !passage.hasAttribute('data-obstructed');
    const eastVisible = !bridge.parentElement?.hasAttribute('data-obstructed') && bridge.clientWidth > 0;
    const westVisible = !tower.parentElement?.hasAttribute('data-obstructed') && tower.clientWidth > 0;
    const bearer = traveller(midVisible);
    const compact = !layout || layout.hidden;
    if (eastVisible) {
      east.clearRect(0, 0, 256, 56);
      const crossing = stop === 'enter' || stop === 'exit';
      const open = stop === 'inside' ? 0 : stop === 'enter' ? 1-ease((clock-1.22)/.43) :
        stop === 'exit' ? ease(clock/.43) :
        direction > 0 && layout && !layout.hidden ? ease((road-layout.length+join-148)/11) : 0;
      if (!crossing) doors(open, stop === 'inside' ? 1 : 0);
      teaHouse();
      if (sky.scene === 'winter') hearth();
      riverbank();
      crowd.length = 0;
      let yielding = false;
      for (let i = 0; i < visitors.length; i++) {
        if (!bazaar.crowd[i]) continue;
        const v = position(visitors[i]);
        v.opacity = bazaar.crowd[i];
        if ((v.courtesy ?? 0) > .25) yielding = true;
        crowd.push(v);
      }
      tag(bridge, 'yielding', String(yielding));
      if (bearer) crowd.push(bearer);
      else if (compact) crowd.push(position(compactVisitor));
      crowd.sort((a,b) => b.depth - a.depth);
      let light;
      for (let i = 0; i < crowd.length; i++) {
        const v = crowd[i];
        east.globalAlpha = v.opacity ?? 1;
        if (v.courtesy && neighbors.naturalWidth) {
          const jade = v.row < 6;
          neighbor(east,jade ? 4 : 5,ease(v.courtesy),v.x,v.y,v.size,jade !== v.back);
        } else {
          const carried = person(east,v);
          if (carried) light = carried;
        }
        if (v.row >= 3 && v.row < 6 && !v.courtesy) dressVisitor(v);
      }
      east.globalAlpha = 1;
      east.drawImage(sheet, 0, 1536, 576, 128, 0, 24, 144, 32);
      if (crossing) doors(open, bearer?.doorway || 0);
      // The rail catches the warm pool from the moving lantern.
      if (light && !crossing) glow(east, light.x, light.y-2, 8, .17 + .24*pace);
      if (sky.festival) festivalLights();
      windfall(east, 14, 62, 10, 3);
      weather(east, 251, 3);
      if (sky.flies) {
        const watch = Math.sin(elapsed * .71);
        firefly(east, 18, 32 - 6 * watch, 1, 10);
        firefly(east, 32, 16, 2);
        firefly(east, 53, 25, 3, 9);
        firefly(east, 78, 14, 4);
        firefly(east, 94, 44, 5, 9);
        firefly(east, 107, 16, 6, 10);
        firefly(east, 128, 29, 12);
        firefly(east, 226, 36, 13);
      } else if (pace && sky.scene === 'classic') {
        for (let i = 0; i < 7; i++) {
          const age = (elapsed*.34 + i*.618) % 1;
          const x = 33 + (i*19)%40 + 18*age + 4*Math.sin(7*age+i);
          const y = 13 + 39*age;
          east.save();
          east.globalAlpha = pace*Math.sin(age*Math.PI)*.9;
          east.translate(x,y);
          east.rotate(i+age*8);
          east.fillStyle = i%2 ? '#ff9676' : '#d95233';
          east.beginPath();
          east.ellipse(0,0,1.26,.54,0,0,Math.PI*2);
          east.fill();
          east.restore();
        }
      }
    }
    if (westVisible) westBank(compact);
  }

  const bazaar = createBazaar(passage, sheet, glow, paint, sprites, sky, prop);
  sheet.onload = () => {
    ready = Boolean(east && west && street);
    paint();
  };
  sheet.src = '/src/runtime/walkers.webp';
  props.onload = () => { rebuildLaneCache(); paint(); };
  neighbors.onload = ram.onload = paint;
  accessories.onload = paint;
  accessories.src = '/src/runtime/season-props.webp';
  props.src = '/src/runtime/lane.webp';
  neighbors.src = '/src/runtime/neighbors.webp';
  ram.src = '/src/runtime/ram-poses.webp';
  return {
    resize,
    paint,
    draw(state: AnimationState, dt: number) {
      bazaar.schedule(motion.matches ? 1 : dt);
      if (!ready) return;
      placeBearer();
      if (motion.matches) {
        pace = 0;
        // Finish a crossing instead of freezing astride the tea threshold.
        if (stop === 'enter' || stop === 'exit') {
          stop = 'inside';
          clock = 0;
        }
        paint();
        return;
      }
      const busy = state === 'thinking';
      if (busy && layout && !layout.hidden) departed = true;
      if (layout && !layout.hidden && !passage.hasAttribute('data-obstructed')) {
        bazaar.tick(dt,busy);
      } else if ((!layout || layout.hidden) && sky.scene !== 'classic') {
        bazaar.tick(dt,busy,true);
      }
      pace = toward(pace,busy ? 1 : 0,dt*(busy ? 3.5 : 2.7));
      advance(dt);
      updateBanks(dt);
      paint();
    },
    destroy() {
      sheet.onload = props.onload = neighbors.onload = ram.onload = accessories.onload = null;
      laneCache = null;
      bazaar.destroy();
    }
  };
}

export { createWalkers };
