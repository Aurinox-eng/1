import { DARK, disc, ink, inkRgb, labyrinth, ramp, tissue, type Organ } from './kit';

const amber = ink(73, 0.1);

/** МОЧЕВОЙ ПУЗЫРЬ: янтарная вода с бликами; места под башни — пузыри. */
export const bladder: Organ = {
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
