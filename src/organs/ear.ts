import { along, arrows, ball, DARK, halo, ink, pad, plus, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const navy = ink(264, 0.16);
const wave = ink(245, 0.13);
const bronze = ink(78, 0.13);

/** УХО: тёмно-синяя глубина, золотая улитка и полукружные каналы, звуковые волны от входа; клетки — волосковые с пучком буквой V, дорожка — ход в ушной сере. */
export const ear: Organ = {
  wall: [navy(0.14), navy(0.21), bronze(0.7, 0.14)],
  shade: DARK,
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.55, H * 0.5, 100, W * 0.55, H * 0.5, W * 0.65);
    g.addColorStop(0, navy(0.31));
    g.addColorStop(1, navy(0.19));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // звук: дуги от входа
    for (let k = 0; k < 17; k++) {
      ctx.strokeStyle = wave(0.75, 0.13 - k * 0.005);
      ctx.lineWidth = 9 - k * 0.3;
      ctx.beginPath();
      ctx.arc(W + 60, H * 0.53, 150 + k * 112, Math.PI * 0.6, Math.PI * 1.4);
      ctx.stroke();
    }
    const tube = (pts: [number, number, number][]): void => {
      ctx.lineCap = 'round';
      for (const [extra, st] of [
        [14, bronze(0.13)],
        [0, bronze(0.33)],
        [-0.45, bronze(0.4)],
        [-0.86, bronze(0.52)],
      ] as const)
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay, w] = pts[i - 1];
          const [bx, by] = pts[i];
          ctx.strokeStyle = st;
          ctx.lineWidth = Math.max(4, extra >= 0 ? w + extra : w * (1 + extra));
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
    };
    const snail = (cx: number, cy: number, R: number, turn: number): void => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 130; i++) {
        const u = i / 130;
        const a = turn + u * TAU * 2.7;
        const rr = R * (1 - u * 0.86);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R * 0.27 * (1 - u * 0.62)]);
      }
      tube(pts);
    };
    snail(x0 + (W - x0) * 0.86, H * 0.86, 250, -2.2);
    snail(x0 + (W - x0) * 0.1, H * 0.93, 130, 0.4);
    const loop = (cx: number, cy: number, rx: number, ry: number, rot: number): void => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * TAU;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        pts.push([cx + px * Math.cos(rot) - py * Math.sin(rot), cy + px * Math.sin(rot) + py * Math.cos(rot), 34]);
      }
      tube(pts);
    };
    loop(x0 + 170, 150, 130, 86, 0.5);
    loop(x0 + 310, 130, 120, 84, -0.6);
    loop(x0 + 230, 240, 140, 66, 0.05);
    loop(W - 130, 170, 120, 100, 0.3);
  },
  cell(ctx, x, y, s) {
    pad(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.445, 0, TAU);
      },
      y,
      s,
      navy(0.42, 0.94),
      navy(0.31, 0.94),
      bronze(0.72, 0.6),
      `rgba(${DARK},0.6)`,
    );
    ctx.strokeStyle = bronze(0.7, 0.16);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.36, 0, TAU);
    ctx.stroke();
    for (const row of [0, 1])
      for (let i = -4; i <= 4; i++) {
        const px = x + i * s * 0.066;
        const py = y + s * (0.27 - row * 0.085) - Math.abs(i) * s * 0.068;
        ctx.fillStyle = `rgba(${DARK},0.5)`;
        ctx.beginPath();
        ctx.arc(px, py + 1.5, 4.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = row === 0 ? bronze(0.74, 0.8) : bronze(0.62, 0.7);
        ctx.beginPath();
        ctx.arc(px, py - 0.5, 2.9, 0, TAU);
        ctx.fill();
      }
    plus(ctx, x, y - s * 0.09, bronze(0.88, 0.42));
  },
  road(ctx, pw) {
    const rnd = rng(29);
    roadShadow(ctx, pw + 30, halo(78), 0.3, 32);
    strokeAll(ctx, pw + 30, bronze(0.15));
    strokeAll(ctx, pw + 24, bronze(0.36));
    strokeAll(ctx, pw + 12, bronze(0.27));
    strokeAll(ctx, pw + 4, bronze(0.76));
    strokeAll(ctx, pw - 2, navy(0.12));
    strokeAll(ctx, pw * 0.56, navy(0.16));
    // капли серы по краям
    along(66, 25, (x, y, a, _s, e) => {
      const side = rnd() < 0.5 ? -1 : 1;
      const R = 6 + rnd() * 7;
      const o = side * (pw / 2 + 9);
      if (!rimFree(x - Math.sin(a) * o, y + Math.cos(a) * o, e, pw / 2 + 16)) return;
      ball(ctx, x - Math.sin(a) * o, y + Math.cos(a) * o, R, bronze(0.78), bronze(0.5), bronze(0.28));
    });
    arrows(ctx, bronze(0.88, 0.42));
  },
};
