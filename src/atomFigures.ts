/**
 * Созвездия древа «Атом»: у каждой башни вокруг её рисунка — контур в форме лекарства, по нему стоят узлы. Контур зеркален относительно оси, которая смотрит от ядра наружу,
 * и всегда вписан в одну и ту же внешнюю орбиту, поэтому башни разные, а древо остаётся симметричным.
 * Местные координаты: начало — середина башни, y — наружу от ядра, x — вправо; единица — пиксель мира при масштабе 1. Углы — от оси по часовой, градусы.
 */

export type Pt = readonly [x: number, y: number];
const DEG = Math.PI / 180;

export const polar = (deg: number, r: number): Pt => [Math.sin(deg * DEG) * r, Math.cos(deg * DEG) * r];

/** Дуга вокруг (x, y) от угла `a` к углу `b`. */
const arc = (x: number, y: number, r: number, a: number, b: number): Pt[] => {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / 6));
  return Array.from({ length: n + 1 }, (_, i) => {
    const [px, py] = polar(a + ((b - a) * i) / n, r);
    return [x + px, y + py] as const;
  });
};
const circle = (x: number, y: number, r: number): Pt[] => arc(x, y, r, 0, 360);

/** Плавная кривая через точки (Катмулл — Ром). */
const smooth = (...p: Pt[]): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const f = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
};
/** Контур, заданный расстоянием от середины. */
const radius = (r: (deg: number) => number): Pt[] => Array.from({ length: 61 }, (_, i) => polar(i * 3, r(i * 3)));
const cos = (deg: number): number => Math.cos(deg * DEG);

export interface Figure {
  /** Правая половина контура от верха оси до её низа. */
  half: Pt[];
  /** Углы семи узлов контура с каждой стороны; возле 90 пусто: там проходит дорога к соседней башне. */
  seats: readonly number[];
  /** Углы четырёх узлов внутренней орбиты с каждой стороны. */
  inner: readonly number[];
  /** Угол нижних узлов внешней орбиты, если обычный (`FOOT`) занят углом контура. */
  foot?: number;
  /** Тонкий рисунок лекарства внутри и вокруг контура: ломаные, рисуются и зеркально. */
  sketch: Pt[][];
  /** Цвет башни: туманность за ней и камни её узлов. */
  hue: readonly [light: string, main: string, deep: string];
}

const SEATS = [12.5, 34, 56, 79, 112, 133, 154] as const;
const INNER = [34, 68, 112, 146] as const;

export const FIGURES: Record<string, Figure> = {
  // капсула: полоса посередине и блик
  pill: { half: [...arc(0, 30, 89, 0, 90), ...arc(0, -30, 89, 90, 180)], seats: [13, 33, 54, 79, 112, 131, 153], inner: [32, 62, 116, 148], sketch: [[[56, 0], [89, 0]], arc(0, 30, 78, 14, 52)], hue: ['#e6f2ff', '#7db8ff', '#2a62c4'] },
  // флакон: горлышко, плечи, крышка
  syrup: {
    half: [[0, 114], [31, 114], [31, 100], ...smooth([31, 100], [44, 88], [78, 70], [92, 42]), [92, -70], ...arc(58, -70, 34, 90, 180), [0, -104]],
    seats: [15, 33, 57, 79, 112, 131, 153], inner: [32, 64, 114, 148], sketch: [[[0, 106], [31, 106]], [[0, 124], [24, 124], [24, 114]], [[56, -90], [84, -90]]], hue: ['#fff0d2', '#ffb24a', '#b85f16'],
  },
  // шипучая таблетка: круг и пузырьки
  fizz: { half: arc(0, 0, 112, 0, 180), seats: SEATS, inner: INNER, sketch: [circle(0, 128, 5), circle(17, 131, 3), circle(33, 126, 4.5), circle(8, 118, 2)], hue: ['#ffe4f3', '#ff78c0', '#ad2272'] },
  // шприц: игла, корпус, поршень
  syringe: {
    half: [[0, 113], [14, 112], [24, 103], [68, 90], [89, 68], [89, -78], [70, -94], [24, -100], [24, -111], [0, -111]],
    seats: [16, 36, 57, 79, 112, 132, 157], inner: [34, 66, 114, 146], sketch: [[[0, 113], [0, 139]], [[74, 34], [89, 34]], [[80, 17], [89, 17]], [[80, -32], [89, -32]], [[74, -50], [89, -50]], [[89, -72], [102, -72]], [[0, -122], [30, -122]]], hue: ['#dcfbff', '#56dcee', '#147a9e'],
  },
  // ампула: узкая шейка и круглый кончик
  ampule: {
    half: [...smooth([0, 115], [22, 112], [33, 101], [29, 91]), ...smooth([29, 91], [48, 84], [82, 62], [93, 28]), [93, -62], ...smooth([93, -62], [83, -86], [50, -106], [0, -113])],
    seats: [15, 32, 55, 79, 112, 132, 155], inner: [41, 71, 113, 146], sketch: [[[0, 91], [29, 91]], [[0, 85], [34, 85]]], hue: ['#dfe9ff', '#7c9cff', '#2c43b8'],
  },
  // лампа: лучи
  lamp: {
    half: [0, 13.5, 24, 34, 45, 56, 67.5, 79, 95.5, 112, 122.5, 133, 143.5, 154, 167, 180].map((d, i) => polar(d, i === 0 || i === 15 ? 98 : i === 1 ? 116 : i % 2 ? 122 : 98)), seats: [13.5, 34, 56, 79, 112, 133, 154], inner: INNER,
    sketch: [arc(0, 0, 91, 0, 180)], hue: ['#fff7d2', '#ffe066', '#b98412'],
  },
  // антибиотик: шестиугольник молекулы, двойные связи
  antibiotic: {
    half: [0, 30, 90, 150, 180].map((d) => polar(d, d % 180 ? 124 : 107.4)), seats: [11, 30, 54, 79, 110, 127, 150], inner: INNER, foot: 138,
    sketch: [[polar(0, 91), polar(25, 98)], [polar(35, 98), polar(82, 97)], [polar(98, 97), polar(145, 98)], [polar(155, 98), polar(180, 91)], [polar(30, 124), polar(30, 139)], [polar(150, 124), polar(150, 139)]], hue: ['#deffe8', '#62dc90', '#17804a'],
  },
  // витамин: пять долей
  vitamin: { half: radius((d) => 106 + 11 * cos(5 * d)), seats: SEATS, inner: INNER, sketch: [0, 72, 144].map((d) => [polar(d, 84), polar(d, 104)]), hue: ['#fff1cc', '#ffa040', '#bb5216'] },
  // холод: снежинка
  frost: {
    half: [0, 30, 60, 90, 120, 150, 180].map((d, i) => polar(d, i % 2 ? 124 : 96)), seats: [12, 30, 51, 79, 110, 128, 151], inner: INNER, foot: 139,
    sketch: [30, 90, 150].flatMap((d) => [[polar(d, 84), polar(d, 124)], [polar(d - 9, 116), polar(d, 102), polar(d + 9, 116)], [polar(d - 9, 102), polar(d, 90), polar(d + 9, 102)]]), hue: ['#f0fbff', '#a6e2fa', '#3b8dc4'],
  },
  // два пластыря крест-накрест
  patch: {
    half: radius((d) => { const a = (((d % 90) + 90) % 90) - 45; const [w, l] = [56, 67]; const s = Math.abs(Math.sin(a * DEG)); const cap = l * cos(a) + Math.sqrt(Math.max(0, w * w - (l * s) ** 2)); return Math.max(90, Math.min(w / Math.max(s, 1e-6), cap)); }),
    seats: [15, 33, 56, 77, 112, 130, 160], inner: INNER, sketch: [[polar(36, 88), polar(54, 88)], [polar(126, 88), polar(144, 88)], [polar(39, 100), polar(51, 100)], [polar(129, 100), polar(141, 100)]], hue: ['#ffeee4', '#ffb798', '#b55f42'],
  },
  // сыворотка: антитело, три плеча
  serum: { half: radius((d) => 108 - 13 * cos(3 * d)), seats: SEATS, inner: INNER, sketch: [[polar(60, 84), polar(60, 112)], [polar(180, 84), polar(180, 112)], [polar(48, 98), polar(60, 90), polar(72, 98)]], hue: ['#efe5ff', '#b691ff', '#6438b8'] },
  // спрей: раструб и капли
  spray: {
    half: [...smooth([0, 116], [50, 115], [88, 102], [108, 74]), [94, -16], [72, -92], ...smooth([72, -92], [54, -106], [26, -110], [0, -110])],
    seats: [14, 35, 55, 79, 112, 131, 154], inner: [34, 68, 112, 146], sketch: [circle(20, 131, 2.4), circle(48, 124, 2.4), circle(76, 110, 2.4), circle(98, 88, 2.4), [[0, -100], [44, -98]]], hue: ['#dcfff9', '#5cdcc6', '#157c70'],
  },
  // пробиотик: колония, шесть круглых лепестков
  probiotic: { half: radius((d) => 94 + 24 * Math.abs(cos(3 * d)) ** 0.6), seats: [13, 42, 60, 80, 114, 131, 162], inner: INNER, sketch: [60, 120, 180, 0].map((d) => { const [x, y] = polar(d, 98); return circle(x, y, 9); }), hue: ['#fae8ff', '#de90fb', '#8c36b0'] },
  // капля и трубка
  drip: { half: [...smooth([0, 114], [12, 104], [34, 90], [72, 62], [96, 18], [98, -34], [74, -80], [36, -104], [0, -111])], seats: [13, 34, 56, 78, 112, 133, 155], inner: [40, 72, 112, 146], sketch: [arc(0, -8, 90, 108, 150)], hue: ['#def1ff', '#5db2fb', '#1a5cae'] },
  // вакцина: щит
  vaccine: { half: [...smooth([0, 104], [30, 104], [62, 100], [88, 80]), ...smooth([88, 80], [97, 44], [95, -6], [76, -58], [40, -94], [0, -116])], seats: [12.5, 30, 62, 81, 112, 133, 156], inner: INNER, sketch: [[[0, 94], [30, 94], [58, 90], [78, 74]]], hue: ['#fff4da', '#eec670', '#9c6d20'] },
  // сорбент: чёрная дыра, четыре вытянутых луча
  sorbent: { half: radius((d) => 94 + 26 * Math.abs(cos(2 * d)) ** 1.7), seats: [13, 36, 57, 78, 112, 134, 157], inner: INNER, sketch: [arc(0, 0, 88, 20, 70), arc(0, 0, 88, 110, 160)], hue: ['#eef2ff', '#aab8d8', '#51618c'] },
};

/** Расстояние от середины до контура по углу. */
export function reach(f: Figure, deg: number): number {
  const a = Math.min(180, Math.abs(((deg + 540) % 360) - 180)) * DEG;
  const [ux, uy] = [Math.sin(a), Math.cos(a)];
  let best = 0;
  for (let i = 0; i + 1 < f.half.length; i++) {
    const [[x0, y0], [x1, y1]] = [f.half[i], f.half[i + 1]];
    const [dx, dy] = [x1 - x0, y1 - y0];
    const det = ux * dy - uy * dx;
    if (Math.abs(det) < 1e-9) continue;
    const r = (x0 * dy - y0 * dx) / det;
    const k = (x0 * uy - y0 * ux) / det;
    if (k >= -1e-6 && k <= 1 + 1e-6 && r > best) best = r;
  }
  return best;
}
