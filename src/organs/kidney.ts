import { blob, castShadow, DARK, disc, ink, rng, TAU, type Organ } from './kit';

const graphite = ink(312, 0.08);
const sand = ink(66, 0.09);
const copper = ink(64, 0.16);

/** ПОЧКИ: разрез — полосатые пирамиды сходятся к лоханке; места под башни — клубочки сосудов. */
export const kidney: Organ = {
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
  shape(ctx, x, y, s) {
    disc(ctx, x, y, s * 0.45);
  },
};
