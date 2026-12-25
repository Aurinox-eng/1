import Phaser from 'phaser';

/** `?look=0` — прежний вид (для сравнения). */
const OFF = new URLSearchParams(window.location.search).get('look') === '0';

/** Эта сцена — бой, и идёт он в новом виде. */
export const hasLook = (scene: Phaser.Scene): boolean => !OFF && scene.sys.settings.key === 'Game';

/** Экран нового вида: главное меню и такой бой. */
export const inLook = (scene: Phaser.Scene): boolean => (!OFF && scene.sys.settings.key === 'Menu') || hasLook(scene);

/** Во сколько раз рисунки башен плотнее мира. */
export const LOOK_DENSITY = 2.25;

/** Сложение света — у всех слоёв свечения. */
export const ADD = Phaser.BlendModes.ADD;
