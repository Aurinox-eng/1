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

/** Вспышка: пятно с четырьмя тонкими лучами. Радиус картинки — 128. */
export function flare(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-flare', squareBox(128), (c) => {
    c.fillStyle = stops(c, 128, [[0, 1], [0.08, 0.8], [0.2, 0.25], [0.5, 0.05], [1, 0]]);
    c.fillRect(-128, -128, 256, 256);
    c.globalCompositeOperation = 'lighter';
    for (const [sx, sy] of [[1, 0.035], [0.035, 1], [0.5, 0.02], [0.02, 0.5]]) {
      c.save();
      c.scale(sx, sy);
      c.fillStyle = stops(c, 128, [[0, 0.9], [0.3, 0.35], [1, 0]]);
      c.fillRect(-128, -128, 256, 256);
      c.restore();
    }
  }, 1);
}

/** Кольцо волны: яркая кромка, внутрь — мягкий спад. Радиус кромки — 112 из 128. */
export function shockRing(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-ring', squareBox(128), (c) => {
    c.fillStyle = stops(c, 128, [[0, 0], [0.55, 0], [0.8, 0.16], [0.875, 0.95], [0.91, 0.35], [1, 0]]);
    c.fillRect(-128, -128, 256, 256);
  }, 1);
}

/** Широкая волна (радиус метки, льда, взрыва): тонкая нить с дымкой внутрь. Радиус кромки — 240 из 256. */
export function wideRing(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-ring-wide', squareBox(256), (c) => {
    c.fillStyle = stops(c, 256, [[0, 0], [0.6, 0], [0.86, 0.07], [0.928, 0.3], [0.9375, 0.95], [0.949, 0.3], [1, 0]]);
    c.fillRect(-256, -256, 512, 512);
  }, 1);
}

/** Заряд: светящаяся чёрточка, летит вправо. 128×24. */
export function bolt(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-bolt', { x: -96, y: -16, w: 128, h: 32 }, (c) => {
    c.globalCompositeOperation = 'lighter';
    for (const [w, h, k] of [[92, 15, 0.5], [76, 7, 0.75], [44, 3.4, 1]]) {
      c.save();
      c.scale(w / 64, h / 64);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
      g.addColorStop(0, `rgba(255,255,255,${k})`);
      g.addColorStop(0.5, `rgba(255,255,255,${k * 0.35})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      // хвост длиннее носа: правая половина сжата втрое
      c.beginPath();
      c.rect(-64, -64, 64, 128);
      c.fill();
      c.scale(0.33, 1);
      c.fillRect(0, -64, 64, 128);
      c.restore();
    }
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

/** Затемнение к краям экрана: середина чистая. */
export function vignette(scene: Phaser.Scene, w: number, h: number, power: number): string {
  return bakeCanvasArt(scene, `look-vignette-${power}`, { x: 0, y: 0, w: w / 4, h: h / 4 }, (c) => {
    c.save();
    c.translate(w / 8, h / 8);
    c.scale(1, h / w);
    const g = c.createRadialGradient(0, 0, w * 0.075, 0, 0, w * 0.155);
    g.addColorStop(0, 'rgba(2,3,9,0)');
    g.addColorStop(1, `rgba(2,3,9,${power})`);
    c.fillStyle = g;
    c.fillRect(-w, -w, w * 2, w * 2);
    c.restore();
  }, 1);
}
