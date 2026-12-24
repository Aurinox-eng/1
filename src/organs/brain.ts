import { along, arrows, DARK, halo, ink, inkRgb, labyrinth, pad, plus, relief, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const purple = ink(306, 0.13);
const lilac = ink(302, 0.14);
const spark = ink(212, 0.12);

/** МОЗГ: кора с извилинами во всю карту; клетки — бугорки коры, дорожка — борозда, по которой бежит импульс. */
export const brain: Organ = {
  wall: [purple(0.15), purple(0.23), lilac(0.77, 0.13)],
  shade: DARK,
  ground(ctx, W, H) {
    const cv = relief(labyrinth(9, 9, 4), inkRgb(298, 0.16, 0.14), inkRgb(305, 0.14, 0.23), inkRgb(312, 0.12, 0.31), 15);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.fillStyle = `rgba(${DARK},0.08)`;
    ctx.fillRect(0, 0, W, H);
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 71 + r * 337 + 3);
    const a = Math.floor(rnd() * 4) * (Math.PI / 4);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bean = (): void => {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const q = (i / 40) * TAU;
        const rr = s * 0.455 * (1 - 0.13 * Math.pow(Math.abs(Math.sin(q)), 6));
        const px = Math.cos(q) * rr;
        const py = Math.sin(q) * rr * 0.94;
        const X = x + px * ca - py * sa;
        const Y = y + px * sa + py * ca;
        if (i === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.closePath();
    };
    pad(ctx, bean, y, s, purple(0.44), purple(0.34), lilac(0.78, 0.42), `rgba(${DARK},0.6)`);
    ctx.strokeStyle = `rgba(${DARK},0.32)`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    for (const k of [-1, 1]) {
      ctx.moveTo(0, k * s * 0.33);
      ctx.quadraticCurveTo(k * s * 0.08, k * s * 0.24, k * s * 0.01, k * s * 0.15);
    }
    ctx.stroke();
    ctx.restore();
    plus(ctx, x, y, lilac(0.93, 0.44));
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 26, halo(302), 0.28, 34);
    strokeAll(ctx, pw + 26, purple(0.17));
    strokeAll(ctx, pw + 18, purple(0.33));
    strokeAll(ctx, pw + 4, lilac(0.7));
    strokeAll(ctx, pw - 2, purple(0.12));
    strokeAll(ctx, pw * 0.55, purple(0.165));
    // нервный импульс: светлая нить с узелками
    roadShadow(ctx, 4, halo(212), 0.3, 12);
    strokeAll(ctx, 4, spark(0.8, 0.32));
    along(110, 45, (x, y) => {
      for (const [r, alpha] of [
        [17, 0.1],
        [12, 0.18],
        [6, 0.85],
      ] as const) {
        ctx.fillStyle = spark(0.9, alpha * 0.75);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    });
    arrows(ctx, lilac(0.93, 0.42));
  },
};
