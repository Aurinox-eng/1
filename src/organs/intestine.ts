import { along, arrows, blob, DARK, halo, ink, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const forest = ink(172, 0.1);
const moss = ink(156, 0.13);
const mint = ink(150, 0.15);

/** КИШЕЧНИК: тёмная полость с петлями вдали; дорожка — сама кишка с перетяжками; клетки — ворсинки. */
export const intestine: Organ = {
  wall: [forest(0.14), forest(0.21), mint(0.74, 0.13)],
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
  cell(ctx, x, y, s, c, r) {
    const ph = (c * 7 + r * 13) % 6;
    pad(ctx, () => blob(ctx, x, y, s * 0.435, 8, 0.085, ph), y, s, moss(0.41), moss(0.31), mint(0.76, 0.42), `rgba(${DARK},0.55)`);
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - ph / 8 + (Math.PI * 1.5) / 8;
      ctx.strokeStyle = mint(0.7, 0.15);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.24, y + Math.sin(a) * s * 0.24);
      ctx.lineTo(x + Math.cos(a) * s * 0.38, y + Math.sin(a) * s * 0.38);
      ctx.stroke();
    }
    blob(ctx, x, y, s * 0.2, 8, 0.05, ph);
    ctx.fillStyle = mint(0.7, 0.1);
    ctx.fill();
    plus(ctx, x, y, mint(0.92, 0.42));
  },
  road(ctx, pw) {
    const step = 74;
    const half = pw / 2; // перетяжки: бугры стенки через равные промежутки
    const lobes = (k: number, st: (x: number, y: number) => string | CanvasGradient): void =>
      along(step, step / 2, (x, y, a) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = st(x, y);
        ctx.beginPath();
        ctx.ellipse(0, 0, step * 0.68 + k, half + 36 + k, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
    roadShadow(ctx, pw + 30, halo(150), 0.28, 34);
    strokeAll(ctx, pw + 30, moss(0.16));
    lobes(5, () => moss(0.16));
    strokeAll(ctx, pw + 26, moss(0.28));
    lobes(0, () => moss(0.31));
    along(step, step / 2, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      for (const k of [-1, 1]) {
        ctx.fillStyle = k < 0 ? mint(0.74, 0.24) : mint(0.74, 0.12);
        ctx.beginPath();
        ctx.ellipse(-4, k * (half + 20), step * 0.36, 8, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    });
    strokeAll(ctx, pw + 4, mint(0.7));
    strokeAll(ctx, pw - 2, forest(0.12));
    strokeAll(ctx, pw * 0.55, forest(0.165));
    along(step, 0, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = mint(0.6, 0.2);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-3, k * (half - 5));
        ctx.quadraticCurveTo(9, k * half * 0.6, 3, k * half * 0.32);
        ctx.stroke();
      }
      ctx.restore();
    });
    arrows(ctx, mint(0.92, 0.4));
  },
};
