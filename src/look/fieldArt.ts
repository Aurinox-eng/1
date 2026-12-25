import { CONFIG } from '../config';
import { VIEW } from '../ui/Panel';
import { ACID_EDGES, BLOCKED_TILES, CARTILAGE_TILES, DARK_TILES, EDGES, FLOW_EDGES, LEVEL, PATH_TILES, PLAQUES, TOOTH_TILES, WORLD, cellKey } from '../level';
import { currentOrganId } from '../organs';
import { pointAt, tileCenter, type Edge } from '../pathing';
import { STEP, doors, mapLanes, read, wayOf } from './fieldGrid';
import { ORGAN_LOOKS, THROAT } from './organLines';
import { INK, TAU, disc, line, mix, polar, rgba, ring, type Pen, type Point } from './pen';
import { PLATE_R } from './towerSigns';

/** Поле боя плоским рисунком: тёмная ночь, узор ткани органа тонкими линиями, дорожка — ровная лента от зелени заразы к золоту организма, у левого края его мембрана. */

/** Сколько поля видно за краями мира при самом дальнем виде (и запас на тряску карты): по бокам и сверху. */
export function spare(): { x: number; y: number } {
  const far = Math.min(VIEW.w / WORLD.w, VIEW.h / WORLD.h);
  return { x: Math.max(160, Math.ceil((VIEW.w / far - WORLD.w) / 2) + 40), y: Math.ceil((VIEW.h / far - WORLD.h) / 2 + VIEW.y / far) + 8 };
}
/** Половина ширины дорожки до её края. */
const LANE = CONFIG.map.pathWidth / 2 + 2;
/** Цвета по ходу пути: у организма, переход, посередине (цвет органа), у входа заразы. */
type Tones = readonly [ours: number, turn: number, mid: number, theirs: number];
/** Доли пути: до `germs` зелень заразы, от `stir` до `calm` цвет органа, у `turn` переход, от `body` тепло организма. */
const WAY = { germs: 0.05, stir: 0.32, calm: 0.62, turn: 0.75, body: 0.88 };
/** Ночь внутри организма: x мира и цвет. */
const NIGHT = [[-470, 0x070a1a], [-222, 0x0c0914], [-61, 0x170e17], [76, 0x2b1a1c], [150, 0x47291f]] as const;
/** Дуги внутри организма: отступ от мембраны, яркость, толщина. */
const INNER: readonly (readonly [back: number, alpha: number, width: number])[] = [[44, 0.42, 1.4], [62, 0.24, 1], [118, 0.2, 1.4], [170, 0.15, 1.4], [236, 0.1, 1.4], [316, 0.07, 1.4], [410, 0.05, 1.4], [520, 0.035, 1.4]];
/** Зелёный свет у входов заразы: насколько за краем мира его середина, радиус, яркость при двух входах; `far` — где за краем гаснет дорожка. */
const FOG = { shift: 90, r: 640, alpha: 0.42, far: 300 };
/** Свет поля рядом с дорожкой: у организма, посередине у «Горла», у входа заразы (0–255). У других органов середина подкрашена их цветом. */
const GLOW = [[30, 18, 40], [9, 13, 36], [2, 25, 36]] as const;
/** Дорожка: край, тень у края, середина. */
const LANE_INK: Readonly<Record<'edge' | 'shade' | 'floor', Tones>> = { edge: [0xf2bd68, 0xb193cf, 0x7c97ea, 0x55e08a], shade: [0x2c2030, 0x201d3a, 0x141c42, 0x122e30], floor: [0x392838, 0x292648, 0x1a2452, 0x16393a] };
const FOLD_INK: Tones = [0xdca25e, 0x9b7fb4, 0x6f8df0, 0x4fcf94];
/** Кислота и желчь: край дорожки, тень, середина, пузырьки. */
const SOUR = { acid: [0xb4dc46, 0x1f2b10, 0x33451a, 0xd6f47c], bile: [0xe0b040, 0x30240e, 0x4a3818, 0xffdc82] } as const;
/** На скольких пикселях дорожки кислота набирает цвет. */
const SOUR_IN = 130;
/** Узор вдали от дорожек: яркость на краю поля и прибавка у самой дорожки. */
const FADE = { least: 0.09, near: 0.42, from: 50, reach: 300 };
/** Тёмная зона: цвет заливки, ширина мягкого края, цвет точек по краю и полумесяцев, радиус полумесяца. */
const DARK = { fill: 0x03040e, soft: 26, ink: 0x9a90d0, moon: 10 };

const ease = (k: number): number => {
  const q = Math.max(0, Math.min(1, k));
  return q * q * (3 - 2 * q);
};
/** Цвет места пути `way` (0 — вход заразы, 1 — организм). */
function tone([ours, turn, mid, theirs]: Tones, way: number): number {
  if (way < WAY.calm) return mix(theirs, mid, ease((way - WAY.germs) / (WAY.stir - WAY.germs)));
  return way < WAY.turn ? mix(mid, turn, (way - WAY.calm) / (WAY.turn - WAY.calm)) : mix(turn, ours, Math.min(1, (way - WAY.turn) / (WAY.body - WAY.turn)));
}

/** Мембрана организма — слегка выпуклая дуга: её x на высоте y. */
const ARC = 2600;
export const membraneX = (y: number): number => CONFIG.map.orgW - 6 - (y - WORLD.h / 2) ** 2 / (2 * ARC);
/** Рёбра, которые входят в организм, и высоты этих мест. */
const ends = (): Edge[] => EDGES.filter((e) => e.pts[e.pts.length - 1].x <= CONFIG.map.orgW + 4);
const gates = (): number[] => [...new Set(ends().map((e) => Math.round(e.pts[e.pts.length - 1].y)))];

/** Заливка внутри организма слева направо; `paint` меняет цвет ночи в точке x. */
function nightward(c: Pen, paint: (x: number, night: number) => number): CanvasGradient {
  const [from, to] = [NIGHT[0][0], NIGHT[NIGHT.length - 1][0]];
  const g = c.createLinearGradient(from, 0, to, 0);
  for (const [x, color] of NIGHT) g.addColorStop((x - from) / (to - from), rgba(paint(x, color), 1));
  return g;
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
  c.fillStyle = nightward(c, (_, color) => color);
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

/** Кусок дорожки одного цвета: путь и цвета края, тени и середины. */
interface Ribbon {
  path: Path2D;
  inks: readonly [edge: number, shade: number, floor: number];
}
/** Дорожки кусками: цвет идёт по ходу пути, на кислоте плавно переходит в её цвет; куски с кислотой — последними, чтобы другая дорожка их не перекрыла. */
function ribbons(inks: readonly [Tones, Tones, Tones], sour: readonly number[]): Ribbon[] {
  const list = new Map<string, Ribbon>();
  const order = [...wayOf()].sort(([a], [b]) => Number(ACID_EDGES.has(a.id)) - Number(ACID_EDGES.has(b.id)));
  for (const [edge, [a, b]] of order) {
    const acid = ACID_EDGES.has(edge.id);
    // соседнее ребро тоже с кислотой: на стыке цвет не меняется
    const [before, after] = [EDGES.some((e) => e.to === edge.from && ACID_EDGES.has(e.id)), EDGES.some((e) => e.from === edge.to && ACID_EDGES.has(e.id))];
    const steps = Math.max(2, Math.ceil(edge.length / 12));
    for (let i = 0; i < steps; i++) {
      const s = ((i + 0.5) * edge.length) / steps;
      const way = Math.round((a + ((b - a) * s) / edge.length) * 90) / 90;
      const tart = acid ? Math.round(Math.min(before ? 1 : ease(s / SOUR_IN), after ? 1 : ease((edge.length - s) / SOUR_IN)) * 12) / 12 : 0;
      const key = `${way.toFixed(3)}/${tart}`;
      let ribbon = list.get(key);
      if (!ribbon) list.set(key, (ribbon = { path: new Path2D(), inks: [0, 1, 2].map((k) => mix(tone(inks[k], way), sour[k], tart)) as [number, number, number] }));
      const [p, q] = [pointAt(edge, (i * edge.length) / steps), pointAt(edge, ((i + 1) * edge.length) / steps)];
      ribbon.path.moveTo(p.x, p.y);
      ribbon.path.lineTo(q.x, q.y);
    }
  }
  return [...list.values()];
}

/** Течение: стрелки по ходу дорожки. */
function paintFlow(c: Pen, edge: Edge, ink: (s: number) => number): void {
  const [gap, tip] = [46, 11];
  const count = Math.floor((edge.length - 40) / gap);
  c.lineJoin = c.lineCap = 'round';
  for (let i = 0; i <= count; i++) {
    const s = (edge.length - count * gap) / 2 + i * gap;
    const p = pointAt(edge, s);
    const at = (a: number, b: number): Point => [p.x + Math.cos(p.angle) * a - Math.sin(p.angle) * b, p.y + Math.sin(p.angle) * a + Math.cos(p.angle) * b];
    line(c, 4, rgba(ink(s), 0.62), at(-tip / 2, -17), at(tip / 2, 0), at(-tip / 2, 17));
  }
}
/** Кислота: пузырьки в дорожке. */
function paintBubbles(c: Pen, edge: Edge, color: number, roll: () => number): void {
  const inner = (side: 'from' | 'to'): boolean => EDGES.some((e) => ACID_EDGES.has(e.id) && e[side === 'from' ? 'to' : 'from'] === edge[side]);
  const end = edge.length - (inner('to') ? 0 : 80);
  for (let s = inner('from') ? 8 : 80; s < end; s += 13 + roll() * 15) {
    const p = pointAt(edge, s);
    const [x, y] = polar(p.angle + Math.PI / 2, (roll() - 0.5) * 60, p.x, p.y);
    const r = 2.2 + 6.2 * roll() ** 2;
    if (r < 3.4) disc(c, x, y, r, rgba(color, 0.55));
    else {
      disc(c, x, y, r, rgba(color, 0.12));
      ring(c, x, y, r, 1.5, rgba(color, 0.7));
      disc(c, x - r * 0.35, y - r * 0.35, r * 0.2, rgba(0xffffff, 0.7));
    }
  }
}

/** Прямоугольники темноты в мире; у края карты — до края поля. */
const darkness = (top: number, bottom: number): (readonly [x0: number, y0: number, x1: number, y1: number])[] =>
  (LEVEL.dark ?? []).map(([c0, r0, c1, r1]) => {
    const { orgW, tile } = CONFIG.map;
    return [orgW + c0 * tile, r0 === 0 ? top : r0 * tile, orgW + (c1 + 1) * tile, r1 === LEVEL.rows - 1 ? bottom : (r1 + 1) * tile] as const;
  });
/** Темнота: тёмная заливка с мягким краем и точками по границе. */
function paintDarkness(c: Pen, [x0, y0, x1, y1]: readonly [number, number, number, number]): void {
  const plate = (out: number, r: number): void => {
    c.beginPath();
    c.roundRect(x0 - out, y0 - out, x1 - x0 + out * 2, y1 - y0 + out * 2, r);
  };
  // мягкий край: несколько вложенных прямоугольников вместо размытия
  c.fillStyle = rgba(DARK.fill, 0.15);
  for (let i = 0; i < 6; i++) {
    plate(DARK.soft * (1 - i / 3), 64);
    c.fill();
  }
  plate(0, 48);
  c.fillStyle = rgba(DARK.fill, 0.3);
  c.fill();
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.strokeStyle = rgba(DARK.ink, 0.6);
  c.setLineDash([0.1, 11]);
  c.stroke();
  c.setLineDash([]);
}
/** Полумесяц: знак темноты в клетке. */
function paintMoon(c: Pen, x: number, y: number): void {
  const r = DARK.moon;
  c.save();
  c.translate(x, y);
  c.rotate(-0.6);
  c.beginPath();
  c.arc(-r * 0.2, 0, r, 0.914, TAU - 0.914);
  c.arc(r * 0.3, 0, r * 0.8, TAU - 1.433, 1.433, true);
  c.closePath();
  c.fillStyle = rgba(DARK.ink, 0.45);
  c.fill();
  c.restore();
}

/** Рисунок поля для карты текущей партии: расчёты — один раз, затем его можно рисовать по кускам. `cut` — кусок мира и его плотность. */
export function fieldPainter(word: string, font: string): (c: Pen, cut: { x: number; y: number; density: number }) => void {
  const organ = currentOrganId();
  const look = organ ? ORGAN_LOOKS[organ] : THROAT;
  const { far, way, sour } = mapLanes(spare());
  const { cols, rows, x: left, y: top, at } = far;
  const [right, bottom] = [WORLD.w - left, WORLD.h - top];
  let seed = 7;
  const roll = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const plain = look.mid === THROAT.mid;
  const mid = (tones: Tones, own: number): Tones => (plain ? tones : [tones[0], mix(tones[0], own, 0.5), own, tones[3]]);
  const inks = {
    edge: mid(LANE_INK.edge, mix(look.mid, 0xffffff, 0.08)),
    shade: mid(LANE_INK.shade, mix(0x101738, look.mid, 0.07)),
    floor: mid(LANE_INK.floor, mix(0x151d46, look.mid, 0.13)),
    fold: mid(FOLD_INK, look.mid),
  };
  const tart = SOUR[LEVEL.bile ? 'bile' : 'acid'];
  const roads = ribbons([inks.edge, inks.shade, inks.floor], tart);

  // свет дорожек на поле и цвет линий узора — маленькие картинки, растягиваются на всё поле; зерно прячет ступени тёмных цветов
  const small = (paint: (i: number, put: (r: number, g: number, b: number, a: number) => void) => void): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const c = canvas.getContext('2d')!;
    const image = c.createImageData(cols, rows);
    for (let i = 0; i < at.length; i++) paint(i, (r, g, b, a) => image.data.set([r, g, b, a], i * 4));
    c.putImageData(image, 0, 0);
    return canvas;
  };
  const middle = plain ? GLOW[1] : ([16, 8, 0] as const).map((shift, k) => [9, 13, 30][k] * 0.55 + (((look.mid >> shift) & 255) / 255) * 15);
  const light = small((i, put) => {
    // за краями мира поле уходит в темноту
    const x = left + (i % cols) * STEP;
    const out = Math.max(0, -x, x - WORLD.w) / 420;
    const k = Math.max(0, 1 - at[i] / 340) ** 1.5 * Math.max(0, 1 - out);
    const n = (roll() - 0.5) * 1.6;
    const warm = ease((way.at[i] - WAY.calm) / (WAY.body + 0.04 - WAY.calm));
    const sick = ease((WAY.stir - way.at[i]) / (WAY.stir - WAY.germs));
    const tint = (ch: 0 | 1 | 2): number => middle[ch] + (GLOW[0][ch] - middle[ch]) * warm + (GLOW[2][ch] - middle[ch]) * sick + [18, 22, -6][ch] * sour.at[i];
    put(7 + tint(0) * k + n, 10 + tint(1) * k + n, 26 + tint(2) * k + n, 255);
  });
  const blocks = [...TOOTH_TILES, ...CARTILAGE_TILES, ...PLAQUES.flatMap((p) => p.cells.map(([c, r]) => cellKey(c, r)))].map((key) => {
    const [c, r] = key.split(',').map(Number);
    return tileCenter(c, r);
  });
  /** Вокруг препятствия узор расступается. */
  const clear = (i: number): number => {
    const [x, y] = [left + (i % cols) * STEP, top + Math.floor(i / cols) * STEP];
    return blocks.reduce((k, b) => (Math.abs(b.x - x) < 90 && Math.abs(b.y - y) < 90 ? Math.min(k, ease((Math.hypot(b.x - x, b.y - y) - 34) / 40)) : k), 1);
  };
  const veil = small((i, put) => {
    const color = mix(tone(inks.fold, way.at[i]), tart[0], sour.at[i] * 0.8);
    const near = look.own ? 1 : (FADE.least + FADE.near * ease(1 - (at[i] - FADE.from) / FADE.reach) ** 1.1) * ease((at[i] - 46) / 14);
    put(color >> 16, (color >> 8) & 255, color & 255, 255 * near * clear(i));
  });
  const lines = look.lines({ far, roll });
  const stars = Array.from({ length: 90 }, () => ({ x: CONFIG.map.orgW + 30 + roll() * (right - CONFIG.map.orgW), y: top + roll() * (bottom - top), r: 0.5 + 0.8 * roll() ** 2, a: 0.12 + 0.36 * roll() }));
  const gatesIn = doors();
  // полумесяцы темноты: в большой зоне — через клетку, в маленькой — в каждой свободной
  const night = [...DARK_TILES].map((key) => key.split(',').map(Number)).map(([col, row]) => ({ ...tileCenter(col, row), odd: (col + row) % 2 === 1 })).filter(({ x, y }) => read(far, x, y) > 84);
  const moons = night.filter(({ odd }) => odd || night.length < 8).map(({ x, y }): Point => [x, y]);
  const start = seed;

  return (c, cut) => {
    const place = (p: Pen): void => p.setTransform(cut.density, 0, 0, cut.density, -cut.x * cut.density, -cut.y * cut.density);
    const stretch = (p: Pen, picture: HTMLCanvasElement): void => {
      p.imageSmoothingQuality = 'high';
      p.drawImage(picture, left - STEP / 2, top - STEP / 2, cols * STEP, rows * STEP);
    };
    place(c);
    stretch(c, light);
    // зелёный свет заразы: пятно у каждого входа, а не ровная полоса
    c.globalCompositeOperation = 'lighter';
    for (const door of gatesIn) {
      const [x, y] = [door.x + door.ux * FOG.shift, door.y + door.uy * FOG.shift];
      const glow = c.createRadialGradient(x, y, 0, x, y, FOG.r);
      for (let q = 0; q <= 8; q++) glow.addColorStop(q / 8, rgba(0x1f9d5c, (FOG.alpha / Math.sqrt(gatesIn.length / 2)) * (0.5 + 0.5 * Math.cos((q / 8) * Math.PI)) ** 1.6));
      c.fillStyle = glow;
      c.fillRect(x - FOG.r, y - FOG.r, FOG.r * 2, FOG.r * 2);
    }
    c.globalCompositeOperation = 'source-over';
    for (const s of stars) disc(c, s.x, s.y, s.r, rgba(0xc9d8ff, s.a));

    // узор: белые линии на отдельном холсте, затем цвет и яркость по месту
    const layer = document.createElement('canvas');
    layer.width = c.canvas.width;
    layer.height = c.canvas.height;
    const l = layer.getContext('2d')!;
    place(l);
    l.lineCap = l.lineJoin = 'round';
    for (const [path, width, alpha] of lines) {
      l.lineWidth = width;
      l.strokeStyle = rgba(0xffffff, alpha);
      l.stroke(path);
    }
    l.globalCompositeOperation = 'source-in';
    stretch(l, veil);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(layer, 0, 0);
    layer.width = layer.height = 0; // память холста — сразу назад
    place(c);

    for (const zone of darkness(top, bottom)) paintDarkness(c, zone);
    paintInside(c, left, top, bottom);
    c.lineJoin = 'round';
    const widths = [LANE * 2 + 2.2, LANE * 2 - 2.2, LANE * 2 - 26] as const;
    const colors = [inks.edge, inks.shade, inks.floor] as const;
    widths.forEach((width, k) => {
      c.lineWidth = width;
      c.lineCap = 'butt';
      // за краем карты дорожка гаснет (края — двумя тонкими линиями, иначе они просвечивают сквозь середину), в организме плавно выпрямляется и уходит влево
      for (const { x, y, ux, uy } of gatesIn) {
        const g = c.createLinearGradient(x, y, x + ux * FOG.far, y + uy * FOG.far);
        for (const [q, alpha] of [[0, 1], [0.18, 1], [0.45, 0.5], [1, 0]] as const) g.addColorStop(q, rgba(colors[k][3], alpha));
        const ink = ux > 0.5 ? g : rgba(colors[k][3], 1);
        const lane = (off: number, wide: number): void => line(c, wide, ink, [x - uy * off, y + ux * off], [x - uy * off + ux * FOG.far, y + ux * off + uy * FOG.far]);
        if (k) lane(0, width);
        else for (const s of [-1, 1]) lane(s * LANE, width - widths[1] + 0.2);
      }
      for (const edge of ends()) {
        const { x, y, angle } = pointAt(edge, edge.length);
        const level = y + Math.sin(angle) * 40;
        c.strokeStyle = nightward(c, (at, night) => mix(night, colors[k][0], ease((at + 70) / (CONFIG.map.orgW + 70))));
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + Math.cos(angle) * 40, level, x - 90, level);
        c.lineTo(-200, level);
        c.stroke();
      }
      c.lineCap = 'round';
      for (const { path, inks: own } of roads) {
        c.strokeStyle = rgba(own[k], 1);
        c.stroke(path);
      }
    });
    seed = start;
    for (const edge of EDGES) {
      if (ACID_EDGES.has(edge.id)) paintBubbles(c, edge, tart[3], roll);
      if (!FLOW_EDGES.has(edge.id)) continue;
      const [a, b] = wayOf().get(edge)!;
      paintFlow(c, edge, (s) => mix(tone(inks.edge, a + ((b - a) * s) / edge.length), 0xffffff, 0.25));
    }
    for (const [x, y] of moons) paintMoon(c, x, y);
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

/** Все места, где башня может стоять, в том числе под налётом и у закрытых веток: их открывают в бою. */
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
      if (PATH_TILES.has(key) || BLOCKED_TILES.has(key) || TOOTH_TILES.has(key) || CARTILAGE_TILES.has(key)) continue;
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
