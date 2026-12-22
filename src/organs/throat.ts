import { along, arrows, blob, castShadow, pad, plus, ramp, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** ГОРЛО: вид при осмотре — дужки одна в другой, язычок, миндалины. Клетки — бугорки задней стенки, дорожка — влажная борозда в мятной слизи. */
export const throat: Organ = {
  wall: ['#8a2f1f', '#c4553a', 'rgba(255,225,205,0.18)'],
  shade: '104,18,14',
  ground(ctx, W, H, x0) {
    ctx.fillStyle = ramp(ctx, 0, 0, 0, H, '#f3a17c', '#d9694a');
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
    const tone = ['#e98a68', '#d86f52', '#bd5140', '#983431', '#6c1d25', '#43101a'];
    tone.forEach((c, i) => {
      castShadow(ctx, () => arch(i / 5), '80,10,5', 0.55, 34);
      arch(i / 5);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,205,180,0.28)';
      ctx.lineWidth = 9;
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
      castShadow(ctx, tonsil, '70,5,5', 0.6, 30);
      tonsil();
      ctx.fillStyle = '#d2604f';
      ctx.fill();
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU;
        const q = Math.sqrt(rnd()) * 0.82;
        ctx.fillStyle = rnd() < 0.4 ? 'rgba(255,238,205,0.6)' : 'rgba(120,20,25,0.4)';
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
    castShadow(ctx, uvula, '50,0,5', 0.7, 30, 12);
    uvula();
    ctx.fillStyle = ramp(ctx, 0, 0, 0, 330, '#f0957a', '#d25c4c');
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,225,210,0.5)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 34, 150);
    ctx.quadraticCurveTo(cx - 40, 220, cx - 30, 268);
    ctx.stroke();
    // сеть покрасневших сосудов
    ctx.lineWidth = 5;
    for (let i = 0; i < 60; i++) {
      let x = x0 + rnd() * (W - x0);
      let y = rnd() * H;
      let a = rnd() * TAU;
      ctx.strokeStyle = 'rgba(165,20,25,0.3)';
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
      'rgba(255,205,172,0.86)',
      'rgba(232,128,94,0.86)',
      'rgba(255,240,226,0.6)',
      'rgba(90,12,8,0.5)',
    );
    ctx.strokeStyle = 'rgba(196,48,42,0.28)';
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
    plus(ctx, x, y, 'rgba(150,40,28,0.5)');
  },
  road(ctx, pw) {
    const rnd = rng(3);
    const slime = '#c9ece0';
    roadShadow(ctx, pw + 26, '70,8,5', 0.75, 26, 6);
    strokeAll(ctx, pw + 26, '#7fb9ab');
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
    strokeAll(ctx, pw + 4, '#4f968c');
    strokeAll(ctx, pw - 5, '#123c43');
    strokeAll(ctx, pw * 0.56, '#1a4d55');
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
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
    arrows(ctx, 'rgba(214,255,243,0.5)');
  },
};
