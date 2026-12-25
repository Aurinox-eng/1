import type { TowerKey } from '../towerStats';
import { INK, TAU, box, disc, inside, line, mix, polar, poly, rgba, ring, type Pen, type Point } from './pen';

/** Цвет лекарства: знак башни, след снаряда, вспышка. */
export const DRUG: Record<TowerKey, number> = {
  pill: 0x4f8dff,
  syrup: 0xf08a2c,
  fizz: 0xf25c94,
  syringe: 0x38d8c4,
  ampule: 0xff7048,
  antibiotic: 0x58cf62,
  lamp: 0xffd75e,
  vitamin: 0xffa02e,
  frost: 0x8fe2ff,
  patch: 0xf0b68e,
  serum: 0xa77dff,
  spray: 0x4fdc9c,
  probiotic: 0xff8cc4,
  drip: 0x5caaff,
  vaccine: 0x34d2a4,
  sorbent: 0x9d92d6,
};
/** Знаки без направления: стоят прямо или медленно вращаются сами (радиан в секунду), за целью не поворачиваются. */
export const SPIN: Partial<Record<TowerKey, number>> = { vitamin: 0.2, frost: 0.24, probiotic: 0.22, sorbent: 0.3, drip: 0, vaccine: 0, patch: 0 };

/** Сколько одинаковых частей в знаке: растёт с уровнем слияния (I–II — одна, III–IV — две, V и выше — три). */
const partsOf = (level: number): number => (level >= 5 ? 3 : level >= 3 ? 2 : 1);

interface Drug {
  main: string;
  deep: string;
  pale: string;
  color: number;
}
const drugOf = (id: TowerKey): Drug => {
  const color = DRUG[id];
  return { color, main: rgba(color, 1), deep: rgba(mix(color, 0x0a1030, 0.42), 1), pale: rgba(mix(color, 0xffffff, 0.72), 1) };
};
const glass = 'rgba(214,228,255,0.24)';

/** Капсула вдоль оси x с серединой в (x, y): задняя половина белая, передняя цвета лекарства, на стыке — золотой поясок. */
function capsule(c: Pen, x: number, y: number, w: number, h: number, drug: Drug): void {
  c.save();
  box(c, x - w / 2, y - h / 2, w, h, h / 2);
  c.clip();
  c.fillStyle = INK.white;
  c.fillRect(x - w / 2, y - h / 2, w / 2, h);
  c.fillStyle = drug.main;
  c.fillRect(x, y - h / 2, w / 2, h);
  // нижняя треть — в тени, сверху — тонкий отсвет
  c.fillStyle = 'rgba(10,18,60,0.2)';
  c.fillRect(x - w / 2, y + h * 0.17, w, h);
  c.restore();
  c.lineCap = 'round';
  line(c, h * 0.11, 'rgba(255,255,255,0.75)', [x + h * 0.32, y - h * 0.24], [x + w / 2 - h * 0.5, y - h * 0.24]);
  c.fillStyle = INK.goldMid;
  c.fillRect(x - h * 0.075, y - h / 2, h * 0.15, h);
}

const SIGNS: Record<TowerKey, (c: Pen, n: number, drug: Drug) => void> = {
  pill: (c, n, d) => {
    if (n === 1) return capsule(c, 3, 0, 48, 21, d);
    if (n === 2) for (const s of [-1, 1]) capsule(c, 3, s * 9.2, 44, 15.5, d);
    else for (const [x, y] of [[-1, -14], [-1, 14], [6, 0]] as const) capsule(c, x, y, 40, 12.8, d);
  },
  syrup: (c, n, d) => {
    // бутылочка горлышком к цели
    c.fillStyle = INK.white;
    box(c, -24, -15, 34, 30, 8);
    c.fill();
    c.fillStyle = d.main;
    box(c, -21, -12, 28, 24, 5.5);
    c.fill();
    c.fillStyle = d.deep;
    box(c, -21, 2, 28, 10, 5);
    c.fill();
    c.fillStyle = INK.white;
    poly(c, [[9, -11], [16, -6], [16, 6], [9, 11]]);
    c.fill();
    c.fillStyle = INK.goldMid;
    box(c, 15, -8, 9, 16, 2.5);
    c.fill();
    // этикетка: капли по числу частей
    c.fillStyle = INK.white;
    box(c, -17, -9, 18, 18, 3);
    c.fill();
    const spots: Point[][] = [[[-8, 0]], [[-12, 0], [-4, 0]], [[-12, 3.4], [-4, 3.4], [-8, -4]]];
    for (const [x, y] of spots[n - 1]) disc(c, x, y, n === 1 ? 5 : 3.1, d.main);
  },
  fizz: (c, n, d) => {
    const tablet = (x: number, y: number, r: number): void => {
      disc(c, x, y + r * 0.2, r, d.deep);
      disc(c, x, y, r, d.main);
      disc(c, x, y - r * 0.04, r * 0.78, d.pale);
      c.lineCap = 'round';
      line(c, r * 0.17, d.main, [x - r * 0.42, y - r * 0.04], [x + r * 0.42, y - r * 0.04]);
    };
    if (n === 1) tablet(-5, 0, 17);
    else if (n === 2) for (const s of [-1, 1]) tablet(-6, s * 11.5, 12.5);
    else for (const [x, y] of [[-13, -12], [-13, 12], [5, 0]] as const) tablet(x, y, 11.5);
    const bubbles: [number, number, number][] = [[18, -7, 4], [23, 3.5, 2.8], [15.5, 9, 2.6], [20, -16, 2.2], [24, 13, 2]];
    for (const [x, y, r] of bubbles) ring(c, x, y, r, 1.7, INK.white);
  },
  syringe: (c, n, d) => {
    c.lineCap = 'round';
    line(c, 4, INK.shade, [-27, 0], [-14, 0]);
    line(c, 4.5, INK.white, [-28, -7], [-28, 7]);
    line(c, 4.5, INK.white, [-15.5, -11.5], [-15.5, 11.5]);
    const h = 14 + n * 2.4;
    c.fillStyle = glass;
    box(c, -14, -h / 2, 31, h, 4);
    c.fill();
    c.fillStyle = d.main;
    box(c, -4, -h / 2 + 2.6, 18.5, h - 5.2, 2.6);
    c.fill();
    c.fillStyle = d.deep;
    c.fillRect(-4, h * 0.12, 18, h * 0.5 - 2.6 - h * 0.12);
    c.lineWidth = 2.2;
    c.strokeStyle = INK.white;
    box(c, -14, -h / 2, 31, h, 4);
    c.stroke();
    for (const x of [-7, 0, 7]) line(c, 1.5, INK.white, [x, -h / 2 + 1], [x, -h / 2 + 5.5]);
    const gap = 6;
    for (let i = 0; i < n; i++) {
      const y = (i - (n - 1) / 2) * gap;
      line(c, 4.2, INK.goldMid, [18, y], [21, y]);
      line(c, 1.9, INK.white, [22, y], [n === 3 && i === 1 ? 38 : 34, y]);
    }
  },
  ampule: (c, n, d) => {
    const one = (y: number, k: number): void =>
      inside(c, 0, y, 0, k, () => {
        const shape = (): void => {
          c.beginPath();
          c.moveTo(-20, -8.5);
          c.quadraticCurveTo(-25, -8.5, -25, 0);
          c.quadraticCurveTo(-25, 8.5, -20, 8.5);
          c.lineTo(6, 8.5);
          c.quadraticCurveTo(12, 8, 13, 3.4);
          c.lineTo(17, 3.4);
          c.quadraticCurveTo(23, 5.4, 35, 0);
          c.quadraticCurveTo(23, -5.4, 17, -3.4);
          c.lineTo(13, -3.4);
          c.quadraticCurveTo(12, -8, 6, -8.5);
          c.closePath();
        };
        shape();
        c.fillStyle = glass;
        c.fill();
        c.save();
        shape();
        c.clip();
        c.fillStyle = d.main;
        c.fillRect(-26, -9, 34, 18);
        c.fillStyle = d.deep;
        c.fillRect(-26, 2.4, 34, 8);
        c.restore();
        shape();
        c.lineWidth = 2.1;
        c.lineJoin = 'round';
        c.strokeStyle = INK.white;
        c.stroke();
        line(c, 3, INK.goldMid, [15, -4.6], [15, 4.6]);
      });
    if (n === 1) one(0, 1.12);
    else if (n === 2) for (const s of [-1, 1]) one(s * 9.8, 0.98);
    else for (const [y, k] of [[-14.5, 0.8], [14.5, 0.8], [0, 1.02]] as const) one(y, k);
  },
  antibiotic: (c, n, d) => {
    // короткая капсула с крестом: сзади и спереди — цвет, посередине белая этикетка
    for (let i = 0; i < n - 1; i++) for (const s of [-1, 1]) if (n === 3 || s === (i ? 1 : -1) || n === 2) capsule(c, -1, s * 18.5, 26, 9.5, d);
    c.save();
    box(c, -21, -12.5, 44, 25, 12.5);
    c.clip();
    c.fillStyle = d.main;
    c.fillRect(-24, -14, 50, 28);
    c.fillStyle = 'rgba(8,24,30,0.24)';
    c.fillRect(-24, 4, 50, 14);
    c.fillStyle = INK.white;
    c.fillRect(-10, -14, 22, 28);
    c.restore();
    c.lineCap = 'butt';
    line(c, 5, d.main, [1, -7.5], [1, 7.5]);
    line(c, 5, d.main, [-6.5, 0], [8.5, 0]);
  },
  lamp: (c, n, d) => {
    c.lineCap = 'round';
    const rays = n === 1 ? 3 : n === 2 ? 5 : 7;
    for (let i = 0; i < rays; i++) {
      const a = ((i - (rays - 1) / 2) * 78) / rays / 57.3;
      line(c, 2.6, d.main, polar(a, 21), polar(a, i % 2 === (rays - 1) / 2 % 2 ? 31 : 27));
    }
    disc(c, 2, 0, 11.5, d.main);
    disc(c, 4, 0, 6.5, d.pale);
    c.fillStyle = INK.white;
    c.beginPath();
    c.arc(1, 0, 20, Math.PI * 0.5, Math.PI * 1.5);
    c.quadraticCurveTo(-9, 0, 1, 20);
    c.closePath();
    c.fill();
    c.fillStyle = INK.shade;
    c.beginPath();
    c.arc(1, 0, 20, Math.PI * 0.5, Math.PI * 0.98);
    c.quadraticCurveTo(-12, 9, 1, 20);
    c.closePath();
    c.fill();
    line(c, 4.5, INK.goldMid, [-25, -5], [-25, 5]);
  },
  vitamin: (c, n, d) => {
    const r = 21;
    disc(c, 0, 0, r, d.main);
    disc(c, 0, 0, r - 2.6, '#fff1d6');
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      inside(c, 0, 0, a, 1, () => {
        c.fillStyle = i % 2 ? d.main : 'rgba(255,184,82,1)';
        c.beginPath();
        c.moveTo(3.4, 0);
        c.lineTo(15.4, -5.1);
        c.quadraticCurveTo(18.6, 0, 15.4, 5.1);
        c.closePath();
        c.fill();
      });
    }
    if (n > 1) for (let i = 0; i < 8; i++) if (n === 3 || i % 2 === 0) disc(c, ...polar((i * TAU) / 8 + TAU / 16, 25.4), 2.1, INK.gold);
  },
  frost: (c, n, d) => {
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++)
      inside(c, 0, 0, (i * TAU) / 6, 1, () => {
        line(c, 3.2, INK.white, [0, 0], [23, 0]);
        for (let k = 0; k < n; k++) {
          const x = 17 - k * 5.6;
          const len = 6.4 - k * 1.1;
          for (const s of [-1, 1]) line(c, 2.5, k ? d.main : INK.white, [x - len * 0.55 + 1, 0], [x + len * 0.45, s * len]);
        }
      });
    disc(c, 0, 0, 5, d.main);
    disc(c, 0, 0, 2.4, INK.white);
  },
  patch: (c, n, d) => {
    const strip = (turn: number): void =>
      inside(c, 0, 0, turn, 1, () => {
        c.fillStyle = d.main;
        box(c, -26, -8.6, 52, 17.2, 8.6);
        c.fill();
        c.fillStyle = 'rgba(80,30,20,0.16)';
        box(c, -26, 1.6, 52, 7, 5);
        c.fill();
        c.fillStyle = d.deep;
        for (const x of [-20, -14.6, 14.6, 20]) for (const y of [-3.2, 3.2]) disc(c, x, y, 1.15, d.deep);
      });
    strip(-Math.PI / 4);
    if (n > 1) strip(Math.PI / 4);
    inside(c, 0, 0, -Math.PI / 4, 1, () => {
      c.fillStyle = INK.white;
      box(c, -9.4, -7, 18.8, 14, 3);
      c.fill();
      if (n === 3) {
        c.lineCap = 'round';
        inside(c, 0, 0, Math.PI / 4, 1, () => {
          line(c, 3.6, INK.goldMid, [-4.6, 0], [4.6, 0]);
          line(c, 3.6, INK.goldMid, [0, -4.6], [0, 4.6]);
        });
      } else for (const x of [-4.4, 0, 4.4]) for (const y of [-2.4, 2.4]) disc(c, x, y, 1.1, INK.shade);
    });
  },
  serum: (c, n, d) => {
    // антитело: Y с цветными кончиками
    const y = (k: number): void => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const w = 6.2 * k;
      for (const s of [-1, 1]) {
        line(c, w, INK.white, [-15 * k, s * 0.01], [0, 0], [13 * k, s * 11.5 * k]);
        line(c, w, d.main, [7.6 * k, s * 6.7 * k], [13 * k, s * 11.5 * k]);
      }
      line(c, 1.8 * k, d.main, [-13 * k, 0], [-2 * k, 0]);
    };
    if (n === 1) return inside(c, 0, 0, 0, 1.24, () => y(1));
    const turn = n === 2 ? [0, Math.PI] : [0, TAU / 3, (2 * TAU) / 3];
    for (const a of turn) inside(c, 0, 0, a, 1, () => inside(c, n === 2 ? 11.5 : 12.6, 0, 0, n === 2 ? 0.8 : 0.72, () => y(1)));
  },
  spray: (c, n, d) => {
    c.fillStyle = INK.white;
    box(c, -26, -11.5, 25, 23, 6.5);
    c.fill();
    c.fillStyle = d.main;
    c.fillRect(-20, -11.5, 12, 23);
    c.fillStyle = 'rgba(8,30,30,0.18)';
    c.fillRect(-26 + 5, 4, 20, 7.5);
    c.fillStyle = INK.shade;
    poly(c, [[-1, -8], [5, -5], [5, 5], [-1, 8]]);
    c.fill();
    c.fillStyle = INK.white;
    box(c, 4, -4, 9, 8, 2);
    c.fill();
    c.fillStyle = INK.goldMid;
    c.fillRect(-1.6, -8, 2.4, 16);
    const rows = [[18, 0], [23.4, -5.6], [23.4, 5.6], [29.4, 0], [29.4, -11], [29.4, 11]];
    rows.slice(0, n === 1 ? 3 : 6).forEach(([x, y], i) => disc(c, x, y, i < 1 ? 2.7 : i < 3 ? 2.4 : 2.1, d.main));
  },
  probiotic: (c, n, d) => {
    const count = n + 2;
    for (let i = 0; i < count; i++)
      inside(c, 0, 0, (i * TAU) / count - Math.PI / 2, 1, () => {
        const [w, h] = [n === 3 ? 17 : 19, n === 3 ? 9.6 : n === 2 ? 11 : 12.6];
        c.fillStyle = d.main;
        box(c, 5.6, -h / 2, w, h, h / 2);
        c.fill();
        c.fillStyle = 'rgba(70,10,60,0.2)';
        box(c, 5.6, h * 0.06, w, h * 0.44, h * 0.3);
        c.fill();
        c.lineCap = 'round';
        line(c, h * 0.17, 'rgba(255,255,255,0.85)', [5.6 + h * 0.5, -h * 0.22], [5.6 + w * 0.6, -h * 0.22]);
      });
    disc(c, 0, 0, 4.6, INK.white);
  },
  drip: (c, n, d) => {
    c.lineCap = 'round';
    ring(c, 0, -23, 3.4, 2.2, INK.shade);
    c.fillStyle = glass;
    box(c, -13.5, -20, 27, 26, 6.5);
    c.fill();
    c.fillStyle = d.main;
    c.beginPath();
    c.moveTo(-11.5, -8);
    c.quadraticCurveTo(-5.5, -11.4, 0, -8);
    c.quadraticCurveTo(5.5, -4.6, 11.5, -8);
    c.lineTo(11.5, 0);
    c.quadraticCurveTo(11.5, 4, 7.5, 4);
    c.lineTo(-7.5, 4);
    c.quadraticCurveTo(-11.5, 4, -11.5, 0);
    c.closePath();
    c.fill();
    c.lineWidth = 2.3;
    c.strokeStyle = INK.white;
    box(c, -13.5, -20, 27, 26, 6.5);
    c.stroke();
    line(c, 2.4, INK.goldMid, [-4, 7.5], [4, 7.5]);
    const drop = (x: number, y: number, r: number): void => {
      c.fillStyle = d.main;
      c.beginPath();
      c.moveTo(x, y - r * 1.7);
      c.bezierCurveTo(x + r * 0.4, y - r * 0.9, x + r, y - r * 0.45, x + r, y + r * 0.1);
      c.arc(x, y + r * 0.1, r, 0, Math.PI);
      c.bezierCurveTo(x - r, y - r * 0.45, x - r * 0.4, y - r * 0.9, x, y - r * 1.7);
      c.fill();
    };
    if (n === 1) drop(0, 18.5, 5);
    else if (n === 2) for (const s of [-1, 1]) drop(s * 6.4, 18, 4.3);
    else for (const x of [-10.5, 0, 10.5]) drop(x, x ? 16.5 : 19.5, 4);
  },
  vaccine: (c, n, d) => {
    const shape = (k: number): void => {
      c.beginPath();
      c.moveTo(0, -23 * k);
      c.quadraticCurveTo(9 * k, -16.5 * k, 19 * k, -16 * k);
      c.bezierCurveTo(20 * k, 4 * k, 12 * k, 17 * k, 0, 24 * k);
      c.bezierCurveTo(-12 * k, 17 * k, -20 * k, 4 * k, -19 * k, -16 * k);
      c.quadraticCurveTo(-9 * k, -16.5 * k, 0, -23 * k);
      c.closePath();
    };
    shape(1);
    c.fillStyle = INK.white;
    c.fill();
    if (n > 1) {
      shape(0.88);
      c.fillStyle = INK.goldMid;
      c.fill();
    }
    shape(n > 1 ? 0.78 : 0.82);
    c.fillStyle = d.main;
    c.fill();
    c.save();
    shape(n > 1 ? 0.78 : 0.82);
    c.clip();
    c.fillStyle = d.deep;
    c.fillRect(0, -30, 30, 60);
    c.restore();
    c.lineCap = 'round';
    if (n < 3) {
      line(c, 5, INK.white, [0, -8], [0, 7]);
      line(c, 5, INK.white, [-7.5, -0.5], [7.5, -0.5]);
    } else {
      c.fillStyle = INK.white;
      poly(c, Array.from({ length: 10 }, (_, i) => polar((i * TAU) / 10 - Math.PI / 2, i % 2 ? 4.4 : 10, 0, -0.5)));
      c.fill();
    }
  },
  sorbent: (c, n, d) => {
    const hex = (r: number): Point[] => Array.from({ length: 6 }, (_, i) => polar((i * TAU) / 6, r));
    c.lineJoin = 'round';
    poly(c, hex(20.5));
    c.fillStyle = '#2c2f55';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = INK.white;
    c.stroke();
    const pores: Point[] = [[0, 0], ...Array.from({ length: 6 }, (_, i) => polar((i * TAU) / 6 + TAU / 12, 11))];
    const shown = n === 1 ? [0] : n === 2 ? [0, 1, 3, 5] : [0, 1, 2, 3, 4, 5, 6];
    for (const i of shown) {
      const r = n === 1 ? 7 : i ? 3.5 : 4.4;
      disc(c, ...pores[i], r, d.main);
      disc(c, pores[i][0], pores[i][1] + r * 0.18, r * 0.66, INK.dark);
    }
  },
};

/** Знак башни: лекарство плоским рисунком; ось x смотрит на цель, размер — в пикселях мира. */
export function paintSign(c: Pen, id: TowerKey, level: number): void {
  SIGNS[id](c, partsOf(level), drugOf(id));
}

/** Золото оправы: светлее сверху слева, как у кнопок меню. */
function goldPaint(c: Pen, r: number): CanvasGradient {
  const g = c.createLinearGradient(-r, -r, r, r);
  for (const [at, color] of [[0, '#ffe7b0'], [0.4, INK.goldMid], [0.7, '#a8702a'], [1, INK.gold]] as const) g.addColorStop(at, color);
  return g;
}

/** Радиус основания. */
export const PLATE_R = 29;

/** Основание: тёмный кружок в тонкой оправе; уровень видно по точкам на оправе (их столько, какой уровень) и по самой оправе: сталь, золото, лучи. */
export function paintPlate(c: Pen, level: number): void {
  const r = PLATE_R;
  const gold = level >= 3;
  const metal = gold ? goldPaint(c, r) : INK.steel;
  // лучи оправы: с V — четыре, с VII — восемь
  const spikes = level >= 7 ? 8 : level >= 5 ? 4 : 0;
  for (let i = 0; i < spikes; i++) {
    const a = Math.PI / 4 + (i * TAU) / spikes;
    const big = spikes === 4 || i % 2 === 0;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3) continue;
    inside(c, 0, 0, a, 1, () => {
      const [h, w] = big ? [9.5, 7] : [6, 5];
      poly(c, [[r - 0.5, -w], [r + h, 0], [r - 0.5, w]]);
      c.fillStyle = metal;
      c.fill();
      poly(c, [[r - 0.5, 0], [r + h, 0], [r - 0.5, w]]);
      c.fillStyle = 'rgba(60,30,0,0.4)';
      c.fill();
    });
  }
  const body = c.createRadialGradient(0, -r * 0.35, 0, 0, 0, r);
  body.addColorStop(0, INK.plate);
  body.addColorStop(1, INK.plateEdge);
  disc(c, 0, 0, r, body);
  ring(c, 0, 0, r, gold ? 2.8 : 2.2, metal);
  if (level === 2) ring(c, 0, 0, r - 4, 1, 'rgba(160,182,255,0.5)');
  if (level === 4 || level === 6 || level === 8) ring(c, 0, 0, r - 4.4, 1.1, 'rgba(255,207,122,0.75)');
  // точки уровня — по дуге внизу, посередине
  const step = level > 6 ? 0.235 : 0.27;
  for (let i = 0; i < level; i++) {
    const [x, y] = polar(Math.PI / 2 + (i - (level - 1) / 2) * step, r);
    disc(c, x, y, 4.2, INK.dark);
    disc(c, x, y, 2.7, gold ? '#ffe2a0' : INK.white);
  }
}
