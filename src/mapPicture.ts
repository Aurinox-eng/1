import { CONFIG } from './config';
import { BLOCKED_TILES, CARTILAGE_TILES, cellKey, EDGES_FROM, ENTRANCE_EDGES, LEVEL, LEVEL_MAPS, MAP_ID, PATH_TILES, TOOTH_TILES, useMap, WORLD } from './level';
import { organShade } from './organs';
import { organPainter } from './organs/paint';
import type { Ctx } from './organs/kit';
import { tileCenter, type Edge, type Vec } from './pathing';

/**
 * Карты уровней вне партии: карточки «Выбора уровня» и живой фон главного меню. Рисуются тем же художником, что и карта в партии (`organs/paint.ts`), поэтому на карточке видно ровно то,
 * что ждёт на уровне. Рисование одной картинки занимает десятки миллисекунд, поэтому сцены рисуют их по одной за кадр.
 */

/** Какой кусок карты попал в картинку: левый верхний угол (пиксели мира) и масштаб. */
export interface MapView {
  x: number;
  y: number;
  scale: number;
}

/** Делает что-то на карте уровня и возвращает на место карту, что была до этого. */
function onMap<T>(level: number, fn: () => T): T {
  const before = MAP_ID;
  useMap(LEVEL_MAPS[level - 1]);
  const out = fn();
  useMap(before);
  return out;
}

/** Ответ по уровню считается один раз: карты уровней в игре не меняются, а сменить карту и вернуть прежнюю на телефоне — десятки миллисекунд при каждом входе на экран. */
function once<T>(find: (level: number) => T): (level: number) => T {
  const known = new Map<number, T>();
  return (level) => {
    const ready = known.get(level);
    if (ready !== undefined) return ready;
    const fresh = find(level);
    known.set(level, fresh);
    return fresh;
  };
}

/** Рисует карту уровня в контекст: `view` — что видно, w × h — размер картинки в пикселях экрана. */
export function paintLevelMap(ctx: Ctx, level: number, view: MapView, w: number, h: number): void {
  onMap(level, () => {
    const organ = organPainter(view.scale);
    if (!organ) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.x, -view.y);
    organ.paint(ctx, { x: view.x, y: view.y, w: w / view.scale, h: h / view.scale });
    ctx.restore();
    organ.done();
  });
}

/** Кусок карты, который целиком по ширине (`fromX` — с какого места мира) помещается в w × h; по высоте — середина. */
export function mapViewFor(w: number, h: number, fromX = 0): MapView {
  const scale = Math.max(w / (WORLD.w - fromX), h / WORLD.h);
  return { x: WORLD.w - w / scale, y: Math.max(0, (WORLD.h - h / scale) / 2), scale };
}

/** Цвет тени органа уровня («r,g,b»): под текст карточки и столбец кнопок меню. */
export const levelShade = once((level) => onMap(level, () => organShade() ?? '20,24,60'));

/** Пути бактерий от входов до организма (не больше `ROUTES`) и клетки под башни с расстоянием до дорожки — пиксели мира. */
interface Scenery {
  routes: Vec[][];
  sites: (Vec & { gap: number })[];
}
const ROUTES = 12;
export const levelScenery = once((level): Scenery =>
  onMap(level, () => {
    const routes: Vec[][] = [];
    const walk = (edge: Edge, before: Vec[]): void => {
      const pts = [...before, ...edge.pts.map(({ x, y }) => ({ x, y }))];
      const next = EDGES_FROM[edge.to] ?? [];
      if (next.length === 0 && routes.length < ROUTES) routes.push(pts);
      for (const e of next) if (routes.length < ROUTES) walk(e, pts);
    };
    for (const edge of ENTRANCE_EDGES) walk(edge, []);
    const sites: Scenery['sites'] = [];
    for (let c = 0; c < LEVEL.cols; c++) {
      for (let r = 0; r < LEVEL.rows; r++) {
        const key = cellKey(c, r);
        if (PATH_TILES.has(key) || BLOCKED_TILES.has(key) || TOOTH_TILES.has(key) || CARTILAGE_TILES.has(key)) continue;
        const at = tileCenter(c, r);
        let gap = Infinity;
        for (const route of routes) for (const p of route) gap = Math.min(gap, Math.hypot(p.x - at.x, p.y - at.y));
        if (gap < CONFIG.map.pathWidth * 1.9) sites.push({ ...at, gap });
      }
    }
    return { routes, sites };
  }),
);
