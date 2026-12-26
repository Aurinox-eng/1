/**
 * Общее для экранов вне партии (меню, выбор уровня, «Улучшения»): кнопка, звезда, стиль текста и описание экрана для проверок.
 */
import Phaser from 'phaser';
import { QA_MODE } from './debug';
import { fontOf } from './look/fonts';
import { sfx } from './sound';
import { FONT, TEXT_COLORS } from './theme';
import { buttonImage, type Tone } from './ui/skin';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Узел уровня на экране выбора (для проверок). */
export interface LevelNodeInfo {
  level: number;
  open: boolean;
  stars: number;
  best: number;
  rect: Rect;
}

/** Карточка выбранного уровня (для проверок): номер, строки сверху вниз, строка особого условия (null — его нет), ширина самой широкой строки, нижний край последней и предел, ниже которого она не заходит. */
export interface LevelCardInfo {
  level: number;
  texts: string[];
  condition: string | null;
  width: number;
  bottom: number;
  limit: number;
}

/** Что сейчас на экране вне партии: имя сцены, кнопки (центр и размер на экране игры 1280×720), тексты, карточки уровней. */
export interface ScreenInfo {
  scene: string;
  buttons: Record<string, Rect>;
  texts: string[];
  levels?: LevelNodeInfo[];
  /** Круги созвездий-органов на экране выбора уровня. */
  organs?: Rect[];
  card?: LevelCardInfo;
  /** Надписи без нажатия (например, строка об авторском праве в меню): центр и размер на экране игры. */
  labels?: Record<string, Rect>;
  /** Заставка: картинки, которые не открылись и нарисованы кодом (`src/look/menuSpare.ts`). */
  spare?: string[];
  /** Альманах, вкладка «Бактерии»: строка над списком и башни рядов «Боится» и «Не боится» (`all` — слова «все остальные»). */
  hint?: string;
  marks?: Record<string, { good: string[]; bad: string[] | 'all' }>;
}

declare global {
  interface Window {
    __pvbUi?: { get: () => ScreenInfo | null };
    /** Выбор уровня: показать карточку уровня без тапа (проверки читают карточки всех уровней подряд). */
    __pvbLevels?: { show: (level: number) => LevelCardInfo };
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

export interface ButtonSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  /** Вид кнопки (`ui/skin.ts`); по умолчанию — главное действие, зелёная. */
  tone?: Tone;
  fontSize?: number;
  /** Без звука нажатия (кнопка сама решает, звучать ли: кнопка «Звук»). */
  silent?: boolean;
  onTap: () => void;
}

/** Кнопка с надписью и зоной нажатия; возвращает прямоугольник для проверок. */
export function addButton(scene: Phaser.Scene, spec: ButtonSpec): Rect {
  const { x, y, w, h } = spec;
  buttonImage(scene, { x, y, w, h }, spec.tone ?? 'go');
  scene.add.text(x, y, spec.label, textStyle(spec.fontSize ?? 34)).setFontFamily(fontOf(scene)).setOrigin(0.5);
  scene.add
    .zone(x, y, w, h)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', () => {
      if (!spec.silent) sfx.uiTap();
      spec.onTap();
    });
  return { x, y, w, h };
}
