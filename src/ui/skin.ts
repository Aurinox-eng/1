import Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';
import { css, mix, ramp, type Ctx, type Rgb } from '../organs/kit';

/**
 * Общий вид экранов и панелей: кнопки-капсулы, пластины окон, звёзды, замок. Рисуются один раз в картинку на размер и цвет.
 */

export const WHITE: Rgb = [255, 255, 255];
export const INK: Rgb = [9, 6, 20];
export const rgbOf = (n: number): Rgb => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
};

/** Кнопка-капсула с центром в (0, 0): тёмный контур, выпуклое тело, блик сверху; `r` — скругление (по умолчанию на всю высоту). */
export function paintCapsule(ctx: Ctx, w: number, h: number, fill: number, r = h / 2): void {
  const c = rgbOf(fill);
  const x = -w / 2;
  const y = -h / 2;
  rr(ctx, x + 1, y + 5, w - 2, h, r);
  ctx.fillStyle = css(INK, 0.4);
  ctx.fill();
  // донышко: видно снизу, кнопка кажется толстой
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = css(mix(c, INK, 0.72));
  ctx.fill();
  rr(ctx, x + 3, y + 3, w - 6, h - 6, r - 3);
  ctx.fillStyle = css(mix(c, INK, 0.38));
  ctx.fill();
  rr(ctx, x + 3, y + 3, w - 6, h - 12, r - 3);
  ctx.fillStyle = ramp(ctx, 0, y, 0, y + h, css(mix(c, WHITE, 0.3)), css(c), css(mix(c, INK, 0.16)));
  ctx.fill();
  ctx.save();
  ctx.clip();
  // светлый край слева сверху и блик
  ctx.lineWidth = 4;
  ctx.strokeStyle = ramp(ctx, x, y, x + w * 0.35, y + h, css(WHITE, 0.75), css(WHITE, 0.1), css(WHITE, 0));
  rr(ctx, x + 4, y + 4, w - 8, h - 14, r - 4);
  ctx.stroke();
  rr(ctx, x + r * 0.6, y + 7, w - r * 1.2, (h - 12) * 0.36, r * 0.7);
  ctx.fillStyle = ramp(ctx, 0, y + 7, 0, y + 7 + h * 0.36, css(WHITE, 0.42), css(WHITE, 0.06));
  ctx.fill();
  ctx.restore();
}

/** Картинка кнопки-капсулы с центром в (x, y). */
export function capsuleImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill: number, r = h / 2): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2 - 4, y: -h / 2 - 4, w: w + 8, h: h + 12 };
  const key = bakeCanvasArt(scene, `capsule-${w}-${h}-${r}-${fill}`, box, (ctx) => paintCapsule(ctx, w, h, fill, r));
  return artImage(scene, key, box).setPosition(x, y);
}

/** Пластина окна или карточки: левый верхний угол (0, 0); `tone` — цвет, `glow` — светлая кромка. */
export function paintPlate(ctx: Ctx, w: number, h: number, r: number, tone: number, glow: number): void {
  const c = rgbOf(tone);
  const e = rgbOf(glow);
  rr(ctx, 0, 0, w, h, r);
  ctx.fillStyle = css(INK);
  ctx.fill();
  rr(ctx, 2.5, 2.5, w - 5, h - 5, r - 2);
  ctx.fillStyle = ramp(ctx, 0, 0, w * 0.5, h, css(mix(e, WHITE, 0.25)), css(e), css(mix(e, INK, 0.55)));
  ctx.fill();
  rr(ctx, 5.5, 5.5, w - 11, h - 11, r - 4);
  ctx.fillStyle = ramp(ctx, 0, 0, w * 0.35, h, css(mix(c, WHITE, 0.1)), css(c), css(mix(c, INK, 0.42)));
  ctx.fill();
}

/** Картинка пластины с левым верхним углом в (x, y). */
export function plateImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number, r = 20, tone = PLATE, glow = PLATE_EDGE): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w, h };
  const key = bakeCanvasArt(scene, `plate-${w}-${h}-${r}-${tone}-${glow}`, box, (ctx) => paintPlate(ctx, w, h, r, tone, glow));
  return artImage(scene, key, box).setPosition(x, y);
}

/** Недоступное: прежний серо-синий на лиловых пластинах не читался. */
export const DIM_TEXT = '#9d97c6';
/** Цвета пластин и кнопок. */
export const PLATE = 0x2b1c48;
export const PLATE_EDGE = 0x8a66b4;
export const BUTTON = { go: 0x2f9e54, alt: 0x3568c9, calm: 0x54437e, off: 0x3a3450, danger: 0xb5344a } as const;

/** Звезда уровня: заработанная — золотая, остальные — тёмная лунка. */
export function paintStar(ctx: Ctx, r: number, earned: boolean): void {
  const star = (k: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = r * k * (i % 2 ? 0.5 : 1);
      if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.closePath();
  };
  const tone = earned ? rgbOf(0xffcf33) : rgbOf(0x3b3254);
  ctx.lineJoin = 'round';
  star(0.82);
  ctx.lineWidth = r * 0.42;
  ctx.strokeStyle = css(INK, earned ? 0.95 : 0.8);
  ctx.stroke();
  ctx.lineWidth = r * 0.2;
  ctx.strokeStyle = css(mix(tone, earned ? rgbOf(0x7a3d00) : INK, earned ? 0.45 : 0.3));
  ctx.stroke();
  ctx.fillStyle = earned ? ramp(ctx, -r * 0.4, -r, r * 0.4, r, '#fff3b0', '#ffd23c', '#f59a12') : css(mix(tone, INK, 0.25));
  ctx.fill();
  if (!earned) return;
  star(0.46);
  ctx.fillStyle = css(WHITE, 0.4);
  ctx.fill();
}
export function starImage(scene: Phaser.Scene, x: number, y: number, r: number, earned: boolean): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -r * 1.2, y: -r * 1.2, w: r * 2.4, h: r * 2.4 };
  return artImage(scene, bakeCanvasArt(scene, `star-${r}-${earned}`, box, (ctx) => paintStar(ctx, r, earned)), box).setPosition(x, y);
}

/** Замок закрытого уровня: size — ширина корпуса. */
export function paintLock(ctx: Ctx, size: number): void {
  const w = size;
  const h = size * 0.8;
  const top = -h * 0.3;
  const shackle = (): void => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, top + 2);
    ctx.lineTo(-w * 0.28, top - h * 0.28);
    ctx.arc(0, top - h * 0.28, w * 0.28, Math.PI, 0);
    ctx.lineTo(w * 0.28, top + 2);
  };
  ctx.lineCap = 'butt';
  shackle();
  ctx.lineWidth = w * 0.26;
  ctx.strokeStyle = css(INK, 0.95);
  ctx.stroke();
  ctx.lineWidth = w * 0.13;
  ctx.strokeStyle = ramp(ctx, -w * 0.3, 0, w * 0.3, 0, '#eef2ff', '#a7a4cc', '#6c648f');
  ctx.stroke();
  rr(ctx, -w / 2 - 3, top - 3, w + 6, h + 6, w * 0.2);
  ctx.fillStyle = css(INK, 0.95);
  ctx.fill();
  rr(ctx, -w / 2, top, w, h, w * 0.16);
  ctx.fillStyle = ramp(ctx, -w / 2, top, w / 2, top + h, '#d6cdf2', '#9a8cc4', '#5f5288');
  ctx.fill();
  ctx.fillStyle = css(INK, 0.85);
  ctx.beginPath();
  ctx.arc(0, top + h * 0.42, w * 0.12, 0, Math.PI * 2);
  ctx.fill();
  rr(ctx, -w * 0.05, top + h * 0.42, w * 0.1, h * 0.32, w * 0.05);
  ctx.fill();
}
export function lockImage(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -size * 0.62, y: -size * 0.92, w: size * 1.24, h: size * 1.6 };
  return artImage(scene, bakeCanvasArt(scene, `lock-${size}`, box, (ctx) => paintLock(ctx, size)), box).setPosition(x, y);
}

/** Лучи за окном победы: круг радиуса 640 с центром в (0, 0). */
export function paintRays(ctx: Ctx): void {
  const g = ctx.createRadialGradient(0, 0, 30, 0, 0, 630);
  g.addColorStop(0, 'rgba(255,214,92,0.75)');
  g.addColorStop(0.5, 'rgba(255,170,50,0.28)');
  g.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = g;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const half = i % 2 ? 0.075 : 0.105;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - half) * 640, Math.sin(a - half) * 640);
    ctx.lineTo(Math.cos(a + half) * 640, Math.sin(a + half) * 640);
    ctx.closePath();
    ctx.fill();
  }
}
