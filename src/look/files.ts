import type Phaser from 'phaser';
import { getLang } from '../lang';

/** Готовые изображения главного меню: свои объёмные модели, снятые заранее (docs/cosmos-look-2026-12-24.md). Имя картинки в игре — `look-` и имя файла. Бой целиком рисуется кодом. */
const MENU = import.meta.glob('./menu/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const lookKey = (name: string): string => `look-${name}`;

/** Картинки меню; логотип — только на языке игры. */
export function loadMenuArt(scene: Phaser.Scene): void {
  for (const [path, url] of Object.entries(MENU)) {
    const name = path.slice(path.lastIndexOf('/') + 1, -5);
    if (name.startsWith('logo-') && !name.startsWith(`logo-${getLang()}-`)) continue;
    if (!scene.textures.exists(lookKey(name))) scene.load.image(lookKey(name), url);
  }
}
