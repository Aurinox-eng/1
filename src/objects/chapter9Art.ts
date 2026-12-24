import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 9 «Почки» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter9-build-2026-12-18.md`):
 * вид «Следопыт», мини-босс «Проводник» (Следопыт), финальный босс «Лабиринт», препятствие «перегородка».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Следопыт — мятно-зелёный, один длинный жгутик-«антенна» вперёд и знак-«стрелка» на теле; Проводник — песочный (контент-план, п. 2), две антенны и две стрелки;
 * Лабиринт — почечно-бордовый, по телу — узор лабиринта (кольца с разрывами), три антенны.
 */
export const CH9_COLORS = {
  tracker: { body: 0x7fd39c, shell: 0x1f5a3a, sign: 0xe4ffd8 } as BodyColors,
  guide: { body: 0xdcb46c, shell: 0x5e4316, sign: 0xfff1c8 } as BodyColors,
  labyrinth: { body: 0x9a4a5e, shell: 0x3a1420, sign: 0xffd0da } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  guideRing: 0xf0c46a,
  labyrinthRing: 0xe8687e,
  /** Перегородка (непроходимая): розоватая мембрана с порами. */
  septum: 0xd99aa0,
  septumDark: 0x5c2a30,
  /** След Следопыта: светлая пунктирная нить к тем, кто идёт за ним. */
  trail: 0xbff0c8,
};

/** Радиус вида «Следопыт», пикселей мира (средний вид, как Подрывник). */
export const TRACKER_RADIUS = 24;

/** Жгутик-антенна: из края тела под углом a наружу на длину len, лёгкая дуга, на конце — светлый шарик-«датчик». */
function antenna(ctx: Ctx, r: number, col: BodyColors, a: number, len: number, bend: number): void {
  const w = Math.max(2.5, r * 0.11);
  ctx.save();
  ctx.rotate(a);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.82, 0);
  ctx.quadraticCurveTo(r * 0.82 + len * 0.5, bend * r, r * 0.82 + len, bend * r * 0.4);
  ctx.lineWidth = w;
  ctx.strokeStyle = css(col.shell);
  ctx.stroke();
  ctx.lineWidth = w * 0.45;
  ctx.strokeStyle = css(lighten(col.body, 0.2), 0.95);
  ctx.stroke();
  const tx = r * 0.82 + len;
  const ty = bend * r * 0.4;
  const g = ctx.createRadialGradient(tx - w * 0.4, ty - w * 0.4, w * 0.2, tx, ty, w * 1.4);
  g.addColorStop(0, css(0xffffff));
  g.addColorStop(0.5, css(col.sign));
  g.addColorStop(1, css(darken(col.body, 0.1)));
  ctx.fillStyle = g;
  circle(ctx, tx, ty, w * 1.4);
  ctx.fill();
  ctx.lineWidth = Math.max(1, w * 0.3);
  ctx.strokeStyle = css(col.shell, 0.9);
  ctx.stroke();
  ctx.restore();
}

/** Знак-«наконечник» на теле: заполненный треугольник-указатель (куда ведёт); k — размер, (x, y) — центр. Без линий-цифр: чтобы не читался как число. */
function chevron(ctx: Ctx, x: number, y: number, k: number, col: BodyColors, a = -0.6): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(k * 0.55, 0);
  ctx.lineTo(-k * 0.4, -k * 0.45);
  ctx.lineTo(-k * 0.18, 0);
  ctx.lineTo(-k * 0.4, k * 0.45);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.fillStyle = css(col.sign, 0.92);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, k * 0.08);
  ctx.strokeStyle = css(col.shell, 0.6);
  ctx.stroke();
  ctx.restore();
}

/** Узор лабиринта на теле Лабиринта: три кольца с разрывами и перемычки между ними. */
function maze(ctx: Ctx, r: number, col: BodyColors): void {
  ctx.save();
  ctx.lineCap = 'round';
  const lw = Math.max(1.6, r * 0.055);
  const rings: [number, number, number][] = [[0.68, 0.4, 0.9], [0.46, 2.3, 0.8], [0.24, 4.1, 1.1]];
  for (const [k, gapAt, gap] of rings) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, gapAt + gap / 2, gapAt - gap / 2 + Math.PI * 2);
    ctx.lineWidth = lw * 1.8;
    ctx.strokeStyle = css(col.shell, 0.45);
    ctx.stroke();
    ctx.lineWidth = lw;
    ctx.strokeStyle = css(col.sign, 0.9);
    ctx.stroke();
  }
  // перемычки между кольцами (тупики лабиринта)
  for (const [a, k0, k1] of [[1.2, 0.46, 0.68], [3.4, 0.24, 0.46], [5.3, 0.46, 0.68], [0.1, 0.24, 0.46]] as [number, number, number][]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * k0, Math.sin(a) * r * k0);
    ctx.lineTo(Math.cos(a) * r * k1, Math.sin(a) * r * k1);
    ctx.lineWidth = lw;
    ctx.strokeStyle = css(col.sign, 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = css(col.sign, 0.95);
  circle(ctx, 0, 0, r * 0.08);
  ctx.fill();
  ctx.restore();
}

export type Ch9Body = 'tracker' | 'guide' | 'labyrinth';

/** Сколько места вокруг тела нужно под антенны (доля радиуса). */
function reach(which: Ch9Body): number {
  return which === 'tracker' ? 1.95 : 1.7;
}

/** Тело главы 9 на холсте (центр — 0, 0). */
export function drawCh9Body(ctx: Ctx, d: number, which: Ch9Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  const col = CH9_COLORS[which];
  if (which === 'tracker') antenna(ctx, r, col, -0.6, r * 1.0, -0.25);
  else if (which === 'guide') {
    antenna(ctx, r, col, -0.95, r * 0.75, -0.2);
    antenna(ctx, r, col, -0.25, r * 0.75, 0.2);
  } else {
    for (const a of [-0.6, -0.6 + (Math.PI * 2) / 3, -0.6 - (Math.PI * 2) / 3]) antenna(ctx, r, col, a, r * 0.6, 0.15);
  }
  roundBody(ctx, d, r, sw, col, false, true);
  if (which === 'tracker') chevron(ctx, -r * 0.05, r * 0.05, r * 0.55, col);
  else if (which === 'guide') {
    chevron(ctx, -r * 0.28, r * 0.22, r * 0.4, col);
    chevron(ctx, r * 0.12, -r * 0.08, r * 0.4, col);
  } else maze(ctx, r, col);
}

/** Рамка тела радиуса r с запасом под тень и антенны. */
function bodyBox(which: Ch9Body, r: number): ArtBox {
  return squareBox(r * reach(which) + 12);
}

/** Картинка тела главы 9; sw — толщина оболочки. */
export function ch9BodyImage(scene: Phaser.Scene, which: Ch9Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = bodyBox(which, r);
  const key = bakeCanvasArt(scene, `ch9-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh9Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** След Следопыта: пунктирная нить длиной len (из 0, 0 вправо), к бактерии, которая идёт за ним. */
export function trailImage(scene: Phaser.Scene, len: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -4, y: -4, w: len + 8, h: 8 };
  const key = bakeCanvasArt(scene, `ch9-trail-${Math.round(len)}`, box, (ctx) => {
    ctx.setLineDash([6, 6]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = css(CH9_COLORS.trail, 0.85);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
  });
  return artImage(scene, key, box);
}

/**
 * Перегородка (непроходимая): закрывает cells клеток в ряд (vertical — столбцом); розоватая мембрана с рядами пор, по краям — плотный валик.
 * На ней строить нельзя; бактерии и выстрелы — как у хряща (дорожки её не пересекают).
 */
export function septumImage(scene: Phaser.Scene, cells: number, size: number, tile: number, vertical = false): Phaser.GameObjects.Image {
  const len = (cells - 1) * tile + size;
  const thick = size * 0.62;
  const w = vertical ? thick : len;
  const h = vertical ? len : thick;
  const box: ArtBox = { x: -w / 2 - 8, y: -h / 2 - 8, w: w + 16, h: h + 16 };
  const key = bakeCanvasArt(scene, `ch9-septum-${cells}-${Math.round(size)}-${Math.round(tile)}-${vertical ? 'v' : 'h'}`, box, dusky((ctx, d) => {
    ctx.save();
    if (vertical) ctx.rotate(Math.PI / 2);
    const L = len;
    const T = thick;
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.5)';
    ctx.shadowBlur = size * 0.1 * d;
    ctx.shadowOffsetY = size * 0.05 * d;
    ctx.beginPath();
    ctx.roundRect(-L / 2, -T / 2, L, T, T / 2);
    const g = ctx.createLinearGradient(0, -T / 2, 0, T / 2);
    g.addColorStop(0, css(lighten(CH9_COLORS.septum, 0.3)));
    g.addColorStop(0.5, css(CH9_COLORS.septum));
    g.addColorStop(1, css(darken(CH9_COLORS.septum, 0.3)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = Math.max(2, size * 0.035);
    ctx.strokeStyle = css(CH9_COLORS.septumDark);
    ctx.beginPath();
    ctx.roundRect(-L / 2, -T / 2, L, T, T / 2);
    ctx.stroke();
    // поры фильтра: два ряда тёмных овалов со светлым ободком
    const n = Math.max(3, Math.round(L / (size * 0.22)));
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + T * 0.45 + (i + (row ? 0.5 : 0)) * ((L - T * 0.9) / n);
        if (x > L / 2 - T * 0.4) continue;
        const y = (row ? 0.17 : -0.17) * T;
        ctx.beginPath();
        ctx.ellipse(x, y, size * 0.045, size * 0.06, 0, 0, Math.PI * 2);
        ctx.fillStyle = css(darken(CH9_COLORS.septumDark, 0.2), 0.85);
        ctx.fill();
        ctx.lineWidth = Math.max(1, size * 0.012);
        ctx.strokeStyle = css(lighten(CH9_COLORS.septum, 0.45), 0.8);
        ctx.stroke();
      }
    }
    // блик сверху
    ctx.beginPath();
    ctx.moveTo(-L / 2 + T * 0.5, -T * 0.32);
    ctx.lineTo(L / 2 - T * 0.5, -T * 0.32);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, size * 0.025);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();
    ctx.restore();
  }));
  return artImage(scene, key, box);
}
