import { clouds, paintStars, paintTwinkle, seeded } from '../atomParts';
import { organHue, type OrganId } from '../organSigns';
import { TAU, along, disc, rng, type Ctx, type Organ, type Rgb } from './kit';

/** Космос поля боя, общий для всех карт: ткань органа светится в туманности его цвета, вокруг звёзды, вдоль дорожек звёздная пыль. */
export interface Space {
  /** Фон на всю карту (W × H; x0 — правый край организма). Рисуется один раз на карту. */
  ground(ctx: Ctx, W: number, H: number, x0: number): void;
  /** Место под башню: центр (x, y), сторона s; c и r — колонка и ряд. */
  cell(ctx: Ctx, x: number, y: number, s: number, c: number, r: number): void;
  /** Дорожки органа шириной pw с дымкой и пылью. */
  road(ctx: Ctx, pw: number): void;
}

const LIGHT: Rgb = [226, 236, 255];
const VIOLET: Rgb = [120, 70, 214];
/** Красные органы уходят в пурпур: красная туманность выглядела бы мясом. */
const COOL: Partial<Record<OrganId, number>> = { blood: 0.42, heart: 0.3, liver: 0.3 };

const rgbOf = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const rgba = (c: Rgb, a: number): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w);
  cv.height = Math.ceil(h);
  return [cv, cv.getContext('2d')!];
}
/** Кладёт мелкую картинку на всю карту без ступенек. */
function spread(ctx: Ctx, picture: HTMLCanvasElement, W: number, H: number, blend: GlobalCompositeOperation = 'source-over'): void {
  ctx.save();
  ctx.globalCompositeOperation = blend;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, W, H);
  ctx.restore();
}

// ───────────── небо ─────────────

/** Туманность цвета органа и холодная дымка; у краёв карты — цвет ночи. */
function nebula(ctx: Ctx, W: number, H: number, hue: Rgb, seed: number): void {
  const step = 8;
  const rich = 0.72;
  const [nw, nh] = [Math.ceil(W / step), Math.ceil(H / step)];
  const [cv, c] = sheet(nw, nh);
  const img = c.createImageData(nw, nh);
  const px = img.data;
  const [big, wide, fine] = [clouds(nw, nh, 56, seed), clouds(nw, nh, 40, seed + 17), clouds(nw, nh, 20, seed + 31)];
  const cold: Rgb = [48, 78, 190];
  const violet: Rgb = [112, 58, 190];
  const random = seeded(seed + 5);
  for (let y = 0; y < nh; y++)
    for (let x = 0; x < nw; x++) {
      const i = y * nw + x;
      const edge = Math.min(1, Math.min(x, nw - 1 - x) / 17) * Math.min(1, Math.min(y, nh - 1 - y) / 12);
      // волокна: место шума сдвинуто крупными облаками
      const bent = Math.min(nh - 1, Math.max(0, Math.round(y + (big[i] - 0.5) * 52))) * nw + Math.min(nw - 1, Math.max(0, Math.round(x + (wide[i] - 0.5) * 52)));
      const thread = Math.max(0, 1 - Math.abs(fine[bent] * 2 - 1) * 1.9) ** 2;
      const a = Math.max(0, big[i] - 0.42) * 2.3;
      const b = Math.max(0, wide[i] - 0.44) * 2.1;
      const own = rich * (0.34 * a + 0.2 * thread * (0.25 + a)) * edge;
      const far = rich * 0.2 * b * edge;
      const vio = rich * 0.16 * Math.max(0, b - a * 0.6) * edge;
      const grain = random() * 1.6 - 0.8;
      px[i * 4] = 4 + 2 * edge + own * hue[0] + far * cold[0] + vio * violet[0] + grain;
      px[i * 4 + 1] = 6 + 3 * edge + own * hue[1] + far * cold[1] + vio * violet[1] + grain;
      px[i * 4 + 2] = 12 + 8 * edge + own * hue[2] + far * cold[2] + vio * violet[2] + grain;
      px[i * 4 + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  spread(ctx, cv, W, H);
}

/** Ткань органа: светится в туманности клочьями, к краям карты гаснет. */
function wisps(ctx: Ctx, W: number, H: number, x0: number, organ: Organ, seed: number): void {
  const [cv, c] = sheet(W / 2, H / 2);
  c.scale(0.5, 0.5);
  c.save();
  organ.ground(c, W, H, x0);
  c.restore();
  const [nw, nh] = [Math.ceil(W / 12), Math.ceil(H / 12)];
  const [mask, m] = sheet(nw, nh);
  const img = m.createImageData(nw, nh);
  const noise = clouds(nw, nh, 40, seed);
  for (let i = 0; i < nw * nh; i++) {
    const [x, y] = [i % nw, Math.floor(i / nw)];
    const edge = Math.min(1, Math.min(x, nw - 1 - x) / 12) * Math.min(1, Math.min(y, nh - 1 - y) / 9);
    img.data[i * 4 + 3] = 255 * 0.72 * edge * Math.min(1, 0.18 + Math.max(0, noise[i] - 0.36) * 2.8);
  }
  m.putImageData(img, 0, 0);
  spread(c, mask, W, H, 'destination-in');
  spread(ctx, cv, W, H, 'screen');
}

/** Звёзды: пыль, крупные и несколько с лучами. */
function stars(ctx: Ctx, W: number, H: number, seed: number): void {
  paintStars(ctx, W, H, 2300, 0.7, 1.5, seed);
  paintStars(ctx, W, H, 460, 1.1, 2.7, seed + 3);
  const random = seeded(seed + 9);
  for (let i = 0; i < 34; i++) {
    ctx.save();
    ctx.translate(random() * W, random() * H);
    ctx.globalAlpha = 0.35 + 0.5 * random();
    paintTwinkle(ctx, 12 + random() * 18, '#dfe9ff');
    ctx.restore();
  }
}

// ───────────── дорожки ─────────────

/** Дымка вдоль дорожек: мягкие клочья. */
function mist(ctx: Ctx, pw: number, seed: number, color: Rgb): void {
  const [puff, p] = sheet(128, 128);
  const g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.4, rgba(color, 0.45));
  g.addColorStop(1, rgba(color, 0));
  p.fillStyle = g;
  p.fillRect(0, 0, 128, 128);
  const rnd = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  along(34, 17, (x, y, a) => {
    const o = (rnd() - 0.5) * pw * 0.4;
    const r = pw * (0.28 + 0.3 * rnd());
    ctx.globalAlpha = 0.07 * (0.5 + rnd());
    ctx.save();
    ctx.translate(x - Math.sin(a) * o, y + Math.cos(a) * o);
    ctx.rotate(a);
    ctx.drawImage(puff, -r * 1.7, -r, r * 3.4, r * 2);
    ctx.restore();
  });
  ctx.restore();
}
/** Звёздная пыль вдоль дорожек, гуще к середине. */
function dust(ctx: Ctx, pw: number, seed: number, colors: readonly Rgb[]): void {
  const rnd = rng(seed);
  along(6, 3, (x, y, a) => {
    const o = (rnd() + rnd() - 1) * pw * 0.44;
    const q = rnd() ** 3;
    ctx.fillStyle = rgba(colors[Math.floor(rnd() * colors.length)], 0.8 * (0.25 + 0.65 * q + 0.1 * rnd()));
    disc(ctx, x - Math.sin(a) * o, y + Math.cos(a) * o, 0.7 + 1.9 * q);
    ctx.fill();
  });
}

// ───────────── сборка ─────────────

/** Искра: сюда можно поставить башню. */
function spark(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const q = i % 2 ? r * 0.2 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fill();
}

export function spaceOf(id: OrganId, organ: Organ): Space {
  const [paleHue, mainHue] = organHue(id).map(rgbOf);
  const cool = COOL[id] ?? 0;
  const pale = mix(mix(paleHue, LIGHT, 0.25), VIOLET, cool * 0.3);
  const main = mix(mainHue, VIOLET, cool);
  const seed = 11 + id.length * 7 + id.charCodeAt(0);
  return {
    ground(ctx, W, H, x0) {
      // мягкое складывается на картинке вдвое мельче и ложится на карту один раз
      const [cv, c] = sheet(W / 2, H / 2);
      c.scale(0.5, 0.5);
      nebula(c, W, H, main, seed);
      wisps(c, W, H, x0, organ, seed + 3);
      spread(ctx, cv, W, H);
      stars(ctx, W, H, seed);
    },
    cell(ctx, x, y, s, c, r) {
      organ.shape(ctx, x, y, s, c, r);
      const fill = ctx.createLinearGradient(0, y - s * 0.46, 0, y + s * 0.46);
      fill.addColorStop(0, rgba(mix(main, [10, 14, 30], 0.62), 0.62));
      fill.addColorStop(1, rgba(mix(main, [6, 8, 18], 0.84), 0.62));
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8;
      ctx.strokeStyle = rgba(main, 0.1);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(pale, 0.55);
      ctx.stroke();
      if (organ.detail) {
        ctx.save();
        ctx.globalAlpha = 0.7;
        organ.detail(ctx, x, y, s, c, r);
        ctx.restore();
      }
      ctx.fillStyle = rgba(pale, 0.62);
      spark(ctx, x, y - s * (organ.lift ?? 0), 11);
    },
    road(ctx, pw) {
      organ.road(ctx, pw);
      mist(ctx, pw, seed, main);
      dust(ctx, pw, seed + 2, [LIGHT, pale, [255, 236, 206]]);
    },
  };
}
