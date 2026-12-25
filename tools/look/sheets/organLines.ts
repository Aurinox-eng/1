import { WORLD, EDGES } from '/src/level.ts';
import { pointAt } from '/src/pathing.ts';
import { TAU, type Pen, type Point } from '/src/look/pen.ts';

/** Сетка чисел по миру: `x`, `y` её первый узел, шаг `step`. */
export interface Grid { cols: number; rows: number; x: number; y: number; step: number; at: Float32Array }
export interface Geo { far: Grid; d: (x: number, y: number) => number; roll: () => number; trace: (g: Grid, level: number) => Path2D }
type Lines = (c: Pen, g: Geo) => void;

const make = (far: Grid, f: (x: number, y: number, i: number) => number): Grid => {
  const at = new Float32Array(far.cols * far.rows);
  for (let i = 0; i < at.length; i++) at[i] = f(far.x + (i % far.cols) * far.step, far.y + Math.floor(i / far.cols) * far.step, i);
  return { ...far, at };
};
const span = (g: Grid): [number, number, number, number] => [g.x, g.y, g.x + (g.cols - 1) * g.step, g.y + (g.rows - 1) * g.step];
const pen = (c: Pen, width: number, alpha: number): void => { c.lineWidth = width; c.strokeStyle = `rgba(255,255,255,${alpha})`; };
const arc = (c: Pen, x: number, y: number, r: number, a = 0, b = TAU): void => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const path = (c: Pen, pts: readonly Point[], close = false): void => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); c.stroke(); };
/** Точки не ближе `gap` друг к другу и `keep` к середине дорожки. */
function scatter(g: Geo, gap: number, keep: number, tries = 9000): Point[] {
  const [x0, y0, x1, y1] = span(g.far); const out: Point[] = [];
  for (let i = 0; i < tries; i++) { const p: Point = [x0 + g.roll() * (x1 - x0), y0 + g.roll() * (y1 - y0)]; if (g.d(...p) < keep || p[0] < 120) continue; if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > gap)) out.push(p); }
  return out;
}
/** Вдоль обеих сторон всех дорожек через `gap`: место на расстоянии `off` от середины и направление наружу. */
function* along(g: Geo, gap: number, off: number, keep: number, tip = 0, tipKeep = 0): Generator<{ x: number; y: number; out: number }> {
  const used: Point[] = [], tips: Point[] = [];
  const body = (x: number, y: number, a: number): Point[] => [0.12, 0.4, 0.7, 1].map((k) => [x + Math.cos(a) * tip * k, y + Math.sin(a) * tip * k]);
  for (const e of EDGES) for (let s = gap / 2; s < e.length; s += gap) { const p = pointAt(e, s); for (const side of [-1, 1]) { const out = p.angle + (side * Math.PI) / 2, x = p.x + Math.cos(out) * off, y = p.y + Math.sin(out) * off; if (g.d(x, y) < off - 7 || g.d(x + Math.cos(out) * 40, y + Math.sin(out) * 40) < off + 16) continue; if (used.some((q) => Math.hypot(q[0] - x, q[1] - y) < keep)) continue; const own = tip ? body(x, y, out) : []; if (own.some((e2) => tips.some((q) => Math.hypot(q[0] - e2[0], q[1] - e2[1]) < tipKeep))) continue; used.push([x, y]); tips.push(...own); yield { x, y, out }; } }
}
const contours = (levels: readonly (readonly [number, number])[]): Lines => (c, g) => { for (const [d, a] of levels) { pen(c, 1.5, a); c.stroke(g.trace(g.far, d)); } };
const waves = (gap: number, f: (x: number, y: number) => number, pair = 0): Lines => (c, g) => {
  const w = make(g.far, f); let lo = Infinity, hi = -Infinity; for (const v of w.at) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let l = Math.ceil(lo / gap) * gap; l < hi; l += gap) { pen(c, 1.5, 0.85); c.stroke(g.trace(w, l)); if (pair) { pen(c, 1.2, 0.4); c.stroke(g.trace(w, l + pair)); } }
};

export const ORGAN_LINES: Record<string, Lines> = {
  /** Горло: линии высот вокруг дорожки. */
  throat: contours([[60, 0.8], [79, 0.66], [102, 0.6], [130, 0.56], [164, 0.54], [205, 0.5], [255, 0.5], [315, 0.5]]),
  /** Нос: струи воздуха. */
  nose: waves(27, (x, y) => y + 46 * Math.sin(x / 205 + y / 330) + 20 * Math.sin(x / 88 - y / 150)),
  /** Рот: два ряда зубов вдоль дорожки. */
  mouth: (c, g) => {
    contours([[196, 0.4], [226, 0.3], [262, 0.22], [306, 0.16]])(c, g);
    for (const { x, y, out } of along(g, 4.5, 64, 46, 58, 33)) { c.save(); c.translate(x, y); c.rotate(out - Math.PI / 2); pen(c, 1.9, 1); c.beginPath(); c.moveTo(-19, 14); c.bezierCurveTo(-24, -6, -16, -13, -8, -9); c.quadraticCurveTo(0, -6, 8, -9); c.bezierCurveTo(16, -13, 24, -6, 19, 14); c.bezierCurveTo(17, 34, 14, 62, 9, 62); c.bezierCurveTo(4, 62, 5, 30, 0, 30); c.bezierCurveTo(-5, 30, -4, 62, -9, 62); c.bezierCurveTo(-14, 62, -17, 34, -19, 14); c.stroke(); c.restore(); }
  },
  /** Ухо: улитка, одна спираль на всё поле с рисками. */
  ear: (c, g) => {
    const [cx, cy] = [WORLD.w * 0.53, WORLD.h * 0.5], turn = 50; const pts: Point[] = [], ticks: [Point, Point][] = [];
    const at = (a: number): number => 12 + (turn * a) / TAU;
    for (let a = 0; at(a) < 1500; a += Math.min(0.16, 9 / at(a))) pts.push([cx + Math.cos(a) * at(a), cy + Math.sin(a) * at(a)]);
    for (let a = 3; at(a) < 1500; a += 21 / at(a)) { const r = at(a), n = Math.round((a * at(a)) / 21) % 1; void n; ticks.push([[cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5)], [cx + Math.cos(a) * (r + 17), cy + Math.sin(a) * (r + 17)]]); }
    pen(c, 1.7, 1); path(c, pts); pen(c, 1.2, 0.42); for (const t of ticks) path(c, t);
  },
  /** Кожа: чешуйки разной формы. */
  skin: (c, g) => {
    const pts: Point[] = []; const [x0, y0, x1, y1] = span(g.far); const s = 84; let row = 0;
    for (let y = y0 - s; y < y1 + s; y += s * 0.86, row++) for (let x = x0 - s; x < x1 + s; x += s) pts.push([x + (row % 2) * s * 0.5 + (g.roll() - 0.5) * 44, y + (g.roll() - 0.5) * 44]);
    const wide = Math.ceil((x1 - x0) / s) + 3; void wide;
    const f = make(g.far, (x, y) => { let a = 1e9, b = 1e9; for (const [px, py] of pts) { const dx = px - x; if (dx > 170 || dx < -170) continue; const d = dx * dx + (py - y) ** 2; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.sqrt(b) - Math.sqrt(a); });
    pen(c, 1.6, 1); c.stroke(g.trace(f, 8)); pen(c, 1.1, 0.34); c.stroke(g.trace(f, 26));
  },
  /** Лёгкие: ветки бронхов с гроздьями пузырьков. */
  lungs: (c, g) => {
    const taken: Point[] = [];
    const grow = (x: number, y: number, a: number, len: number, w: number, depth: number): void => {
      const bend = (g.roll() - 0.5) * 0.5, x1 = x + Math.cos(a + bend) * len, y1 = y + Math.sin(a + bend) * len; pen(c, w, 1); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * len * 0.55, y + Math.sin(a) * len * 0.55, x1, y1); c.stroke();
      if (depth === 0) { if (taken.some((q) => Math.hypot(q[0] - x1, q[1] - y1) < 40)) return; taken.push([x1, y1]); pen(c, 1.4, 0.9); arc(c, x1, y1, 9); for (let i = 0; i < 6; i++) arc(c, x1 + Math.cos((i * TAU) / 6 + a) * 17, y1 + Math.sin((i * TAU) / 6 + a) * 17, 8); return; }
      for (const s of [-1, 1]) grow(x1, y1, a + s * (0.42 + g.roll() * 0.22), len * (0.74 + g.roll() * 0.12), w * 0.74, depth - 1);
    };
    for (const [x, y, a] of [[0.36, -0.02, 1.9], [0.7, -0.02, 1.3], [0.36, 1.02, -1.9], [0.7, 1.02, -1.3], [0.99, 0.5, Math.PI], [0.12, 0.5, 0]] as const) grow(WORLD.w * x, WORLD.h * y, a, 170, 5, 5);
  },
  /** Желудок: складки парами. */
  stomach: waves(58, (x, y) => x + 70 * Math.sin(y / 150 + x / 420) + 34 * Math.sin(y / 63 - x / 190), 13),
  /** Кишечник: ворсинки вдоль дорожки. */
  intestine: (c, g) => {
    contours([[150, 0.6], [182, 0.42], [222, 0.3], [272, 0.2], [330, 0.14]])(c, g); let n = 0;
    for (const { x, y, out } of along(g, 4.6, 54, 17, 66, 12.5)) { const len = 58 + 14 * Math.sin(n++ * 0.9); c.save(); c.translate(x, y); c.rotate(out - Math.PI / 2); pen(c, 1.6, 1); c.beginPath(); c.moveTo(-6.5, 0); c.lineTo(-5.5, len); c.arc(0, len, 5.5, Math.PI, 0, true); c.lineTo(6.5, 0); c.stroke(); pen(c, 1, 0.45); c.beginPath(); c.moveTo(0, 10); c.lineTo(0, len - 4); c.stroke(); c.restore(); }
  },
  /** Мочевой пузырь: круги на воде. */
  bladder: (c, g) => { for (const [x, y] of scatter(g, 210, 84)) for (let i = 0, r = 10; r < 230; i++, r += 13 + i * 2.4) { pen(c, 2.1 - i * 0.08, Math.max(0.25, 1 - i * 0.07)); arc(c, x, y, r); } },
  /** Почки: пирамиды, веера лучей под двойной дугой. */
  kidney: (c, g) => {
    for (const [x, y] of scatter(g, 176, 96)) { const gx = g.d(x + 12, y) - g.d(x - 12, y), gy = g.d(x, y + 12) - g.d(x, y - 12), a = Math.atan2(gy, gx), px = x - Math.cos(a) * 62, py = y - Math.sin(a) * 62; for (let i = -6; i <= 6; i++) { const b = a + i * 0.105; pen(c, 1.4, i % 2 ? 0.55 : 1); path(c, [[px + Math.cos(b) * 26, py + Math.sin(b) * 26], [px + Math.cos(b) * 122, py + Math.sin(b) * 122]]); } pen(c, 1.7, 1); arc(c, px, py, 130, a - 0.68, a + 0.68); pen(c, 1.2, 0.5); arc(c, px, py, 140, a - 0.7, a + 0.7); arc(c, px, py, 18); }
  },
  /** Печень: соты долек. */
  liver: (c, g) => {
    const [x0, y0, x1, y1] = span(g.far), R = 66, w = R * Math.sqrt(3); let row = 0;
    for (let y = y0; y < y1 + R; y += R * 1.5, row++) for (let x = x0; x < x1 + w; x += w) { const cx = x + ((row % 2) * w) / 2, at = (k: number, r: number): Point => [cx + Math.cos(Math.PI / 6 + (k * Math.PI) / 3) * r, y + Math.sin(Math.PI / 6 + (k * Math.PI) / 3) * r]; pen(c, 1.7, 1); path(c, [0, 1, 2, 3, 4, 5].map((k) => at(k, R - 5)), true); pen(c, 1.2, 0.5); for (let k = 0; k < 6; k++) { path(c, [at(k, 17), at(k, 44)]); path(c, [at(k + 0.5, 21), at(k + 0.5, 38)]); } arc(c, cx, y, 9); }
  },
  /** Кровь: красные клетки плывут. */
  blood: (c, g) => { for (const [x, y] of scatter(g, 74, 82, 26000)) { const r = 23 + g.roll() * 12, flat = g.roll() < 0.42 ? 0.35 + g.roll() * 0.4 : 1, a = g.roll() * TAU; c.save(); c.translate(x, y); c.rotate(a); c.scale(1, flat); pen(c, 1.7 / Math.sqrt(flat), 1); arc(c, 0, 0, r); pen(c, 1.3 / Math.sqrt(flat), 0.55); arc(c, 0, 0, r * 0.46); c.restore(); } },
  /** Лимфа: сосуды с клапанами и узлами. */
  lymph: (c, g) => {
    const pts = scatter(g, 122, 84, 16000); const done = new Set<string>();
    pts.forEach((p, i) => { const near = pts.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1]), j] as const).filter(([d]) => d > 1).sort((a, b) => a[0] - b[0]).slice(0, 3); for (const [d, j] of near) { const key = [Math.min(i, j), Math.max(i, j)].join(); if (done.has(key) || d > 240) continue; done.add(key); const q = pts[j], a = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const s of [-1, 1]) { pen(c, 1.3, 0.8); path(c, [[p[0] + Math.cos(a) * 18 - Math.sin(a) * s * 3.6, p[1] + Math.sin(a) * 18 + Math.cos(a) * s * 3.6], [q[0] - Math.cos(a) * 18 - Math.sin(a) * s * 3.6, q[1] - Math.sin(a) * 18 + Math.cos(a) * s * 3.6]]); } for (let s = 34; s < d - 28; s += 20) { const x = p[0] + Math.cos(a) * s, y = p[1] + Math.sin(a) * s; pen(c, 1.1, 0.6); path(c, [[x - Math.cos(a) * 5 - Math.sin(a) * 3.6, y - Math.sin(a) * 5 + Math.cos(a) * 3.6], [x + Math.cos(a) * 2, y + Math.sin(a) * 2], [x - Math.cos(a) * 5 + Math.sin(a) * 3.6, y - Math.sin(a) * 5 - Math.cos(a) * 3.6]]); } } });
    for (const [x, y] of pts) { pen(c, 1.8, 1); arc(c, x, y, 17); pen(c, 1.2, 0.6); arc(c, x, y, 10); arc(c, x, y, 3.5); }
  },
  /** Кости: кольца остеонов. */
  bones: (c, g) => { for (const [x, y] of scatter(g, 118, 70, 20000)) { const p1 = g.roll() * 9, p2 = g.roll() * 9; const at = (a: number, r: number): Point => [x + Math.cos(a) * r * (1 + 0.05 * Math.sin(a * 3 + p1) + 0.035 * Math.sin(a * 5 + p2)), y + Math.sin(a) * r * (1 + 0.05 * Math.sin(a * 3 + p1) + 0.035 * Math.sin(a * 5 + p2))]; for (const [r, al, w] of [[7, 1, 1.8], [19, 0.5, 1.2], [31, 0.7, 1.3], [43, 0.5, 1.2], [56, 1, 1.7]] as const) { pen(c, w, al); path(c, Array.from({ length: 44 }, (_, i) => at((i * TAU) / 44, r)), true); } for (const r of [25, 37, 49]) for (let i = 0, n = Math.round(r / 4.6); i < n; i++) { const a = (i * TAU) / n + r; pen(c, 1.9, 0.6); path(c, [at(a - 2.4 / r, r), at(a + 2.4 / r, r)]); } } },
  /** Сердце: строки кардиограммы. */
  heart: (c, g) => {
    const [x0, y0, x1, y1] = span(g.far), beat = 430; const hump = (t: number, m: number, w: number): number => Math.exp(-(((t - m) / w) ** 2)); let row = 0;
    for (let y = y0 - 40; y < y1 + 60; y += 38, row++) { const pts: Point[] = []; for (let x = x0; x <= x1; x += 4) { const t = (((x + row * 47) % beat) + beat) % beat; pts.push([x, y - 9 * hump(t, 110, 20) + 9 * hump(t, 166, 6) - 74 * hump(t, 184, 7) + 22 * hump(t, 201, 6) - 14 * hump(t, 282, 27)]); } pen(c, 1.6, 1); path(c, pts); }
  },
  /** Мозг: извилины. */
  brain: (c, g) => {
    const { cols, rows } = g.far; let v = new Float32Array(cols * rows).map(() => g.roll() - 0.5);
    const blur = (src: Float32Array, reach: number): Float32Array => { let from = src; for (const [step, count, lines, jump] of [[1, cols, rows, cols], [cols, rows, cols, 1], [1, cols, rows, cols], [cols, rows, cols, 1]]) { const to = new Float32Array(from.length); for (let l = 0; l < lines; l++) { const base = l * jump, get = (i: number): number => from[base + Math.max(0, Math.min(count - 1, i)) * step]; let sum = 0; for (let i = -reach; i <= reach; i++) sum += get(i); for (let i = 0; i < count; i++) { to[base + i * step] = sum / (reach * 2 + 1); sum += get(i + reach + 1) - get(i - reach); } } from = to; } return from; };
    for (let n = 0; n < 16; n++) { const a = blur(v, 1), b = blur(v, 3); v = a.map((x, i) => Math.tanh((x - b[i]) * 9)); }
    const f = { ...g.far, at: blur(v, 1) }; pen(c, 1.8, 1); c.stroke(g.trace(f, 0.12)); pen(c, 1.1, 0.4); c.stroke(g.trace(f, 0.5));
  },
};
