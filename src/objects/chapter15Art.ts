import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, wavyPath, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 15 «Мозг» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; состав — `docs/chapter15-build-2026-12-22.md`):
 * вид «Падальщик» (болотно-серый, рваная бахрома на спине), мини-босс «Стервятник» (серо-чёрный, «перья» по всему краю),
 * финальный босс «Разум» (извилины; в фазе глушения — разряды между узлами) и препятствие «извилина».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

export const CH15_COLORS = {
  scavenger: { body: 0x9aa07c, shell: 0x3c4030, sign: 0xd8dcb4 } as BodyColors,
  vulture: { body: 0x4c5060, shell: 0x181a24, sign: 0x9aa2b8 } as BodyColors,
  mind: { body: 0xe0a8c4, shell: 0x5c2c52, sign: 0xffe0f0 } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  vultureRing: 0xaab4d0,
  mindRing: 0xd88cff,
  /** Разряды Разума в фазе глушения и кольцо глушения. */
  spark: 0x9ff0ff,
  /** Кольцо «окреп»: появляется вокруг Падальщика, когда рядом погибла бактерия. */
  fed: 0xffb84a,
  gyrus: 0xd8a0b4,
  gyrusDark: 0x5a2c48,
};

/** Радиус вида «Падальщик», пикселей мира (средний вид, как Следопыт). */
export const SCAVENGER_RADIUS = 25;

export type Ch15Body = 'scavenger' | 'vulture' | 'mind' | 'mindCharged';

/** Перо или лоскут бахромы: от края тела наружу под углом a; len — вылет, w — половина ширины, tip — светлый конец. */
function feather(ctx: Ctx, r: number, a: number, len: number, w: number, col: BodyColors, tip: boolean): void {
  ctx.save();
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(r * 0.84, -w);
  ctx.quadraticCurveTo(r + len * 0.5, -w * 1.15, r + len, w * 0.5);
  ctx.quadraticCurveTo(r + len * 0.45, w * 1.1, r * 0.84, w);
  ctx.closePath();
  const g = ctx.createLinearGradient(r * 0.84, 0, r + len, 0);
  g.addColorStop(0, css(col.shell));
  g.addColorStop(0.6, css(lighten(col.shell, 0.2)));
  g.addColorStop(1, css(tip ? col.sign : lighten(col.shell, 0.35)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.035);
  ctx.strokeStyle = css(darken(col.shell, 0.45));
  ctx.stroke();
  // стержень пера
  ctx.beginPath();
  ctx.moveTo(r * 0.9, 0);
  ctx.quadraticCurveTo(r + len * 0.5, 0, r + len * 0.86, w * 0.4);
  ctx.lineWidth = Math.max(1, r * 0.025);
  ctx.strokeStyle = css(col.sign, 0.6);
  ctx.stroke();
  ctx.restore();
}

/** Борозды мозга внутри круга радиуса r: продольная щель и ветвящиеся извилины; линии не образуют пар и дуг, похожих на черты лица. */
function grooves(ctx: Ctx, r: number, color: number, alpha: number): void {
  const lines: number[][] = [
    [-0.72, -0.62, -0.3, -0.3, -0.62, 0.04, -0.22, 0.3],
    [-0.98, 0.16, -0.6, 0.34, -0.74, 0.62, -0.3, 0.66],
    [-0.34, -0.96, -0.1, -0.66, -0.3, -0.44, 0.02, -0.16],
    [0.36, -0.98, 0.24, -0.6, 0.58, -0.5, 0.36, -0.14],
    [0.92, -0.42, 0.62, -0.16, 0.86, 0.12, 0.44, 0.24],
    [0.94, 0.34, 0.58, 0.5, 0.7, 0.78, 0.24, 0.62],
    [-0.12, 0.98, 0.06, 0.7, -0.1, 0.48, 0.14, 0.2],
  ];
  ctx.strokeStyle = css(color, alpha);
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1, x2, y2, x3, y3] of lines) {
    ctx.beginPath();
    ctx.moveTo(x0 * r, y0 * r);
    ctx.bezierCurveTo(x1 * r, y1 * r, x2 * r, y2 * r, x3 * r, y3 * r);
    ctx.stroke();
  }
}

/** Разряд: ломаная между двумя точками со светлой серединой. */
function bolt(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const nx = -(y1 - y0) * 0.16;
  const ny = (x1 - x0) * 0.16;
  const at = (k: number, s: number): [number, number] => [x0 + (x1 - x0) * k + nx * s, y0 + (y1 - y0) * k + ny * s];
  for (const [width, color] of [[w * 2.2, css(CH15_COLORS.spark, 0.4)], [w, css(lighten(CH15_COLORS.spark, 0.6))]] as [number, string][]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(...at(0.3, 1));
    ctx.lineTo(...at(0.5, -0.8));
    ctx.lineTo(...at(0.75, 0.9));
    ctx.lineTo(x1, y1);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

/** Сколько места вокруг тела нужно под бахрому и разряды (доля радиуса). */
export function ch15Reach(which: Ch15Body): number {
  return which === 'scavenger' ? 1.4 : which === 'vulture' ? 1.5 : which === 'mind' ? 1.14 : 1.42;
}

/** Тело главы 15 на холсте (центр — 0, 0; ход — влево, спина — справа сверху). */
export function drawCh15Body(ctx: Ctx, d: number, which: Ch15Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (which === 'scavenger') {
    const col = CH15_COLORS.scavenger;
    // рваная бахрома только на спине: семь лоскутов разной длины
    [0.24, 0.34, 0.27, 0.38, 0.25, 0.33, 0.22].forEach((len, i) => feather(ctx, r, -1.7 + i * 0.36, r * len, r * 0.15, col, false));
    roundBody(ctx, d, r, sw, col, false, true);
    // знак — пятна тлена у нижнего края, не в ряд
    for (const [x, y, q] of [[0.1, 0.58, 0.13], [0.46, 0.4, 0.09], [-0.28, 0.6, 0.07]]) {
      circle(ctx, x * r, y * r, q * r);
      ctx.fillStyle = css(darken(col.body, 0.4), 0.75);
      ctx.fill();
    }
    return;
  }
  if (which === 'vulture') {
    const col = CH15_COLORS.vulture;
    for (let i = 0; i < 16; i++) feather(ctx, r, (i / 16) * Math.PI * 2 + 0.1, r * (i % 2 ? 0.3 : 0.44), r * 0.17, col, true);
    roundBody(ctx, d, r, sw, col, false, true);
    // второй ряд перьев — воротник у самого края тела
    for (let i = 0; i < 9; i++) feather(ctx, r * 0.84, -1.95 + i * 0.3, r * 0.2, r * 0.11, col, false);
    return;
  }
  const col = CH15_COLORS.mind;
  // волнистый контур вместо ровного круга: край извилин
  ctx.save();
  ctx.shadowColor = 'rgba(4,8,22,0.5)';
  ctx.shadowBlur = r * 0.3 * d;
  ctx.shadowOffsetY = r * 0.14 * d;
  wavyPath(ctx, r * 1.02, 11, 0.045, 0.6);
  ctx.fillStyle = css(col.shell);
  ctx.fill();
  ctx.restore();
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.38, r * 0.08, 0, 0, r * 1.05);
  body.addColorStop(0, css(lighten(col.body, 0.55)));
  body.addColorStop(0.45, css(col.body));
  body.addColorStop(1, css(darken(col.body, 0.34)));
  wavyPath(ctx, r - sw * 0.35, 11, 0.045, 0.6);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = Math.max(4, r * 0.13);
  grooves(ctx, r, darken(col.body, 0.36), 0.55);
  ctx.lineWidth = Math.max(1.8, r * 0.05);
  grooves(ctx, r, col.shell, 0.9);
  ctx.restore();
  if (which !== 'mindCharged') return;
  // фаза глушения: разряды по краю и наружу
  const pts: [number, number, number, number][] = [
    [0.7, -0.62, 1.16, -0.78], [0.98, 0.2, 1.36, 0.36], [0.4, 0.92, 0.62, 1.26], [-0.5, 0.86, -0.72, 1.2], [-1, 0.06, -1.38, -0.04], [-0.66, -0.76, -0.94, -1.08], [0.12, -1, 0.2, -1.38],
  ];
  for (const [x0, y0, x1, y1] of pts) bolt(ctx, x0 * r, y0 * r, x1 * r, y1 * r, Math.max(1.6, r * 0.045));
}

/** Картинка тела главы 15; sw — толщина оболочки. */
export function ch15BodyImage(scene: Phaser.Scene, which: Ch15Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = squareBox(r * ch15Reach(which) + 12);
  const key = bakeCanvasArt(scene, `ch15-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh15Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Кольцо «окреп» вокруг Падальщика, Стервятника и Разума: короткие штрихи наружу; r — радиус тела. */
export function fedRingImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.7 + 8);
  const key = bakeCanvasArt(scene, `ch15-fed-${Math.round(r)}`, box, (ctx) => {
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.strokeStyle = css(CH15_COLORS.fed, 0.95);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4);
      ctx.lineTo(Math.cos(a) * r * 1.54, Math.sin(a) * r * 1.54);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}

/** Препятствие «извилина» на cells клетках подряд: розовая складка мозга с бороздой; vertical — в столбец. */
export function gyrusImage(scene: Phaser.Scene, cells: number, size: number, tile: number, vertical = false): Phaser.GameObjects.Image {
  const w = size + (cells - 1) * tile;
  const box: ArtBox = { x: -w / 2 - 8, y: -size / 2 - 8, w: w + 16, h: size + 18 };
  const key = bakeCanvasArt(scene, `ch15-gyrus-${cells}-${Math.round(size)}`, box, dusky((ctx, d) => {
    const h = size * 0.42;
    const n = cells * 2;
    const step = w / n;
    const lobe = step * 0.56;
    // округлые складки: ряд кругов сверху и снизу и сплошная середина — без острых углов (зубчатый край читался как зубы)
    const shape = (grow: number): void => {
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 2 - grow, -h * 0.6 - grow, w - 4 + grow * 2, h * 1.2 + grow * 2, h * 0.5);
      for (let i = 0; i < n; i++) {
        for (const side of [-1, 1]) {
          const x = -w / 2 + step * (i + 0.5);
          const y = side * (h - lobe * 0.92);
          ctx.moveTo(x + lobe * 0.92 + grow, y);
          ctx.arc(x, y, lobe * 0.92 + grow, 0, Math.PI * 2);
        }
      }
    };
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.5)';
    ctx.shadowBlur = size * 0.1 * d;
    ctx.shadowOffsetY = size * 0.05 * d;
    shape(Math.max(2, size * 0.035));
    ctx.fillStyle = css(CH15_COLORS.gyrusDark);
    ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, css(lighten(CH15_COLORS.gyrus, 0.4)));
    g.addColorStop(1, css(darken(CH15_COLORS.gyrus, 0.28)));
    shape(0);
    ctx.fillStyle = g;
    ctx.fill();
    // борозда змейкой и короткие отростки
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, size * 0.045);
    ctx.strokeStyle = css(CH15_COLORS.gyrusDark, 0.8);
    ctx.beginPath();
    // пологая волна вдоль складки и короткие отростки между буграми
    const waves = cells * 2;
    const len = w - h * 1.1;
    ctx.moveTo(-len / 2, h * 0.08);
    for (let i = 0; i < waves; i++) {
      const x0 = -len / 2 + (len / waves) * i;
      const bend = h * (i % 2 ? 0.5 : -0.5);
      ctx.bezierCurveTo(x0 + (len / waves) * 0.35, h * 0.08 + bend, x0 + (len / waves) * 0.65, h * 0.08 + bend, x0 + len / waves, h * 0.08);
    }
    for (let i = 1; i < n; i++) {
      const side = i % 2 ? -1 : 1;
      ctx.moveTo(-w / 2 + step * i, side * h * 0.92);
      ctx.lineTo(-w / 2 + step * i, side * h * 0.62);
    }
    ctx.stroke();
  }));
  const img = artImage(scene, key, box);
  if (vertical) img.setRotation(Math.PI / 2);
  return img;
}
