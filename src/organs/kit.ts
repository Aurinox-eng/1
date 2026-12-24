import { ACID_EDGES, EDGES, FLOW_EDGES } from '../level';
import { pointAt, type Vec } from '../pathing';

/** Общие кирпичики рисунков органов (`src/organs/<орган>.ts`): цвета, обводка дорожек, клетки, ткани из шума. Все размеры — пиксели мира. */
export type Ctx = CanvasRenderingContext2D;
export type Rgb = readonly [number, number, number];

/** Рисунок органа: фон, клетка под башню, дорожка, стенка организма. */
export interface Organ {
  /** Фон на всю карту (W × H; x0 — правый край организма). Рисуется один раз на карту, мягче остального. */
  ground(ctx: Ctx, W: number, H: number, x0: number): void;
  /** Клетка под башню: центр (x, y), сторона s; c и r — колонка и ряд (для зерна случайных чисел). */
  cell(ctx: Ctx, x: number, y: number, s: number, c: number, r: number): void;
  /** Дорожка шириной pw вместе с краями и стрелками хода. */
  road(ctx: Ctx, pw: number): void;
  /** Своё непроходимое препятствие органа (зуб) вместо общего рисунка. */
  block?(ctx: Ctx, x: number, y: number, s: number): void;
  /** Стенка организма: цвет слева, цвет справа, прожилки. */
  wall: readonly [string, string, string];
  /** Цвет тени там, куда башню не поставить: «r,g,b». */
  shade: string;
}

export const TAU = Math.PI * 2;

export const css = (c: Rgb, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
/** Цвет по светлоте 0…1, насыщенности и оттенку в градусах (пространство OKLCH): равная светлота выглядит одинаково светлой у любого оттенка. */
function oklch(light: number, chroma: number, hue: number): Rgb {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channel = (v: number): number => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  return [channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
/**
 * Краска карты: оттенок и сила цвета заданы, рисунок выбирает светлоту и прозрачность. Карты тёмные (решение владельца 24 декабря 2026), поэтому у всех одна лестница светлоты:
 * дно дорожки около 0,12, фон 0,15–0,3, клетка 0,3–0,45, тонкая линия по краю дорожки 0,7–0,78. Ярче — только стрелки, «+» и блики, и те прозрачные.
 */
export type Ink = (light: number, alpha?: number) => string;
export const ink = (hue: number, strength: number): Ink => (light, alpha = 1) => css(oklch(light, strength * light, hue), alpha);
/** То же для рельефа ткани: три числа вместо строки. */
export const inkRgb = (hue: number, strength: number, light: number): Rgb => oklch(light, strength * light, hue);
/** Тень на тёмной карте и слабое свечение дорожки цветом органа («r,g,b»). */
export const DARK = '2,4,10';
export const halo = (hue: number): string => oklch(0.55, 0.09, hue).map(Math.round).join(',');
/** Плавный переход 0 → 1 на отрезке a…b. */
const smooth = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Случайные числа 0…1 с постоянным зерном: рисунок каждый раз один и тот же и сходится на стыках кусков карты. */
export function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** Прямой градиент из списка цветов через равные промежутки. */
export function ramp(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, ...stops: string[]): CanvasGradient {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

// ───────────── дорожки ─────────────

function lineAlong(ctx: Ctx, pts: readonly Vec[]): void {
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}
/** Обводит все дорожки одной линией: стыки и слияния остаются без швов, а тень считается один раз. */
export function strokeAll(ctx: Ctx, width: number, style: string | CanvasGradient): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.beginPath();
  for (const e of EDGES) lineAlong(ctx, e.pts);
  ctx.stroke();
}
/** Сколько обводок складывают мягкую тень. */
const SHADOW_STEPS = 7;
/** Мягкая тень: стопка полупрозрачных обводок, каждая шире прежней. `shadowBlur` холста даёт то же, но на слабом телефоне он дольше всего остального рисунка. rgb — «r,g,b», spread — на сколько пикселей тень выходит за край, dy — сдвиг вниз. */
function shadowStack(ctx: Ctx, rgb: string, alpha: number, spread: number, dy: number, stroke: (extra: number, style: string) => void): void {
  const style = `rgba(${rgb},${1 - (1 - alpha * 0.65) ** (1 / SHADOW_STEPS)})`;
  ctx.save();
  ctx.translate(0, dy);
  for (let k = SHADOW_STEPS; k >= 1; k--) stroke(2 * spread * (k / SHADOW_STEPS), style);
  ctx.restore();
}
/** Тень под всеми дорожками шириной width. */
export function roadShadow(ctx: Ctx, width: number, rgb: string, alpha: number, spread: number, dy = 0): void {
  shadowStack(ctx, rgb, alpha, spread, dy, (extra, style) => strokeAll(ctx, width + extra, style));
}
/** Тень под фигурой shape (её контур строит сама функция); фигура рисуется после. */
export function castShadow(ctx: Ctx, shape: () => void, rgb: string, alpha: number, spread: number, dy = 0): void {
  shadowStack(ctx, rgb, alpha, spread, dy, (extra, style) => {
    shape();
    ctx.lineJoin = 'round';
    ctx.lineWidth = extra;
    ctx.strokeStyle = style;
    ctx.stroke();
  });
}
/** На сколько пикселей лента зоны проявляется и сходит на нет. */
const RIBBON_FADE = 70;
/** Лента вдоль части рёбер (зона на дорожке): в начале и в конце зоны цвет плавно сходит на нет. */
export function ribbon(ctx: Ctx, pick: (edge: number) => boolean, width: number, rgb: string, alpha: number): void {
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  for (const e of EDGES) {
    if (!pick(e.id)) continue;
    const head = EDGES.some((o) => o.to === e.from && pick(o.id)) ? 0 : RIBBON_FADE;
    const tail = EDGES.some((o) => o.from === e.to && pick(o.id)) ? 0 : RIBBON_FADE;
    const part = (s0: number, s1: number, style: string | CanvasGradient): void => {
      ctx.strokeStyle = style;
      ctx.beginPath();
      lineAlong(ctx, [pointAt(e, s0), ...e.pts.filter((_, i) => e.cum[i] > s0 && e.cum[i] < s1), pointAt(e, s1)]);
      ctx.stroke();
    };
    const fade = (s0: number, s1: number, a0: number, a1: number): void => {
      const p = pointAt(e, s0);
      const q = pointAt(e, s1);
      part(s0, s1, ramp(ctx, p.x, p.y, q.x, q.y, `rgba(${rgb},${a0})`, `rgba(${rgb},${a1})`));
    };
    if (head > 0) fade(0, head, 0, alpha);
    if (tail > 0) fade(e.length - tail, e.length, alpha, 0);
    part(head, e.length - tail, `rgba(${rgb},${alpha})`);
  }
}
/** Точки вдоль каждого ребра через step пикселей, первая — на offset: место, угол хода, путь от начала ребра, номер ребра. */
export function along(step: number, offset: number, cb: (x: number, y: number, angle: number, s: number, edge: number) => void): void {
  for (const e of EDGES) {
    let walked = 0;
    let next = offset;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1];
      const b = e.pts[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      while (walked + seg >= next) {
        const u = (next - walked) / seg;
        cb(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, Math.atan2(b.y - a.y, b.x - a.x), next, e.id);
        next += step;
      }
      walked += seg;
    }
  }
}
/** Свободна ли кромка дорожки edge: точка не ближе half к другим дорожкам (на развилках и слияниях блик или капля легли бы поперёк). */
export function rimFree(x: number, y: number, edge: number, half: number): boolean {
  for (const e of EDGES) {
    if (e.id === edge) continue;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1];
      const b = e.pts[i];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const l2 = vx * vx + vy * vy;
      const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / l2));
      if (Math.hypot(x - a.x - vx * u, y - a.y - vy * u) < half) return false;
    }
  }
  return true;
}
/** Стрелки хода цветом органа. На рёбрах течения и кислоты их нет: там свой рисунок зоны. Нет их и там, где ветки ещё не разошлись. */
export function arrows(ctx: Ctx, style: string): void {
  ctx.strokeStyle = style;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  along(110, 100, (x, y, a, s, id) => {
    const { length } = EDGES[id];
    if (length <= 200 || s > length - 80 || FLOW_EDGES.has(id) || ACID_EDGES.has(id) || !rimFree(x, y, id, 40)) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(7, 0);
    ctx.lineTo(-6, 12);
    ctx.stroke();
    ctx.restore();
  });
}

// ───────────── клетки ─────────────

/** Контур с bumps волнами по краю глубиной depth (доля радиуса); sx и sy растягивают. */
export function blob(ctx: Ctx, x: number, y: number, r: number, bumps: number, depth: number, phase = 0, sx = 1, sy = 1): void {
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * TAU;
    const rr = r * (1 + depth * Math.sin(a * bumps + phase));
    const px = x + Math.cos(a) * rr * sx;
    const py = y + Math.sin(a) * rr * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
/** Проба «космоса» (`space.ts`): своя площадка и свой знак места вместо обычных. */
export const skin: {
  pad: ((ctx: Ctx, shape: () => void, y: number, s: number, rim: string) => void) | null;
  plus: ((ctx: Ctx, x: number, y: number) => void) | null;
} = { pad: null, plus: null };
/** Знак «+»: сюда можно поставить башню. */
export function plus(ctx: Ctx, x: number, y: number, style: string): void {
  if (skin.plus) return skin.plus(ctx, x, y);
  ctx.strokeStyle = style;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 7, y);
  ctx.lineTo(x + 7, y);
  ctx.moveTo(x, y - 7);
  ctx.lineTo(x, y + 7);
  ctx.stroke();
}
/** Площадка под башню: своя форма у каждого органа, градиент сверху вниз, кайма и тень. */
export function pad(ctx: Ctx, shape: () => void, y: number, s: number, top: string, bottom: string, rim: string, shadow: string): void {
  if (skin.pad) return skin.pad(ctx, shape, y, s, rim);
  ctx.save();
  ctx.translate(0, 5);
  shape();
  ctx.fillStyle = shadow;
  ctx.fill();
  ctx.restore();
  shape();
  ctx.fillStyle = ramp(ctx, 0, y - s * 0.46, 0, y + s * 0.46, top, bottom);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}
/** Шарик со светом сверху слева. */
export function ball(ctx: Ctx, x: number, y: number, r: number, light: string, mid: string, dark: string): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
  g.addColorStop(0, light);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// ───────────── ткани из шума ─────────────

/** Размер картинки ткани: втрое мельче карты, при рисовании растягивается. */
export const NW = 668;
export const NH = 490;

/** Среднее по прямоугольнику (2·rx+1) × (2·ry+1): сначала строки, потом столбцы; за краем — крайнее значение. */
function boxBlur(src: Float32Array, w: number, h: number, rx: number, ry: number, tmp: Float32Array, out: Float32Array): void {
  const kx = 1 / (2 * rx + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const first = src[row];
    const last = src[row + w - 1];
    let sum = first * rx;
    for (let i = 0; i <= rx; i++) sum += src[row + i];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum * kx;
      sum += (x + rx + 1 < w ? src[row + x + rx + 1] : last) - (x >= rx ? src[row + x - rx] : first);
    }
  }
  const ky = 1 / (2 * ry + 1);
  const sums = new Float64Array(w);
  for (let i = -ry; i <= ry; i++) {
    const row = Math.max(0, i) * w;
    for (let x = 0; x < w; x++) sums[x] += tmp[row + x];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const add = Math.min(h - 1, y + ry + 1) * w;
    const drop = Math.max(0, y - ry) * w;
    for (let x = 0; x < w; x++) {
      out[row + x] = sums[x] * ky;
      sums[x] += tmp[add + x] - tmp[drop + x];
    }
  }
}
/** Лабиринт из полос одной ширины без повторов (−1…1): извилины, складки, губчатая кость. r — ширина полосы, sx и sy вытягивают её, bias сдвигает к светлому. */
export function labyrinth(r: number, steps: number, seed: number, bias = 0, sx = 1, sy = 1): Float32Array {
  const rnd = rng(seed);
  const field = (): Float32Array => new Float32Array(NW * NH);
  const [f, near, wide, tmp, half] = [field(), field(), field(), field(), field()];
  for (let i = 0; i < f.length; i++) f[i] = rnd() * 2 - 1;
  const size = (k: number): number => Math.max(1, Math.round(k));
  for (let k = 0; k < steps; k++) {
    boxBlur(f, NW, NH, size(r * 0.5 * sx), size(r * 0.5 * sy), tmp, half);
    boxBlur(half, NW, NH, size(r * 0.5 * sx), size(r * 0.5 * sy), tmp, near);
    boxBlur(near, NW, NH, size(r * 1.5 * sx), size(r * 1.5 * sy), tmp, wide);
    for (let i = 0; i < f.length; i++) f[i] = Math.max(-1, Math.min(1, (near[i] - wide[i]) * 5 + bias));
  }
  boxBlur(f, NW, NH, 2, 2, tmp, near);
  return near;
}
/** Картинка NW × NH: цвет каждой точки пишет paint(номер точки, пиксели, место в них). */
export function tissue(paint: (i: number, data: Uint8ClampedArray, at: number) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = NW;
  cv.height = NH;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(NW, NH);
  for (let i = 0; i < NW * NH; i++) paint(i, img.data, i * 4);
  c.putImageData(img, 0, 0);
  return cv;
}
/** Раскрашивает поле высот −1…1: три цвета по высоте и свет сверху слева силой light. */
export function relief(f: Float32Array, low: Rgb, mid: Rgb, high: Rgb, light: number): HTMLCanvasElement {
  return tissue((i, data, at) => {
    const x = i % NW;
    const y = (i - x) / NW;
    const v = f[i];
    const [a, b, k] = v < 0 ? [low, mid, smooth(-1, 0, v)] : [mid, high, smooth(0, 1, v)];
    const shade = (f[Math.min(NH - 1, y + 1) * NW + Math.min(NW - 1, x + 1)] - f[Math.max(0, y - 1) * NW + Math.max(0, x - 1)]) * light;
    for (let n = 0; n < 3; n++) data[at + n] = a[n] + (b[n] - a[n]) * k + shade;
    data[at + 3] = 255;
  });
}
