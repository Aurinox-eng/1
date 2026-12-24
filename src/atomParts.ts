import { paintGlyph, type Glyph } from './atomIcons';

/**
 * Части рисунка древа «Атом» (Canvas 2D): небо, узлы, рисунок башни, ядро, электрон. Начало координат у всех — центр. Узлы и башни рисуются один раз на вид и размер, дальше картинка только копируется.
 */

export type NodeState = 'bought' | 'ready' | 'idle';
/** Обычный узел — круг, «Связка» — шестигранник, ключевой — большой, с резным ободом. */
export type NodeKind = 'node' | 'link' | 'key';
/** Цвет башни: светлый, основной, глубокий. */
export type Hue = readonly [light: string, main: string, deep: string];

export type C2 = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
/** Наклон трёх больших орбит «Атома», градусы, и во сколько раз они у́же своей длины. */
export const TILTS = [0, 60, 120];
export const ELLIPSE = 0.27;

/** Радиус звезды «рекомендуем», пикселей экрана. */
export const STAR_R = 10;

export const COLOR = {
  /** Край неба — тот же цвет у страницы по сторонам игры (index.html). */
  night: '#04060c',
  cream: '#fff6dc',
  gold: '#ffd27a',
  ready: '#56efa0',
  copper: '#c4813f',
  bronze: '#9a8759',
  dust: '#6f7da3',
};

/** Металл обода по состоянию узла: блик, свет, середина, тень. */
const METAL: Record<NodeState, readonly [string, string, string, string]> = {
  bought: ['#fffdf0', '#ffdc8c', '#b87b2c', '#4c2d0a'],
  ready: ['#e2fff1', '#55e6a0', '#1d8054', '#08301f'],
  idle: ['#b9b09a', '#7a7260', '#3f3a2f', '#16140f'],
};

/** Цвет узлов ядра. */
export const CORE_HUE: Hue = ['#fff3c4', '#ffb938', '#a4560c'];

export const disc = (c: C2, x: number, y: number, r: number): void => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
};

export function radial(c: C2, x: number, y: number, r: number, stops: [number, string][], fx = x, fy = y): CanvasGradient {
  const g = c.createRadialGradient(fx, fy, 0, x, y, r);
  for (const [k, color] of stops) g.addColorStop(k, color);
  return g;
}

/** Цвет `#rrggbb` с прозрачностью. */
export const tint = (hex: string, alpha: number): string => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${alpha})`;

/** Свет сверху слева, тень снизу справа. */
function bevel(c: C2, r: number, colors: readonly string[]): CanvasGradient {
  const g = c.createLinearGradient(-r * 0.6, -r * 0.8, r * 0.6, r * 0.8);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, C2] {
  const art = document.createElement('canvas');
  art.width = Math.ceil(w);
  art.height = Math.ceil(h);
  return [art, art.getContext('2d')!];
}

const stamps = new Map<string, HTMLCanvasElement>();
function stamp(key: string, half: number, draw: (c: C2) => void): HTMLCanvasElement {
  let art = stamps.get(key);
  if (!art) {
    const [made, c] = canvasOf(half * 2, half * 2);
    c.translate(half, half);
    draw(c);
    if (stamps.size > 900) stamps.clear();
    stamps.set(key, made);
    art = made;
  }
  return art;
}
/** Размеры, в которых рисуются картинки: масштаб меняется плавно (щипок), картинка берётся ближайшая бо́льшая и чуть уменьшается. */
const SIZES = [4, 5.5, 7.5, 10, 14, 20, 28, 40, 56, 80, 112];
const sizeFor = (r: number): number => SIZES.find((s) => s >= r - 0.05) ?? SIZES[SIZES.length - 1];

/** Ставит картинку, нарисованную для радиуса `made`, так, чтобы на экране радиус был `r` пикселей; `px` — сколько единиц рисунка в пикселе экрана. */
function put(c: C2, art: HTMLCanvasElement, made: number, x: number, y: number, r: number, px: number): void {
  const size = (art.width * r * px) / made;
  c.drawImage(art, x - size / 2, y - size / 2, size, size);
}

// ───────────── небо ─────────────

/** Случайные числа с зерном: небо одно и то же при каждом открытии. */
export function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Облачный шум `w`×`h`, 0–1: несколько слоёв сглаженных случайных решёток, самый крупный — с клеткой `cell`. */
export function clouds(w: number, h: number, cell: number, seed: number): Float32Array {
  const out = new Float32Array(w * h);
  const random = seeded(seed);
  // узел решётки слева и доля до следующего — одни на весь столбец
  const at = new Int32Array(w);
  const part = new Float64Array(w);
  let total = 0;
  for (let size = cell, amp = 1; size >= 2; size /= 2, amp *= 0.55) {
    const gw = Math.ceil(w / size) + 2;
    const grid = Float32Array.from({ length: gw * (Math.ceil(h / size) + 2) }, random);
    for (let x = 0; x < w; x++) {
      const fx = x / size;
      at[x] = Math.floor(fx);
      part[x] = (fx - at[x]) ** 2 * (3 - 2 * (fx - at[x]));
    }
    for (let y = 0; y < h; y++) {
      const fy = y / size;
      const iy = Math.floor(fy);
      const ty = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
      const row = iy * gw;
      const from = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + at[x];
        const tx = part[x];
        const top = grid[i] + (grid[i + 1] - grid[i]) * tx;
        const low = grid[i + gw] + (grid[i + gw + 1] - grid[i + gw]) * tx;
        out[from + x] += amp * (top + (low - top) * ty);
      }
    }
    total += amp;
  }
  return out.map((v) => v / total);
}

/** Небо за древом: почти чёрное, с туманностями, светлее вокруг (cx, cy); к краям — один цвет, тот же, что у страницы. */
export function paintNight(c: C2, w: number, h: number, cx: number, cy: number): void {
  const step = 6;
  const [nw, nh] = [Math.ceil(w / step), Math.ceil(h / step)];
  const [art, a] = canvasOf(nw, nh);
  const image = a.createImageData(nw, nh);
  const [blue, violet, dust] = [clouds(nw, nh, 60, 11), clouds(nw, nh, 46, 29), clouds(nw, nh, 18, 47)];
  const random = seeded(5);
  for (let y = 0; y < nh; y++)
    for (let x = 0; x < nw; x++) {
      const i = y * nw + x;
      const [dx, dy] = [(x * step - cx) / w, (y * step - cy) / h];
      const r2 = dx * dx * 2.2 + dy * dy * 2.6;
      // к краю экрана всё гаснет до цвета страницы
      const edge = Math.min(1, Math.min(x, nw - 1 - x) / 23) * Math.min(1, Math.min(y, nh - 1 - y) / 15);
      const veil = 0.35 + 0.95 * dust[i];
      const b = Math.max(0, blue[i] - 0.4) * 2.6 * veil * Math.exp(-r2 * 1.5);
      const v = Math.max(0, violet[i] - 0.47) * 2.9 * veil * Math.exp(-r2 * 1.1);
      const warm = Math.exp(-r2 * 13) * (0.5 + 0.8 * dust[i]);
      const grain = random() * 1.6 - 0.8;
      const k = edge;
      image.data[i * 4] = 4 + k * (3 + 14 * b + 40 * v + 34 * warm) + grain;
      image.data[i * 4 + 1] = 6 + k * (5 + 34 * b + 14 * v + 19 * warm) + grain;
      image.data[i * 4 + 2] = 12 + k * (12 + 62 * b + 52 * v + 10 * warm) + grain;
      image.data[i * 4 + 3] = 255;
    }
  a.putImageData(image, 0, 0);
  c.save();
  c.imageSmoothingQuality = 'high';
  c.drawImage(art, 0, 0, w, h);
  c.restore();
}

/** `n` звёзд радиусом от `least` до `most` пикселей; крупных меньше, и они ярче. */
export function paintStars(c: C2, w: number, h: number, n: number, least: number, most: number, seed: number): void {
  const random = seeded(seed);
  const colors = ['#ffffff', '#cfe0ff', '#a9c6ff', '#ffe9c9', '#e8dcff'];
  for (let i = 0; i < n; i++) {
    const [x, y, k] = [random() * w, random() * h, random() ** 3];
    const r = least + (most - least) * k;
    c.globalAlpha = 0.16 + 0.5 * random() * (0.4 + 0.6 * k);
    c.fillStyle = colors[Math.floor(random() * colors.length)];
    disc(c, x, y, r);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** Яркая звезда с тонким крестом лучей длиной `r`. */
export function paintTwinkle(c: C2, r: number, color: string): void {
  c.fillStyle = radial(c, 0, 0, r * 0.6, [[0, tint(color, 0.9)], [0.25, tint(color, 0.35)], [1, tint(color, 0)]]);
  disc(c, 0, 0, r * 0.6);
  c.fill();
  c.fillStyle = color;
  for (const turn of [0, Math.PI / 2]) {
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * Math.PI) / 2;
      const q = i % 2 ? r * 0.045 : r;
      c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    c.fill();
  }
  disc(c, 0, 0, Math.max(0.8, r * 0.11));
  c.fill();
}

/** Туманность за созвездием: клочья цвета башни в круге радиуса `r`. */
let haze: HTMLCanvasElement | null = null;
export function paintHaze(c: C2, r: number, hue: Hue, alpha: number, turn: number): void {
  if (!haze) {
    const n = 128;
    const [art, a] = canvasOf(n, n);
    const image = a.createImageData(n, n);
    const noise = clouds(n, n, 40, 71);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - n / 2, y - n / 2) / (n / 2);
        const i = y * n + x;
        image.data.fill(255, i * 4, i * 4 + 3);
        image.data[i * 4 + 3] = 255 * Math.max(0, 1 - d) ** 1.1 * Math.max(0, noise[i] - 0.26) * 1.7;
      }
    a.putImageData(image, 0, 0);
    haze = art;
  }
  const cloud = haze;
  const art = stamp(`haze|${hue[1]}`, 64, (s) => {
    s.drawImage(cloud, -64, -64);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = radial(s, 0, 0, 64, [[0, hue[0]], [0.35, hue[1]], [1, hue[2]]]);
    s.fillRect(-64, -64, 128, 128);
  });
  c.save();
  c.rotate(turn);
  c.globalAlpha *= alpha;
  c.drawImage(art, -r, -r, r * 2, r * 2);
  c.restore();
}

// ───────────── узлы ─────────────

function outline(c: C2, kind: NodeKind, r: number): void {
  c.beginPath();
  if (kind === 'node') c.arc(0, 0, r, 0, TAU);
  else if (kind === 'link') {
    // шестигранник со скруглёнными углами
    const p = Array.from({ length: 6 }, (_, i) => [Math.sin((i * TAU) / 6) * r * 1.1, -Math.cos((i * TAU) / 6) * r * 1.1] as const);
    p.forEach(([x, y], i) => {
      const [nx, ny] = p[(i + 1) % 6];
      const [mx, my] = [(x + nx) / 2, (y + ny) / 2];
      if (i === 0) c.moveTo((p[5][0] + x) / 2, (p[5][1] + y) / 2);
      c.arcTo(x, y, mx, my, r * 0.28);
      c.lineTo(mx, my);
    });
    c.closePath();
  } else
    for (let i = 0; i < 96; i++) {
      const a = (i * TAU) / 96;
      const q = r * (1 + 0.05 * Math.cos(8 * a));
      c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
  c.closePath();
}

/** Лучи ключевого узла: четыре длинных и четыре коротких, с вогнутыми сторонами. */
function spikes(c: C2, r: number, long: number, short: number, waist: number): void {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    const q = i % 4 === 0 ? long : i % 2 === 0 ? short : waist;
    c.lineTo(Math.cos(a) * r * q, Math.sin(a) * r * q);
  }
  c.closePath();
}

/** Знак на камне узла: рисуется вокруг начала координат, размер и цвет задаёт узел. */
type Sign = (c: C2, size: number, color: string) => void;

/** Узел радиуса `r` пикселей картинки. Мелкий — без знака: только обод и камень. */
function drawNode(c: C2, r: number, state: NodeState, kind: NodeKind, hue: Hue, sign: Sign): void {
  const metal = METAL[state];
  if (kind === 'key') {
    spikes(c, r, 1.42, 1.16, 1.0);
    c.fillStyle = COLOR.night;
    c.fill();
    c.fillStyle = bevel(c, r * 1.2, [metal[1], metal[2], metal[3]]);
    spikes(c, r, 1.36, 1.12, 0.98);
    c.fill();
  }
  outline(c, kind, r * 1.1);
  c.fillStyle = 'rgba(3,4,9,0.94)';
  c.fill();
  const small = r < 6.5;
  outline(c, kind, r);
  c.fillStyle = bevel(c, r, metal);
  c.fill();
  // внутренняя фаска: свет с другой стороны
  outline(c, kind, r * (small ? 0.72 : 0.82));
  c.fillStyle = bevel(c, r, [metal[3], metal[3], metal[2]]);
  c.fill();
  const glass = r * (small ? 0.64 : 0.74);
  outline(c, kind, glass);
  if (state === 'bought') c.fillStyle = small ? radial(c, 0, 0, glass, [[0, '#ffffff'], [0.3, hue[0]], [1, hue[1]]]) : radial(c, 0, 0, glass * 1.05, kind === 'key' ? [[0, hue[0]], [0.3, hue[1]], [0.8, hue[2]], [1, '#100c12']] : [[0, hue[1]], [0.55, hue[2]], [1, '#0b0a12']], 0, glass * 0.5);
  else if (state === 'ready') c.fillStyle = radial(c, 0, 0, glass * 1.05, [[0, small ? '#2fae78' : '#1f5b45'], [0.7, '#0c2a22'], [1, '#06140f']], 0, glass * 0.5);
  else c.fillStyle = radial(c, 0, 0, glass * 1.05, [[0, '#2a2f3f'], [0.7, '#12151f'], [1, '#090b12']], 0, glass * 0.5);
  c.fill();
  if (small) return;
  const size = glass * (kind === 'key' ? 0.66 : kind === 'link' ? 0.74 : 0.7);
  if (state === 'bought') {
    c.save();
    c.globalAlpha = 0.5;
    c.translate(0, r * 0.07);
    sign(c, size, '#120a04');
    c.restore();
  }
  sign(c, size, state === 'bought' ? COLOR.cream : state === 'ready' ? '#c9ffe4' : '#8f8a7c');
  // блик стекла
  c.beginPath();
  c.arc(0, 0, glass * 0.88, Math.PI * 1.08, Math.PI * 1.62);
  c.lineWidth = Math.max(0.8, r * 0.07);
  c.lineCap = 'round';
  c.strokeStyle = `rgba(255,255,255,${state === 'idle' ? 0.2 : 0.55})`;
  c.stroke();
}

export function putNode(c: C2, x: number, y: number, r: number, px: number, state: NodeState, kind: NodeKind, hue: Hue, glyph: Glyph): void {
  const size = sizeFor(r);
  // мелкие узлы без значка одинаковы у всех улучшений
  const name = size < 6.5 ? '' : glyph;
  put(c, stamp(`n|${state}|${kind}|${state === 'bought' ? hue[1] : ''}|${name}|${size}`, size * (kind === 'key' ? 1.5 : 1.25) + 2, (s) => drawNode(s, size, state, kind, hue, (a, k, color) => paintGlyph(a, glyph, k, color))), size, x, y, r, px);
}

/** Узел с числом вместо значка (номер уровня). */
export function putNumber(c: C2, x: number, y: number, r: number, px: number, state: NodeState, hue: Hue, n: number, font: string): void {
  const size = sizeFor(r);
  const number: Sign = (s, k, color) => {
    s.font = `800 ${k * 1.9}px ${font}`;
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    s.fillStyle = color;
    s.fillText(String(n), 0, k * 0.1);
  };
  put(c, stamp(`l|${state}|${state === 'bought' ? hue[1] : ''}|${n}|${size}`, size * 1.25 + 2, (s) => drawNode(s, size, state, 'node', hue, number)), size, x, y, r, px);
}

/** Свет вокруг узла: можно взять — зелёный, куплен — цвета башни. */
export function putGlow(c: C2, x: number, y: number, r: number, px: number, color: string, reach: number, power: number): void {
  const art = stamp(`g|${color}|${power}`, 48, (s) => {
    s.fillStyle = radial(s, 0, 0, 48, [[0, tint(color, power)], [0.3, tint(color, power * 0.55)], [0.62, tint(color, power * 0.16)], [1, tint(color, 0)]]);
    s.fillRect(-48, -48, 96, 96);
  });
  put(c, art, 48, x, y, r * reach, px);
}

// ───────────── башня ─────────────

/** Рисунок башни: лекарство под стеклом в кованом ободе с лучами. `picture` рисует само лекарство для радиуса стекла. */
export function putMedallion(c: C2, x: number, y: number, r: number, px: number, state: NodeState, hue: Hue, id: string, picture: (s: C2, glass: number) => void): void {
  const size = sizeFor(r);
  const art = stamp(`t|${id}|${state}|${size}`, size * 1.5 + 2, (s) => {
    const metal = METAL[state];
    s.fillStyle = 'rgba(3,4,9,0.9)';
    spikes(s, size, 1.44, 1.2, 1.02);
    s.fill();
    s.fillStyle = bevel(s, size * 1.25, [metal[0], metal[1], metal[2], metal[3]]);
    spikes(s, size, 1.38, 1.15, 0.98);
    s.fill();
    // гранёные лучи: одна половина темнее
    s.save();
    spikes(s, size, 1.38, 1.15, 0.98);
    s.clip();
    s.fillStyle = 'rgba(20,10,2,0.38)';
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      s.beginPath();
      s.moveTo(0, 0);
      s.lineTo(Math.cos(a) * size * 1.5, Math.sin(a) * size * 1.5);
      s.lineTo(Math.cos(a + TAU / 16) * size * 1.2, Math.sin(a + TAU / 16) * size * 1.2);
      s.fill();
    }
    s.restore();
    disc(s, 0, 0, size * 1.04);
    s.fillStyle = 'rgba(3,4,9,0.95)';
    s.fill();
    disc(s, 0, 0, size);
    s.fillStyle = bevel(s, size, metal);
    s.fill();
    disc(s, 0, 0, size * 0.93);
    s.fillStyle = bevel(s, size, [metal[2], metal[3], metal[3]]);
    s.fill();
    disc(s, 0, 0, size * 0.9);
    s.fillStyle = bevel(s, size, [metal[3], metal[2], metal[1]]);
    s.fill();
    const glass = size * 0.83;
    disc(s, 0, 0, glass);
    s.fillStyle = state === 'idle' ? radial(s, 0, 0, glass, [[0, '#262c3d'], [0.7, '#121622'], [1, '#07090f']], 0, glass * 0.35) : radial(s, 0, 0, glass, [[0, state === 'bought' ? hue[1] : '#2c8a68'], [0.55, state === 'bought' ? hue[2] : '#134536'], [1, '#090a14']], 0, glass * 0.45);
    s.fill();
    s.save();
    disc(s, 0, 0, glass);
    s.clip();
    if (state === 'idle') s.globalAlpha = 0.5;
    picture(s, glass);
    s.globalAlpha = 1;
    // стекло: тень по краю и блик сверху
    s.fillStyle = radial(s, 0, 0, glass, [[0, 'rgba(0,0,0,0)'], [0.74, 'rgba(0,0,0,0)'], [1, 'rgba(2,3,8,0.7)']]);
    disc(s, 0, 0, glass);
    s.fill();
    const g = s.createLinearGradient(0, -glass, 0, -glass * 0.1);
    g.addColorStop(0, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0.02)');
    s.fillStyle = g;
    s.beginPath();
    s.ellipse(0, -glass * 0.5, glass * 0.72, glass * 0.42, 0, 0, TAU);
    s.fill();
    s.restore();
    // заклёпки между лучами
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8;
      disc(s, Math.cos(a) * size * 0.955, Math.sin(a) * size * 0.955, Math.max(0.8, size * 0.045));
      s.fillStyle = metal[0];
      s.fill();
    }
  });
  put(c, art, size, x, y, r, px);
}

// ───────────── ядро ─────────────

/** Поверхность звезды: раскалённые волокна, к краю темнее и краснее. Считается один раз. */
let star: HTMLCanvasElement | null = null;
function plasma(): HTMLCanvasElement {
  if (star) return star;
  const n = 192;
  const [art, c] = canvasOf(n, n);
  const image = c.createImageData(n, n);
  const [wave, fine] = [clouds(n, n, 48, 91), clouds(n, n, 17, 17)];
  const FIRE = [[120, 30, 4], [214, 84, 10], [255, 150, 30], [255, 206, 92], [255, 242, 188], [255, 255, 246]];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const [dx, dy] = [(x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1];
      const d = Math.hypot(dx, dy);
      // волокна: место берётся со сдвигом по крупному шуму
      const bent = Math.min(n - 1, Math.max(0, Math.round(y + (wave[i] - 0.5) * 68))) * n + Math.min(n - 1, Math.max(0, Math.round(x + (wave[n * n - 1 - i] - 0.5) * 68)));
      const thread = 1 - Math.abs(fine[bent] * 2 - 1);
      const light = Math.sqrt(Math.max(0, 1 - d * d));
      const v = Math.min(0.999, Math.max(0, 0.02 + 0.74 * light + 0.52 * (thread - 0.74) + 0.14 * wave[i] - 0.1 * (dx + dy) * light)) * (FIRE.length - 1);
      const [k, f] = [Math.floor(v), v % 1];
      for (let q = 0; q < 3; q++) image.data[i * 4 + q] = FIRE[k][q] + (FIRE[k + 1][q] - FIRE[k][q]) * f;
      image.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (1 - d) * n * 0.35));
    }
  c.putImageData(image, 0, 0);
  star = art;
  return art;
}

/** Ядро радиуса `r`: раскалённая звезда с короной в кованом кольце с делениями. */
export function paintNucleus(c: C2, r: number, px: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = radial(c, 0, 0, r * 4.2, [[0, 'rgba(255,190,90,0.62)'], [0.24, 'rgba(255,150,50,0.36)'], [0.5, 'rgba(210,90,30,0.13)'], [1, 'rgba(160,60,20,0)']]);
  disc(c, 0, 0, r * 4.2);
  c.fill();
  // корона: тонкие лучи разной длины
  const random = seeded(3);
  for (let i = 0; i < 72; i++) {
    const a = (i * TAU) / 72 + (random() - 0.5) * 0.05;
    const long = r * (1.75 + random() ** 2 * 1.5);
    const half = 0.012 + random() * 0.02;
    c.fillStyle = radial(c, 0, 0, long, [[0, 'rgba(255,214,140,0.5)'], [0.4, 'rgba(255,190,100,0.22)'], [1, 'rgba(255,140,60,0)']]);
    c.beginPath();
    c.moveTo(Math.cos(a - half) * r, Math.sin(a - half) * r);
    c.lineTo(Math.cos(a) * long, Math.sin(a) * long);
    c.lineTo(Math.cos(a + half) * r, Math.sin(a + half) * r);
    c.fill();
  }
  c.restore();
  // кольцо
  const rim = r + 13;
  disc(c, 0, 0, rim + 2);
  c.fillStyle = 'rgba(4,4,8,0.9)';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = bevel(c, rim, METAL.bought);
  disc(c, 0, 0, rim);
  c.stroke();
  c.lineWidth = Math.max(0.8, 0.7 * px);
  c.strokeStyle = METAL.bought[1];
  c.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60;
    const from = i % 5 ? r + 6.5 : r + 4;
    c.moveTo(Math.cos(a) * from, Math.sin(a) * from);
    c.lineTo(Math.cos(a) * (rim - 2), Math.sin(a) * (rim - 2));
  }
  c.globalAlpha = 0.75;
  c.stroke();
  c.globalAlpha = 1;
  c.drawImage(plasma(), -r - 1.5, -r - 1.5, r * 2 + 3, r * 2 + 3);
  c.lineWidth = 1.6;
  c.strokeStyle = 'rgba(255,244,206,0.85)';
  disc(c, 0, 0, r + 1);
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

/** Электрон на наклонной орбите: комета, хвост влево; `w` — длина хвоста, `h` — толщина. */
export function paintComet(c: C2, w: number, h: number): void {
  const g = c.createLinearGradient(-w, 0, 0, 0);
  g.addColorStop(0, 'rgba(120,170,255,0)');
  g.addColorStop(0.7, 'rgba(150,196,255,0.35)');
  g.addColorStop(1, 'rgba(232,244,255,0.95)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-w, 0);
  c.quadraticCurveTo(-w * 0.3, -h * 0.13, 0, -h * 0.16);
  c.lineTo(0, h * 0.16);
  c.quadraticCurveTo(-w * 0.3, h * 0.13, -w, 0);
  c.fill();
  c.fillStyle = radial(c, 0, 0, h / 2, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(214,234,255,0.95)'], [0.45, 'rgba(130,180,255,0.35)'], [1, 'rgba(90,150,255,0)']]);
  disc(c, 0, 0, h / 2);
  c.fill();
}
