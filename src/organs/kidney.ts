import { along, arrows, blob, castShadow, DARK, halo, ink, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const graphite = ink(312, 0.08);
const sand = ink(66, 0.09);
const copper = ink(64, 0.16);

/** ПОЧКИ: разрез — тёмная кора, полосатые пирамиды сходятся к лоханке; клетки — клубочки сосудов, дорожка — медный каналец. */
export const kidney: Organ = {
  wall: [graphite(0.15), graphite(0.23), copper(0.74, 0.13)],
  shade: DARK,
  ground(ctx, W, H, x0) {
    const cx = x0 + 150;
    const cy = H * 0.5;
    ctx.fillStyle = graphite(0.19);
    ctx.fillRect(0, 0, W, H);
    const rnd = rng(19);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rnd() < 0.5 ? graphite(0.5, 0.14) : `rgba(${DARK},0.3)`;
      ctx.beginPath();
      ctx.arc(x0 + rnd() * (W - x0), rnd() * H, 5 + rnd() * 10, 0, TAU);
      ctx.fill();
    }
    // пирамиды: полосы веером
    for (let n = -3; n <= 3; n++) {
      const mid = n * 0.275;
      const half = 0.115;
      const near = 420;
      const far = 1560 - Math.abs(n) * 60;
      const P = (a: number, d: number): [number, number] => [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      const pyramid = (): void => {
        ctx.beginPath();
        ctx.moveTo(...P(mid, near));
        ctx.lineTo(...P(mid - half, far));
        ctx.quadraticCurveTo(...P(mid, far + 110), ...P(mid + half, far));
        ctx.closePath();
      };
      castShadow(ctx, pyramid, DARK, 0.7, 30);
      pyramid();
      ctx.fillStyle = graphite(0.28);
      ctx.fill();
      for (let k = 0; k < 13; k++) {
        const a = mid - half + ((k + 0.5) / 13) * half * 2;
        ctx.strokeStyle = k % 2 ? copper(0.6, 0.14) : `rgba(${DARK},0.32)`;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(...P(mid + (a - mid) * 0.12, near + 20));
        ctx.lineTo(...P(a, far + 10));
        ctx.stroke();
      }
    }
    // лоханка
    const pelvis = (): void => blob(ctx, cx, cy, 1, 7, 0.09, 0.4, 400, 470);
    castShadow(ctx, pelvis, DARK, 0.6, 30);
    pelvis();
    ctx.fillStyle = sand(0.25);
    ctx.fill();
    blob(ctx, cx, cy, 1, 7, 0.09, 0.4, 340, 405);
    ctx.fillStyle = sand(0.3);
    ctx.fill();
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 37 + r * 149 + 9);
    const ph = rnd() * TAU;
    pad(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.45, 0, TAU);
      },
      y,
      s,
      graphite(0.42, 0.94),
      graphite(0.32, 0.94),
      copper(0.76, 0.44),
      `rgba(${DARK},0.6)`,
    );
    ctx.fillStyle = graphite(0.2, 0.8);
    blob(ctx, x, y, s * 0.33, 7, 0.07, ph);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, st] of [
      [8, `rgba(${DARK},0.5)`],
      [3, copper(0.56, 0.6)],
    ] as const) {
      ctx.strokeStyle = st;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i <= 84; i++) {
        const a = (i / 84) * TAU * 2 + ph;
        const rr = s * (0.19 + 0.085 * Math.sin(a * 3.5));
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    plus(ctx, x, y, copper(0.94, 0.5));
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 42, halo(64), 0.3, 32);
    strokeAll(ctx, pw + 42, copper(0.16));
    strokeAll(ctx, pw + 36, copper(0.35)); // стенка канальца сложена из клеток с ядрами
    along(33, 10, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = copper(0.2);
      ctx.lineWidth = 3.5;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, k * (pw / 2 + 1));
        ctx.lineTo(0, k * (pw / 2 + 18));
        ctx.stroke();
        ctx.fillStyle = copper(0.58);
        ctx.beginPath();
        ctx.arc(16, k * (pw / 2 + 10), 4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    });
    strokeAll(ctx, pw + 4, copper(0.75));
    strokeAll(ctx, pw - 2, graphite(0.12));
    strokeAll(ctx, pw * 0.56, graphite(0.165));
    arrows(ctx, copper(0.92, 0.42));
  },
};
