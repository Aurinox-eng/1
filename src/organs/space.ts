import { clouds, paintStars, paintTwinkle, seeded } from '../atomParts';
import { t } from '../i18n';
import { BLOCKED_TILES, LEVEL, PATH_TILES, cellKey } from '../level';
import { organHue, organStars, paintOrgan, type OrganId } from '../organSigns';
import { FONT } from '../theme';
import { TAU, along, blob, rng, roadShadow, skin, strokeAll, arrows, type Ctx, type Organ, type Rgb } from './kit';

/** Проба трёх видов поля боя «космос» (?kosmos=1, 2, 3 в адресе); 0 — карта без космоса. Останется один вид, остальное уйдёт. */
export type Space = 0 | 1 | 2 | 3;
export const SPACE: Space = ((): Space => {
  const n = Number(new URLSearchParams(window.location.search).get('kosmos'));
  return n === 1 || n === 2 || n === 3 ? n : 0;
})();

const rgbOf = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const rgba = (c: Rgb, a: number): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w);
  cv.height = Math.ceil(h);
  return [cv, cv.getContext('2d')!];
}

/** Небо карты: туманность цвета органа и холодная дымка; у краёв карты — цвет ночи. `rich` — сколько в ней света. */
export function paintDeep(ctx: Ctx, W: number, H: number, hue: Rgb, seed: number, rich: number): void {
  const step = 8;
  const [nw, nh] = [Math.ceil(W / step), Math.ceil(H / step)];
  const [cv, c] = sheet(nw, nh);
  const img = c.createImageData(nw, nh);
  const [big, wide, fine] = [clouds(nw, nh, 56, seed), clouds(nw, nh, 40, seed + 17), clouds(nw, nh, 20, seed + 31)];
  const px = img.data;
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

/** Звёзды карты: пыль, крупные и несколько с лучами. */
export function paintField(ctx: Ctx, W: number, H: number, seed: number): void {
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

/** Искра вместо «+»: те же четыре конца, но звезда — место под башню. */
export function spark(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const q = i % 2 ? r * 0.2 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fill();
}

// ───────────── общее для трёх видов ─────────────

const LIGHT: Rgb = [226, 236, 255];
const GOLD: Rgb = [255, 210, 122];
const VIOLET: Rgb = [120, 70, 214];
/** Красные органы уходят в пурпур: красная туманность снова стала бы «мясом». */
const COOL: Partial<Record<OrganId, number>> = { blood: 0.42, heart: 0.3, liver: 0.3 };
interface Tone {
  light: Rgb;
  main: Rgb;
}
function toneOf(id: OrganId): Tone {
  const [light, main] = organHue(id).map(rgbOf);
  const k = COOL[id] ?? 0;
  return { light: mix(mix(light, LIGHT, 0.25), VIOLET, k * 0.3), main: mix(main, VIOLET, k) };
}
/** Форма клетки у органов, которые рисуют её без общей площадки. */
const OWN: Partial<Record<OrganId, (ctx: Ctx, x: number, y: number, s: number, c: number, r: number) => void>> = {
  lungs: (ctx, x, y, s, c, r) => blob(ctx, x, y, s * 0.42, 6, 0.1, (c * 7 + r * 5) % 6),
  bladder: (ctx, x, y, s) => {
    ctx.beginPath();
    ctx.arc(x, y, s * 0.45, 0, TAU);
  },
  liver: (ctx, x, y, s, c, r) => {
    const rnd = rng(c * 83 + r * 199 + 3);
    const n = 5 + Math.floor(rnd() * 3);
    const turn = rnd() * TAU;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + (rnd() - 0.5) * 0.22;
      ctx.lineTo(x + Math.cos(a) * s * 0.48, y + Math.sin(a) * s * 0.48);
    }
    ctx.closePath();
  },
};
/** Рисует клетку органа своей площадкой `draw` по его форме; `detail` — сколько оставить от узора внутри (0…1). */
function cellAs(ctx: Ctx, id: OrganId, organ: Organ, x: number, y: number, s: number, c: number, r: number, detail: number, draw: (shape: () => void) => void, mark: string): void {
  const sign = (cx: Ctx, px: number, py: number): void => {
    cx.globalAlpha = 1;
    spark(cx, px, py, 11, mark);
  };
  const own = OWN[id];
  if (own) {
    draw(() => own(ctx, x, y, s, c, r));
    sign(ctx, x, y);
    return;
  }
  const world = ctx.getTransform();
  skin.pad = (cx, shape) => {
    const local = cx.getTransform();
    draw(() => {
      cx.setTransform(local);
      shape();
      cx.setTransform(world);
    });
    cx.setTransform(local);
    cx.globalAlpha = detail;
  };
  skin.plus = sign;
  organ.cell(ctx, x, y, s, c, r);
  skin.pad = null;
  skin.plus = null;
}
/** Звёздная пыль вдоль дорожек: гуще к середине. */
function dust(ctx: Ctx, pw: number, step: number, seed: number, colors: readonly Rgb[], power: number): void {
  const rnd = rng(seed);
  along(step, step / 2, (x, y, a) => {
    const o = (rnd() + rnd() - 1) * pw * 0.44;
    const q = rnd() ** 3;
    ctx.fillStyle = rgba(colors[Math.floor(rnd() * colors.length)], power * (0.25 + 0.65 * q + 0.1 * rnd()));
    ctx.beginPath();
    ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 0.7 + 1.9 * q, 0, TAU);
    ctx.fill();
  });
}
/** Дымка вдоль дорожек: мягкие клочья. */
function mist(ctx: Ctx, pw: number, step: number, seed: number, color: Rgb, alpha: number): void {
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
  along(step, step / 2, (x, y, a) => {
    const o = (rnd() - 0.5) * pw * 0.4;
    const r = pw * (0.28 + 0.3 * rnd());
    ctx.globalAlpha = alpha * (0.5 + rnd());
    ctx.save();
    ctx.translate(x - Math.sin(a) * o, y + Math.cos(a) * o);
    ctx.rotate(a);
    ctx.drawImage(puff, -r * 1.7, -r, r * 3.4, r * 2);
    ctx.restore();
  });
  ctx.restore();
}
/** Деления вдоль края дорожек, как на кольце ядра. */
function ticks(ctx: Ctx, half: number, step: number, long: number, style: string, width: number): void {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  let n = 0;
  along(step, step / 2, (x, y, a) => {
    const l = n++ % 5 ? long : long * 1.8;
    for (const k of [-1, 1]) {
      ctx.moveTo(x - Math.sin(a) * k * half, y + Math.cos(a) * k * half);
      ctx.lineTo(x - Math.sin(a) * k * (half + l), y + Math.cos(a) * k * (half + l));
    }
  });
  ctx.stroke();
}

export interface SpaceLook {
  ground(ctx: Ctx, W: number, H: number, x0: number, organ: Organ): void;
  cell(ctx: Ctx, organ: Organ, x: number, y: number, s: number, c: number, r: number): void;
  road(ctx: Ctx, organ: Organ, pw: number): void;
  /** Стенка организма; null — обычная. */
  wall: ((ctx: Ctx, x0: number, H: number) => void) | null;
}

/** Мягкая часть фона (туманность, ткань, свет): складывается на картинке вдвое мельче и ложится на карту один раз. */
function soft(ctx: Ctx, W: number, H: number, draw: (c: Ctx) => void): void {
  const [cv, c] = sheet(W / 2, H / 2);
  c.scale(0.5, 0.5);
  draw(c);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cv, 0, 0, W, H);
  ctx.restore();
}

/** Ткань органа, видная клочьями, как туманность; `power` — насколько она заметна. */
function wisps(ctx: Ctx, W: number, H: number, x0: number, organ: Organ, seed: number, power: number): void {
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
    img.data[i * 4 + 3] = 255 * power * edge * Math.min(1, 0.18 + Math.max(0, noise[i] - 0.36) * 2.8);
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

// ───────────── 3. Туманность: ткань органа светится в космосе ─────────────

function nebula(id: OrganId): SpaceLook {
  const tone = toneOf(id);
  const seed = 11 + id.length * 7 + id.charCodeAt(0);
  return {
    wall: null,
    ground(ctx, W, H, x0, organ) {
      soft(ctx, W, H, (c) => {
        paintDeep(c, W, H, tone.main, seed, 0.72);
        wisps(c, W, H, x0, organ, seed + 3, 0.72);
      });
      paintField(ctx, W, H, seed);
    },
    cell(ctx, organ, x, y, s, c, r) {
      cellAs(
        ctx, id, organ, x, y, s, c, r, 0.7,
        (shape) => {
          shape();
          const g = ctx.createLinearGradient(0, y - s * 0.46, 0, y + s * 0.46);
          g.addColorStop(0, rgba(mix(tone.main, [10, 14, 30], 0.62), 0.62));
          g.addColorStop(1, rgba(mix(tone.main, [6, 8, 18], 0.84), 0.62));
          ctx.fillStyle = g;
          ctx.fill();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 8;
          ctx.strokeStyle = rgba(tone.main, 0.1);
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.strokeStyle = rgba(tone.light, 0.55);
          ctx.stroke();
        },
        rgba(tone.light, 0.62),
      );
    },
    road(ctx, organ, pw) {
      organ.road(ctx, pw);
      mist(ctx, pw, 34, seed, tone.main, 0.07);
      dust(ctx, pw, 6, seed + 2, [LIGHT, tone.light, [255, 236, 206]], 0.8);
    },
  };
}

// ───────────── 2. Созвездия: звёздный атлас, орган — огромный знак ─────────────

function atlas(id: OrganId): SpaceLook {
  const tone = toneOf(id);
  const seed = 5 + id.length * 13 + id.charCodeAt(1);
  return {
    wall: null,
    ground(ctx, W, H, x0) {
      soft(ctx, W, H, (c) => paintDeep(c, W, H, tone.main, seed, 0.62));
      paintField(ctx, W, H, seed);
      const [cx, cy, R] = [x0 + (W - x0) / 2, H / 2, H * 0.47];
      ctx.save();
      ctx.translate(cx, cy);
      // сетка атласа
      ctx.strokeStyle = rgba([150, 176, 235], 0.13);
      ctx.lineWidth = 1.5;
      for (const k of [0.34, 0.67, 1.34]) {
        ctx.beginPath();
        ctx.arc(0, 0, R * k, 0, TAU);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.13;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 0.34, Math.sin(a) * R * 0.34);
        ctx.lineTo(Math.cos(a) * R * 1.6, Math.sin(a) * R * 1.6);
        ctx.stroke();
      }
      // обод с делениями
      ctx.strokeStyle = rgba(GOLD, 0.34);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.02, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 180; i++) {
        const a = (i / 180) * TAU;
        const l = i % 5 ? 9 : 20;
        ctx.moveTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02);
        ctx.lineTo(Math.cos(a) * (R * 1.02 - l), Math.sin(a) * (R * 1.02 - l));
      }
      ctx.stroke();
      // знак органа
      for (const w of [0.13, 0.1, 0.075, 0.052, 0.034]) paintOrgan(ctx, id, R * 0.9, rgba(tone.main, 0.036), w);
      paintOrgan(ctx, id, R * 0.9, rgba(mix(tone.light, tone.main, 0.4), 0.27), 0.0036);
      for (const [x, y] of organStars(id)) {
        ctx.save();
        ctx.translate(x * R * 0.9, y * R * 0.9);
        paintTwinkle(ctx, 26, '#ffffff');
        ctx.restore();
      }
      ctx.restore();
    },
    cell(ctx, organ, x, y, s, c, r) {
      // тонкие связи с соседями справа и снизу
      ctx.strokeStyle = rgba(tone.light, 0.24);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (isFree(c + 1, r)) {
        ctx.moveTo(x + s * 0.35, y);
        ctx.lineTo(x + s * 0.65, y);
      }
      if (isFree(c, r + 1)) {
        ctx.moveTo(x, y + s * 0.35);
        ctx.lineTo(x, y + s * 0.65);
      }
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(0.74, 0.74);
      ctx.translate(-x, -y);
      cellAs(
        ctx, id, organ, x, y, s, c, r, 0,
        (shape) => {
          shape();
          ctx.fillStyle = 'rgba(5,7,16,0.66)';
          ctx.fill();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 11;
          ctx.strokeStyle = rgba(tone.main, 0.12);
          ctx.stroke();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = rgba(tone.light, 0.62);
          ctx.stroke();
        },
        rgba(tone.light, 0.78),
      );
      ctx.restore();
    },
    road(ctx, _organ, pw) {
      roadShadow(ctx, pw + 6, tone.main.map(Math.round).join(','), 0.34, 34);
      strokeAll(ctx, pw + 5, rgba(mix(tone.light, tone.main, 0.35), 1));
      strokeAll(ctx, pw, 'rgb(5,7,15)');
      mist(ctx, pw, 26, seed, mix(tone.main, [120, 150, 230], 0.35), 0.11);
      dust(ctx, pw, 3.2, seed + 2, [LIGHT, LIGHT, tone.light, [255, 232, 200]], 0.85);
      ticks(ctx, pw / 2 + 7, 15, 6, rgba(tone.light, 0.3), 1.5);
      arrows(ctx, rgba(tone.light, 0.55));
    },
  };
}
const isFree = (c: number, r: number): boolean => c < LEVEL.cols && r < LEVEL.rows && !PATH_TILES.has(cellKey(c, r)) && !BLOCKED_TILES.has(cellKey(c, r));


// ───────────── 1. Солнце и орбиты: организм — солнце древа, дорожки — золотые орбиты ─────────────

/** Радиус солнца: виден только его край вдоль всей карты; у углов карты край отходит влево не дальше концов дорожек. */
const SUN = 3200;
const FIRE: readonly Rgb[] = [[38, 9, 3], [112, 34, 6], [196, 82, 14], [246, 150, 40], [255, 208, 104], [255, 240, 190]];

/** Во сколько раз картинка пламени мельче карты. */
const FLAME = 3;
/** Пламя солнца у левого края карты: у кромки светлое, к краю экрана темнее, чтобы не спорить с боем. */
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

/** Свет солнца над его краем и лучи короны; (cx, cy) — центр солнца. */
function corona(c: Ctx, W: number, H: number, cx: number, cy: number, seed: number): void {
  const light = (reach: number, stops: [number, string][]): CanvasGradient => {
    const fill = c.createRadialGradient(cx, cy, SUN, cx, cy, SUN + reach);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  };
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = light(690, [[0, 'rgba(232,128,44,0.5)'], [0.07, 'rgba(232,128,44,0.26)'], [0.23, 'rgba(232,128,44,0.11)'], [0.51, 'rgba(232,128,44,0.035)'], [1, 'rgba(232,128,44,0)']]);
  c.fillRect(0, 0, Math.min(W, cx + SUN + 690), H);
  c.fillStyle = light(520, [[0, 'rgba(255,196,112,0.2)'], [0.35, 'rgba(255,170,88,0.09)'], [1, 'rgba(255,140,60,0)']]);
  const random = seeded(seed);
  for (let i = 0; i < 64; i++) {
    const a = ((i + random()) / 64 - 0.5) * 0.48;
    const long = SUN + 90 + random() ** 2 * 460;
    const half = 0.0004 + random() * 0.0008;
    c.beginPath();
    c.moveTo(cx + Math.cos(a - half) * SUN, cy + Math.sin(a - half) * SUN);
    c.lineTo(cx + Math.cos(a) * long, cy + Math.sin(a) * long);
    c.lineTo(cx + Math.cos(a + half) * SUN, cy + Math.sin(a + half) * SUN);
    c.fill();
  }
  c.restore();
}

function solar(id: OrganId): SpaceLook {
  const tone = toneOf(id);
  const seed = 3 + id.length * 11 + id.charCodeAt(0);
  const bronze: Rgb = [206, 160, 88];
  let fire: HTMLCanvasElement | null = null;
  return {
    ground(ctx, W, H, x0, organ) {
      const [cx, cy] = [x0 - SUN, H / 2];
      soft(ctx, W, H, (c) => {
        paintDeep(c, W, H, tone.main, seed, 0.62);
        wisps(c, W, H, x0, organ, seed + 3, 0.36);
        corona(c, W, H, cx, cy, seed);
      });
      paintField(ctx, W, H, seed);
      // дальние орбиты вокруг солнца
      [260, 560, 900, 1270, 1660].forEach((d, k) => {
        ctx.strokeStyle = rgba(k % 2 ? [128, 160, 235] : bronze, 0.24);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, SUN + d, -0.6, 0.6);
        ctx.stroke();
        if (k % 2) return;
        ctx.beginPath();
        for (let i = -120; i <= 120; i++) {
          const a = (i * 14) / (SUN + d);
          const l = i % 5 ? 7 : 15;
          ctx.moveTo(cx + Math.cos(a) * (SUN + d), cy + Math.sin(a) * (SUN + d));
          ctx.lineTo(cx + Math.cos(a) * (SUN + d + l), cy + Math.sin(a) * (SUN + d + l));
        }
        ctx.stroke();
      });
    },
    cell(ctx, organ, x, y, s, c, r) {
      cellAs(
        ctx, id, organ, x, y, s, c, r, 0,
        (shape) => {
          // планета: свет солнца слева, справа ночь
          shape();
          const g = ctx.createLinearGradient(x - s * 0.46, 0, x + s * 0.46, 0);
          g.addColorStop(0, rgba(mix(mix(tone.main, GOLD, 0.25), [8, 10, 20], 0.5), 0.86));
          g.addColorStop(0.45, rgba(mix(tone.main, [8, 10, 20], 0.76), 0.8));
          g.addColorStop(1, 'rgba(5,7,15,0.8)');
          ctx.fillStyle = g;
          ctx.fill();
          const rim = ctx.createLinearGradient(x - s * 0.46, 0, x + s * 0.46, 0);
          rim.addColorStop(0, rgba(mix(GOLD, tone.light, 0.25), 0.9));
          rim.addColorStop(0.4, rgba(tone.light, 0.42));
          rim.addColorStop(1, rgba(tone.light, 0.16));
          ctx.lineJoin = 'round';
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = rim;
          ctx.stroke();
        },
        rgba(mix(GOLD, LIGHT, 0.4), 0.6),
      );
    },
    road(ctx, _organ, pw) {
      roadShadow(ctx, pw + 30, '3,5,12', 0.7, 22);
      strokeAll(ctx, pw + 26, rgba(bronze, 0.3));
      strokeAll(ctx, pw + 23, 'rgb(6,8,16)');
      strokeAll(ctx, pw + 5, rgba(mix(bronze, GOLD, 0.45), 1));
      strokeAll(ctx, pw, 'rgb(4,6,13)');
      ticks(ctx, pw / 2 + 4, 12, 4, rgba(GOLD, 0.4), 1.4);
      mist(ctx, pw, 34, seed, mix(tone.main, [255, 170, 90], 0.3), 0.07);
      dust(ctx, pw, 5, seed + 2, [LIGHT, GOLD, tone.light], 0.75);
      arrows(ctx, rgba(GOLD, 0.6));
    },
    wall(ctx, x0, H) {
      fire ??= flame(x0, H);
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      // чёрное кольцо с делениями вокруг солнца, как у ядра древа
      const ring = (r: number, w: number, style: string): void => {
        ctx.strokeStyle = style;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(x0 - SUN, H / 2, r, -0.6, 0.6);
        ctx.stroke();
      };
      ctx.drawImage(fire, 0, 0, fire.width * FLAME, fire.height * FLAME);
      ring(SUN - 5, 20, 'rgb(5,6,12)');
      ring(SUN - 15, 2.5, 'rgba(255,240,200,0.8)');
      ring(SUN + 5, 3, rgba(GOLD, 0.95));
      ctx.strokeStyle = rgba(GOLD, 0.7);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = -90; i <= 90; i++) {
        const a = (i * 11) / SUN;
        const from = SUN - (i % 5 ? 4 : 9);
        ctx.moveTo(x0 - SUN + Math.cos(a) * from, H / 2 + Math.sin(a) * from);
        ctx.lineTo(x0 - SUN + Math.cos(a) * (SUN + 3), H / 2 + Math.sin(a) * (SUN + 3));
      }
      ctx.stroke();
      ctx.translate(x0 / 2 - 12, H / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.font = `bold 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(30,8,2,0.75)';
      ctx.strokeText(t('organism').toUpperCase(), 0, 0);
      ctx.fillStyle = '#fff6dc';
      ctx.fillText(t('organism').toUpperCase(), 0, 0);
      ctx.restore();
    },
  };
}

export function spaceLook(id: OrganId): SpaceLook | null {
  return SPACE === 1 ? solar(id) : SPACE === 2 ? atlas(id) : SPACE === 3 ? nebula(id) : null;
}
