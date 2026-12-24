import { DARK, disc, ink, TAU, type Organ } from './kit';

const navy = ink(264, 0.16);
const wave = ink(245, 0.13);
const bronze = ink(78, 0.13);

/** УХО: золотая улитка и полукружные каналы, звуковые волны от входа; места под башни круглые. */
export const ear: Organ = {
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
  shape(ctx, x, y, s) {
    disc(ctx, x, y, s * 0.445);
  },
};
