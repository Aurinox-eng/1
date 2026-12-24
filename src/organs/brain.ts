import { DARK, inkRgb, labyrinth, relief, rng, TAU, type Organ } from './kit';


/** МОЗГ: кора с извилинами во всю карту; места под башни — бугорки коры. */
export const brain: Organ = {
  shade: DARK,
  ground(ctx, W, H) {
    const cv = relief(labyrinth(9, 9, 4), inkRgb(298, 0.16, 0.14), inkRgb(305, 0.14, 0.23), inkRgb(312, 0.12, 0.31), 15);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.fillStyle = `rgba(${DARK},0.08)`;
    ctx.fillRect(0, 0, W, H);
  },
  shape(ctx, x, y, s, c, r) {
    const a = Math.floor(rng(c * 71 + r * 337 + 3)() * 4) * (Math.PI / 4);
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const q = (i / 40) * TAU;
      const rr = s * 0.455 * (1 - 0.13 * Math.pow(Math.abs(Math.sin(q)), 6));
      const px = Math.cos(q) * rr;
      const py = Math.sin(q) * rr * 0.94;
      ctx.lineTo(x + px * ca - py * sa, y + px * sa + py * ca);
    }
    ctx.closePath();
  },
};
