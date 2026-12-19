import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { COLORS } from '../theme';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 10 «Печень» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter10-build-2026-12-20.md`):
 * вид «Резистентная» (слоистая оболочка: слоёв столько, сколько раз её вид уже «привык» к башне), мини-босс «Панцирь» (Резистентная),
 * мини-босс «Хамелеон» (Мутант), финальный босс «Перевёртыш», препятствие «желчный проток» (зона «кислота» по-печёночному).
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Резистентная — серо-голубая (контент-план, п. 2: цвет её мини-босса), слоистая оболочка; Панцирь — тот же цвет темнее, пластины-чешуи внахлёст;
 * Хамелеон — переливчатый, пятна трёх цветов (как у Мутанта, крупнее); Перевёртыш — тело из двух половин (печёночно-бурая и желчно-зелёная), по шву — две встречные стрелки.
 */
export const CH10_COLORS = {
  resistant: { body: 0x9fb4c8, shell: 0x3e5468, sign: 0xe2ecf6 } as BodyColors,
  shell: { body: 0x7f97ae, shell: 0x2c3e52, sign: 0xd4e2f0 } as BodyColors,
  chameleon: { body: 0x8a7ad8, shell: 0x3a2a78, sign: 0xf0e8ff } as BodyColors,
  turncoat: { body: 0xb0623a, shell: 0x4a1e0c, sign: 0xffe0c8 } as BodyColors,
  /** Вторая половина Перевёртыша (желчно-зелёная). */
  turncoatB: { body: 0x7aa04a, shell: 0x2a4414, sign: 0xeaffd0 } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  shellRing: 0xb8d0e8,
  chameleonRing: 0xd8a8ff,
  turncoatRing: 0xf0a060,
  /** Желчный проток: оливково-зелёная желчь. */
  bile: 0x9cb83a,
  bileDark: 0x3e5214,
};

/** Радиус вида «Резистентная», пикселей мира (средний вид, как Следопыт). */
export const RESISTANT_RADIUS = 24;

/** Наибольшее число слоёв оболочки на рисунке (0 — ещё не привыкла, 3 — привыкла до предела). */
export const RESIST_LAYERS_MAX = 3;

/** Слои оболочки: n светлых колец-«наслоений» снаружи тела (каждое — со своей тенью), по краю — мелкие зазубрины среза. */
function layers(ctx: Ctx, r: number, col: BodyColors, n: number): void {
  for (let i = n; i >= 1; i--) {
    const rr = r * (1 + i * 0.13);
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.35)';
    ctx.shadowBlur = r * 0.12;
    ctx.shadowOffsetY = r * 0.05;
    circle(ctx, 0, 0, rr);
    const g = ctx.createRadialGradient(-rr * 0.35, -rr * 0.4, rr * 0.2, 0, 0, rr);
    g.addColorStop(0, css(lighten(col.sign, 0.1), 0.85));
    g.addColorStop(0.7, css(lighten(col.body, 0.15), 0.85));
    g.addColorStop(1, css(darken(col.body, 0.25), 0.9));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.strokeStyle = css(col.shell, 0.85);
    circle(ctx, 0, 0, rr);
    ctx.stroke();
  }
}

/** Знак Резистентной на теле: три вложенные дуги-«щитка» (слоистость), открытые вниз-вправо. */
function strata(ctx: Ctx, r: number, col: BodyColors, k = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [rr, w] of [[0.62, 1], [0.44, 0.85], [0.26, 0.7]] as [number, number][]) {
    ctx.beginPath();
    ctx.arc(-r * 0.05, -r * 0.02, r * rr * k, Math.PI * 0.75, Math.PI * 1.95);
    ctx.lineWidth = Math.max(2, r * 0.11 * w) * 1.7;
    ctx.strokeStyle = css(col.shell, 0.45);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.4, r * 0.11 * w);
    ctx.strokeStyle = css(col.sign, 0.95);
    ctx.stroke();
  }
  ctx.restore();
}

/** Пластины Панциря: кольцо из n чешуй внахлёст по краю тела. */
function plates(ctx: Ctx, r: number, col: BodyColors, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(r * 0.98, 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.2, r * 0.3, 0, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(-r * 0.2, -r * 0.3, r * 0.2, r * 0.3);
    g.addColorStop(0, css(lighten(col.body, 0.35)));
    g.addColorStop(1, css(darken(col.body, 0.3)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, r * 0.04);
    ctx.strokeStyle = css(col.shell);
    ctx.stroke();
    ctx.restore();
  }
}

/** Пятна Хамелеона: три цвета Мутанта, крупнее и с размытым краем (переливы). */
function chameleonSpots(ctx: Ctx, r: number): void {
  const spots: [number, number, number, number][] = [
    [-0.34, -0.14, 0.3, COLORS.mutantA],
    [0.3, -0.32, 0.26, COLORS.mutantB],
    [0.3, 0.3, 0.3, COLORS.mutantC],
    [-0.24, 0.4, 0.22, COLORS.mutantB],
    [0.02, 0.02, 0.18, COLORS.mutantA],
  ];
  for (const [x, y, k, c] of spots) {
    const g = ctx.createRadialGradient(x * r, y * r, 0, x * r, y * r, k * r);
    g.addColorStop(0, css(lighten(c, 0.2), 0.95));
    g.addColorStop(0.7, css(c, 0.8));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    circle(ctx, x * r, y * r, k * r);
    ctx.fill();
  }
}

/** Тело Перевёртыша: две половины разных цветов (шов по диагонали) и две встречные дуги-стрелки по шву. */
function turncoatBody(ctx: Ctx, d: number, r: number, sw: number): void {
  roundBody(ctx, d, r, sw, CH10_COLORS.turncoat, false, false);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-r * 1.2, r * 1.2);
  ctx.lineTo(r * 1.2, -r * 1.2);
  ctx.lineTo(r * 1.2, r * 1.2);
  ctx.closePath();
  ctx.clip();
  roundBody(ctx, d, r, sw, CH10_COLORS.turncoatB, false, false);
  ctx.restore();
  // шов
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-r * 0.7, r * 0.7);
  ctx.lineTo(r * 0.7, -r * 0.7);
  ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.strokeStyle = css(0x2a1206, 0.8);
  ctx.stroke();
  ctx.restore();
  // две встречные стрелки (смена: «к чему привык — меняется»)
  for (const s of [1, -1]) {
    ctx.save();
    ctx.rotate(s > 0 ? 0 : Math.PI);
    const col = s > 0 ? CH10_COLORS.turncoat : CH10_COLORS.turncoatB;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, Math.PI * 0.95, Math.PI * 1.6);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, r * 0.12) * 1.6;
    ctx.strokeStyle = css(col.shell, 0.5);
    ctx.stroke();
    ctx.lineWidth = Math.max(3, r * 0.12);
    ctx.strokeStyle = css(col.sign, 0.95);
    ctx.stroke();
    const a = Math.PI * 1.6;
    const tx = Math.cos(a) * r * 0.5;
    const ty = Math.sin(a) * r * 0.5;
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r * 0.2, 0);
    ctx.lineTo(-r * 0.06, -r * 0.16);
    ctx.lineTo(-r * 0.06, r * 0.16);
    ctx.closePath();
    ctx.fillStyle = css(col.sign, 0.95);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.strokeStyle = css(col.shell, 0.6);
    ctx.stroke();
    ctx.restore();
  }
  // блик сверху слева (общий)
  const shine = ctx.createRadialGradient(-r * 0.36, -r * 0.42, 0, -r * 0.36, -r * 0.42, r * 0.3);
  shine.addColorStop(0, 'rgba(255,255,255,0.6)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  circle(ctx, -r * 0.36, -r * 0.42, r * 0.3);
  ctx.fill();
}

export type Ch10Body = 'resistant' | 'shell' | 'chameleon' | 'turncoat';

/** Сколько места вокруг тела нужно под слои и пластины (доля радиуса). */
function reach(which: Ch10Body, layersN: number): number {
  if (which === 'resistant') return 1 + layersN * 0.13 + 0.15;
  if (which === 'shell') return 1.35;
  return 1.15;
}

/** Тело главы 10 на холсте (центр — 0, 0); layersN — слои оболочки Резистентной и Панциря (0…RESIST_LAYERS_MAX). */
export function drawCh10Body(ctx: Ctx, d: number, which: Ch10Body, r: number, sw: number, layersN = 0): void {
  ctx.lineJoin = 'round';
  if (which === 'turncoat') {
    turncoatBody(ctx, d, r, sw);
    return;
  }
  const col = CH10_COLORS[which];
  if (which === 'resistant') layers(ctx, r, col, layersN);
  if (which === 'shell') {
    layers(ctx, r, col, Math.min(1, layersN));
    plates(ctx, r, col, 10);
  }
  roundBody(ctx, d, r, sw, col, false, which !== 'chameleon');
  if (which === 'chameleon') {
    chameleonSpots(ctx, r);
    const shine = ctx.createRadialGradient(-r * 0.36, -r * 0.42, 0, -r * 0.36, -r * 0.42, r * 0.3);
    shine.addColorStop(0, 'rgba(255,255,255,0.55)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    circle(ctx, -r * 0.36, -r * 0.42, r * 0.3);
    ctx.fill();
  } else strata(ctx, r, col, which === 'shell' ? 0.85 : 1);
}

/** Рамка тела радиуса r с запасом под тень, слои и пластины. */
function bodyBox(which: Ch10Body, r: number, layersN: number): ArtBox {
  return squareBox(r * reach(which, layersN) + 12);
}

/** Картинка тела главы 10; sw — толщина оболочки; layersN — слои (Резистентная: сколько раз её вид привык к башне). */
export function ch10BodyImage(scene: Phaser.Scene, which: Ch10Body, r: number, sw = r * 0.2, layersN = 0): Phaser.GameObjects.Image {
  const box = bodyBox(which, r, layersN);
  const key = bakeCanvasArt(scene, `ch10-${which}-${Math.round(r)}-${Math.round(sw)}-${layersN}`, box, (ctx, d) => drawCh10Body(ctx, d, which, r, sw, layersN));
  return artImage(scene, key, box);
}

/** Клетка зоны «желчный проток» (действует как «кислота»; поверх дорожки, под бактериями): оливково-зелёные потёки желчи и пузырьки. size — сторона клетки. */
export function bileTileImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 2);
  const key = bakeCanvasArt(scene, `ch10-bile-${Math.round(size)}`, box, (ctx) => {
    const h = size / 2;
    ctx.fillStyle = css(CH10_COLORS.bile, 0.16);
    ctx.fillRect(-h, -h, size, size);
    // потёки: три волнистые полосы по клетке
    ctx.lineCap = 'round';
    for (const [y, a] of [[-0.26, 0.3], [0.02, 0.38], [0.28, 0.3]] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo(-h * 0.9, y * size);
      ctx.bezierCurveTo(-h * 0.3, (y - 0.08) * size, h * 0.3, (y + 0.08) * size, h * 0.9, y * size);
      ctx.lineWidth = size * 0.09;
      ctx.strokeStyle = css(CH10_COLORS.bile, a);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.2, size * 0.015);
      ctx.strokeStyle = css(CH10_COLORS.bileDark, 0.4);
      ctx.stroke();
    }
    for (const [x, y, k] of [[-0.2, -0.12, 0.045], [0.26, 0.16, 0.04], [-0.3, 0.2, 0.035], [0.1, -0.3, 0.03], [0.32, -0.18, 0.03]] as [number, number, number][]) {
      circle(ctx, x * size, y * size, k * size);
      ctx.fillStyle = css(lighten(CH10_COLORS.bile, 0.45), 0.85);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = css(CH10_COLORS.bileDark, 0.6);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}
