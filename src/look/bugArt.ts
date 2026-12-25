import { TAU, disc, inside, mix, polar, rgba, type Pen, type Point } from './pen';

/** Бактерии плоским рисунком: тёмное тело, светящийся край, прожилки и ворс — как у огромной бактерии заставки. Голова вытянутых тел смотрит вверх. */
export type BugId = 'coccus' | 'rod' | 'swarm' | 'runner' | 'splitter' | 'armored' | 'slick' | 'colony' | 'leader' | 'armadillo' | 'queen' | 'giant';

/** Рисунок вида: радиус тела в пикселях мира (по нему задан масштаб), рамка картинки в долях радиуса, цвет, сколько кадров в круге движения и кадров в секунду. */
export interface BugSpec {
  r: number;
  w: number;
  h: number;
  /** Где в рамке середина тела по высоте, доля. */
  cy: number;
  color: number;
  frames: number;
  fps: number;
  /** Тело вытянуто по ходу: игра поворачивает его по дорожке. */
  along?: boolean;
  /** Полудлина (вдоль рамки) и полуширина тела в долях радиуса — под телом ставится полоска прочности. */
  half: readonly [long: number, wide: number];
}
export const BUGS: Record<BugId, BugSpec> = {
  coccus: { r: 30, w: 3, h: 3, cy: 0.5, color: 0x4be37f, frames: 12, fps: 11, half: [1.02, 1.02] },
  rod: { r: 22, w: 3.4, h: 6.6, cy: 0.5, color: 0x55b4ff, frames: 12, fps: 14, along: true, half: [2.3, 0.9] },
  swarm: { r: 14, w: 3, h: 4.6, cy: 0.36, color: 0x4fe8d2, frames: 10, fps: 20, along: true, half: [0.95, 0.75] },
  runner: { r: 20, w: 3, h: 6, cy: 0.33, color: 0xff62c8, frames: 10, fps: 20, along: true, half: [1.45, 0.75] },
  splitter: { r: 27, w: 3.2, h: 3.2, cy: 0.5, color: 0xff9238, frames: 14, fps: 12, half: [0.85, 1.2] },
  armored: { r: 48, w: 2.5, h: 2.5, cy: 0.5, color: 0xa87bff, frames: 10, fps: 8, half: [0.97, 0.97] },
  slick: { r: 28, w: 2.8, h: 3.6, cy: 0.36, color: 0xbde64a, frames: 12, fps: 11, along: true, half: [1.5, 0.96] },
  colony: { r: 60, w: 2.7, h: 2.7, cy: 0.5, color: 0x4be37f, frames: 12, fps: 9, half: [1, 1] },
  leader: { r: 34, w: 3.6, h: 6.8, cy: 0.5, color: 0x55b4ff, frames: 12, fps: 11, along: true, half: [2.4, 1] },
  armadillo: { r: 66, w: 2.6, h: 2.6, cy: 0.5, color: 0xa87bff, frames: 10, fps: 8, half: [1, 1] },
  queen: { r: 60, w: 3, h: 3, cy: 0.5, color: 0x4fe8d2, frames: 12, fps: 10, half: [1, 1] },
  giant: { r: 84, w: 3.2, h: 3.2, cy: 0.5, color: 0x4be37f, frames: 12, fps: 9, half: [1, 1] },
};

/** Повторяемые «случайные» числа: рисунок вида всегда один и тот же. */
const dice = (seed: number): (() => number) => {
  let s = seed * 7919 + 17;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
};

interface Hues {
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
const huesOf = (color: number): Hues => ({
  color,
  rim: rgba(color, 1),
  hot: rgba(mix(color, 0xffffff, 0.55), 1),
  core: rgba(mix(color, 0x050a18, 0.66), 1),
  edge: rgba(mix(color, 0x050a18, 0.86), 1),
  root: rgba(mix(color, 0x050a18, 0.45), 1),
});

/** Волосок: сужается к кончику, изгибается волной; `sway` — сдвиг кончика вбок. */
function hair(c: Pen, at: Point, angle: number, len: number, width: number, sway: number, root: string, tip: string): void {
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
function whip(c: Pen, at: Point, angle: number, len: number, width: number, wave: number, amp: number, phase: number, color: string, tip: string): void {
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
function blob(c: Pen, at: (a: number) => number, sx = 1, sy = 1): void {
  c.beginPath();
  const n = 48;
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
function flesh(c: Pen, d: number, r: number, h: Hues, width: number): void {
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
function veins(c: Pen, d: number, r: number, h: Hues, seed: number, count: number, width: number, beat: number, deep = 1): void {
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
function fur(c: Pen, count: number, seed: number, len: number, width: number, t: number, h: Hues, edge: (a: number) => { p: Point; out: number }, lean = 0): void {
  const roll = dice(seed);
  for (let i = 0; i < count; i++) {
    const a = ((i + roll() * 0.7) * TAU) / count;
    const { p, out } = edge(a);
    const l = len * (0.6 + roll() * 0.65);
    const turn = (roll() - 0.5) * 0.7 + lean;
    hair(c, p, out + turn, l, width, Math.sin(t * TAU + a * 3 + roll() * 2) * l * 0.34, h.root, i % 3 ? h.rim : h.hot);
  }
}

const round = (r: number) => (a: number): { p: Point; out: number } => ({ p: polar(a, r), out: a });
/** Край капсулы вдоль оси y: полудлина прямой части `half`, радиус `r`. */
const pillEdge = (half: number, r: number) => (a: number): { p: Point; out: number } => {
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
const pill = (c: Pen, half: number, r: number): void => {
  c.beginPath();
  c.roundRect(-r, -half - r, r * 2, half * 2 + r * 2, r);
};

/** Рисунок одного кадра: `t` — доля круга движения (0…1), `d` — плотность картинки (для размытия). Начало координат — середина тела, радиус — `BUGS[id].r`. */
type Painter = (c: Pen, t: number, d: number, h: Hues, r: number) => void;
const wave = (t: number, shift = 0): number => Math.sin((t + shift) * TAU);

const PAINT: Record<BugId, Painter> = {
  /** Обычная: круглая, в коротком ворсе, внутри светится сеть прожилок. */
  coccus: (c, t, d, h, r) => {
    const body = r * 0.76;
    fur(c, 44, 3, r * 0.42, r * 0.05, t, h, round(body * 0.95));
    blob(c, (a) => body * (1 + 0.022 * Math.sin(a * 3 + t * TAU)));
    flesh(c, d, body, h, r * 0.075);
    veins(c, d, body * 0.7, h, 11, 5, r * 0.07, 0.5 + 0.5 * wave(t));
  },
  /** Палочка: длинная, с двумя жгутиками сзади; внутри светится скрученная нить. */
  rod: (c, t, d, h, r) => {
    const [half, w] = [r * 1.42, r * 0.86];
    for (const s of [-1, 1]) whip(c, [s * w * 0.35, half + w * 0.8], Math.PI / 2 + s * 0.12, r * 1.9, r * 0.13, 1.35, r * 0.3, t * TAU + (s > 0 ? 1.2 : 0), h.root, h.rim);
    fur(c, 46, 5, r * 0.36, r * 0.05, t, h, pillEdge(half, w * 0.94));
    pill(c, half, w);
    flesh(c, d, half + w, h, r * 0.1);
    thread(c, d, half * 1.02, w * 0.42, 2.4, t, r * 0.11, h);
  },
  /** Рой: маленькая капля с одним быстрым жгутиком. */
  swarm: (c, t, d, h, r) => {
    whip(c, [0, r * 0.75], Math.PI / 2, r * 2.1, r * 0.2, 1.2, r * 0.42, t * TAU, h.root, h.rim);
    blob(c, (a) => r * (0.8 + 0.1 * Math.sin(a)), 0.88, 1.05);
    flesh(c, d, r, h, r * 0.14);
    disc(c, 0, r * 0.02, r * 0.27, h.hot);
  },
  /** Бегун: острый нос, три длинных жгутика. */
  runner: (c, t, d, h, r) => {
    for (const s of [-1, 0, 1]) whip(c, [s * r * 0.3, r * 0.95], Math.PI / 2 + s * 0.16, r * (s ? 2.3 : 2.75), r * 0.13, 1.3, r * 0.3, t * TAU + s, h.root, h.rim);
    c.beginPath();
    c.moveTo(0, -r * 1.7);
    c.bezierCurveTo(r * 0.75, -r * 0.8, r * 1.02, r * 0.1, r * 0.56, r * 0.92);
    c.quadraticCurveTo(0, r * 1.36, -r * 0.56, r * 0.92);
    c.bezierCurveTo(-r * 1.02, r * 0.1, -r * 0.75, -r * 0.8, 0, -r * 1.7);
    c.closePath();
    flesh(c, d, r * 1.2, h, r * 0.11);
    inside(c, 0, 0, 0, 1, () => thread(c, d, r * 0.72, r * 0.24, 1.5, t, r * 0.12, h));
  },
  /** Делящаяся: два тела с перетяжкой, она дышит — вот-вот разойдутся (овал Кассини). */
  splitter: (c, t, d, h, r) => {
    const [a, b] = [r * 0.78, r * (0.858 + 0.012 * wave(t))];
    const edge = (q: number): Point => {
      const k = Math.sqrt(a * a * Math.cos(2 * q) + Math.sqrt(b ** 4 - (a * a * Math.sin(2 * q)) ** 2));
      return [Math.cos(q) * k, Math.sin(q) * k * 1.42];
    };
    fur(c, 52, 7, r * 0.32, r * 0.05, t, h, (q) => {
      const [p, from, to] = [edge(q), edge(q - 0.03), edge(q + 0.03)];
      return { p: [p[0] * 0.96, p[1] * 0.96], out: Math.atan2(from[0] - to[0], to[1] - from[1]) };
    });
    c.beginPath();
    for (let i = 0; i < 72; i++) c.lineTo(...edge((i * TAU) / 72));
    c.closePath();
    flesh(c, d, r * 1.05, h, r * 0.085);
    for (const s of [-1, 1]) inside(c, s * r * 0.58, 0, s > 0 ? 0.6 : 2.2, 1, () => veins(c, d, r * 0.44, h, 21, 4, r * 0.075, 0.5 + 0.5 * wave(t, s * 0.25)));
  },
  /** Бронированная: шесть твёрдых пластин, в щелях светится тело; ворса нет. */
  armored: (c, t, d, h, r) => shell(c, d, r * 0.9, h, 6, t, 0.5),
  /** Слизень: гладкое тело скользит в прозрачной слизи, она тянется за ним хвостом; ворса нет. */
  slick: (c, t, d, h, r) => {
    const drop = (w: number, head: number, tail: number, sway: number): void => {
      const tip = sway * wave(t);
      c.beginPath();
      c.moveTo(0, -r * head);
      c.bezierCurveTo(r * w * 0.56, -r * head, r * w, -r * head * 0.52, r * w, 0);
      c.bezierCurveTo(r * w, r * 0.78, r * 0.2 + tip * 0.4, r * tail * 0.56, tip, r * tail);
      c.bezierCurveTo(-r * 0.2 + tip * 0.4, r * tail * 0.56, -r * w, r * 0.78, -r * w, 0);
      c.bezierCurveTo(-r * w, -r * head * 0.52, -r * w * 0.56, -r * head, 0, -r * head);
      c.closePath();
    };
    drop(0.96, 1, 2.1, r * 0.3);
    c.fillStyle = rgba(h.color, 0.15);
    c.fill();
    c.lineWidth = r * 0.05;
    c.strokeStyle = rgba(h.color, 0.55);
    c.stroke();
    drop(0.7, 0.74, 1.4, r * 0.18);
    flesh(c, d, r * 0.95, h, r * 0.08);
    // внутри плывут три пузыря, они поднимаются к голове один за другим
    for (const i of [0, 1, 2]) {
      const k = (t + i / 3) % 1;
      const y = r * (0.72 - k * 1.18);
      c.globalAlpha = Math.sin(k * Math.PI) ** 0.6;
      c.lineWidth = r * 0.07;
      c.strokeStyle = h.hot;
      c.beginPath();
      c.ellipse(Math.sin(k * 5 + i * 2) * r * 0.16, y, r * (0.13 + 0.07 * k), r * (0.15 + 0.08 * k), 0, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
  /** Колония: семь тел в общем ворсе. */
  colony: (c, t, d, h, r) => {
    fur(c, 78, 9, r * 0.27, r * 0.024, t, h, round(r * 0.84));
    whips(c, 7, r, 0.8, 0.42, t, h, 0.3);
    const cells: Point[] = [...Array.from({ length: 6 }, (_, i) => polar((i * TAU) / 6 + 0.26, r * (0.54 + 0.014 * wave(t, i / 6)))), [0, 0]];
    for (const [i, [x, y]] of cells.entries())
      inside(c, x, y, i, 1, () => {
        blob(c, (a) => r * (0.335 + 0.008 * Math.sin(a * 3 + t * TAU + i)));
        flesh(c, d, r * 0.34, h, r * 0.036);
        veins(c, d, r * 0.23, h, 31 + i, 4, r * 0.026, 0.5 + 0.5 * wave(t, i / 7));
      });
  },
  /** Предводитель палочек: огромная палочка, жгутики со всех сторон. */
  leader: (c, t, d, h, r) => {
    const [half, w] = [r * 1.35, r * 0.95];
    const edge = pillEdge(half, w * 0.94);
    for (let i = 0; i < 12; i++) {
      const { p, out } = edge(((i + 0.5) * TAU) / 12);
      whip(c, p, out + 0.5 * Math.cos(out), r * 1.05, r * 0.085, 1.2, r * 0.2, t * TAU + i * 1.3, h.root, h.rim);
    }
    fur(c, 70, 15, r * 0.26, r * 0.035, t, h, edge);
    pill(c, half, w);
    flesh(c, d, half + w, h, r * 0.075);
    c.lineWidth = r * 0.03;
    c.strokeStyle = rgba(h.color, 0.5);
    pill(c, half, w * 0.82);
    c.stroke();
    thread(c, d, half * 1.05, w * 0.42, 3.4, t, r * 0.085, h);
  },
  /** Броненосец: двойной ряд пластин. */
  armadillo: (c, t, d, h, r) => {
    shell(c, d, r * 0.93, h, 10, t, 0.66);
    shell(c, d, r * 0.56, h, 6, 1 - t, 0.46);
  },
  /** Матка роя: большая, вокруг кружат маленькие. */
  queen: (c, t, d, h, r) => {
    whips(c, 9, r, 0.6, 0.72, t, h, 0.45);
    fur(c, 60, 19, r * 0.22, r * 0.024, t, h, round(r * 0.62));
    blob(c, (a) => r * 0.65 * (1 + 0.018 * Math.sin(a * 4 + t * TAU)));
    flesh(c, d, r * 0.65, h, r * 0.045);
    for (let i = 0; i < 6; i++) {
      const [x, y] = polar(((i + t) * TAU) / 6, r * 0.37);
      disc(c, x, y, r * 0.135, h.edge);
      c.lineWidth = r * 0.03;
      c.strokeStyle = h.rim;
      c.stroke();
      disc(c, x, y, r * 0.05, h.hot);
    }
    veins(c, d, r * 0.2, h, 41, 5, r * 0.03, 0.5 + 0.5 * wave(t));
  },
  /** Колония-гигант: та самая бактерия с заставки — густой ворс, длинные щупальца, сеть прожилок во всё тело. */
  giant: (c, t, d, h, r) => {
    whips(c, 13, r, 0.66, 0.9, t, h, 0.34);
    fur(c, 120, 23, r * 0.36, r * 0.022, t, h, round(r * 0.68));
    fur(c, 90, 27, r * 0.24, r * 0.02, t, h, round(r * 0.66));
    blob(c, (a) => r * 0.72 * (1 + 0.012 * Math.sin(a * 5 + t * TAU)));
    flesh(c, d, r * 0.72, h, r * 0.035);
    fur(c, 60, 29, r * 0.16, r * 0.014, t, { ...h, rim: rgba(mix(h.color, 0x050a18, 0.35), 1), hot: h.rim }, round(r * 0.52));
    veins(c, d, r * 0.64, h, 73, 8, r * 0.034, 0.5 + 0.5 * wave(t), 3);
  },
};

/** Скрученная нить внутри палочки: две светящиеся волны навстречу. */
function thread(c: Pen, d: number, half: number, amp: number, turns: number, t: number, width: number, h: Hues): void {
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
function whips(c: Pen, count: number, r: number, from: number, len: number, t: number, h: Hues, curl: number): void {
  const roll = dice(count * 31);
  for (let i = 0; i < count; i++) {
    const a = ((i + roll() * 0.5) * TAU) / count;
    whip(c, polar(a, r * from), a + (roll() - 0.5) * curl, r * len * (0.75 + roll() * 0.45), r * 0.055, 0.9, r * 0.1, t * TAU + i * 1.7, h.root, h.rim);
  }
}

/** Панцирь из `count` пластин: между ними светящиеся щели. */
function shell(c: Pen, d: number, r: number, h: Hues, count: number, t: number, inner: number): void {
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

/** Один кадр вида. */
export function paintBug(c: Pen, id: BugId, t: number, d: number): void {
  const spec = BUGS[id];
  PAINT[id](c, t, d, huesOf(spec.color), spec.r);
}
