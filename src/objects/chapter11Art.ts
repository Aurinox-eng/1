import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 11 «Кровь» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter11-build-2026-12-20.md`):
 * вид «Ныряльщица» (гребень-плавник и волна), мини-босс «Глубинная» (Ныряльщица: тёмно-бирюзовая, плавники-гребни по кругу), финальный босс «Сгусток»
 * (комок красных клеток, связанный бледными нитями), препятствие «эритроциты» (стайка красных дисков) и зона «течение» по-кровяному.
 * Ныряние в бою — та же картинка полупрозрачной (альфа), без перерисовки.
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

export const CH11_COLORS = {
  diver: { body: 0x4cc4b8, shell: 0x135a56, sign: 0xe0fffa } as BodyColors,
  deep: { body: 0x1f7c84, shell: 0x07343a, sign: 0xbff4f0 } as BodyColors,
  clot: { body: 0x9a2030, shell: 0x3e0610, sign: 0xf6d6da } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  deepRing: 0x7ae0e8,
  clotRing: 0xff7a8a,
  /** Эритроциты и струи «течения» в крови. */
  rbc: 0xd83242,
  rbcDark: 0x6a0c16,
  current: 0xff6a72,
  /** Стрелки течения: светлые, на красной ткани «Крови» и «Сердца» красные терялись. */
  currentArrow: 0xffdcd8,
};

/** Радиус вида «Ныряльщица», пикселей мира (средний вид). */
export const DIVER_RADIUS = 22;

/** Гребень-плавник на спине: n зубцов вдоль верхней дуги тела. */
function crest(ctx: Ctx, r: number, col: BodyColors, n: number, from: number, to: number, h: number): void {
  for (let i = 0; i < n; i++) {
    const a = from + ((i + 0.5) / n) * (to - from);
    const w = ((to - from) / n) * 0.55;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - w) * r * 0.92, Math.sin(a - w) * r * 0.92);
    ctx.quadraticCurveTo(Math.cos(a) * r * (1 + h * 1.2), Math.sin(a) * r * (1 + h * 1.2), Math.cos(a + w * 0.6) * r * (1 + h), Math.sin(a + w * 0.6) * r * (1 + h));
    ctx.lineTo(Math.cos(a + w) * r * 0.92, Math.sin(a + w) * r * 0.92);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -r * (1 + h), 0, -r * 0.6);
    g.addColorStop(0, css(lighten(col.body, 0.35)));
    g.addColorStop(1, css(darken(col.body, 0.15)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.strokeStyle = css(col.shell);
    ctx.stroke();
  }
}

/** Знак Ныряльщицы на теле: две волны-«ряби» (уходит в ткань и выныривает). */
function ripples(ctx: Ctx, r: number, col: BodyColors, k = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [y, w] of [[-0.05, 1], [0.3, 0.8]] as [number, number][]) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = (-0.55 + (i / 20) * 1.1) * r * k * w;
      const yy = (y + Math.sin((i / 20) * Math.PI * 2) * 0.08) * r * k;
      if (i === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.lineWidth = Math.max(2, r * 0.1) * 1.7;
    ctx.strokeStyle = css(col.shell, 0.45);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.4, r * 0.1);
    ctx.strokeStyle = css(col.sign, 0.95);
    ctx.stroke();
  }
  ctx.restore();
}

/** Красный диск-эритроцит (двояковогнутый: светлый край, тёмная середина); r — радиус. */
function rbcDisc(ctx: Ctx, x: number, y: number, r: number, alpha = 1): void {
  ctx.save();
  ctx.translate(x, y);
  circle(ctx, 0, 0, r);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, css(lighten(CH11_COLORS.rbc, 0.35), alpha));
  g.addColorStop(1, css(darken(CH11_COLORS.rbc, 0.1), alpha));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.4, r * 0.08);
  ctx.strokeStyle = css(CH11_COLORS.rbcDark, 0.8 * alpha);
  ctx.stroke();
  circle(ctx, r * 0.04, r * 0.06, r * 0.45);
  ctx.fillStyle = css(darken(CH11_COLORS.rbc, 0.3), 0.75 * alpha);
  ctx.fill();
  ctx.restore();
}

/** Тело Сгустка: шесть красных клеток в комке под общей оболочкой, по ним — бледные нити (фибрин) крест-накрест. */
function clotBody(ctx: Ctx, d: number, r: number, sw: number): void {
  roundBody(ctx, d, r, sw, CH11_COLORS.clot, false, false);
  const cells: [number, number, number][] = [[-0.38, -0.28, 0.3], [0.2, -0.42, 0.28], [0.44, 0.08, 0.3], [0.05, 0.4, 0.3], [-0.42, 0.26, 0.26], [0.02, -0.02, 0.26]];
  for (const [x, y, k] of cells) rbcDisc(ctx, x * r, y * r, k * r, 0.95);
  ctx.save();
  ctx.lineCap = 'round';
  const threads: [number, number, number, number][] = [[-0.7, -0.4, 0.65, 0.5], [-0.6, 0.55, 0.6, -0.55], [-0.75, 0.05, 0.75, -0.1], [0.05, -0.75, -0.1, 0.75]];
  for (const [x1, y1, x2, y2] of threads) {
    ctx.beginPath();
    ctx.moveTo(x1 * r, y1 * r);
    ctx.quadraticCurveTo(0, 0, x2 * r, y2 * r);
    ctx.lineWidth = Math.max(2, r * 0.05);
    ctx.strokeStyle = css(CH11_COLORS.clot.sign, 0.8);
    ctx.stroke();
  }
  ctx.restore();
  const shine = ctx.createRadialGradient(-r * 0.36, -r * 0.42, 0, -r * 0.36, -r * 0.42, r * 0.3);
  shine.addColorStop(0, 'rgba(255,255,255,0.5)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  circle(ctx, -r * 0.36, -r * 0.42, r * 0.3);
  ctx.fill();
}

export type Ch11Body = 'diver' | 'deep' | 'clot';

/** Сколько места вокруг тела нужно под гребни (доля радиуса). */
function reach(which: Ch11Body): number {
  return which === 'deep' ? 1.4 : which === 'diver' ? 1.35 : 1.1;
}

/** Тело главы 11 на холсте (центр — 0, 0). */
export function drawCh11Body(ctx: Ctx, d: number, which: Ch11Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  if (which === 'clot') {
    clotBody(ctx, d, r, sw);
    return;
  }
  const col = CH11_COLORS[which];
  // Ныряльщица — гребень на спине; Глубинная — гребни по всему кругу
  if (which === 'diver') crest(ctx, r, col, 4, -Math.PI * 0.85, -Math.PI * 0.15, 0.32);
  else crest(ctx, r, col, 11, 0, Math.PI * 2, 0.36);
  roundBody(ctx, d, r, sw, col, false, true);
  ripples(ctx, r, col, which === 'deep' ? 0.9 : 1);
}

/** Рамка тела радиуса r с запасом под тень и гребни. */
function bodyBox(which: Ch11Body, r: number): ArtBox {
  return squareBox(r * reach(which) + 12);
}

/** Картинка тела главы 11; sw — толщина оболочки. */
export function ch11BodyImage(scene: Phaser.Scene, which: Ch11Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = bodyBox(which, r);
  const key = bakeCanvasArt(scene, `ch11-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh11Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/**
 * Стайка эритроцитов (препятствие главы 11): три красных диска, полупрозрачные (сквозь них видны клетки и башни — постройку и тапы не загораживает).
 * r — радиус всей стайки, пикселей мира.
 */
export function rbcSchoolImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.2 + 8);
  const key = bakeCanvasArt(scene, `ch11-rbc-${Math.round(r)}`, box, (ctx, d) => {
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.35)';
    ctx.shadowBlur = r * 0.2 * d;
    ctx.shadowOffsetY = r * 0.1 * d;
    for (const [x, y, k] of [[-0.42, -0.2, 0.5], [0.4, -0.3, 0.46], [0.05, 0.42, 0.5]] as [number, number, number][]) rbcDisc(ctx, x * r, y * r, k * r, 0.72);
    ctx.restore();
  });
  return artImage(scene, key, box);
}

/** Клетка зоны «течение» в крови (поверх дорожки, под бактериями): красноватая заливка и три светлые струи-стрелки влево, к организму. size — сторона клетки. */
export function bloodCurrentTileImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 2);
  const key = bakeCanvasArt(scene, `ch11-current-${Math.round(size)}`, box, (ctx) => {
    const h = size / 2;
    ctx.fillStyle = css(CH11_COLORS.current, 0.14);
    ctx.fillRect(-h, -h, size, size);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [y, x0] of [[-0.26, 0.1], [0.02, -0.1], [0.28, 0.05]] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo((x0 + 0.35) * size, y * size);
      ctx.lineTo((x0 - 0.25) * size, y * size);
      ctx.moveTo((x0 - 0.13) * size, (y - 0.07) * size);
      ctx.lineTo((x0 - 0.25) * size, y * size);
      ctx.lineTo((x0 - 0.13) * size, (y + 0.07) * size);
      ctx.lineWidth = Math.max(2, size * 0.05);
      ctx.strokeStyle = css(CH11_COLORS.currentArrow, 0.8);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}
