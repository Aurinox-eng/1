import { blob, DARK, inkRgb, labyrinth, relief, rng, TAU, type Organ } from './kit';


/** КОСТИ: губчатая кость с порами; места под башни — костные кольца. */
export const bones: Organ = {
  shade: DARK,
  ground(ctx, W, H) {
    const cv = relief(labyrinth(8, 8, 27, 0.2), inkRgb(264, 0.09, 0.14), inkRgb(252, 0.06, 0.23), inkRgb(245, 0.05, 0.31), 18);
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.fillStyle = `rgba(${DARK},0.1)`;
    ctx.fillRect(0, 0, W, H);
  },
  shape(ctx, x, y, s, c, r) {
    blob(ctx, x, y, s * 0.455, 5, 0.022, rng(c * 61 + r * 173 + 13)() * TAU);
  },
};
