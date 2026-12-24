import { along, arrows, blob, DARK, halo, ink, inkRgb, labyrinth, pad, plus, relief, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const slate = ink(250, 0.05);
const ice = ink(225, 0.06);

/** КОСТИ: холодная серая губчатая кость с порами; клетки — костные кольца вокруг канала, дорожка — трещина с рваными краями. */
export const bones: Organ = {
  wall: [slate(0.16), slate(0.24), ice(0.78, 0.13)],
  shade: DARK,
  ground(ctx, W, H) {
    const cv = relief(labyrinth(8, 8, 27, 0.2), inkRgb(264, 0.09, 0.14), inkRgb(252, 0.06, 0.23), inkRgb(245, 0.05, 0.31), 18);
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.fillStyle = `rgba(${DARK},0.1)`;
    ctx.fillRect(0, 0, W, H);
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 61 + r * 173 + 13);
    pad(ctx, () => blob(ctx, x, y, s * 0.455, 5, 0.022, rnd() * TAU), y, s, slate(0.46), slate(0.36), ice(0.8, 0.46), `rgba(${DARK},0.55)`);
    for (const k of [0.36, 0.27, 0.18]) {
      ctx.strokeStyle = ice(0.78, 0.2);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, s * k, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = `rgba(${DARK},0.42)`;
      const n = Math.round(k * 26);
      const ph = rnd() * TAU;
      for (let i = 0; i < n; i++) {
        const a = ph + (i / n) * TAU;
        ctx.save();
        ctx.translate(x + Math.cos(a) * s * (k + 0.045), y + Math.sin(a) * s * (k + 0.045));
        ctx.rotate(a + Math.PI / 2);
        ctx.fillRect(-3.4, -1.2, 6.8, 2.4);
        ctx.restore();
      }
    }
    ctx.fillStyle = `rgba(${DARK},0.5)`;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.11, 0, TAU);
    ctx.fill();
    plus(ctx, x, y, ice(0.93, 0.5));
  },
  road(ctx, pw) {
    const rnd = rng(43);
    const teeth = (half: number, lo: number, hi: number, st: string, seed: number): void => {
      const q = rng(seed);
      ctx.fillStyle = st;
      along(25, 5, (x, y, a) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        for (const k of [-1, 1]) {
          const h = lo + q() * (hi - lo);
          const sh = (q() - 0.5) * 20;
          ctx.beginPath();
          ctx.moveTo(-17, k * (half - 4));
          ctx.lineTo(sh, k * (half + h));
          ctx.lineTo(17, k * (half - 4));
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });
    };
    // мелкие трещины в стороны
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    along(150, 70, (x, y, a) => {
      const side = rnd() < 0.5 ? -1 : 1;
      let b = a + side * (Math.PI / 2 + (rnd() - 0.5) * 0.9);
      let px = x + Math.cos(b) * pw * 0.5;
      let py = y + Math.sin(b) * pw * 0.5;
      ctx.strokeStyle = `rgba(${DARK},0.7)`;
      for (let i = 0; i < 4; i++) {
        ctx.lineWidth = 9 - i * 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        b += (rnd() - 0.5) * 1.5;
        px += Math.cos(b) * 26;
        py += Math.sin(b) * 26;
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    });
    roadShadow(ctx, pw + 18, halo(225), 0.26, 28);
    strokeAll(ctx, pw + 18, slate(0.37));
    teeth(pw / 2 + 9, 2, 17, slate(0.37), 5);
    strokeAll(ctx, pw + 2, ice(0.76));
    teeth(pw / 2 + 1, 1, 13, ice(0.76), 6);
    strokeAll(ctx, pw - 4, slate(0.12));
    teeth(pw / 2 - 2, 1, 13, slate(0.12), 6);
    strokeAll(ctx, pw * 0.5, slate(0.17));
    arrows(ctx, ice(0.93, 0.42));
  },
};
