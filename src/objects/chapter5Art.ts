import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 5 «Лёгкие» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter5-build-2026-12-13.md`):
 * вид «Носитель», мини-босс «Сундук» (Носитель), финальный босс «Каверна», зона «течение» и капсула ДНК, которая остаётся от убитого Носителя.
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Носитель — бледно-голубой с плотной гладкой оболочкой, внутри просвечивает голубая капсула ДНК; Сундук — бирюзовый, капсула крупнее и светится;
 * Каверна — серо-лиловая, с тёмной полостью-воронкой сбоку и тремя маленькими матками-почками на оболочке.
 */
export const CH5_COLORS = {
  carrier: { body: 0xcfe6f2, shell: 0x4f7c96, sign: 0x6fe0ff } as BodyColors,
  chest: { body: 0x3fc4b8, shell: 0x135a54, sign: 0x9ff4ff } as BodyColors,
  cavity: { body: 0x9a7f9e, shell: 0x3c2a44, sign: 0xe0a6c8 } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  chestRing: 0x5ff0e0,
  cavityRing: 0xd890ff,
  /** Капсула ДНК (как в пробке главы 3). */
  capsule: 0x6fe0ff,
  capsuleDark: 0x0a3c5a,
  /** Течение: светлые полупрозрачные струи и стрелки поверх дорожки. */
  flow: 0xbfeaff,
};

/** Радиус вида «Носитель», пикселей мира (средняя бактерия, как кокк). Мини-босс и босс крупнее в `bossRules.scale` раз. */
export const CARRIER_RADIUS = 24;

/** Капсула ДНК длины len (продолговатая, с двойной спиралью внутри), центр (0, 0), под углом ang; glow — свечение. */
function dnaCapsule(ctx: Ctx, d: number, len: number, ang: number, glow: number): void {
  const h = len * 0.42;
  ctx.save();
  ctx.rotate(ang);
  ctx.shadowColor = css(CH5_COLORS.capsule, 0.95);
  ctx.shadowBlur = len * glow * d;
  ctx.beginPath();
  ctx.roundRect(-len / 2, -h / 2, len, h, h / 2);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, css(lighten(CH5_COLORS.capsule, 0.45), 0.95));
  g.addColorStop(1, css(CH5_COLORS.capsule, 0.9));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1.2, len * 0.05);
  ctx.strokeStyle = css(CH5_COLORS.capsuleDark, 0.75);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.2, len * 0.055);
  ctx.strokeStyle = css(CH5_COLORS.capsuleDark, 0.9);
  for (const ph of [0, Math.PI]) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = -len * 0.36 + (i / 20) * len * 0.72;
      const y = Math.sin((i / 20) * Math.PI * 3 + ph) * h * 0.24;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(-len * 0.18, -h * 0.22, len * 0.16, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  ctx.restore();
}

/** Окно в оболочке: светлый полупрозрачный овал, сквозь который видна капсула. */
function capsuleWindow(ctx: Ctx, r: number, k: number, col: BodyColors): void {
  ctx.beginPath();
  ctx.ellipse(r * 0.05, r * 0.08, r * k, r * k * 0.72, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = css(lighten(col.body, 0.55), 0.55);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.04);
  ctx.strokeStyle = css(darken(col.shell, 0.1), 0.5);
  ctx.stroke();
}

/** Полости Каверны: четыре неровные ямки разного размера по нижней половине тела (пористая ткань; не одна «дыра» посередине — лиц нет ни у кого). */
function cavityHole(ctx: Ctx, r: number, col: BodyColors): void {
  const pits: [number, number, number, number][] = [[0.38, 0.3, 0.2, 0.5], [-0.12, 0.5, 0.14, -0.3], [-0.45, 0.12, 0.11, 0.9], [0.1, 0.08, 0.09, 0.2]];
  for (const [x, y, k, rot] of pits) {
    const cx = x * r;
    const cy = y * r;
    const R = k * r;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const w = 1 + 0.18 * Math.sin(a * 3 + rot * 5);
      const px = cx + Math.cos(a + rot) * R * 1.25 * w;
      const py = cy + Math.sin(a + rot) * R * 0.8 * w;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(cx + R * 0.2, cy + R * 0.25, 0, cx, cy, R * 1.3);
    g.addColorStop(0, css(darken(col.shell, 0.5)));
    g.addColorStop(1, css(darken(col.body, 0.3), 0.9));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.strokeStyle = css(lighten(col.body, 0.35), 0.7);
    ctx.stroke();
  }
}

/** Почки-матки на оболочке Каверны: три маленьких бугорка с поперечной перетяжкой (знак выпуска маток). */
function broodBuds(ctx: Ctx, r: number, col: BodyColors): void {
  for (const [a, k] of [[-2.3, 0.2], [-1.55, 0.24], [-0.85, 0.19]] as [number, number][]) {
    const x = Math.cos(a) * r * 0.92;
    const y = Math.sin(a) * r * 0.92;
    const R = r * k;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, 0, x, y, R);
    g.addColorStop(0, css(lighten(col.sign, 0.35)));
    g.addColorStop(1, css(col.sign));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.035);
    ctx.strokeStyle = css(darken(col.sign, 0.55));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - Math.sin(a) * R * 0.8, y + Math.cos(a) * R * 0.8);
    ctx.lineTo(x + Math.sin(a) * R * 0.8, y - Math.cos(a) * R * 0.8);
    ctx.stroke();
  }
}

export type Ch5Body = 'carrier' | 'chest' | 'cavity';

/** Тело главы 5 на холсте (центр — 0, 0). */
export function drawCh5Body(ctx: Ctx, d: number, which: Ch5Body, r: number, sw: number): void {
  const col = CH5_COLORS[which];
  ctx.lineJoin = 'round';
  roundBody(ctx, d, r, sw, col, false, false);
  if (which === 'carrier') {
    capsuleWindow(ctx, r, 0.55, col);
    dnaCapsule(ctx, d, r * 0.9, -0.35, 0.18);
    return;
  }
  if (which === 'chest') {
    capsuleWindow(ctx, r, 0.68, col);
    dnaCapsule(ctx, d, r * 1.15, -0.35, 0.35);
    return;
  }
  cavityHole(ctx, r, col);
  broodBuds(ctx, r, col);
}

/** Рамка тела радиуса r с запасом под почки, свечение и тень. */
function bodyBox(r: number): ArtBox {
  return squareBox(r * 1.35 + 14);
}

/** Картинка тела главы 5: вид (`carrier`), мини-босс Сундук (`chest`), босс Каверна (`cavity`); sw — толщина оболочки. */
export function ch5BodyImage(scene: Phaser.Scene, which: Ch5Body, r: number, sw = r * 0.22): Phaser.GameObjects.Image {
  const box = bodyBox(r);
  const key = bakeCanvasArt(scene, `ch5-${which}-${r}-${Math.round(sw)}`, box, (ctx, d) => drawCh5Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Капсула ДНК, которая остаётся на дорожке от убитого Носителя (её подбирают тапом или она летит к счёту ДНК). len — длина, пикселей. */
export function dnaDropImage(scene: Phaser.Scene, len: number): Phaser.GameObjects.Image {
  const box = squareBox(len * 0.75 + 6);
  const key = bakeCanvasArt(scene, `ch5-dna-${Math.round(len)}`, box, (ctx, d) => dnaCapsule(ctx, d, len, -0.4, 0.35));
  return artImage(scene, key, box);
}

/**
 * Клетка зоны «течение» (поверх дорожки, под бактериями): светлые полупрозрачные струи и две стрелки в сторону организма (влево).
 * size — сторона клетки. Картинка одна на всю зону; направление показывает, куда сдувает бактерий.
 */
export function flowTileImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 2);
  const key = bakeCanvasArt(scene, `ch5-flow-${Math.round(size)}`, box, (ctx) => {
    const h = size / 2;
    ctx.fillStyle = css(CH5_COLORS.flow, 0.12);
    ctx.fillRect(-h, -h, size, size);
    ctx.lineCap = 'round';
    ctx.strokeStyle = css(CH5_COLORS.flow, 0.45);
    ctx.lineWidth = Math.max(2, size * 0.035);
    for (const y of [-0.3, 0.05, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(h * 0.9, y * size);
      ctx.bezierCurveTo(h * 0.3, (y - 0.06) * size, -h * 0.2, (y + 0.06) * size, -h * 0.9, y * size);
      ctx.stroke();
    }
    ctx.strokeStyle = css(lighten(CH5_COLORS.flow, 0.4), 0.8);
    ctx.lineWidth = Math.max(2.5, size * 0.05);
    ctx.lineJoin = 'round';
    for (const x of [-0.12, 0.22]) {
      ctx.beginPath();
      ctx.moveTo((x + 0.1) * size, -0.12 * size);
      ctx.lineTo(x * size, 0);
      ctx.lineTo((x + 0.1) * size, 0.12 * size);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}
