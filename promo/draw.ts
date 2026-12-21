import type { Sprite } from './sprites';
import { SPRITE_PX } from './sprites';

/** Общие приёмы рисования промокартинок: фон, лучи, свечение, капсулы, капли. Всё – стандартный Canvas 2D, внешних картинок нет. */
export type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Повторяемая случайность: одна и та же картинка при каждой сборке. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function radial(ctx: Ctx, x: number, y: number, r: number, stops: [number, string][]): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, c] of stops) g.addColorStop(at, c);
  ctx.fillStyle = g;
}

export function background(ctx: Ctx, w: number, h: number, x: number, y: number, r: number, stops: [number, string][]): void {
  radial(ctx, x, y, r, stops);
  ctx.fillRect(0, 0, w, h);
}

/** Мягкое пятно света (сложением). */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  radial(ctx, x, y, r, [[0, color], [0.35, color + '88'], [1, color + '00']]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Лучи из точки. */
export function rays(ctx: Ctx, x: number, y: number, r: number, n: number, color: string, alpha: number, turn = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  radial(ctx, 0, 0, r, [[0, color], [1, color + '00']]);
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const half = (TAU / n) * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a - half, a + half);
    ctx.fill();
  }
  ctx.restore();
}

/** Предмет игры: центр (x, y), radius – радиус предмета на картинке, base – радиус предмета в исходной картинке. */
export function put(ctx: Ctx, s: Sprite, x: number, y: number, radius: number, base = 420, rot = 0, blur = 0, light = 1): void {
  const k = radius / base;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const f: string[] = [];
  if (blur) f.push(`blur(${blur}px)`);
  if (light !== 1) f.push(`brightness(${light}) saturate(${light > 1 ? 1.15 : 1})`);
  if (f.length) ctx.filter = f.join(' ');
  ctx.drawImage(s, (-SPRITE_PX / 2) * k, (-SPRITE_PX / 2) * k, SPRITE_PX * k, SPRITE_PX * k);
  ctx.restore();
}

/** Мягкая тень на поверхности под предметом. */
export function shadow(ctx: Ctx, x: number, y: number, r: number, alpha = 0.5): void {
  ctx.save();
  radial(ctx, x, y, r, [[0, `rgba(2,6,24,${alpha})`], [0.6, `rgba(2,6,24,${alpha * 0.7})`], [1, 'rgba(2,6,24,0)']]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function capsulePath(ctx: Ctx, len: number, r: number): void {
  ctx.beginPath();
  ctx.arc(-len / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
  ctx.arc(len / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
}

export interface CapsuleOpts {
  /** Цвета правой половины: светлый, основной, тёмный. */
  color?: [string, string, string];
  /** Правая половина – стекло; рисует содержимое в координатах капсулы. */
  glass?: (ctx: Ctx) => void;
  outline?: string;
}

/** Капсула (сама Таблетка): левая половина белая, правая цветная или стеклянная. */
export function capsule(ctx: Ctx, x: number, y: number, len: number, r: number, angle: number, o: CapsuleOpts = {}): void {
  const [hi, mid, lo] = o.color ?? ['#a9dcff', '#3d9bff', '#1656b8'];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // тень под капсулой
  ctx.save();
  ctx.shadowColor = 'rgba(2,8,40,0.55)';
  ctx.shadowBlur = r * 0.55;
  ctx.shadowOffsetY = r * 0.3;
  capsulePath(ctx, len, r);
  ctx.fillStyle = o.glass ? '#0b2a63' : mid;
  ctx.fill();
  ctx.restore();
  ctx.save();
  capsulePath(ctx, len, r);
  ctx.clip();
  const white = ctx.createLinearGradient(0, -r, 0, r);
  white.addColorStop(0, '#ffffff');
  white.addColorStop(0.45, '#eef4ff');
  white.addColorStop(0.8, '#b9cbec');
  white.addColorStop(1, '#8099c8');
  ctx.fillStyle = white;
  ctx.fillRect(-len / 2, -r, len / 2, r * 2);
  if (o.glass) {
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#2f86e0');
    g.addColorStop(0.5, '#154a9c');
    g.addColorStop(1, '#0a2a66');
    ctx.fillStyle = g;
    ctx.fillRect(0, -r, len / 2, r * 2);
    o.glass(ctx);
    const t = ctx.createLinearGradient(0, -r, 0, r);
    t.addColorStop(0, 'rgba(190,230,255,0.55)');
    t.addColorStop(0.25, 'rgba(160,215,255,0.12)');
    t.addColorStop(0.75, 'rgba(80,160,255,0)');
    t.addColorStop(1, 'rgba(120,200,255,0.4)');
    ctx.fillStyle = t;
    ctx.fillRect(0, -r, len / 2, r * 2);
  } else {
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, hi);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, lo);
    ctx.fillStyle = g;
    ctx.fillRect(0, -r, len / 2, r * 2);
  }
  // шов: тёмная канавка и светлая кромка
  ctx.fillStyle = 'rgba(10,30,90,0.45)';
  ctx.fillRect(-r * 0.05, -r, r * 0.1, r * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-r * 0.12, -r, r * 0.06, r * 2);
  // блик вдоль верха
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = r * 0.17;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + r * 0.95, -r * 0.6);
  ctx.lineTo(-r * 0.4, -r * 0.6);
  ctx.moveTo(r * 0.35, -r * 0.6);
  ctx.lineTo(len / 2 - r * 1.25, -r * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(len / 2 - r * 0.85, -r * 0.55, r * 0.085, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();
  ctx.restore();
  capsulePath(ctx, len, r);
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.strokeStyle = o.outline ?? '#0d2a66';
  ctx.stroke();
  ctx.restore();
}

/** След летящего предмета: клин из (x, y) назад под углом angle. */
export function trail(ctx: Ctx, x: number, y: number, len: number, half: number, angle: number, color: string, alpha = 0.8): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, 0, -len, 0);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.quadraticCurveTo(-len * 0.5, -half * 0.7, -len, 0);
  ctx.quadraticCurveTo(-len * 0.5, half * 0.7, 0, half);
  ctx.fill();
  ctx.restore();
}

/** Вспышка попадания: звезда с неровными лучами. */
export function burst(ctx: Ctx, x: number, y: number, r: number, n: number, seed: number, fill: string, core = '#ffffff'): void {
  const rnd = rng(seed);
  const star = (k: number): void => {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU;
      const q = i % 2 ? 0.5 : 0.8 + rnd() * 0.35;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * q * k, y + Math.sin(a) * r * q * k);
    }
    ctx.closePath();
  };
  ctx.save();
  star(1);
  ctx.fillStyle = fill;
  ctx.fill();
  star(0.62);
  ctx.fillStyle = core;
  ctx.fill();
  ctx.restore();
}

/** Капля с объёмом. */
export function drop(ctx: Ctx, x: number, y: number, r: number, light: string, dark: string): void {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.strokeStyle = dark;
  ctx.stroke();
  ctx.restore();
}

/** Капли, разлетающиеся из точки в секторе. */
export function spray(ctx: Ctx, x: number, y: number, n: number, seed: number, from: number, to: number, a0: number, a1: number, rMax: number, light: string, dark: string): void {
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * rnd();
    const k = rnd();
    const dist = from + (to - from) * k;
    drop(ctx, x + Math.cos(a) * dist, y + Math.sin(a) * dist, rMax * (0.3 + 0.7 * rnd()) * (1 - k * 0.55), light, dark);
  }
}

/** Затемнение к краям. */
export function vignette(ctx: Ctx, w: number, h: number, alpha: number): void {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, 'rgba(2,6,30,0)');
  g.addColorStop(1, `rgba(2,6,30,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
