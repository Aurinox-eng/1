import { along, arrows, ball, DARK, halo, ink, plus, ramp, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const umber = ink(66, 0.075);
const ray = ink(64, 0.12);
const bile = ink(152, 0.16);
const vein = ink(255, 0.14);
const artery = ink(22, 0.17);

/** ПЕЧЕНЬ: шестиугольные дольки с веной посередине и лучами балок; клетки — многоугольники с двумя ядрами, дорожка — желчный проток. */
export const liver: Organ = {
  wall: [umber(0.15), umber(0.23), ray(0.74, 0.13)],
  shade: DARK,
  ground(ctx, W, H, x0) {
    ctx.fillStyle = umber(0.14);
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
      g.addColorStop(0, umber(0.31));
      g.addColorStop(1, umber(0.22));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * TAU + (rnd() - 0.5) * 0.06;
        ctx.strokeStyle = i % 2 ? `rgba(${DARK},0.3)` : ray(0.65, 0.09);
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
        const m = a + (rnd() - 0.5) * 0.16;
        ctx.quadraticCurveTo(cx + Math.cos(m) * R * 0.5, cy + Math.sin(m) * R * 0.5, cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = umber(0.37);
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, TAU);
      ctx.fill();
      ctx.fillStyle = umber(0.1);
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, TAU);
      ctx.fill();
    }
    for (const [cx, cy] of centres)
      for (const i of [0, 1]) {
        const [px, py] = corner(cx, cy, i);
        ctx.fillStyle = umber(0.34);
        ctx.beginPath();
        ctx.arc(px, py, 38, 0, TAU);
        ctx.fill();
        ball(ctx, px - 12, py - 9, 17, vein(0.56), vein(0.4), vein(0.26));
        ball(ctx, px + 14, py - 7, 11, artery(0.52), artery(0.38), artery(0.24));
        ball(ctx, px + 2, py + 16, 10, bile(0.58), bile(0.43), bile(0.27));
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
    ctx.fillStyle = `rgba(${DARK},0.55)`;
    ctx.strokeStyle = `rgba(${DARK},0.55)`;
    ctx.lineWidth = 9;
    ctx.fill();
    ctx.stroke();
    poly(0);
    ctx.fillStyle = ramp(ctx, 0, y - s * 0.46, 0, y + s * 0.46, umber(0.4), umber(0.3));
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fill();
    ctx.strokeStyle = ray(0.76, 0.44);
    ctx.lineWidth = 2.5;
    poly(0);
    ctx.stroke();
    const a = rnd() * Math.PI;
    for (const k of [-1, 1]) {
      const px = x + Math.cos(a) * k * s * 0.19;
      const py = y + Math.sin(a) * k * s * 0.19;
      ctx.fillStyle = umber(0.2, 0.6);
      ctx.beginPath();
      ctx.arc(px, py, s * 0.105, 0, TAU);
      ctx.fill();
      ctx.fillStyle = ray(0.65, 0.4);
      ctx.beginPath();
      ctx.arc(px, py, s * 0.035, 0, TAU);
      ctx.fill();
    }
    plus(ctx, x, y, ray(0.92, 0.42));
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 34, halo(152), 0.3, 32);
    strokeAll(ctx, pw + 34, bile(0.16));
    strokeAll(ctx, pw + 28, bile(0.34));
    strokeAll(ctx, pw + 15, bile(0.23));
    strokeAll(ctx, pw + 4, bile(0.72));
    strokeAll(ctx, pw - 2, bile(0.12));
    strokeAll(ctx, pw * 0.58, bile(0.16));
    const rnd = rng(7);
    along(52, 20, (x, y, a) => {
      const o = (rnd() - 0.5) * pw * 0.66;
      ctx.fillStyle = bile(0.7, 0.16);
      ctx.beginPath();
      ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 4 + rnd() * 6, 0, TAU);
      ctx.fill();
    });
    ctx.strokeStyle = bile(0.92, 0.22);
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
    arrows(ctx, bile(0.92, 0.4));
  },
};
