import { ACID_EDGES, EDGES, ENTRANCE_EDGES, WORLD } from '../level';
import { pointAt, type Edge } from '../pathing';
import type { Point } from './pen';

/** Сетка поля: для каждой точки — как далеко до ближайшей дорожки и какое это место пути. По ней строятся линии ткани, цвета и свет. */

/** Шаг сетки, пикселей мира. */
export const STEP = 8;

/** Числа по миру: `x`, `y` — где в мире первый узел сетки. */
export interface Grid {
  cols: number;
  rows: number;
  x: number;
  y: number;
  at: Float32Array;
}

/** Дорожки на сетке: `far` — расстояние до середины ближайшей; `way` — какая доля пути там пройдена (0 — вход заразы, 1 — организм); `sour` — 1 у дорожки с кислотой. */
export interface LaneMap {
  far: Grid;
  way: Grid;
  sour: Grid;
}

/** Вход заразы: точка у края карты и направление наружу. */
export interface Door {
  x: number;
  y: number;
  ux: number;
  uy: number;
}
export const doors = (): Door[] =>
  ENTRANCE_EDGES.map(({ pts }) => {
    const [a, b] = [pts[0], pts[3]];
    const l = Math.hypot(a.x - b.x, a.y - b.y);
    return { x: a.x, y: a.y, ux: (a.x - b.x) / l, uy: (a.y - b.y) / l };
  });

/** Какая доля пути пройдена в начале и в конце каждого ребра. */
export function wayOf(): Map<Edge, readonly [number, number]> {
  const [toEnd, fromStart] = [new Map<string, number>(), new Map<string, number>()];
  const measure = (node: string, seen: Map<string, number>, side: 'from' | 'to'): number => {
    let best = seen.get(node);
    if (best !== undefined) return best;
    const list = EDGES.filter((e) => e[side] === node);
    best = list.length ? Math.min(...list.map((e) => e.length + measure(e[side === 'from' ? 'to' : 'from'], seen, side))) : 0;
    seen.set(node, best);
    return best;
  };
  const share = (node: string): number => {
    const done = measure(node, fromStart, 'to');
    return done / Math.max(1, done + measure(node, toEnd, 'from'));
  };
  return new Map(EDGES.map((e) => [e, [share(e.from), share(e.to)]]));
}

/** Сглаживание сетки: складки между дорожками становятся плавными, как у живой ткани. */
export function soften(grid: Grid, reach: number, passes = 2): Grid {
  const { cols, rows } = grid;
  let from = grid.at;
  for (let pass = 0; pass < passes; pass++)
    for (const [step, count, lines, jump] of [[1, cols, rows, cols], [cols, rows, cols, 1]]) {
      const to = new Float32Array(from.length);
      for (let l = 0; l < lines; l++) {
        const base = l * jump;
        const get = (i: number): number => from[base + Math.max(0, Math.min(count - 1, i)) * step];
        let sum = 0;
        for (let i = -reach; i <= reach; i++) sum += get(i);
        for (let i = 0; i < count; i++) {
          to[base + i * step] = sum / (reach * 2 + 1);
          sum += get(i + reach + 1) - get(i - reach);
        }
      }
      from = to;
    }
  return { ...grid, at: from };
}

/** Расстояния и доли пути: от точек дорожек расходятся по сетке в два прохода. `pad` — запас поля за краями мира. */
export function mapLanes(pad: { x: number; y: number }): LaneMap {
  const cols = Math.ceil((WORLD.w + pad.x * 2) / STEP) + 1;
  const rows = Math.ceil((WORLD.h + pad.y * 2) / STEP) + 1;
  const size = cols * rows;
  const [at, fromX, fromY, way, sour] = [new Float32Array(size).fill(1e6), new Float32Array(size), new Float32Array(size), new Float32Array(size), new Float32Array(size)];
  const offer = (i: number, c: number, r: number, x: number, y: number, share: number, acid: number): void => {
    const d = Math.hypot(c * STEP - pad.x - x, r * STEP - pad.y - y);
    if (d >= at[i]) return;
    at[i] = d;
    fromX[i] = x;
    fromY[i] = y;
    way[i] = share;
    sour[i] = acid;
  };
  const put = (x: number, y: number, share: number, acid: number): void => {
    const [c, r] = [Math.round((x + pad.x) / STEP), Math.round((y + pad.y) / STEP)];
    if (c >= 0 && r >= 0 && c < cols && r < rows) offer(r * cols + c, c, r, x, y, share, acid);
  };
  for (const [edge, [a, b]] of wayOf())
    for (let s = 0; s <= edge.length; s += 3) {
      const p = pointAt(edge, s);
      put(p.x, p.y, a + ((b - a) * s) / edge.length, ACID_EDGES.has(edge.id) ? 1 : 0);
    }
  // у входов дорожка продолжается за край карты, у выходов — в организм
  for (const { x, y, ux, uy } of doors()) for (let s = 0; s < pad.x + pad.y; s += 4) put(x + ux * s, y + uy * s, 0, 0);
  for (let pass = 0; pass < 2; pass++)
    for (const dir of [1, -1])
      for (let a = 0; a < rows; a++) {
        const r = dir > 0 ? a : rows - 1 - a;
        for (let b = 0; b < cols; b++) {
          const c = dir > 0 ? b : cols - 1 - b;
          const i = r * cols + c;
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              const [q, w] = [c + dc, r + dr];
              if (q < 0 || w < 0 || q >= cols || w >= rows) continue;
              const j = w * cols + q;
              if (at[j] < 1e5) offer(i, c, r, fromX[j], fromY[j], way[j], sour[j]);
            }
        }
      }
  const grid = (list: Float32Array): Grid => ({ cols, rows, x: -pad.x, y: -pad.y, at: list });
  return { far: soften(grid(at), 3), way: soften(grid(way), 5), sour: soften(grid(sour), 4) };
}

/** Сетка того же размера с числами `f` от точки мира. */
export function fill(like: Grid, f: (x: number, y: number) => number): Grid {
  const at = new Float32Array(like.at.length);
  for (let i = 0; i < at.length; i++) at[i] = f(like.x + (i % like.cols) * STEP, like.y + Math.floor(i / like.cols) * STEP);
  return { ...like, at };
}
/** Число сетки в точке мира (ближайший узел). */
export function read({ cols, rows, x: x0, y: y0, at }: Grid, x: number, y: number): number {
  const c = Math.max(0, Math.min(cols - 1, Math.round((x - x0) / STEP)));
  const r = Math.max(0, Math.min(rows - 1, Math.round((y - y0) / STEP)));
  return at[r * cols + c];
}

/** Линия равных чисел: отрезки по клеткам сетки. */
export function trace({ cols, rows, x: x0, y: y0, at }: Grid, level: number, path = new Path2D()): Path2D {
  for (let r = 0; r < rows - 1; r++)
    for (let q = 0; q < cols - 1; q++) {
      const i = r * cols + q;
      const above = at[i] > level;
      if (at[i + 1] > level === above && at[i + cols + 1] > level === above && at[i + cols] > level === above) continue;
      const v = [at[i], at[i + 1], at[i + cols + 1], at[i + cols]];
      const [x, y] = [q * STEP + x0, r * STEP + y0];
      const ends: Point[] = [];
      for (let k = 0; k < 4; k++) {
        const [a, b] = [v[k], v[(k + 1) % 4]];
        if (a > level === b > level) continue;
        const u = ((level - a) / (b - a)) * STEP;
        ends.push(k === 0 ? [x + u, y] : k === 1 ? [x + STEP, y + u] : k === 2 ? [x + STEP - u, y + STEP] : [x, y + STEP - u]);
      }
      for (let k = 0; k + 1 < ends.length; k += 2) {
        path.moveTo(...ends[k]);
        path.lineTo(...ends[k + 1]);
      }
    }
  return path;
}
