import { LEVEL_MAPS, MAP_ID, WORLD, useMap } from './level';
import { organShade } from './organs';
import { organPainter } from './organs/paint';
import type { Ctx } from './organs/kit';

/**
 * Картинки карт уровней вне партии: карточки «Выбора уровня» и фон главного меню. Рисуются тем же художником, что и карта в партии (`organs/paint.ts`), только мельче, поэтому на карточке видно ровно то,
 * что ждёт в уровне. Рисование одной картинки занимает десятки миллисекунд, поэтому сцены рисуют их по одной за кадр.
 */

/** Какой кусок карты попал в картинку: левый верхний угол (пиксели мира) и масштаб. */
export interface MapView {
  x: number;
  y: number;
  scale: number;
}

/** Рисует карту уровня в контекст: `view` — что видно, w × h — размер картинки в пикселях экрана. Карта, по которой шла партия, возвращается на место. */
export function paintLevelMap(ctx: Ctx, level: number, view: MapView, w: number, h: number): void {
  const before = MAP_ID;
  useMap(LEVEL_MAPS[level - 1]);
  const organ = organPainter(view.scale);
  if (organ) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.x, -view.y);
    organ.paint(ctx, { x: view.x, y: view.y, w: w / view.scale, h: h / view.scale });
    ctx.restore();
    organ.done();
  }
  useMap(before);
}

/** Кусок карты, который целиком по ширине (`fromX` — с какого места мира) помещается в w × h; по высоте — середина. */
export function mapViewFor(w: number, h: number, fromX = 0): MapView {
  const scale = Math.max(w / (WORLD.w - fromX), h / WORLD.h);
  return { x: WORLD.w - w / scale, y: Math.max(0, (WORLD.h - h / scale) / 2), scale };
}

/** Цвет тени органа уровня («r,g,b»): под текст карточки. */
export function levelShade(level: number): string {
  const before = MAP_ID;
  useMap(LEVEL_MAPS[level - 1]);
  const shade = organShade() ?? '20,24,60';
  useMap(before);
  return shade;
}
