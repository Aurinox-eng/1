import { along, arrows, castShadow, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** ЛЁГКИЕ: светлые розовые доли на голубом, пузырьки-альвеолы; дорожка — трахея с хрящевыми кольцами. */
export const lungs: Organ = {
  wall: ['#33556b', '#5d8299', 'rgba(230,245,255,0.16)'],
  shade: '22,58,88',
  ground(ctx, W, H, x0) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#7fa6bb');
    g.addColorStop(1, '#5a8198');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const lobes: [number, number, number, number, number][] = [
      [0.66, 0.2, 620, 330, -0.06],
      [0.88, 0.47, 330, 250, 0.2],
      [0.62, 0.82, 700, 300, 0.07],
      [0.2, 0.33, 330, 230, 0],
      [0.13, 0.74, 260, 260, 0],
    ];
    for (const pass of [0, 1, 2])
      for (const [u, v, rx, ry, a] of lobes) {
        const x = x0 + (W - x0) * u;
        const y = H * v;
        const lobe = (): void => {
          ctx.beginPath();
          ctx.ellipse(x, y, rx - pass * 16, ry - pass * 16, a, 0, TAU);
        };
        if (pass === 0) castShadow(ctx, lobe, '20,45,65', 0.55, 40, 12);
        lobe();
        ctx.fillStyle = ['#c77f8d', '#dd9ba6', '#e8b0b7'][pass];
        ctx.fill();
      }
    const rnd = rng(9); // тонкая сеть бронхиол
    const twig = (x: number, y: number, a: number, len: number, w: number, n: number): void => {
      const x2 = x + Math.cos(a) * len;
      const y2 = y + Math.sin(a) * len;
      ctx.strokeStyle = 'rgba(255,240,240,0.5)';
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + x2) / 2 + (rnd() - 0.5) * 24, (y + y2) / 2 + (rnd() - 0.5) * 24, x2, y2);
      ctx.stroke();
      if (n > 0) for (const d of [-0.5, 0.42]) twig(x2, y2, a + d + (rnd() - 0.5) * 0.4, len * 0.74, w * 0.66, n - 1);
      else {
        ctx.fillStyle = 'rgba(255,235,238,0.5)';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(x2 + (rnd() - 0.5) * 22, y2 + (rnd() - 0.5) * 22, 7 + rnd() * 5, 0, TAU);
          ctx.fill();
        }
      }
    };
    for (const [u, v, a] of [
      [0.34, 0.2, 0.1],
      [0.36, 0.75, 0.25],
      [0.72, 0.32, -0.4],
      [0.62, 0.68, 0.5],
      [0.86, 0.28, 0.2],
      [0.1, 0.62, 1.2],
      [0.86, 0.6, 0.3],
      [0.5, 0.05, 0.3],
    ] as const)
      twig(x0 + (W - x0) * u, H * v, a, 130, 13, 5);
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 131 + r * 977 + 7);
    const turn = rnd() * TAU;
    const at = (i: number): [number, number] => [x + Math.cos(turn + (i / 6) * TAU) * s * 0.25, y + Math.sin(turn + (i / 6) * TAU) * s * 0.25];
    ctx.fillStyle = 'rgba(90,40,70,0.35)';
    for (let i = 0; i < 6; i++) {
      const [px, py] = at(i);
      ctx.beginPath();
      ctx.arc(px, py + 5, s * 0.215, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      const [px, py] = at(i);
      ctx.fillStyle = '#f6cfd4';
      ctx.beginPath();
      ctx.arc(px, py, s * 0.215, 0, TAU);
      ctx.fill();
    }
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const [px, py] = at(i);
      ctx.strokeStyle = 'rgba(190,95,115,0.4)';
      ctx.beginPath();
      ctx.arc(px, py, s * 0.205, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = '#fbe2e4';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.27, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,95,115,0.35)';
    ctx.stroke();
    plus(ctx, x, y, 'rgba(150,60,85,0.5)');
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 56, '15,35,55', 0.7, 26);
    strokeAll(ctx, pw + 56, '#8a4a55');
    strokeAll(ctx, pw + 48, '#d98d8d');
    // хрящевые кольца на стенках
    along(42, 14, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.lineCap = 'round';
      for (const [w, st] of [
        [27, '#a9bccb'],
        [20, '#f2f8fc'],
      ] as const) {
        ctx.strokeStyle = st;
        ctx.lineWidth = w;
        for (const k of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, k * (pw / 2 + 14));
          ctx.lineTo(0, k * (pw / 2));
          ctx.stroke();
        }
      }
      ctx.restore();
    });
    strokeAll(ctx, pw - 2, '#2f4c62');
    strokeAll(ctx, pw * 0.62, '#3a5a72');
    along(42, 14, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(200,228,242,0.16)';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(0, -pw / 2 + 6);
      ctx.quadraticCurveTo(12, 0, 0, pw / 2 - 6);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, 'rgba(235,248,255,0.5)');
  },
};
