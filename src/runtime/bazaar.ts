import { blit, type Sprites } from './sprites.ts';
import type { Sky } from './calendar.ts';

type Context = CanvasRenderingContext2D;
type Glow = (g: Context, x: number, y: number, r: number, opacity: number) => void;
type Prop = (g: Context, index: number, x: number, y: number, scale: number, pivot: number, angle?: number, flip?: boolean) => void;
type Booth = { x: number; index: number };
interface Shopper {
  image: HTMLImageElement;
  row: number;
  size: number;
  speed: number;
  x: number;
  y: number;
  way: number[];
  home?: number;
  delay?: number;
  next: number;
  covered: number;
  wait: number;
  face: number;
  opacity: number;
  visible: number;
  walking: boolean;
}

// The rear street keeps its own time on the shared animation clock. A
// customer can finish an errand while the main lantern bearer is at rest.
function createBazaar(
  canvas: HTMLCanvasElement, walkers: HTMLImageElement, glow: Glow, repaint: () => void,
  sprites: Sprites, sky: Sky, prop: Prop,
) {
  const vendors = new Image(), shoppers = new Image(), winterCoats = new Image();
  const stallSheets = {
    classic: '/src/runtime/stalls.webp',
    spring: '/src/runtime/stalls-spring.webp',
    summer: '/src/runtime/stalls-summer.webp',
    autumn: '/src/runtime/stalls-autumn.webp',
    winter: '/src/runtime/stalls-winter.webp',
  };
  const sheets: Record<string, HTMLImageElement> = {};
  for (const [season, url] of Object.entries(stallSheets)) {
    const sheet = sheets[season] = new Image();
    sheet.onload = repaint;
    sheet.src = url;
  }
  const stalls = sheets.classic;
  let seconds = 0, bustle = 0, energy = 0, busyFor = 0, span = 0, booths: Booth[] = [], scale = 1;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const smooth = (v: number) => clamp(v)**2 * (3-2*clamp(v));
  // The street stays open. Thin the crowd gradually, keeping the vendors
  // and one late shopper in the scene even at the quietest hour.
  const arrival = [.15, .46, .55, .67];
  const crowd = arrival.map(level => Number(sky.crowd >= level));
  function schedule(dt: number) {
    const fade = (value: number, present: boolean) => clamp(value + (present ? 1 : -1)*dt*3);
    for (let i = 0; i < arrival.length; i++) crowd[i] = fade(crowd[i], sky.crowd >= arrival[i]);
  }
  const people: Shopper[] = [
    // The basket carrier browses the flowers. The child runs to the candy cart.
    { image: shoppers, row: 0, size: .82, speed: 10, x: .34, way: [.72,.88,.39,.12], y: 51.1 },
    { image: shoppers, row: 3, size: .61, speed: 13, x: .66, way: [.56,.29,.7,.89], y: 53 },
    // Stagger arrivals so a short pulse of activity doesn't flash a crowd.
    { image: walkers, row: 6, size: .79, speed: 14, x: 0, way: [.33,.135], home: 0, delay: .24, y: 52.1 },
    { image: walkers, row: 3, size: .78, speed: 13, x: 1, way: [.68,.85], home: 1, delay: .81, y: 51.6 }
  ].map(p => ({
    ...p, next: 0, covered: 0, wait: 0, face: p.way[0] < p.x ? 1 : 0,
    opacity: p.home == null ? 1 : 0, visible: 0, walking: false,
  }));

  function arrange(width: number) {
    span = width;
    const choices = width >= 190 ? [[0,.21],[1,.49],[2,.789]] :
      width >= 124 ? [[0,.275],[2,.73]] : width >= 64 ? [[1,.5]] : [];
    scale = Math.min(.97, width / (choices.length === 3 ? 224 : choices.length === 2 ? 151 : 81));
    booths = choices.map(([index, at]) => ({ index, x: at*width }));
  }

  function walk(p: Shopper, dt: number, busy: boolean) {
    const { home } = p;
    const visitor = home != null;
    if (visitor && !p.opacity && busyFor < (p.delay ?? 0)) return;
    const leaving = visitor && !busy;
    const target = leaving ? home : p.way[p.next];
    const dx = (target-p.x)*span;
    const speed = leaving ? Math.max(p.speed*1.4, span*(p.home ? .11 : .095)) : p.speed*(1+energy*.28);
    // Pause to look at the wares, then pivot towards the next stall.
    if (leaving) p.next = p.wait = 0;
    const face = p.wait > .4 ? .5 : dx < 0 ? 1 : 0;
    p.face += Math.max(-dt*1.9, Math.min(dt*1.9,face-p.face));
    p.walking = p.wait <= 0 && p.face === face && dx !== 0;
    if (p.wait > 0) p.wait -= dt;
    if (!p.walking) return;
    const step = Math.min(Math.abs(dx), dt*speed);
    p.x += Math.sign(dx)*step / span;
    p.covered += step;
    const arrived = Math.abs(dx)-step < .01;
    if (arrived) p.x = target;
    // Opacity follows the walk through the lamppost, not a timer. Turning
    // around during a cancellation or restart preserves the current fade.
    if (visitor) {
      p.opacity = smooth(Math.abs(p.x-home)*span / Math.max(24,span*.105));
      if (!p.opacity) {
        p.covered = 0;
        p.face = home;
      }
    }
    if (arrived && !leaving) {
      p.next = (p.next+1) % p.way.length;
      p.wait = (p.size < .7 ? 1.7 : 2.4) - .7*energy;
    }
  }

  const guests: Shopper[] = [];
  function steam(g: CanvasRenderingContext2D) {
    // Faint warm plumes unfurl independently and disperse above the baskets.
    const drift = 2 + 1.8 * Math.sin(seconds * 1.14);
    const liftY = 11 + 7 * sky.steam + 3 * energy;
    const baseA = (.25 + .08 * energy) * sky.steam;
    const prev = g.globalAlpha;
    for (let i = 0; i < 3; i++) {
      const age = (bustle * .29 + i / 3) % 1;
      for (let j = 0; j < 6; j++) {
        const t = age - j * .042;
        if (t < 0) continue;
        const x = 41 + i + t * (drift + 2.8 * Math.sin(t * 7 + seconds * 1.6 + i));
        const y = 20.4 - t * liftY;
        const r = 1.9 + t * 3.3;
        g.globalAlpha = prev * (Math.sin(Math.PI * t) ** .7) * baseA * (1 - j / 8);
        // A warm edge keeps the plume legible against light parchment.
        g.drawImage(sprites.steamShade, x - r + 1.2, y - r + .6, r * 2, r * 2);
        g.drawImage(sprites.steam, x - r, y - r, r * 2, r * 2);
      }
    }
    g.globalAlpha = prev;
  }

  function stand(g: Context, {index, x}: Booth, guests: Shopper[], ratio = scale) {
    g.save();
    g.translate(x,51.4);
    g.scale(ratio,ratio);
    g.translate(-32,-38);
    // Lift the awning over the steamer, keeping the posts planted on the paving.
    const drawLayer = (row: number) => {
      const rise = !row && index === 0 ? 3 : 0;
      const atlas = sheets[sky.scene];
      g.drawImage(atlas.naturalWidth ? atlas : stalls,index*256,row*160,256,160,0,-rise,64,40+rise);
    };
    if (index !== 1) drawLayer(0);
    const interest = guests.reduce((v,p) => Math.max(v,
      p.visible * smooth(1-Math.abs(p.x*span-x)/23)), 0);
    const phase = bustle * [1.16,.89,.75][index] + index*2.45;
    const lift = smooth(.32 - .42*Math.cos(phase) + .34*interest + .12*energy);
    const frame = Math.round(11*lift);
    const size = (index === 1 ? 18.5 : 17)/18;
    const anchor = [26,28,34][index];
    g.drawImage(vendors,frame*96,index*112,96,112,anchor-10*size,35.5-25*size,24*size,28*size);
    drawLayer(1);
    const wick = (.4 + .12*Math.sin(phase*2.3) + .18*energy)*sky.lamps;
    if (!index) {
      steam(g);
      glow(g,15.8,22,8,wick);
      glow(g,49,22,8,wick);
    } else if (index === 1) {
      glow(g,19.3,25.6,8,wick);
      if (sky.scene === 'autumn') {
        glow(g,51,34,7,.34+wick*.47);
        for (let i = 0; i < 4; i++) {
          const t = (bustle * .39 + i/4) % 1;
          blit(g,sprites.steam,51+2*Math.sin(t*6+seconds),28-11*t,1.5+2*t,.53*(1-t));
        }
      }
    } else glow(g,15,23.8,9,wick);
    g.restore();
  }

  function customer(g: Context, p: Shopper, bearer: number) {
    const x = p.x*span;
    const y = p.y - 2.4*(1-p.opacity);
    const size = p.size*Math.min(1,span/110);
    const row = p.row + (p.walking ? p.face : 2);
    const frame = p.walking ? Math.round(p.covered*16/(14.55*size))%16 : Math.round(15*p.face);
    // Keep the front lantern readable even when the traffic crosses it.
    const prev = g.globalAlpha;
    g.globalAlpha = prev * p.visible*(1-.35*smooth(1-Math.abs(bearer-x)/15));
    g.fillStyle = '#37170885';
    g.beginPath();
    g.ellipse(x,y,4.5*size,.85*size,0,0,Math.PI*2);
    g.fill();
    const winter = p.image === shoppers && sky.scene === 'winter' && winterCoats.naturalWidth;
    g.drawImage(winter ? winterCoats : p.image,frame*112,row*128,112,128,x-14*size,y-28*size,28*size,32*size);
    if (p.image === shoppers && sky.scene !== 'classic') {
      // Use the wrist projection from art/shoppers.py through the turn as
      // well as the stride. The new flower travels with the woven basket.
      const yaw = 1.36*(1-2*p.face);
      const step = p.walking ? frame*Math.PI/8 : 0;
      const swing = p.walking ? Math.cos(step) : 0;
      const handX = x + size*24*((.201+.018*Math.sin(step))*Math.cos(yaw)+(.236+.05*swing)*Math.sin(yaw));
      const side = Math.sin(yaw);
      if (p.row === 0 && sky.scene === 'spring') {
        const bought = span < 124 || p.next === 2 || p.next === 3 || p.next === 1 && p.wait > 0;
        if (bought) prop(g,3,handX,y-9*size,.47*size,28,-.44*side+.1*swing);
      }
      if (p.row === 3 && (sky.scene === 'autumn' || sky.festival === 'lantern') && sky.lamps > .4) {
        const rabbit = x - 9*side*size;
        prop(g,1,rabbit,y-12*size,.43*size,4,.12*swing,side>0);
        glow(g,rabbit,y-6*size,6,.47*sky.lamps);
      }
    }
    g.globalAlpha = prev;
  }

  function count(key: string, n: number) {
    if (canvas.dataset[key] !== String(n)) canvas.dataset[key] = String(n);
  }
  vendors.onload = shoppers.onload = winterCoats.onload = repaint;
  vendors.src = '/src/runtime/vendors.webp';
  shoppers.src = '/src/runtime/shoppers.webp';
  winterCoats.src = '/src/runtime/shoppers-winter.webp';
  const loneBooth = { x:149, index:0 };
  return {
    schedule, crowd,
    get time() { return seconds; },
    get energy() { return energy; },
    counter(g: CanvasRenderingContext2D) {
      // The spare cell above the sugar cart holds the west lantern counter.
      if (stalls.naturalWidth) g.drawImage(stalls,256,0,256,160,115,18,64,40);
    },
    compact(g: CanvasRenderingContext2D) {
      if (!stalls.naturalWidth || !vendors.naturalWidth) return;
      loneBooth.index = sky.scene === 'spring' ? 2 : sky.scene === 'winter' ? 0 : 1;
      loneBooth.x = loneBooth.index === 1 ? 144 : 149;
      guests.length = 0;
      stand(g,loneBooth,guests,loneBooth.index === 1 ? .94 : 1);
    },
    tick(dt: number, busy: boolean, compact = false) {
      const stroll = dt * sky.tempo;
      seconds += stroll;
      busyFor = busy ? busyFor+dt : 0;
      energy = clamp(energy + dt*(busy ? .72 : -.47));
      bustle += stroll * (1 + energy*.9);
      if (compact || span < 85) return;
      for (const p of people) walk(p,stroll,busy);
    },
    paint(g: CanvasRenderingContext2D, width: number, bearer: number) {
      if (span !== width) arrange(width);
      if (!stalls.naturalWidth || !vendors.naturalWidth || !shoppers.naturalWidth) return;
      const limit = span >= 190 ? 4 : span >= 124 ? 2 : span >= 85 ? 1 : 0;
      guests.length = 0;
      for (let i = 0; i < limit; i++) {
        const p = people[i];
        p.visible = p.opacity*crowd[i];
        if (p.visible > 0) guests.push(p);
      }
      if (guests.length > 1) guests.sort((a,b) => a.y-b.y);
      count('stalls',booths.length);
      count('shoppers',guests.length);
      count('open',booths.length);
      for (const booth of booths) stand(g,booth,guests);
      for (const p of guests) customer(g,p,bearer);
    },
    destroy() {
      for (const sheet of Object.values(sheets)) sheet.onload = null;
      vendors.onload = shoppers.onload = winterCoats.onload = null;
    }
  };
}

export { createBazaar };
