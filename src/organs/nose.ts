import { along, arrows, blob, pad, plus, ramp, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** НОС: светлая слизистая с завитками раковин; клетки — пучки ресничек, дорожка — зелёная слизь с потёками. */
export const nose: Organ = {
  wall: ['#a5674c', '#d29a78', 'rgba(255,245,230,0.22)'],
  shade: '158,76,52',
  ground(ctx, W, H, x0) {
    ctx.fillStyle = ramp(ctx, 0, 0, W, H, '#f8e2c8', '#eec1a0', '#dfa185');
    ctx.fillRect(0, 0, W, H);
    // раковины: три завёрнутых валика
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const shell = (y: number, k: number): void => {
      for (const [w, st] of [
        [196, 'rgba(150,80,60,0.45)'],
        [172, '#e0957f'],
        [120, '#eeb09b'],
        [46, 'rgba(255,232,218,0.6)'],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(W + 80, y);
        ctx.bezierCurveTo(W - 500, y - 150 * k, x0 + 760, y - 130 * k, x0 + 430, y - 10 * k);
        ctx.bezierCurveTo(x0 + 250, y + 80 * k, x0 + 330, y + 240 * k, x0 + 520, y + 205 * k);
        ctx.strokeStyle = st;
        ctx.lineWidth = w;
        ctx.stroke();
      }
    };
    shell(H * 0.17, 1);
    shell(H * 0.52, 0.9);
    shell(H * 0.86, 0.8);
    // волоски
    const rnd = rng(41);
    ctx.lineWidth = 5;
    for (let i = 0; i < 340; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H;
      const l = 34 + rnd() * 34;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(130,74,48,0.32)' : 'rgba(255,248,236,0.5)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - l * 0.4, y - 22, x - l, y - 8 - rnd() * 18);
      ctx.stroke();
    }
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 91 + r * 53 + 11);
    const ph = rnd() * TAU;
    pad(ctx, () => blob(ctx, x, y + 2, s * 0.43, 3, 0.05, ph), y, s, '#ffeeda', '#efc0a2', 'rgba(255,252,245,0.9)', 'rgba(130,64,40,0.42)');
    ctx.lineCap = 'round';
    for (const row of [-1, 0, 1])
      for (let i = -2; i <= 2; i++) {
        const bx = x + i * s * 0.145 + row * 3 + (rnd() - 0.5) * 5;
        const by = y + row * s * 0.2 + s * 0.13 + (rnd() - 0.5) * 5;
        ctx.strokeStyle = row === 0 ? 'rgba(196,110,82,0.62)' : 'rgba(176,92,66,0.5)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - 2, by - 12, bx - 12 - rnd() * 4, by - 17 - rnd() * 5);
        ctx.stroke();
      }
    plus(ctx, x, y, 'rgba(120,58,38,0.42)');
  },
  road(ctx, pw) {
    const rnd = rng(12);
    const slime = '#bcd84a';
    // потёки вниз
    roadShadow(ctx, pw + 28, '80,60,10', 0.6, 24, 8);
    strokeAll(ctx, pw + 28, '#8ba52c');
    along(96, 40, (x, y, a) => {
      const down = Math.cos(a) > 0 ? 1 : -1;
      const o = down * (pw / 2 + 4);
      const px = x - Math.sin(a) * o;
      const py = y + Math.cos(a) * o;
      if (Math.abs(Math.cos(a)) < 0.45) return;
      const len = 14 + rnd() * 34;
      const w = 9 + rnd() * 6;
      ctx.fillStyle = '#a9c63c';
      ctx.beginPath();
      ctx.moveTo(px - w * 1.7, py - 8);
      ctx.quadraticCurveTo(px - w, py + 6, px - w, py + len);
      ctx.arc(px, py + len, w, Math.PI, 0, true);
      ctx.quadraticCurveTo(px + w, py + 6, px + w * 1.7, py - 8);
      ctx.closePath();
      ctx.fill();
    });
    strokeAll(ctx, pw + 22, slime);
    along(29, 7, (x, y, a) => {
      for (const side of [-1, 1]) {
        const o = side * (pw / 2 + 5 + rnd() * 4);
        ctx.fillStyle = slime;
        ctx.beginPath();
        ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 8 + rnd() * 10, 0, TAU);
        ctx.fill();
      }
    });
    strokeAll(ctx, pw + 4, '#7f9a25');
    strokeAll(ctx, pw - 6, '#34480f');
    strokeAll(ctx, pw * 0.56, '#415a15');
    ctx.lineWidth = 3;
    along(43, 15, (x, y, a) => {
      const o = (rnd() - 0.5) * pw * 0.72;
      const R = 4 + rnd() * 8;
      ctx.strokeStyle = 'rgba(226,250,140,0.4)';
      ctx.beginPath();
      ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, R, 0, TAU);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,255,232,0.85)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    along(104, 46, (x, y, a, _s, e) => {
      if (!rimFree(x + Math.sin(a) * (pw / 2 + 6), y - Math.cos(a) * (pw / 2 + 6), e, pw / 2 + 12)) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-18, -pw / 2 - 6);
      ctx.lineTo(12, -pw / 2 - 6);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, 'rgba(240,255,190,0.55)');
  },
};
