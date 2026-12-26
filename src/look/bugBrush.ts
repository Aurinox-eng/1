import { TAU, disc, inside, mix, polar, rgba, type Pen, type Point } from './pen';

/** Кисти бактерий плоского боя: ворс, жгутики, тело со светящимся краем, прожилки, панцирь. Голова вытянутых тел смотрит вверх. */

/** Повторяемые «случайные» числа: рисунок вида всегда один и тот же. */
export const dice = (seed: number): (() => number) => {
  let s = seed * 7919 + 17;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
};

export interface Hues {
  /** Светящийся край. */
  rim: string;
  /** Самое светлое: прожилки, кончики ворса. */
  hot: string;
  /** Тело: середина и край. */
  core: string;
  edge: string;
  /** Ворс у тела. */
  root: string;
  color: number;
}
export const huesOf = (color: number): Hues => ({
  color,
  rim: rgba(color, 1),
  hot: rgba(mix(color, 0xffffff, 0.55), 1),
  core: rgba(mix(color, 0x050a18, 0.66), 1),
  edge: rgba(mix(color, 0x050a18, 0.86), 1),
  root: rgba(mix(color, 0x050a18, 0.45), 1),
});

/** Волосок: сужается к кончику, изгибается волной; `sway` — сдвиг кончика вбок. */
export function hair(c: Pen, at: Point, angle: number, len: number, width: number, sway: number, root: string, tip: string): void {
  const [x, y] = at;
  const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
  const px = (l: number, s: number): Point => [x + ca * l - sa * s, y + sa * l + ca * s];
  const g = c.createLinearGradient(x, y, ...px(len, sway));
  g.addColorStop(0, root);
  g.addColorStop(1, tip);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(...px(0, -width));
  c.quadraticCurveTo(...px(len * 0.55, -width * 0.6 + sway * 0.1), ...px(len, sway));
  c.quadraticCurveTo(...px(len * 0.55, width * 0.6 + sway * 0.1), ...px(0, width));
  c.closePath();
  c.fill();
}

/** Жгутик: длинная волна, бегущая от тела к кончику. */
export function whip(c: Pen, at: Point, angle: number, len: number, width: number, wave: number, amp: number, phase: number, color: string, tip: string): void {
  const steps = 18;
  const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const s = Math.sin(k * wave * TAU - phase) * amp * k ** 0.8;
    points.push([at[0] + ca * len * k - sa * s, at[1] + sa * len * k + ca * s]);
  }
  c.lineCap = 'round';
  for (let i = 0; i < steps; i++) {
    c.lineWidth = width * (1 - (i / steps) * 0.72);
    c.strokeStyle = i > steps * 0.66 ? tip : color;
    c.beginPath();
    c.moveTo(...points[i]);
    c.lineTo(...points[i + 1]);
    c.stroke();
  }
}

/** Контур тела: точки по кругу; `at(a)` — расстояние от середины. */
export function blob(c: Pen, at: (a: number) => number, sx = 1, sy = 1): void {
  c.beginPath();
  const n = 96;
  for (let i = 0; i <= n; i++) {
    const a = (i * TAU) / n;
    const d = at(a);
    const [x, y] = [Math.cos(a) * d * sx, Math.sin(a) * d * sy];
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
}

/** Тело: заливка от тёмного края к чуть светлой середине, светящийся край в мягком ореоле. Контур уже задан. */
export function flesh(c: Pen, d: number, r: number, h: Hues, width: number): void {
  const g = c.createRadialGradient(0, -r * 0.15, 0, 0, 0, r * 1.1);
  g.addColorStop(0, h.core);
  g.addColorStop(1, h.edge);
  c.fillStyle = g;
  c.fill();
  c.save();
  c.shadowColor = h.rim;
  c.shadowBlur = width * 3.2 * d;
  c.lineWidth = width;
  c.strokeStyle = h.rim;
  c.stroke();
  c.restore();
}

/** Прожилки: ветвящиеся светящиеся трещины внутри круга радиуса r; `beat` — яркость от 0 до 1, `deep` — сколько раз ветка делится. */
export function veins(c: Pen, d: number, r: number, h: Hues, seed: number, count: number, width: number, beat: number, deep = 1): void {
  const roll = dice(seed);
  c.save();
  c.globalAlpha = 0.72 + 0.28 * beat;
  c.shadowColor = h.rim;
  c.shadowBlur = width * 4 * d;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = h.hot;
  const branch = (x: number, y: number, a: number, len: number, w: number, more: number): void => {
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    let [px, py, turn] = [x, y, a];
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      turn += (roll() - 0.5) * (deep > 1 ? 0.75 : 1.1);
      px += Math.cos(turn) * (len / steps);
      py += Math.sin(turn) * (len / steps);
      if (Math.hypot(px, py) > r) break;
      c.lineTo(px, py);
    }
    c.stroke();
    if (more <= 0) return;
    for (const s of [-1, 1]) branch(px, py, turn + s * (0.5 + roll() * 0.5), len * 0.62, w * 0.7, more - 1);
  };
  // одна ветка на сектор; у густой сети сектора почти ровные, и она заполняет всё тело
  const stray = deep > 1 ? 0.3 : 0.9;
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count + roll() * stray;
    branch(...(polar(a, r * (deep > 1 ? 0.04 : 0.12)) as [number, number]), a, (r * 0.52) / (1 + 0.1 * (deep - 1)), width, deep);
  }
  c.restore();
}

/** Ворс по кругу: `at(a)` — точка края. Волна бежит по кругу, поэтому тело кажется живым. */
export function fur(c: Pen, count: number, seed: number, len: number, width: number, t: number, h: Hues, edge: (a: number) => { p: Point; out: number }, lean = 0): void {
  const roll = dice(seed);
  for (let i = 0; i < count; i++) {
    const a = ((i + roll() * 0.7) * TAU) / count;
    const { p, out } = edge(a);
    const l = len * (0.6 + roll() * 0.65);
    const turn = (roll() - 0.5) * 0.7 + lean;
    hair(c, p, out + turn, l, width, Math.sin(t * TAU + a * 3 + roll() * 2) * l * 0.34, h.root, i % 3 ? h.rim : h.hot);
  }
}

export const round = (r: number) => (a: number): { p: Point; out: number } => ({ p: polar(a, r), out: a });
/** Край капсулы вдоль оси y: полудлина прямой части `half`, радиус `r`. */
export const pillEdge = (half: number, r: number) => (a: number): { p: Point; out: number } => {
  const total = 4 * half + TAU * r;
  let s = ((a / TAU) % 1) * total;
  if (s < 2 * half) return { p: [r, half - s], out: 0 };
  s -= 2 * half;
  if (s < Math.PI * r) return { p: [Math.cos(-s / r) * r, -half + Math.sin(-s / r) * r], out: -s / r };
  s -= Math.PI * r;
  if (s < 2 * half) return { p: [-r, -half + s], out: Math.PI };
  s -= 2 * half;
  const b = Math.PI - s / r;
  return { p: [Math.cos(b) * r, half + Math.sin(b) * r], out: b };
};
export const pill = (c: Pen, half: number, r: number): void => {
  c.beginPath();
  c.roundRect(-r, -half - r, r * 2, half * 2 + r * 2, r);
};

/** Скрученная нить внутри палочки: две светящиеся волны навстречу. */
export function thread(c: Pen, d: number, half: number, amp: number, turns: number, t: number, width: number, h: Hues): void {
  c.save();
  c.shadowColor = h.rim;
  c.shadowBlur = width * 3 * d;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = width;
  for (const [s, color] of [[-1, h.rim], [1, h.hot]] as const) {
    c.strokeStyle = color;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const y = (k * 2 - 1) * half;
      const x = Math.sin(k * turns * TAU - t * TAU) * amp * s * Math.sin(Math.PI * Math.min(1, k * 1.0 + 0.0001)) ** 0.35;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }
  c.restore();
}

/** Щупальца по кругу. */
export function whips(c: Pen, count: number, r: number, from: number, len: number, t: number, h: Hues, curl: number): void {
  const roll = dice(count * 31);
  for (let i = 0; i < count; i++) {
    const a = ((i + roll() * 0.5) * TAU) / count;
    whip(c, polar(a, r * from), a + (roll() - 0.5) * curl, r * len * (0.75 + roll() * 0.45), r * 0.055, 0.9, r * 0.1, t * TAU + i * 1.7, h.root, h.rim);
  }
}

/** Панцирь из `count` пластин: между ними светящиеся щели. */
export function shell(c: Pen, d: number, r: number, h: Hues, count: number, t: number, inner: number): void {
  const glow = 0.72 + 0.28 * wave(t);
  disc(c, 0, 0, r * 0.93, rgba(mix(h.color, 0x050a18, 0.62 - 0.2 * glow), 1));
  const gap = 0.05;
  for (let i = 0; i < count; i++) {
    const [a, b] = [(i * TAU) / count + gap, ((i + 1) * TAU) / count - gap];
    const m = (a + b) / 2;
    const push = r * 0.015 * wave(t, i / count);
    inside(c, ...polar(m, push), 0, 1, () => {
      c.beginPath();
      c.moveTo(...polar(a + 0.02, r * inner));
      c.lineTo(...polar(a, r * 0.94));
      c.quadraticCurveTo(...polar(a + 0.02, r), ...polar(a + 0.12, r * 1.0));
      c.quadraticCurveTo(...polar(m, r * 1.07), ...polar(b - 0.12, r * 1.0));
      c.quadraticCurveTo(...polar(b - 0.02, r), ...polar(b, r * 0.94));
      c.lineTo(...polar(b - 0.02, r * inner));
      c.quadraticCurveTo(...polar(m, r * inner * 0.92), ...polar(a + 0.02, r * inner));
      c.closePath();
      const g = c.createRadialGradient(0, 0, r * inner, 0, 0, r * 1.05);
      g.addColorStop(0, rgba(mix(h.color, 0x050a18, 0.8), 1));
      g.addColorStop(1, rgba(mix(h.color, 0x050a18, 0.5), 1));
      c.fillStyle = g;
      c.fill();
      c.lineWidth = r * 0.034;
      c.lineJoin = 'round';
      c.strokeStyle = h.rim;
      c.stroke();
    });
  }
  // середина: пластина-крышка с прожилками
  c.beginPath();
  for (let i = 0; i <= count; i++) {
    const p = polar((i * TAU) / count, r * inner * 0.8);
    if (i) c.lineTo(...p);
    else c.moveTo(...p);
  }
  c.closePath();
  flesh(c, d, r * inner * 0.8, h, r * 0.036);
  if (count === 6) veins(c, d, r * inner * 0.52, h, 61, 5, r * 0.036, glow);
}

/** Рисунок одного кадра: `t` — доля круга движения (0…1), `d` — плотность картинки (для размытия), `r` — радиус тела. Начало координат — середина тела. */
export type Painter = (c: Pen, t: number, d: number, h: Hues, r: number) => void;
/** Волна движения: −1…1, за круг возвращается в начало. */
export const wave = (t: number, shift = 0): number => Math.sin((t + shift) * TAU);

/** Вид или босс: размер и кадры картинки, цвет и рисунок. */
export interface Bug {
  /** Радиус тела, пикселей мира: по нему задан масштаб рисунка. */
  r: number;
  /** Рамка картинки в долях радиуса. */
  w: number;
  h: number;
  /** Где в рамке середина тела по высоте, доля. */
  cy: number;
  color: number;
  /** Сколько кадров в круге движения и кадров в секунду. */
  frames: number;
  fps: number;
  /** Тело вытянуто по ходу: игра поворачивает его по дорожке. */
  along?: boolean;
  /** Полудлина (вдоль рамки) и полуширина тела в долях радиуса — под телом ставится полоска прочности. */
  half: readonly [long: number, wide: number];
  paint: Painter;
}

/** Рисунок с ореолом цвета вида. */
export function lit(c: Pen, d: number, h: Hues, blur: number, draw: () => void): void {
  c.save();
  c.shadowColor = h.rim;
  c.shadowBlur = blur * d;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw();
  c.restore();
}

/** Плавный замкнутый контур: проходит между точками. */
export function smooth(c: Pen, pts: readonly Point[]): void {
  const n = pts.length;
  const mid = (i: number): Point => {
    const [a, b] = [pts[i % n], pts[(i + 1) % n]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  c.beginPath();
  c.moveTo(...mid(n - 1));
  for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(i));
  c.closePath();
}

/** Маленькое тело внутри большого: яйцо, зародыш, клетка колонии. `core` — доля светлой середины. */
export function cell(c: Pen, d: number, x: number, y: number, r: number, h: Hues, width: number, core = 0.34, squash = 1): void {
  inside(c, x, y, 0, 1, () => {
    blob(c, () => r, squash, 1 / squash);
    flesh(c, d, r, h, width);
    if (core > 0) disc(c, 0, 0, r * core, h.hot);
  });
}

/** Край тела, заданного расстоянием от середины: место волоска и направление наружу. */
export const shore = (at: (a: number) => number, k = 0.96) => (a: number): { p: Point; out: number } => ({
  p: polar(a, at(a) * k),
  out: a - Math.atan2((at(a + 0.02) - at(a - 0.02)) / 0.04, at(a)),
});

/** Звезда: `n` лучей, первый смотрит вверх; `reach(i)` — длина луча, `sharp` — насколько он узкий. */
export const starAt = (n: number, base: number, sharp: number, reach: (i: number) => number) => (a: number): number => {
  const q = a + Math.PI / 2;
  const i = ((Math.round((q * n) / TAU) % n) + n) % n;
  return base + reach(i) * ((1 + Math.cos(q * n)) / 2) ** sharp;
};

/** Пунктирная окружность, повёрнутая на `turn`: `count` штрихов, доля штриха `fill`. */
export function dashes(c: Pen, r: number, count: number, fill: number, turn: number, width: number, stroke: string): void {
  c.lineWidth = width;
  c.strokeStyle = stroke;
  for (let i = 0; i < count; i++) {
    const a = turn + (i * TAU) / count;
    c.beginPath();
    c.arc(0, 0, r, a, a + (TAU / count) * fill);
    c.stroke();
  }
}

/** Прерывистый край тела: `count` штрихов вдоль контура `at`, поворот `turn` в долях круга. */
export function broken(c: Pen, at: (a: number) => number, count: number, fill: number, turn: number, width: number, stroke: string): void {
  c.lineWidth = width;
  c.strokeStyle = stroke;
  for (let i = 0; i < count; i++) {
    c.beginPath();
    for (let q = 0; q <= 8; q++) c.lineTo(...polar((turn + (i + (q / 8) * fill) / count) * TAU, at((turn + (i + (q / 8) * fill) / count) * TAU)));
    c.stroke();
  }
}

/** Шипы по кругу: толстые у тела, острые на конце, чуть загнуты на `bend`. */
export function thorns(c: Pen, count: number, from: number, len: number, width: number, h: Hues, bend = 0, turn = 0): void {
  c.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    const a = turn + (i * TAU) / count;
    const tip = polar(a + bend, from + len);
    c.beginPath();
    c.moveTo(...polar(a - width, from));
    c.quadraticCurveTo(...polar(a - width * 0.25, from + len * 0.45), ...tip);
    c.quadraticCurveTo(...polar(a + width * 0.55, from + len * 0.35), ...polar(a + width, from));
    c.closePath();
    c.fillStyle = h.core;
    c.fill();
    c.lineWidth = len * 0.09;
    c.strokeStyle = h.rim;
    c.stroke();
  }
}
