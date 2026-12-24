import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 12 «Лимфа» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8; состав — `docs/chapter12-build-2026-12-22.md`):
 * вид «Щитоносец» (золотистый, с тёмно-синим щитом), мини-босс «Бастион» (зубцы стены по кругу и щит крупнее), финальный босс «Цитадель»
 * (шестиугольная стена с башенками и щитом; в последней фазе — без стены, с трещинами), препятствие «лимфоузел» (боб с протоками, три ступени разрушения).
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

export const CH12_COLORS = {
  shielder: { body: 0xe8c860, shell: 0x2c3a72, sign: 0xfff4cc } as BodyColors,
  bastion: { body: 0xd2a43c, shell: 0x222c5c, sign: 0xfff0bc } as BodyColors,
  citadel: { body: 0xc08a34, shell: 0x1a2148, sign: 0xffe8a8 } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  bastionRing: 0xffdc7a,
  citadelRing: 0x8ea4ff,
  /** Кольцо ауры брони. */
  aura: 0x9cb0ff,
  /** Лимфоузел. */
  node: { body: 0xb9c98a, shell: 0x55662c, sign: 0xf2ffd0 } as BodyColors,
  dna: 0x7ef0ff,
};

/** Радиус вида «Щитоносец», пикселей мира (средний вид). */
export const SHIELDER_RADIUS = 23;

export type Ch12Body = 'shielder' | 'bastion' | 'citadel' | 'citadelBare';

/** Щит-герб с полосой и заклёпкой; s — половина ширины. */
function shield(ctx: Ctx, s: number, col: BodyColors): void {
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.85);
  ctx.quadraticCurveTo(0, -s * 1.2, s, -s * 0.85);
  ctx.lineTo(s * 0.95, s * 0.1);
  ctx.quadraticCurveTo(s * 0.8, s * 0.85, 0, s * 1.25);
  ctx.quadraticCurveTo(-s * 0.8, s * 0.85, -s * 0.95, s * 0.1);
  ctx.closePath();
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, css(lighten(col.shell, 0.55)));
  g.addColorStop(0.5, css(lighten(col.shell, 0.2)));
  g.addColorStop(1, css(col.shell));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.6, s * 0.2);
  ctx.strokeStyle = css(col.sign);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.72);
  ctx.lineTo(0, s * 0.8);
  ctx.moveTo(-s * 0.62, -s * 0.12);
  ctx.lineTo(s * 0.62, -s * 0.12);
  ctx.lineWidth = Math.max(1.4, s * 0.2);
  ctx.stroke();
}

/** Зубцы крепостной стены по кругу: n прямоугольных зубцов от радиуса r наружу на долю h. */
function battlements(ctx: Ctx, r: number, col: BodyColors, n: number, h: number): void {
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.rotate((i / n) * Math.PI * 2);
    const w = ((Math.PI * 2 * r) / n) * 0.52;
    ctx.beginPath();
    ctx.rect(-w / 2, -r * (1 + h), w, r * (h + 0.12));
    ctx.fillStyle = css(lighten(col.shell, 0.28));
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, r * 0.04);
    ctx.strokeStyle = css(darken(col.shell, 0.45));
    ctx.stroke();
    ctx.restore();
  }
}

function hexPath(ctx: Ctx, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Стена Цитадели: шестиугольник с кладкой и башенками на углах. */
function wall(ctx: Ctx, d: number, r: number, col: BodyColors): void {
  ctx.save();
  ctx.shadowColor = 'rgba(4,8,22,0.5)';
  ctx.shadowBlur = r * 0.25 * d;
  ctx.shadowOffsetY = r * 0.12 * d;
  hexPath(ctx, r * 1.12);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, css(lighten(col.shell, 0.5)));
  g.addColorStop(1, css(lighten(col.shell, 0.08)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  hexPath(ctx, r * 1.12);
  ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.strokeStyle = css(darken(col.shell, 0.45));
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    circle(ctx, Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, r * 0.19);
    ctx.fillStyle = css(lighten(col.shell, 0.4));
    ctx.fill();
    ctx.stroke();
    circle(ctx, Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, r * 0.08);
    ctx.fillStyle = css(col.sign);
    ctx.fill();
  }
}

/** Сколько места вокруг тела нужно под зубцы и башенки (доля радиуса). */
function reach(which: Ch12Body): number {
  return which === 'citadel' ? 1.34 : which === 'bastion' ? 1.22 : 1.05;
}

/** Тело главы 12 на холсте (центр — 0, 0). */
export function drawCh12Body(ctx: Ctx, d: number, which: Ch12Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const col = CH12_COLORS[which === 'citadelBare' ? 'citadel' : which];
  if (which === 'bastion') battlements(ctx, r, col, 10, 0.18);
  if (which === 'citadel') wall(ctx, d, r, col);
  const inner = which === 'citadel' ? r * 0.84 : r;
  roundBody(ctx, d, inner, which === 'citadel' ? sw * 0.7 : sw, col, false, true);
  if (which === 'citadelBare') {
    // стена сброшена: обломки кладки по краю и трещины, щита нет
    ctx.strokeStyle = css(darken(col.shell, 0.4));
    ctx.lineWidth = Math.max(2, r * 0.05);
    for (const [a, l] of [[-2.2, 0.55], [-0.6, 0.5], [0.7, 0.6], [2.3, 0.45]] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.lineTo(Math.cos(a + 0.18) * r * (0.8 - l * 0.4), Math.sin(a + 0.18) * r * (0.8 - l * 0.4));
      ctx.lineTo(Math.cos(a - 0.1) * r * (0.8 - l), Math.sin(a - 0.1) * r * (0.8 - l));
      ctx.stroke();
    }
    return;
  }
  shield(ctx, inner * (which === 'shielder' ? 0.46 : 0.5), col);
}

/** Рамка тела радиуса r с запасом под тень и зубцы. */
function bodyBox(which: Ch12Body, r: number): ArtBox {
  return squareBox(r * reach(which) + 12);
}

/** Картинка тела главы 12; sw — толщина оболочки. */
export function ch12BodyImage(scene: Phaser.Scene, which: Ch12Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = bodyBox(which, r);
  const key = bakeCanvasArt(scene, `ch12-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh12Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Кольцо ауры брони вокруг Щитоносца: тонкий пунктир радиуса r. */
export function armorAuraImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 6);
  const key = bakeCanvasArt(scene, `ch12-aura-${Math.round(r)}`, box, (ctx) => {
    circle(ctx, 0, 0, r);
    ctx.fillStyle = css(CH12_COLORS.aura, 0.06);
    ctx.fill();
    ctx.setLineDash([r * 0.12, r * 0.09]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = css(CH12_COLORS.aura, 0.55);
    ctx.stroke();
    ctx.setLineDash([]);
  });
  return artImage(scene, key, box);
}

/**
 * Лимфоузел (препятствие главы 12): крупный боб с тремя протоками и дольками внутри; stage — ступень разрушения (0 — целый, 1 — трещины, 2 — глубокие трещины и сколы);
 * capsule — внутри просвечивает капсула ДНК. size — поперечник, пикселей мира.
 */
export function lymphNodeImage(scene: Phaser.Scene, size: number, stage: 0 | 1 | 2, capsule: boolean): Phaser.GameObjects.Image {
  const r = size / 2;
  const box = squareBox(r * 1.35 + 10);
  const key = bakeCanvasArt(scene, `ch12-node-${Math.round(size)}-${stage}-${capsule ? 1 : 0}`, box, dusky((ctx, d) => {
    const col = CH12_COLORS.node;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // протоки
    for (const a of [-2.5, -1.2, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25);
      ctx.lineWidth = r * 0.3;
      ctx.strokeStyle = css(col.shell);
      ctx.stroke();
      ctx.lineWidth = r * 0.16;
      ctx.strokeStyle = css(lighten(col.body, 0.1));
      ctx.stroke();
    }
    // боб: выемка снизу
    const bean = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(-r * k, r * 0.1 * k);
      ctx.bezierCurveTo(-r * 1.05 * k, -r * 0.95 * k, r * 1.05 * k, -r * 0.95 * k, r * k, r * 0.1 * k);
      ctx.bezierCurveTo(r * 0.95 * k, r * 0.95 * k, r * 0.35 * k, r * 0.9 * k, r * 0.12 * k, r * 0.5 * k);
      ctx.bezierCurveTo(0, r * 0.38 * k, -r * 0.05 * k, r * 0.38 * k, -r * 0.14 * k, r * 0.5 * k);
      ctx.bezierCurveTo(-r * 0.4 * k, r * 0.92 * k, -r * 0.95 * k, r * 0.9 * k, -r * k, r * 0.1 * k);
      ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.5)';
    ctx.shadowBlur = r * 0.25 * d;
    ctx.shadowOffsetY = r * 0.12 * d;
    bean(1);
    ctx.fillStyle = css(col.shell);
    ctx.fill();
    ctx.restore();
    bean(0.88);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.08, 0, 0, r * 1.05);
    g.addColorStop(0, css(lighten(col.body, 0.45)));
    g.addColorStop(0.5, css(col.body));
    g.addColorStop(1, css(darken(col.body, 0.28)));
    ctx.fillStyle = g;
    ctx.fill();
    // дольки
    for (const [x, y, k] of [[-0.5, -0.08, 0.2], [-0.12, -0.32, 0.2], [0.32, -0.26, 0.19], [0.56, 0.12, 0.17], [-0.5, 0.36, 0.16]] as [number, number, number][]) {
      circle(ctx, x * r, y * r, k * r);
      ctx.fillStyle = css(darken(col.body, 0.22), 0.75);
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.03);
      ctx.strokeStyle = css(col.shell, 0.6);
      ctx.stroke();
    }
    if (capsule) {
      circle(ctx, r * 0.08, r * 0.08, r * 0.2);
      ctx.fillStyle = css(CH12_COLORS.dna, 0.85);
      ctx.fill();
      ctx.lineWidth = Math.max(1.6, r * 0.04);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    if (stage > 0) {
      const cracks: [number, number][][] = [[[-0.7, -0.35], [-0.35, -0.12], [-0.42, 0.2]], [[0.62, -0.4], [0.3, -0.05], [0.42, 0.35]]];
      if (stage > 1) cracks.push([[-0.1, -0.68], [0.05, -0.3], [-0.2, 0.05]], [[-0.8, 0.3], [-0.45, 0.5]], [[0.8, 0.35], [0.5, 0.6]]);
      ctx.strokeStyle = css(darken(col.shell, 0.5));
      ctx.lineWidth = Math.max(2, r * (stage > 1 ? 0.07 : 0.05));
      for (const line of cracks) {
        ctx.beginPath();
        line.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * r, y * r) : ctx.lineTo(x * r, y * r)));
        ctx.stroke();
      }
    }
  }));
  return artImage(scene, key, box);
}
