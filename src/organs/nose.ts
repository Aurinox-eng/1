import { along, arrows, blob, DARK, halo, ink, pad, plus, ramp, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const night = ink(250, 0.12);
const glass = ink(236, 0.12);
const sky = ink(226, 0.13);
const slimy = ink(122, 0.15);

/** НОС: ночная слизистая с завитками раковин; клетки — пучки ресничек, дорожка — зелёная слизь с потёками. */
export const nose: Organ = {
  wall: [night(0.14), night(0.22), sky(0.7, 0.12)],
  shade: DARK,
  ground(ctx, W, H, x0) {
    ctx.fillStyle = ramp(ctx, 0, 0, W, H, night(0.27), night(0.23), night(0.18));
    ctx.fillRect(0, 0, W, H);
    // раковины: три завёрнутых валика
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const shell = (y: number, k: number): void => {
      for (const [w, st] of [
        [182, `rgba(${DARK},0.5)`],
        [172, night(0.24)],
        [120, night(0.29)],
        [6, sky(0.7, 0.22)],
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
    ctx.lineWidth = 4;
    for (let i = 0; i < 340; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H;
      const l = 34 + rnd() * 34;
      ctx.strokeStyle = rnd() < 0.5 ? night(0.1, 0.5) : sky(0.7, 0.13);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - l * 0.4, y - 22, x - l, y - 8 - rnd() * 18);
      ctx.stroke();
    }
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 91 + r * 53 + 11);
    const ph = rnd() * TAU;
    pad(ctx, () => blob(ctx, x, y + 2, s * 0.43, 3, 0.05, ph), y, s, glass(0.4, 0.94), glass(0.3, 0.94), sky(0.72, 0.42), `rgba(${DARK},0.55)`);
    ctx.lineCap = 'round';
    for (const row of [-1, 0, 1])
      for (let i = -2; i <= 2; i++) {
        const bx = x + i * s * 0.145 + row * 3 + (rnd() - 0.5) * 5;
        const by = y + row * s * 0.2 + s * 0.13 + (rnd() - 0.5) * 5;
        ctx.strokeStyle = row === 0 ? sky(0.68, 0.34) : sky(0.62, 0.26);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - 2, by - 12, bx - 12 - rnd() * 4, by - 17 - rnd() * 5);
        ctx.stroke();
      }
    plus(ctx, x, y, sky(0.88, 0.4));
  },
  road(ctx, pw) {
    const rnd = rng(12);
    const slime = slimy(0.34);
    // потёки вниз
    roadShadow(ctx, pw + 28, halo(124), 0.28, 30);
    strokeAll(ctx, pw + 28, slimy(0.2));
    along(96, 40, (x, y, a) => {
      const down = Math.cos(a) > 0 ? 1 : -1;
      const o = down * (pw / 2 + 4);
      const px = x - Math.sin(a) * o;
      const py = y + Math.cos(a) * o;
      if (Math.abs(Math.cos(a)) < 0.45) return;
      const len = 14 + rnd() * 34;
      const w = 9 + rnd() * 6;
      ctx.fillStyle = slimy(0.3);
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
    strokeAll(ctx, pw + 4, slimy(0.72));
    strokeAll(ctx, pw - 2, slimy(0.13));
    strokeAll(ctx, pw * 0.56, slimy(0.17));
    ctx.lineWidth = 3;
    along(43, 15, (x, y, a) => {
      const o = (rnd() - 0.5) * pw * 0.72;
      const R = 4 + rnd() * 8;
      ctx.strokeStyle = slimy(0.7, 0.2);
      ctx.beginPath();
      ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, R, 0, TAU);
      ctx.stroke();
    });
    ctx.strokeStyle = slimy(0.92, 0.3);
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
    arrows(ctx, slimy(0.88, 0.4));
  },
};
