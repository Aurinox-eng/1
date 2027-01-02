import type Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';
import { flesh, fur, huesOf, pill, pillEdge, round, whip, type Hues } from './bugBrush';
import { TITLE_FONT } from './fonts';
import type { Zone } from './lawn';
import { INK, TAU, disc, inside, line, polar, ring, type Pen } from './pen';

/** Рисунки заставки тем же набором, что в бою: белая эмаль, тёмно-синее, золото и зелёные бактерии с тёмным телом и светящимся краем. */

/** Цвет обычной бактерии боя. */
export const GERM = 0x4be37f;
const DENSITY = 2.25;
/** Толщина таблетки: нижний край, видимый чуть сбоку. Такая же у букв верхнего слова. */
const EDGE = '#9fb0dc';
const NAVY = '#14204f';
const BLUE = { face: '#4f8dff', edge: '#2450b4', line: '#7dacff' };

// ---------- газон ----------

/** Палочка, шарик и капля со жгутиком. Голова смотрит вверх. */
const LAWN: Record<string, (c: Pen, t: number, d: number, h: Hues) => void> = {
  rod: (c, t, d, h) => {
    const [half, r] = [8.6, 6.8];
    whip(c, [0, half + r * 0.9], Math.PI / 2, 16, 1.7, 1.2, 3, t * TAU, h.root, h.rim);
    fur(c, 17, 5, 4, 1, t, h, pillEdge(half, r * 0.94));
    pill(c, half, r);
    flesh(c, d * 0.6, half + r, h, 1.9);
    // внутри скрученная нить, как у палочки боя
    c.beginPath();
    for (let i = 0; i <= 20; i++) c.lineTo(Math.sin(i * 0.63) * 2, -8.5 + i * 0.85);
    c.lineCap = 'round';
    c.lineWidth = 1.5;
    c.strokeStyle = h.hot;
    c.stroke();
  },
  ball: (c, t, d, h) => {
    const r = 9.2;
    fur(c, 16, 3, 4.4, 1, t, h, round(r * 0.95));
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    flesh(c, d * 0.6, r, h, 1.9);
    // нить замкнута в кольцо
    c.beginPath();
    for (let i = 0; i < 40; i++) c.lineTo(...polar((i * TAU) / 40, 3.2 + Math.sin((i * TAU) / 8) * 0.9));
    c.closePath();
    c.lineWidth = 1.3;
    c.strokeStyle = h.hot;
    c.stroke();
  },
  drop: (c, t, d, h) => {
    whip(c, [0, 6], Math.PI / 2, 19, 1.9, 1.15, 3.4, t * TAU, h.root, h.rim);
    c.beginPath();
    c.ellipse(0, 0, 6.4, 8, 0, 0, TAU);
    flesh(c, d * 0.6, 8, h, 1.9);
    disc(c, 0, -1.4, 2, h.hot);
  },
};
const KINDS = Object.keys(LAWN);
export const LAWN_FRAMES = 4;
/** Клетка кадра и где в ней середина тела по высоте. */
const CELL = { w: 34, h: 58, mid: 22 };
export const LAWN_ORIGIN = CELL.mid / CELL.h;
export const LAWN_SCALE = 1.11 / DENSITY;

/** Все кадры на одной картинке: сотни бактерий видеокарта рисует одним заходом. Возвращает кадры по видам. */
export function lawnFrames(scene: Phaser.Scene): Phaser.Textures.Frame[][] {
  const cells = KINDS.flatMap((kind, k) => Array.from({ length: LAWN_FRAMES }, (_, f) => ({ kind, f, at: k * LAWN_FRAMES + f })));
  const key = bakeCanvasArt(scene, 'menu-lawn', { x: 0, y: 0, w: CELL.w * cells.length, h: CELL.h }, (c, d) => {
    for (const { kind, f, at } of cells) inside(c, CELL.w * (at + 0.5), CELL.mid, 0, 1, () => LAWN[kind](c, f / LAWN_FRAMES, d, huesOf(GERM)));
  }, DENSITY);
  const texture = scene.textures.get(key);
  const [w, h] = [Math.round(CELL.w * DENSITY), Math.ceil(CELL.h * DENSITY)];
  for (const { kind, f, at } of cells) if (!texture.has(kind + f)) texture.add(kind + f, 0, Math.round(CELL.w * DENSITY * at), 0, w, h);
  return KINDS.map((kind) => Array.from({ length: LAWN_FRAMES }, (_, f) => texture.get(kind + f)));
}

// ---------- земля и чистые места ----------

/** Контур чистого места. */
function zonePath(c: Pen, x: number, y: number, half: number, r: number): void {
  c.beginPath();
  c.roundRect(x - half - r, y - r, (half + r) * 2, r * 2, r);
}

/** Земля под газоном: ночь, у чистых мест её подсвечивает зелень заразы. */
export function groundArt(scene: Phaser.Scene, w: number, h: number, zones: readonly Zone[]): string {
  return bakeCanvasArt(scene, `menu-ground-${zones.length}`, { x: 0, y: 0, w, h }, (c) => {
    c.fillStyle = '#03070d';
    c.fillRect(0, 0, w, h);
    for (const z of zones) {
      const g = c.createRadialGradient(z.x, z.y, z.r * 0.9, z.x, z.y, z.r + 240);
      g.addColorStop(0, 'rgba(16,86,66,0.6)');
      g.addColorStop(0.35, 'rgba(10,52,50,0.36)');
      g.addColorStop(1, 'rgba(4,14,22,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  }, 0.5);
}

/** Поле картинки чистого места вокруг контура. */
const RIM = 14;
export const ZONE_SCALE = 1 / 1.75;
/** Чистое место: тёмно-синее, светлее у таблетки (`glow` — её место внутри круга), край тонкий и светлый. */
export function zoneArt(scene: Phaser.Scene, half: number, r: number, glow = { x: 0, y: 0 }): string {
  const [w, h] = [half + r + RIM, r + RIM];
  return bakeCanvasArt(scene, `menu-zone-${Math.round(half)}-${r}`, { x: -w, y: -h, w: w * 2, h: h * 2 }, (c, d) => {
    c.save();
    c.shadowColor = 'rgba(110,255,180,0.6)';
    c.shadowBlur = RIM * 0.9 * d;
    zonePath(c, 0, 0, half, r);
    const g = c.createRadialGradient(glow.x, glow.y, 0, glow.x * 0.6, glow.y * 0.6, half + r * 1.15);
    for (const [at, color] of [[0, '#1d2f78'], [0.3, '#16245f'], [0.65, '#0e1842'], [1, '#090f2b']] as const) g.addColorStop(at, color);
    c.fillStyle = g;
    c.fill();
    c.restore();
    c.lineWidth = 2.4;
    c.strokeStyle = 'rgba(214,236,255,0.92)';
    zonePath(c, 0, 0, half, r);
    c.stroke();
  }, 1 / ZONE_SCALE);
}

// ---------- таблетки ----------

/** Поле картинки таблетки под её тень. */
export const TABLET_PAD = 22;
function tablet(c: Pen, d: number, r: number, face: string, edge: string, rim: string): void {
  const thick = Math.max(4, r * 0.065);
  c.save();
  c.shadowColor = 'rgba(2,4,16,0.8)';
  c.shadowBlur = 14 * d;
  c.shadowOffsetY = 6 * d;
  disc(c, 0, thick, r, edge);
  c.restore();
  disc(c, 0, 0, r, face);
  ring(c, 0, 0, r * 0.91, Math.max(1.6, r * 0.026), rim);
}

/** Главная таблетка: белая, с риской. Посередине риска прервана, там стоит слово. */
export function playTablet(scene: Phaser.Scene, r: number): string {
  return bakeCanvasArt(scene, 'menu-tablet', squareBox(r + TABLET_PAD), (c, d) => {
    tablet(c, d, r, INK.white, EDGE, '#dde5fa');
    for (const s of [-1, 1]) {
      line(c, 8, '#cdd8f4', [0, s * r * 0.31], [0, s * r * 0.99]);
      line(c, 2.6, '#aab9e2', [-2.7, s * r * 0.31], [-2.7, s * r * 0.99]);
    }
  }, DENSITY);
}

/** Знаки разделов: ветка древа с узлами и раскрытая книга с бактерией. */
const SIGNS = {
  tree: (c: Pen): void => {
    const [root, fork] = [[0, 20], [0, 3]] as const;
    const tops = [[-19, -12], [0, -21], [19, -12]] as const;
    c.lineCap = 'round';
    line(c, 3.4, INK.white, root, fork);
    for (const top of tops) line(c, 3.4, INK.white, fork, top);
    for (const [x, y] of [root, fork, ...tops]) disc(c, x, y, 6, INK.white);
    disc(c, ...fork, 2.6, BLUE.face);
  },
  book: (c: Pen): void => {
    for (const s of [-1, 1]) {
      c.fillStyle = s < 0 ? INK.white : '#dbe7ff';
      c.beginPath();
      c.moveTo(0, -12);
      c.quadraticCurveTo(s * 11, -18, s * 23, -14);
      c.lineTo(s * 23, 14);
      c.quadraticCurveTo(s * 11, 10, 0, 16);
      c.closePath();
      c.fill();
    }
    c.lineCap = 'round';
    line(c, 2, BLUE.face, [0, -11], [0, 14]);
    for (const y of [-6, 0, 6]) line(c, 2.2, '#8fb4ff', [-18, y - 0.5], [-6, y]);
    for (let i = 0; i < 8; i++) line(c, 1.8, BLUE.face, polar((i * TAU) / 8, 3, 11.6, -1), polar((i * TAU) / 8, 7.6, 11.6, -1));
    disc(c, 11.6, -1, 4.6, BLUE.face);
  },
};
/** Таблетка раздела: синяя, знак белый. */
export function sectionTablet(scene: Phaser.Scene, r: number, sign: keyof typeof SIGNS): string {
  return bakeCanvasArt(scene, `menu-tablet-${sign}`, squareBox(r + TABLET_PAD), (c, d) => {
    tablet(c, d, r, BLUE.face, BLUE.edge, BLUE.line);
    c.scale(r / 47, r / 47);
    SIGNS[sign](c);
  }, DENSITY);
}
export const PLAY_COLOR = NAVY;

// ---------- название ----------

/** Рамка картинки названия: середина сверху в начале координат. */
export const LOGO = { x: -260, y: -10, w: 520, h: 236 };
/** Ширина обоих слов, наибольшая высота шрифта и толщина букв: нижний край виден, как у таблетки. */
const WORDS = { w: 462, size: 88, thick: 5 };
/** Название: верхнее слово белое, как таблетка, нижнее зелёное, как бактерии. */
export function logoArt(scene: Phaser.Scene, lang: string, title: string): string {
  const [top, mid, low] = title.split(' ');
  return bakeCanvasArt(scene, `menu-logo-${lang}`, LOGO, (c, d) => {
    c.textAlign = 'center';
    /** Слово во всю ширину: толщина, лицо, тень. `y` — верх букв; возвращает низ. */
    const word = (text: string, y: number, face: string, side: string): number => {
      c.font = `800 100px ${TITLE_FONT}`;
      const size = Math.min(WORDS.size, (WORDS.w / c.measureText(text).width) * 100);
      c.font = `800 ${size}px ${TITLE_FONT}`;
      const base = y + size * 0.7;
      c.save();
      c.shadowColor = 'rgba(2,4,16,0.8)';
      c.shadowBlur = 10 * d;
      c.shadowOffsetY = 5 * d;
      c.fillStyle = side;
      c.fillText(text, 0, base + WORDS.thick);
      c.restore();
      c.fillStyle = side;
      for (let i = WORDS.thick - 1; i > 0; i--) c.fillText(text, 0, base + i);
      c.fillStyle = face;
      c.fillText(text, 0, base);
      return base + WORDS.thick;
    };
    const y = word(top.toUpperCase(), 0, INK.white, EDGE);
    c.font = `800 24px ${TITLE_FONT}`;
    c.fillStyle = INK.gold;
    c.fillText(mid, 0, y + 33);
    word(low.toUpperCase(), y + 58, huesOf(GERM).rim, '#1a6e45');
  }, DENSITY);
}
