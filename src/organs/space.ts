import { clouds, paintStars, paintTwinkle, seeded } from '../atomParts';
import { t } from '../i18n';
import { organHue, type OrganId } from '../organSigns';
import { FONT } from '../theme';
import { TAU, along, arrows, roadShadow, rng, strokeAll, type Ctx, type Organ, type Rgb } from './kit';

/** Космос поля боя, общий для всех карт: организм — край солнца, вокруг него дальние орбиты, дорожки — орбиты с золотой каймой, места под башни — планеты. Орган виден по цвету туманности, по ткани в ней и по форме планет. */
export interface Space {
  /** Фон на всю карту (W × H; x0 — правый край организма). Рисуется один раз на карту. */
  ground(ctx: Ctx, W: number, H: number, x0: number): void;
  /** Место под башню: центр (x, y), сторона s; c и r — колонка и ряд. */
  cell(ctx: Ctx, x: number, y: number, s: number, c: number, r: number): void;
  /** Дорожки шириной pw с каймой и стрелками хода. */
  road(ctx: Ctx, pw: number): void;
  /** Организм — солнце у левого края карты. */
  sun(ctx: Ctx, x0: number, H: number): void;
}

const LIGHT: Rgb = [226, 236, 255];
const GOLD: Rgb = [255, 210, 122];
const BRONZE: Rgb = [206, 160, 88];
const VIOLET: Rgb = [120, 70, 214];
const NIGHT: Rgb = [8, 10, 20];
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

// ───────────── небо ─────────────

/** Туманность цвета органа и холодная дымка; у краёв карты — цвет ночи. */
function nebula(ctx: Ctx, W: number, H: number, hue: Rgb, seed: number): void {
  const step = 8;
  const rich = 0.62;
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
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cv, 0, 0, W, H);
  ctx.restore();
}

/** Ткань органа: просвечивает в туманности клочьями. */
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
    img.data[i * 4 + 3] = 255 * 0.36 * edge * Math.min(1, 0.18 + Math.max(0, noise[i] - 0.36) * 2.8);
  }
  m.putImageData(img, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  c.imageSmoothingQuality = 'high';
  c.drawImage(mask, 0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cv, 0, 0, W, H);
  ctx.restore();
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

// ───────────── солнце ─────────────

/** Радиус солнца: виден только его край вдоль всей карты; у углов карты край отходит влево не дальше концов дорожек. */
const SUN = 3200;
/** Цвета пламени от тёмного к светлому. */
const FIRE: readonly Rgb[] = [
  [38, 9, 3],
  [112, 34, 6],
  [196, 82, 14],
  [246, 150, 40],
  [255, 208, 104],
  [255, 240, 190],
];
/** Во сколько раз картинка пламени мельче карты. */
const FLAME = 3;
/** Пламя: у кромки солнца светлое, к краю экрана темнее, чтобы не спорить с боем. */
function flame(x0: number, H: number): HTMLCanvasElement {
  const [nw, nh] = [Math.ceil((x0 + 30) / FLAME), Math.ceil(H / FLAME)];
  const [cv, c] = sheet(nw, nh);
  const img = c.createImageData(nw, nh);
  const [wave, fine] = [clouds(nw, nh, 56, 91), clouds(nw, nh, 16, 17)];
  for (let i = 0; i < nw * nh; i++) {
    const [x, y] = [i % nw, Math.floor(i / nw)];
    const deep = SUN - 14 - Math.hypot(x * FLAME - (x0 - SUN), y * FLAME - H / 2);
    const bent = Math.min(nh - 1, Math.max(0, Math.round(y + (wave[i] - 0.5) * 46))) * nw + Math.min(nw - 1, Math.max(0, Math.round(x + (wave[nw * nh - 1 - i] - 0.5) * 46)));
    const thread = 1 - Math.abs(fine[bent] * 2 - 1);
    const v = Math.min(0.999, Math.max(0, 0.6 - 0.46 * Math.min(1, Math.max(0, deep) / 130) ** 0.7 + 0.5 * (thread - 0.72) + 0.14 * wave[i])) * (FIRE.length - 1);
    const [k, f] = [Math.floor(v), v % 1];
    for (let q = 0; q < 3; q++) img.data[i * 4 + q] = FIRE[k][q] + (FIRE[k + 1][q] - FIRE[k][q]) * f;
    img.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, deep / FLAME + 0.5));
  }
  c.putImageData(img, 0, 0);
  return cv;
}

/** Свет над краем солнца и лучи короны; (cx, cy) — центр солнца. */
function corona(ctx: Ctx, W: number, H: number, cx: number, cy: number, seed: number): void {
  const light = (reach: number, stops: readonly (readonly [number, string])[]): CanvasGradient => {
    const fill = ctx.createRadialGradient(cx, cy, SUN, cx, cy, SUN + reach);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = light(690, [
    [0, 'rgba(232,128,44,0.5)'],
    [0.07, 'rgba(232,128,44,0.26)'],
    [0.23, 'rgba(232,128,44,0.11)'],
    [0.51, 'rgba(232,128,44,0.035)'],
    [1, 'rgba(232,128,44,0)'],
  ]);
  ctx.fillRect(0, 0, Math.min(W, cx + SUN + 690), H);
  ctx.fillStyle = light(520, [
    [0, 'rgba(255,196,112,0.2)'],
    [0.35, 'rgba(255,170,88,0.09)'],
    [1, 'rgba(255,140,60,0)'],
  ]);
  const random = seeded(seed);
  for (let i = 0; i < 64; i++) {
    const a = ((i + random()) / 64 - 0.5) * 0.48;
    const long = SUN + 90 + random() ** 2 * 460;
    const half = 0.0004 + random() * 0.0008;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - half) * SUN, cy + Math.sin(a - half) * SUN);
    ctx.lineTo(cx + Math.cos(a) * long, cy + Math.sin(a) * long);
    ctx.lineTo(cx + Math.cos(a + half) * SUN, cy + Math.sin(a + half) * SUN);
    ctx.fill();
  }
  ctx.restore();
}

/** Дальние орбиты вокруг солнца, через одну — с делениями. */
function orbits(ctx: Ctx, cx: number, cy: number): void {
  ctx.lineWidth = 1.8;
  [260, 560, 900, 1270, 1660].forEach((d, k) => {
    const r = SUN + d;
    ctx.strokeStyle = rgba(k % 2 ? [128, 160, 235] : BRONZE, 0.24);
    ctx.beginPath();
    ctx.arc(cx, cy, r, -0.6, 0.6);
    ctx.stroke();
    if (k % 2) return;
    ctx.beginPath();
    for (let i = -120; i <= 120; i++) {
      const a = (i * 14) / r;
      const l = i % 5 ? 7 : 15;
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l));
    }
    ctx.stroke();
  });
}

/** Чёрное кольцо с золотыми делениями по краю солнца, как у ядра древа, и надпись. */
function rim(ctx: Ctx, x0: number, H: number): void {
  const [cx, cy] = [x0 - SUN, H / 2];
  const ring = (r: number, w: number, style: string): void => {
    ctx.strokeStyle = style;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -0.6, 0.6);
    ctx.stroke();
  };
  ring(SUN - 5, 20, 'rgb(5,6,12)');
  ring(SUN - 15, 2.5, 'rgba(255,240,200,0.8)');
  ring(SUN + 5, 3, rgba(GOLD, 0.95));
  ctx.strokeStyle = rgba(GOLD, 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = -90; i <= 90; i++) {
    const a = (i * 11) / SUN;
    const from = SUN - (i % 5 ? 4 : 9);
    ctx.moveTo(cx + Math.cos(a) * from, cy + Math.sin(a) * from);
    ctx.lineTo(cx + Math.cos(a) * (SUN + 3), cy + Math.sin(a) * (SUN + 3));
  }
  ctx.stroke();
  ctx.translate(x0 / 2 - 12, cy);
  ctx.rotate(-Math.PI / 2);
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(30,8,2,0.75)';
  ctx.strokeText(t('organism').toUpperCase(), 0, 0);
  ctx.fillStyle = '#fff6dc';
  ctx.fillText(t('organism').toUpperCase(), 0, 0);
}

// ───────────── дорожки ─────────────

/** Звёздная пыль вдоль дорожек, гуще к середине. */
function dust(ctx: Ctx, pw: number, seed: number, colors: readonly Rgb[]): void {
  const rnd = rng(seed);
  along(5, 2.5, (x, y, a) => {
    const o = (rnd() + rnd() - 1) * pw * 0.44;
    const q = rnd() ** 3;
    ctx.fillStyle = rgba(colors[Math.floor(rnd() * colors.length)], 0.75 * (0.25 + 0.65 * q + 0.1 * rnd()));
    ctx.beginPath();
    ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 0.7 + 1.9 * q, 0, TAU);
    ctx.fill();
  });
}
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
/** Деления вдоль краёв дорожек, как на кольце солнца; half — от середины дорожки до начала делений. */
function ticks(ctx: Ctx, half: number): void {
  ctx.strokeStyle = rgba(GOLD, 0.4);
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  let n = 0;
  along(12, 6, (x, y, a) => {
    const l = n++ % 5 ? 4 : 7.2;
    for (const k of [-1, 1]) {
      ctx.moveTo(x - Math.sin(a) * k * half, y + Math.cos(a) * k * half);
      ctx.lineTo(x - Math.sin(a) * k * (half + l), y + Math.cos(a) * k * (half + l));
    }
  });
  ctx.stroke();
}

// ───────────── сборка ─────────────

/** Искра на планете: сюда можно поставить башню. */
function spark(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = rgba(mix(GOLD, LIGHT, 0.4), 0.6);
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
  const seed = 3 + id.length * 11 + id.charCodeAt(0);
  /** Пламя одно на оба левых куска карты. */
  let fire: HTMLCanvasElement | null = null;
  return {
    ground(ctx, W, H, x0) {
      const [cx, cy] = [x0 - SUN, H / 2];
      // мягкое складывается на картинке вдвое мельче и ложится на карту один раз
      const [cv, c] = sheet(W / 2, H / 2);
      c.scale(0.5, 0.5);
      nebula(c, W, H, main, seed);
      wisps(c, W, H, x0, organ, seed + 3);
      corona(c, W, H, cx, cy, seed);
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(cv, 0, 0, W, H);
      ctx.restore();
      stars(ctx, W, H, seed);
      orbits(ctx, cx, cy);
    },
    cell(ctx, x, y, s, c, r) {
      // свет солнца слева, справа ночь
      const across = (stops: readonly (readonly [number, string])[]): CanvasGradient => {
        const g = ctx.createLinearGradient(x - s * 0.46, 0, x + s * 0.46, 0);
        for (const [at, color] of stops) g.addColorStop(at, color);
        return g;
      };
      organ.shape(ctx, x, y, s, c, r);
      ctx.fillStyle = across([
        [0, rgba(mix(mix(main, GOLD, 0.25), NIGHT, 0.5), 0.86)],
        [0.45, rgba(mix(main, NIGHT, 0.76), 0.8)],
        [1, 'rgba(5,7,15,0.8)'],
      ]);
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = across([
        [0, rgba(mix(GOLD, pale, 0.25), 0.9)],
        [0.4, rgba(pale, 0.42)],
        [1, rgba(pale, 0.16)],
      ]);
      ctx.stroke();
      spark(ctx, x, y, 11);
    },
    road(ctx, pw) {
      roadShadow(ctx, pw + 30, '3,5,12', 0.7, 22);
      strokeAll(ctx, pw + 26, rgba(BRONZE, 0.3));
      strokeAll(ctx, pw + 23, 'rgb(6,8,16)');
      strokeAll(ctx, pw + 5, rgba(mix(BRONZE, GOLD, 0.45), 1));
      strokeAll(ctx, pw, 'rgb(4,6,13)');
      ticks(ctx, pw / 2 + 4);
      mist(ctx, pw, seed, mix(main, [255, 170, 90], 0.3));
      dust(ctx, pw, seed + 2, [LIGHT, GOLD, pale]);
      arrows(ctx, rgba(GOLD, 0.6));
    },
    sun(ctx, x0, H) {
      fire ??= flame(x0, H);
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fire, 0, 0, fire.width * FLAME, fire.height * FLAME);
      rim(ctx, x0, H);
      ctx.restore();
    },
  };
}
