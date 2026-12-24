import { along, arrows, ball, blob, DARK, halo, ink, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const night = ink(322, 0.07);
const wine = ink(350, 0.115);
const crimson = ink(356, 0.12);
const violet = ink(300, 0.13);

/** КРОВЬ: мазок под микроскопом — тёмная плазма, диски, лейкоциты; клетки — эритроциты, дорожка — сосуд. */
export const blood: Organ = {
  wall: [wine(0.14), wine(0.21), crimson(0.72, 0.14)],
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
  cell(ctx, x, y, s) {
    pad(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.455, 0, TAU);
      },
      y,
      s,
      wine(0.36),
      wine(0.27),
      crimson(0.66, 0.5),
      `rgba(${DARK},0.55)`,
    );
    const g = ctx.createRadialGradient(x, y, s * 0.05, x, y, s * 0.3);
    g.addColorStop(0, wine(0.2, 0.8));
    g.addColorStop(0.7, wine(0.24, 0.5));
    g.addColorStop(1, wine(0.3, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.3, 0, TAU);
    ctx.fill();
    plus(ctx, x, y, crimson(0.88, 0.42));
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 36, halo(20), 0.3, 32);
    strokeAll(ctx, pw + 36, wine(0.16));
    strokeAll(ctx, pw + 30, wine(0.34));
    strokeAll(ctx, pw + 16, wine(0.24));
    strokeAll(ctx, pw + 4, crimson(0.66));
    strokeAll(ctx, pw - 2, wine(0.12));
    strokeAll(ctx, pw * 0.62, wine(0.16));
    const rnd = rng(8);
    along(46, 20, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.translate(0, (rnd() - 0.5) * pw * 0.62);
      ctx.rotate(rnd() * TAU);
      ctx.scale(1, 0.45 + rnd() * 0.5);
      ctx.fillStyle = crimson(0.45, 0.24);
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(${DARK},0.4)`;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
    arrows(ctx, crimson(0.9, 0.42));
  },
};
