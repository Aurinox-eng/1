import { FIGURES, polar, reach, type Figure, type Pt } from './atomFigures';
import { CONFIG } from './config';
import { isKeyNode, NET, nodeKey } from './treeNet';

/**
 * Раскладка древа «Атом» (экран «Улучшения»). В середине ядро «Сильное вещество» со своими электронами, вокруг на оболочках — башни. Каждая башня — созвездие: рисунок башни в середине, узлы на
 * внутренней орбите, на контуре лекарства (`src/atomFigures.ts`) и на внешней орбите. Башни стоят через равные углы, сколько бы их ни было открыто: рисунок зеркален относительно вертикали в любой
 * момент игры. Только расчёт мест: какие узлы видны и куплены — `src/meta.ts`, рисунок — `src/atomArt.ts`.
 */

/** Башни в том порядке, в котором открываются: первые `INNER_SHELL` стоят на внутренней оболочке, остальные — на внешней. */
export const ATOM_TOWERS = ['pill', 'syrup', 'fizz', 'syringe', 'ampule', 'lamp', 'antibiotic', 'vitamin', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'drip', 'vaccine', 'sorbent'] as const;
export type AtomTower = (typeof ATOM_TOWERS)[number];
const INNER_SHELL = 8;

/** Радиусы, пикселей мира при масштабе 1: ядро и три его орбиты; рисунок башни, внутренняя и внешняя орбиты башни; узлы — обычный, «Связка» и ключевой. */
export const ATOM = { core: 50, coreOrbits: [84, 118, 152], tower: 44, inner: 68, ring: 140, node: 10.5, link: 12.5, key: 19 } as const;
/** Сколько места занимает созвездие: внешняя орбита и половина зазора до соседнего. */
const SPAN = ATOM.ring + 6;
/** От крайней орбиты ядра до его обода, от обода до созвездия, от крайнего созвездия до края поля. */
const EDGE = 16;
const CORE_GAP = 20;
const RIM = 24;
const DEG = Math.PI / 180;

/** Где стоит узел: на орбите ядра, на внутренней орбите башни, на контуре лекарства, на внешней орбите; рисунок башни — в середине. */
export type Track = 'core' | 'inner' | 'outline' | 'ring' | 'center';

export interface AtomNode {
  key: string;
  x: number;
  y: number;
  r: number;
  /** Середина своего атома, расстояние до неё и угол на экране. */
  cx: number;
  cy: number;
  orbit: number;
  a: number;
  track: Track;
  /** Угол от оси башни (у ядра — от верха) по часовой, градусы; у зеркальной башни — до отражения. */
  deg: number;
}

export interface TowerAtom {
  id: AtomTower;
  /** Место: радиус оболочки и угол (0 — вправо, по часовой); `grow` — доля размера, когда башня только появляется. */
  shell: 1 | 2;
  dist: number;
  angle: number;
  radius: number;
  grow: number;
  /** У башни есть видимые узлы. */
  open: boolean;
}

/** Место созвездия, которое ещё не открыто: на фоне, без узлов и имени. */
export interface FarAtom {
  dist: number;
  angle: number;
}

export interface AtomLayout {
  towers: TowerAtom[];
  far: FarAtom[];
  /** Видимые орбиты ядра и радиус атома ядра. */
  coreOrbits: number[];
  coreRadius: number;
  /** Радиусы оболочек, на которых стоят башни (0 — оболочки ещё нет), и край поля. */
  shells: [number, number];
  rim: number;
  /** Половина ширины и высоты всего древа. */
  half: { w: number; h: number };
}

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** Узел башни (`towerSyrup#1`); у Таблетки его нет: она открыта с начала. */
export const towerNodeKey = (id: string): string => nodeKey(`tower${cap(id)}`, 1);

/** Электроны ядра: номер орбиты и угол от верха. Первая орбита — уровни «Сильного вещества», две другие — общие улучшения; каждая занята целиком через равные углы, соседние по сети узлы стоят рядом. */
const CORE_SEATS: Record<string, (level: number) => [orbit: number, deg: number]> = {
  damage: (L) => [0, 36 * (L - 1)],
  coins: (L) => [1, -11.25 - 22.5 * (L - 1)],
  recycle: (L) => [1, -146.25 - 22.5 * (L - 1)],
  reward: (L) => [1, 11.25 + 22.5 * (L - 1)],
  lives: (L) => [2, -50 + 20 * (L - 1)],
  shield: (L) => [2, -70 - 20 * (L - 1)],
  autoWave: () => [2, 10],
  fever: () => [2, 30],
  reinforce: (L) => [2, 50 + 20 * (L - 1)],
};

/** Углы узлов «Связки» и ключевого узла на внешней орбите. */
const FOOT = 143.5;

/**
 * Узлы башни. «Сила» 1 — над рисунком башни, остальная «Сила» обходит контур справа, «Скорострельность» — слева; внутри контура «Дальность» справа и «Цена» слева.
 * Ключевой узел — на вершине внешней орбиты, «Связка» — внизу её, с той стороны, откуда открывается. У башен, где «Связка» растёт от первой «Силы», она начинается с вершины, а ключевой узел стоит рядом.
 */
function towerSeat(tower: string, f: Figure, kind: string, level: number): [Track, number] {
  const requires = CONFIG.meta.upgrades[`${tower}Link`].requires as [string, number];
  const early = requires[0] === `${tower}Power` && requires[1] === 1;
  switch (kind) {
    case 'Power':
      return level === 1 ? ['inner', 0] : ['outline', f.seats[level - 2]];
    case 'Range':
      return tower === 'vitamin' ? ['outline', -f.seats[level - 1]] : ['inner', f.inner[level - 1]];
    case 'Cheap':
      return ['inner', -f.inner[level - 1]];
    case 'Key':
      return ['ring', early ? 45 : 0];
    case 'Link':
      // у Витамина нет «Скорострельности»: её место на контуре занимают «Дальность» и «Связка»
      if (tower === 'vitamin') return ['outline', -f.seats[7 - level]];
      if (early) return ['ring', [0, -45, 180][level - 1]];
      return ['ring', [1, 0, -1].map((side) => 180 - side * (180 - (f.foot ?? FOOT)) * (requires[0] === `${tower}Power` ? 1 : -1))[level - 1]];
    default:
      // «Скорострельность» (у Пробиотика — «Урожай»)
      return ['outline', -f.seats[level - 1]];
  }
}

/** Все улучшения башни: `[вид, id, число уровней]`. */
const TOWER_UPGRADES = new Map<string, [kind: string, id: string, levels: number][]>(
  ATOM_TOWERS.map((tower) => [
    tower,
    Object.entries(CONFIG.meta.upgrades)
      .filter(([, u]) => u.branch === tower)
      .map(([id, u]) => [id.slice(tower.length), id, u.prices.length]),
  ]),
);

/** Углы `n` атомов на оболочке, градусы от верха: через равные промежутки; `between` — сверху промежуток, а не атом. */
const evenly = (n: number, between: boolean): number[] => Array.from({ length: n }, (_, i) => (360 / n) * (i + (between ? 0.5 : 0)));
const place = (at: { dist: number; angle: number }): Pt => [Math.cos(at.angle) * at.dist, Math.sin(at.angle) * at.dist];

/** Раскладка для видимых узлов. `shown` — башни, которые есть на экране (куплены или их узел виден). Радиусы наименьшие, при которых созвездия не касаются друг друга. */
export function atomLayout(visible: ReadonlySet<string>, shown: (tower: AtomTower) => boolean): AtomLayout {
  const list = ATOM_TOWERS.filter(shown);
  const core = new Set<number>([0]);
  for (const id of Object.keys(CORE_SEATS)) for (let L = 1; L <= CONFIG.meta.upgrades[id].prices.length; L++) if (visible.has(nodeKey(id, L))) core.add(CORE_SEATS[id](L)[0]);
  const coreOrbits = [...core].sort();
  const coreRadius = ATOM.coreOrbits[Math.max(...coreOrbits)] + EDGE;

  const inner = list.slice(0, INNER_SHELL);
  const outer = list.slice(INNER_SHELL);
  const chord = (n: number): number => (n > 1 ? SPAN / Math.sin(Math.PI / n) : 0);
  const d1 = Math.max(coreRadius + CORE_GAP + ATOM.ring, chord(inner.length));
  const a1 = evenly(inner.length, inner.length % 2 === 0);
  const a2 = evenly(outer.length, outer.length === 2 || outer.length === 6);
  /** Расстояние от ядра, на котором созвездие под углом `deg` не ближе касания к башням внутренней оболочки. */
  const beyond = (deg: number): number =>
    a1.reduce((d, a) => {
      const turn = (((deg - a + 540) % 360) - 180) * DEG;
      const rest = (SPAN * 2) ** 2 - (d1 * Math.sin(turn)) ** 2;
      // стоят почти друг за другом — нижний узел внешней башни не ложится на ключевой узел внутренней
      const behind = Math.abs(turn) < 5 * DEG ? d1 + ATOM.ring * 2 + ATOM.key + ATOM.link + 6 : 0;
      return rest > 0 ? Math.max(d, behind, d1 * Math.cos(turn) + Math.sqrt(rest)) : d;
    }, d1);
  // внешняя оболочка: каждая её башня не ближе касания к любой внутренней
  const d2 = outer.length ? Math.max(chord(outer.length), ...a2.map(beyond)) : 0;
  const towers = [...inner.map((id, i) => ({ id, deg: a1[i], shell: 1 as const, dist: d1 })), ...outer.map((id, i) => ({ id, deg: a2[i], shell: 2 as const, dist: d2 }))].map(
    ({ id, deg, shell, dist }): TowerAtom => ({ id, shell, dist, angle: (deg - 90) * DEG, radius: SPAN, grow: 1, open: TOWER_UPGRADES.get(id)!.some(([, up, levels]) => Array.from({ length: levels }, (_, i) => nodeKey(up, i + 1)).some((key) => visible.has(key))) }),
  );
  // неоткрытые созвездия: внешняя оболочка дополнена ими до полного круга, у внутренней они стоят снаружи, посередине между башнями
  const edge = outer.length ? a2 : a1;
  const step = 360 / Math.max(1, edge.length);
  const between = outer.length ? Math.round((ATOM_TOWERS.length - INNER_SHELL) / outer.length) - 1 : 1;
  const far = edge.flatMap((deg) => Array.from({ length: between }, (_, i): FarAtom => {
    const at = deg + (step * (i + 1)) / (between + 1);
    return { angle: (at - 90) * DEG, dist: outer.length ? d2 : Math.max(beyond(at), coreRadius + CORE_GAP + ATOM.ring + 40) };
  }));
  const reachOf = (n: 0 | 1): number => Math.max(coreRadius, ...towers.map((t) => Math.abs(place(t)[n]) + ATOM.ring));
  return { towers, far, coreOrbits, coreRadius, shells: [d1, d2], rim: Math.max(d1, d2) + ATOM.ring + RIM, half: { w: reachOf(0), h: reachOf(1) } };
}

/** Раскладка между `from` и `to` (`k` от 0 до 1): башни переезжают по дуге, новая вылетает от ядра. */
export function mixLayout(from: AtomLayout, to: AtomLayout, k: number): AtomLayout {
  if (k >= 1) return to;
  const mix = (a: number, b: number): number => a + (b - a) * k;
  const before = new Map(from.towers.map((t) => [t.id, t]));
  return {
    towers: to.towers.map((t) => {
      const was = before.get(t.id);
      if (!was) return { ...t, dist: mix(from.coreRadius, t.dist), grow: k };
      const turn = Math.atan2(Math.sin(t.angle - was.angle), Math.cos(t.angle - was.angle));
      return { ...t, dist: mix(was.dist, t.dist), angle: was.angle + turn * k };
    }),
    far: [],
    coreOrbits: to.coreOrbits,
    coreRadius: mix(from.coreRadius, to.coreRadius),
    shells: [mix(from.shells[0], to.shells[0]), from.shells[1] ? mix(from.shells[1], to.shells[1]) : to.shells[1] && mix(from.shells[0], to.shells[1])],
    rim: mix(from.rim, to.rim),
    half: { w: mix(from.half.w, to.half.w), h: mix(from.half.h, to.half.h) },
  };
}

/** Перевод из местных координат башни в мир; башни слева зеркальны башням справа. */
export function towerFrame(t: { dist: number; angle: number; grow?: number }): (p: Pt) => Pt {
  const [cx, cy] = place(t);
  const side = cx < -1 ? -1 : 1;
  const [ux, uy] = [Math.cos(t.angle), Math.sin(t.angle)];
  const k = t.grow ?? 1;
  return ([x, y]) => [cx + k * (y * ux - side * x * uy), cy + k * (y * uy + side * x * ux)];
}

/** Места всех узлов ядра и показанных башен. */
export function atomNodes(l: AtomLayout): Map<string, AtomNode> {
  const nodes = new Map<string, AtomNode>();
  for (const [id, seat] of Object.entries(CORE_SEATS)) {
    for (let L = 1; L <= CONFIG.meta.upgrades[id].prices.length; L++) {
      const [i, deg] = seat(L);
      const [a, orbit] = [(deg - 90) * DEG, ATOM.coreOrbits[i]];
      // умения стоят в общем ряду третьей орбиты: чуть крупнее обычных, но не касаются соседей
      nodes.set(nodeKey(id, L), { key: nodeKey(id, L), x: Math.cos(a) * orbit, y: Math.sin(a) * orbit, r: isKeyNode(id) ? 14 : ATOM.node, cx: 0, cy: 0, orbit, a, track: 'core', deg });
    }
  }
  for (const t of l.towers) {
    const f = FIGURES[t.id];
    const world = towerFrame(t);
    const [cx, cy] = place(t);
    for (const [kind, id, levels] of TOWER_UPGRADES.get(t.id)!)
      for (let L = 1; L <= levels; L++) {
        const key = nodeKey(id, L);
        const [track, deg] = towerSeat(t.id, f, kind, L);
        const orbit = track === 'inner' ? ATOM.inner : track === 'ring' ? ATOM.ring : reach(f, deg);
        const [x, y] = world(polar(deg, orbit));
        nodes.set(key, { key, x, y, r: isKeyNode(id) ? ATOM.key : kind === 'Link' ? ATOM.link : ATOM.node, cx, cy, orbit: orbit * t.grow, a: Math.atan2(y - cy, x - cx), track, deg });
      }
    if (NET.nodes.has(towerNodeKey(t.id))) nodes.set(towerNodeKey(t.id), { key: towerNodeKey(t.id), x: cx, y: cy, r: ATOM.tower * t.grow, cx, cy, orbit: 0, a: t.angle, track: 'center', deg: 0 });
  }
  return nodes;
}

const arcOf = (r: number, from: number, to: number): Pt[] => {
  const n = Math.max(1, Math.ceil((Math.abs(to - from) * DEG * r) / 7));
  return Array.from({ length: n + 1 }, (_, i) => polar(from + ((to - from) * i) / n, r));
};
/** Угол `b`, ближайший к `a` (±360). */
const near = (a: number, b: number): number => b + 360 * Math.round((a - b) / 360);
const curve = (a: Pt, c: Pt, b: Pt, n = 7): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as const; });

/** Часть контура между углами `a` и `b`: через все его вершины. */
export function outlinePart(f: Figure, a: number, b: number): Pt[] {
  const sign = Math.sign(b - a) || 1;
  const marks: number[] = [];
  for (const [x, y] of f.half) {
    const deg = Math.atan2(x, y) / DEG;
    for (const d of [deg, -deg]) if ((d - a) * sign > 0.5 && (b - d) * sign > 0.5) marks.push(d);
  }
  marks.sort((p, q) => (p - q) * sign);
  return [a, ...marks, b].map((d) => polar(d, reach(f, d)));
}

/** Путь связи между двумя узлами одного атома — точки мира. По своей орбите или контуру, если узлы стоят на них рядом; на внешнюю орбиту связь выходит плавно и дальше идёт по ней. */
export function linkPath(t: TowerAtom | null, a: AtomNode, b: AtomNode): Pt[] {
  if (t === null) return corePath(a, b);
  const world = towerFrame(t);
  const f = FIGURES[t.id];
  const local = (n: AtomNode): Pt => (n.track === 'center' ? [0, 0] : polar(n.deg, n.track === 'inner' ? ATOM.inner : n.track === 'ring' ? ATOM.ring : reach(f, n.deg)));
  const to = near(a.deg, b.deg);
  let path: Pt[];
  if (a.track === 'inner' && b.track === 'inner') path = arcOf(ATOM.inner, a.deg, to);
  else if (a.track === 'ring' && b.track === 'ring') path = arcOf(ATOM.ring, a.deg, to);
  else if (a.track === 'outline' && b.track === 'outline' && Math.abs(to - a.deg) < 60) path = outlinePart(f, a.deg, to);
  else if (a.track === 'outline' && b.track === 'ring') {
    const sign = Math.sign(to - a.deg);
    const turn = a.deg + sign * Math.min(13, Math.abs(to - a.deg));
    path = [...curve(local(a), polar(a.deg + sign * 3, ATOM.ring - 1), polar(turn, ATOM.ring)), ...arcOf(ATOM.ring, turn, to)];
  } else if (a.track === 'ring' && b.track === 'outline') return linkPath(t, b, a).reverse();
  else path = [local(a), local(b)];
  return path.map(world);
}

/** Связь внутри ядра: по орбите, если узлы на ней соседи; через узел — мостиком над ним; между орбитами — прямой. */
function corePath(a: AtomNode, b: AtomNode): Pt[] {
  if (a.orbit !== b.orbit) return [[a.x, a.y], [b.x, b.y]];
  const to = near(a.deg, b.deg);
  const flip = (p: Pt): Pt => [p[0], -p[1]];
  if (Math.abs(to - a.deg) * DEG * a.orbit <= 62) return arcOf(a.orbit, a.deg, to).map(flip);
  return curve(polar(a.deg, a.orbit), polar((a.deg + to) / 2, a.orbit + 34), polar(to, a.orbit)).map(flip);
}
