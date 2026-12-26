import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { fillRounded, strokeRounded } from '../ui/rounded';
import type { Tone } from '../ui/skin';

/** Кнопки, окна и плашки нового образа: тёмное стекло и гель в тонкой золотой оправе, углы скруглены, как у капсулы. Рисуются один раз; размеры — пиксели экрана игры. */
interface Gel {
  top: string;
  bottom: string;
  /** Отсвет внизу кнопки: свет прошёл сквозь гель. */
  glow: string;
  rim: readonly [string, string, string];
  gloss: number;
}
const GOLD = ['#ffe9b8', '#d99a3e', '#6e4312'] as const;
const GELS: Record<Tone, Gel> = {
  go: { top: '#e8442a', bottom: '#8c1710', glow: 'rgba(255,150,60,0.75)', rim: GOLD, gloss: 0.42 },
  wave: { top: '#e8442a', bottom: '#8c1710', glow: 'rgba(255,150,60,0.75)', rim: GOLD, gloss: 0.42 },
  main: { top: '#2a56c4', bottom: '#0f1f5e', glow: 'rgba(90,170,255,0.6)', rim: GOLD, gloss: 0.36 },
  calm: { top: '#1c2750', bottom: '#0b1026', glow: 'rgba(90,130,255,0.22)', rim: ['#cdb98c', '#8a6f3e', '#41331a'], gloss: 0.2 },
  off: { top: '#1a2033', bottom: '#10141f', glow: 'rgba(0,0,0,0)', rim: ['#5c6172', '#424757', '#262a36'], gloss: 0.08 },
  stop: { top: '#8e1f33', bottom: '#3f0a18', glow: 'rgba(255,90,90,0.4)', rim: GOLD, gloss: 0.3 },
};
const SPILL = 16;
const DENSITY = 2;

function rounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function rimPaint(c: CanvasRenderingContext2D, w: number, h: number, [light, mid, dark]: readonly [string, string, string]): CanvasGradient {
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  for (const [at, color] of [[0, light], [0.28, mid], [0.5, dark], [0.72, mid], [1, light]] as const) g.addColorStop(at, color);
  return g;
}

/** Гелевая кнопка с серединой в начале координат. */
function paintGel(c: CanvasRenderingContext2D, d: number, w: number, h: number, gel: Gel, r: number): void {
  const rim = Math.max(2.4, h * 0.045);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.7)';
  c.shadowBlur = 12 * d;
  c.shadowOffsetY = 4 * d;
  c.fillStyle = '#04060f';
  rounded(c, -w / 2, -h / 2, w, h, r);
  c.fill();
  c.restore();
  c.fillStyle = rimPaint(c, w, h, gel.rim);
  rounded(c, -w / 2, -h / 2, w, h, r);
  c.fill();
  const [iw, ih, ir] = [w - rim * 2, h - rim * 2, Math.max(2, r - rim)];
  c.save();
  rounded(c, -iw / 2, -ih / 2, iw, ih, ir);
  c.clip();
  const body = c.createLinearGradient(0, -ih / 2, 0, ih / 2);
  body.addColorStop(0, gel.top);
  body.addColorStop(1, gel.bottom);
  c.fillStyle = body;
  c.fillRect(-iw / 2, -ih / 2, iw, ih);
  // свет, прошедший сквозь гель, собирается внизу
  c.save();
  c.translate(0, ih * 0.56);
  c.scale(1, (ih * 0.62) / (iw * 0.5));
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, iw * 0.5);
  glow.addColorStop(0, gel.glow);
  glow.addColorStop(1, gel.glow.replace(/[\d.]+\)$/, '0)'));
  c.fillStyle = glow;
  c.fillRect(-iw, -iw, iw * 2, iw * 2);
  c.restore();
  // тень оправы по краю
  c.lineWidth = 5;
  c.strokeStyle = 'rgba(0,0,0,0.28)';
  rounded(c, -iw / 2, -ih / 2, iw, ih, ir);
  c.stroke();
  // блик сверху
  const gloss = c.createLinearGradient(0, -ih / 2, 0, -ih * 0.04);
  gloss.addColorStop(0, `rgba(255,255,255,${gel.gloss})`);
  gloss.addColorStop(1, 'rgba(255,255,255,0.02)');
  c.fillStyle = gloss;
  rounded(c, -iw / 2 + 4, -ih / 2 + 3, iw - 8, ih * 0.42, Math.min(ir - 3, ih * 0.21));
  c.fill();
  c.restore();
}

export function glassButton(scene: Phaser.Scene, r: { x: number; y: number; w: number; h: number }, tone: Tone): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -r.w / 2 - SPILL, y: -r.h / 2 - SPILL, w: r.w + SPILL * 2, h: r.h + SPILL * 2 };
  const key = bakeCanvasArt(scene, `gel-${tone}-${r.w}x${r.h}`, box, (c, d) => paintGel(c, d, r.w, r.h, GELS[tone], Math.min(r.h * 0.36, 28)), DENSITY);
  return artImage(scene, key, box).setPosition(r.x, r.y);
}

export function glassRound(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + SPILL);
  return artImage(scene, bakeCanvasArt(scene, `gel-round-${r}`, box, (c, d) => paintGel(c, d, r * 2, r * 2, GELS.calm, r), DENSITY), box);
}

/** Окно: тёмное стекло, по верхнему краю — свет, оправа — тонкая золотая нить; `lines` — высоты разделителей от верха. */
export function glassPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, lines: number[] = []): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -w / 2 - 30, y: -h / 2 - 30, w: w + 60, h: h + 60 };
  const key = bakeCanvasArt(scene, `gel-window-${w}x${h}-${lines.join()}`, box, (c, d) => {
    const r = 30;
    c.save();
    c.shadowColor = 'rgba(60,110,255,0.35)';
    c.shadowBlur = 26 * d;
    c.fillStyle = '#060918';
    rounded(c, -w / 2, -h / 2, w, h, r);
    c.fill();
    c.restore();
    c.save();
    rounded(c, -w / 2, -h / 2, w, h, r);
    c.clip();
    const body = c.createLinearGradient(0, -h / 2, 0, h / 2);
    body.addColorStop(0, '#152046');
    body.addColorStop(0.45, '#0b1129');
    body.addColorStop(1, '#070a1a');
    c.fillStyle = body;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.save();
    c.translate(0, -h / 2);
    c.scale(1, 0.42);
    const top = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    top.addColorStop(0, 'rgba(255,176,90,0.26)');
    top.addColorStop(0.5, 'rgba(255,150,80,0.07)');
    top.addColorStop(1, 'rgba(255,150,80,0)');
    c.fillStyle = top;
    c.fillRect(-w / 2, -w / 2, w, w);
    c.restore();
    c.restore();
    c.lineWidth = 2.2;
    c.strokeStyle = rimPaint(c, w, h, GOLD);
    rounded(c, -w / 2 + 1.1, -h / 2 + 1.1, w - 2.2, h - 2.2, r - 1);
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(150,180,255,0.14)';
    rounded(c, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, r - 6);
    c.stroke();
    for (const at of lines) {
      const fade = c.createLinearGradient(-w * 0.42, 0, w * 0.42, 0);
      for (const [k, alpha] of [[0, 0], [0.5, 0.8], [1, 0]]) fade.addColorStop(k, `rgba(255,205,130,${alpha})`);
      c.fillStyle = fade;
      c.fillRect(-w * 0.42, at - h / 2 - 0.7, w * 0.84, 1.4);
    }
  }, 1.5);
  return artImage(scene, key, box).setPosition(x + w / 2, y + h / 2);
}

/** Росчерк у заголовка: гаснущая нить света; `side` — в какую сторону от (x, y). */
export function glassFlourish(scene: Phaser.Scene, x: number, y: number, side: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -8, y: -10, w: 128, h: 20 };
  const key = bakeCanvasArt(scene, 'gel-flourish', box, (c) => {
    const fade = c.createLinearGradient(0, 0, 118, 0);
    fade.addColorStop(0, 'rgba(255,208,130,0.95)');
    fade.addColorStop(1, 'rgba(255,208,130,0)');
    c.fillStyle = fade;
    c.fillRect(0, -1, 118, 2);
    const dot = c.createRadialGradient(0, 0, 0, 0, 0, 8);
    dot.addColorStop(0, 'rgba(255,244,214,1)');
    dot.addColorStop(0.3, 'rgba(255,200,110,0.7)');
    dot.addColorStop(1, 'rgba(255,170,80,0)');
    c.fillStyle = dot;
    c.fillRect(-8, -8, 16, 16);
  }, DENSITY);
  return artImage(scene, key, box).setPosition(x, y).setFlipX(side < 0).setOrigin(side < 0 ? 1 - 8 / 128 : 8 / 128, 0.5);
}

/** Плашка из фигур (меняет размер на ходу): скруглённое стекло с тонкой кромкой. */
export function glassPlate(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, cut: number, look: { fill: number; alpha?: number; line?: number; width?: number }): void {
  const { fill, alpha = 1, line, width = 2 } = look;
  const r = Math.min(h / 2, cut * 1.35);
  fillRounded(g.fillStyle(fill, alpha), x, y, w, h, r);
  fillRounded(g.fillStyle(0xffffff, 0.05 * alpha), x + 2, y + 2, w - 4, h * 0.44, Math.min(r - 1, h * 0.22));
  if (line !== undefined) strokeRounded(g.lineStyle(Math.max(1.2, width * 0.7), line, 0.8), x + width / 2, y + width / 2, w - width, h - width, Math.max(1, r - width / 2));
}

/** Полоса прочности босса: светящийся гель в стеклянной трубке; `marks` — доли, на которых босс меняется. */
export function drawBossBar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, share: number, color: number, marks: number[]): void {
  const [left, top] = [x - w / 2, y - h / 2];
  fillRounded(g.fillStyle(color, 0.1), left - 10, top - 10, w + 20, h + 20, h / 2 + 10);
  fillRounded(g.fillStyle(0x04060f, 0.86), left - 4, top - 4, w + 8, h + 8, h / 2 + 4);
  strokeRounded(g.lineStyle(1.6, 0xffcf8a, 0.75), left - 4, top - 4, w + 8, h + 8, h / 2 + 4);
  const fill = Math.max(h, w * share);
  if (share > 0) {
    fillRounded(g.fillStyle(color, 1), left, top, fill, h, h / 2);
    fillRounded(g.fillStyle(0xffffff, 0.34), left + 5, top + 2.5, Math.max(2, fill - 10), h * 0.26, h * 0.13);
    fillRounded(g.fillStyle(0x000000, 0.22), left + 3, top + h * 0.66, Math.max(2, fill - 6), h * 0.3, h * 0.15);
  }
  for (const m of marks) {
    const mx = left + w * m;
    g.fillStyle(0x04060f, 1).fillCircle(mx, y, 6.5).fillStyle(0xffe2a8, 1).fillCircle(mx, y, 4);
  }
}

/** Состояние карточки башни в списке. */
export type CardState = 'idle' | 'armed' | 'shut';

/** Карточка башни: стекло, снизу — свет цвета лекарства; выбранная — в золотом свечении. Левый верхний угол — в начале координат. */
export function towerCard(scene: Phaser.Scene, w: number, h: number, color: number, state: CardState): string {
  const box: ArtBox = { x: -SPILL, y: -SPILL, w: w + SPILL * 2, h: h + SPILL * 2 };
  return bakeCanvasArt(scene, `gel-card-${w}x${h}-${state}-${state === 'shut' ? '' : color}`, box, (c, d) => {
    const r = 18;
    const rgb = [color >> 16, (color >> 8) & 255, color & 255].join(',');
    c.save();
    c.shadowColor = state === 'armed' ? 'rgba(255,190,90,0.95)' : 'rgba(0,0,0,0.6)';
    c.shadowBlur = (state === 'armed' ? 15 : 8) * d;
    c.fillStyle = '#070a18';
    rounded(c, 0, 0, w, h, r);
    c.fill();
    c.restore();
    c.save();
    rounded(c, 0, 0, w, h, r);
    c.clip();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, state === 'shut' ? '#0e1322' : state === 'armed' ? '#2a3b78' : '#1a2348');
    body.addColorStop(1, state === 'shut' ? '#090c17' : '#0a0f24');
    c.fillStyle = body;
    c.fillRect(0, 0, w, h);
    if (state !== 'shut') {
      c.save();
      c.translate(w / 2, h * 0.5);
      c.scale(1, 0.72);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.52);
      glow.addColorStop(0, `rgba(${rgb},${state === 'armed' ? 0.6 : 0.36})`);
      glow.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = glow;
      c.fillRect(-w, -w, w * 2, w * 2);
      c.restore();
    }
    c.restore();
    c.lineWidth = state === 'armed' ? 3 : 1.4;
    c.strokeStyle = state === 'armed' ? '#ffd58a' : state === 'shut' ? 'rgba(110,125,170,0.25)' : 'rgba(160,185,255,0.34)';
    rounded(c, 0.8, 0.8, w - 1.6, h - 1.6, r - 0.8);
    c.stroke();
  }, DENSITY);
}
export const CARD_SPILL = SPILL;

/** Полоса у края экрана: сверху — гаснет вниз, снизу — плотное стекло с нитью света по кромке. */
export function barImage(scene: Phaser.Scene, w: number, h: number, edge: 'top' | 'bottom'): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w: 16, h };
  const key = bakeCanvasArt(scene, `gel-bar-${edge}-${h}`, box, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    const stops: [number, string][] = edge === 'top' ? [[0, 'rgba(4,6,16,0.94)'], [0.62, 'rgba(4,6,16,0.7)'], [1, 'rgba(4,6,16,0)']] : [[0, '#10162f'], [0.3, '#090c1c'], [1, '#05070f']];
    for (const [at, color] of stops) g.addColorStop(at, color);
    c.fillStyle = g;
    c.fillRect(0, 0, 16, h);
    if (edge === 'top') return;
    c.fillStyle = 'rgba(255,205,130,0.75)';
    c.fillRect(0, 0, 16, 1.4);
    c.fillStyle = 'rgba(255,190,110,0.12)';
    c.fillRect(0, 1.4, 16, 5);
  }, 1);
  return scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(w, h);
}
