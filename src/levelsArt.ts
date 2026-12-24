import { both, paintDial, paintRoads, paintTilts, type Road } from './atomArt';
import type { Pt } from './atomFigures';
import { COLOR, CORE_HUE, disc, paintHaze, paintNucleus, putGlow, putMedallion, putNode, putNumber, starPath, TAU, tint, type C2, type NodeState } from './atomParts';
import { ORGAN_IDS, organHue, organIndex, organStars, paintOrgan, type OrganId } from './organSigns';

/**
 * Выбор уровня — звёздная карта, как древо улучшений (Canvas 2D): в середине солнце, на двух орбитах 16 созвездий-органов, в каждом узлы его уровней. Золотой путь идёт от солнца по внутренней орбите,
 * потом по внешней, по часовой стрелке. Карта рисуется один раз при входе на экран, выбор уровня её не меняет.
 */

/** Размеры карты, пикселей экрана: солнце, полуоси двух орбит, знак органа и круг созвездия, узел открытого и закрытого уровня, половина расстояния между уровнями одного органа. */
export const STAR_MAP = { sun: 38, orbits: [[210, 146], [352, 250]], sign: 57, ring: 63, open: 21, closed: 18, half: 25 } as const;
const PER_ORBIT = 8;
/** Звёзды пройденного уровня — под узлом: радиус и углы от низа, градусы. */
const STARS = { r: 7.5, angles: [-43, 0, 43] };

/** Орбита, размеченная по длине: `at(s)` — точка через `s` пикселей пути от верха по часовой стрелке. */
interface Orbit {
  length: number;
  at: (s: number) => Pt;
}
function orbitOf(rx: number, ry: number): Orbit {
  const n = 720;
  const points = Array.from({ length: n + 1 }, (_, i): Pt => [Math.sin((i * TAU) / n) * rx, -Math.cos((i * TAU) / n) * ry]);
  const sums = [0];
  for (let i = 1; i <= n; i++) sums.push(sums[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = sums[n];
  return {
    length,
    at: (s) => {
      const d = ((s % length) + length) % length;
      const i = Math.max(1, sums.findIndex((sum) => sum >= d));
      const k = (d - sums[i - 1]) / (sums[i] - sums[i - 1]);
      return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * k, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * k];
    },
  };
}
const ORBITS = STAR_MAP.orbits.map(([rx, ry]) => orbitOf(rx, ry));

/** Узел уровня: место от солнца, орбита и путь по ней. */
export interface LevelSpot {
  level: number;
  x: number;
  y: number;
  r: number;
  orbit: number;
  way: number;
  organ: number;
  state: NodeState;
  stars: number;
}
export interface OrganSpot {
  id: OrganId;
  x: number;
  y: number;
  state: NodeState;
}

/** Созвездия стоят через равные отрезки пути: на внутренней орбите — по сторонам от верха, на внешней — с самого верха, поэтому карта симметрична. */
const organWay = (i: number): [orbit: number, way: number] => (i < PER_ORBIT ? [0, ((i + 0.5) * ORBITS[0].length) / PER_ORBIT] : [1, ((i - PER_ORBIT) * ORBITS[1].length) / PER_ORBIT]);

/** Места созвездий и уровней 1…count; `state` — пройден, открыт или закрыт. */
export function starMap(count: number, state: (level: number) => NodeState, stars: (level: number) => number): { organs: OrganSpot[]; levels: LevelSpot[] } {
  const all = Array.from({ length: count }, (_, i) => i + 1);
  const levels: LevelSpot[] = [];
  const organs: OrganSpot[] = [];
  ORGAN_IDS.forEach((id, organ) => {
    const own = all.filter((level) => organIndex(level) === organ);
    const [orbit, way] = organWay(organ);
    const [x, y] = ORBITS[orbit].at(way);
    own.forEach((level, i) => {
      const at = way + (i - (own.length - 1) / 2) * STAR_MAP.half * 2;
      const [lx, ly] = ORBITS[orbit].at(at);
      const s = state(level);
      levels.push({ level, x: lx, y: ly, r: s === 'idle' ? STAR_MAP.closed : STAR_MAP.open, orbit, way: at, organ, state: s, stars: stars(level) });
    });
    const states = own.map(state);
    organs.push({ id, x, y, state: states.every((s) => s === 'bought') ? 'bought' : states.every((s) => s === 'idle') ? 'idle' : 'ready' });
  });
  return { organs, levels };
}

/** Дорога между соседними уровнями: по орбите, с внутренней на внешнюю — напрямик. */
function roadBetween(a: LevelSpot, b: LevelSpot): Pt[] {
  if (a.orbit !== b.orbit) return [[a.x, a.y], [b.x, b.y]];
  const n = Math.max(2, Math.ceil((b.way - a.way) / 8));
  return Array.from({ length: n + 1 }, (_, i) => ORBITS[a.orbit].at(a.way + ((b.way - a.way) * i) / n));
}

/** Звезда: заработанная — золотая, остальные — тёмные; тёмный ободок отделяет её от узла. */
export function paintStar(c: C2, x: number, y: number, r: number, earned: boolean): void {
  c.lineJoin = 'round';
  starPath(c, x, y, r);
  c.lineWidth = Math.min(r * 0.55, 10);
  c.strokeStyle = COLOR.night;
  c.stroke();
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, earned ? '#fff3bf' : '#3d4254');
  g.addColorStop(1, earned ? '#ffb52e' : '#262a38');
  c.fillStyle = g;
  c.fill();
}

/** Орбиты: тонкий бронзовый эллипс с делениями. */
function paintOrbits(c: C2): void {
  c.strokeStyle = COLOR.bronze;
  ORBITS.forEach((orbit, k) => {
    const [rx, ry] = STAR_MAP.orbits[k];
    c.globalAlpha = 0.5;
    c.lineWidth = 1.1;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
    c.stroke();
    c.globalAlpha = 0.22;
    c.beginPath();
    c.ellipse(0, 0, rx + 7, ry + 7, 0, 0, TAU);
    c.stroke();
    const ticks = Math.round(orbit.length / 9);
    c.globalAlpha = 0.34;
    c.beginPath();
    for (let i = 0; i < ticks; i++) {
      const [x, y] = orbit.at((i * orbit.length) / ticks);
      const d = Math.hypot(x / rx / rx, y / ry / ry);
      const [nx, ny] = [x / rx / rx / d, y / ry / ry / d];
      const long = i % 5 ? 4 : 7;
      c.moveTo(x, y);
      c.lineTo(x + nx * long, y + ny * long);
    }
    c.stroke();
  });
  c.globalAlpha = 1;
}

/** Созвездие органа: туманность, круг с делениями, знак тонкими линиями, на поворотах — звёзды. Закрытое — едва видное, без туманности. */
function paintConstellation(c: C2, o: OrganSpot, i: number): void {
  const { sign, ring } = STAR_MAP;
  const hue = organHue(o.id);
  const closed = o.state === 'idle';
  c.save();
  c.translate(o.x, o.y);
  // дорога и орбита под созвездием глуше: знак читается
  c.fillStyle = tint(COLOR.night, 0.55);
  disc(c, 0, 0, ring);
  c.fill();
  if (!closed) paintHaze(c, ring * 1.5, hue, o.state === 'bought' ? 1 : 0.85, i * 2.4);
  c.strokeStyle = closed ? COLOR.dust : COLOR.bronze;
  c.lineWidth = 1;
  c.globalAlpha = closed ? 0.28 : 0.62;
  disc(c, 0, 0, ring);
  c.stroke();
  c.globalAlpha *= 0.65;
  c.beginPath();
  for (let k = 0; k < 48; k++) {
    const a = (k * TAU) / 48;
    const from = ring - (k % 6 ? 3 : 6);
    c.moveTo(Math.cos(a) * from, Math.sin(a) * from);
    c.lineTo(Math.cos(a) * ring, Math.sin(a) * ring);
  }
  c.stroke();
  c.globalAlpha = 1;
  if (!closed) {
    paintOrgan(c, o.id, sign, tint(hue[1], 0.14), 0.24);
    paintOrgan(c, o.id, sign, tint(hue[1], 0.22), 0.1);
  }
  paintOrgan(c, o.id, sign, closed ? tint(COLOR.dust, 0.42) : tint(hue[0], 0.8), closed ? 0.026 : 0.034);
  for (const [x, y] of organStars(o.id)) {
    if (!closed) {
      c.fillStyle = tint(hue[1], 0.4);
      disc(c, x * sign, y * sign, 3.6);
      c.fill();
    }
    c.fillStyle = closed ? 'rgba(185,200,238,0.55)' : '#ffffff';
    disc(c, x * sign, y * sign, closed ? 1.2 : 1.7);
    c.fill();
  }
  c.restore();
}

/** Рисует карту. Начало координат — солнце; `reach` — длинная полуось трёх наклонных орбит, по которым летят кометы. */
export function paintStarMap(c: C2, { organs, levels }: { organs: OrganSpot[]; levels: LevelSpot[] }, reach: number, font: string): void {
  paintTilts(c, reach, 1);
  paintOrbits(c);
  organs.forEach((o, i) => paintConstellation(c, o, i));
  const first = levels[0];
  const roads: Road[] = [{ points: [[0, 0], [first.x, first.y]], state: both('bought', first.state), bond: false, alpha: 1 }];
  for (let i = 0; i + 1 < levels.length; i++) roads.push({ points: roadBetween(levels[i], levels[i + 1]), state: both(levels[i].state, levels[i + 1].state), bond: false, alpha: 1 });
  paintRoads(c, roads, 1);
  paintNucleus(c, STAR_MAP.sun, 1);
  for (const l of levels) if (l.state !== 'idle') putGlow(c, l.x, l.y, l.r, 1, l.state === 'ready' ? COLOR.ready : organHue(organs[l.organ].id)[1], l.state === 'ready' ? 2.4 : 2, 0.6);
  for (const l of levels) {
    putNumber(c, l.x, l.y, l.r, 1, l.state, organHue(organs[l.organ].id), l.level, font);
    if (l.state !== 'bought') continue;
    STARS.angles.forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      paintStar(c, l.x + Math.sin(a) * (l.r + 3), l.y + Math.cos(a) * (l.r + 3), STARS.r, i < l.stars);
    });
  }
}

/** Эмблема уровня (карточка, пауза, конец партии): орган уровня, сколько в нём волн и сколько пройдено. */
export interface LevelSeal {
  organ: OrganId;
  closed: boolean;
  waves: number;
  cleared: number;
}

/** Звёзды за победу — дугой под эмблемой: расстояние от её середины, угол между соседними, градусы, радиус средней и крайних. */
const CREST_STARS = { reach: 97, turn: 46, middle: 35, side: 29 };

/** Рисует эмблему вокруг начала координат: медальон с органом, вокруг по кругу радиуса `r` — путь волн, пройденное золотом, каждая десятая волна — узел. */
export function paintSeal(c: C2, r: number, d: LevelSeal): void {
  const hue = organHue(d.organ);
  paintHaze(c, r * 2.3, hue, d.closed ? 0.35 : 1, 1);
  paintDial(c, r);
  const done = Math.min(1, d.cleared / d.waves);
  const arc = (to: number): Pt[] => {
    const n = Math.max(2, Math.ceil(to * 90));
    return Array.from({ length: n + 1 }, (_, i) => [Math.sin((i * to * TAU) / n) * r, -Math.cos((i * to * TAU) / n) * r] as const);
  };
  paintRoads(c, [{ points: arc(1), state: 'idle', bond: false, alpha: 1 }, ...(done > 0 ? [{ points: arc(done), state: 'bought' as const, bond: false, alpha: 1 }] : [])], 1);
  const stops = Math.floor(d.waves / 10);
  for (let i = 1; i <= stops; i++) {
    const wave = i * 10;
    const a = (wave / d.waves) * TAU;
    const [x, y] = [Math.sin(a) * r, -Math.cos(a) * r];
    const state: NodeState = d.cleared >= wave ? 'bought' : 'idle';
    if (state === 'bought') putGlow(c, x, y, r * 0.1, 1, COLOR.gold, 2.4, 0.6);
    putNode(c, x, y, Math.max(5.5, r * (i === stops ? 0.13 : 0.1)), 1, state, 'node', CORE_HUE, 'power');
  }
  putMedallion(c, 0, 0, r * 0.6, 1, d.closed ? 'idle' : 'bought', hue, `organ-${d.organ}`, (s, glass) => {
    paintOrgan(s, d.organ, glass * 0.62, 'rgba(6,8,16,0.55)', 0.3);
    paintOrgan(s, d.organ, glass * 0.62, d.closed ? '#a7adbd' : COLOR.cream, 0.13);
  });
}

/** Эмблема на верхнем крае окна: под ней тёмный круг, чтобы рама окна сквозь неё не проходила; `stars` — звёзды за победу под ней. */
export function paintCrest(c: C2, r: number, seal: LevelSeal, stars: number | null): void {
  disc(c, 0, 0, r + 20);
  c.fillStyle = COLOR.night;
  c.fill();
  c.lineWidth = 2.2;
  c.strokeStyle = COLOR.bronze;
  c.stroke();
  paintSeal(c, r, seal);
  if (stars === null) return;
  for (const i of [-1, 1, 0]) {
    const a = (i * CREST_STARS.turn * Math.PI) / 180;
    paintStar(c, Math.sin(a) * CREST_STARS.reach, Math.cos(a) * CREST_STARS.reach, i === 0 ? CREST_STARS.middle : CREST_STARS.side, i + 1 < stars);
  }
}
