import { blob, DARK, ink, rng, TAU, type Organ } from './kit';

const pine = ink(184, 0.11);
const jade = ink(168, 0.13);
const straw = ink(98, 0.1);

/** ЛИМФА: светящаяся сеть сосудов и узлы; места под башни — лимфоциты. */
export const lymph: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.55, H * 0.5, 100, W * 0.55, H * 0.5, W * 0.65);
    g.addColorStop(0, pine(0.25));
    g.addColorStop(1, pine(0.15));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rnd = rng(88);
    const p: [number, number][] = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) p.push([x0 + (i + 0.2 + rnd() * 0.6) * ((W - x0) / 9), (j + 0.2 + rnd() * 0.6) * (H / 7)]);
    ctx.lineCap = 'round';
    for (const [w, st] of [
      [16, jade(0.6, 0.07)],
      [4, straw(0.78, 0.13)],
    ] as const) {
      ctx.strokeStyle = st;
      ctx.lineWidth = w;
      for (const a of p)
        for (const b of p) {
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (d < 40 || d > 262 || a[0] > b[0]) continue;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.18, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.18, b[0], b[1]);
          ctx.stroke();
        }
    }
    // лимфоузлы в разрезе
    for (const [u, v, R, rot] of [
      [0.07, 0.1, 150, 0.4],
      [0.9, 0.9, 190, -0.5],
      [0.14, 0.95, 130, 0.2],
      [0.93, 0.14, 130, 1.1],
      [0.42, 0.06, 105, 0],
    ] as const) {
      const x = x0 + (W - x0) * u;
      const y = H * v;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = `rgba(${DARK},0.7)`;
      ctx.shadowBlur = 26;
      blob(ctx, 0, 0, R, 2, 0.08, 1.2, 1.2, 0.85);
      ctx.fillStyle = jade(0.36);
      ctx.fill();
      ctx.shadowBlur = 0;
      blob(ctx, 0, 0, R * 0.87, 2, 0.08, 1.2, 1.2, 0.85);
      ctx.fillStyle = jade(0.26);
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        const px = Math.cos(a) * R * 0.8;
        const py = Math.sin(a) * R * 0.56;
        ctx.fillStyle = jade(0.44);
        ctx.beginPath();
        ctx.arc(px, py, R * 0.15, 0, TAU);
        ctx.fill();
        ctx.fillStyle = straw(0.64);
        ctx.beginPath();
        ctx.arc(px, py, R * 0.075, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  shape(ctx, x, y, s, c, r) {
    blob(ctx, x, y, s * 0.45, 9, 0.016, rng(c * 29 + r * 307 + 17)() * TAU);
  },
};
