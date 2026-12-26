import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';
import { CONFIG } from '../config';
import { BONE_TILES, CARTILAGE_TILES, LEVEL, SCAR_TILES, SEPTUM_TILES, TOOTH_TILES } from '../level';
import { tileCenter } from '../pathing';
import { LOOK_DENSITY } from './battleArt';
import { ORGAN_LOOKS } from './organLines';
import { INK, TAU, box, disc, inside, line, mix, polar, poly, rgba, ring, type Pen, type Point } from './pen';
import { PLATE_R } from './towerSigns';

/**
 * Препятствия и предметы карт плоским рисунком: тёмное тело в цвет органа, тонкий светлый контур. Наше (башни) — круглые плашки с белой эмалью, зараза светится краем;
 * препятствие не похоже ни на то, ни на другое: неровный силуэт, без свечения. Начало координат — середина, размеры — пиксели мира.
 */

const TILE = CONFIG.map.tile;
const NIGHT = 0x0b1030;

/** Краски одного предмета из его цвета. */
interface Hue {
  fill: string;
  lit: string;
  edge: string;
  faint: string;
  hot: string;
}
const hue = (color: number, deep = 0.2): Hue => ({ fill: rgba(mix(NIGHT, color, deep), 1), lit: rgba(mix(NIGHT, color, deep + 0.14), 1), edge: rgba(color, 0.95), faint: rgba(color, 0.42), hot: rgba(mix(color, 0xffffff, 0.6), 1) });
const LINE = 2.3;

/** Тело из нескольких частей с общим контуром; сверху тело светлее. `half` — половина ширины и высоты. */
function body(c: Pen, { fill, lit, edge }: Hue, [halfW, halfH]: readonly [number, number], ...parts: Path2D[]): void {
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = edge;
  c.lineWidth = LINE * 2;
  for (const p of parts) c.stroke(p);
  for (const p of parts) {
    c.fillStyle = fill;
    c.fill(p);
  }
  for (const p of parts) {
    c.save();
    c.clip(p);
    c.fillStyle = lit;
    c.beginPath();
    c.ellipse(-halfW * 0.1, -halfH * 0.72, halfW * 1.7, halfH * 0.8, halfW > halfH * 1.6 ? 0 : -0.12, 0, TAU);
    c.fill();
    c.restore();
  }
}
const shape = (draw: (p: Path2D) => void): Path2D => {
  const p = new Path2D();
  draw(p);
  return p;
};
const round = (x: number, y: number, r: number): Path2D => shape((p) => p.arc(x, y, r, 0, TAU));
/** Неровный круг или овал: замкнутая плавная линия, `wave` — насколько неровный. */
const lump = (rx: number, ry: number, wave: number, turn: number, x = 0, y = 0): Path2D =>
  shape((p) => {
    for (let i = 0; i <= 60; i++) {
      const a = (i * TAU) / 60;
      const k = 1 + wave * (Math.sin(a * 3 + turn) * 0.6 + Math.sin(a * 5 + turn * 2.3) * 0.4);
      const at: Point = [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
      if (i) p.lineTo(...at);
      else p.moveTo(...at);
    }
    p.closePath();
  });
/** Трещины: ломаные от середины к краю; `stage` 1 — мало, 2 — много. */
function cracks(c: Pen, reach: readonly [number, number], stage: number, color: string): void {
  const rays = stage === 1 ? [-0.5, 2.3] : [-0.5, 0.75, 2.3, 3.7, 5.1];
  for (const [i, a] of rays.entries()) {
    const at = (k: number, off: number): Point => {
      const [x, y] = polar(a, k);
      return [x * reach[0] - Math.sin(a) * off * 7, y * reach[1] + Math.cos(a) * off * 7];
    };
    const path = [at(0.06, 0), at(0.3, i % 2 ? 1 : -1), at(0.52, i % 2 ? -0.7 : 0.8), at(0.78, i % 2 ? 0.9 : -0.6), at(0.99, 0)];
    c.lineJoin = c.lineCap = 'round';
    line(c, 5, rgba(0x050818, 0.9), ...path);
    line(c, 1.4, color, ...path);
  }
}

/** Зуб: коронка вниз, корни вверх (верхняя челюсть) или наоборот. */
function tooth(c: Pen, upper: boolean): void {
  const ink = hue(ORGAN_LOOKS.mouth.mid, 0.3);
  c.save();
  if (upper) c.rotate(Math.PI);
  c.translate(0, -21);
  c.scale(0.96, 0.92);
  const path = shape((p) => {
    p.moveTo(-23, 14);
    p.bezierCurveTo(-29, -8, -18, -16, -9, -11);
    p.quadraticCurveTo(0, -7, 9, -11);
    p.bezierCurveTo(18, -16, 29, -8, 23, 14);
    p.bezierCurveTo(20, 34, 17, 64, 11, 64);
    p.bezierCurveTo(5, 64, 6, 33, 0, 33);
    p.bezierCurveTo(-6, 33, -5, 64, -11, 64);
    p.bezierCurveTo(-17, 64, -20, 34, -23, 14);
    p.closePath();
  });
  body(c, ink, [30, 38], path);
  line(c, 1.6, ink.faint, [-21, 21], [-10, 25], [0, 23], [10, 25], [21, 21]);
  line(c, 3, 'rgba(255,255,255,0.75)', [-16, 6], [-17, -2], [-14, -6]);
  c.restore();
}

/** Ворсинки: пучок пальцев на общем основании. */
function villi(c: Pen): void {
  const ink = hue(ORGAN_LOOKS.intestine.mid, 0.24);
  const fingers = ([[-26, 44], [-13, 58], [0, 50], [13, 62], [26, 46]] as const).map(([x, h]) => shape((p) => {
    p.moveTo(x - 6.4, 32);
    p.lineTo(x - 5.6, 32 - h);
    p.arc(x, 32 - h, 5.6, Math.PI, 0);
    p.lineTo(x + 6.4, 32);
    p.closePath();
  }));
  body(c, ink, [34, 34], ...fingers, shape((p) => p.rect(-33, 27, 66, 6)));
  for (const [x, h] of [[-26, 44], [-13, 58], [0, 50], [13, 62], [26, 46]]) line(c, 1.3, ink.faint, [x, 24], [x, 38 - h]);
}

/** Хрящ: упругая подушка, внутри дуги волокон и между ними клетки. */
function cartilage(c: Pen): void {
  const ink = hue(ORGAN_LOOKS.ear.mid, 0.2);
  const pad = lump(33, 31, 0.05, 1.2);
  body(c, ink, [32, 32], pad);
  c.save();
  c.clip(pad);
  for (const r of [22, 36, 50, 64]) ring(c, -30, 34, r, 1.5, ink.faint);
  for (const [r, a] of [[29, -0.35], [29, -1.2], [43, -0.62], [43, -1.02], [57, -0.42], [57, -0.8], [57, -1.16]]) {
    const [x, y] = polar(a, r, -30, 34);
    c.beginPath();
    c.ellipse(x, y, 5, 2.7, a + Math.PI / 2, 0, TAU);
    c.fillStyle = ink.edge;
    c.fill();
  }
  c.restore();
}

/** Рубец: плотный валик наискось и стежки поперёк. */
function scar(c: Pen): void {
  const ink = hue(ORGAN_LOOKS.skin.mid, 0.26);
  const at = (s: number): Point => [-28 + 56 * s, 22 - 44 * s + 9 * Math.sin(s * TAU)];
  const ridge = Array.from({ length: 25 }, (_, i) => at(i / 24));
  c.lineCap = c.lineJoin = 'round';
  line(c, 17, ink.edge, ...ridge);
  line(c, 17 - LINE * 2, ink.fill, ...ridge);
  line(c, 5, ink.lit, ...ridge.map(([x, y]): Point => [x - 1.5, y - 2]));
  for (const s of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const [[x0, y0], [x1, y1], [x, y]] = [at(s - 0.02), at(s + 0.02), at(s)];
    const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
    line(c, 2.6, ink.hot, polar(a, 14, x, y), polar(a, -14, x, y));
    for (const k of [14, -14]) disc(c, ...polar(a, k, x, y), 2.5, ink.hot);
  }
}

/** Кость длиной в `cells` клеток, лежачая. */
function bone(c: Pen, cells: number): void {
  const ink = hue(ORGAN_LOOKS.bones.mid, 0.3);
  const half = (cells * TILE) / 2 - 24;
  const parts = [shape((p) => p.rect(-half, -12, half * 2, 24)), ...[-1, 1].flatMap((s) => [round(s * half, -12, 15), round(s * half, 12, 15), round(s * (half - 9), 0, 13)])];
  body(c, ink, [half + 15, 27], ...parts);
  // губчатая середина
  for (let i = 0, x = -half + 26; x < half - 20; i++, x += 13) line(c, 1.4, ink.faint, [x, i % 2 ? -5 : 5], [x + 8, i % 2 ? 4 : -4]);
  line(c, 3, 'rgba(255,255,255,0.7)', [-half - 4, -18], [-half + 5, -19]);
}

/** Извилина длиной в `cells` клеток, лежачая. */
function gyrus(c: Pen, cells: number): void {
  const ink = hue(ORGAN_LOOKS.brain.mid, 0.24);
  const half = (cells * TILE) / 2 - 9;
  const count = cells * 2 + 1;
  const step = (half * 2 - 38) / (count - 1);
  const parts = Array.from({ length: count }, (_, i) => -half + 19 + i * step).flatMap((x, i) => [round(x, i % 2 ? -11 : -13, 19), round(x, i % 2 ? 13 : 11, 19)]);
  body(c, ink, [half, 32], ...parts);
  // борозда посередине с ответвлениями
  const groove = Array.from({ length: 40 }, (_, i): Point => {
    const x = -half + 14 + ((half * 2 - 28) * i) / 39;
    return [x, 6 * Math.sin((x / step) * Math.PI)];
  });
  line(c, 5.5, rgba(0x050818, 0.75), ...groove);
  line(c, 1.7, ink.edge, ...groove);
  for (let i = 0; i < count - 1; i++) {
    const x = -half + 19 + (i + 0.5) * step;
    const s = i % 2 ? 1 : -1;
    line(c, 1.7, ink.faint, [x, s * 26], [x + s * 3, s * 17], [x - s * 2, s * 10]);
  }
}

/** Перегородка почки длиной в `cells` клеток, лежачая: стенка с волокнами. */
function septum(c: Pen, cells: number): void {
  const ink = hue(ORGAN_LOOKS.kidney.mid, 0.24);
  const half = (cells * TILE) / 2 - 8;
  const wall = shape((p) => {
    p.moveTo(-half, -24);
    p.quadraticCurveTo(-half + 16, -13, 0, -12);
    p.quadraticCurveTo(half - 16, -13, half, -24);
    p.quadraticCurveTo(half - 9, 0, half, 24);
    p.quadraticCurveTo(half - 16, 13, 0, 12);
    p.quadraticCurveTo(-half + 16, 13, -half, 24);
    p.quadraticCurveTo(-half + 9, 0, -half, -24);
    p.closePath();
  });
  body(c, ink, [half, 24], wall);
  c.save();
  c.clip(wall);
  for (let x = -half; x < half; x += 11) line(c, 1.4, ink.faint, [x, 22], [x + 9, -22]);
  c.restore();
}

/** Налёт на `cells` клеток: бугристая корка, трещины и выкрошенные куски по мере ударов. */
function plaque(c: Pen, cells: number, stage: number): void {
  const ink = hue(0xe2cb6c, 0.3);
  const half = (cells * TILE) / 2 - 8;
  const bumps: [number, number, number][] = [];
  for (let i = 0, x = -half + 15; x <= half - 12; i++, x += 17.5) for (const s of [-1, 1]) bumps.push([x + (s * i * 7) % 5, s * (13 + ((i * 5) % 4)), 15 + ((i * 7 + s * 3 + 9) % 5)]);
  const kept = bumps.filter((_, i) => stage < 2 || (i * 5 + 1) % 7 > 1);
  body(c, ink, [half, 30], ...kept.map(([x, y, r]) => round(x, y, r)), shape((p) => p.rect(-half + 16, -12, half * 2 - 32, 24)));
  kept.forEach(([x, y, r], i) => {
    ring(c, x, y, r * 0.52, 1.3, ink.faint);
    if (i % 3 === 0) disc(c, x - r * 0.1, y - r * 0.1, 2.2, ink.hot);
  });
  if (stage) cracks(c, [half - 6, 28], stage, ink.edge);
}

/** Камень мочевого пузыря на `cells` клеток: кристаллы с гранями; из трещин видно золото. */
function stone(c: Pen, cells: number, stage: number): void {
  const ink = hue(ORGAN_LOOKS.bladder.mid, 0.22);
  const half = (cells * TILE) / 2 - 8;
  const count = cells * 2 - 1;
  const crystals = Array.from({ length: count }, (_, i) => {
    const x = count === 1 ? 0 : -half + 27 + ((half * 2 - 54) * i) / (count - 1);
    return { x, y: i % 2 ? 4 : -3, r: i % 2 ? 29 : 27, turn: i * 0.9 + 0.3 };
  });
  const corner = ({ x, y, r, turn }: (typeof crystals)[number], i: number, k = 1): Point => polar(turn + (i * TAU) / 7, r * k * (i % 2 ? 1 : 0.9), x, y);
  body(c, ink, [half, 30], ...crystals.map((q) => shape((p) => {
    for (let i = 0; i < 7; i++) p[i ? 'lineTo' : 'moveTo'](...corner(q, i));
    p.closePath();
  })));
  for (const q of crystals) {
    poly(c, Array.from({ length: 7 }, (_, i) => corner(q, i, 0.46)));
    c.lineWidth = 1.5;
    c.strokeStyle = ink.edge;
    c.stroke();
    for (let i = 0; i < 7; i++) line(c, 1.2, ink.faint, corner(q, i, 0.46), corner(q, i, 0.96));
  }
  if (!stage) return;
  cracks(c, [half - 4, 27], stage, INK.gold);
  for (const [k, y] of stage === 1 ? [[0.1, 2]] : [[-0.42, -6], [0.1, 2], [0.5, 8]]) {
    disc(c, half * k, y, 7, INK.goldMid);
    disc(c, half * k, y - 0.6, 5.6, INK.gold);
  }
}

/** Капсула с ДНК: золото и белая эмаль, внутри спираль. */
function dnaCapsule(c: Pen, r: number): void {
  inside(c, 0, 0, -Math.PI / 5, 1, () => {
    const [w, h] = [r * 1.9, r * 0.86];
    box(c, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, h / 2 + 3);
    c.fillStyle = rgba(0x050818, 0.7);
    c.fill();
    c.save();
    box(c, -w / 2, -h / 2, w, h, h / 2);
    c.clip();
    c.fillStyle = INK.white;
    c.fillRect(-w / 2, -h / 2, w / 2, h);
    c.fillStyle = INK.gold;
    c.fillRect(0, -h / 2, w / 2, h);
    c.fillStyle = 'rgba(10,18,60,0.16)';
    c.fillRect(-w / 2, h * 0.16, w, h);
    c.restore();
    for (const s of [-1, 1]) line(c, 2, '#2a4bb0', ...Array.from({ length: 25 }, (_, i): Point => [(-0.38 + (0.76 * i) / 24) * w, s * Math.sin((i / 24) * TAU * 1.25) * h * 0.24]));
    for (let i = 1; i < 8; i++) {
      const y = Math.sin((i / 8) * TAU * 1.25) * h * 0.24;
      if (Math.abs(y) > 2) line(c, 1.4, 'rgba(42,75,176,0.7)', [(-0.38 + 0.76 * (i / 8)) * w, -y], [(-0.38 + 0.76 * (i / 8)) * w, y]);
    }
  });
}

/** Пробка ушной серы поперёк дорожки: плотный ком с разводами; в одной пробке карты видна капсула с ДНК. */
function plug(c: Pen, r: number, stage: number, dna: boolean): void {
  const ink = hue(0xe0a052, 0.28);
  const bites = stage === 2 ? [[2.4, 0.3], [5.2, 0.26]] : [];
  const path = shape((p) => {
    for (let i = 0; i <= 90; i++) {
      const a = (i * TAU) / 90;
      const bite = bites.reduce((sum, [at, deep]) => sum + deep * Math.exp(-((Math.atan2(Math.sin(a - at), Math.cos(a - at)) / 0.28) ** 2)), 0);
      const k = 0.93 + 0.035 * Math.sin(a * 5 + 0.7) + 0.025 * Math.sin(a * 8 + 2) - bite;
      p[i ? 'lineTo' : 'moveTo'](...polar(a, r * k));
    }
    p.closePath();
  });
  body(c, ink, [r, r], path);
  c.save();
  c.clip(path);
  for (const [k, from, to] of [[0.78, -2.8, -0.4], [0.76, 0.5, 2.2], [0.6, -1.2, 1.4], [0.58, 2.2, 4.2], [0.4, -3, -0.9], [0.38, 0.4, 2.1]] as const) ring(c, 0, 0, r * k, 1.8, ink.faint, from, to);
  c.restore();
  if (stage) cracks(c, [r * 0.95, r * 0.95], stage, ink.hot);
  if (dna) dnaCapsule(c, r * 0.42);
}

/** Лимфоузел поперёк дорожки: боб с дольками, в нём капсула с ДНК. */
function node(c: Pen, r: number, stage: number, dna: boolean): void {
  const ink = hue(ORGAN_LOOKS.lymph.mid, 0.24);
  const path = shape((p) => {
    for (let i = 0; i <= 90; i++) {
      const a = (i * TAU) / 90;
      const dent = 0.26 * Math.exp(-((Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)) / 0.42) ** 2));
      const chip = stage === 2 ? 0.2 * Math.exp(-((Math.atan2(Math.sin(a - 5.5), Math.cos(a - 5.5)) / 0.24) ** 2)) : 0;
      p[i ? 'lineTo' : 'moveTo'](...polar(a, r * (0.92 - dent - chip + 0.015 * Math.sin(a * 6)) * (Math.abs(Math.sin(a)) * -0.12 + 1)));
    }
    p.closePath();
  });
  for (const [a, w] of [[-2.5, 11], [-1.57, 13], [-0.62, 10], [1.57, 15]]) {
    line(c, w + LINE * 2, ink.edge, polar(a, r * 0.6), polar(a, r));
    line(c, w, ink.fill, polar(a, r * 0.6), polar(a, r * 1.01));
  }
  body(c, ink, [r, r], path);
  c.save();
  c.clip(path);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.68 + (i / 8) * Math.PI * 1.64;
    const [x, y] = polar(a, r * 0.66);
    disc(c, x, y, r * 0.155, ink.lit);
    ring(c, x, y, r * 0.155, 1.6, ink.edge);
  }
  for (let i = 0; i < 9; i++) line(c, 1.3, ink.faint, polar(Math.PI * 0.68 + (i / 8) * Math.PI * 1.64, r * 0.44), [0, r * 0.3]);
  c.restore();
  if (stage) cracks(c, [r * 0.86, r * 0.74], stage, ink.hot);
  if (dna) dnaCapsule(c, r * 0.32);
}

/** Тромб: красные клетки в сетке нитей; башни его не бьют, растворяется сам. */
function clot(c: Pen, r: number): void {
  const ink = hue(ORGAN_LOOKS.blood.mid, 0.3);
  const cells = [[0, 0, 0.4], ...Array.from({ length: 7 }, (_, i) => [...polar((i * TAU) / 7 + 0.3, 0.62), 0.34 + 0.05 * (i % 3)])];
  body(c, ink, [r, r], ...cells.map(([x, y, k]) => round(x * r, y * r, k * r)));
  for (const [x, y, k] of cells) {
    c.beginPath();
    c.ellipse(x * r, y * r, k * r * 0.5, k * r * 0.4, x + y, 0, TAU);
    c.fillStyle = rgba(0x050818, 0.45);
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = ink.faint;
    c.stroke();
  }
  // нити фибрина
  for (let i = 0; i < 9; i++) {
    const [a, b] = [(i * TAU) / 9, (i * TAU) / 9 + 2.2 + (i % 3) * 0.35];
    line(c, 1.6, 'rgba(255,236,214,0.62)', polar(a, r * 1.06), polar((a + b) / 2, r * (0.18 + 0.12 * (i % 3))), polar(b, r * 1.06));
  }
}

/** Клетка у закрытой ветки: место под башню появится, когда пробку разобьют. */
function lock(c: Pen): void {
  c.lineCap = 'butt';
  c.setLineDash([7, 6.2]);
  ring(c, 0, 0, PLATE_R, 1.8, 'rgba(255,214,150,0.5)');
  c.setLineDash([]);
  line(c, 2.2, 'rgba(255,214,150,0.45)', [-6, -6], [6, 6]);
  line(c, 2.2, 'rgba(255,214,150,0.45)', [6, -6], [-6, 6]);
}

/** Створка клапана поперёк дорожки шириной `w`, бактерии идут влево: закрыт — створки сошлись, открыт — прижаты к стенкам. */
function valve(c: Pen, w: number, shut: boolean): void {
  const ink = hue(ORGAN_LOOKS.heart.mid, shut ? 0.42 : 0.24);
  const wall = w / 2 + 3;
  for (const s of [-1, 1]) {
    const leaf = shape((p) => {
      p.moveTo(18, s * wall);
      if (shut) {
        p.quadraticCurveTo(26, s * wall * 0.36, 8, 0);
        p.quadraticCurveTo(6, s * wall * 0.5, -10, s * wall);
      } else {
        p.quadraticCurveTo(4, s * wall * 0.66, -34, s * wall * 0.72);
        p.quadraticCurveTo(-14, s * wall * 0.9, -10, s * wall);
      }
      p.closePath();
    });
    body(c, ink, [40, 40], leaf);
    disc(c, 4, s * (wall + 2), 7, ink.edge);
    disc(c, 4, s * (wall + 2), 4, ink.fill);
  }
  if (shut) line(c, 2, ink.hot, [15, -wall * 0.5], [9.5, -4], [9.5, 4], [15, wall * 0.5]);
}

/** Облако токсина: башни в нём не стреляют. */
function cloud(c: Pen, r: number): void {
  const color = 0x9fdc5a;
  const path = lump(r * 0.985, r * 0.985, 0.014, 0.4);
  const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  for (const [at, alpha] of [[0, 0.2], [0.7, 0.26], [1, 0.46]]) g.addColorStop(at, rgba(0x3f7a1c, alpha));
  c.fillStyle = g;
  c.fill(path);
  c.lineWidth = 2;
  c.strokeStyle = rgba(color, 0.85);
  c.stroke(path);
  c.save();
  c.clip(path);
  // клубы: дуги внутри, пузырьки разной величины
  for (const [x, y, k, from] of [[-0.42, -0.3, 0.42, 2.6], [0.4, -0.36, 0.38, 3.6], [0.36, 0.36, 0.44, 5.4], [-0.4, 0.42, 0.36, 1.2], [0.02, 0.02, 0.3, 4.4]]) ring(c, x * r, y * r, k * r, 1.5, rgba(color, 0.4), from, from + 2.9);
  c.restore();
  for (const [x, y, k] of [[-0.58, 0.02, 0.07], [0.12, -0.62, 0.05], [0.62, 0.1, 0.085], [-0.12, 0.66, 0.06], [0.2, 0.16, 0.1], [-0.24, -0.2, 0.045]]) ring(c, x * r, y * r, k * r, 1.6, rgba(color, 0.9));
}

/** Плёнка на дорожке: скользкий след длиной `len` с сеткой; широкая (Зубной камень) — желтее. */
function film(c: Pen, len: number, wide: number, tartar: boolean): void {
  const color = tartar ? 0xd9c264 : 0x8fd8c8;
  const path = lump(len / 2, wide / 2, 0.05, 0.9);
  c.fillStyle = rgba(color, 0.16);
  c.fill(path);
  c.lineWidth = 1.7;
  c.strokeStyle = rgba(color, 0.7);
  c.stroke(path);
  c.save();
  c.clip(path);
  const size = 11;
  c.lineWidth = 1.1;
  c.strokeStyle = rgba(color, 0.42);
  for (let y = -wide / 2, row = 0; y < wide / 2 + size; y += size * 1.5, row++)
    for (let x = -len / 2 + ((row % 2) * size * Math.sqrt(3)) / 2; x < len / 2 + size; x += size * Math.sqrt(3)) {
      poly(c, Array.from({ length: 6 }, (_, k) => polar(Math.PI / 6 + (k * Math.PI) / 3, size, x, y)));
      c.stroke();
    }
  c.restore();
}

/** Капля слизи в полёте. */
function spit(c: Pen, r: number): void {
  const color = 0xb4e052;
  disc(c, 0, 0, r, rgba(mix(NIGHT, color, 0.62), 1));
  ring(c, 0, 0, r, 1.8, rgba(color, 1));
  disc(c, -r * 0.3, -r * 0.35, r * 0.24, 'rgba(255,255,255,0.85)');
}

/** Слизь на башне: потёки поверх плашки, башня стреляет реже. */
function slime(c: Pen, r: number): void {
  const color = 0xb4e052;
  const path = shape((p) => {
    p.arc(0, 0, r, Math.PI * 1.02, Math.PI * 1.98);
    const drips: [number, number][] = [[0.88, -0.1], [0.68, 0.5], [0.42, -0.3], [0.12, -0.12], [-0.14, -0.42], [-0.5, 0.36], [-0.76, -0.14], [-0.98, 0.22]];
    drips.forEach(([x, y], i) => {
      const [x0, y0] = i ? drips[i - 1] : [0.99, -0.06];
      p.bezierCurveTo(x0 * r - r * 0.13, y0 * r, x * r + r * 0.13, y * r, x * r, y * r);
    });
    p.closePath();
  });
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  c.fillStyle = rgba(mix(NIGHT, color, 0.5), 0.66);
  c.fill(path);
  c.lineWidth = 2.4;
  c.lineJoin = 'round';
  c.strokeStyle = rgba(color, 0.95);
  c.stroke(path);
  c.restore();
  for (const [x, y, k] of [[-0.42, -0.62, 0.08], [0.3, -0.64, 0.1], [0.68, -0.28, 0.06]]) ring(c, x * r, y * r, k * r, 1.5, 'rgba(240,255,200,0.9)');
}

/** Пищевой комок, который проплывает над башнями желудка: накрытые не стреляют. */
function bolus(c: Pen, r: number): void {
  const ink = hue(0xd49a5c, 0.34);
  const path = lump(r * 0.96, r * 0.9, 0.055, 2.1);
  c.globalAlpha = 0.86;
  body(c, ink, [r, r], path);
  c.globalAlpha = 1;
  c.save();
  c.clip(path);
  for (const [x, y, k, color] of [[-0.42, -0.3, 0.2, 0xd8765c], [0.34, -0.42, 0.15, 0x9cc25a], [0.44, 0.24, 0.23, 0xe2c26c], [-0.2, 0.42, 0.17, 0x9cc25a], [-0.62, 0.22, 0.11, 0xe2c26c], [0.04, -0.02, 0.13, 0xd8765c]] as const) {
    const bit = lump(k * r, k * r * 0.8, 0.09, x * 9 + y * 4, x * r, y * r);
    c.fillStyle = rgba(mix(NIGHT, color, 0.6), 0.95);
    c.fill(bit);
    c.lineWidth = 1.6;
    c.strokeStyle = rgba(color, 0.95);
    c.stroke(bit);
  }
  c.restore();
}

/** Стайка красных клеток над башнями: накрытые не стреляют. */
function redCells(c: Pen, r: number): void {
  const ink = hue(ORGAN_LOOKS.blood.mid, 0.42);
  c.globalAlpha = 0.9;
  for (const [x, y, k, flat, turn] of [[-0.56, -0.42, 0.34, 0.72, 0.5], [0.12, -0.6, 0.33, 1, 0], [0.62, -0.2, 0.32, 0.6, -0.7], [-0.7, 0.24, 0.31, 1, 0], [-0.04, 0.02, 0.38, 0.86, 0.3], [0.5, 0.48, 0.35, 1, 0], [-0.18, 0.66, 0.31, 0.66, -0.4]]) {
    c.save();
    c.translate(x * r, y * r);
    c.rotate(turn);
    c.beginPath();
    c.ellipse(0, 0, k * r, k * r * flat, 0, 0, TAU);
    c.fillStyle = ink.fill;
    c.fill();
    c.lineWidth = LINE;
    c.strokeStyle = ink.edge;
    c.stroke();
    c.beginPath();
    c.ellipse(0, 0, k * r * 0.48, k * r * 0.48 * flat, 0, 0, TAU);
    c.fillStyle = rgba(0x050818, 0.35);
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = ink.faint;
    c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
}

/** Ход Бурильщика: холмик над ходом и нора. */
function mound(c: Pen, r: number): void {
  const ink = hue(ORGAN_LOOKS.bones.mid, 0.3);
  const path = shape((p) => {
    p.moveTo(-r, r * 0.5);
    p.quadraticCurveTo(-r * 0.7, -r * 0.8, 0, -r * 0.8);
    p.quadraticCurveTo(r * 0.7, -r * 0.8, r, r * 0.5);
    p.closePath();
  });
  body(c, ink, [r, r], path);
}
function burrow(c: Pen, r: number): void {
  const ink = hue(ORGAN_LOOKS.bones.mid, 0.3);
  c.save();
  c.scale(1, 0.72);
  disc(c, 0, 0, r * 1.12, ink.lit);
  disc(c, 0, r * 0.06, r * 0.94, rgba(0x03040e, 1));
  ring(c, 0, 0, r * 1.12, 2, ink.edge);
  c.restore();
  // крошки у края
  for (const [a, k, q] of [[0.5, 1.22, 0.13], [0.9, 1.1, 0.09], [2.5, 1.24, 0.11], [2.1, 1.08, 0.08]]) disc(c, Math.cos(a) * r * k, Math.sin(a) * r * k * 0.8, r * q, ink.edge);
}

/** Все предметы: сколько места занимает рисунок и чем он рисуется. */
const BLOCKS = {
  tooth: (c: Pen, upper: number) => tooth(c, upper > 0),
  villi: (c: Pen) => villi(c),
  cartilage: (c: Pen) => cartilage(c),
  scar: (c: Pen) => scar(c),
  bone: (c: Pen, cells: number) => bone(c, cells),
  gyrus: (c: Pen, cells: number) => gyrus(c, cells),
  septum: (c: Pen, cells: number) => septum(c, cells),
  plaque: (c: Pen, cells: number, stage: number) => plaque(c, cells, stage),
  stone: (c: Pen, cells: number, stage: number) => stone(c, cells, stage),
  plug: (c: Pen, r: number, stage: number, dna: number) => plug(c, r, stage, dna > 0),
  node: (c: Pen, r: number, stage: number, dna: number) => node(c, r, stage, dna > 0),
  clot: (c: Pen, r: number) => clot(c, r),
  lock: (c: Pen) => lock(c),
  valve: (c: Pen, w: number, shut: number) => valve(c, w, shut > 0),
  cloud: (c: Pen, r: number) => cloud(c, r),
  film: (c: Pen, len: number, wide: number, tartar: number) => film(c, len, wide, tartar > 0),
  spit: (c: Pen, r: number) => spit(c, r),
  slime: (c: Pen, r: number) => slime(c, r),
  bolus: (c: Pen, r: number) => bolus(c, r),
  redCells: (c: Pen, r: number) => redCells(c, r),
  mound: (c: Pen, r: number) => mound(c, r),
  burrow: (c: Pen, r: number) => burrow(c, r),
} as const;
export type BlockId = keyof typeof BLOCKS;

/** Половина рисунка по ширине и высоте. */
function halfOf(id: BlockId, a: number, b: number): readonly [number, number] {
  if (id === 'bone' || id === 'gyrus' || id === 'septum' || id === 'plaque' || id === 'stone') return [(a * TILE) / 2 + 4, TILE / 2 + 2];
  if (id === 'film') return [a / 2 + 6, b / 2 + 6];
  if (id === 'valve') return [44, a / 2 + 16];
  if (id === 'burrow') return [a * 1.4, a * 1.2];
  if (id === 'node' || id === 'clot') return [a * 1.12, a * 1.12];
  if (id === 'plug' || id === 'cloud' || id === 'slime' || id === 'bolus' || id === 'redCells' || id === 'mound' || id === 'spit') return [a * 1.04 + 4, a * 1.04 + 4];
  return [TILE / 2 + 2, TILE / 2 + 2];
}

/** Рисует предмет (для листа образцов). */
export const paintBlock = (c: Pen, id: BlockId, ...sizes: number[]): void => (BLOCKS[id] as (c: Pen, ...n: number[]) => void)(c, ...sizes);

/** Картинка предмета; числа — его размеры (см. `BLOCKS`). Рисуется один раз на набор чисел. */
export function blockImage(scene: Phaser.Scene, id: BlockId, ...sizes: number[]): Phaser.GameObjects.Image {
  const [w, h] = halfOf(id, sizes[0] ?? 0, sizes[1] ?? 0).map(Math.ceil);
  const area: ArtBox = { x: -w, y: -h, w: w * 2, h: h * 2 };
  // крупным и полупрозрачным хватает меньшей плотности
  const density = Math.max(w, h) > 130 ? 1.25 : LOOK_DENSITY;
  return artImage(scene, bakeCanvasArt(scene, ['flat-block', id, ...sizes.map((n) => Math.round(n * 10) / 10)].join('-'), area, (c) => paintBlock(c, id, ...sizes), density), area);
}

/** Препятствия карты, которые стоят весь бой: зубы, ворсинки, хрящ, рубцы, кости, извилины, перегородки. `layer` — слой мира над полем. */
export function addBlocks(scene: Phaser.Scene, layer: Phaser.GameObjects.Container): void {
  const at = (key: string): readonly [col: number, row: number] => key.split(',').map(Number) as [number, number];
  const put = (image: Phaser.GameObjects.Image, cells: readonly (readonly [number, number])[], turn = 0): void => {
    const [a, b] = [tileCenter(...cells[0]), tileCenter(...cells[cells.length - 1])];
    layer.add(image.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2).setRotation(turn));
  };
  for (const key of TOOTH_TILES) {
    if (BONE_TILES.has(key)) continue;
    const cell = at(key);
    put(LEVEL.villi ? blockImage(scene, 'villi') : blockImage(scene, 'tooth', Number(cell[1] < LEVEL.rows / 2)), [cell]);
  }
  for (const key of CARTILAGE_TILES) {
    if (SEPTUM_TILES.has(key)) continue;
    const cell = at(key);
    // одинаковые рисунки рядом повёрнуты по-разному
    put(blockImage(scene, SCAR_TILES.has(key) ? 'scar' : 'cartilage'), [cell], ((cell[0] * 3 + cell[1]) % 4) * (Math.PI / 2));
  }
  for (const [id, list] of [['bone', LEVEL.bones], ['gyrus', LEVEL.gyri], ['septum', LEVEL.septa]] as const)
    for (const { cells } of list ?? []) put(blockImage(scene, id, cells.length), cells, cells.length > 1 && cells[0][0] === cells[1][0] ? Math.PI / 2 : 0);
}
