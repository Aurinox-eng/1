import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';

/**
 * Кнопки и карточка экрана «Улучшения»: тёмное стекло в тонкой бронзовой раме с ромбами, как на старинном звёздном атласе. Рисуются один раз в картинку; размеры — пиксели экрана игры.
 */

/** Главное действие (зелёная), обычная и недоступная. */
export type Tone = 'go' | 'calm' | 'off';
interface Look {
  top: string;
  bottom: string;
  /** Металл рамы: блик, свет, тень. */
  metal: readonly [string, string, string];
  glow: string;
}
const TONES: Record<Tone, Look> = {
  go: { top: '#1f6d4c', bottom: '#0b3324', metal: ['#fff3c9', '#e9bd68', '#7d5220'], glow: 'rgba(255,196,96,0.32)' },
  calm: { top: '#1a2136', bottom: '#0a0d18', metal: ['#d8c79c', '#94804f', '#463a20'], glow: 'rgba(0,0,0,0)' },
  off: { top: '#11141d', bottom: '#0a0c12', metal: ['#5d5848', '#45402f', '#26231a'], glow: 'rgba(0,0,0,0)' },
};
const CARD: Look = { top: 'rgba(15,19,33,0.95)', bottom: 'rgba(6,8,15,0.95)', metal: ['#e6d3a2', '#9d8650', '#4a3c20'], glow: 'rgba(0,0,0,0)' };
/** Запас картинки под свет, тень и ромбы рамы. */
const SPILL = 14;

/** Контур со срезанными углами: `cut` — катет среза. */
function cutPath(c: CanvasRenderingContext2D, w: number, h: number, cut: number, inset: number): void {
  const [x, y] = [w / 2 - inset, h / 2 - inset];
  const k = Math.max(0, cut - inset * 0.59);
  c.beginPath();
  for (const [px, py] of [[-x + k, -y], [x - k, -y], [x, -y + k], [x, y - k], [x - k, y], [-x + k, y], [-x, y - k], [-x, -y + k]]) c.lineTo(px, py);
  c.closePath();
}

function rhomb(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  c.beginPath();
  for (const [px, py] of [[0, -r], [r, 0], [0, r], [-r, 0]]) c.lineTo(x + px, y + py);
  c.closePath();
  c.fillStyle = '#07090f';
  c.fill();
  c.lineWidth = 1.4;
  c.strokeStyle = color;
  c.stroke();
}

function plate(c: CanvasRenderingContext2D, d: number, w: number, h: number, cut: number, look: Look, line: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.75)';
  c.shadowBlur = 10 * d;
  c.shadowOffsetY = 3 * d;
  c.fillStyle = '#05070c';
  cutPath(c, w, h, cut, 1);
  c.fill();
  c.restore();
  const fill = c.createLinearGradient(0, -h / 2, 0, h / 2);
  fill.addColorStop(0, look.top);
  fill.addColorStop(1, look.bottom);
  c.fillStyle = fill;
  cutPath(c, w, h, cut, 0);
  c.fill();
  const metal = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  look.metal.concat([look.metal[1], look.metal[0]]).forEach((color, i, all) => metal.addColorStop(i / (all.length - 1), color));
  c.save();
  c.shadowColor = look.glow;
  c.shadowBlur = 12 * d;
  c.lineWidth = line;
  c.strokeStyle = metal;
  cutPath(c, w, h, cut, line / 2);
  c.stroke();
  c.restore();
  c.lineWidth = 1;
  c.globalAlpha = 0.5;
  c.strokeStyle = look.metal[1];
  cutPath(c, w, h, cut, line + 3.5);
  c.stroke();
  c.globalAlpha = 1;
}

/** Кнопка с центром в `r`: только картинка, надпись и касание — у вызывающего. */
export function buttonImage(scene: Phaser.Scene, r: { x: number; y: number; w: number; h: number }, tone: Tone): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -r.w / 2 - SPILL, y: -r.h / 2 - SPILL, w: r.w + SPILL * 2, h: r.h + SPILL * 2 };
  const look = TONES[tone];
  const key = bakeCanvasArt(scene, `skin-${tone}-${r.w}x${r.h}`, box, (c, d) => {
    plate(c, d, r.w, r.h, r.h * 0.2, look, r.h > 60 ? 2.6 : 2.2);
    for (const side of [-1, 1]) rhomb(c, (side * r.w) / 2, 0, r.h > 60 ? 7 : 5.5, look.metal[tone === 'off' ? 1 : 0]);
  }, 1);
  return artImage(scene, key, box).setPosition(r.x, r.y);
}

/** Карточка: левый верхний угол и размер; `lines` — высоты разделителей с ромбом посередине, от верха. */
export function panelImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number, lines: number[] = []): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2 - SPILL, y: -h / 2 - SPILL, w: w + SPILL * 2, h: h + SPILL * 2 };
  const key = bakeCanvasArt(scene, `skin-card-${w}x${h}-${lines.join()}`, box, (c, d) => {
    plate(c, d, w, h, 20, CARD, 2.2);
    // углы: вторая уголком линия и ромб
    c.strokeStyle = CARD.metal[1];
    c.lineWidth = 1.3;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const [cx, cy] = [(sx * w) / 2, (sy * h) / 2];
        // внизу карточки стоит кнопка: там уголок короче
        const arm = sy < 0 ? 60 : 30;
        c.beginPath();
        c.moveTo(cx - sx * arm, cy - sy * 11);
        c.lineTo(cx - sx * 26, cy - sy * 11);
        c.lineTo(cx - sx * 11, cy - sy * 26);
        c.lineTo(cx - sx * 11, cy - sy * arm);
        c.stroke();
        rhomb(c, cx - sx * 10, cy - sy * 10, 5, CARD.metal[0]);
      }
    for (const at of lines) {
      const ly = at - h / 2;
      const fade = c.createLinearGradient(-w * 0.4, 0, w * 0.4, 0);
      for (const [k, alpha] of [[0, 0], [0.3, 0.8], [0.7, 0.8], [1, 0]]) fade.addColorStop(k, `rgba(190,162,98,${alpha})`);
      c.strokeStyle = fade;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-w * 0.4, ly);
      c.lineTo(w * 0.4, ly);
      c.stroke();
      rhomb(c, 0, ly, 5, CARD.metal[0]);
    }
  }, 1);
  return artImage(scene, key, box).setPosition(x + w / 2, y + h / 2);
}

/** Росчерк у заголовка: ромб и гаснущая линия; `side` — в какую сторону от (x, y). */
export function flourish(scene: Phaser.Scene, x: number, y: number, side: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -8, y: -10, w: 108, h: 20 };
  const key = bakeCanvasArt(scene, 'skin-flourish', box, (c) => {
    const fade = c.createLinearGradient(6, 0, 98, 0);
    fade.addColorStop(0, 'rgba(217,180,108,0.95)');
    fade.addColorStop(1, 'rgba(217,180,108,0)');
    c.fillStyle = fade;
    c.fillRect(6, -0.8, 92, 1.6);
    c.fillRect(14, -4.4, 40, 1);
    c.fillRect(14, 3.4, 40, 1);
    rhomb(c, 0, 0, 6, CARD.metal[0]);
  }, 1);
  return artImage(scene, key, box).setPosition(x, y).setFlipX(side < 0).setOrigin(side < 0 ? 1 - 8 / 108 : 8 / 108, 0.5);
}
