import { CONFIG } from '../config';
import { VIEW } from '../ui/Panel';
import { BLOCKED_TILES, EDGES, ENTRANCE_EDGES, LEVEL, PATH_TILES, WORLD, cellKey } from '../level';
import { pointAt, tileCenter, type Edge } from '../pathing';
import { INK, disc, line, polar, rgba, ring, type Pen, type Point } from './pen';
import { PLATE_R } from './towerSigns';

/** Поле боя плоским рисунком: тёмная ночь, тонкие линии ткани вокруг дорожек, сама дорожка — ровная лента, у левого края мембрана организма. */

/** Сколько поля видно за краями мира при самом дальнем виде (и запас на тряску карты): по бокам и сверху. */
export function spare(): { x: number; y: number } {
  const far = Math.min(VIEW.w / WORLD.w, VIEW.h / WORLD.h);
  return { x: Math.max(160, Math.ceil((VIEW.w / far - WORLD.w) / 2) + 40), y: Math.ceil((VIEW.h / far - WORLD.h) / 2 + VIEW.y / far) + 8 };
}
/** Половина ширины дорожки до её края. */
const LANE = CONFIG.map.pathWidth / 2 + 2;
/** Линии ткани: расстояние от середины дорожки и яркость. */
const FOLDS: readonly (readonly [at: number, alpha: number])[] = [[60, 0.4], [79, 0.3], [102, 0.23], [130, 0.18], [164, 0.14], [205, 0.105], [255, 0.08], [315, 0.06]];
/** Цвета слева направо: у организма, переход, посередине, у входа заразы. */
type Tones = readonly [ours: number, turn: number, mid: number, theirs: number];
const FOLD_INK: Tones = [0xdca25e, 0x9b7fb4, 0x6f8df0, 0x4fcf94];
/** Дуги внутри организма: отступ от мембраны, яркость, толщина. */
const INNER: readonly (readonly [back: number, alpha: number, width: number])[] = [[44, 0.42, 1.4], [62, 0.24, 1], [118, 0.2, 1.4], [170, 0.15, 1.4], [236, 0.1, 1.4], [316, 0.07, 1.4], [410, 0.05, 1.4], [520, 0.035, 1.4]];
/** Зелёный свет у входов заразы: насколько за краем мира его середина, радиус, яркость; `far` — где за краем гаснет дорожка. */
const FOG = { shift: 90, r: 640, alpha: 0.42, far: 420 };
/** Где по ширине мира поле меняет цвет: до `body` тепло организма, от `calm` до `stir` спокойная синева, от `germs` зелень заразы. */
const tone = (): { body: number; calm: number; stir: number; germs: number } => ({ body: WORLD.w * 0.2, calm: WORLD.w * 0.42, stir: WORLD.w * 0.56, germs: WORLD.w * 0.88 });
/** Цвет самого поля рядом с дорожкой: у организма, посередине, у входа заразы (0–255). */
const GLOW = [[30, 18, 40], [9, 13, 36], [2, 25, 36]] as const;
/** Дорожка: край, тень у края, середина. */
const LANE_INK: Readonly<Record<'edge' | 'shade' | 'floor', Tones>> = { edge: [0xf2bd68, 0xb193cf, 0x7c97ea, 0x55e08a], shade: [0x2c2030, 0x201d3a, 0x141c42, 0x122e30], floor: [0x392838, 0x292648, 0x1a2452, 0x16393a] };

/** Шаг сетки расстояний, пикселей мира. */
const STEP = 8;
/** Расстояния по сетке: `x`, `y` — где в мире её первый узел. */
interface Distance {
  cols: number;
  rows: number;
  x: number;
  y: number;
  at: Float32Array;
}

/** Расстояние до середины ближайшей дорожки: от точек дорожек расходится по сетке в два прохода. */
function pathDistance(): Distance {
  const pad = spare();
  const cols = Math.ceil((WORLD.w + pad.x * 2) / STEP) + 1;
  const rows = Math.ceil((WORLD.h + pad.y * 2) / STEP) + 1;
  const at = new Float32Array(cols * rows).fill(1e6);
  const [fromX, fromY] = [new Float32Array(cols * rows), new Float32Array(cols * rows)];
  const offer = (i: number, c: number, r: number, x: number, y: number): void => {
    const d = Math.hypot(c * STEP - pad.x - x, r * STEP - pad.y - y);
    if (d >= at[i]) return;
    at[i] = d;
    fromX[i] = x;
    fromY[i] = y;
  };
  const put = (x: number, y: number): void => {
    const [c, r] = [Math.round((x + pad.x) / STEP), Math.round((y + pad.y) / STEP)];
    if (c >= 0 && r >= 0 && c < cols && r < rows) offer(r * cols + c, c, r, x, y);
  };
  for (const edge of EDGES)
    for (let s = 0; s <= edge.length; s += 3) {
      const p = pointAt(edge, s);
      put(p.x, p.y);
    }
  // у входов дорожка продолжается за край карты
  for (const { pts } of ENTRANCE_EDGES) for (let x = pts[0].x; x < WORLD.w + pad.x; x += 4) put(x, pts[0].y);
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
              if (at[j] < 1e5) offer(i, c, r, fromX[j], fromY[j]);
            }
        }
      }
  return { cols, rows, x: -pad.x, y: -pad.y, at };
}

/** Сглаживание сетки: складки между дорожками становятся плавными, как у живой ткани. */
function soften(grid: Distance, reach: number): Distance {
  const { cols, rows } = grid;
  let from = grid.at;
  for (let pass = 0; pass < 2; pass++)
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

/** Линия равного расстояния: отрезки по клеткам сетки. */
function trace({ cols, rows, x: x0, y: y0, at }: Distance, level: number): Path2D {
  const path = new Path2D();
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

/** Мембрана организма — слегка выпуклая дуга: её x на высоте y. */
const ARC = 2600;
export const membraneX = (y: number): number => CONFIG.map.orgW - 6 - (y - WORLD.h / 2) ** 2 / (2 * ARC);
/** Рёбра, которые входят в организм, и высоты этих мест. */
const ends = (): Edge[] => EDGES.filter((e) => e.pts[e.pts.length - 1].x <= CONFIG.map.orgW + 4);
const gates = (): number[] => [...new Set(ends().map((e) => Math.round(e.pts[e.pts.length - 1].y)))];

/** Все дорожки одним путём; у входов и в организме — с продолжением. */
function lanes(): Path2D {
  const path = new Path2D();
  for (const edge of EDGES) edge.pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
  for (const { pts } of ENTRANCE_EDGES) {
    path.moveTo(pts[0].x, pts[0].y);
    path.lineTo(WORLD.w + FOG.far + 100, pts[0].y);
  }
  // в организме дорожка плавно выпрямляется и уходит влево
  for (const edge of ends()) {
    const { x, y, angle } = pointAt(edge, edge.length);
    const level = y + Math.sin(angle) * 40;
    path.moveTo(x, y);
    path.quadraticCurveTo(x + Math.cos(angle) * 40, level, x - 90, level);
    path.lineTo(-200, level);
  }
  return path;
}

/** Внутри организма: тёплая ночь, у мембраны светлее; дуги повторяют её изгиб, как кольца на древе. */
function paintInside(c: Pen, left: number, top: number, bottom: number): void {
  const edge = CONFIG.map.orgW;
  const mid = WORLD.h / 2;
  c.beginPath();
  c.moveTo(left, top);
  for (let y = top; y <= bottom; y += 10) c.lineTo(membraneX(y), y);
  c.lineTo(left, bottom);
  c.closePath();
  c.save();
  c.clip();
  const fill = c.createLinearGradient(edge - 620, 0, edge, 0);
  for (const [at, color] of [[0, '#070a1a'], [0.4, '#0c0914'], [0.66, '#170e17'], [0.88, '#2b1a1c'], [1, '#47291f']] as const) fill.addColorStop(at, color);
  c.fillStyle = fill;
  c.fillRect(left, top, edge - left, bottom - top);
  for (const [back, alpha, width] of INNER) {
    c.lineWidth = width;
    c.strokeStyle = rgba(0xffc56e, alpha);
    c.beginPath();
    for (let y = top; y <= bottom; y += 10) c.lineTo(membraneX(y) - back, y);
    c.stroke();
  }
  // риски между первыми двумя дугами, как у кругов древа
  for (let y = top; y <= bottom; y += 14) line(c, 1.2, rgba(0xffc56e, (Math.round((y - mid) / 14) % 5 ? 0.22 : 0.5)), [membraneX(y) - 44, y], [membraneX(y) - (Math.round((y - mid) / 14) % 5 ? 50 : 60), y]);
  c.restore();
}

/** Мембрана: два ряда жирных кислот — головки наружу и внутрь, хвостики навстречу; у дорожек — ворота. */
function paintMembrane(c: Pen, top: number, bottom: number): void {
  const holes = gates();
  const glow = (y: number, x: number): CanvasGradient => {
    const g = c.createLinearGradient(x - 60, y, x + 70, y);
    for (const [at, alpha] of [[0, 0], [0.45, 0.2], [0.55, 0.2], [1, 0]]) g.addColorStop(at, rgba(0xffa947, alpha));
    return g;
  };
  for (let y = top; y <= bottom; y += 4) {
    const x = membraneX(y);
    c.fillStyle = glow(y, x);
    c.fillRect(x - 60, y, 130, 4);
  }
  c.lineCap = 'round';
  const gap = 12.4;
  for (let i = 0, y = top; y <= bottom; i++, y += gap) {
    if (holes.some((h) => Math.abs(h - y) < LANE + 9)) continue;
    const x = membraneX(y);
    const turn = Math.atan2(-(y - WORLD.h / 2) / ARC, 1);
    for (const s of [-1, 1]) {
      const [hx, hy] = polar(turn, s * 11.5, x, y);
      for (const k of [-1.9, 1.9]) line(c, 1.4, rgba(0xf2a94a, 0.6), [hx, hy + k], [x + s * 1.4, y + k]);
      disc(c, hx, hy, 4.6, s > 0 ? INK.gold : INK.goldMid);
    }
  }
  for (const y of holes)
    for (const s of [-1, 1]) {
      const at = y + s * (LANE + 5);
      c.fillStyle = INK.gold;
      c.beginPath();
      c.roundRect(membraneX(at) - 21, at - 4.5, 42, 9, 4.5);
      c.fill();
    }
}

/** Рисунок поля для карты текущей партии: расчёты — один раз, затем его можно рисовать по кускам. */
export function fieldPainter(word: string, font: string): (c: Pen) => void {
  const field = soften(pathDistance(), 3);
  const { cols, rows, x: left, y: top, at } = field;
  const [right, bottom] = [WORLD.w - left, WORLD.h - top];
  const folds = FOLDS.map(([level, alpha]) => [trace(field, level), alpha] as const);
  const road = lanes();
  // отсвет дорожек на поле: маленькая картинка, растягивается на всё поле; зерно прячет ступени тёмных цветов
  const light = document.createElement('canvas');
  light.width = cols;
  light.height = rows;
  const lc = light.getContext('2d')!;
  const image = lc.createImageData(cols, rows);
  const { body, calm, stir, germs } = tone();
  const ease = (k: number): number => {
    const q = Math.max(0, Math.min(1, k));
    return q * q * (3 - 2 * q);
  };
  let seed = 7;
  const roll = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < at.length; i++) {
    // за краями мира поле уходит в темноту
    const x = left + (i % cols) * STEP;
    const out = Math.max(0, -x, x - WORLD.w) / 420;
    const k = Math.max(0, 1 - at[i] / 340) ** 1.5 * Math.max(0, 1 - out);
    const n = (roll() - 0.5) * 1.6;
    const warm = ease((calm - x) / (calm - body));
    const sick = ease((x - stir) / (germs - stir));
    const mix = (ch: 0 | 1 | 2): number => (GLOW[1][ch] + (GLOW[0][ch] - GLOW[1][ch]) * warm + (GLOW[2][ch] - GLOW[1][ch]) * sick) * k + n;
    image.data.set([7 + mix(0), 10 + mix(1), 26 + mix(2), 255], i * 4);
  }
  lc.putImageData(image, 0, 0);
  const stars = Array.from({ length: 90 }, () => ({ x: CONFIG.map.orgW + 30 + roll() * (right - CONFIG.map.orgW), y: top + roll() * (bottom - top), r: 0.5 + 0.8 * roll() ** 2, a: 0.12 + 0.36 * roll() }));

  return (c) => {
    /** Цвет поперёк мира: у организма, посередине, у входов; к `end` и внутри организма гаснет. */
    const across = ([ours, turn, mid, theirs]: Tones, end: number, alpha: number): CanvasGradient => {
      const from = -70;
      const g = c.createLinearGradient(from, 0, end, 0);
      const stops = [[from, ours, 0], [CONFIG.map.orgW, ours, 1], [body, ours, 1], [(body + calm) / 2, turn, 1], [calm, mid, 1], [stir, mid, 1], [germs, theirs, 1], [WORLD.w + 40, theirs, 0.6], [end, theirs, 0]] as const;
      for (const [x, color, a] of stops) g.addColorStop((x - from) / (end - from), rgba(color, a * alpha));
      return g;
    };
    c.imageSmoothingQuality = 'high';
    c.drawImage(light, left - STEP / 2, top - STEP / 2, cols * STEP, rows * STEP);
    // зелёный свет заразы: пятно у каждого входа, а не ровная полоса
    c.globalCompositeOperation = 'lighter';
    for (const { pts } of ENTRANCE_EDGES) {
      const [x, y] = [WORLD.w + FOG.shift, pts[0].y];
      const glow = c.createRadialGradient(x, y, 0, x, y, FOG.r);
      for (let q = 0; q <= 8; q++) glow.addColorStop(q / 8, rgba(0x1f9d5c, FOG.alpha * (0.5 + 0.5 * Math.cos((q / 8) * Math.PI)) ** 1.6));
      c.fillStyle = glow;
      c.fillRect(x - FOG.r, y - FOG.r, FOG.r * 2, FOG.r * 2);
    }
    c.globalCompositeOperation = 'source-over';
    for (const s of stars) disc(c, s.x, s.y, s.r, rgba(0xc9d8ff, s.a));
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 1.3;
    for (const [path, alpha] of folds) {
      c.strokeStyle = across(FOLD_INK, right, alpha);
      c.stroke(path);
    }
    paintInside(c, left, top, bottom);
    for (const [width, inks] of [[LANE * 2 + 2.2, LANE_INK.edge], [LANE * 2 - 2.2, LANE_INK.shade], [LANE * 2 - 26, LANE_INK.floor]] as const) {
      c.lineWidth = width;
      c.strokeStyle = across(inks, WORLD.w + FOG.far - 120, 1);
      c.stroke(road);
    }
    paintMembrane(c, top, bottom);
    c.save();
    c.translate(38, WORLD.h / 2);
    c.rotate(-Math.PI / 2);
    c.fillStyle = rgba(0xffd596, 0.72);
    c.font = `800 26px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText([...word].join('\u200a\u2009'), 0, 0);
    c.restore();
  };
}

/** Место под башню: клетка, её середина в мире и расстояние от неё до середины ближайшей дорожки. */
export interface Spot {
  key: string;
  x: number;
  y: number;
  far: number;
}

/** Все места, где можно поставить башню. */
export function freeCells(): Spot[] {
  const lane: Point[] = [];
  for (const e of EDGES)
    for (let s = 0; s < e.length; s += 20) {
      const p = pointAt(e, s);
      lane.push([p.x, p.y]);
    }
  const list: Spot[] = [];
  for (let col = 0; col < LEVEL.cols; col++)
    for (let row = 0; row < LEVEL.rows; row++) {
      const key = cellKey(col, row);
      if (PATH_TILES.has(key) || BLOCKED_TILES.has(key)) continue;
      const { x, y } = tileCenter(col, row);
      list.push({ key, x, y, far: Math.min(...lane.map(([px, py]) => Math.hypot(px - x, py - y))) });
    }
  return list;
}

/** Место под башню: прозрачный кружок размером с её основание; при выбранной башне в нём плюс. */
export function paintSpot(c: Pen, plus: boolean): void {
  disc(c, 0, 0, PLATE_R, 'rgba(255,255,255,0.13)');
  ring(c, 0, 0, PLATE_R, 1.7, 'rgba(255,255,255,0.7)');
  if (!plus) return;
  c.lineCap = 'round';
  line(c, 2.6, 'rgba(255,255,255,0.85)', [-7.5, 0], [7.5, 0]);
  line(c, 2.6, 'rgba(255,255,255,0.85)', [0, -7.5], [0, 7.5]);
}
