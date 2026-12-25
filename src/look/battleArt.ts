import Phaser from 'phaser';
import { MAP_ID } from '../level';

/** Карты, где бой уже в новом плоском виде; остальные пока выглядят по-прежнему. */
const FLAT_MAPS: ReadonlySet<typeof MAP_ID> = new Set(['throat']);
/** `?look=0` — прежний вид (для сравнения). */
const OFF = new URLSearchParams(window.location.search).get('look') === '0';

/** Эта сцена — бой, и идёт он в новом виде. */
export const hasLook = (scene: Phaser.Scene): boolean => !OFF && scene.sys.settings.key === 'Game' && FLAT_MAPS.has(MAP_ID);

/** Экран нового вида: главное меню и такой бой. */
export const inLook = (scene: Phaser.Scene): boolean => (!OFF && scene.sys.settings.key === 'Menu') || hasLook(scene);

/** Во сколько раз рисунки башен плотнее мира. */
export const LOOK_DENSITY = 2.25;

/** Сложение света — у всех слоёв свечения. */
export const ADD = Phaser.BlendModes.ADD;
