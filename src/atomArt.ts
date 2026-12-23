import { ATOM, atomRim, towerNodeKey, type AtomLayout, type AtomNode, type AtomTower, type TowerAtom } from './atomLayout';
import { COLOR, disc, ELLIPSE, GLOW, glowStamp, nodeStamp, paintDisc, paintNucleus, paintScale, paintTilts, radial, stamp, STAR_R, starPath, TAU, TILTS, type C2, type NodeState } from './atomParts';
import { CORE, isKeyNode, NET } from './treeNet';

/**
 * Рисунок древа «Атом» (экран «Улучшения») на Canvas 2D: поле, оболочки и орбиты, связи, ядро, узлы, башни и подписи. Рисуется в одну картинку чуть больше окна древа и только тогда,
 * когда что-то изменилось (покупка, выбор узла, масштаб); между изменениями на экране готовая картинка. Бегущие по орбитам электроны — отдельные картинки сцены поверх неё.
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

/** Лекарство в ромбе: поворот, градусы, и размер относительно обычного. Длинные стоят по диагонали, флаконы — прямо. */
const MEDICINE: Record<AtomTower, [turn: number, size: number]> = {
  pill: [-38, 1], syrup: [-90, 0.95], fizz: [-45, 0.88], syringe: [-45, 1.15], ampule: [-45, 1.12], lamp: [-35, 1], antibiotic: [-38, 0.98], vitamin: [0, 0.86],
  frost: [0, 0.96], patch: [-35, 1.05], serum: [-45, 1.05], spray: [-40, 1.12], probiotic: [-90, 0.88], drip: [-35, 1.02], vaccine: [-90, 0.92], sorbent: [0, 0.88],
};

/** Поле: круги с оболочками, шкала по краю и три наклонные орбиты. */
function paintField(c: C2, p: AtomPicture): void {
  const { layout: l, zoom } = p;
  const px = 1 / zoom;
  if (l.rims[1]) paintDisc(c, l.rims[1], px, '#10255a', '#17357c');
  paintDisc(c, l.rims[0], px, l.rims[1] ? '#15306f' : '#142d6a', l.rims[1] ? '#1e4392' : '#1d418f');
  paintScale(c, atomRim(l), px);
  // оболочки, на которых стоят башни
  c.lineWidth = 1.6 * px;
  c.strokeStyle = 'rgba(127,176,255,0.5)';
  for (const r of l.shells) {
    if (!r) continue;
    disc(c, 0, 0, r);
    c.stroke();
  }
  paintTilts(c, ellipseReach(l, zoom), px);
}

/** Длинная полуось наклонных орбит: чуть за краем поля. */
export const ellipseReach = (l: AtomLayout, zoom: number): number => atomRim(l) + 24 / Math.max(zoom, 0.5);

/** Атомы: мягкий свет под каждым, орбиты с видимыми узлами. */
function paintOrbits(c: C2, p: AtomPicture): void {
  const px = 1 / p.zoom;
  const { layout: l } = p;
  c.lineWidth = Math.max(1.5, 1.2 * px);
  c.strokeStyle = COLOR.orbit;
  c.fillStyle = radial(c, 0, 0, l.coreRadius, [[0, 'rgba(255,205,90,0.26)'], [0.6, 'rgba(70,120,230,0.26)'], [1, 'rgba(58,112,226,0.20)']]);
  disc(c, 0, 0, l.coreRadius);
  c.fill();
  c.globalAlpha = 0.5;
  for (const i of l.coreOrbits) {
    disc(c, 0, 0, ATOM.coreOrbits[i]);
    c.stroke();
  }
  // край атома ядра: к нему подходят связи башен
  c.globalAlpha = 0.9;
  c.lineWidth = Math.max(2, 1.6 * px);
  c.strokeStyle = '#e8c569';
  disc(c, 0, 0, l.coreRadius + 2);
  c.stroke();
  c.lineWidth = Math.max(1.5, 1.2 * px);
  c.strokeStyle = COLOR.orbit;
  c.globalAlpha = 1;
  for (const t of l.towers) {
    const x = Math.cos(t.angle) * t.dist;
    const y = Math.sin(t.angle) * t.dist;
    const r = t.radius * t.grow;
    c.fillStyle = radial(c, x, y, r, [[0, 'rgba(84,146,255,0.44)'], [0.8, 'rgba(58,112,226,0.24)'], [1, 'rgba(50,100,210,0)']]);
    disc(c, x, y, r);
    c.fill();
    c.globalAlpha = 0.55;
    for (const i of t.orbits) {
      disc(c, x, y, ATOM.orbits[i] * t.grow);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}

interface Link {
  path: (c: C2) => void;
  state: NodeState;
  /** Толщина: связь между атомами толще связи внутри атома. */
  bond: boolean;
  alpha: number;
}

/** Дуга вокруг (x, y) от угла `a` к углу `b` коротким путём. */
function arc(c: C2, x: number, y: number, r: number, a: number, b: number): void {
  const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  c.beginPath();
  c.arc(x, y, r, a, a + turn, turn < 0);
}

/** Связь внутри атома: по орбите, если узлы на ней соседи; через узел — мостиком над ним; между орбитами — прямой. */
function innerPath(a: AtomNode, b: AtomNode): (c: C2) => void {
  if (a.orbit !== b.orbit) return (c) => {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
  };
  const turn = Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a));
  const pitch = Math.abs(turn) * a.orbit;
  // «Связка» стоит через треть орбиты: по ней других узлов нет
  const jumps = a.orbit < ATOM.orbits[2] * 0.98 || a.cx !== 0 || a.cy !== 0 ? pitch > 62 && Math.abs(turn) < 1.6 && a.orbit !== ATOM.orbits[2] : pitch > 62;
  if (!jumps) return (c) => arc(c, a.cx, a.cy, a.orbit, a.a, b.a);
  const mid = a.a + turn / 2;
  const top = a.orbit + 34;
  return (c) => {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(a.cx + Math.cos(mid) * top, a.cy + Math.sin(mid) * top, b.x, b.y);
  };
}

function collectLinks(p: AtomPicture): Link[] {
  const { layout: l, nodes } = p;
  const links: Link[] = [];
  const towers = new Map<string, TowerAtom>(l.towers.map((t) => [t.id, t]));
  const center = (t: TowerAtom): [number, number] => [Math.cos(t.angle) * t.dist, Math.sin(t.angle) * t.dist];
  const both = (a: NodeState | null, b: NodeState | null): NodeState => (a === 'bought' && b === 'bought' ? 'bought' : (a === 'bought' && b === 'ready') || (a === 'ready' && b === 'bought') ? 'ready' : 'idle');
  // между атомами: ядро — Таблетка и Сироп, дальше башня — башня, от которой она открывается
  const spoke = (t: TowerAtom, state: NodeState): void => {
    const [x, y] = center(t);
    links.push({ bond: true, state, alpha: t.grow, path: (c) => { c.beginPath(); c.moveTo(Math.cos(t.angle) * (l.coreRadius + 3), Math.sin(t.angle) * (l.coreRadius + 3)); c.lineTo(x, y); } });
  };
  for (const t of l.towers) {
    const node = NET.nodes.get(towerNodeKey(t.id));
    const parents = node ? [...(NET.adj.get(node.key) ?? [])].filter((key) => key === CORE || (NET.nodes.get(key)?.ring === 0 && l.towers.findIndex((q) => towerNodeKey(q.id) === key) < l.towers.indexOf(t) && l.towers.some((q) => towerNodeKey(q.id) === key))) : [CORE];
    for (const key of parents) {
      if (key === CORE) {
        spoke(t, p.towerState(t.id) === 'idle' ? 'idle' : p.towerState(t.id));
        continue;
      }
      const from = l.towers.find((q) => towerNodeKey(q.id) === key)!;
      const state = both(p.towerState(from.id), p.towerState(t.id));
      const [x0, y0] = center(from);
      const [x1, y1] = center(t);
      links.push({ bond: true, state, alpha: t.grow, path: from.shell === t.shell ? (c) => arc(c, 0, 0, t.dist, from.angle, t.angle) : (c) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); } });
    }
  }
  // внутри атомов
  const seen = new Set<string>();
  for (const [key, set] of NET.adj) {
    const a = nodes.get(key);
    const sa = p.state(key);
    if (!a || !sa || NET.nodes.get(key)?.ring === 0) continue;
    for (const other of set) {
      const b = nodes.get(other);
      const sb = other === CORE ? 'bought' : p.state(other);
      const alpha = Math.min(p.shown(key), other === CORE ? 1 : p.shown(other));
      if (other === CORE) {
        links.push({ bond: false, state: both(sa, 'bought'), alpha, path: (c) => { c.beginPath(); c.moveTo(0, 0); c.lineTo(a.x, a.y); } });
        continue;
      }
      if (!b || !sb || seen.has(`${other}|${key}`)) continue;
      seen.add(`${key}|${other}`);
      if (NET.nodes.get(other)?.ring === 0) {
        if (towers.has(NET.nodes.get(key)!.sector)) links.push({ bond: false, state: both(sa, sb), alpha, path: (c) => { c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(a.x, a.y); } });
        continue;
      }
      // связи по кольцу между соседними башнями не рисуются: узел, который ими открыт, и так выделен зелёным
      if (a.cx !== b.cx || a.cy !== b.cy) continue;
      links.push({ bond: false, state: both(sa, sb), alpha, path: innerPath(a, b) });
    }
  }
  // первый узел «Силы» Таблетки открывается от ядра, на рисунке — от самой Таблетки
  const first = nodes.get('pillPower#1');
  const state = p.state('pillPower#1');
  if (first && state) links.push({ bond: false, state, alpha: p.shown('pillPower#1'), path: (c) => { c.beginPath(); c.moveTo(first.cx, first.cy); c.lineTo(first.x, first.y); } });
  const order: Record<NodeState, number> = { idle: 0, ready: 1, bought: 2 };
  return links.sort((a, b) => order[a.state] - order[b.state]);
}

function paintLinks(c: C2, p: AtomPicture): void {
  const px = 1 / p.zoom;
  const color: Record<NodeState, string> = { bought: COLOR.gold, ready: COLOR.ready, idle: COLOR.line };
  c.lineCap = 'round';
  const links = collectLinks(p);
  for (const l of links) {
    if (l.state === 'idle') continue;
    l.path(c);
    c.globalAlpha = (l.state === 'ready' ? 0.26 : 0.14) * l.alpha;
    c.lineWidth = (l.bond ? 11 : 8.5) * Math.max(1, 0.55 * px);
    c.strokeStyle = color[l.state];
    c.stroke();
  }
  for (const l of links) {
    l.path(c);
    c.globalAlpha = (l.state === 'idle' ? 0.6 : 1) * l.alpha;
    c.lineWidth = Math.max(l.bond ? 4.5 : 3.4, (l.bond ? 2 : 1.4) * px);
    c.strokeStyle = color[l.state];
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** Ядро с надписью. */
function paintCore(c: C2, p: AtomPicture): void {
  paintNucleus(c, ATOM.core, 1 / p.zoom);
  if (p.coreLabel.length) {
    const size = 21 / p.zoom;
    c.font = `800 ${size}px ${p.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#3a2700';
    p.coreLabel.forEach((word, i) => c.fillText(word, 0, (i - (p.coreLabel.length - 1) / 2) * size * 1.12));
  }
}

/** Радиус узла на экране: при отдалении узлы уменьшаются медленнее атома, пока не касаются соседей. */
export function nodeRadius(r: number, zoom: number): number {
  return r * Math.max(zoom, Math.min(1, zoom * 1.32, 0.42));
}

/** Рисует атом. Начало координат — центр ядра, масштаб уже задан; `k` — плотность картинки. */
export function paintAtom(c: C2, p: AtomPicture): void {
  paintField(c, p);
  paintOrbits(c, p);
  paintLinks(c, p);
  paintCore(c, p);
  const chosen = p.nodes.get(p.selected);
  const chosenUpgrade = NET.nodes.get(p.selected)?.upgrade;
  const dots: { n: AtomNode; state: NodeState; up: string; shown: number; r: number }[] = [];
  for (const [key, n] of p.nodes) {
    const state = p.state(key);
    if (!state || NET.nodes.get(key)?.ring === 0) continue;
    const shown = p.shown(key);
    dots.push({ n, state, up: NET.nodes.get(key)!.upgrade, shown, r: Math.max(1.5, Math.round(nodeRadius(n.r, p.zoom) * shown * 2) / 2) });
  }
  const put = (art: HTMLCanvasElement, n: AtomNode, alpha: number): void => {
    const size = art.width / p.zoom;
    c.globalAlpha = alpha;
    c.drawImage(art, n.x - size / 2, n.y - size / 2, size, size);
  };
  // сначала весь свет, потом кружки: зелёное свечение не красит золотого соседа
  for (const { n, state, shown, r } of dots) put(glowStamp(state, r), n, shown);
  for (const { n, state, up, shown, r } of dots) {
    put(nodeStamp(state, isKeyNode(up), r), n, shown);
    // остальные уровни выбранного улучшения обведены тонко: видно всю ветку
    if (up !== chosenUpgrade) continue;
    c.lineWidth = 1.5 / p.zoom;
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    disc(c, n.x, n.y, (r + 2) / p.zoom);
    c.stroke();
  }
  c.globalAlpha = 1;
  if (chosen && NET.nodes.get(p.selected)?.ring !== 0) {
    const r = (nodeRadius(chosen.r, p.zoom) + 6) / p.zoom;
    c.lineWidth = 3.2 / p.zoom;
    c.strokeStyle = '#ffffff';
    disc(c, chosen.x, chosen.y, r);
    c.stroke();
  }
  for (const t of p.layout.towers) {
    const half = Math.round(ATOM.tower * p.zoom * t.grow);
    if (half < 2) continue;
    const art = towerStamp(t.id, half, p.towerState(t.id), p.selected === towerNodeKey(t.id), p.medicine(t.id));
    const size = art.width / p.zoom;
    c.drawImage(art, Math.cos(t.angle) * t.dist - size / 2, Math.sin(t.angle) * t.dist - size / 2, size, size);
  }
  // звёзды и подписи — в пикселях экрана
  c.save();
  c.scale(1 / p.zoom, 1 / p.zoom);
  for (const key of p.stars) {
    const n = p.nodes.get(key);
    if (!n) continue;
    starPath(c, n.x * p.zoom, n.y * p.zoom - nodeRadius(n.r, p.zoom) - STAR_R - 5, STAR_R);
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#0a1536';
    c.stroke();
    c.fillStyle = COLOR.gold;
    c.fill();
  }
  paintLabels(c, p);
  c.restore();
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

/** Башня: ромб с рисунком лекарства; золотой обод — куплена, зелёный — можно купить. `half` — половина диагонали, пикселей картинки. */
function towerStamp(tower: AtomTower, half: number, state: NodeState, selected: boolean, source: HTMLCanvasElement): HTMLCanvasElement {
  const u = half / ATOM.tower;
  const reach = half * 1.5;
  return stamp(`${tower}|${half}|${state}|${selected ? 1 : 0}`, reach, (c) => {
    const glow = GLOW[state];
    c.fillStyle = radial(c, 0, 0, reach, [[0, `${glow}0.6)`], [0.55, `${glow}0.34)`], [1, `${glow}0)`]]);
    disc(c, 0, 0, reach);
    c.fill();
    const rhomb = (r: number, corner: number): void => {
      const side = r * Math.SQRT2;
      c.save();
      c.rotate(Math.PI / 4);
      c.beginPath();
      c.roundRect(-side / 2, -side / 2, side, side, corner);
      c.restore();
    };
    rhomb(half + 5 * u, 11 * u);
    c.fillStyle = COLOR.dark;
    c.fill();
    rhomb(half, 8 * u);
    const g = c.createLinearGradient(0, -half, 0, half);
    g.addColorStop(0, state === 'bought' ? '#4a7fe6' : '#2b4c9a');
    g.addColorStop(1, state === 'bought' ? '#1a357c' : '#132659');
    c.fillStyle = g;
    c.fill();
    c.lineWidth = Math.max(1.8, 4 * u);
    c.strokeStyle = state === 'bought' ? COLOR.gold : state === 'ready' ? COLOR.ready : COLOR.line;
    c.stroke();
    if (selected) {
      rhomb(half + Math.max(3.5, 8 * u), 13 * u);
      c.lineWidth = Math.max(2, 3.2 * u);
      c.strokeStyle = '#ffffff';
      c.stroke();
    }
    const [x, y, size] = ink(tower, source);
    const [turn, scale] = MEDICINE[tower];
    const k = (half * 1.42 * scale) / size;
    c.rotate((turn * Math.PI) / 180);
    c.scale(k, k);
    c.imageSmoothingQuality = 'high';
    c.drawImage(source, -x, -y);
  });
}

/** Подписи: белый текст с тёмным ободком, от стоящих поодаль — тонкая выноска к узлу. */
function paintLabels(c: C2, p: AtomPicture): void {
  c.lineJoin = 'round';
  for (const l of p.labels) {
    if (!l.lead) continue;
    c.beginPath();
    c.moveTo(l.lead[0], l.lead[1]);
    c.lineTo(l.lead[2], l.lead[3]);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(214,230,255,0.75)';
    c.stroke();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${LABEL.px}px ${p.font}`;
  c.lineWidth = 5;
  c.strokeStyle = '#0a1536';
  for (const l of p.labels)
    l.lines.forEach((line, i) => {
      const y = l.y + (i - (l.lines.length - 1) / 2) * LABEL.line;
      c.strokeText(line, l.x, y);
      c.fillStyle = l.accent ? COLOR.gold : '#ffffff';
      c.fillText(line, l.x, y);
    });
}

/** Эмблема выбранного улучшения в карточке: маленький атом, на его орбите — уровни. Начало координат — центр. */
export function paintEmblem(c: C2, r: number, levels: NodeState[], key: boolean, center: { tower: AtomTower; source: HTMLCanvasElement } | null): void {
  c.fillStyle = radial(c, 0, 0, r * 1.5, [[0, 'rgba(92,150,255,0.42)'], [0.6, 'rgba(58,112,226,0.18)'], [1, 'rgba(50,100,210,0)']]);
  disc(c, 0, 0, r * 1.5);
  c.fill();
  for (const tilt of TILTS) {
    c.beginPath();
    c.ellipse(0, 0, r * 1.5, r * 1.5 * ELLIPSE, (tilt * Math.PI) / 180, 0, TAU);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(170,212,255,0.28)';
    c.stroke();
  }
  c.lineWidth = 1.5;
  c.strokeStyle = 'rgba(127,176,255,0.7)';
  disc(c, 0, 0, r);
  c.stroke();
  const at = (i: number): number => -Math.PI / 2 + (i * TAU) / levels.length;
  const link = (i: number): NodeState => (levels[i] === 'bought' && levels[i + 1] === 'bought' ? 'bought' : levels[i] === 'bought' && levels[i + 1] === 'ready' ? 'ready' : 'idle');
  for (let i = 0; i + 1 < levels.length; i++) {
    if (link(i) === 'idle') continue;
    c.lineWidth = 4;
    c.strokeStyle = link(i) === 'bought' ? COLOR.gold : COLOR.ready;
    c.beginPath();
    c.arc(0, 0, r, at(i), at(i + 1));
    c.stroke();
  }
  const size = key ? 12 : Math.min(9, 40 / levels.length + 3);
  for (const art of [(state: NodeState) => glowStamp(state, size), (state: NodeState) => nodeStamp(state, key, size)])
    levels.forEach((state, i) => {
      const picture = art(state);
      c.drawImage(picture, Math.cos(at(i)) * r - picture.width / 2, Math.sin(at(i)) * r - picture.height / 2);
    });
  if (center) {
    const half = Math.round(r * 0.66);
    const art = towerStamp(center.tower, half, 'bought', false, center.source);
    c.drawImage(art, -art.width / 2, -art.height / 2);
    return;
  }
  const ball = r * 0.46;
  c.fillStyle = radial(c, 0, 0, ball * 2, [[0, 'rgba(255,214,96,0.6)'], [1, 'rgba(255,205,80,0)']]);
  disc(c, 0, 0, ball * 2);
  c.fill();
  c.fillStyle = radial(c, 0, 0, ball, [[0, '#fff3b8'], [0.45, '#ffd84f'], [0.85, '#f2b01e'], [1, '#c98408']], -ball * 0.28, -ball * 0.36);
  disc(c, 0, 0, ball);
  c.fill();
}
