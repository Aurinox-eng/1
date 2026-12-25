import { EDGES, WORLD } from '../level';
import type { OrganId } from '../organSigns';
import { pointAt } from '../pathing';
import { STEP, fill, read, soften, trace, type Grid } from './fieldGrid';
import { TAU, polar, type Point } from './pen';

/** Узоры ткани: у каждого органа свой рисунок тонкими линиями вокруг дорожек. Цвет и яркость линий по месту задаёт `fieldArt.ts`. */

/** Линии узора: путь, толщина, яркость. */
export type Stroke = readonly [path: Path2D, width: number, alpha: number];
/** Поле, по которому рисуется узор: расстояния до дорожек и ряд случайных чисел, на одной карте всегда одинаковый. */
export interface Tissue {
  far: Grid;
  roll: () => number;
}
type Pattern = (field: Tissue) => Stroke[];

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Края поля: левый верхний и правый нижний углы. */
const span = ({ cols, rows, x, y }: Grid): readonly [number, number, number, number] => [x, y, x + (cols - 1) * STEP, y + (rows - 1) * STEP];

/** Занятые места: быстро отвечает, есть ли точка ближе `size`. */
class Crowd {
  private readonly bins = new Map<string, Point[]>();
  constructor(private readonly size: number) {}

  add(p: Point): void {
    const key = `${Math.floor(p[0] / this.size)},${Math.floor(p[1] / this.size)}`;
    const bin = this.bins.get(key);
    if (bin) bin.push(p);
    else this.bins.set(key, [p]);
  }

  has(x: number, y: number): boolean {
    const [q, w] = [Math.floor(x / this.size), Math.floor(y / this.size)];
    for (let a = q - 1; a <= q + 1; a++) for (let b = w - 1; b <= w + 1; b++) for (const p of this.bins.get(`${a},${b}`) ?? []) if (Math.hypot(p[0] - x, p[1] - y) < this.size) return true;
    return false;
  }
}

/** Точки не ближе `gap` друг к другу и не ближе `keep` к середине дорожки. */
function scatter({ far, roll }: Tissue, gap: number, keep: number, tries: number): Point[] {
  const [x0, y0, x1, y1] = span(far);
  const crowd = new Crowd(gap);
  const list: Point[] = [];
  for (let i = 0; i < tries; i++) {
    const p: Point = [x0 + roll() * (x1 - x0), y0 + roll() * (y1 - y0)];
    if (p[0] < 120 || read(far, ...p) < keep || crowd.has(...p)) continue;
    crowd.add(p);
    list.push(p);
  }
  return list;
}

/** Места вдоль обеих сторон дорожек через `gap`: в `off` от середины, не ближе `keep` друг к другу; отростки длиной `tip` не ближе `tipKeep`. `out` — направление от дорожки. */
function along({ far }: Tissue, gap: number, off: number, keep: number, tip: number, tipKeep: number): { x: number; y: number; out: number }[] {
  const [roots, tips] = [new Crowd(keep), new Crowd(tipKeep)];
  const list: { x: number; y: number; out: number }[] = [];
  for (const edge of EDGES)
    for (let s = gap / 2; s < edge.length; s += gap) {
      const p = pointAt(edge, s);
      for (const side of [-1, 1]) {
        const out = p.angle + (side * Math.PI) / 2;
        const [x, y] = polar(out, off, p.x, p.y);
        // чужая дорожка рядом: здесь отростку места нет
        if (read(far, x, y) < off - 7 || read(far, ...polar(out, 40, x, y)) < off + 16 || roots.has(x, y)) continue;
        const body = [0.12, 0.4, 0.7, 1].map((k) => polar(out, tip * k, x, y));
        if (body.some((q) => tips.has(...q))) continue;
        roots.add([x, y]);
        body.forEach((q) => tips.add(q));
        list.push({ x, y, out });
      }
    }
  return list;
}

/** Точка рисунка, повёрнутого на `turn` вокруг (x, y). */
const placer = (x: number, y: number, turn: number) => {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (a: number, b: number): [number, number] => [x + a * cos - b * sin, y + a * sin + b * cos];
};
/** Окружность, эллипс или дуга отдельной линией. */
function arc(path: Path2D, x: number, y: number, rx: number, ry = rx, turn = 0, from = 0, to = TAU): void {
  const at = placer(x, y, turn);
  path.moveTo(...at(Math.cos(from) * rx, Math.sin(from) * ry));
  path.ellipse(x, y, rx, ry, turn, from, to);
}
function chain(path: Path2D, points: readonly Point[], close = false): void {
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  if (close) path.closePath();
}

/** Линии равного расстояния вокруг дорожек, как высоты на карте: [расстояние, яркость]. */
const folds = (levels: readonly (readonly [number, number])[], width = 1.5): Pattern => ({ far }) => levels.map(([level, alpha]) => [trace(far, level), width, alpha] as const);

/** Линии равных чисел функции `f` через `gap`; `pair` — рядом с каждой вторая, тоньше. */
const waves = (gap: number, f: (x: number, y: number) => number, pair = 0): Pattern => ({ far }) => {
  const grid = fill(far, f);
  let [lo, hi] = [Infinity, -Infinity];
  for (const v of grid.at) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
  const [main, second] = [new Path2D(), new Path2D()];
  for (let level = Math.ceil(lo / gap) * gap; level < hi; level += gap) {
    trace(grid, level, main);
    if (pair) trace(grid, level + pair, second);
  }
  return [[main, 1.5, 0.85], [second, 1.2, 0.4]];
};

/** Рот: два ряда зубов вдоль дорожек, корнями наружу. */
const mouth: Pattern = (field) => {
  const teeth = new Path2D();
  for (const { x, y, out } of along(field, 4.5, 64, 46, 58, 33)) {
    const at = placer(x, y, out - Math.PI / 2);
    const curve = (...p: [number, number, number, number, number, number]): void => teeth.bezierCurveTo(...at(p[0], p[1]), ...at(p[2], p[3]), ...at(p[4], p[5]));
    teeth.moveTo(...at(-19, 14));
    curve(-24, -6, -16, -13, -8, -9);
    teeth.quadraticCurveTo(...at(0, -6), ...at(8, -9));
    curve(16, -13, 24, -6, 19, 14);
    curve(17, 34, 14, 62, 9, 62);
    curve(4, 62, 5, 30, 0, 30);
    curve(-5, 30, -4, 62, -9, 62);
    curve(-14, 62, -17, 34, -19, 14);
  }
  return [[teeth, 1.9, 1], ...folds([[196, 0.4], [226, 0.3], [262, 0.22], [306, 0.16]])(field)];
};

/** Ухо: улитка, одна спираль на всё поле с рисками. */
const ear: Pattern = () => {
  const [cx, cy, turn] = [WORLD.w * 0.53, WORLD.h * 0.5, 50];
  const r = (a: number): number => 12 + (turn * a) / TAU;
  const [spiral, ticks] = [new Path2D(), new Path2D()];
  spiral.moveTo(cx + r(0), cy);
  for (let a = 0; r(a) < 1500; a += Math.min(0.16, 9 / r(a))) spiral.lineTo(...polar(a, r(a), cx, cy));
  for (let a = 3; r(a) < 1500; a += 21 / r(a)) chain(ticks, [polar(a, r(a) + 5, cx, cy), polar(a, r(a) + 17, cx, cy)]);
  return [[spiral, 1.7, 1], [ticks, 1.2, 0.42]];
};

/** Кожа: чешуйки разной формы. */
const skin: Pattern = ({ far, roll }) => {
  const [x0, y0, x1, y1] = span(far);
  const size = 84;
  const rows: Point[][] = [];
  for (let y = y0 - size; y < y1 + size; y += size * 0.86) {
    const shift = (rows.length % 2) * size * 0.5;
    const row: Point[] = [];
    for (let x = x0 - size; x < x1 + size; x += size) row.push([x + shift + (roll() - 0.5) * 44, y + (roll() - 0.5) * 44]);
    rows.push(row);
  }
  // граница чешуек: где до двух ближайших середин поровну
  const edge = fill(far, (x, y) => {
    let [a, b] = [1e9, 1e9];
    const [row, col] = [Math.round((y - y0 + size) / (size * 0.86)), Math.round((x - x0 + size) / size)];
    for (let r = Math.max(0, row - 2); r <= Math.min(rows.length - 1, row + 2); r++)
      for (let q = Math.max(0, col - 2); q <= Math.min(rows[r].length - 1, col + 2); q++) {
        const d = Math.hypot(rows[r][q][0] - x, rows[r][q][1] - y);
        if (d < a) [a, b] = [d, a];
        else if (d < b) b = d;
      }
    return b - a;
  });
  return [[trace(edge, 8), 1.6, 1], [trace(edge, 26), 1.1, 0.34]];
};

/** Лёгкие: ветки бронхов с гроздьями пузырьков. */
const lungs: Pattern = ({ roll }) => {
  const crowd = new Crowd(40);
  const [twigs, bubbles] = [range(6).map(() => new Path2D()), new Path2D()];
  const grow = (x: number, y: number, a: number, len: number, depth: number): void => {
    const [x1, y1] = polar(a + (roll() - 0.5) * 0.5, len, x, y);
    twigs[depth].moveTo(x, y);
    twigs[depth].quadraticCurveTo(...polar(a, len * 0.55, x, y), x1, y1);
    if (depth > 0) {
      for (const s of [-1, 1]) grow(x1, y1, a + s * (0.42 + roll() * 0.22), len * (0.74 + roll() * 0.12), depth - 1);
      return;
    }
    if (crowd.has(x1, y1)) return;
    crowd.add([x1, y1]);
    arc(bubbles, x1, y1, 9);
    for (const i of range(6)) arc(bubbles, ...polar((i * TAU) / 6 + a, 17, x1, y1), 8);
  };
  for (const [x, y, a] of [[0.36, -0.02, 1.9], [0.7, -0.02, 1.3], [0.36, 1.02, -1.9], [0.7, 1.02, -1.3], [0.99, 0.5, Math.PI], [0.12, 0.5, 0]] as const) grow(WORLD.w * x, WORLD.h * y, a, 170, 5);
  return [...twigs.map((path, depth) => [path, 5 * 0.74 ** (5 - depth), 1] as const), [bubbles, 1.4, 0.9]];
};

/** Кишечник: ворсинки вдоль дорожек. */
const intestine: Pattern = (field) => {
  const [villi, cores] = [new Path2D(), new Path2D()];
  along(field, 4.6, 54, 17, 66, 12.5).forEach(({ x, y, out }, n) => {
    const len = 58 + 14 * Math.sin(n * 0.9);
    const at = placer(x, y, out - Math.PI / 2);
    villi.moveTo(...at(-6.5, 0));
    villi.lineTo(...at(-5.5, len));
    villi.arc(...at(0, len), 5.5, out + Math.PI / 2, out - Math.PI / 2, true);
    villi.lineTo(...at(6.5, 0));
    chain(cores, [at(0, 10), at(0, len - 4)]);
  });
  return [[villi, 1.6, 1], [cores, 1, 0.45], ...folds([[150, 0.6], [182, 0.42], [222, 0.3], [272, 0.2], [330, 0.14]])(field)];
};

/** Мочевой пузырь: круги на воде. */
const bladder: Pattern = (field) => {
  const drops = scatter(field, 210, 84, 9000);
  const rings: Stroke[] = [];
  for (let i = 0, r = 10; r < 230; i++, r += 13 + i * 2.4) {
    const path = new Path2D();
    for (const [x, y] of drops) arc(path, x, y, r);
    rings.push([path, 2.1 - i * 0.08, Math.max(0.25, 1 - i * 0.07)]);
  }
  return rings;
};

/** Почки: пирамиды — веера лучей под двойной дугой, повёрнутые от дорожки. */
const kidney: Pattern = (field) => {
  const { far } = field;
  const [bold, thin, cap, rim] = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  for (const [x, y] of scatter(field, 176, 96, 9000)) {
    const a = Math.atan2(read(far, x, y + 12) - read(far, x, y - 12), read(far, x + 12, y) - read(far, x - 12, y));
    const [px, py] = polar(a, -62, x, y);
    for (let i = -6; i <= 6; i++) chain(i % 2 ? thin : bold, [polar(a + i * 0.105, 26, px, py), polar(a + i * 0.105, 122, px, py)]);
    arc(cap, px, py, 130, 130, 0, a - 0.68, a + 0.68);
    arc(rim, px, py, 140, 140, 0, a - 0.7, a + 0.7);
    arc(cap, px, py, 18);
  }
  return [[bold, 1.4, 1], [thin, 1.4, 0.55], [cap, 1.7, 1], [rim, 1.2, 0.5]];
};

/** Печень: соты долек. */
const liver: Pattern = ({ far }) => {
  const [x0, y0, x1, y1] = span(far);
  const size = 66;
  const wide = size * Math.sqrt(3);
  const [cells, veins] = [new Path2D(), new Path2D()];
  for (let y = y0, row = 0; y < y1 + size; y += size * 1.5, row++)
    for (let x = x0 + ((row % 2) * wide) / 2; x < x1 + wide; x += wide) {
      const at = (k: number, r: number): Point => polar(Math.PI / 6 + (k * Math.PI) / 3, r, x, y);
      chain(cells, range(6).map((k) => at(k, size - 5)), true);
      for (const k of range(6)) {
        chain(veins, [at(k, 17), at(k, 44)]);
        chain(veins, [at(k + 0.5, 21), at(k + 0.5, 38)]);
      }
      arc(veins, x, y, 9);
    }
  return [[cells, 1.7, 1], [veins, 1.2, 0.5]];
};

/** Кровь: плывут красные клетки, часть повёрнута боком. */
const blood: Pattern = (field) => {
  const { roll } = field;
  const [rims, dents] = [new Path2D(), new Path2D()];
  for (const [x, y] of scatter(field, 74, 82, 26000)) {
    const [r, flat, turn] = [23 + roll() * 12, roll() < 0.42 ? 0.35 + roll() * 0.4 : 1, roll() * TAU];
    arc(rims, x, y, r, r * flat, turn);
    arc(dents, x, y, r * 0.46, r * 0.46 * flat, turn);
  }
  return [[rims, 1.7, 1], [dents, 1.3, 0.55]];
};

/** Лимфа: узлы и сосуды с клапанами между ними. */
const lymph: Pattern = (field) => {
  const nodes = scatter(field, 122, 84, 16000);
  const [walls, valves, rims, cores] = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const done = new Set<string>();
  nodes.forEach((p, i) => {
    arc(rims, ...p, 17);
    arc(cores, ...p, 10);
    arc(cores, ...p, 3.5);
    const near = nodes.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1]), j] as const).filter(([d]) => d > 1 && d < 240);
    for (const [d, j] of near.sort((a, b) => a[0] - b[0]).slice(0, 3)) {
      const key = `${Math.min(i, j)},${Math.max(i, j)}`;
      if (done.has(key)) continue;
      done.add(key);
      const at = placer(...p, Math.atan2(nodes[j][1] - p[1], nodes[j][0] - p[0]));
      for (const s of [-3.6, 3.6]) chain(walls, [at(18, s), at(d - 18, s)]);
      for (let s = 34; s < d - 28; s += 20) chain(valves, [at(s - 5, 3.6), at(s + 2, 0), at(s - 5, -3.6)]);
    }
  });
  return [[walls, 1.3, 0.8], [valves, 1.1, 0.6], [rims, 1.8, 1], [cores, 1.2, 0.6]];
};

/** Кости: кольца, из которых сложена кость, с точками клеток между ними. */
const bones: Pattern = (field) => {
  const { roll } = field;
  const [bold, thin, cells] = [new Path2D(), new Path2D(), new Path2D()];
  for (const [x, y] of scatter(field, 118, 70, 20000)) {
    const [p1, p2] = [roll() * 9, roll() * 9];
    const at = (a: number, r: number): Point => polar(a, r * (1 + 0.05 * Math.sin(a * 3 + p1) + 0.035 * Math.sin(a * 5 + p2)), x, y);
    for (const [r, path] of [[7, bold], [19, thin], [31, thin], [43, thin], [56, bold]] as const) chain(path, range(44).map((i) => at((i * TAU) / 44, r)), true);
    for (const r of [25, 37, 49]) for (let i = 0, n = Math.round(r / 4.6); i < n; i++) chain(cells, [at((i * TAU) / n + r - 2.4 / r, r), at((i * TAU) / n + r + 2.4 / r, r)]);
  }
  return [[bold, 1.75, 1], [thin, 1.25, 0.56], [cells, 1.9, 0.6]];
};

/** Сердце: строки кардиограммы. */
const heart: Pattern = ({ far }) => {
  const [x0, y0, x1, y1] = span(far);
  const beat = 430;
  const hump = (t: number, mid: number, wide: number): number => Math.exp(-(((t - mid) / wide) ** 2));
  const path = new Path2D();
  for (let y = y0 - 40, row = 0; y < y1 + 60; y += 38, row++) {
    const points: Point[] = [];
    for (let x = x0; x <= x1; x += 4) {
      const t = (((x + row * 47) % beat) + beat) % beat;
      points.push([x, y - 9 * hump(t, 110, 20) + 9 * hump(t, 166, 6) - 74 * hump(t, 184, 7) + 22 * hump(t, 201, 6) - 14 * hump(t, 282, 27)]);
    }
    chain(path, points);
  }
  return [[path, 1.6, 1]];
};

/** Мозг: извилины. Растут из случайных чисел: резкость и размытие много раз подряд. */
const brain: Pattern = ({ far, roll }) => {
  let grid: Grid = { ...far, at: new Float32Array(far.at.length).map(() => roll() - 0.5) };
  for (let n = 0; n < 16; n++) {
    const [near, wide] = [soften(grid, 1), soften(grid, 3)];
    grid = { ...grid, at: near.at.map((v, i) => Math.tanh((v - wide.at[i]) * 9)) };
  }
  grid = soften(grid, 1);
  return [[trace(grid, 0.12), 1.8, 1], [trace(grid, 0.5), 1.1, 0.4]];
};

/** Рисунок органа: средний цвет дорожки и линий, узор и гаснет ли он вдали от дорожек сам (`own` — яркость линий уже задана узором). */
export interface OrganLook {
  mid: number;
  lines: Pattern;
  own?: boolean;
}
export const THROAT: OrganLook = { mid: 0x7c97ea, own: true, lines: folds([[60, 0.4], [79, 0.3], [102, 0.23], [130, 0.18], [164, 0.14], [205, 0.105], [255, 0.08], [315, 0.06]], 1.3) };
export const ORGAN_LOOKS: Record<OrganId, OrganLook> = {
  throat: THROAT,
  /** Нос: струи воздуха. */
  nose: { mid: 0x57c6ea, lines: waves(27, (x, y) => y + 46 * Math.sin(x / 205 + y / 330) + 20 * Math.sin(x / 88 - y / 150)) },
  mouth: { mid: 0xb9cdf2, lines: mouth },
  ear: { mid: 0x6ea6ff, lines: ear },
  skin: { mid: 0xf0ae7a, lines: skin },
  lungs: { mid: 0x9c94ff, lines: lungs },
  /** Желудок: складки парами. */
  stomach: { mid: 0xb7c25a, lines: waves(58, (x, y) => x + 70 * Math.sin(y / 150 + x / 420) + 34 * Math.sin(y / 63 - x / 190), 13) },
  intestine: { mid: 0x4fc9a4, lines: intestine },
  bladder: { mid: 0xe8cf62, lines: bladder },
  kidney: { mid: 0xff9a78, lines: kidney },
  liver: { mid: 0xd58ba6, lines: liver },
  blood: { mid: 0xe65a86, lines: blood },
  lymph: { mid: 0xdcc98a, lines: lymph },
  bones: { mid: 0xcfe3ea, lines: bones },
  heart: { mid: 0xff70b0, lines: heart },
  brain: { mid: 0xb98cf5, lines: brain },
};
