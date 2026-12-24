import Phaser from 'phaser';
import { MAP_ID } from '../level';

/** Карты, у которых уже есть новый образ: имя карты уровня → начало имён её файлов в `maps/` и небо в `battle/`. Остальные уровни рисуются по-прежнему. */
const LOOK_MAPS: Partial<Record<typeof MAP_ID, { files: string; sky: string }>> = {
  throat: { files: 'map1', sky: 'space-throat' },
};
/** `?look=0` — прежний вид (для сравнения). */
const OFF = new URLSearchParams(window.location.search).get('look') === '0';

/** Новый образ карты (без указания — той, по которой идёт партия); `null` — карта пока в прежнем виде. */
export const mapLook = (map: typeof MAP_ID = MAP_ID): { files: string; sky: string } | null => (OFF ? null : (LOOK_MAPS[map] ?? null));
/** Эта сцена — бой, и идёт он в новом образе (картинки уже загружены: `GameScene.preload`). */
export const hasLook = (scene: Phaser.Scene): boolean => scene.sys.settings.key === 'Game' && mapLook() !== null;

/** Экран нового образа: главное меню и такой бой. Остальные экраны пока в прежнем виде. */
export const inLook = (scene: Phaser.Scene): boolean => (!OFF && scene.sys.settings.key === 'Menu') || hasLook(scene);

/** Во сколько раз снимки башен и бактерий плотнее мира. */
export const LOOK_DENSITY = 2.25;

/** Сложение света — у всех слоёв свечения. */
export const ADD = Phaser.BlendModes.ADD;
