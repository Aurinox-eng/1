import { along, arrows, blob, castShadow, DARK, halo, ink, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const night = ink(286, 0.1);
const plum = ink(312, 0.13);
const steel = ink(268, 0.1);
const ivory = ink(82, 0.05);

/** РОТ: тёмная полость, две дуги дёсен, язык посередине. Клетки — сосочки, дорожка — влажная борозда. */
export const mouth: Organ = {
  wall: [night(0.14), night(0.22), steel(0.72, 0.12)],
  shade: DARK,
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 120, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, night(0.24));
    g.addColorStop(1, night(0.15));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // глотка: складки нёбных дужек сужаются к организму
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.ellipse(x0 - 60, H * 0.5, 820 - k * 125, 860 - k * 118, 0, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x0 - 60, H * 0.5);
      ctx.closePath();
      ctx.fillStyle = night(0.27 - k * 0.034);
      ctx.fill();
      ctx.strokeStyle = steel(0.7, 0.16);
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    // дёсны: две широкие дуги по верхней и нижней челюсти
    for (const top of [true, false]) {
      const arc = (k: number, style: string): void => {
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          const x = x0 + 380 + u * (W - x0 - 330);
          const bend = Math.sin(u * Math.PI);
          const y = top ? 560 - bend * 230 : H - 560 + bend * 230;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = k;
        ctx.strokeStyle = style;
        ctx.stroke();
      };
      for (let k = 540; k > 470; k -= 14) arc(k, `rgba(${DARK},0.09)`);
      arc(470, steel(0.22));
      arc(430, steel(0.27));
      arc(330, steel(0.3));
      arc(120, steel(0.7, 0.07));
    }
    // язык
    const tongue = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(x0 + 520, H * 0.5);
      ctx.bezierCurveTo(x0 + 520, H * 0.5 - 250 * k, x0 + 900, H * 0.5 - 255 * k, x0 + 1150, H * 0.5 - 235 * k);
      ctx.bezierCurveTo(x0 + 1640, H * 0.5 - 215 * k, x0 + 1700, H * 0.5 - 90 * k, x0 + 1700, H * 0.5);
      ctx.bezierCurveTo(x0 + 1700, H * 0.5 + 90 * k, x0 + 1640, H * 0.5 + 215 * k, x0 + 1150, H * 0.5 + 235 * k);
      ctx.bezierCurveTo(x0 + 900, H * 0.5 + 255 * k, x0 + 520, H * 0.5 + 250 * k, x0 + 520, H * 0.5);
      ctx.closePath();
    };
    castShadow(ctx, () => tongue(1), DARK, 0.6, 46, 14);
    tongue(1);
    ctx.fillStyle = plum(0.24);
    ctx.fill();
    const tg = ctx.createLinearGradient(0, H * 0.5 - 250, 0, H * 0.5 + 250);
    tg.addColorStop(0, plum(0.36));
    tg.addColorStop(0.5, plum(0.31));
    tg.addColorStop(1, plum(0.26));
    tongue(0.95);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${DARK},0.4)`;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + 620, H * 0.5);
    ctx.bezierCurveTo(x0 + 900, H * 0.5 - 16, x0 + 1200, H * 0.5 + 16, x0 + 1580, H * 0.5);
    ctx.stroke();
    const rnd = rng(77);
    tongue(0.93);
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = rnd() < 0.5 ? plum(0.75, 0.1) : plum(0.12, 0.22);
      ctx.beginPath();
      ctx.arc(x0 + 520 + rnd() * 1190, H * 0.5 - 250 + rnd() * 500, 3 + rnd() * 4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
  cell(ctx, x, y, s) {
    const ph = (Math.round(x) * 7 + Math.round(y) * 3) % 11;
    pad(
      ctx,
      () => blob(ctx, x, y, s * 0.44, 5, 0.045, ph),
      y,
      s,
      plum(0.42, 0.9),
      plum(0.31, 0.9),
      steel(0.76, 0.4),
      `rgba(${DARK},0.55)`,
    );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + ph;
      ctx.fillStyle = plum(0.18, 0.5);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3, 5.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = steel(0.8, 0.26);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 0.3 - 1.5, y + Math.sin(a) * s * 0.3 - 2, 2.4, 0, TAU);
      ctx.fill();
    }
    plus(ctx, x, y, steel(0.9, 0.4));
  },
  block(ctx, x, y, s) {
    // коренной зуб в десне
    ctx.save();
    ctx.fillStyle = steel(0.2);
    ctx.beginPath();
    ctx.arc(x, y, s * 0.55, 0, TAU);
    ctx.fill();
    ctx.shadowColor = `rgba(${DARK},0.8)`;
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    const g = ctx.createLinearGradient(0, y - s * 0.5, 0, y + s * 0.5);
    g.addColorStop(0, ivory(0.56));
    g.addColorStop(0.6, ivory(0.48));
    g.addColorStop(1, ivory(0.33));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.44, y);
    ctx.bezierCurveTo(x - s * 0.52, y - s * 0.46, x - s * 0.2, y - s * 0.52, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.2, y - s * 0.52, x + s * 0.52, y - s * 0.46, x + s * 0.44, y);
    ctx.bezierCurveTo(x + s * 0.52, y + s * 0.46, x + s * 0.2, y + s * 0.52, x, y + s * 0.42);
    ctx.bezierCurveTo(x - s * 0.2, y + s * 0.52, x - s * 0.52, y + s * 0.46, x - s * 0.44, y);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = ivory(0.22, 0.8);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.2, y - s * 0.06);
    ctx.quadraticCurveTo(x, y + s * 0.1, x + s * 0.2, y - s * 0.06);
    ctx.moveTo(x, y - s * 0.16);
    ctx.lineTo(x, y + s * 0.18);
    ctx.stroke();
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 22, halo(268), 0.3, 30);
    strokeAll(ctx, pw + 22, steel(0.18));
    strokeAll(ctx, pw + 16, steel(0.36));
    strokeAll(ctx, pw + 5, steel(0.76));
    strokeAll(ctx, pw - 1, night(0.13));
    strokeAll(ctx, pw * 0.6, night(0.17));
    ctx.strokeStyle = steel(0.85, 0.2);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    along(150, 70, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-22, -pw * 0.34);
      ctx.quadraticCurveTo(0, -pw * 0.4, 24, -pw * 0.34);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, steel(0.9, 0.38));
  },
};
