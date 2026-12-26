export type Sprites = Record<
  'warm' | 'steam' | 'steamShade' | 'snow' | 'mist' | 'firefly' | 'orange' | 'fire' | 'gold',
  HTMLCanvasElement
>;
const spriteCache = new WeakMap<Document, Sprites>();
function getSprites(doc: Document) {
  let set = spriteCache.get(doc);
  if (set) return set;
  const radial = (size: number, stops: [number, string][]) => {
    const c = doc.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) {
      const r = size / 2;
      const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
      for (const [o, col] of stops) grad.addColorStop(o, col);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    return c;
  };
  set = {
    warm: radial(64, [[0, 'rgba(255,237,148,1)'], [.37, 'rgba(255,139,38,.57)'], [1, 'rgba(255,96,6,0)']]),
    steam: radial(32, [[0, 'rgba(255,239,202,1)'], [1, 'rgba(253,227,190,0)']]),
    steamShade: radial(32, [[0, 'rgba(164,98,55,.6)'], [1, 'rgba(164,98,55,0)']]),
    snow: radial(24, [[0,'#fff'], [.28,'#edfaff'], [.55,'#b6cfe5cb'], [1,'#82a5c300']]),
    mist: radial(64, [[0,'#edf7f3'], [.52,'#c0cfd5a6'], [1,'#9fbac500']]),
    firefly: radial(48, [[0,'#ffffdd'], [.11,'#ffffa1'], [.2,'#ebfe689c'],
      [.42,'#c3f46944'], [.68,'#a1d95020'], [1,'#69984600']]),
    orange: radial(64, [[0, 'rgba(255,119,12,1)'], [1, 'rgba(255,119,12,0)']]),
    fire: radial(64, [[0, 'rgba(255,134,30,1)'], [1, 'rgba(255,122,22,0)']]),
    gold: radial(48, [[0, 'rgba(255,244,157,1)'], [.45, 'rgba(255,191,40,.62)'], [1, 'rgba(255,191,40,0)']]),
  };
  spriteCache.set(doc, set);
  return set;
}

function blit(ctx: CanvasRenderingContext2D, sprite: CanvasImageSource, x: number, y: number, r: number, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = prev;
}

function blitOval(ctx: CanvasRenderingContext2D, sprite: CanvasImageSource, x: number, y: number, rx: number, ry: number, alpha = 1) {
  if (rx <= 0 || ry <= 0 || alpha <= 0) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = prev;
}

export { getSprites, blit, blitOval };
