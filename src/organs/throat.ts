import { along, arrows, blob, castShadow, DARK, halo, ink, pad, plus, ramp, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const sea = ink(236, 0.13);
const glass = ink(222, 0.13);
const wine = ink(292, 0.12);
const mint = ink(180, 0.14);

/** ГОРЛО: вид при осмотре — дужки одна в другой, язычок, миндалины. Клетки — бугорки задней стенки, дорожка — влажная борозда в мятной слизи. */
export const throat: Organ = {
  wall: [sea(0.14), sea(0.22), mint(0.7, 0.1)],
  shade: DARK,
  ground(ctx, W, H, x0) {
    ctx.fillStyle = ramp(ctx, 0, 0, 0, H, sea(0.3), sea(0.25));
    ctx.fillRect(0, 0, W, H);
    const cx = x0 + (W - x0) * 0.63;
    const arch = (k: number): void => {
      const hw = 1240 - k * 900;
      const top = -170 + k * 330;
      ctx.beginPath();
      ctx.moveTo(cx - hw, H + 90);
      ctx.bezierCurveTo(cx - hw * 1.08, top + 330, cx - hw * 0.72, top, cx - 40, top + 120);
      ctx.lineTo(cx + 40, top + 120);
      ctx.bezierCurveTo(cx + hw * 0.72, top, cx + hw * 1.08, top + 330, cx + hw, H + 90);
      ctx.closePath();
    };
    const tone = [0.285, 0.265, 0.24, 0.215, 0.185, 0.155];
    tone.forEach((c, i) => {
      castShadow(ctx, () => arch(i / 5), DARK, 0.5, 34);
      arch(i / 5);
      ctx.fillStyle = sea(c);
      ctx.fill();
      ctx.strokeStyle = mint(0.7, 0.2);
      ctx.lineWidth = 5;
      ctx.stroke();
    });
    // миндалины с белёсыми пробками
    const rnd = rng(17);
    for (const [u, v, rx, ry] of [
      [0.26, 0.77, 190, 250],
      [0.95, 0.5, 170, 260],
    ] as const) {
      const x = x0 + (W - x0) * u;
      const y = H * v;
      const tonsil = (): void => blob(ctx, x, y, 1, 9, 0.05, u * 9, rx, ry);
      castShadow(ctx, tonsil, DARK, 0.6, 30);
      tonsil();
      ctx.fillStyle = wine(0.31);
      ctx.fill();
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU;
        const q = Math.sqrt(rnd()) * 0.82;
        ctx.fillStyle = rnd() < 0.4 ? wine(0.6, 0.2) : wine(0.12, 0.45);
        blob(ctx, x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, 11 + rnd() * 13, 3, 0.16, a);
        ctx.fill();
      }
    }
    // язычок
    const uvula = (): void => {
      ctx.beginPath();
      ctx.moveTo(cx - 120, -20);
      ctx.bezierCurveTo(cx - 60, 110, cx - 74, 200, cx - 66, 268);
      ctx.bezierCurveTo(cx - 58, 350, cx + 58, 350, cx + 66, 268);
      ctx.bezierCurveTo(cx + 74, 200, cx + 60, 110, cx + 120, -20);
      ctx.closePath();
    };
    castShadow(ctx, uvula, DARK, 0.7, 30, 12);
    uvula();
    ctx.fillStyle = ramp(ctx, 0, 0, 0, 330, sea(0.35), sea(0.28));
    ctx.fill();
    ctx.strokeStyle = mint(0.75, 0.2);
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 34, 150);
    ctx.quadraticCurveTo(cx - 40, 220, cx - 30, 268);
    ctx.stroke();
    // сеть сосудов
    ctx.lineWidth = 5;
    for (let i = 0; i < 60; i++) {
      let x = x0 + rnd() * (W - x0);
      let y = rnd() * H;
      let a = rnd() * TAU;
      ctx.strokeStyle = wine(0.5, 0.14);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        a += (rnd() - 0.5) * 1.3;
        x += Math.cos(a) * 30;
        y += Math.sin(a) * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 57 + r * 211 + 5);
    const ph = rnd() * TAU;
    pad(
      ctx,
      () => blob(ctx, x, y, s * 0.45, 4, 0.05, ph, 1 + rnd() * 0.02, 0.9),
      y,
      s,
      glass(0.4, 0.94),
      glass(0.3, 0.94),
      mint(0.7, 0.5),
      `rgba(${DARK},0.55)`,
    );
    ctx.strokeStyle = mint(0.6, 0.2);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = ph + (i / 3) * TAU;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.38, y + Math.sin(a) * s * 0.34);
      ctx.quadraticCurveTo(
        x + Math.cos(a + 0.6) * s * 0.3,
        y + Math.sin(a + 0.6) * s * 0.27,
        x + Math.cos(a + 0.3) * s * 0.2,
        y + Math.sin(a + 0.3) * s * 0.18,
      );
      ctx.stroke();
    }
    plus(ctx, x, y, mint(0.86, 0.36));
  },
  road(ctx, pw) {
    const rnd = rng(3);
    const slime = mint(0.33);
    roadShadow(ctx, pw + 26, halo(176), 0.32, 30);
    strokeAll(ctx, pw + 26, mint(0.2));
    strokeAll(ctx, pw + 20, slime);
    along(31, 9, (x, y, a) => {
      for (const side of [-1, 1]) {
        const o = side * (pw / 2 + 5 + rnd() * 4);
        ctx.fillStyle = slime;
        ctx.beginPath();
        ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 8 + rnd() * 9, 0, TAU);
        ctx.fill();
      }
    });
    strokeAll(ctx, pw + 4, mint(0.74));
    strokeAll(ctx, pw - 2, sea(0.13));
    strokeAll(ctx, pw * 0.56, sea(0.17));
    ctx.strokeStyle = mint(0.9, 0.3);
    ctx.lineWidth = 5;
    along(118, 52, (x, y, a, _s, e) => {
      if (!rimFree(x + Math.sin(a) * (pw / 2 + 5), y - Math.cos(a) * (pw / 2 + 5), e, pw / 2 + 12)) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-20, -pw / 2 - 5);
      ctx.lineTo(16, -pw / 2 - 5);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, mint(0.88, 0.38));
  },
};
