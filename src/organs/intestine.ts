import { blob, DARK, ink, rng, type Organ } from './kit';

const forest = ink(172, 0.1);
const mint = ink(150, 0.15);

/** КИШЕЧНИК: полость с петлями вдали; места под башни — ворсинки сверху. */
export const intestine: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 100, W * 0.5, H * 0.5, W * 0.65);
    g.addColorStop(0, forest(0.24));
    g.addColorStop(1, forest(0.15));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // дальние петли
    const rnd = rng(21);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < 9; k++) {
      const y0 = -40 + k * 190;
      const wave = (w: number, st: string): void => {
        ctx.beginPath();
        for (let i = 0; i <= 70; i++) {
          const x = x0 - 60 + (i / 70) * (W - x0 + 120);
          const y = y0 + Math.sin(x / 118 + k * 1.9) * 78 + Math.sin(x / 47 + k) * 12;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineWidth = w;
        ctx.strokeStyle = st;
        ctx.stroke();
      };
      wave(132, `rgba(${DARK},0.6)`);
      wave(112, forest(0.24));
      wave(80, forest(0.29));
      wave(6, mint(0.72, 0.14));
      void rnd;
    }
    ctx.fillStyle = `rgba(${DARK},0.2)`;
    ctx.fillRect(0, 0, W, H);
  },
  shape(ctx, x, y, s, c, r) {
    blob(ctx, x, y, s * 0.435, 8, 0.085, (c * 7 + r * 13) % 6);
  },
};
