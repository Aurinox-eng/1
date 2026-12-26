import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { inLook } from '../look/battleArt';
import { glassButton, glassFlourish, glassPanel, glassRound } from '../look/glassUi';

/**
 * Кнопки, карточки и окна всех экранов: тёмное стекло в тонкой бронзовой раме с ромбами, как на старинном звёздном атласе. Рисуются один раз в картинку; размеры — пиксели экрана игры.
 */

/** Главное действие (зелёная), то же в бою (темнее: рядом поле, владелец просил тёмные цвета), важное (синяя в яркой раме), обычная, недоступная и опасная (красная). */
export type Tone = 'go' | 'wave' | 'main' | 'calm' | 'off' | 'stop';
interface Look {
  top: string;
  bottom: string;
  /** Металл рамы: блик, свет, тень. */
  metal: readonly [string, string, string];
  glow: string;
}
const TONES: Record<Tone, Look> = {
  go: { top: '#1f6d4c', bottom: '#0b3324', metal: ['#fff3c9', '#e9bd68', '#7d5220'], glow: 'rgba(255,196,96,0.32)' },
  wave: { top: '#174a38', bottom: '#08231b', metal: ['#e9d9a8', '#b8954f', '#5d421c'], glow: 'rgba(255,196,96,0.14)' },
  main: { top: '#2b4a86', bottom: '#101c3c', metal: ['#fff3c9', '#e9bd68', '#7d5220'], glow: 'rgba(255,196,96,0.24)' },
  calm: { top: '#1a2136', bottom: '#0a0d18', metal: ['#d8c79c', '#94804f', '#463a20'], glow: 'rgba(0,0,0,0)' },
  off: { top: '#11141d', bottom: '#0a0c12', metal: ['#5d5848', '#45402f', '#26231a'], glow: 'rgba(0,0,0,0)' },
  stop: { top: '#7e2a2c', bottom: '#35090d', metal: ['#ffe1c9', '#d98d63', '#6f2d1c'], glow: 'rgba(255,110,80,0.24)' },
};
const CARD: Look = { top: 'rgba(15,19,33,0.95)', bottom: 'rgba(6,8,15,0.95)', metal: ['#e6d3a2', '#9d8650', '#4a3c20'], glow: 'rgba(0,0,0,0)' };
/** Затемнение под окнами: цвет ночи. */
export const SHADE = { color: 0x04060c, alpha: 0.84 };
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

/** Кнопка с центром в `r`: только картинка, надпись и касание — у вызывающего; `gems` — ромбы по бокам (мешают надписи во всю ширину). */
export function buttonImage(scene: Phaser.Scene, r: { x: number; y: number; w: number; h: number }, tone: Tone, gems = true): Phaser.GameObjects.Image {
  if (inLook(scene)) return glassButton(scene, r, tone);
  const box: ArtBox = { x: -r.w / 2 - SPILL, y: -r.h / 2 - SPILL, w: r.w + SPILL * 2, h: r.h + SPILL * 2 };
  const look = TONES[tone];
  const key = bakeCanvasArt(scene, `skin-${tone}-${r.w}x${r.h}${gems ? '' : '-plain'}`, box, (c, d) => {
    plate(c, d, r.w, r.h, r.h * 0.2, look, r.h > 60 ? 2.6 : 2.2);
    if (gems) for (const side of [-1, 1]) rhomb(c, (side * r.w) / 2, 0, r.h > 60 ? 7 : 5.5, look.metal[tone === 'off' ? 1 : 0]);
  }, 1);
  return artImage(scene, key, box).setPosition(r.x, r.y);
}

/** Карточка: левый верхний угол и размер; `lines` — высоты разделителей с ромбом посередине, от верха. */
export function panelImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number, lines: number[] = []): Phaser.GameObjects.Image {
  if (inLook(scene)) return glassPanel(scene, x, y, w, h, lines);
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

/** Строка списка с серединой в начале координат: тонкая рама со срезанными углами; закрытая запись — тусклая. */
export function rowImage(scene: Phaser.Scene, w: number, h: number, open: boolean): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2 - 6, y: -h / 2 - 6, w: w + 12, h: h + 12 };
  const key = bakeCanvasArt(scene, `skin-row-${w}x${h}-${open ? 1 : 0}`, box, (c) => {
    const { metal } = open ? CARD : TONES.off;
    const fill = c.createLinearGradient(0, -h / 2, 0, h / 2);
    fill.addColorStop(0, open ? 'rgba(24,31,52,0.94)' : 'rgba(12,15,24,0.72)');
    fill.addColorStop(1, open ? 'rgba(10,13,24,0.94)' : 'rgba(8,10,16,0.72)');
    cutPath(c, w, h, 12, 0);
    c.fillStyle = fill;
    c.fill();
    const line = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    [metal[0], metal[1], metal[2], metal[1], metal[0]].forEach((color, i) => line.addColorStop(i / 4, color));
    c.strokeStyle = line;
    c.lineWidth = 1.6;
    c.globalAlpha = open ? 0.85 : 0.6;
    cutPath(c, w, h, 12, 0.8);
    c.stroke();
    c.globalAlpha = 1;
    if (open) for (const side of [-1, 1]) rhomb(c, (side * w) / 2, 0, 5, metal[0]);
  }, 1);
  return artImage(scene, key, box);
}

/** Круглая кнопка «−» и «+» с серединой в начале координат: стекло и рама обычной кнопки. */
export function roundImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  if (inLook(scene)) return glassRound(scene, r);
  const box = squareBox(r + 8);
  const key = bakeCanvasArt(scene, `skin-round-${r}`, box, (c) => {
    const { top, bottom, metal } = TONES.calm;
    const fill = c.createLinearGradient(0, -r, 0, r);
    fill.addColorStop(0, top);
    fill.addColorStop(1, bottom);
    const line = c.createLinearGradient(-r, -r, r, r);
    [metal[0], metal[1], metal[2], metal[1], metal[0]].forEach((color, i) => line.addColorStop(i / 4, color));
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = line;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r - 5, 0, Math.PI * 2);
    c.lineWidth = 1;
    c.globalAlpha = 0.5;
    c.strokeStyle = metal[1];
    c.stroke();
    c.globalAlpha = 1;
    for (const y of [-r, r]) rhomb(c, 0, y, 5, metal[0]);
  }, 1);
  return artImage(scene, key, box);
}

/** Росчерк у заголовка: ромб и гаснущая линия; `side` — в какую сторону от (x, y). */
export function flourish(scene: Phaser.Scene, x: number, y: number, side: number): Phaser.GameObjects.Image {
  if (inLook(scene)) return glassFlourish(scene, x, y, side);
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
