import { ORGAN_ART, type OrganId } from './bodyArt';
import { css, mix, ramp, rng, TAU, type Ctx, type Rgb } from './organs/kit';
import { rgbOf } from './ui/skin';

/** Рисунки экрана «Выбор уровня»: фон-просвет, кружки органов и карточки уровней с настоящими картами. Рисуются один раз в картинку. */

const INK: Rgb = [9, 6, 20];
const WHITE: Rgb = [255, 255, 255];

/** Фон: матовое стекло с просветом за телом и тонкой сеткой, как у снимка на негатоскопе. (cx, cy) — середина тела. */
export function paintLightbox(ctx: Ctx, w: number, h: number, cx: number, cy: number): void {
  ctx.fillStyle = '#0d0a22';
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, w * 0.62);
  g.addColorStop(0, '#31408f');
  g.addColorStop(0.35, '#232465');
  g.addColorStop(1, 'rgba(20,12,44,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 1;
  for (let x = 20; x < w; x += 40) {
    ctx.fillStyle = `rgba(150,180,255,${x % 200 === 20 ? 0.1 : 0.045})`;
    ctx.fillRect(x, 0, 1, h);
  }
  for (let y = 20; y < h; y += 40) {
    ctx.fillStyle = `rgba(150,180,255,${y % 200 === 20 ? 0.1 : 0.045})`;
    ctx.fillRect(0, y, w, 1);
  }
  const r = rng(91);
  for (let i = 0; i < 60; i++) {
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, 1 + r() * 2.4, 0, TAU);
    ctx.fillStyle = `rgba(170,200,255,${0.05 + r() * 0.12})`;
    ctx.fill();
  }
}

/** Кружок органа: чаша с рисунком и кольцо из долей — по доле на звезду уровней главы. r — радиус кольца. */
export function paintDish(ctx: Ctx, organ: OrganId, r: number, open: boolean, earned: number, total: number): void {
  ctx.beginPath();
  ctx.arc(0, 3, r + 3, 0, TAU);
  ctx.fillStyle = css(INK, 0.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, TAU);
  ctx.fillStyle = css(INK, 0.95);
  ctx.fill();
  const bowl = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 2, 0, 0, r);
  const tone = open ? rgbOf(0x4c4a9c) : rgbOf(0x2b2a52);
  bowl.addColorStop(0, css(mix(tone, WHITE, 0.2)));
  bowl.addColorStop(1, css(mix(tone, INK, 0.45)));
  ctx.beginPath();
  ctx.arc(0, 0, r - 5, 0, TAU);
  ctx.fillStyle = bowl;
  ctx.fill();
  const step = TAU / total;
  const gap = 0.09;
  ctx.lineCap = 'butt';
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, -Math.PI / 2 + i * step + gap, -Math.PI / 2 + (i + 1) * step - gap);
    ctx.lineWidth = 5;
    ctx.strokeStyle = i < earned ? '#ffd23c' : open ? '#7a78c8' : '#45447a';
    ctx.stroke();
  }
  ctx.save();
  const k = (r - 8) / 54;
  ctx.scale(k, k);
  if (open) ORGAN_ART[organ](ctx);
  else {
    ctx.globalAlpha = 0.42;
    ORGAN_ART[organ](ctx);
  }
  ctx.restore();
}

/** Рамка карточки уровня. */
export interface CardLook {
  open: boolean;
  /** Пройден: золотая рамка. */
  beaten: boolean;
  /** Цвет подложки под текстом: тень органа, «r,g,b». */
  shade: string;
}
const R = 24;
const plate = (ctx: Ctx, inset: number, w: number, h: number): void => {
  ctx.beginPath();
  ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, R - inset * 0.8);
};
/** Подложка карточки: видна сразу, пока карта не нарисована. */
export function paintCardBase(ctx: Ctx, w: number, h: number, look: CardLook): void {
  plate(ctx, 0, w, h);
  ctx.fillStyle = css(INK);
  ctx.fill();
  plate(ctx, 3, w, h);
  ctx.fillStyle = look.beaten ? ramp(ctx, 0, 0, w, h, '#fff0a8', '#ffcf3c', '#c97a10') : look.open ? ramp(ctx, 0, 0, w, h, '#b9b4ff', '#6e68c4', '#3a3680') : '#38355e';
  ctx.fill();
  plate(ctx, 7, w, h);
  const c = toneOf(look.shade, look.open);
  ctx.fillStyle = ramp(ctx, 0, 0, w * 0.5, h, css(mix(c, WHITE, 0.08)), css(c), css(mix(c, INK, 0.4)));
  ctx.fill();
}
/** Цвет подложки: тень органа, поднятая до читаемого тёмного тона; у закрытого уровня — серо-синяя. */
function toneOf(shade: string, open: boolean): Rgb {
  if (!open) return [27, 24, 48];
  const [r, g, b] = shade.split(',').map(Number);
  const top = Math.max(r, g, b, 1);
  const k = 62 / top;
  return [r * k + 6, g * k + 4, b * k + 10];
}
/** Карта поверх подложки: слева тает под текстом. `map` рисует саму карту в прямоугольнике x0…w. */
export function paintCardMap(ctx: Ctx, w: number, h: number, look: CardLook, x0: number, fade: number, map: (ctx: Ctx) => void): void {
  ctx.save();
  plate(ctx, 7, w, h);
  ctx.clip();
  ctx.save();
  ctx.translate(x0, 0);
  map(ctx);
  ctx.restore();
  if (!look.open) {
    // закрытый уровень: карта без цвета и темнее
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(x0, 0, w - x0, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(20,16,40,0.66)';
    ctx.fillRect(x0, 0, w - x0, h);
  }
  // край карты растворяется: стираем его, под ним — подложка
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = ramp(ctx, x0, 0, x0 + fade, 0, 'rgba(0,0,0,1)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
  ctx.fillRect(x0 - 1, 0, fade + 1, h);
  ctx.globalCompositeOperation = 'source-over';
  // внутренняя тень у рамки
  for (let i = 1; i <= 5; i++) {
    plate(ctx, 7, w, h);
    ctx.lineWidth = i * 4;
    ctx.strokeStyle = 'rgba(8,4,18,0.1)';
    ctx.stroke();
  }
  ctx.restore();
}

/** Круглая кнопка «играть» на карточке. */
export function paintGo(ctx: Ctx, r: number): void {
  ctx.beginPath();
  ctx.arc(0, 3, r + 3, 0, TAU);
  ctx.fillStyle = css(INK, 0.55);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r + 1, 0, TAU);
  ctx.fillStyle = css(mix(rgbOf(0x2f9e54), INK, 0.72));
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -1, r - 3, 0, TAU);
  ctx.fillStyle = ramp(ctx, 0, -r, 0, r, '#8ff0ad', '#2f9e54', '#1f7a3e');
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.46, r * 0.66, r * 0.34, 0, 0, TAU);
  ctx.fillStyle = css(WHITE, 0.28);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r * 0.28, -r * 0.42);
  ctx.lineTo(r * 0.5, 0);
  ctx.lineTo(-r * 0.28, r * 0.42);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.22;
  ctx.strokeStyle = '#0f3a20';
  ctx.stroke();
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.stroke();
}
