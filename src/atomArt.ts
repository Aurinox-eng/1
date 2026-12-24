import { FIGURES, type Pt } from './atomFigures';
import { glyphOf } from './atomIcons';
import { ATOM, ATOM_TOWERS, linkPath, towerNodeKey, type AtomLayout, type AtomNode, type AtomTower, type TowerAtom } from './atomLayout';
import { COLOR, CORE_HUE, disc, ELLIPSE, paintHaze, paintNucleus, putGlow, putMedallion, putNode, starPath, STAR_R, TAU, TILTS, tint, type C2, type Hue, type NodeKind, type NodeState } from './atomParts';
import { CONFIG } from './config';
import { CORE, isKeyNode, NET, nodeKey } from './treeNet';

/**
 * Рисунок древа «Атом» (экран «Улучшения») на Canvas 2D: звёздный атлас. В середине раскалённое ядро, вокруг созвездия-лекарства, купленный путь горит золотом. Рисуется на прозрачной картинке
 * чуть больше окна и только тогда, когда что-то изменилось (покупка, выбор узла, масштаб); небо под ней, кометы и мерцание — отдельные картинки сцены.
 */

/** Подпись узла или башни: место центра в пикселях экрана от ядра; `lead` — выноска от узла, когда подпись стоит не вплотную к нему. */
export interface AtomLabel {
  /** Узел или башня, чьё это имя. */
  key: string;
  lines: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  lead: [x0: number, y0: number, x1: number, y1: number] | null;
  accent: boolean;
}

export interface AtomPicture {
  layout: AtomLayout;
  nodes: ReadonlyMap<string, AtomNode>;
  /** Узлы, которые видны, и состояние каждого; башни — по их узлу, Таблетка — всегда куплена. */
  state: (key: string) => NodeState | null;
  towerState: (tower: string) => NodeState;
  selected: string;
  /** Доля появления узла (0–1): узлы нового кольца проявляются. */
  shown: (key: string) => number;
  zoom: number;
  /** Надпись ядра по словам; пустая — не помещается при этом масштабе. */
  coreLabel: string[];
  labels: AtomLabel[];
  /** Узлы с меткой «рекомендуем». */
  stars: string[];
  /** Готовая картинка лекарства башни. */
  medicine: (tower: AtomTower) => HTMLCanvasElement;
  font: string;
}

/** Подпись на поле: размер шрифта и высота строки, пикселей экрана. */
export const LABEL = { px: 21, line: 23 };

/** Лекарство под стеклом: поворот, градусы, и размер относительно обычного. Длинные стоят по диагонали, флаконы — прямо. */
const MEDICINE: Record<AtomTower, [turn: number, size: number]> = {
  pill: [-38, 1], syrup: [-90, 0.95], fizz: [-45, 0.88], syringe: [-45, 1.15], ampule: [-45, 1.12], lamp: [-35, 1], antibiotic: [-38, 0.98], vitamin: [0, 0.86],
  frost: [0, 0.96], patch: [-35, 1.05], serum: [-45, 1.05], spray: [-40, 1.12], probiotic: [-90, 0.88], drip: [-35, 1.02], vaccine: [-90, 0.92], sorbent: [0, 0.88],
};

const place = (t: { dist: number; angle: number }): Pt => [Math.cos(t.angle) * t.dist, Math.sin(t.angle) * t.dist];
const hueOf = (key: string): Hue => FIGURES[NET.nodes.get(key)!.sector]?.hue ?? CORE_HUE;
const kindOf = (upgrade: string): NodeKind => (isKeyNode(upgrade) ? 'key' : upgrade.endsWith('Link') ? 'link' : 'node');

/** Длинная полуось наклонных орбит: чуть за краем поля. */
export const ellipseReach = (l: AtomLayout): number => l.rim * 1.03;

/** Радиус узла на экране: при отдалении узлы уменьшаются медленнее древа, пока не касаются соседей. */
export function nodeRadius(r: number, zoom: number): number {
  return r * Math.max(zoom, Math.min(1, zoom * 1.2, 0.4));
}

/** Местные координаты башни: x — вправо от оси, y — наружу от ядра; башни слева зеркальны. */
function intoFrame(c: C2, t: { dist: number; angle: number; grow?: number }): void {
  const [x, y] = place(t);
  const side = x < -1 ? -1 : 1;
  const [ux, uy] = [Math.cos(t.angle), Math.sin(t.angle)];
  const k = t.grow ?? 1;
  c.transform(-side * uy * k, side * ux * k, ux * k, uy * k, x, y);
}

/** Три наклонные орбиты комет с длинной полуосью `reach`. */
export function paintTilts(c: C2, reach: number, px: number): void {
  for (const tilt of TILTS) {
    c.beginPath();
    c.ellipse(0, 0, reach, reach * ELLIPSE, (tilt * Math.PI) / 180, 0, TAU);
    c.lineWidth = 5 * px;
    c.strokeStyle = 'rgba(120,165,255,0.045)';
    c.stroke();
    c.lineWidth = 1.1 * px;
    c.strokeStyle = 'rgba(150,190,255,0.27)';
    c.stroke();
  }
}

/** Обод радиуса `r` с делениями. */
export function paintRim(c: C2, r: number, px: number): void {
  c.strokeStyle = COLOR.bronze;
  for (const [at, width, alpha] of [[r, 1.4, 0.5], [r - 9 * px, 0.8, 0.32]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = width * px;
    disc(c, 0, 0, at);
    c.stroke();
  }
  for (const long of [false, true]) {
    c.globalAlpha = long ? 0.6 : 0.3;
    c.lineWidth = (long ? 1.5 : 0.9) * px;
    c.beginPath();
    for (let i = 0; i < 240; i++) {
      if ((i % 10 === 0) !== long) continue;
      const a = (i * TAU) / 240;
      const [from, to] = [r - (long ? 9 : 5) * px, r + (long ? 5 : 0) * px];
      c.moveTo(Math.cos(a) * from, Math.sin(a) * from);
      c.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** Астролябия за древом: обод с делениями, круги оболочек и три наклонные орбиты. */
function paintAstrolabe(c: C2, p: AtomPicture): void {
  const { layout: l, zoom } = p;
  const px = 1 / zoom;
  paintTilts(c, ellipseReach(l), px);
  c.strokeStyle = COLOR.bronze;
  c.lineWidth = px;
  c.globalAlpha = 0.2;
  for (const r of l.shells) {
    if (!r) continue;
    disc(c, 0, 0, r);
    c.stroke();
  }
  paintRim(c, l.rim, px);
}

/** Созвездия, которые ещё не открыты: едва видный круг с точками звёзд, без узлов и имён. */
function paintFar(c: C2, p: AtomPicture): void {
  const px = 1 / p.zoom;
  for (const far of p.layout.far) {
    c.save();
    intoFrame(c, far);
    c.strokeStyle = COLOR.dust;
    c.fillStyle = '#b9c8ee';
    c.lineWidth = px;
    c.globalAlpha = 0.2;
    disc(c, 0, 0, ATOM.ring);
    c.stroke();
    disc(c, 0, 0, ATOM.tower);
    c.stroke();
    const stars = Array.from({ length: 12 }, (_, i): Pt => { const a = (i * TAU) / 12; const r = i % 2 ? 84 : 112; return [Math.sin(a) * r, Math.cos(a) * r]; });
    c.globalAlpha = 0.16;
    c.beginPath();
    stars.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.stroke();
    c.globalAlpha = 0.34;
    for (const [x, y] of stars) {
      disc(c, x, y, 1.7 * px);
      c.fill();
    }
    c.restore();
  }
  c.globalAlpha = 1;
}

/** Созвездие башни: туманность, силуэт лекарства, внутренняя и внешняя орбиты. `lit` — доля купленных узлов: чем больше, тем ярче туманность. */
function paintFigure(c: C2, t: TowerAtom, state: NodeState, lit: number, zoom: number): void {
  const f = FIGURES[t.id];
  const px = 1 / zoom;
  const own = state === 'bought';
  c.save();
  intoFrame(c, t);
  paintHaze(c, ATOM.ring * 1.5, f.hue, own ? 0.5 + 0.5 * lit : 0.3, ATOM_TOWERS.indexOf(t.id) * 2.4);
  const silhouette = new Path2D();
  f.half.forEach(([x, y], i) => (i ? silhouette.lineTo(x, y) : silhouette.moveTo(x, y)));
  for (let i = f.half.length - 1; i >= 0; i--) silhouette.lineTo(-f.half[i][0], f.half[i][1]);
  silhouette.closePath();
  const fill = c.createLinearGradient(0, 120, 0, -120);
  fill.addColorStop(0, tint(f.hue[1], own ? 0.2 : 0.08));
  fill.addColorStop(1, tint(f.hue[2], own ? 0.1 : 0.04));
  c.fillStyle = fill;
  c.fill(silhouette);
  c.lineJoin = 'round';
  c.strokeStyle = tint(f.hue[1], own ? 0.16 : 0.07);
  c.lineWidth = Math.max(6, 4 * px);
  c.stroke(silhouette);
  c.strokeStyle = tint(f.hue[0], own ? 0.42 : 0.22);
  c.lineWidth = Math.max(1, 0.9 * px);
  c.stroke(silhouette);
  if (zoom > 0.55) {
    c.strokeStyle = tint(f.hue[0], own ? 0.3 : 0.16);
    c.beginPath();
    for (const line of f.sketch) for (const m of [1, -1]) line.forEach(([x, y], i) => (i ? c.lineTo(x * m, y) : c.moveTo(x * m, y)));
    c.stroke();
  }
  c.strokeStyle = COLOR.bronze;
  c.lineWidth = Math.max(0.9, 0.9 * px);
  c.globalAlpha = own ? 0.42 : 0.28;
  disc(c, 0, 0, ATOM.inner);
  c.stroke();
  c.globalAlpha = own ? 0.6 : 0.36;
  disc(c, 0, 0, ATOM.ring);
  c.stroke();
  if (zoom > 0.6) {
    c.globalAlpha *= 0.7;
    c.beginPath();
    for (let i = 0; i < 72; i++) {
      const a = (i * TAU) / 72;
      const to = ATOM.ring + (i % 6 ? 3 : 6);
      c.moveTo(Math.cos(a) * ATOM.ring, Math.sin(a) * ATOM.ring);
      c.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    }
    c.stroke();
  }
  c.restore();
}

/** Орбиты ядра и его обод: от него отходят дороги к башням. */
function paintCoreRings(c: C2, p: AtomPicture): void {
  const px = 1 / p.zoom;
  const { coreOrbits, coreRadius: r } = p.layout;
  c.strokeStyle = COLOR.bronze;
  c.lineWidth = Math.max(0.9, 0.9 * px);
  c.globalAlpha = 0.5;
  for (const i of coreOrbits) {
    disc(c, 0, 0, ATOM.coreOrbits[i]);
    c.stroke();
  }
  for (const [at, width, alpha] of [[r, 2, 0.95], [r + 5, 0.9, 0.55]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = Math.max(width, width * px);
    c.strokeStyle = alpha > 0.9 ? '#b8924e' : COLOR.bronze;
    disc(c, 0, 0, at);
    c.stroke();
  }
  c.globalAlpha = 0.9;
  c.fillStyle = '#d9b46c';
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24;
    const size = i % 3 ? 1.6 : 4.2;
    c.save();
    c.translate(Math.cos(a) * (r + 2.5), Math.sin(a) * (r + 2.5));
    c.rotate(a + Math.PI / 4);
    c.fillRect(-size / 2, -size / 2, size, size);
    c.restore();
  }
  c.globalAlpha = 1;
}

// ───────────── связи ─────────────

/** Связи сети: цепочки уровней и то, от чего открывается первый. Соседство по кольцу между секторами не рисуется: узел, который им открыт, и так выделен зелёным. */
const LINKS: [parent: string, child: string][] = Object.entries(CONFIG.meta.upgrades)
  .filter(([, u]) => u.branch !== 'towers')
  .flatMap(([id, u]) => u.prices.map((_, i): [string, string] => [i ? nodeKey(id, i) : u.requires ? nodeKey(u.requires[0], u.requires[1]) : CORE, nodeKey(id, i + 1)]));

export interface Road {
  points: Pt[];
  state: NodeState;
  /** Дорога между башнями толще связи внутри созвездия. */
  bond: boolean;
  alpha: number;
}
interface Link extends Road {
  /** Узел, к которому ведёт связь. */
  to: string;
}

export const both = (a: NodeState | null, b: NodeState | null): NodeState => (a === 'bought' && b === 'bought' ? 'bought' : (a === 'bought' && b === 'ready') || (a === 'ready' && b === 'bought') ? 'ready' : 'idle');

const arcAround = (r: number, from: number, turn: number): Pt[] => {
  const n = Math.max(2, Math.ceil((Math.abs(turn) * r) / 12));
  return Array.from({ length: n + 1 }, (_, i) => [Math.cos(from + (turn * i) / n) * r, Math.sin(from + (turn * i) / n) * r] as const);
};

/** Дорога от ядра к башне: прямая; узел «Связки» на внешней орбите она обходит с двух сторон. */
function spoke(l: AtomLayout, t: TowerAtom, around: boolean): Pt[][] {
  const at = (x: number, y: number): Pt => [Math.cos(t.angle) * (t.dist + y) - Math.sin(t.angle) * x, Math.sin(t.angle) * (t.dist + y) + Math.cos(t.angle) * x];
  const start = l.coreRadius + 4 - t.dist;
  if (!around) return [[at(0, start), at(0, 0)]];
  const [a, b] = [-ATOM.ring - 27, -ATOM.ring + 27];
  const loop = (side: number): Pt[] => Array.from({ length: 13 }, (_, i) => at(side * 21 * Math.sin((i / 12) * Math.PI), a + ((b - a) * i) / 12));
  return [[at(0, Math.min(a, start)), at(0, a)], loop(1), loop(-1), [at(0, b), at(0, 0)]];
}

/** Дорога от башни внутренней оболочки к внешней: вверх, мимо соседнего созвездия, и по внешней оболочке. */
function climb(from: TowerAtom, to: TowerAtom): Pt[] {
  const [x, y] = place(from);
  const turnAt = from.angle + (7.8 * Math.PI) / 180;
  const corner: Pt = [Math.cos(turnAt) * to.dist, Math.sin(turnAt) * to.dist];
  const d = Math.hypot(corner[0] - x, corner[1] - y);
  const before: Pt = [corner[0] - ((corner[0] - x) * 26) / d, corner[1] - ((corner[1] - y) * 26) / d];
  const enter = turnAt + 26 / to.dist;
  const after: Pt = [Math.cos(enter) * to.dist, Math.sin(enter) * to.dist];
  const bend = Array.from({ length: 7 }, (_, i): Pt => { const [k, u] = [i / 6, 1 - i / 6]; return [u * u * before[0] + 2 * u * k * corner[0] + k * k * after[0], u * u * before[1] + 2 * u * k * corner[1] + k * k * after[1]]; });
  return [[x, y], ...bend, ...arcAround(to.dist, enter, (((to.angle - enter) % TAU) + TAU) % TAU)];
}

/** Путь связи, по которой открыт узел: от того, что уже было взято, к нему. */
export function linkTo(layout: AtomLayout, nodes: ReadonlyMap<string, AtomNode>, key: string): Pt[] {
  const found = collectLinks({ layout, nodes, state: () => 'bought', towerState: () => 'bought', shown: () => 1 }).find((l) => l.to === key);
  const n = nodes.get(key)!;
  return found?.points ?? [[n.cx, n.cy], [n.x, n.y]];
}

function collectLinks(p: Pick<AtomPicture, 'layout' | 'nodes' | 'state' | 'towerState' | 'shown'>): Link[] {
  const { layout: l, nodes } = p;
  const links: Link[] = [];
  const towers = new Map<string, TowerAtom>(l.towers.map((t) => [t.id, t]));
  for (const t of l.towers) {
    const requires = CONFIG.meta.upgrades[towerNodeKey(t.id).split('#')[0]]?.requires;
    const parent = requires ? towers.get(requires[0][5].toLowerCase() + requires[0].slice(6)) : undefined;
    const state = p.towerState(t.id);
    if (!parent) for (const points of spoke(l, t, p.state(`${t.id}Link#2`) !== null)) links.push({ to: towerNodeKey(t.id), bond: true, state, alpha: t.grow, points });
    else {
      const turn = Math.atan2(Math.sin(t.angle - parent.angle), Math.cos(t.angle - parent.angle));
      links.push({ to: towerNodeKey(t.id), bond: true, state: both(p.towerState(parent.id), state), alpha: t.grow, points: parent.shell === t.shell ? arcAround(t.dist, parent.angle, turn) : climb(parent, t) });
    }
  }
  for (const [from, to] of LINKS) {
    const b = nodes.get(to);
    const state = p.state(to);
    if (!b || !state) continue;
    const alpha = p.shown(to);
    const tower = towers.get(NET.nodes.get(to)!.sector);
    const a = nodes.get(from);
    if (from === CORE || !a) {
      // от самого ядра или от рисунка башни, у которой своего узла нет (Таблетка)
      links.push({ to, bond: false, state: both('bought', state), alpha, points: [[b.cx, b.cy], [b.x, b.y]] });
      continue;
    }
    const before = p.state(from);
    if (!before || a.cx !== b.cx || a.cy !== b.cy) continue;
    links.push({ to, bond: false, state: both(before, state), alpha: Math.min(alpha, p.shown(from)), points: linkPath(tower ?? null, a, b) });
  }
  return links;
}

/** Мазки каждого вида связи снизу вверх: [толщина в мире, наименьшая на экране, цвет]. Свет набран из нескольких прозрачных слоёв: края его не видны. Тёмная подложка отделяет дорогу от контуров под ней. */
const STROKES: Record<NodeState, [world: number, screen: number, color: string][]> = {
  idle: [[6, 3.4, 'rgba(4,6,12,0.75)'], [3, 1.2, 'rgba(126,112,78,0.85)'], [1.1, 0, 'rgba(10,11,16,0.9)']],
  ready: [[12, 5, 'rgba(214,126,48,0.07)'], [7, 3.4, 'rgba(214,126,48,0.13)'], [3, 1.4, COLOR.copper], [1.1, 0.45, '#ffd9a8']],
  bought: [[19, 8, 'rgba(255,164,60,0.1)'], [9, 4.6, 'rgba(255,192,92,0.3)'], [3.6, 1.7, '#ffc75f'], [1.6, 0.75, '#fffbe8']],
};

/** Свет купленного пути: столько нижних мазков рисуется на картинке в `SMALLER` раз мельче и растягивается — широкие мазки обходятся дешевле, а края у них мягче. */
const SOFT = 2;
const SMALLER = 4;
let halo: C2 | null = null;

/** Дороги: серые, зелёные к тому, что можно взять, золотые купленные. */
export function paintRoads(c: C2, roads: Road[], zoom: number): void {
  const px = 1 / zoom;
  halo ??= document.createElement('canvas').getContext('2d')!;
  halo.canvas.width = Math.ceil(c.canvas.width / SMALLER); // заодно очищает картинку
  halo.canvas.height = Math.ceil(c.canvas.height / SMALLER);
  const { a, d, e, f } = c.getTransform();
  halo.setTransform(a / SMALLER, 0, 0, d / SMALLER, e / SMALLER, f / SMALLER);
  for (const to of [c, halo]) {
    to.lineCap = 'round';
    to.lineJoin = 'round';
  }
  for (const state of ['idle', 'ready', 'bought'] as const) {
    // связи одного вида — одним путём: свет не складывается в местах, где они сходятся
    const groups = new Map<string, { path: Path2D; bond: boolean; alpha: number }>();
    for (const l of roads) {
      if (l.state !== state || l.alpha <= 0.02) continue;
      const name = `${l.bond}|${l.alpha}`;
      const group = groups.get(name) ?? groups.set(name, { path: new Path2D(), bond: l.bond, alpha: l.alpha }).get(name)!;
      l.points.forEach(([x, y], i) => (i ? group.path.lineTo(x, y) : group.path.moveTo(x, y)));
    }
    STROKES[state].forEach(([world, screen, color], i) => {
      if (zoom < 0.7 && screen === 0) return;
      const to = state === 'bought' && i < SOFT ? halo! : c;
      to.strokeStyle = color;
      for (const { path, bond, alpha } of groups.values()) {
        to.globalAlpha = alpha;
        to.lineWidth = Math.max(world, screen * px) * (bond ? 1.35 : 1);
        to.stroke(path);
      }
      if (to === c || i < SOFT - 1) return;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.drawImage(halo!.canvas, 0, 0, halo!.canvas.width * SMALLER, halo!.canvas.height * SMALLER);
      c.restore();
    });
  }
  c.globalAlpha = 1;
}

/** Рисует древо. Начало координат — центр ядра, масштаб уже задан. */
export function paintAtom(c: C2, p: AtomPicture): void {
  const px = 1 / p.zoom;
  paintAstrolabe(c, p);
  paintFar(c, p);
  const total = new Map<string, [bought: number, all: number]>();
  for (const [key, node] of NET.nodes) {
    const sum = total.get(node.sector) ?? total.set(node.sector, [0, 0]).get(node.sector)!;
    sum[1]++;
    if (p.state(key) === 'bought') sum[0]++;
  }
  for (const t of p.layout.towers) paintFigure(c, t, p.towerState(t.id), total.get(t.id)![0] / total.get(t.id)![1], p.zoom);
  paintCoreRings(c, p);
  paintRoads(c, collectLinks(p), p.zoom);
  paintNucleus(c, ATOM.core, px);
  if (p.coreLabel.length) {
    const size = LABEL.px * px;
    c.font = `800 ${size}px ${p.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#3c1a02';
    p.coreLabel.forEach((word, i) => c.fillText(word, 0, (i - (p.coreLabel.length - 1) / 2) * size * 1.12));
  }

  for (const t of p.layout.towers) {
    const r = ATOM.tower * 0.9 * t.grow;
    if (r * p.zoom < 2) continue;
    const [x, y] = place(t);
    const state = p.towerState(t.id);
    const { hue } = FIGURES[t.id];
    putGlow(c, x, y, r, 1, state === 'bought' ? hue[1] : state === 'ready' ? COLOR.ready : COLOR.dust, 1.9, state === 'idle' ? 0.25 : 0.6);
    putTower(c, x, y, r * p.zoom, px, state, t.id, p.medicine(t.id));
    if (p.selected === towerNodeKey(t.id)) ringAround(c, x, y, (ATOM.tower * p.zoom + 7) * px, px);
  }

  const chosen = NET.nodes.get(p.selected);
  const dots: { n: AtomNode; state: NodeState; upgrade: string; hue: Hue; r: number; shown: number }[] = [];
  for (const [key, n] of p.nodes) {
    const state = p.state(key);
    const node = NET.nodes.get(key)!;
    if (!state || node.ring === 0) continue;
    const shown = p.shown(key);
    dots.push({ n, state, upgrade: node.upgrade, hue: hueOf(key), shown, r: Math.max(1.2, nodeRadius(n.r, p.zoom) * shown) });
  }
  // сначала весь свет, потом узлы: зелёное свечение не красит купленного соседа
  for (const { n, state, hue, r, shown, upgrade } of dots) {
    if (state === 'idle') continue;
    c.globalAlpha = shown;
    if (state === 'ready') putGlow(c, n.x, n.y, r, px, COLOR.ready, 2.8, 0.7);
    else putGlow(c, n.x, n.y, r, px, hue[1], isKeyNode(upgrade) ? 3 : 2.5, 0.55);
  }
  for (const { n, state, upgrade, hue, r, shown } of dots) {
    c.globalAlpha = shown;
    putNode(c, n.x, n.y, r, px, state, kindOf(upgrade), hue, glyphOf(upgrade));
    // остальные уровни выбранного улучшения обведены тонко: видно всю ветку
    if (upgrade !== chosen?.upgrade || n.key === p.selected) continue;
    c.lineWidth = 1.3 * px;
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    disc(c, n.x, n.y, (r * (isKeyNode(upgrade) ? 1.4 : 1.16) + 2.5) * px);
    c.stroke();
  }
  c.globalAlpha = 1;
  const at = p.nodes.get(p.selected);
  if (at && chosen && chosen.ring !== 0) ringAround(c, at.x, at.y, (nodeRadius(at.r, p.zoom) * (isKeyNode(chosen.upgrade) ? 1.42 : 1.14) + 5) * px, px);

  // звёзды и подписи — в пикселях экрана
  c.save();
  c.scale(px, px);
  for (const key of p.stars) {
    const n = p.nodes.get(key);
    if (!n) continue;
    starPath(c, n.x * p.zoom, n.y * p.zoom - nodeRadius(n.r, p.zoom) * 1.15 - STAR_R - 5, STAR_R);
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = COLOR.night;
    c.stroke();
    c.fillStyle = '#ffd84d';
    c.fill();
  }
  paintLabels(c, p);
  c.restore();
}

/** Обод выбранного узла: белый круг с четырьмя засечками. */
function ringAround(c: C2, x: number, y: number, r: number, px: number): void {
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2.2 * px;
  disc(c, x, y, r);
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.lineTo(x + Math.cos(a) * (r + 5 * px), y + Math.sin(a) * (r + 5 * px));
  }
  c.stroke();
}

/** Башня: медальон с лекарством под стеклом; `source` — готовая картинка лекарства. */
export function putTower(c: C2, x: number, y: number, r: number, px: number, state: NodeState, id: AtomTower, source: HTMLCanvasElement): void {
  putMedallion(c, x, y, r, px, state, FIGURES[id].hue, id, (s, glass) => {
    const [ix, iy, size] = ink(id, source);
    const [turn, scale] = MEDICINE[id];
    const k = (glass * 1.62 * scale) / size;
    s.rotate((turn * Math.PI) / 180);
    s.scale(k, k);
    s.imageSmoothingQuality = 'high';
    s.drawImage(source, -ix, -iy);
    s.setTransform(1, 0, 0, 1, s.canvas.width / 2, s.canvas.height / 2);
  });
}

/** Где на картинке лекарства сам рисунок: середина и размер квадрата вокруг непрозрачных точек, доли сторон. Считается один раз. */
const inkOf = new Map<string, [x: number, y: number, size: number]>();
function ink(tower: AtomTower, source: HTMLCanvasElement): [number, number, number] {
  let found = inkOf.get(tower);
  if (found) return found;
  const probe = document.createElement('canvas');
  probe.width = source.width;
  probe.height = source.height;
  const c = probe.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(source, 0, 0);
  const { data } = c.getImageData(0, 0, probe.width, probe.height);
  let [x0, y0, x1, y1] = [probe.width, probe.height, 0, 0];
  for (let y = 0; y < probe.height; y += 2)
    for (let x = 0; x < probe.width; x += 2) {
      if (data[(y * probe.width + x) * 4 + 3] < 24) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  found = [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0)];
  inkOf.set(tower, found);
  return found;
}

/** Подписи: светлый текст с тёмным ободком, от стоящих поодаль — тонкая выноска к узлу. */
function paintLabels(c: C2, p: AtomPicture): void {
  c.lineJoin = 'round';
  for (const l of p.labels) {
    if (!l.lead) continue;
    c.beginPath();
    c.moveTo(l.lead[0], l.lead[1]);
    c.lineTo(l.lead[2], l.lead[3]);
    c.lineWidth = 1.3;
    c.strokeStyle = 'rgba(232,214,170,0.7)';
    c.stroke();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${LABEL.px}px ${p.font}`;
  c.lineWidth = 5;
  c.strokeStyle = COLOR.night;
  for (const l of p.labels)
    l.lines.forEach((line, i) => {
      const y = l.y + (i - (l.lines.length - 1) / 2) * LABEL.line;
      c.strokeText(line, l.x, y);
      c.fillStyle = l.accent ? COLOR.gold : '#f4efe2';
      c.fillText(line, l.x, y);
    });
}

/** Круг эмблемы: обод радиуса `r` и вторая линия с делениями за ним. */
export function paintDial(c: C2, r: number): void {
  c.strokeStyle = COLOR.bronze;
  for (const [at, alpha] of [[r, 0.75], [r + 13, 0.3]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = 1.2;
    disc(c, 0, 0, at);
    c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60;
    c.moveTo(Math.cos(a) * (r + 13), Math.sin(a) * (r + 13));
    c.lineTo(Math.cos(a) * (r + (i % 5 ? 16 : 19)), Math.sin(a) * (r + (i % 5 ? 16 : 19)));
  }
  c.stroke();
  c.globalAlpha = 1;
}

/** Эмблема выбранного улучшения в карточке: крупный узел или башня, вокруг — уровни улучшения. Начало координат — центр. */
export function paintEmblem(c: C2, r: number, upgrade: string, levels: NodeState[], tower: { id: AtomTower; source: HTMLCanvasElement } | null, opens: boolean): void {
  const hue = tower ? FIGURES[tower.id].hue : CORE_HUE;
  paintHaze(c, r * 2.4, hue, 0.9, 1);
  paintDial(c, r);
  const at = (i: number): number => -Math.PI / 2 + (i * TAU) / levels.length;
  const link = (i: number): NodeState => both(levels[i], levels[i + 1]);
  c.lineCap = 'round';
  for (let i = 0; i + 1 < levels.length; i++) {
    if (link(i) === 'idle') continue;
    for (const [width, , color] of STROKES[link(i)]) {
      c.lineWidth = width * 0.75;
      c.strokeStyle = color;
      c.beginPath();
      c.arc(0, 0, r, at(i), at(i + 1));
      c.stroke();
    }
  }
  if (levels.length > 1) {
    const size = Math.min(8.5, 36 / levels.length + 3);
    levels.forEach((state, i) => {
      const [x, y] = [Math.cos(at(i)) * r, Math.sin(at(i)) * r];
      if (state !== 'idle') putGlow(c, x, y, size, 1, state === 'ready' ? COLOR.ready : hue[1], 2.4, 0.6);
      putNode(c, x, y, Math.min(size, 6), 1, state, 'node', hue, 'power');
    });
  }
  const state = levels.includes('bought') ? 'bought' : levels.includes('ready') ? 'ready' : 'idle';
  if (opens && tower) {
    putTower(c, 0, 0, r * 0.74, 1, state, tower.id, tower.source);
    return;
  }
  putGlow(c, 0, 0, r * 0.6, 1, state === 'ready' ? COLOR.ready : hue[1], 2, state === 'idle' ? 0.2 : 0.5);
  putNode(c, 0, 0, r * (kindOf(upgrade) === 'key' ? 0.56 : 0.6), 1, state, kindOf(upgrade), hue, glyphOf(upgrade));
}

