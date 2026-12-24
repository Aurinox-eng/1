import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 7 «Кишечник» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter7-build-2026-12-16.md`):
 * вид «Сливающаяся» (и слитая из двух и трёх), мини-боссы «Ком» (Сливающаяся) и «Обжора» (Поглотитель), финальный босс «Слиток», препятствие «ворсинки».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Сливающаяся — коралловая со светлыми швами слияния; Ком — тёмно-коралловый, бугристый, швов больше;
 * Обжора — светло-розовый с двумя вакуолями; Слиток — бронзово-золотой, гранёный, внутри видны вобранные бактерии.
 */
export const CH7_COLORS = {
  merger: { body: 0xff8f73, shell: 0x8a3424, sign: 0xffe0d2 } as BodyColors,
  lump: { body: 0xe2603f, shell: 0x5e1d0f, sign: 0xffc9b0 } as BodyColors,
  glutton: { body: 0xf6b6cb, shell: 0x8a3a5a, sign: 0xfff2f7 } as BodyColors,
  ingot: { body: 0xd6a548, shell: 0x5c3d0c, sign: 0xfff1bd } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  lumpRing: 0xff7a52,
  gluttonRing: 0xff9cc4,
  ingotRing: 0xffd45a,
  /** Ворсинки: розовые мягкие «пальцы» на клетке. */
  villi: 0xb29dc4,
  villiDark: 0x54456c,
};

/** Радиус вида «Сливающаяся», пикселей мира (как у кокка: 26 — чуть меньше, чтобы слитая из трёх оставалась средней). */
export const MERGER_RADIUS = 26;

/** Во сколько раз крупнее слитая из n Сливающихся: 1 — одна, 2 — ×1,3, 3 — ×1,55. */
export function mergedScale(n: number): number {
  return n <= 1 ? 1 : n === 2 ? 1.3 : 1.55;
}

/** Швы слияния: дуги через тело со стежками поперёк; n — сколько швов (у слитой из двух — 1, из трёх — 2, у Кома — 3). */
function seams(ctx: Ctx, r: number, col: BodyColors, n: number): void {
  const arcs: [number, number, number][] = [[-0.15, 1.05, 0.35], [0.45, 0.9, -0.5], [-0.55, 0.8, 1.3]]; // смещение по x, радиус дуги, поворот
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const [dx, k, rot] = arcs[i];
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.arc(dx * r + r * k, 0, r * k, Math.PI * 0.78, Math.PI * 1.22);
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.strokeStyle = css(col.sign, 0.95);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.strokeStyle = css(darken(col.shell, 0.3), 0.9);
    for (let s = -2; s <= 2; s++) {
      const a = Math.PI + (s / 2) * Math.PI * 0.19;
      const x = dx * r + r * k + Math.cos(a) * r * k;
      const y = Math.sin(a) * r * k;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.09, y);
      ctx.lineTo(x + r * 0.09, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Две вакуоли Обжоры: вытянутые полупрозрачные пузыри разной формы, с россыпью мелких крошек (поглощённые удары); без «зрачков» — не читаются как глаза. */
function vacuoles(ctx: Ctx, r: number, col: BodyColors): void {
  const vs: [number, number, number, number, number][] = [[-0.28, 0.3, 0.34, 0.2, 0.5], [0.3, -0.12, 0.2, 0.3, -0.3]]; // x, y, полуоси, поворот
  for (const [x, y, ax, ay, rot] of vs) {
    ctx.save();
    ctx.translate(x * r, y * r);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, ax * r, ay * r, 0, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(-ax * r * 0.3, -ay * r * 0.3, 0, 0, 0, Math.max(ax, ay) * r);
    g.addColorStop(0, css(lighten(col.sign, 0.3), 0.8));
    g.addColorStop(1, css(col.sign, 0.4));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.035);
    ctx.strokeStyle = css(darken(col.shell, 0.1), 0.75);
    ctx.stroke();
    ctx.fillStyle = css(darken(col.body, 0.35), 0.7);
    for (const [px, py, k] of [[-0.45, 0.1, 0.06], [-0.1, -0.25, 0.05], [0.25, 0.2, 0.055], [0.5, -0.1, 0.04], [0.05, 0.35, 0.04]] as [number, number, number][]) {
      circle(ctx, px * ax * r, py * ay * r * 2, k * r);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Слиток: грани (светлые и тёмные клинья) и вобранные бактерии — силуэты кокков и палочки внутри тела. */
function ingotMarks(ctx: Ctx, r: number, col: BodyColors): void {
  ctx.save();
  circle(ctx, 0, 0, r * 0.8);
  ctx.clip();
  const facets: [number, number, number, number][] = [[-2.4, -1.2, 0.85, 0.22], [-0.4, 0.6, 0.85, -0.18], [1.4, 2.3, 0.85, 0.12]];
  for (const [a0, a1, k, tone] of facets) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * k, a0, a1);
    ctx.closePath();
    ctx.fillStyle = tone > 0 ? css(lighten(col.body, tone * 2), 0.35) : css(darken(col.body, -tone * 2), 0.35);
    ctx.fill();
  }
  ctx.restore();
  // вобранные бактерии: цепочка кокков и две палочки, полупрозрачные, вразброс (не складываются в «лицо»)
  ctx.lineWidth = Math.max(1, r * 0.025);
  for (const [x, y, k] of [[-0.42, 0.05, 0.1], [-0.3, 0.2, 0.1], [-0.18, 0.33, 0.1]] as [number, number, number][]) {
    circle(ctx, x * r, y * r, r * k);
    ctx.fillStyle = css(darken(col.shell, 0.1), 0.4);
    ctx.fill();
    ctx.strokeStyle = css(col.sign, 0.6);
    ctx.stroke();
  }
  for (const [x, y, rot] of [[0.35, 0.15, -0.5], [0.12, -0.42, 1.2]] as [number, number, number][]) {
    ctx.save();
    ctx.translate(x * r, y * r);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.08, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = css(darken(col.shell, 0.1), 0.4);
    ctx.fill();
    ctx.strokeStyle = css(col.sign, 0.6);
    ctx.stroke();
    ctx.restore();
  }
}

/** Бугристый контур Кома: три слившихся доли вокруг центра (тень и оболочка — как у roundBody). */
function lumpBody(ctx: Ctx, d: number, r: number, sw: number, col: BodyColors): void {
  const lobes: [number, number, number][] = [[-0.32, 0.12, 0.72], [0.3, 0.2, 0.68], [0.02, -0.3, 0.66]];
  ctx.save();
  ctx.shadowColor = 'rgba(4,8,22,0.5)';
  ctx.shadowBlur = r * 0.3 * d;
  ctx.shadowOffsetY = r * 0.14 * d;
  ctx.fillStyle = css(col.shell);
  for (const [x, y, k] of lobes) {
    circle(ctx, x * r, y * r, r * k);
    ctx.fill();
  }
  ctx.restore();
  const outline = darken(col.shell, 0.6);
  for (const [x, y, k] of lobes) {
    const g = ctx.createRadialGradient(x * r - r * k * 0.35, y * r - r * k * 0.4, r * k * 0.1, x * r, y * r, r * k * 1.1);
    g.addColorStop(0, css(lighten(col.body, 0.45)));
    g.addColorStop(0.5, css(col.body));
    g.addColorStop(1, css(darken(col.body, 0.3)));
    ctx.fillStyle = g;
    circle(ctx, x * r, y * r, r * k - sw * 0.5);
    ctx.fill();
  }
  ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.strokeStyle = css(outline);
  for (const [x, y, k] of lobes) {
    circle(ctx, x * r, y * r, r * k - ctx.lineWidth / 2);
    ctx.stroke();
  }
  const shine = ctx.createRadialGradient(-r * 0.45, -r * 0.25, 0, -r * 0.45, -r * 0.25, r * 0.28);
  shine.addColorStop(0, 'rgba(255,255,255,0.6)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  circle(ctx, -r * 0.45, -r * 0.25, r * 0.28);
  ctx.fill();
}

export type Ch7Body = 'merger' | 'merger2' | 'merger3' | 'lump' | 'glutton' | 'ingot';

/** Тело главы 7 на холсте (центр — 0, 0). merger2 и merger3 — слитая из двух и трёх (радиус r уже увеличен вызывающим). */
export function drawCh7Body(ctx: Ctx, d: number, which: Ch7Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  if (which === 'lump') {
    lumpBody(ctx, d, r, sw, CH7_COLORS.lump);
    seams(ctx, r * 0.8, CH7_COLORS.lump, 3);
    return;
  }
  const col = which === 'glutton' ? CH7_COLORS.glutton : which === 'ingot' ? CH7_COLORS.ingot : CH7_COLORS.merger;
  roundBody(ctx, d, r, sw, col, false, which !== 'ingot');
  if (which === 'glutton') {
    vacuoles(ctx, r, col);
    return;
  }
  if (which === 'ingot') {
    ingotMarks(ctx, r, col);
    return;
  }
  seams(ctx, r, col, which === 'merger' ? 1 : which === 'merger2' ? 2 : 3);
}

/** Рамка тела радиуса r с запасом под тень. */
function bodyBox(r: number): ArtBox {
  return squareBox(r * 1.2 + 12);
}

/** Картинка тела главы 7; sw — толщина оболочки. */
export function ch7BodyImage(scene: Phaser.Scene, which: Ch7Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = bodyBox(r);
  const key = bakeCanvasArt(scene, `ch7-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh7Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Клетка «ворсинки» (непроходимая, как зуб главы 2): мягкие пальцы, растущие из основания клетки; серо-лиловые, как всё на тёмной карте. size — сторона клетки. */
export function villiImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 4);
  const key = bakeCanvasArt(scene, `ch7-villi-${Math.round(size)}`, box, dusky((ctx, d) => {
    const h = size / 2;
    ctx.fillStyle = css(darken(CH7_COLORS.villi, 0.55), 0.55);
    ctx.beginPath();
    ctx.roundRect(-h + 3, -h + 3, size - 6, size - 6, size * 0.14);
    ctx.fill();
    const fingers: [number, number, number][] = [[-0.3, 0.62, 0.13], [-0.08, 0.74, 0.14], [0.16, 0.66, 0.13], [0.36, 0.56, 0.11], [-0.42, 0.44, 0.1]];
    for (const [x, len, w] of fingers) {
      const fx = x * size;
      const base = h - 6;
      const top = base - len * size;
      ctx.save();
      ctx.shadowColor = 'rgba(4,8,22,0.4)';
      ctx.shadowBlur = size * 0.06 * d;
      ctx.shadowOffsetY = size * 0.03 * d;
      ctx.beginPath();
      ctx.moveTo(fx - w * size, base);
      ctx.lineTo(fx - w * size * 0.8, top + w * size);
      ctx.arc(fx, top + w * size, w * size * 0.8, Math.PI, 0);
      ctx.lineTo(fx + w * size, base);
      ctx.closePath();
      const g = ctx.createLinearGradient(fx - w * size, 0, fx + w * size, 0);
      g.addColorStop(0, css(lighten(CH7_COLORS.villi, 0.35)));
      g.addColorStop(0.6, css(CH7_COLORS.villi));
      g.addColorStop(1, css(darken(CH7_COLORS.villi, 0.25)));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = Math.max(1.5, size * 0.02);
      ctx.strokeStyle = css(CH7_COLORS.villiDark, 0.9);
      ctx.stroke();
    }
  }));
  return artImage(scene, key, box);
}
