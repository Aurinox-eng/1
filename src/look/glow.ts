import type Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';

/** Мягкие пятна света: рисуются один раз белым, цвет задаёт оттенок картинки. */
const stops = (c: CanvasRenderingContext2D, r: number, list: [number, number][]): CanvasGradient => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [at, alpha] of list) g.addColorStop(at, `rgba(255,255,255,${alpha})`);
  return g;
};

/** Круглое пятно: горячая середина и длинный мягкий спад. Радиус картинки — 64. */
export function softDot(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-dot', squareBox(64), (c) => {
    c.fillStyle = stops(c, 64, [[0, 1], [0.12, 0.72], [0.3, 0.26], [0.6, 0.06], [1, 0]]);
    c.fillRect(-64, -64, 128, 128);
  }, 1);
}

/** Широкая волна (радиус метки, льда, взрыва): тонкая нить с дымкой внутрь. Радиус кромки — 240 из 256. */
export function wideRing(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-ring-wide', squareBox(256), (c) => {
    c.fillStyle = stops(c, 256, [[0, 0], [0.6, 0], [0.86, 0.07], [0.928, 0.3], [0.9375, 0.95], [0.949, 0.3], [1, 0]]);
    c.fillRect(-256, -256, 512, 512);
  }, 1);
}

/** Хвост света за капсулой: от середины правого края влево, сужается и гаснет. 256×64. */
export function trail(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-trail', { x: -256, y: -32, w: 256, h: 64 }, (c) => {
    for (let x = 0; x < 256; x++) {
      const q = 1 - x / 256;
      const h = 4 + 26 * q ** 1.4;
      const g = c.createLinearGradient(0, -h, 0, h);
      const k = q ** 2.2 * Math.min(1, (256 - q * 256 + 4) / 14);
      for (const [at, alpha] of [[0, 0], [0.35, 0.25], [0.5, 1], [0.65, 0.25], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${alpha * k})`);
      c.fillStyle = g;
      c.fillRect(-x - 1, -h, 1.2, h * 2);
    }
  }, 1);
}

/** Тонкое кольцо с лёгким отсветом внутрь: радиус линии — 112 из 128. */
export const THIN_R = 112;
export function thinRing(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-ring-thin', squareBox(128), (c) => {
    c.fillStyle = stops(c, 128, [[0, 0], [0.6, 0], [0.86, 0.13], [0.875, 0]]);
    c.fillRect(-128, -128, 256, 256);
    c.lineWidth = 5;
    c.strokeStyle = '#ffffff';
    c.beginPath();
    c.arc(0, 0, THIN_R, 0, Math.PI * 2);
    c.stroke();
  }, 1);
}
