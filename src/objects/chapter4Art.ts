import Phaser from 'phaser';
import { currentOrgan, organPalette } from '../organTheme';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { cellBase, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 4 «Кожа» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter4-build-2026-12-09.md`):
 * вид «Воришка», мини-боссы «Генерал» (Командир) и «Казначей» (Воришка), финальный босс «Нарыв», препятствие «рубец» и зона «темнота».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Воришка — серо-зелёная, сзади (справа) завязанный мешочек с монетой; Генерал — тёмно-синий с золотой короной из трёх звёзд;
 * Казначей — золотисто-зелёный с большим прозрачным мешком-пузырём сбоку, в мешке монеты; Нарыв — воспалённо-малиновый с гнойным куполом и шевронами скорости.
 */
export const CH4_COLORS = {
  thief: { body: 0x93ad74, shell: 0x3f5a2c, sign: 0xffd25a } as BodyColors,
  general: { body: 0x2c4590, shell: 0x101c46, sign: 0xffd25a } as BodyColors,
  treasurer: { body: 0xc3c64c, shell: 0x5f6716, sign: 0xfff1a8 } as BodyColors,
  abscess: { body: 0xc8506e, shell: 0x5a1426, sign: 0xffd86a } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  generalRing: 0xffc83a,
  treasurerRing: 0xd8e04a,
  abscessRing: 0xff5a7a,
  /** Монета и мешочек. */
  coin: 0xffcf40,
  coinDark: 0x9a6a08,
  pouch: 0xa07a48,
  pouchDark: 0x4e3416,
  /** Рубец: розовато-бежевая выпуклая ткань, тёмные стежки. */
  scar: 0xe3a99a,
  scarShade: 0xa7655a,
  scarLine: 0x5e2a26,
  /** Темнота: затенение клеток зоны. */
  dark: 0x050814,
};

/** Радиус вида «Воришка», пикселей мира (небольшая быстрая бактерия, чуть крупнее бегуна). Мини-боссы и босс крупнее в `bossRules.scale` раз. */
export const THIEF_RADIUS = 22;

/** Монета радиуса s с ободком и бликом в точке (x, y). */
function coin(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - s * 0.35, y - s * 0.35, 0, x, y, s);
  g.addColorStop(0, css(lighten(CH4_COLORS.coin, 0.5)));
  g.addColorStop(1, css(CH4_COLORS.coin));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, s * 0.18);
  ctx.strokeStyle = css(CH4_COLORS.coinDark);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, s * 0.55, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.strokeStyle = css(CH4_COLORS.coinDark, 0.6);
  ctx.stroke();
}

/** Мешочек на завязке сзади-справа (бактерии идут влево): коричневый, с монетой у горловины. */
function pouch(ctx: Ctx, r: number): void {
  const cx = r * 0.9;
  const cy = r * 0.36;
  const s = r * 0.56;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.35, cy - s * 0.55);
  ctx.bezierCurveTo(cx - s * 1.05, cy - s * 0.1, cx - s * 0.9, cy + s * 0.95, cx, cy + s * 0.95);
  ctx.bezierCurveTo(cx + s * 0.9, cy + s * 0.95, cx + s * 1.05, cy - s * 0.1, cx + s * 0.35, cy - s * 0.55);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - s, cy - s, cx + s, cy + s);
  g.addColorStop(0, css(lighten(CH4_COLORS.pouch, 0.3)));
  g.addColorStop(1, css(CH4_COLORS.pouch));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.4, r * 0.06);
  ctx.strokeStyle = css(CH4_COLORS.pouchDark);
  ctx.stroke();
  // завязка
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.42, cy - s * 0.5);
  ctx.lineTo(cx + s * 0.42, cy - s * 0.5);
  ctx.lineWidth = Math.max(1.6, r * 0.08);
  ctx.strokeStyle = css(CH4_COLORS.pouchDark);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
  coin(ctx, cx + s * 0.1, cy - s * 0.78, s * 0.36);
}

/** Корона из трёх звёзд над телом (знак Генерала). */
function starCrown(ctx: Ctx, r: number): void {
  const star = (x: number, y: number, s: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 === 0 ? s : s * 0.45;
      ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    ctx.closePath();
    ctx.fillStyle = css(CH4_COLORS.general.sign);
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, s * 0.14);
    ctx.strokeStyle = css(darken(CH4_COLORS.general.sign, 0.5));
    ctx.stroke();
  };
  // золотой обод короны по верху тела
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, -Math.PI * 0.82, -Math.PI * 0.18);
  ctx.lineWidth = Math.max(2.4, r * 0.12);
  ctx.strokeStyle = css(CH4_COLORS.general.sign, 0.95);
  ctx.lineCap = 'round';
  ctx.stroke();
  for (const [a, s] of [[-0.75, 0.2], [-0.5, 0.26], [-0.25, 0.2]] as [number, number][]) {
    const ang = Math.PI * a;
    star(Math.cos(ang) * r * 0.8, Math.sin(ang) * r * 0.8 - r * 0.12, r * s);
  }
}

/** Мешок-пузырь сбоку (знак Казначея): крупный полупрозрачный пузырь, в нём три монеты. */
function bubblePouch(ctx: Ctx, r: number, col: BodyColors): void {
  const cx = r * 0.82;
  const cy = r * 0.1;
  const R = r * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = css(col.sign, 0.42);
  ctx.fill();
  ctx.lineWidth = Math.max(1.6, r * 0.05);
  ctx.strokeStyle = css(darken(col.shell, 0.2), 0.85);
  ctx.stroke();
  ctx.restore();
  coin(ctx, cx - R * 0.3, cy + R * 0.3, R * 0.3);
  coin(ctx, cx + R * 0.3, cy + R * 0.25, R * 0.28);
  coin(ctx, cx, cy - R * 0.2, R * 0.28);
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.42, cy - R * 0.5, R * 0.22, R * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill();
}

/** Шевроны скорости позади тела (справа): знак ауры скорости (Нарыв, фаза 1). */
function speedChevrons(ctx: Ctx, r: number, color: string): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.2, r * 0.08);
  ctx.strokeStyle = color;
  for (const k of [1.12, 1.32]) {
    ctx.beginPath();
    ctx.moveTo(r * (k + 0.12), -r * 0.3);
    ctx.lineTo(r * k, 0);
    ctx.lineTo(r * (k + 0.12), r * 0.3);
    ctx.stroke();
  }
}

/** Гнойные головки Нарыва: три жёлтых бугорка разного размера, смещённые от центра (не круг посередине — лиц нет ни у кого). */
function pusHeads(ctx: Ctx, r: number, col: BodyColors): void {
  const spots: [number, number, number][] = [[-0.2, -0.38, 0.24], [0.28, -0.12, 0.17], [-0.38, 0.22, 0.13]];
  for (const [x, y, k] of spots) {
    const cx = x * r;
    const cy = y * r;
    const R = k * r;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2);
    ctx.fillStyle = css(lighten(col.body, 0.22), 0.9);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, 0, cx, cy, R);
    g.addColorStop(0, css(lighten(col.sign, 0.3)));
    g.addColorStop(1, css(darken(col.sign, 0.12)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.strokeStyle = css(darken(col.sign, 0.5), 0.9);
    ctx.stroke();
  }
}

export type Ch4Body = 'thief' | 'general' | 'treasurer' | 'abscess';

/** Тело главы 4 на холсте (центр — 0, 0). */
export function drawCh4Body(ctx: Ctx, d: number, which: Ch4Body, r: number, sw: number): void {
  const col = CH4_COLORS[which];
  ctx.lineJoin = 'round';
  roundBody(ctx, d, r, sw, col, false, false);
  if (which === 'thief') {
    pouch(ctx, r);
    return;
  }
  if (which === 'general') {
    starCrown(ctx, r);
    return;
  }
  if (which === 'treasurer') {
    bubblePouch(ctx, r, col);
    return;
  }
  speedChevrons(ctx, r, css(lighten(col.body, 0.5), 0.9));
  pusHeads(ctx, r, col);
  pouch(ctx, r * 0.9);
}

/** Рамка тела радиуса r с запасом под мешок, корону, шевроны и тень. */
function bodyBox(r: number): ArtBox {
  return squareBox(r * 1.55 + 14);
}

/** Картинка тела главы 4: вид (`thief`), мини-боссы Генерал (`general`) и Казначей (`treasurer`), босс Нарыв (`abscess`); sw — толщина оболочки. */
export function ch4BodyImage(scene: Phaser.Scene, which: Ch4Body, r: number, sw = r * 0.22): Phaser.GameObjects.Image {
  const box = bodyBox(r);
  const key = bakeCanvasArt(scene, `ch4-${which}-${r}-${Math.round(sw)}`, box, (ctx, d) => drawCh4Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Рубец — непроходимое препятствие на одну клетку: выпуклая розовато-бежевая полоса рубцовой ткани по диагонали со стежками. size — сторона клетки. */
export function scarImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const look = organPalette();
  const box = squareBox(size / 2 + 4);
  const key = bakeCanvasArt(scene, `ch4-scar-${currentOrgan()}-${Math.round(size)}`, box, (ctx, d) => {
    cellBase(ctx, size, look.blocked, look.blockedLine);
    const L = size * 0.4;
    const w = size * 0.2;
    const shape = (): void => {
      ctx.beginPath();
      ctx.moveTo(-L, L * 0.55);
      ctx.bezierCurveTo(-L * 0.4, -w * 0.4, L * 0.2, w * 0.2, L, -L * 0.55);
      ctx.bezierCurveTo(L * 0.25, -w * 1.6, -L * 0.45, -w * 1.9, -L, L * 0.05);
      ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.55)';
    ctx.shadowBlur = size * 0.08 * d;
    ctx.shadowOffsetY = size * 0.04 * d;
    shape();
    ctx.fillStyle = css(CH4_COLORS.scarShade);
    ctx.fill();
    ctx.restore();
    shape();
    const g = ctx.createLinearGradient(-L, -L, L, L);
    g.addColorStop(0, css(lighten(CH4_COLORS.scar, 0.4)));
    g.addColorStop(0.6, css(CH4_COLORS.scar));
    g.addColorStop(1, css(CH4_COLORS.scarShade));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(CH4_COLORS.scarShade);
    ctx.stroke();
    // стежки поперёк рубца
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(CH4_COLORS.scarLine, 0.8);
    for (const t of [-0.6, -0.2, 0.2, 0.6]) {
      const x = t * L;
      const y = -t * L * 0.5 - w * 0.4;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.35, y - w * 0.55);
      ctx.lineTo(x + w * 0.35, y + w * 0.55);
      ctx.stroke();
    }
    // блик
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-L * 0.75, L * 0.05);
    ctx.quadraticCurveTo(-L * 0.3, -w * 1.2, L * 0.25, -w * 1.1);
    ctx.stroke();
  });
  return artImage(scene, key, box);
}

/** Затенение клетки зоны «темнота» (поверх клеток и дорожки, под башнями): тёмный квадрат с мягкими краями. size — сторона клетки. */
export function darknessTileImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 2);
  const key = bakeCanvasArt(scene, `ch4-dark-${Math.round(size)}`, box, (ctx) => {
    const h = size / 2 + 1;
    const g = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.75);
    g.addColorStop(0, css(CH4_COLORS.dark, 0.62));
    g.addColorStop(1, css(CH4_COLORS.dark, 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(-h, -h, h * 2, h * 2);
  });
  return artImage(scene, key, box);
}

/** Монета, которую уносит Воришка (над ней при краже): для боя и листа. s — радиус монеты. */
export function stolenCoinImage(scene: Phaser.Scene, s: number): Phaser.GameObjects.Image {
  const box = squareBox(s + 4);
  const key = bakeCanvasArt(scene, `ch4-coin-${Math.round(s)}`, box, (ctx) => coin(ctx, 0, 0, s));
  return artImage(scene, key, box);
}
