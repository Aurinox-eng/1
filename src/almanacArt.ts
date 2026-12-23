import { css, hex, mix, ramp, rng, TAU, type Ctx, type Rgb } from './organs/kit';
import { rgbOf } from './ui/skin';

/** Рисунки Альманаха: лабораторный стол с чашками Петри, чашка записи и подложка строки. Рисуются один раз в картинку. */

const INK: Rgb = [5, 14, 20];
const WHITE: Rgb = [255, 255, 255];

/** Чашка Петри с посевом вне фокуса (фон): стеклянный борт, среда и колонии. */
function farDish(ctx: Ctx, x: number, y: number, r: number, agar: string, seed: number): void {
  const c = hex(agar);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, r * 0.05, r * 1.05, 0, TAU);
  ctx.fillStyle = 'rgba(2,8,12,0.4)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, css(mix(c, WHITE, 0.16)));
  g.addColorStop(1, css(mix(c, INK, 0.45)));
  ctx.fillStyle = g;
  ctx.fill();
  const rnd = rng(seed);
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 46; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * r * 0.82;
    const s = r * (0.02 + rnd() * rnd() * 0.1);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, s, 0, TAU);
    ctx.fillStyle = css(mix(c, WHITE, 0.3 + rnd() * 0.3), 0.55);
    ctx.fill();
  }
  ctx.restore();
  for (const [k, w, a] of [[1, 0.035, 0.5], [0.93, 0.012, 0.35]] as const) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, TAU);
    ctx.lineWidth = r * w;
    ctx.strokeStyle = `rgba(214,244,250,${a})`;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.965, -2.6, -1.5);
  ctx.lineWidth = r * 0.03;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.stroke();
  ctx.restore();
}

/** Фон: стол лаборатории с посевами по краям. */
export function paintBench(ctx: Ctx, w: number, h: number): void {
  ctx.fillStyle = ramp(ctx, 0, 0, w * 0.4, h, '#1d5560', '#123844', '#08161f');
  ctx.fillRect(0, 0, w, h);
  farDish(ctx, w * 0.93, h * 0.12, 190, '#7a4a78', 5);
  farDish(ctx, w * 0.04, h * 0.62, 170, '#6d7a34', 23);
  farDish(ctx, w * 0.97, h * 0.86, 210, '#8a4438', 41);
  farDish(ctx, w * 0.2, h * 1.02, 130, '#2f6a86', 67);
  ctx.fillStyle = 'rgba(6,18,26,0.42)';
  ctx.fillRect(0, 0, w, h);
}

/** Чашка записи: стеклянный борт и среда. `tone` — цвет среды, `rim` — цвет борта. */
export function paintPetri(ctx: Ctx, r: number, tone: number, rim: number): void {
  const c = rgbOf(tone);
  const e = rgbOf(rim);
  ctx.beginPath();
  ctx.arc(0, 2.5, r + 1.5, 0, TAU);
  ctx.fillStyle = css(INK, 0.55);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = css(INK);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, TAU);
  ctx.fillStyle = ramp(ctx, -r, -r, r, r, css(mix(e, WHITE, 0.55)), css(e), css(mix(e, INK, 0.5)));
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r - 6, 0, TAU);
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.35, 2, 0, 0, r);
  g.addColorStop(0, css(mix(c, WHITE, 0.14)));
  g.addColorStop(1, css(mix(c, INK, 0.55)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r - 8.5, -2.7, -1.6);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();
}
