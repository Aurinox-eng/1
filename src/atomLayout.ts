import { CONFIG } from './config';
import { isKeyNode, NET, nodeKey } from './treeNet';

/**
 * Раскладка древа «Атом» (экран «Улучшения»). В середине ядро «Сильное вещество» со своими электронами, вокруг на оболочках — башни, каждая сама атом: рисунок башни и узлы на её орбитах.
 * Башни стоят через равные углы, сколько бы их ни было открыто: рисунок зеркален относительно вертикали в любой момент игры. Только расчёт мест: какие узлы видны и куплены — `src/meta.ts`, рисунок — `src/atomArt.ts`.
 */

/** Башни в том порядке, в котором открываются: первые `INNER_SHELL` стоят на внутренней оболочке, остальные — на внешней. */
export const ATOM_TOWERS = ['pill', 'syrup', 'fizz', 'syringe', 'ampule', 'lamp', 'antibiotic', 'vitamin', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'drip', 'vaccine', 'sorbent'] as const;
export type AtomTower = (typeof ATOM_TOWERS)[number];
const INNER_SHELL = 8;

/** Радиусы, пикселей мира при масштабе 1: ядро и три его орбиты, рисунок башни (половина диагонали ромба) и три орбиты башни, узлы. */
export const ATOM = { core: 50, coreOrbits: [84, 118, 152], tower: 46, orbits: [70, 101, 129], node: 10.5, key: 15 } as const;
/** Зазоры: от крайнего узла до края атома, между атомами, от внешнего атома до края поля. */
const EDGE = 15;
const GAP = 6;
const RIM = 10;
const DEG = Math.PI / 180;

export interface AtomNode {
  key: string;
  x: number;
  y: number;
  r: number;
  /** Орбита узла: центр, радиус и угол на ней; у рисунка башни радиус 0. */
  cx: number;
  cy: number;
  orbit: number;
  a: number;
}

export interface TowerAtom {
  id: AtomTower;
  /** Место: радиус оболочки и угол (0 — вправо, по часовой), радиус самого атома; `grow` — доля размера, когда башня только появляется. */
  shell: 1 | 2;
  dist: number;
  angle: number;
  radius: number;
  grow: number;
  /** Орбиты, на которых есть видимые узлы. */
  orbits: number[];
}

export interface AtomLayout {
  towers: TowerAtom[];
  /** Видимые орбиты ядра и радиус атома ядра. */
  coreOrbits: number[];
  coreRadius: number;
  /** Радиусы оболочек, на которых стоят башни (0 — оболочки ещё нет), и края поля вокруг них. */
  shells: [number, number];
  rims: [number, number];
}

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** Узел башни (`towerSyrup#1`); у Таблетки его нет: она открыта с начала. */
export const towerNodeKey = (id: string): string => nodeKey(`tower${cap(id)}`, 1);

/** Место на орбите: номер орбиты, угол от верха (у башни — от наружной стороны) по часовой, градусы. */
type Seat = [orbit: number, deg: number];

/** Электроны ядра. Первая орбита — уровни «Сильного вещества», две другие — общие улучшения; каждая занята целиком через равные углы, соседние по сети узлы стоят рядом. */
const CORE_SEATS: Record<string, (level: number) => Seat> = {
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

/**
 * Электроны башни: на первых двух орбитах по 12 мест через 30°. Первая — «Сила» 1, «Скорострельность» и «Дальность», вторая — остальная «Сила», ключевой узел и «Цена»; на третьей три узла «Связки».
 * Места сдвинуты на полшага, поэтому связи к ядру и к соседним башням проходят между узлами.
 */
function towerSeat(tower: string, kind: string, level: number): Seat {
  switch (kind) {
    case 'Power':
      return level === 1 ? [0, 15] : [1, 15 + 30 * (level - 2)];
    case 'Range':
      // у Витамина нет «Скорострельности»: четыре узла и первая «Сила» делят орбиту на пять
      return tower === 'vitamin' ? [0, 15 + 72 * level] : [0, 15 + 30 * level];
    case 'Key':
      return [1, -15];
    case 'Cheap':
      return [1, -15 - 30 * level];
    case 'Link': {
      // первый узел «Связки» — у той стороны, где стоит узел, от которого она открывается
      const [parent, at] = CONFIG.meta.upgrades[`${tower}Link`].requires as [string, number];
      const first = parent.endsWith('Power') ? (at === 1 ? 0 : 120) : -120;
      return [2, first + (first < 0 ? -120 : 120) * (level - 1)];
    }
    default:
      // «Скорострельность» (у Пробиотика — «Урожай»)
      return [0, 15 - 30 * level];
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

/**
 * Раскладка для видимых узлов. `towers` — башни, которые есть на экране (куплены или их узел виден). Радиусы наименьшие, при которых атомы не касаются друг друга,
 * поэтому в начале игры атом небольшой и растёт вместе с древом.
 */
export function atomLayout(visible: ReadonlySet<string>, shown: (tower: AtomTower) => boolean): AtomLayout {
  const list = ATOM_TOWERS.filter(shown);
  const orbitsOf = (tower: AtomTower): number[] => {
    const set = new Set<number>();
    for (const [kind, id, levels] of TOWER_UPGRADES.get(tower)!) for (let L = 1; L <= levels; L++) if (visible.has(nodeKey(id, L))) set.add(towerSeat(tower, kind, L)[0]);
    return [...set].sort();
  };
  const core = new Set<number>([0]);
  for (const id of Object.keys(CORE_SEATS)) for (let L = 1; L <= CONFIG.meta.upgrades[id].prices.length; L++) if (visible.has(nodeKey(id, L))) core.add(CORE_SEATS[id](L)[0]);
  const coreOrbits = [...core].sort();
  const coreRadius = ATOM.coreOrbits[Math.max(...coreOrbits)] + EDGE;

  const inner = list.slice(0, INNER_SHELL);
  const outer = list.slice(INNER_SHELL);
  const orbits = new Map(list.map((id) => [id, orbitsOf(id)]));
  const radiusOf = (ids: AtomTower[]): number => Math.max(ATOM.tower + 8, ...ids.map((id) => (orbits.get(id)!.length ? ATOM.orbits[Math.max(...orbits.get(id)!)] + EDGE : 0)));
  const chord = (n: number, r: number): number => (n > 1 ? (r + GAP / 2) / Math.sin(Math.PI / n) : 0);
  const r1 = radiusOf(inner);
  const r2 = outer.length ? radiusOf(outer) : 0;
  const d1 = Math.max(coreRadius + GAP * 3 + r1, chord(inner.length, r1));
  const a1 = evenly(inner.length, inner.length % 2 === 0);
  const a2 = evenly(outer.length, outer.length === 2 || outer.length === 6);
  // внешняя оболочка: каждый её атом не ближе касания к любому внутреннему
  let d2 = 0;
  if (outer.length) {
    const need = r1 + r2 + GAP;
    d2 = Math.max(d1, chord(outer.length, r2));
    for (const b of a2)
      for (const a of a1) {
        const d = (((b - a + 540) % 360) - 180) * DEG;
        const rest = need ** 2 - (d1 * Math.sin(d)) ** 2;
        if (rest > 0) d2 = Math.max(d2, d1 * Math.cos(d) + Math.sqrt(rest));
      }
  }
  const atom = (ids: AtomTower[], angles: number[], shell: 1 | 2, dist: number, radius: number): TowerAtom[] =>
    ids.map((id, i) => ({ id, shell, dist, angle: (angles[i] - 90) * DEG, radius, grow: 1, orbits: orbits.get(id)! }));
  return {
    towers: [...atom(inner, a1, 1, d1, r1), ...atom(outer, a2, 2, d2, r2)],
    coreOrbits,
    coreRadius,
    shells: [d1, d2],
    rims: [d1 + r1 + RIM, d2 ? d2 + r2 + RIM : 0],
  };
}

/** Край поля атома, пикселей мира. */
export const atomRim = (l: AtomLayout): number => Math.max(...l.rims);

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
      return { ...t, dist: mix(was.dist, t.dist), angle: was.angle + turn * k, radius: mix(was.radius, t.radius) };
    }),
    coreOrbits: to.coreOrbits,
    coreRadius: mix(from.coreRadius, to.coreRadius),
    shells: [mix(from.shells[0], to.shells[0]), from.shells[1] ? mix(from.shells[1], to.shells[1]) : to.shells[1] && mix(from.rims[0], to.shells[1])],
    rims: [mix(from.rims[0], to.rims[0]), to.rims[1] && mix(from.rims[1] || from.rims[0], to.rims[1])],
  };
}

/** Места всех узлов ядра и показанных башен. Башни слева зеркальны башням справа. */
export function atomNodes(l: AtomLayout): Map<string, AtomNode> {
  const nodes = new Map<string, AtomNode>();
  const put = (key: string, cx: number, cy: number, orbit: number, a: number, r: number): void => {
    nodes.set(key, { key, x: cx + Math.cos(a) * orbit, y: cy + Math.sin(a) * orbit, r, cx, cy, orbit, a });
  };
  const size = (id: string): number => (isKeyNode(id) ? ATOM.key : ATOM.node);
  for (const [id, seat] of Object.entries(CORE_SEATS)) {
    for (let L = 1; L <= CONFIG.meta.upgrades[id].prices.length; L++) {
      const [orbit, deg] = seat(L);
      // умения стоят в общем ряду третьей орбиты: чуть крупнее обычных, но не касаются соседей
      put(nodeKey(id, L), 0, 0, ATOM.coreOrbits[orbit], (deg - 90) * DEG, isKeyNode(id) ? 13 : ATOM.node);
    }
  }
  for (const t of l.towers) {
    const cx = Math.cos(t.angle) * t.dist;
    const cy = Math.sin(t.angle) * t.dist;
    const side = cx < -1 ? -1 : 1;
    for (const [kind, id, levels] of TOWER_UPGRADES.get(t.id)!)
      for (let L = 1; L <= levels; L++) {
        const [orbit, deg] = towerSeat(t.id, kind, L);
        put(nodeKey(id, L), cx, cy, ATOM.orbits[orbit] * t.grow, t.angle + side * deg * DEG, size(id));
      }
    if (NET.nodes.has(towerNodeKey(t.id))) nodes.set(towerNodeKey(t.id), { key: towerNodeKey(t.id), x: cx, y: cy, r: ATOM.tower * t.grow, cx, cy, orbit: 0, a: t.angle });
  }
  return nodes;
}
