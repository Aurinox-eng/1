import { blob, DARK, ink, ramp, rng, TAU, type Organ } from './kit';

const night = ink(250, 0.12);
const sky = ink(226, 0.13);

/** НОС: слизистая с завитками раковин; места под башни — округлые треугольники. */
export const nose: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    ctx.fillStyle = ramp(ctx, 0, 0, W, H, night(0.27), night(0.23), night(0.18));
    ctx.fillRect(0, 0, W, H);
    // раковины: три завёрнутых валика
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const shell = (y: number, k: number): void => {
      for (const [w, st] of [
        [182, `rgba(${DARK},0.5)`],
        [172, night(0.24)],
        [120, night(0.29)],
        [6, sky(0.7, 0.22)],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(W + 80, y);
        ctx.bezierCurveTo(W - 500, y - 150 * k, x0 + 760, y - 130 * k, x0 + 430, y - 10 * k);
        ctx.bezierCurveTo(x0 + 250, y + 80 * k, x0 + 330, y + 240 * k, x0 + 520, y + 205 * k);
        ctx.strokeStyle = st;
        ctx.lineWidth = w;
        ctx.stroke();
      }
    };
    shell(H * 0.17, 1);
    shell(H * 0.52, 0.9);
    shell(H * 0.86, 0.8);
    // волоски
    const rnd = rng(41);
    ctx.lineWidth = 4;
    for (let i = 0; i < 340; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H;
      const l = 34 + rnd() * 34;
      ctx.strokeStyle = rnd() < 0.5 ? night(0.1, 0.5) : sky(0.7, 0.13);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - l * 0.4, y - 22, x - l, y - 8 - rnd() * 18);
      ctx.stroke();
    }
  },
  shape(ctx, x, y, s, c, r) {
    blob(ctx, x, y + 2, s * 0.43, 3, 0.05, rng(c * 91 + r * 53 + 11)() * TAU);
  },
};
