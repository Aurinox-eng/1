/**
 * Общие части рисунков в языке «Атома» (Canvas 2D): круг со шкалой, наклонные орбиты, ядро, узлы со свечением, звезда, электрон. Из них собраны древо, меню, выбор уровня и окна.
 * Начало координат у всех — центр; `px` — сколько единиц рисунка в одном пикселе экрана (1 / масштаб): линии не толстеют при приближении.
 */

export type NodeState = 'bought' | 'ready' | 'idle';

export type C2 = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
/** Наклон трёх больших орбит «Атома», градусы, и во сколько раз они у́же своей длины. */
export const TILTS = [0, 60, 120];
export const ELLIPSE = 0.27;

/** Радиус звезды «рекомендуем», пикселей экрана. */
export const STAR_R = 10;

export const COLOR = {
  gold: '#ffd54a',
  ready: '#52f08a',
  line: '#6f9de6',
  orbit: '#7fb0ff',
  rim: '#5b8fe8',
  dark: '#0b1638',
};

export const disc = (c: C2, x: number, y: number, r: number): void => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
};

export function radial(c: C2, x: number, y: number, r: number, stops: [number, string][], fx = x, fy = y): CanvasGradient {
  const g = c.createRadialGradient(fx, fy, 0, x, y, r);
  for (const [k, color] of stops) g.addColorStop(k, color);
  return g;
}

/** Готовые кружки узлов и свечения: один рисунок на вид и размер, дальше он только копируется. */
const stamps = new Map<string, HTMLCanvasElement>();
export function stamp(key: string, half: number, draw: (c: C2) => void): HTMLCanvasElement {
  let art = stamps.get(key);
  if (!art) {
    art = document.createElement('canvas');
    art.width = art.height = Math.ceil(half * 2);
    const c = art.getContext('2d')!;
    c.translate(half, half);
    draw(c);
    // масштаб меняется плавно (щипок): прежние размеры не копятся
    if (stamps.size > 160) stamps.clear();
    stamps.set(key, art);
  }
  return art;
}

/** Круг поля: темнее в середине, светлее к ободу. */
export function paintDisc(c: C2, r: number, px: number, mid: string, edge: string): void {
  c.fillStyle = radial(c, 0, 0, r, [[0, mid], [0.72, mid], [1, edge]]);
  disc(c, 0, 0, r);
  c.fill();
  c.lineWidth = 2 * px;
  c.strokeStyle = COLOR.rim;
  disc(c, 0, 0, r);
  c.stroke();
}

/** Шкала по краю круга радиуса `rim`. */
export function paintScale(c: C2, rim: number, px: number): void {
  c.strokeStyle = COLOR.rim;
  for (const [long, alpha] of [[false, 0.4], [true, 0.8]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = (long ? 2 : 1.2) * px;
    c.beginPath();
    for (let i = 0; i < 180; i++) {
      if ((i % 5 === 0) !== long) continue;
      const a = (i * TAU) / 180;
      const from = rim - (long ? 12 : 7) * px;
      c.moveTo(Math.cos(a) * from, Math.sin(a) * from);
      c.lineTo(Math.cos(a) * rim, Math.sin(a) * rim);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** Три наклонные орбиты с длинной полуосью `reach`, по которым бегут электроны. */
export function paintTilts(c: C2, reach: number, px: number): void {
  for (const tilt of TILTS) {
    c.beginPath();
    c.ellipse(0, 0, reach, reach * ELLIPSE, (tilt * Math.PI) / 180, 0, TAU);
    c.lineWidth = 6 * px;
    c.strokeStyle = 'rgba(159,208,255,0.09)';
    c.stroke();
    c.lineWidth = 1.7 * px;
    c.strokeStyle = 'rgba(170,212,255,0.42)';
    c.stroke();
  }
}

/** Ядро радиуса `r`: золотой шар в тёмном воротнике с насечками; `spread` — докуда доходит его свет. */
export function paintNucleus(c: C2, r: number, px: number, spread = r * 3): void {
  c.fillStyle = radial(c, 0, 0, spread, [[0, 'rgba(255,214,96,0.55)'], [0.35, 'rgba(255,205,80,0.34)'], [1, 'rgba(255,205,80,0)']]);
  disc(c, 0, 0, spread);
  c.fill();
  c.fillStyle = '#0d1a40';
  disc(c, 0, 0, r + 15);
  c.fill();
  c.strokeStyle = '#ffd97a';
  c.lineWidth = Math.max(1.5, 0.8 * px);
  for (const long of [false, true]) {
    c.globalAlpha = long ? 0.95 : 0.45;
    c.beginPath();
    for (let i = 0; i < 72; i++) {
      if ((i % 6 === 0) !== long) continue;
      const a = (i * TAU) / 72;
      const to = r + (long ? 13 : 11);
      c.moveTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6));
      c.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  c.fillStyle = radial(c, 0, 0, r, [[0, '#fff3b8'], [0.45, '#ffd84f'], [0.85, '#f2b01e'], [1, '#c98408']], -r * 0.28, -r * 0.36);
  disc(c, 0, 0, r);
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#8f5f06';
  disc(c, 0, 0, r - 1.5);
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(255,246,207,0.6)';
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, r - 6, 3.5, 5.3);
  c.stroke();
}

export const GLOW: Record<NodeState, string> = { bought: 'rgba(255,205,80,', ready: 'rgba(82,240,138,', idle: 'rgba(110,160,240,' };
const BALL: Record<NodeState, [string, string, string, string]> = {
  bought: ['#fff4bd', '#ffd650', '#e6a516', '#a06c06'],
  ready: ['#a6dcff', '#3f92f0', '#1f5fc0', COLOR.ready],
  idle: ['#5a83c8', '#335a9f', '#21407c', '#7ba6ea'],
};

/** Свет вокруг узла радиуса `r` пикселей картинки. Светится то, что можно купить; купленное — слабее, чтобы сотни узлов не сливались в пятно. */
export function glowStamp(state: NodeState, r: number): HTMLCanvasElement {
  const [reach, power] = state === 'ready' ? [2.7, 0.85] : state === 'bought' ? [1.9, 0.4] : [1.6, 0.2];
  const half = r * reach + 3;
  return stamp(`glow|${state}|${r}`, half, (c) => {
    c.fillStyle = radial(c, 0, 0, half, [[0, `${GLOW[state]}${power})`], [0.45, `${GLOW[state]}${power * 0.55})`], [1, `${GLOW[state]}0)`]]);
    disc(c, 0, 0, half);
    c.fill();
  });
}

/** Кружок узла радиуса `r` пикселей картинки. */
export function nodeStamp(state: NodeState, key: boolean, r: number): HTMLCanvasElement {
  return stamp(`${state}|${key ? 1 : 0}|${r}`, r * 1.24 + 2, (c) => {
    c.fillStyle = COLOR.dark;
    disc(c, 0, 0, r * 1.24);
    c.fill();
    const [light, body, deep, edge] = BALL[state];
    if (key) {
      // ключевой узел: второй обод
      c.lineWidth = Math.max(1.3, r * 0.15);
      c.strokeStyle = state === 'bought' ? COLOR.gold : edge;
      disc(c, 0, 0, r * 1.02);
      c.stroke();
      r *= 0.76;
    }
    c.fillStyle = radial(c, 0, 0, r, [[0, light], [0.5, body], [1, deep]], -r * 0.34, -r * 0.4);
    disc(c, 0, 0, r);
    c.fill();
    c.lineWidth = Math.max(1.1, r * (state === 'ready' ? 0.24 : 0.18));
    c.strokeStyle = edge;
    disc(c, 0, 0, r - c.lineWidth / 2 + 0.4);
    c.stroke();
  });
}

/** Ромб со скруглёнными углами: `r` — половина диагонали. */
export function rhombPath(c: C2, r: number, corner: number): void {
  const side = r * Math.SQRT2;
  c.save();
  c.rotate(Math.PI / 4);
  c.beginPath();
  c.roundRect(-side / 2, -side / 2, side, side, corner);
  c.restore();
}

/** Ромб башни или раздела меню со светом вокруг: золотой обод — своё, зелёный — можно взять, голубой — остальное. `half` — половина диагонали, `u` — толщина линий. */
export function paintRhomb(c: C2, half: number, u: number, state: NodeState, selected = false): void {
  const glow = GLOW[state];
  c.fillStyle = radial(c, 0, 0, half * 1.5, [[0, `${glow}0.6)`], [0.55, `${glow}0.34)`], [1, `${glow}0)`]]);
  disc(c, 0, 0, half * 1.5);
  c.fill();
  rhombPath(c, half + 5 * u, 11 * u);
  c.fillStyle = COLOR.dark;
  c.fill();
  rhombPath(c, half, 8 * u);
  const g = c.createLinearGradient(0, -half, 0, half);
  g.addColorStop(0, state === 'bought' ? '#4a7fe6' : '#2b4c9a');
  g.addColorStop(1, state === 'bought' ? '#1a357c' : '#132659');
  c.fillStyle = g;
  c.fill();
  c.lineWidth = Math.max(1.8, 4 * u);
  c.strokeStyle = state === 'bought' ? COLOR.gold : state === 'ready' ? COLOR.ready : COLOR.line;
  c.stroke();
  if (!selected) return;
  rhombPath(c, half + Math.max(3.5, 8 * u), 13 * u);
  c.lineWidth = Math.max(2, 3.2 * u);
  c.strokeStyle = '#ffffff';
  c.stroke();
}

/** Контур пятиконечной звезды радиуса `r`. */
export function starPath(c: C2, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
}

/** Небо за атомом: тёмно-синее, светлее к середине; по всем краям — один цвет, тот же, что у страницы вокруг игры (`index.html`). */
export function paintSpace(c: C2, w: number, h: number): void {
  c.save();
  c.fillStyle = '#091129';
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  c.scale(w / 2, h / 2);
  c.fillStyle = radial(c, 0, 0, 1, [[0, '#13275e'], [0.5, '#0f1f4c'], [1, '#091129']]);
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

/** Электрон, бегущий по наклонной орбите: светлая точка со свечением, `r` — радиус свечения. */
export function paintSpark(c: C2, r: number): void {
  c.fillStyle = radial(c, 0, 0, r, [[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(190,226,255,0.95)'], [0.4, 'rgba(120,180,255,0.4)'], [1, 'rgba(90,150,255,0)']]);
  disc(c, 0, 0, r);
  c.fill();
}
