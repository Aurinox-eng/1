import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 13 «Кости и суставы» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; состав — `docs/chapter13-build-2026-12-22.md`):
 * вид «Бурильщик» (землисто-бурый, со спиральным буром спереди), мини-босс «Крот» (бур крупнее и две роющие лапы), финальный босс «Костолом»
 * (три бура, костные пластины; в фазе брони — сплошной костный панцирь), ход, который они прорывают, и препятствие «кость».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 * Бур смотрит влево (бактерии идут справа налево, свет остаётся сверху слева); в бою тело поворачивается по ходу на угол дорожки минус π.
 */

type Ctx = CanvasRenderingContext2D;

export const CH13_COLORS = {
  driller: { body: 0xb98a5c, shell: 0x4c3018, sign: 0xe6ecf2 } as BodyColors,
  mole: { body: 0x94663e, shell: 0x3a2412, sign: 0xf2f4f8 } as BodyColors,
  bonebreaker: { body: 0x9c5a4a, shell: 0x3e1c18, sign: 0xfff2d6 } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  moleRing: 0xffb866,
  bonebreakerRing: 0xfff0c8,
  /** Ход: земля по краям и тёмный проём. */
  tunnelEdge: 0xa87c4e,
  tunnel: 0x1c1008,
  bone: 0xf0e6cc,
  boneDark: 0x7a6a48,
};

/** Радиус вида «Бурильщик», пикселей мира (средний вид). */
export const DRILLER_RADIUS = 22;

export type Ch13Body = 'driller' | 'mole' | 'bonebreaker' | 'bonebreakerArmored';

/** Спиральный бур: конус от x0 до x0 + len, половина ширины у основания w, вдоль оси X. */
function drill(ctx: Ctx, x0: number, len: number, w: number, col: BodyColors): void {
  ctx.beginPath();
  ctx.moveTo(x0, -w);
  ctx.lineTo(x0 + len, 0);
  ctx.lineTo(x0, w);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, css(col.sign));
  g.addColorStop(0.55, css(darken(col.sign, 0.3)));
  g.addColorStop(1, css(darken(col.sign, 0.6)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // витки
  ctx.lineWidth = Math.max(1.4, w * 0.2);
  ctx.strokeStyle = css(darken(col.shell, 0.15));
  for (let i = 0; i < 4; i++) {
    const x = x0 + len * (0.08 + i * 0.23);
    ctx.beginPath();
    ctx.moveTo(x, -w);
    ctx.lineTo(x + len * 0.16, w);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x0, -w);
  ctx.lineTo(x0 + len, 0);
  ctx.lineTo(x0, w);
  ctx.closePath();
  ctx.lineWidth = Math.max(1.4, w * 0.14);
  ctx.strokeStyle = css(darken(col.shell, 0.4));
  ctx.stroke();
}

/** Роющая лапа Крота: лопатка с тремя когтями; side — сверху (−1) или снизу (1). */
function paw(ctx: Ctx, r: number, side: -1 | 1, col: BodyColors): void {
  ctx.save();
  ctx.translate(r * 0.42, side * r * 0.92);
  ctx.rotate(side * 0.45);
  for (const k of [-0.16, 0, 0.16]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.12, (k - 0.07) * r);
    ctx.lineTo(r * 0.46, k * r * 1.25);
    ctx.lineTo(r * 0.12, (k + 0.07) * r);
    ctx.closePath();
    ctx.fillStyle = css(col.sign);
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.025);
    ctx.strokeStyle = css(darken(col.shell, 0.4));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.26, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = css(lighten(col.shell, 0.25));
  ctx.fill();
  ctx.lineWidth = Math.max(1.4, r * 0.035);
  ctx.stroke();
  ctx.restore();
}

/** Костная пластина на теле: овал с пористым краем. */
function plate(ctx: Ctx, x: number, y: number, a: number, w: number, h: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(-w, -h, w, h);
  g.addColorStop(0, css(lighten(CH13_COLORS.bone, 0.3)));
  g.addColorStop(1, css(darken(CH13_COLORS.bone, 0.22)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.4, h * 0.14);
  ctx.strokeStyle = css(CH13_COLORS.boneDark);
  ctx.stroke();
  for (const k of [-0.45, 0.05, 0.5]) {
    circle(ctx, w * k, h * 0.1, h * 0.14);
    ctx.fillStyle = css(CH13_COLORS.boneDark, 0.6);
    ctx.fill();
  }
  ctx.restore();
}

/** Сколько места вокруг тела нужно под буры и лапы (доля радиуса). */
export function ch13Reach(which: Ch13Body): number {
  return which === 'driller' ? 1.62 : which === 'mole' ? 1.66 : 1.5;
}

/** Тело главы 13 на холсте (центр — 0, 0; ход — влево). */
export function drawCh13Body(ctx: Ctx, d: number, which: Ch13Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const boss = which === 'bonebreaker' || which === 'bonebreakerArmored';
  const col = CH13_COLORS[boss ? 'bonebreaker' : which === 'mole' ? 'mole' : 'driller'];
  ctx.save();
  ctx.scale(-1, 1); // бур и лапы — влево
  if (which === 'driller') drill(ctx, r * 0.8, r * 0.78, r * 0.42, col);
  if (which === 'mole') {
    paw(ctx, r, -1, col);
    paw(ctx, r, 1, col);
    drill(ctx, r * 0.74, r * 0.88, r * 0.56, col);
  }
  if (boss) {
    for (const a of [-0.72, 0.72, 0]) {
      ctx.save();
      ctx.rotate(a);
      drill(ctx, r * 0.84, r * (a === 0 ? 0.62 : 0.48), r * (a === 0 ? 0.36 : 0.28), col);
      ctx.restore();
    }
  }
  ctx.restore();
  roundBody(ctx, d, r, sw, col, false, true);
  if (which === 'driller' || which === 'mole') {
    // хомут бура и борозды на теле
    ctx.strokeStyle = css(darken(col.shell, 0.1), 0.8);
    ctx.lineWidth = Math.max(1.6, r * 0.08);
    for (const x of which === 'mole' ? [-0.42, -0.12, 0.18] : [-0.3, 0.08]) {
      ctx.beginPath();
      ctx.ellipse(x * r, 0, r * 0.12, r * Math.sqrt(1 - x * x) * 0.66, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    return;
  }
  if (which === 'bonebreaker') {
    plate(ctx, -r * 0.42, -r * 0.3, 0.5, r * 0.3, r * 0.17);
    plate(ctx, -r * 0.36, r * 0.38, -0.5, r * 0.28, r * 0.16);
    plate(ctx, r * 0.28, 0, Math.PI / 2, r * 0.3, r * 0.16);
    return;
  }
  // фаза брони: пластины сомкнуты в панцирь
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.22;
    plate(ctx, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, a + Math.PI / 2, r * 0.3, r * 0.2);
  }
  plate(ctx, 0, 0, 0.4, r * 0.3, r * 0.22);
}

function bodyBox(which: Ch13Body, r: number): ArtBox {
  return squareBox(r * ch13Reach(which) + 12);
}

/** Картинка тела главы 13; sw — толщина оболочки. */
export function ch13BodyImage(scene: Phaser.Scene, which: Ch13Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = bodyBox(which, r);
  const key = bakeCanvasArt(scene, `ch13-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh13Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Устье хода: тёмный проём с валом земли; r — радиус проёма. Стоит на обоих концах хода, пока он виден. */
export function tunnelMouthImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.5 + 6);
  const key = bakeCanvasArt(scene, `ch13-mouth-${Math.round(r)}`, box, (ctx) => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      circle(ctx, Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, r * (i % 2 ? 0.26 : 0.34));
      ctx.fillStyle = css(i % 2 ? CH13_COLORS.tunnelEdge : darken(CH13_COLORS.tunnelEdge, 0.2));
      ctx.fill();
    }
    circle(ctx, 0, 0, r);
    const g = ctx.createRadialGradient(0, r * 0.2, r * 0.1, 0, 0, r);
    g.addColorStop(0, css(CH13_COLORS.tunnel));
    g.addColorStop(1, css(lighten(CH13_COLORS.tunnel, 0.16)));
    ctx.fillStyle = g;
    ctx.fill();
  });
  return artImage(scene, key, box);
}

/** След хода под клетками: одна «кочка» земли; ставится через равные промежутки по прямой между устьями. */
export function tunnelMoundImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 6);
  const key = bakeCanvasArt(scene, `ch13-mound-${Math.round(r)}`, box, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, css(lighten(CH13_COLORS.tunnelEdge, 0.2)));
    g.addColorStop(1, css(darken(CH13_COLORS.tunnelEdge, 0.4)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(CH13_COLORS.tunnel, 0.7);
    ctx.stroke();
  });
  return artImage(scene, key, box);
}

/**
 * Кость (непроходимое препятствие): трубчатая кость на cells клеток подряд — диафиз и по две головки на концах; vertical — вдоль столбца.
 * size — сторона клетки без зазора, tile — шаг клеток, пикселей мира. Луч и свет через кость не проходят, строить на ней нельзя.
 */
export function boneImage(scene: Phaser.Scene, cells: number, size: number, tile: number, vertical = false): Phaser.GameObjects.Image {
  const len = (cells - 1) * tile + size;
  const w = vertical ? size : len;
  const h = vertical ? len : size;
  const box: ArtBox = { x: -w / 2 - 8, y: -h / 2 - 8, w: w + 16, h: h + 16 };
  const key = bakeCanvasArt(scene, `ch13-bone-${cells}-${Math.round(size)}-${Math.round(tile)}-${vertical ? 'v' : 'h'}`, box, dusky((ctx, d) => {
    if (vertical) ctx.rotate(Math.PI / 2);
    const k = size * 0.26; // радиус головки
    const x = len / 2 - k;
    const y = size * 0.22;
    const t = size * 0.2; // половина толщины диафиза
    const outline = (): void => {
      ctx.beginPath();
      const j = Math.asin((y - t) / k); // где диафиз входит в головку
      const m = Math.asin(y / k); // где сходятся две головки одного конца
      ctx.arc(x, -y, k, Math.PI - j, Math.PI * 2 + m);
      ctx.arc(x, y, k, -m, Math.PI + j);
      ctx.arc(-x, y, k, -j, Math.PI + m);
      ctx.arc(-x, -y, k, Math.PI - m, Math.PI * 2 + j);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.5)';
    ctx.shadowBlur = size * 0.1 * d;
    ctx.shadowOffsetY = size * 0.05 * d;
    outline();
    const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    g.addColorStop(0, css(lighten(CH13_COLORS.bone, 0.45)));
    g.addColorStop(0.55, css(CH13_COLORS.bone));
    g.addColorStop(1, css(darken(CH13_COLORS.bone, 0.3)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    outline();
    ctx.lineWidth = Math.max(2, size * 0.035);
    ctx.strokeStyle = css(CH13_COLORS.boneDark);
    ctx.stroke();
    // поры у головок и продольные штрихи
    for (const [px, py, pr] of [[-x, -y, 0.05], [-x + k * 0.5, y * 0.8, 0.035], [x, y, 0.05], [x - k * 0.5, -y * 0.7, 0.035]] as [number, number, number][]) {
      circle(ctx, px, py, pr * size);
      ctx.fillStyle = css(CH13_COLORS.boneDark, 0.65);
      ctx.fill();
    }
    ctx.lineWidth = Math.max(1.2, size * 0.02);
    ctx.strokeStyle = css(CH13_COLORS.boneDark, 0.45);
    ctx.lineCap = 'round';
    for (const [q, s] of [[-0.35, 0.3], [0.3, -0.25]]) {
      ctx.beginPath();
      ctx.moveTo((q - 0.22) * (x - k), s * t);
      ctx.lineTo((q + 0.22) * (x - k), s * t);
      ctx.stroke();
    }
  }));
  return artImage(scene, key, box);
}
