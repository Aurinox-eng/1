import type Phaser from 'phaser';
import { getLang } from '../lang';

/** Готовые изображения нового образа: свои объёмные модели, снятые заранее (docs/cosmos-look-2026-12-24.md). Имя картинки в игре — `look-<имя файла>`. */
type Files = Record<string, string>;
const MENU = import.meta.glob('./menu/*.webp', { eager: true, query: '?url', import: 'default' }) as Files;
const BATTLE = import.meta.glob('./battle/*.webp', { eager: true, query: '?url', import: 'default' }) as Files;
const MAPS = import.meta.glob('./maps/*.webp', { eager: true, query: '?url', import: 'default' }) as Files;

export const lookKey = (name: string): string => `look-${name}`;

function queue(scene: Phaser.Scene, files: Files, skip: (name: string) => boolean = () => false): void {
  for (const [path, url] of Object.entries(files)) {
    const name = path.slice(path.lastIndexOf('/') + 1, -5);
    if (skip(name) || scene.textures.exists(lookKey(name))) continue;
    scene.load.image(lookKey(name), url);
  }
}

/** Картинки меню; логотип — только на языке игры. */
export function loadMenuArt(scene: Phaser.Scene): void {
  queue(scene, MENU, (name) => name.startsWith('logo-') && !name.startsWith(`logo-${getLang()}-`));
}

/** Картинки боя: бактерии, башни, поле и панель; карта — только своя (`map` — начало имён её файлов). */
export function loadBattleArt(scene: Phaser.Scene, map: string): void {
  queue(scene, BATTLE);
  queue(scene, MAPS, (name) => !name.startsWith(`${map}-`));
}

/** Режет картинку-лист на кадры `f0`, `f1`… (ряды по `cols`), если это ещё не сделано. */
export function cutFrames(scene: Phaser.Scene, name: string, w: number, h: number, count: number, cols = count): string {
  const key = lookKey(name);
  const texture = scene.textures.get(key);
  if (!texture.has('f0')) for (let i = 0; i < count; i++) texture.add(`f${i}`, 0, (i % cols) * w, Math.floor(i / cols) * h, w, h);
  return key;
}
