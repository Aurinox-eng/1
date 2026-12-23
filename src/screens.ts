/**
 * Общее для экранов вне партии (меню, выбор уровня, «Улучшения»): кнопка, звезда, стиль текста и описание экрана для проверок.
 */
import Phaser from 'phaser';
import { QA_MODE } from './debug';
import { sfx } from './sound';
import { FONT, TEXT_COLORS } from './theme';
import { BUTTON, capsuleImage, plateImage } from './ui/skin';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Карточка уровня на экране выбора (для проверок). */
export interface LevelCardInfo {
  level: number;
  open: boolean;
  stars: number;
  best: number;
  rect: Rect;
  texts: string[];
  /** Нижний край строки условия и верх того, что под ней (звёзды или «Лучшая волна»), экран игры 1280×720: строка не должна заходить на нижнюю часть карточки. Нет условия — `textsBottom` 0, закрытая карточка — оба 0. */
  textsBottom: number;
  lowerTop: number;
  /** Ширина строки условия (0 — нет), нижний край «Лучшей волны» (0 — нет) и верх звёзд (0 — карточка закрыта). */
  textsWidth: number;
  bestBottom: number;
  starsTop: number;
}

/** Что сейчас на экране вне партии: имя сцены, кнопки (центр и размер на экране игры 1280×720), тексты, карточки уровней. */
export interface ScreenInfo {
  scene: string;
  buttons: Record<string, Rect>;
  texts: string[];
  levels?: LevelCardInfo[];
  /** Выбор уровня: номер выбранного органа (главы) с 1. */
  organ?: number;
  /** Надписи без нажатия (например, строка об авторском праве в меню): центр и размер на экране игры. */
  labels?: Record<string, Rect>;
  /** Альманах, вкладка «Бактерии»: строка над списком и башни рядов «Бьют» и «Плохо бьют» (`all` — слова «все остальные»). */
  hint?: string;
  marks?: Record<string, { good: string[]; bad: string[] | 'all' }>;
}

declare global {
  interface Window {
    __pvbUi?: { get: () => ScreenInfo | null };
  }
}

let provider: (() => ScreenInfo | null) | null = null;

/** Делает описание текущего экрана доступным проверкам (`window.__pvbUi.get()`, только `?qa`); `null` — экрана вне партии сейчас нет. */
export function setScreenInfo(fn: (() => ScreenInfo | null) | null): void {
  provider = fn;
  if (QA_MODE) window.__pvbUi = { get: () => (provider ? provider() : null) };
}

export function textStyle(size: number, color: string = TEXT_COLORS.main, stroke = true): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: 'bold',
    color,
    stroke: TEXT_COLORS.stroke,
    strokeThickness: stroke && size > 20 ? 4 : 0,
    resolution: 2,
  };
}

/** Пластина окна по прямоугольнику с центром (x, y). */
export function addPlate(scene: Phaser.Scene, r: Rect, radius = 28): Phaser.GameObjects.Image {
  return plateImage(scene, r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, radius);
}

/** Заголовок экрана: золото с переходом сверху вниз. */
export function titleText(scene: Phaser.Scene, x: number, y: number, text: string, size: number): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, { ...textStyle(size, '#ffffff'), strokeThickness: Math.round(size / 7) })
    .setOrigin(0.5)
    .setTint(0xfff6c0, 0xfff6c0, 0xffb52e, 0xffb52e);
}

export interface ButtonSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  /** Вид кнопки: главное действие (зелёная, по умолчанию), спокойная, важный второй путь, опасная. */
  look?: keyof typeof BUTTON;
  fontSize?: number;
  /** Без звука нажатия (кнопка сама решает, звучать ли: кнопка «Звук»). */
  silent?: boolean;
  onTap: () => void;
}

/** Кнопка-капсула с надписью и зоной нажатия; возвращает прямоугольник для проверок. */
export function addButton(scene: Phaser.Scene, spec: ButtonSpec): Rect {
  const { x, y, w, h } = spec;
  capsuleImage(scene, x, y, w, h, BUTTON[spec.look ?? 'go']);
  scene.add.text(x, y - 2, spec.label, textStyle(spec.fontSize ?? 34)).setOrigin(0.5);
  scene.add
    .zone(x, y, w, h)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', () => {
      if (!spec.silent) sfx.uiTap();
      spec.onTap();
    });
  return { x, y, w, h };
}
