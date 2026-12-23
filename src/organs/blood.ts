import { along, arrows, ball, blob, blurOf, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** КРОВЬ: мазок под микроскопом — светлая плазма, красные диски, лейкоциты; клетки — эритроциты, дорожка — сосуд. */
export const blood: Organ = {
  wall: ['#6b0f18', '#a51f2a', 'rgba(255,190,180,0.18)'],
  shade: '128,50,36',
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.52, H * 0.45, 150, W * 0.52, H * 0.5, W * 0.66);
    g.addColorStop(0, '#edc7ab');
    g.addColorStop(1, '#c98f78');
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
      ctx.fillStyle = 'rgba(190,70,66,0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(240,195,170,0.4)';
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
      ctx.shadowColor = 'rgba(90,30,60,0.4)';
      ctx.shadowBlur = blurOf(ctx, 18);
      blob(ctx, x, y, r, 9, 0.04, u * 9);
      ctx.fillStyle = '#e8d3e2';
      ctx.fill();
      ctx.restore();
      for (const [dx, dy, k] of [
        [-0.3, -0.15, 0.36],
        [0.2, -0.28, 0.33],
        [0.24, 0.26, 0.36],
        [-0.2, 0.32, 0.28],
      ] as const)
        ball(ctx, x + dx * r, y + dy * r, r * k, '#b48ad0', '#8a5ab0', '#5f3688');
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
      '#df6a60',
      '#b8393d',
      'rgba(130,16,24,0.55)',
      'rgba(110,30,20,0.35)',
    );
    const g = ctx.createRadialGradient(x, y, s * 0.05, x, y, s * 0.3);
    g.addColorStop(0, 'rgba(255,205,185,0.75)');
    g.addColorStop(0.7, 'rgba(245,165,150,0.45)');
    g.addColorStop(1, 'rgba(230,120,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.3, 0, TAU);
    ctx.fill();
    plus(ctx, x, y, 'rgba(120,16,24,0.5)');
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 44, '90,10,10', 0.7, 26, 8);
    strokeAll(ctx, pw + 44, '#8c1a22');
    strokeAll(ctx, pw + 36, '#d8494b');
    strokeAll(ctx, pw + 24, '#f08a80');
    strokeAll(ctx, pw + 12, '#c43a3e');
    strokeAll(ctx, pw - 2, '#5c0c14');
    strokeAll(ctx, pw * 0.62, '#74121b');
    const rnd = rng(8);
    along(46, 20, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.translate(0, (rnd() - 0.5) * pw * 0.62);
      ctx.rotate(rnd() * TAU);
      ctx.scale(1, 0.45 + rnd() * 0.5);
      ctx.fillStyle = 'rgba(200,50,52,0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(80,8,16,0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
    arrows(ctx, 'rgba(255,215,205,0.5)');
  },
};
