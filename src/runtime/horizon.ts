import { unit, type Sky } from './calendar.ts';

// A daylight scroll in front of the original moon painting. The canvas
// is repainted only on resize, a new minute, or a manual change of watch.
// Positions share the foreground lanterns' coordinate system.
function paintHorizon(canvas: HTMLCanvasElement, sky: Sky) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  const { night, dawn, dusk } = sky;
  const tone = (noon: number, morning: number, evening: number) => {
    const channels = [16, 8, 0].map(shift => {
      const base = (noon >> shift) & 255;
      return Math.round(base + dawn * (((morning >> shift) & 255) - base) +
        dusk * (((evening >> shift) & 255) - base));
    });
    return 'rgb(' + channels.join(',') + ')';
  };
  if (night < 1) {
    const colors = {
      spring: [0x8ccac1, 0xe1a5ad, 0x3a7262],
      summer: [0x529ec6, 0xbcaaa3, 0x145365],
      autumn: [0x80a6b9, 0xe7b27a, 0x80452D],
      winter: [0xabc4da, 0xcab3c1, 0x496084],
      classic: [0x659db4, 0xba8f98, 0x265064],
    }[sky.scene];
    const top = tone(colors[0], colors[1], 0xa54f53);
    const haze = tone(0xfff1cc, 0xffdc9e, 0xffb04e);
    const ink = tone(colors[2], 0x75495b, 0x673141);
    const wash = g.createLinearGradient(0, 0, 0, h * .84);
    wash.addColorStop(0, top);
    wash.addColorStop(.69, tone(0xc5dfda, 0xffc993, 0xfa8145));
    wash.addColorStop(1, haze);
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
    const x = sky.sunX * w, y = sky.sunY * h, r = h * (.16 + .09 * (dawn + dusk));
    const halo = g.createRadialGradient(x, y, 0, x, y, r * 3.8);
    halo.addColorStop(0, '#fffcd6');
    halo.addColorStop(.42, '#ffe29078');
    halo.addColorStop(1, '#ffdc8d00');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = unit(1 - night * 2) * (1 - sky.cloud);
    g.fillStyle = '#ffffdf';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();

    // Fine ribbons of cloud and three receding, broken ink ridges.
    for (let i = 0; i < 13; i++) {
      const u = (i * .382) % 1;
      g.globalAlpha = .22 + .28 * (i % 3) / 2;
      g.beginPath();
      g.ellipse(w * u * .65, h * (.1 + (i * .137) % .5),
        w * (.024 + (i % 5) * .008), h * (.006 + .003 * (i % 4)), -.02, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = ink;
    for (let row = 0; row < 3; row++) {
      const base = h * (.58 + row * .21);
      g.globalAlpha = .34 + row * .17;
      g.beginPath();
      g.moveTo(0, h);
      for (let i = 0; i <= w; i += 2) {
        const u = i / h + 1.02 * row;
        const ridge = .11 * Math.sin(4.2*u) + .047 * Math.cos(10*u) +
          .016 * Math.sin(29*u) + .014 * Math.cos(71*u) + .01 * Math.sin(143*u);
        g.lineTo(i, base + h * ridge);
      }
      g.lineTo(w, h);
      g.fill();
      if (row === 0) {
        // Pagoda on the far bank, beyond the traveller's path.
        g.save();
        g.translate(w * .254, h * .72);
        g.scale(h, h);
        g.globalAlpha = .87;
        g.fillRect(-.008, -.62, .016, .63);
        for (let j = 0; j < 5; j++) {
          const b = -.025 - .103*j, a = .175 - .015*j;
          g.fillRect(-a*.57, b, a*1.14, .115);
          g.beginPath();
          g.moveTo(-a, b - .038);
          g.quadraticCurveTo(-a*.73, b + .015, 0, b - .118);
          g.quadraticCurveTo(a*.73, b + .015, a, b - .038);
          g.quadraticCurveTo(0, b + .052, -a, b - .038);
          g.fill();
          g.fillStyle = haze;
          for (let k = -1; k <= 1; k++) g.fillRect(k*a*.32 - .009, b+.032, .018, .04);
          g.fillStyle = ink;
        }
        g.restore();
      }
      if (row < 2) {
        const mist = g.createLinearGradient(0, base - .07*h, 0, base + .18*h);
        mist.addColorStop(0, 'rgba(255,239,194,0)');
        mist.addColorStop(1, haze);
        g.globalAlpha = .5 + .28 * dawn;
        g.fillStyle = mist;
        g.fillRect(0, base - .07*h, w, h);
        g.fillStyle = ink;
      }
    }
  }
  g.globalAlpha = 1;
  // The moon remains visible through the last watch. The first light
  // before sunrise warms the valley before it reaches the roofs.
  if (night > 0) {
    g.globalAlpha = night;
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    if (sky.firstLight) {
      const glow = g.createLinearGradient(0, 0, 0, h);
      glow.addColorStop(0, '#a974b438');
      glow.addColorStop(.75, '#ff9b6fce');
      glow.addColorStop(1, '#845d9344');
      g.globalAlpha = sky.firstLight * night;
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
    }
    if (sky.stars) {
      g.fillStyle = '#ecfaff';
      for (let i = 1; i <= 46; i++) {
        const x = (i * .618 % 1) * .55 * w;
        const y = (i * .271 % 1) * .66 * h;
        const r = i % 6 ? .85 : 1.65;
        g.globalAlpha = (.38 + .16 * (i % 4)) * sky.stars * night;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  if (sky.cloud > 0) {
    const cloud = g.createLinearGradient(0, 0, 0, h);
    cloud.addColorStop(0, '#68849d');
    cloud.addColorStop(.63, '#e9edef');
    cloud.addColorStop(1, '#7d98a355');
    g.globalAlpha = sky.cloud * (1 - .54 * night);
    g.fillStyle = cloud;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }
}

export { paintHorizon };
