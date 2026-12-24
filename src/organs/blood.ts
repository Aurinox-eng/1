import { ball, blob, DARK, disc, ink, rng, TAU, type Organ } from './kit';

const night = ink(322, 0.07);
const wine = ink(350, 0.115);
const violet = ink(300, 0.13);

/** КРОВЬ: мазок под микроскопом — плазма, диски, лейкоциты; места под башни — эритроциты. */
export const blood: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.52, H * 0.45, 150, W * 0.52, H * 0.5, W * 0.66);
    g.addColorStop(0, night(0.24));
    g.addColorStop(1, night(0.15));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rnd = rng(63);
    for (let i = 0; i < 190; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H;
      const r = 20 + rnd() * 16;
      const q = 0.5 + rnd() * 0.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * TAU);
      ctx.scale(1, q);
      ctx.fillStyle = wine(0.42, 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = night(0.16, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const [u, v, r] of [
      [0.1, 0.86, 74],
      [0.47, 0.13, 88],
      [0.9, 0.88, 96],
      [0.28, 0.62, 60],
      [0.62, 0.93, 62],
    ] as const) {
      const x = x0 + (W - x0) * u;
      const y = H * v;
      ctx.save();
      ctx.shadowColor = `rgba(${DARK},0.6)`;
      ctx.shadowBlur = 18;
      blob(ctx, x, y, r, 9, 0.04, u * 9);
      ctx.fillStyle = violet(0.33);
      ctx.fill();
      ctx.restore();
      for (const [dx, dy, k] of [
        [-0.3, -0.15, 0.36],
        [0.2, -0.28, 0.33],
        [0.24, 0.26, 0.36],
        [-0.2, 0.32, 0.28],
      ] as const)
        ball(ctx, x + dx * r, y + dy * r, r * k, violet(0.52), violet(0.42), violet(0.28));
    }
  },
  shape(ctx, x, y, s) {
    disc(ctx, x, y, s * 0.455);
  },
};
