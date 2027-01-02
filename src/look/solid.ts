import type Phaser from 'phaser';
import { lookKey } from './files';
import PARTS from './solid.json';

/** Прямоугольники, где у картинки есть рисунок: x, y, ширина, высота подряд, в её точках (считает tools/look/solid.py). */
const SOLID = PARTS as Record<string, number[]>;

/**
 * Большая картинка без пустых мест. У сосуда, лучей и жгутов рисунок занимает малую часть картинки, а видеокарта закрашивает её всю: здесь та же картинка сложена из кусков, где рисунок есть.
 * (x, y) — где стоит точка `origin` целой картинки (доли её сторон), `scale` — её размер. Запасной рисунок (холст, src/look/menuSpare.ts) кладётся целиком: места у него свои.
 */
export function solidArt(scene: Phaser.Scene, name: string, x: number, y: number, scale = 1, origin = 0): Phaser.GameObjects.Image[] {
  const key = lookKey(name);
  const rects = SOLID[name];
  const texture = scene.textures.get(key);
  const { width, height, isCanvas } = texture.source[0];
  if (!rects || isCanvas) return [scene.add.image(x, y, key).setOrigin(origin).setScale(scale)];
  const images: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < rects.length; i += 4) {
    const [px, py, w, h] = rects.slice(i, i + 4);
    const frame = `s${i / 4}`;
    if (!texture.has(frame)) texture.add(frame, 0, px, py, w, h);
    images.push(scene.add.image(x + (px - width * origin) * scale, y + (py - height * origin) * scale, key, frame).setOrigin(0).setScale(scale));
  }
  return images;
}
