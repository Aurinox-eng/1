import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 8 «Мочевой пузырь» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter8-build-2026-12-17.md`):
 * вид «Подрывник», мини-боссы «Фугас» (Подрывник) и «Пиявка» (Паразит), финальный босс «Присосок», препятствие «камень».
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Подрывник — янтарный, по краю вздутия-пузыри (вот-вот лопнет); Фугас — красно-оранжевый, кольцо вздутий по всему краю;
 * Пиявка — коричневая, два щупальца-присоски; Присосок — сливово-фиолетовый, три щупальца-присоски и кольцо присосок по телу.
 */
export const CH8_COLORS = {
  popper: { body: 0xffbf4a, shell: 0x8a5410, sign: 0xfff0c4 } as BodyColors,
  fougasse: { body: 0xf2613a, shell: 0x6e1c08, sign: 0xffd2a8 } as BodyColors,
  leech: { body: 0x8a5a2e, shell: 0x3a2410, sign: 0xe0bf8a } as BodyColors,
  sucker: { body: 0xa4609e, shell: 0x45183f, sign: 0xf2c7ec } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  fougasseRing: 0xff7b47,
  leechRing: 0xc99a5c,
  suckerRing: 0xe07ad6,
  /** Камень на дорожке: желтовато-песочный, кристаллический. */
  stone: 0xd9c38a,
  stoneDark: 0x6b5a2e,
  /** Толчок Подрывника: кольцо волны. */
  blast: 0xffd27a,
};

/** Радиус вида «Подрывник», пикселей мира (средний вид, как Сливающаяся). */
export const POPPER_RADIUS = 26;

/** Вздутия по краю тела: n пузырей на радиусе r·k, размер s (доля r). */
function bulges(ctx: Ctx, r: number, col: BodyColors, n: number, k: number, s: number, phase = -0.6): void {
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * Math.PI * 2;
    const x = Math.cos(a) * r * k;
    const y = Math.sin(a) * r * k;
    const br = r * s * (i % 2 === 0 ? 1 : 0.8);
    const g = ctx.createRadialGradient(x - br * 0.35, y - br * 0.4, br * 0.1, x, y, br);
    g.addColorStop(0, css(lighten(col.sign, 0.2)));
    g.addColorStop(0.6, css(lighten(col.body, 0.25)));
    g.addColorStop(1, css(darken(col.body, 0.15)));
    ctx.fillStyle = g;
    circle(ctx, x, y, br);
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.035);
    ctx.strokeStyle = css(darken(col.shell, 0.2), 0.85);
    ctx.stroke();
    // тонкий светлый блик на пузыре
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    circle(ctx, x - br * 0.35, y - br * 0.35, br * 0.18);
    ctx.fill();
  }
}

/** Щупальце с присоской: из точки на краю тела (угол a) наружу на длину len, волной; присоска на конце. */
function sucker(ctx: Ctx, r: number, col: BodyColors, a: number, len: number, wave: number): void {
  const w = Math.max(3, r * 0.2);
  ctx.save();
  ctx.rotate(a);
  ctx.lineCap = 'round';
  ctx.lineWidth = w;
  ctx.strokeStyle = css(col.shell);
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const x = r * 0.8 + u * len;
    const y = Math.sin(u * Math.PI * 1.4) * wave * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.lineWidth = w * 0.45;
  ctx.strokeStyle = css(col.body, 0.9);
  ctx.stroke();
  const tx = r * 0.8 + len;
  const ty = Math.sin(Math.PI * 1.4) * wave * r;
  ctx.fillStyle = css(col.shell);
  circle(ctx, tx, ty, w * 1.25);
  ctx.fill();
  ctx.fillStyle = css(col.sign, 0.95);
  circle(ctx, tx, ty, w * 0.85);
  ctx.fill();
  ctx.fillStyle = css(darken(col.shell, 0.4));
  circle(ctx, tx, ty, w * 0.35);
  ctx.fill();
  ctx.restore();
}

/** Кольцо присосок по телу Присоска (вдоль края, светлые кружки с тёмным центром). */
function suckerRing(ctx: Ctx, r: number, col: BodyColors): void {
  for (let i = 0; i < 7; i++) {
    const a = -0.3 + (i / 7) * Math.PI * 2;
    const x = Math.cos(a) * r * 0.58;
    const y = Math.sin(a) * r * 0.58;
    ctx.fillStyle = css(col.sign, 0.85);
    circle(ctx, x, y, r * 0.1);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.02);
    ctx.strokeStyle = css(col.shell, 0.8);
    ctx.stroke();
    ctx.fillStyle = css(darken(col.shell, 0.3), 0.9);
    circle(ctx, x, y, r * 0.04);
    ctx.fill();
  }
}

export type Ch8Body = 'popper' | 'fougasse' | 'leech' | 'sucker';

/** Сколько места вокруг тела нужно под щупальца (доля радиуса). */
function reach(which: Ch8Body): number {
  return which === 'leech' ? 1.75 : which === 'sucker' ? 1.7 : 1.25;
}

/** Тело главы 8 на холсте (центр — 0, 0). */
export function drawCh8Body(ctx: Ctx, d: number, which: Ch8Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  const col = CH8_COLORS[which];
  if (which === 'leech') {
    sucker(ctx, r, col, 2.3, r * 1.0, 0.18);
    sucker(ctx, r, col, 0.85, r * 1.0, -0.18);
  }
  if (which === 'sucker') {
    for (const a of [Math.PI * 0.5, Math.PI * 0.5 + (Math.PI * 2) / 3, Math.PI * 0.5 - (Math.PI * 2) / 3]) sucker(ctx, r, col, a, r * 0.75, 0.15);
  }
  roundBody(ctx, d, r, sw, col, false, true);
  if (which === 'popper') bulges(ctx, r, col, 4, 0.72, 0.2);
  else if (which === 'fougasse') bulges(ctx, r, col, 9, 0.72, 0.17, -0.2);
  else if (which === 'sucker') suckerRing(ctx, r, col);
  else {
    // Пиявка: две светлые продольные полосы с пятнами (окраска пиявки), без «лица»
    ctx.save();
    circle(ctx, 0, 0, r - sw);
    ctx.clip();
    ctx.lineCap = 'round';
    for (const off of [-0.32, 0.32]) {
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const x = -r + u * 2 * r;
        const y = off * r + Math.sin(u * Math.PI * 2 + off * 4) * r * 0.06;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.strokeStyle = css(col.sign, 0.7);
      ctx.stroke();
    }
    ctx.fillStyle = css(darken(col.shell, 0.2), 0.7);
    for (const [x, y] of [[-0.5, 0], [-0.1, 0.05], [0.3, -0.03], [-0.3, 0.6], [0.2, 0.62], [-0.2, -0.62], [0.45, -0.55]] as [number, number][]) {
      circle(ctx, x * r, y * r, r * 0.06);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Рамка тела радиуса r с запасом под тень и щупальца. */
function bodyBox(which: Ch8Body, r: number): ArtBox {
  return squareBox(r * reach(which) + 12);
}

/** Картинка тела главы 8; sw — толщина оболочки. */
export function ch8BodyImage(scene: Phaser.Scene, which: Ch8Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = bodyBox(which, r);
  const key = bakeCanvasArt(scene, `ch8-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh8Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Кольцо толчка Подрывника (вспышка при гибели): радиус r. */
export function blastRingImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 6);
  const key = bakeCanvasArt(scene, `ch8-blast-${Math.round(r)}`, box, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    g.addColorStop(0, css(CH8_COLORS.blast, 0));
    g.addColorStop(0.75, css(CH8_COLORS.blast, 0.45));
    g.addColorStop(1, css(CH8_COLORS.blast, 0));
    ctx.fillStyle = g;
    circle(ctx, 0, 0, r);
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.05);
    ctx.strokeStyle = css(lighten(CH8_COLORS.blast, 0.3), 0.9);
    circle(ctx, 0, 0, r * 0.82);
    ctx.stroke();
  });
  return artImage(scene, key, box);
}

/**
 * Камень (разрушаемый, как налёт): закрывает cells клеток в ряд; песочно-жёлтые кристаллические глыбы; stage 0 — целый, 1 — в трещинах, 2 — почти разбит.
 * Внутри — монета (приз при разбитии), видна сквозь трещины на стадиях 1–2.
 */
export function stoneImage(scene: Phaser.Scene, cells: number, size: number, tile: number, stage: 0 | 1 | 2): Phaser.GameObjects.Image {
  const w = (cells - 1) * tile + size;
  const box: ArtBox = { x: -w / 2 - 6, y: -size / 2 - 6, w: w + 12, h: size + 12 };
  const key = bakeCanvasArt(scene, `ch8-stone-${cells}-${Math.round(size)}-${Math.round(tile)}-${stage}`, box, dusky((ctx, d) => {
    const h = size / 2;
    let seed = 7 + cells * 13;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let c = 0; c < cells; c++) {
      const cx = -w / 2 + h + c * tile;
      // глыба: неровный многоугольник с гранями
      const pts: [number, number][] = [];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.3;
        const rr = h * (0.78 + rnd() * 0.17);
        pts.push([cx + Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      ctx.save();
      ctx.shadowColor = 'rgba(4,8,22,0.5)';
      ctx.shadowBlur = size * 0.1 * d;
      ctx.shadowOffsetY = size * 0.05 * d;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      const g = ctx.createLinearGradient(cx - h, -h, cx + h, h);
      g.addColorStop(0, css(lighten(CH8_COLORS.stone, 0.35)));
      g.addColorStop(0.5, css(CH8_COLORS.stone));
      g.addColorStop(1, css(darken(CH8_COLORS.stone, 0.35)));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = Math.max(2, size * 0.03);
      ctx.strokeStyle = css(CH8_COLORS.stoneDark);
      ctx.stroke();
      // грани: линии от центра к трём вершинам
      ctx.lineWidth = Math.max(1, size * 0.015);
      ctx.strokeStyle = css(lighten(CH8_COLORS.stone, 0.5), 0.7);
      for (const i of [1, 4, 6]) {
        ctx.beginPath();
        ctx.moveTo(cx + h * 0.05, -h * 0.05);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
      // кристаллы-блёстки
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let k = 0; k < 3; k++) {
        const x = cx + (rnd() - 0.5) * h;
        const y = (rnd() - 0.5) * h;
        ctx.beginPath();
        ctx.moveTo(x, y - size * 0.04);
        ctx.lineTo(x + size * 0.015, y);
        ctx.lineTo(x, y + size * 0.04);
        ctx.lineTo(x - size * 0.015, y);
        ctx.closePath();
        ctx.fill();
      }
      if (stage > 0) {
        // монета-приз виднеется в трещине
        ctx.fillStyle = css(0xffd34d);
        circle(ctx, cx + h * 0.1, h * 0.1, size * (stage === 2 ? 0.14 : 0.09));
        ctx.fill();
        ctx.lineWidth = Math.max(1, size * 0.015);
        ctx.strokeStyle = css(0x8a6410);
        ctx.stroke();
        ctx.lineWidth = Math.max(1.5, size * 0.025);
        ctx.strokeStyle = css(darken(CH8_COLORS.stoneDark, 0.3));
        ctx.beginPath();
        ctx.moveTo(cx - h * 0.6, -h * 0.5);
        ctx.lineTo(cx - h * 0.1, -h * 0.05);
        ctx.lineTo(cx + h * 0.15, h * 0.5);
        if (stage === 2) {
          ctx.moveTo(cx + h * 0.6, -h * 0.55);
          ctx.lineTo(cx + h * 0.2, -h * 0.1);
          ctx.lineTo(cx - h * 0.4, h * 0.55);
        }
        ctx.stroke();
      }
    }
  }));
  return artImage(scene, key, box);
}
