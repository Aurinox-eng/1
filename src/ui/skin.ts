import Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';
import { css, mix, ramp, type Ctx, type Rgb } from '../organs/kit';

/**
 * Общий вид экранов вне партии (меню, выбор уровня, «Улучшения», Альманах, настройки): кнопки-капсулы и пластины окон. Рисуются один раз в картинку на размер и цвет.
 */

const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [9, 6, 20];
export const rgbOf = (n: number): Rgb => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
};

/** Кнопка-капсула с центром в (0, 0): тёмный контур, выпуклое тело, блик сверху. */
export function paintCapsule(ctx: Ctx, w: number, h: number, fill: number): void {
  const c = rgbOf(fill);
  const x = -w / 2;
  const y = -h / 2;
  rr(ctx, x + 1, y + 5, w - 2, h, h / 2);
  ctx.fillStyle = css(INK, 0.4);
  ctx.fill();
  // донышко: видно снизу, кнопка кажется толстой
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = css(mix(c, INK, 0.72));
  ctx.fill();
  rr(ctx, x + 3, y + 3, w - 6, h - 6, h / 2);
  ctx.fillStyle = css(mix(c, INK, 0.38));
  ctx.fill();
  rr(ctx, x + 3, y + 3, w - 6, h - 12, h / 2);
  ctx.fillStyle = ramp(ctx, 0, y, 0, y + h, css(mix(c, WHITE, 0.3)), css(c), css(mix(c, INK, 0.16)));
  ctx.fill();
  ctx.save();
  ctx.clip();
  // светлый край слева сверху и блик
  ctx.lineWidth = 4;
  ctx.strokeStyle = ramp(ctx, x, y, x + w * 0.35, y + h, css(WHITE, 0.75), css(WHITE, 0.1), css(WHITE, 0));
  rr(ctx, x + 4, y + 4, w - 8, h - 14, h / 2);
  ctx.stroke();
  rr(ctx, x + h * 0.3, y + 7, w - h * 0.6, (h - 12) * 0.36, h / 2);
  ctx.fillStyle = ramp(ctx, 0, y + 7, 0, y + 7 + h * 0.36, css(WHITE, 0.42), css(WHITE, 0.06));
  ctx.fill();
  ctx.restore();
}

/** Картинка кнопки-капсулы с центром в (x, y). */
export function capsuleImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2 - 4, y: -h / 2 - 4, w: w + 8, h: h + 12 };
  const key = bakeCanvasArt(scene, `capsule-${w}-${h}-${fill}`, box, (ctx) => paintCapsule(ctx, w, h, fill));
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

/** Цвета пластин и кнопок. */
export const PLATE = 0x2b1c48;
export const PLATE_EDGE = 0x8a66b4;
export const BUTTON = { go: 0x2f9e54, calm: 0x54437e, off: 0x3a3450, danger: 0xb5344a } as const;
