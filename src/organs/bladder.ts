import { along, arrows, DARK, disc, halo, ink, inkRgb, labyrinth, ramp, rng, roadShadow, strokeAll, TAU, tissue, type Organ } from './kit';

const amber = ink(73, 0.1);
const sun = ink(82, 0.13);

/** МОЧЕВОЙ ПУЗЫРЬ: тёмная янтарная вода с бликами; клетки — пузыри, дорожка — глубокое течение с пеной по краям. */
export const bladder: Organ = {
  wall: [amber(0.14), amber(0.22), sun(0.78, 0.13)],
  shade: DARK,
  ground(ctx, W, H) {
    ctx.fillStyle = ramp(ctx, 0, 0, W * 0.4, H, amber(0.3), amber(0.25), amber(0.19));
    ctx.fillRect(0, 0, W, H);
    // сетка бликов на воде
    const cv = ripples();
    ctx.globalAlpha = 0.75;
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
  shape(ctx, x, y, s) {
    disc(ctx, x, y, s * 0.45);
  },
  road(ctx, pw) {
    const rnd = rng(61);
    roadShadow(ctx, pw + 22, halo(84), 0.28, 30);
    strokeAll(ctx, pw + 22, amber(0.2));
    along(23, 6, (x, y, a) => {
      for (const side of [-1, 1]) {
        const o = side * (pw / 2 + 2 + rnd() * 16);
        ctx.fillStyle = rnd() < 0.7 ? amber(0.38) : amber(0.5);
        ctx.beginPath();
        ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 5 + rnd() * 9, 0, TAU);
        ctx.fill();
      }
    });
    strokeAll(ctx, pw + 4, sun(0.76));
    strokeAll(ctx, pw - 2, amber(0.12));
    strokeAll(ctx, pw * 0.6, amber(0.16));
    ctx.lineCap = 'round';
    along(37, 12, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = sun(0.7, 0.16);
      ctx.lineWidth = 4;
      const o = (rnd() - 0.5) * pw * 0.7;
      ctx.beginPath();
      ctx.moveTo(-20, o);
      ctx.quadraticCurveTo(0, o + 5, 20, o);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, sun(0.93, 0.42));
  },
};
/** Блики на воде: золотистые линии там, где сглаженный шум меняет знак. */
function ripples(): HTMLCanvasElement {
  const f = labyrinth(15, 2, 6);
  const [r, g, b] = inkRgb(94, 0.13, 0.72);
  let top = 0;
  for (const v of f) top = Math.max(top, Math.abs(v));
  return tissue((i, data, at) => {
    const k = Math.max(0, 1 - Math.abs(f[i] / top) * 5.5);
    data[at] = r;
    data[at + 1] = g;
    data[at + 2] = b;
    data[at + 3] = k * k * 88;
  });
}
