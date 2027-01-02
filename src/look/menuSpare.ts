import type Phaser from 'phaser';
import { bakeCanvasArt } from '../art';
import { t } from '../i18n';
import { getLang } from '../lang';
import { blob, dice, flesh, fur, huesOf, round, veins } from './bugBrush';
import { lookKey } from './files';
import { TITLE_FONT } from './fonts';
import { SHIPS, TITAN, type Ship } from './menuStage';
import { INK, TAU, box, disc, inside, line, poly, polar, rgba, ring, type Pen, type Point } from './pen';

/**
 * Запасные картинки заставки, нарисованные кодом. Готовые изображения (src/look/menu, формат WebP) открываются не везде: Safari до 14-й версии этого формата не знает,
 * а при плохой связи файл может не прийти. Движок тогда рисует на их месте зелёные рамки. Здесь те же вещи плоским рисунком, как в бою: размеры и места деталей прежние,
 * поэтому заставка собирается и движется как обычно (src/look/menuStage.ts).
 */
interface Spare {
  /** Рамка в пикселях экрана игры, середина — в начале координат. */
  w: number;
  h: number;
  /** Точек картинки на пиксель экрана: у мягкого света меньше. */
  density: number;
  paint: (c: Pen) => void;
}

type Stops = readonly (readonly [at: number, color: string])[];
const filled = (g: CanvasGradient, stops: Stops): CanvasGradient => {
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
};
/** Свет от середины к радиусу r. */
const spot = (c: Pen, x: number, y: number, r: number, stops: Stops): CanvasGradient => filled(c.createRadialGradient(x, y, 0, x, y, r), stops);
/** Переход сверху вниз. */
const fall = (c: Pen, from: number, to: number, stops: Stops): CanvasGradient => filled(c.createLinearGradient(0, from, 0, to), stops);
const GOLD: Stops = [[0, '#fff0c9'], [0.3, INK.gold], [0.62, INK.goldMid], [1, INK.goldDeep]];
const ENAMEL: Stops = [[0, '#ffffff'], [0.5, '#dfe6f8'], [1, '#8494c4']];

/** Небо: тёмная ночь, по сторонам от солнца — одинаковые синие и лиловые пятна. */
const sky: Spare = {
  w: 1360, h: 765, density: 0.5,
  paint: (c) => {
    c.fillStyle = '#03040c';
    c.fillRect(-680, -383, 1360, 766);
    for (const s of [-1, 1])
      for (const [x, y, r, color] of [[470, -150, 330, '30,52,150'], [600, 180, 300, '78,34,132'], [330, 330, 260, '18,70,120']] as const)
        disc(c, s * x, y, r, spot(c, s * x, y, r, [[0, `rgba(${color},0.42)`], [0.5, `rgba(${color},0.16)`], [1, `rgba(${color},0)`]]));
  },
};

/** Лучи короны на чёрном: слой складывается с небом. `sun` — вместе с солнцем. */
const rays = (seed: number, count: number, sun: boolean): Spare => ({
  w: 1200, h: 1200, density: 0.5,
  paint: (c) => {
    c.fillStyle = '#000000';
    c.fillRect(-600, -600, 1200, 1200);
    c.globalCompositeOperation = 'lighter';
    const roll = dice(seed);
    c.fillStyle = spot(c, 0, 0, 600, [[0, 'rgba(255,170,84,0.5)'], [0.36, 'rgba(255,160,76,0.4)'], [0.6, 'rgba(255,146,64,0.16)'], [0.94, 'rgba(255,140,60,0)']]);
    for (let i = 0; i < count; i++) {
      const [a, half] = [((i + roll() * 0.8) * TAU) / count, 0.012 + 0.045 * roll() ** 2];
      c.globalAlpha = 0.2 + 0.7 * roll();
      poly(c, [[0, 0], polar(a - half, 600), polar(a + half, 600)]);
      c.fill();
    }
    c.globalAlpha = 1;
    if (sun) disc(c, 0, 0, 600, spot(c, 0, 0, 600, [[0, '#fff4c8'], [0.3, '#ffe7a0'], [0.36, 'rgba(255,182,88,0.8)'], [0.5, 'rgba(214,118,44,0.32)'], [0.85, 'rgba(120,60,20,0)']]));
  },
});

const GERM = huesOf(0x35f08a);
/** Жгут бактерии: толстый у тела, плавно изгибается и сужается к кончику. */
function tendril(c: Pen, a: number, len: number, width: number, sway: number): void {
  const [left, right]: [Point[], Point[]] = [[], []];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    const [along, side] = [TITAN.body * 0.8 + len * k, Math.sin(k * 5.4) * sway * k];
    const half = (width * (1 - k) ** 0.8) / 2 + 0.6;
    left.push([along, side - half]);
    right.unshift([along, side + half]);
  }
  inside(c, 0, 0, a, 1, () => {
    poly(c, [...left, ...right]);
    c.fill();
  });
}

/** Прожилки: на теле приглушённые, в слое света те же самые, но яркие (`power` от 0 до 1). Ореол — широкие слабые линии под узкой яркой: размытая тень на такой картинке рисуется в десять раз дольше. */
function web(c: Pen, power: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [width, share] of [[26, 0.07], [16, 0.12], [6, 1]]) veins(c, 0, TITAN.body * 0.86, { ...GERM, hot: rgba(GERM.color, power * share) }, 11, 8, width, 1, 2);
  c.restore();
}

/** Исполинская бактерия: жгуты через равные углы, ворс в два ряда, тёмное тело со светящимся краем. */
const titan: Spare = {
  w: TITAN.w, h: TITAN.w, density: 1.25,
  paint: (c) => {
    const r = TITAN.body;
    c.fillStyle = spot(c, 0, 0, TITAN.w / 2, [[0.3, GERM.root], [0.55, '#1fae5f'], [0.8, GERM.rim], [1, '#d8ffc9']]);
    // слева и справа одинаково; у надписей сверху и снизу жгуты короче
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * TAU) / 12;
      tendril(c, a, 110 + 170 * Math.abs(Math.cos(a)), 19, 26 * Math.sign(Math.cos(a) * Math.sin(a * 3)));
    }
    fur(c, 170, 5, r * 0.62, r * 0.026, 0.1, GERM, round(r * 0.9));
    fur(c, 130, 8, r * 0.44, r * 0.03, 0.4, { ...GERM, hot: GERM.rim, rim: '#1c9a55' }, round(r * 0.92));
    blob(c, (a) => r * (1 + 0.012 * Math.sin(a * 6)));
    flesh(c, 0, r, GERM, 7);
    web(c, 0.55);
  },
};
const onBlack = (density: number, paint: Spare['paint']): Spare => ({
  w: TITAN.w, h: TITAN.w, density,
  paint: (c) => {
    c.fillStyle = '#000000';
    c.fillRect(-TITAN.w / 2, -TITAN.w / 2, TITAN.w, TITAN.w);
    paint(c);
  },
});
/** Отсвет по краю тела и свет прожилок: складываются с телом, прожилки мерцают. */
const titanHalo = onBlack(0.5, (c) => {
  const r = TITAN.body;
  disc(c, 0, 0, r * 1.7, spot(c, 0, 0, r * 1.7, [[0.46, 'rgba(53,240,138,0)'], [0.59, 'rgba(53,240,138,0.3)'], [1, 'rgba(53,240,138,0)']]));
});
const titanGlow = onBlack(1, (c) => web(c, 1));

/** Капсула эскадры: хвост белый, нос прозрачный с синими зёрнами, посередине золотое кольцо. Нос — там же, где у картинки: оттуда вылетает заряд. */
const capsule = ({ w, nose: [nx, ny], art }: Ship): Spare => ({
  w, h: w, density: 2,
  paint: (c) =>
    inside(c, 0, 0, Math.atan2(ny, nx), 1, () => {
      const [long, r] = [Math.hypot(nx, ny) * w, w * 0.2];
      const at = long * 0.12;
      const body = (): void => box(c, -long, -r, long * 2, r * 2, r);
      c.save();
      body();
      c.clip();
      c.fillStyle = fall(c, -r, r, ENAMEL);
      c.fillRect(-long, -r, long * 2, r * 2);
      c.fillStyle = fall(c, -r, r, [[0, '#8fd2ff'], [0.45, '#3f8bf6'], [1, '#163a9c']]);
      c.fillRect(at, -r, long, r * 2);
      const roll = dice(art.charCodeAt(4));
      for (let i = 0; i < 46; i++) disc(c, at + roll() * (long - at), (roll() * 2 - 1) * r, r * (0.09 + 0.1 * roll()), ['#bfe6ff', '#5fb0ff', '#2a66da', '#1b48b4', '#ffe9b4'][i % 5]);
      c.fillStyle = '#1c2f8c';
      c.fillRect(-long * 0.42, -r, w * 0.045, r * 2);
      // длинный блик сверху
      c.fillStyle = 'rgba(255,255,255,0.55)';
      box(c, -long + r * 0.55, -r * 0.72, long * 2 - r * 1.1, r * 0.2, r * 0.1);
      c.fill();
      c.restore();
      c.lineWidth = Math.max(1.6, w * 0.011);
      c.strokeStyle = INK.dark;
      body();
      c.stroke();
      c.fillStyle = fall(c, -r, r, GOLD);
      box(c, at - w * 0.028, -r * 1.07, w * 0.056, r * 2.14, w * 0.016);
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = INK.goldDeep;
      c.stroke();
    }),
});

/** Кровяные клетки: шесть кадров, у каждого свой наклон. */
const CELL = 210;
const cells: Spare = {
  w: CELL * 3, h: CELL * 2, density: 1,
  paint: (c) =>
    ([[1, 0], [0.6, 0.9], [0.5, -0.2], [0.94, 0.4], [1, 0], [0.48, -0.7]] as const).forEach(([squash, turn], i) => {
      const r = CELL * 0.44;
      inside(c, ((i % 3) - 1) * CELL, (Math.floor(i / 3) - 0.5) * CELL, turn, 1, () => {
        c.scale(1, squash);
        disc(c, 0, 0, r, spot(c, 0, 0, r, [[0, '#4a0713'], [0.42, '#5d0a1a'], [0.72, '#9c1730'], [1, '#6a0d20']]));
        ring(c, 0, 0, r - 3, 5, 'rgba(255,150,110,0.55)', -0.6, 1.3);
      });
    }),
};

/** Главная кнопка: капсула с белыми концами и синей серединой в золотых кольцах. */
const play: Spare = {
  w: 358, h: 114, density: 2,
  paint: (c) => {
    const [w, r, at] = [165, 44, 97];
    c.save();
    box(c, -w, -r, w * 2, r * 2, r);
    c.clip();
    c.fillStyle = fall(c, -r, r, ENAMEL);
    c.fillRect(-w, -r, w * 2, r * 2);
    c.fillStyle = fall(c, -r, r, [[0, '#5476ec'], [0.45, '#2359d8'], [1, '#2f8bff']]);
    c.fillRect(-at, -r, at * 2, r * 2);
    c.fillStyle = 'rgba(255,255,255,0.5)';
    box(c, -124, -28, 248, 8, 4);
    c.fill();
    c.restore();
    c.lineWidth = 2;
    c.strokeStyle = INK.dark;
    box(c, -w, -r, w * 2, r * 2, r);
    c.stroke();
    for (const s of [-1, 1]) {
      c.fillStyle = fall(c, -r, r, GOLD);
      box(c, s * at - 4.5, -r - 3, 9, r * 2 + 6, 3);
      c.fill();
    }
  },
};
/** Кнопка раздела: тёмно-синее стекло в золотой оправе. */
const section: Spare = {
  w: 288, h: 84, density: 2,
  paint: (c) => {
    box(c, -135, -35, 270, 70, 35);
    c.fillStyle = fall(c, -35, 35, [[0, '#1a2a72'], [0.5, '#0b1444'], [1, '#070c2c']]);
    c.fill();
    c.lineWidth = 2.6;
    c.strokeStyle = fall(c, -35, 35, GOLD);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    box(c, -100, -21, 200, 5, 2.5);
    c.fill();
  },
};

/** Ширина логотипа и его слов: у каждого языка своя (в тех же пропорциях, что у картинок). */
const LOGO_W = 560;
const WORDS = { ru: { top: 528, bottom: 528, drop: 7 }, en: { top: 372, bottom: 528, drop: 0 } };
/** Слово шириной `w` по середине рамки, ниже на `drop` (место для «Й»): сперва толстые обводки, потом буквы. `fill` — цвет букв по их высоте. */
function word(c: Pen, text: string, w: number, drop: number, edges: readonly (readonly [width: number, color: string])[], fill: (cap: number) => CanvasGradient): void {
  c.font = `800 100px ${TITLE_FONT}`;
  c.font = `800 ${(100 * w) / c.measureText(text).width}px ${TITLE_FONT}`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  const cap = c.measureText('H').actualBoundingBoxAscent;
  const y = drop + cap / 2;
  for (const [width, color] of edges) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.strokeText(text, 0, y);
  }
  c.fillStyle = fill(cap);
  c.fillText(text, 0, y);
}
/** Три строки названия: белое слово, золотое «против» между двумя чертами, зелёное слово. */
function logo(): Record<string, Spare> {
  const lang = getLang();
  const [top, middle, bottom] = t('gameTitle').toUpperCase().split(' ');
  const { top: wide, bottom: low, drop } = WORDS[lang];
  return {
    [`logo-${lang}-a`]: { w: LOGO_W, h: 98, density: 2, paint: (c) => word(c, top, wide, 0, [[15, '#2743c8'], [6, INK.goldMid]], (cap) => fall(c, -cap / 2, cap / 2, [[0, '#ffffff'], [0.55, '#eef2ff'], [1, '#b9c5e8']])) },
    [`logo-${lang}-m`]: {
      w: LOGO_W, h: 32, density: 2,
      paint: (c) => {
        const size = 22;
        c.font = `800 ${size}px ${TITLE_FONT}`;
        c.textAlign = 'left';
        c.fillStyle = fall(c, -size * 0.4, size * 0.8, GOLD);
        const gap = size * 0.34;
        const widths = [...middle].map((ch) => c.measureText(ch).width);
        const half = (widths.reduce((sum, v) => sum + v + gap, -gap)) / 2;
        const cap = c.measureText('H').actualBoundingBoxAscent;
        let x = -half;
        [...middle].forEach((ch, i) => {
          c.fillText(ch, x, cap / 2);
          x += widths[i] + gap;
        });
        for (const s of [-1, 1]) {
          line(c, 2.4, INK.goldMid, [s * (half + 22), 0], [s * 262, 0]);
          disc(c, s * (half + 22), 0, 4, INK.gold);
        }
      },
    },
    [`logo-${lang}-b`]: { w: LOGO_W, h: 98, density: 2, paint: (c) => word(c, bottom, low, drop, [[16, '#03140b'], [6, '#0f7a43']], (cap) => fall(c, drop - cap / 2, drop + cap / 2, [[0, '#c9ffdf'], [0.45, '#5cf29b'], [1, '#1fbf66']])) },
  };
}

const spareArt = (): Record<string, Spare> => ({
  sky,
  rays0: rays(3, 44, true),
  rays1: rays(8, 38, false),
  titan,
  'titan-halo': titanHalo,
  'titan-glow': titanGlow,
  ...Object.fromEntries(SHIPS.map((ship) => [ship.art, capsule(ship)])),
  cells,
  'btn-play': play,
  'btn-small': section,
  ...logo(),
});

/**
 * Чего не хватает — нарисовать. Части одной вещи (бактерия, логотип, капсулы, кнопки) заменяются вместе: плоское и объёмное в ней не смешиваются.
 * Вызывать до сборки заставки. Возвращает имена нарисованных картинок.
 */
export function drawMissingArt(scene: Phaser.Scene): string[] {
  const { textures } = scene;
  const art = spareArt();
  const whole = (name: string): string => name.split('-')[0];
  const lost = new Set(Object.keys(art).filter((name) => !textures.exists(lookKey(name))).map(whole));
  const drawn = Object.keys(art).filter((name) => lost.has(whole(name)));
  for (const name of drawn) {
    const { w, h, density, paint } = art[name];
    if (textures.exists(lookKey(name))) textures.remove(lookKey(name));
    bakeCanvasArt(scene, lookKey(name), { x: -w / 2, y: -h / 2, w, h }, paint, density);
  }
  return drawn;
}
