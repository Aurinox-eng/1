import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';

/**
 * Кнопки и панели экранов в языке древа «Атом»: тёмно-синяя заливка чуть светлее сверху, ясный обод и мягкий свет вокруг него. Рисуются один раз в картинку; размеры — пиксели экрана игры.
 */

/** Главное действие (зелёная), второе по важности (синяя с золотым ободом), обычная, недоступная и необратимая (красная). */
export type Tone = 'go' | 'main' | 'calm' | 'off' | 'stop';
const TONES: Record<Tone, { top: string; bottom: string; rim: string; glow: string }> = {
  go: { top: '#2f9a58', bottom: '#1c6f3f', rim: '#5dff9a', glow: 'rgba(93,255,154,0.38)' },
  main: { top: '#2d66b4', bottom: '#1b4584', rim: '#ffd84d', glow: 'rgba(255,216,77,0.32)' },
  calm: { top: '#263a70', bottom: '#182650', rim: '#6f9de6', glow: 'rgba(111,157,230,0.22)' },
  off: { top: '#1c2848', bottom: '#151e38', rim: '#40527f', glow: 'rgba(0,0,0,0)' },
  stop: { top: '#a33a44', bottom: '#74212c', rim: '#ff8b8b', glow: 'rgba(255,120,120,0.3)' },
};
/** Затемнение под окнами: того же цвета, что страница по сторонам игры, — края экрана не видны и на телефоне. */
export const SHADE = { color: 0x091129, alpha: 0.88 };
/** Запас картинки под свет обода и тень. */
const SPILL = 14;

function plate(ctx: CanvasRenderingContext2D, d: number, w: number, h: number, r: number, look: { top: string; bottom: string; rim: string; glow: string }, line: number): void {
  const shape = (inset: number): void => {
    ctx.beginPath();
    ctx.roundRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, Math.max(2, r - inset));
  };
  ctx.save();
  ctx.shadowColor = 'rgba(3,8,24,0.6)';
  ctx.shadowBlur = 9 * d;
  ctx.shadowOffsetY = 3 * d;
  ctx.fillStyle = look.bottom;
  shape(1);
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, look.top);
  g.addColorStop(1, look.bottom);
  ctx.fillStyle = g;
  shape(0);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = look.glow;
  ctx.shadowBlur = 10 * d;
  ctx.lineWidth = line;
  ctx.strokeStyle = look.rim;
  shape(line / 2);
  ctx.stroke();
  ctx.restore();
  // тонкая вторая линия — как второй обод узла
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  shape(line + 3);
  ctx.stroke();
}

/** Кнопка с центром в `r`: только картинка, надпись и касание — у вызывающего. */
export function buttonImage(scene: Phaser.Scene, r: { x: number; y: number; w: number; h: number }, tone: Tone): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -r.w / 2 - SPILL, y: -r.h / 2 - SPILL, w: r.w + SPILL * 2, h: r.h + SPILL * 2 };
  const key = bakeCanvasArt(scene, `skin-${tone}-${r.w}x${r.h}`, box, (ctx, d) => plate(ctx, d, r.w, r.h, Math.min(18, r.h * 0.3), TONES[tone], r.h > 60 ? 3.5 : 3), 1);
  return artImage(scene, key, box).setPosition(r.x, r.y);
}

/** Панель: левый верхний угол и размер. */
export function panelImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2 - SPILL, y: -h / 2 - SPILL, w: w + SPILL * 2, h: h + SPILL * 2 };
  const key = bakeCanvasArt(scene, `skin-panel-${w}x${h}`, box, (ctx, d) => plate(ctx, d, w, h, 18, { top: '#172c62', bottom: '#0e1c45', rim: '#4f80d4', glow: 'rgba(91,143,232,0.25)' }, 3), 1);
  return artImage(scene, key, box).setPosition(x + w / 2, y + h / 2);
}

/** Пластина ряда в списке (Альманах) с центром в 0, 0: тонкий обод, без свечения. */
export function rowImage(scene: Phaser.Scene, w: number, h: number, open: boolean): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2, y: -h / 2, w, h };
  const key = bakeCanvasArt(scene, `skin-row-${w}x${h}-${open ? 1 : 0}`, box, (ctx) => {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, open ? '#182e66' : '#111d40');
    g.addColorStop(1, open ? '#10204b' : '#0d1733');
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 14);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = open ? '#4a78c8' : '#2c4680';
    ctx.stroke();
  }, 1);
  return artImage(scene, key, box);
}
