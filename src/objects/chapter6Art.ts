import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 6 «Желудок» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter6-build-2026-12-15.md`):
 * вид «Таран», мини-боссы «Бульдозер» (Таран) и «Ядовитое облако» (Токсин), финальный босс «Кислотник», пищевой комок и зона «кислота».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 * Бактерии идут справа налево: «лоб» Тарана и Бульдозера — слева, шлейф Ядовитого облака — справа.
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Таран — серо-бурый с толстой светлой пластиной-лбом спереди; Бульдозер — ржавый, лоб шире и стальной, с заклёпками;
 * Ядовитое облако — болотное, со шлейфом пузырей сзади; Кислотник — кислотно-жёлто-зелёный, с разъеденными ямками и каплями кислоты по краю.
 */
export const CH6_COLORS = {
  ram: { body: 0xb98d6c, shell: 0x5c3d2a, sign: 0xe2cfb4 } as BodyColors,
  bulldozer: { body: 0xc4652e, shell: 0x5e2a10, sign: 0xa7b1bc } as BodyColors,
  toxicCloud: { body: 0x6f8c38, shell: 0x2e4212, sign: 0xbfe878 } as BodyColors,
  acidifier: { body: 0xc9d23e, shell: 0x5b5c12, sign: 0xf2ff7a } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  bulldozerRing: 0xff8a3c,
  toxicCloudRing: 0x9fe05a,
  acidifierRing: 0xe8ff4a,
  /** Пищевой комок: бежевый, полупрозрачный, с крошками. */
  bolus: 0xd9b98a,
  bolusDark: 0x8a6a40,
  /** Кислота: жёлто-зелёные полупрозрачные пятна с пузырьками поверх дорожки. */
  acid: 0xc8e83a,
  acidDark: 0x5e7a10,
};

/** Радиус вида «Таран», пикселей мира (крупнее кокка: 26). Мини-босс крупнее в `bossRules.scale` раз. */
export const RAM_RADIUS = 26;

/** Пластина-лоб спереди (слева): широкая выпуклая дуга; wide — у Бульдозера шире и с заклёпками. */
function ramPlate(ctx: Ctx, r: number, col: BodyColors, wide: boolean): void {
  const a = wide ? 1.15 : 1.0;
  const th = r * (wide ? 0.36 : 0.34);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r + th * 0.35, Math.PI - a, Math.PI + a);
  ctx.arc(0, 0, r - th * 0.65, Math.PI + a, Math.PI - a, true);
  ctx.closePath();
  const g = ctx.createLinearGradient(-r, -r, -r * 0.4, r);
  g.addColorStop(0, css(lighten(col.sign, 0.4)));
  g.addColorStop(0.5, css(col.sign));
  g.addColorStop(1, css(darken(col.sign, 0.3)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.strokeStyle = css(darken(col.sign, 0.6));
  ctx.stroke();
  // поперечные насечки на лбу (знак удара)
  ctx.lineWidth = Math.max(1.2, r * 0.035);
  ctx.strokeStyle = css(darken(col.sign, 0.45), 0.8);
  for (let i = -2; i <= 2; i++) {
    const t = Math.PI + (i / 2.6) * a;
    ctx.beginPath();
    ctx.moveTo(Math.cos(t) * (r - th * 0.5), Math.sin(t) * (r - th * 0.5));
    ctx.lineTo(Math.cos(t) * (r + th * 0.2), Math.sin(t) * (r + th * 0.2));
    ctx.stroke();
  }
  if (wide) {
    ctx.fillStyle = css(darken(col.sign, 0.55));
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const t = Math.PI + (i / 2.2) * a;
      circle(ctx, Math.cos(t) * (r - th * 0.15), Math.sin(t) * (r - th * 0.15), r * 0.045);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Шлейф пузырей сзади (справа) — знак Ядовитого облака. */
function bubbleTrail(ctx: Ctx, r: number, col: BodyColors): void {
  const bubbles: [number, number, number][] = [[1.1, -0.25, 0.19], [1.3, 0.18, 0.15], [1.45, -0.08, 0.1], [1.02, 0.45, 0.12], [1.42, 0.38, 0.08], [1.22, -0.58, 0.09]]; // в рамке тела вида (r + 18 px)
  for (const [x, y, k] of bubbles) {
    const R = r * k;
    const g = ctx.createRadialGradient(x * r - R * 0.35, y * r - R * 0.35, 0, x * r, y * r, R);
    g.addColorStop(0, css(lighten(col.sign, 0.5), 0.9));
    g.addColorStop(1, css(col.sign, 0.55));
    ctx.fillStyle = g;
    circle(ctx, x * r, y * r, R);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.025);
    ctx.strokeStyle = css(darken(col.shell, 0.2), 0.7);
    ctx.stroke();
  }
}

/** Кислотник: разъеденные ямки на теле и капли кислоты по нижнему краю. */
function acidMarks(ctx: Ctx, r: number, col: BodyColors): void {
  for (const [x, y, k] of [[-0.35, 0.38, 0.15], [0.12, 0.5, 0.1], [0.45, 0.18, 0.12], [-0.05, 0.12, 0.07], [0.3, -0.3, 0.06], [-0.48, -0.05, 0.07]] as [number, number, number][]) {
    const g = ctx.createRadialGradient(x * r + r * k * 0.3, y * r + r * k * 0.3, 0, x * r, y * r, r * k);
    g.addColorStop(0, css(darken(col.shell, 0.4)));
    g.addColorStop(1, css(darken(col.body, 0.2), 0.9));
    ctx.fillStyle = g;
    circle(ctx, x * r, y * r, r * k);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.025);
    ctx.strokeStyle = css(lighten(col.sign, 0.3), 0.8);
    ctx.stroke();
  }
  for (const [a, k] of [[0.6, 0.16], [1.2, 0.2], [1.9, 0.17], [2.5, 0.14]] as [number, number][]) {
    const x = Math.cos(a) * r * 0.98;
    const y = Math.sin(a) * r * 0.98;
    const R = r * k;
    ctx.beginPath();
    ctx.moveTo(x, y - R * 0.2);
    ctx.bezierCurveTo(x + R * 0.8, y + R * 0.4, x + R * 0.5, y + R * 1.3, x, y + R * 1.35);
    ctx.bezierCurveTo(x - R * 0.5, y + R * 1.3, x - R * 0.8, y + R * 0.4, x, y - R * 0.2);
    const g = ctx.createLinearGradient(x, y, x, y + R * 1.3);
    g.addColorStop(0, css(lighten(col.sign, 0.35)));
    g.addColorStop(1, css(col.sign));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.strokeStyle = css(darken(col.sign, 0.55));
    ctx.stroke();
  }
}

export type Ch6Body = 'ram' | 'bulldozer' | 'toxicCloud' | 'acidifier';

/** Тело главы 6 на холсте (центр — 0, 0). */
export function drawCh6Body(ctx: Ctx, d: number, which: Ch6Body, r: number, sw: number): void {
  const col = CH6_COLORS[which];
  ctx.lineJoin = 'round';
  if (which === 'toxicCloud') bubbleTrail(ctx, r, col);
  roundBody(ctx, d, r, sw, col, false, false);
  if (which === 'ram' || which === 'bulldozer') {
    ramPlate(ctx, r, col, which === 'bulldozer');
    return;
  }
  if (which === 'toxicCloud') {
    ctx.fillStyle = css(darken(col.body, 0.35), 0.75);
    for (const [x, y, k] of [[-0.3, 0.25, 0.14], [0.25, -0.15, 0.1], [0.1, 0.42, 0.08]] as [number, number, number][]) {
      circle(ctx, x * r, y * r, r * k);
      ctx.fill();
    }
    return;
  }
  acidMarks(ctx, r, col);
}

/** Рамка тела радиуса r с запасом под шлейф, капли и тень. */
function bodyBox(r: number): ArtBox {
  return squareBox(r * 1.95 + 14);
}

/** Картинка тела главы 6: вид (`ram`), мини-боссы (`bulldozer`, `toxicCloud`), босс (`acidifier`); sw — толщина оболочки. */
export function ch6BodyImage(scene: Phaser.Scene, which: Ch6Body, r: number, sw = r * 0.22): Phaser.GameObjects.Image {
  const box = bodyBox(r);
  const key = bakeCanvasArt(scene, `ch6-${which}-${r}-${Math.round(sw)}`, box, (ctx, d) => drawCh6Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/**
 * Пищевой комок: бугристый бежевый ком с крошками, полупрозрачный (сквозь него видны клетки и башни — постройку и тапы не загораживает).
 * r — радиус, пикселей мира.
 */
export function bolusImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.25 + 8);
  const key = bakeCanvasArt(scene, `ch6-bolus-${Math.round(r)}`, box, (ctx, d) => {
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.35)';
    ctx.shadowBlur = r * 0.35 * d;
    ctx.shadowOffsetY = r * 0.18 * d;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const w = 1 + 0.09 * Math.sin(a * 5 + 0.7) + 0.06 * Math.sin(a * 9 + 2.1);
      const x = Math.cos(a) * r * w;
      const y = Math.sin(a) * r * 0.82 * w;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, css(lighten(CH6_COLORS.bolus, 0.45), 0.62));
    g.addColorStop(0.6, css(CH6_COLORS.bolus, 0.55));
    g.addColorStop(1, css(darken(CH6_COLORS.bolus, 0.2), 0.5));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = Math.max(2, r * 0.035);
    ctx.strokeStyle = css(CH6_COLORS.bolusDark, 0.7);
    ctx.stroke();
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const q = Math.sqrt(rnd()) * 0.75;
      ctx.fillStyle = css(i % 3 === 0 ? 0x9cc46a : CH6_COLORS.bolusDark, 0.55);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * q, Math.sin(a) * r * 0.8 * q, r * (0.05 + rnd() * 0.05), r * (0.03 + rnd() * 0.03), rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return artImage(scene, key, box);
}

/** Клетка зоны «кислота» (поверх дорожки, под бактериями): жёлто-зелёные пятна и пузырьки. size — сторона клетки. */
export function acidTileImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 2);
  const key = bakeCanvasArt(scene, `ch6-acid-${Math.round(size)}`, box, (ctx) => {
    const h = size / 2;
    ctx.fillStyle = css(CH6_COLORS.acid, 0.14);
    ctx.fillRect(-h, -h, size, size);
    for (const [x, y, k] of [[-0.22, -0.12, 0.26], [0.2, 0.18, 0.22], [0.25, -0.28, 0.12], [-0.3, 0.3, 0.14]] as [number, number, number][]) {
      ctx.beginPath();
      ctx.ellipse(x * size, y * size, k * size, k * size * 0.7, 0.4, 0, Math.PI * 2);
      ctx.fillStyle = css(CH6_COLORS.acid, 0.3);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, size * 0.02);
      ctx.strokeStyle = css(CH6_COLORS.acidDark, 0.45);
      ctx.stroke();
    }
    for (const [x, y, k] of [[-0.15, -0.05, 0.05], [0.28, 0.22, 0.04], [-0.32, 0.25, 0.035], [0.05, 0.3, 0.03], [0.3, -0.3, 0.035]] as [number, number, number][]) {
      circle(ctx, x * size, y * size, k * size);
      ctx.fillStyle = css(lighten(CH6_COLORS.acid, 0.5), 0.8);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = css(CH6_COLORS.acidDark, 0.6);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}
