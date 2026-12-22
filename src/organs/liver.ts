import { along, arrows, ball, plus, ramp, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** ПЕЧЕНЬ: шестиугольные дольки с веной посередине и лучами балок; клетки — многоугольники с двумя ядрами, дорожка — желчный проток. */
export const liver: Organ = {
  wall: ['#4a1d14', '#823b28', 'rgba(255,215,190,0.16)'],
  shade: '48,8,4',
  ground(ctx, W, H, x0) {
    ctx.fillStyle = '#6d2b1f';
    ctx.fillRect(0, 0, W, H);
    const R = 262;
    const rnd = rng(23);
    const dy = R * 1.5;
    const dx = R * Math.sqrt(3);
    const corner = (cx: number, cy: number, i: number, k = 1): [number, number] => [
      cx + Math.cos((i / 6) * TAU + Math.PI / 6) * R * k,
      cy + Math.sin((i / 6) * TAU + Math.PI / 6) * R * k,
    ];
    const centres: [number, number][] = [];
    for (let row = -1; row < 5; row++) for (let col = -1; col < 6; col++) centres.push([x0 + 60 + col * dx + (row % 2 ? dx / 2 : 0), 90 + row * dy]);
    for (const [cx, cy] of centres) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const [px, py] = corner(cx, cy, i, 0.965);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, R);
      g.addColorStop(0, '#c4694c');
      g.addColorStop(1, '#8c3c2a');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * TAU + (rnd() - 0.5) * 0.06;
        ctx.strokeStyle = i % 2 ? 'rgba(84,22,18,0.5)' : 'rgba(240,160,120,0.26)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
        const m = a + (rnd() - 0.5) * 0.16;
        ctx.quadraticCurveTo(cx + Math.cos(m) * R * 0.5, cy + Math.sin(m) * R * 0.5, cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#d58a68';
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#4a1216';
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, TAU);
      ctx.fill();
    }
    for (const [cx, cy] of centres)
      for (const i of [0, 1]) {
        const [px, py] = corner(cx, cy, i);
        ctx.fillStyle = '#e0a27e';
        ctx.beginPath();
        ctx.arc(px, py, 38, 0, TAU);
        ctx.fill();
        ball(ctx, px - 12, py - 9, 17, '#9cc4f2', '#4f7fc0', '#2c4f8a');
        ball(ctx, px + 14, py - 7, 11, '#ff9c96', '#d8434a', '#8c1c26');
        ball(ctx, px + 2, py + 16, 10, '#b8ec9a', '#5fae4c', '#2f6a28');
      }
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 83 + r * 199 + 3);
    const n = 5 + Math.floor(rnd() * 3);
    const turn = rnd() * TAU;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = turn + (i / n) * TAU + (rnd() - 0.5) * 0.22;
      return [x + Math.cos(a) * s * 0.44, y + Math.sin(a) * s * 0.44];
    });
    ctx.lineJoin = 'round';
    const poly = (dy: number): void => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py + dy);
        else ctx.lineTo(px, py + dy);
      });
      ctx.closePath();
    };
    poly(5);
    ctx.fillStyle = 'rgba(40,5,5,0.55)';
    ctx.strokeStyle = 'rgba(40,5,5,0.55)';
    ctx.lineWidth = 9;
    ctx.fill();
    ctx.stroke();
    poly(0);
    ctx.fillStyle = ramp(ctx, 0, y - s * 0.46, 0, y + s * 0.46, '#eeb48c', '#c57a58');
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,228,204,0.55)';
    ctx.lineWidth = 2.5;
    poly(0);
    ctx.stroke();
    const a = rnd() * Math.PI;
    for (const k of [-1, 1]) {
      const px = x + Math.cos(a) * k * s * 0.19;
      const py = y + Math.sin(a) * k * s * 0.19;
      ctx.fillStyle = 'rgba(112,44,60,0.6)';
      ctx.beginPath();
      ctx.arc(px, py, s * 0.105, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(70,20,40,0.65)';
      ctx.beginPath();
      ctx.arc(px, py, s * 0.035, 0, TAU);
      ctx.fill();
    }
    plus(ctx, x, y, 'rgba(110,40,26,0.5)');
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 40, '25,3,3', 0.85, 30, 8);
    strokeAll(ctx, pw + 40, '#1f4a2c');
    strokeAll(ctx, pw + 32, '#7ed08a');
    strokeAll(ctx, pw + 20, '#46a463');
    strokeAll(ctx, pw + 6, '#1f6a40');
    strokeAll(ctx, pw - 4, '#0c2f20');
    strokeAll(ctx, pw * 0.58, '#123f2a');
    const rnd = rng(7);
    along(52, 20, (x, y, a) => {
      const o = (rnd() - 0.5) * pw * 0.66;
      ctx.fillStyle = 'rgba(190,224,80,0.34)';
      ctx.beginPath();
      ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 4 + rnd() * 6, 0, TAU);
      ctx.fill();
    });
    ctx.strokeStyle = 'rgba(235,255,225,0.6)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    along(96, 40, (x, y, a, _s, e) => {
      if (!rimFree(x + Math.sin(a) * (pw / 2 + 10), y - Math.cos(a) * (pw / 2 + 10), e, pw / 2 + 14)) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-24, -pw / 2 - 10);
      ctx.lineTo(16, -pw / 2 - 10);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, 'rgba(214,255,210,0.55)');
  },
};
