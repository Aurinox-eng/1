import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { circle, css, darken, lighten, roundBody, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 14 «Сердце» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4; состав — `docs/chapter14-build-2026-12-22.md`):
 * вид «Наседка» (бежево-розовая, с двумя яйцами за спиной), мини-босс «Кладка» (пять яиц за спиной), мини-босс «Колосс» (бордовый, двойной ряд шипов),
 * финальный босс «Мотор» (мышечные пучки и обрезки сосудов; в фазе брони — стянут кольцами), яйцо и препятствие «клапан» (открыт и закрыт).
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

export const CH14_COLORS = {
  nester: { body: 0xf0c4b0, shell: 0x8a5a4c, sign: 0xfff4dc } as BodyColors,
  clutch: { body: 0xe8a894, shell: 0x74403a, sign: 0xfff0d0 } as BodyColors,
  colossus: { body: 0x8c2238, shell: 0x3e0a18, sign: 0xe8c8b8 } as BodyColors,
  motor: { body: 0xd8344a, shell: 0x5c0c1c, sign: 0xf08a7a } as BodyColors,
  /** Кольца боссов (как `bosses.*.color` у прежних глав). */
  clutchRing: 0xffd8b0,
  colossusRing: 0xff6a7a,
  motorRing: 0xff4d6d,
  /** Обрезки сосудов Мотора: артерия и вена. */
  artery: 0xe85a5a,
  vein: 0x5a78c8,
  band: 0xc8ccd8,
  egg: 0xfff4dc,
  eggDark: 0x8a6a4c,
  valve: 0xf2dcd0,
  valveDark: 0x7a3a40,
};

/** Радиус вида «Наседка», пикселей мира (крупный медленный вид). */
export const NESTER_RADIUS = 26;
/** Радиус яйца, пикселей мира. */
export const EGG_RADIUS = 13;

export type Ch14Body = 'nester' | 'clutch' | 'colossus' | 'motor' | 'motorArmored';

/** Яйцо: овал с пятнышками, свет сверху слева; r — половина высоты. */
function egg(ctx: Ctx, x: number, y: number, r: number, turn: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.62, -r, r * 0.86, r * 0.05, r * 0.76, r * 0.42);
  ctx.bezierCurveTo(r * 0.62, r * 1.05, -r * 0.62, r * 1.05, -r * 0.76, r * 0.42);
  ctx.bezierCurveTo(-r * 0.86, r * 0.05, -r * 0.62, -r, 0, -r);
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, css(lighten(CH14_COLORS.egg, 0.6)));
  g.addColorStop(0.6, css(CH14_COLORS.egg));
  g.addColorStop(1, css(darken(CH14_COLORS.egg, 0.3)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.3, r * 0.13);
  ctx.strokeStyle = css(CH14_COLORS.eggDark);
  ctx.stroke();
  // пятнышки: три, не в ряд, чтобы не читались как черты лица
  for (const [px, py, pr] of [[0.28, -0.32, 0.11], [-0.34, 0.3, 0.13], [0.2, 0.52, 0.08]] as [number, number, number][]) {
    circle(ctx, px * r, py * r, pr * r);
    ctx.fillStyle = css(CH14_COLORS.eggDark, 0.55);
    ctx.fill();
  }
  ctx.restore();
}

/** Ряд шипов по кругу: n штук, основание на радиусе base, вылет len, половина ширины w. */
function spikes(ctx: Ctx, n: number, base: number, len: number, w: number, phase: number, col: BodyColors, dark: number): void {
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.rotate((i / n) * Math.PI * 2 + phase);
    ctx.beginPath();
    ctx.moveTo(base, -w);
    ctx.lineTo(base + len, 0);
    ctx.lineTo(base, w);
    ctx.closePath();
    ctx.fillStyle = css(darken(col.sign, dark));
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, w * 0.18);
    ctx.strokeStyle = css(darken(col.shell, 0.4));
    ctx.stroke();
    ctx.restore();
  }
}

/** Обрезок сосуда Мотора: трубка от тела наружу под углом a. */
function vessel(ctx: Ctx, r: number, a: number, w: number, len: number, color: number): void {
  ctx.save();
  ctx.rotate(a);
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, css(lighten(color, 0.35)));
  g.addColorStop(1, css(darken(color, 0.4)));
  ctx.fillStyle = g;
  ctx.fillRect(r * 0.8, -w, r * 0.2 + len, w * 2);
  ctx.lineWidth = Math.max(1.6, r * 0.03);
  ctx.strokeStyle = css(CH14_COLORS.motor.shell);
  ctx.strokeRect(r * 0.8, -w, r * 0.2 + len, w * 2);
  ctx.beginPath();
  ctx.ellipse(r + len, 0, w * 0.42, w, 0, 0, Math.PI * 2);
  ctx.fillStyle = css(darken(color, 0.65));
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Сколько места вокруг тела нужно под яйца, шипы и сосуды (доля радиуса). */
export function ch14Reach(which: Ch14Body): number {
  return which === 'nester' ? 1.46 : which === 'clutch' ? 1.48 : which === 'colossus' ? 1.42 : 1.4;
}

/** Тело главы 14 на холсте (центр — 0, 0; ход — влево, спина — справа сверху). */
export function drawCh14Body(ctx: Ctx, d: number, which: Ch14Body, r: number, sw: number): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (which === 'nester' || which === 'clutch') {
    const col = CH14_COLORS[which];
    // яйца выглядывают из-за спины, на открытой части тела ничего нет: яйцо или дуга гнезда на теле читались как глаз и улыбка
    ctx.save();
    ctx.rotate(Math.PI / 4);
    const eggs: [number, number][] = which === 'clutch' ? [[-0.86, 0.3], [0.86, 0.3], [-0.46, 0.34], [0.46, 0.34], [0, 0.38]] : [[-0.27, 0.36], [0.27, 0.36]];
    for (const [a, er] of eggs) egg(ctx, Math.sin(a) * r * 1.06, -Math.cos(a) * r * 1.06, er * r, a);
    ctx.restore();
    roundBody(ctx, d, r, sw, col, false, true);
    return;
  }
  if (which === 'colossus') {
    const col = CH14_COLORS.colossus;
    spikes(ctx, 12, r * 0.92, r * 0.46, r * 0.17, 0, col, 0.22);
    roundBody(ctx, d, r, sw, col, false, true);
    spikes(ctx, 12, r * 0.86, r * 0.34, r * 0.13, Math.PI / 12, col, 0); // второй ряд — у самого края: в глубине тела кольцо шипов читалось как зубы
    return;
  }
  const col = CH14_COLORS.motor;
  vessel(ctx, r, -1.9, r * 0.17, r * 0.3, CH14_COLORS.vein);
  vessel(ctx, r, -1.28, r * 0.22, r * 0.34, CH14_COLORS.artery);
  vessel(ctx, r, -0.66, r * 0.15, r * 0.28, CH14_COLORS.vein);
  roundBody(ctx, d, r, sw, col, false, true);
  ctx.save();
  circle(ctx, 0, 0, r - sw * 0.6);
  ctx.clip();
  // мышечные пучки: дуги, сходящиеся книзу
  ctx.lineWidth = Math.max(1.8, r * 0.05);
  for (let i = -3; i <= 3; i++) {
    ctx.strokeStyle = css(i % 2 ? darken(col.body, 0.28) : col.sign, 0.75);
    ctx.beginPath();
    ctx.moveTo(i * r * 0.3, -r);
    ctx.quadraticCurveTo(i * r * 0.36, r * 0.1, r * 0.08, r);
    ctx.stroke();
  }
  // борозда между половинами
  ctx.lineWidth = Math.max(2.4, r * 0.075);
  ctx.strokeStyle = css(darken(col.shell, 0.05));
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.86);
  ctx.quadraticCurveTo(r * 0.3, -r * 0.2, r * 0.12, r);
  ctx.stroke();
  ctx.restore();
  if (which === 'motorArmored') {
    // фаза брони: три стальных обруча с заклёпками
    for (const y of [-0.5, 0, 0.5]) {
      const half = Math.sqrt(1 - y * y) * r * 1.01;
      const h = r * 0.17;
      const g = ctx.createLinearGradient(0, y * r - h, 0, y * r + h);
      g.addColorStop(0, css(lighten(CH14_COLORS.band, 0.5)));
      g.addColorStop(1, css(darken(CH14_COLORS.band, 0.45)));
      ctx.beginPath();
      ctx.roundRect(-half, y * r - h * 0.8, half * 2, h * 1.6, h * 0.5);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.6, r * 0.03);
      ctx.strokeStyle = css(0x3a3e4c);
      ctx.stroke();
      for (const q of [-0.86, -0.3, 0.3, 0.86]) {
        circle(ctx, q * half, y * r, h * 0.26);
        ctx.fillStyle = css(0x4c5060);
        ctx.fill();
      }
    }
  }
}

/** Картинка тела главы 14; sw — толщина оболочки. */
export function ch14BodyImage(scene: Phaser.Scene, which: Ch14Body, r: number, sw = r * 0.2): Phaser.GameObjects.Image {
  const box = squareBox(r * ch14Reach(which) + 12);
  const key = bakeCanvasArt(scene, `ch14-${which}-${Math.round(r)}-${Math.round(sw)}`, box, (ctx, d) => drawCh14Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Яйцо на холсте с тенью; cracked — трещина зигзагом. */
export function drawEggBody(ctx: Ctx, r: number, cracked: boolean): void {
  ctx.beginPath();
  ctx.ellipse(0, r * 0.86, r * 0.8, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4,8,22,0.4)';
  ctx.fill();
  egg(ctx, 0, 0, r, 0);
  if (!cracked) return;
  ctx.beginPath();
  ctx.moveTo(-r * 0.74, 0);
  for (const [px, py] of [[-0.44, -0.22], [-0.18, 0.08], [0.12, -0.2], [0.4, 0.1], [0.76, -0.08]]) ctx.lineTo(px * r, py * r);
  ctx.lineWidth = Math.max(1.8, r * 0.16);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = css(0x4a2c18);
  ctx.stroke();
}

/** Яйцо на дорожке; cracked — вот-вот вылупится (трещина зигзагом). */
export function eggImage(scene: Phaser.Scene, r: number, cracked = false): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.2 + 6);
  const key = bakeCanvasArt(scene, `ch14-egg-${Math.round(r)}-${cracked ? 'c' : 'o'}`, box, (ctx) => drawEggBody(ctx, r, cracked));
  return artImage(scene, key, box);
}

/**
 * Клапан сердца поперёк дорожки: две створки от стенок к середине. span — ширина дорожки, пикселей мира;
 * дорожка идёт вдоль оси X (в бою картинка поворачивается по ходу). Открыт — створки прижаты к стенкам, закрыт — сомкнуты.
 */
export function valveImage(scene: Phaser.Scene, span: number, closed: boolean): Phaser.GameObjects.Image {
  const h = span / 2;
  const box: ArtBox = { x: -span * 0.5 - 8, y: -h - 16, w: span + 16, h: span + 32 };
  const key = bakeCanvasArt(scene, `ch14-valve-${Math.round(span)}-${closed ? 'c' : 'o'}`, box, dusky((ctx, d) => {
    ctx.lineJoin = 'round';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      ctx.shadowColor = 'rgba(4,8,22,0.5)';
      ctx.shadowBlur = span * 0.08 * d;
      ctx.beginPath();
      if (closed) {
        ctx.moveTo(-span * 0.26, h + 6);
        ctx.quadraticCurveTo(-span * 0.12, h * 0.4, -span * 0.3, 0);
        ctx.quadraticCurveTo(-span * 0.02, -h * 0.06, span * 0.1, h * 0.36);
        ctx.quadraticCurveTo(span * 0.18, h * 0.7, span * 0.26, h + 6);
      } else {
        ctx.moveTo(-span * 0.46, h + 6);
        ctx.quadraticCurveTo(-span * 0.5, h * 0.62, -span * 0.4, h * 0.6);
        ctx.quadraticCurveTo(0, h * 0.62, span * 0.26, h + 6);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, css(lighten(CH14_COLORS.valve, 0.4)));
      g.addColorStop(1, css(darken(CH14_COLORS.valve, 0.22)));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = Math.max(2, span * 0.04);
      ctx.strokeStyle = css(CH14_COLORS.valveDark);
      ctx.stroke();
      if (closed) {
        // сухожильные нити
        ctx.lineWidth = Math.max(1.2, span * 0.02);
        ctx.strokeStyle = css(CH14_COLORS.valveDark, 0.6);
        for (const q of [-0.12, 0, 0.12]) {
          ctx.beginPath();
          ctx.moveTo(q * span, h * 0.94);
          ctx.lineTo(q * span * 0.6 - span * 0.08, h * 0.36);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }));
  return artImage(scene, key, box);
}

/** Кольцо сотрясения Колосса и удара Мотора: мягкое кольцо радиуса r. */
export function pulseRingImage(scene: Phaser.Scene, r: number, color: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 8);
  const key = bakeCanvasArt(scene, `ch14-pulse-${Math.round(r)}-${color.toString(16)}`, box, (ctx) => {
    circle(ctx, 0, 0, r);
    const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r);
    g.addColorStop(0, css(color, 0));
    g.addColorStop(0.8, css(color, 0.22));
    g.addColorStop(1, css(color, 0.6));
    ctx.fillStyle = g;
    ctx.fill();
  });
  return artImage(scene, key, box);
}
