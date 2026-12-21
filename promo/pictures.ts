import { TOWER_SCALE, type SpriteMaker, type Sprite } from './sprites';
import { background, burst, capsule, drop, glow, put, rays, rng, shadow, spray, trail, vignette, type Ctx } from './draw';

const TAU = Math.PI * 2;
/** Радиус основания башни в исходной картинке: 36 px мира. */
const TOWER = 36 * TOWER_SCALE;
/** Гигант в игре очень тёмный (читается на тёмном поле); на яркой картинке осветлён. */
const GIANT_LIGHT = 1.75;

export interface Picture {
  w: number;
  h: number;
  draw: (ctx: Ctx, m: SpriteMaker) => Promise<void>;
}

const NAME = { ru: ['Таблетки', 'против бактерий'], en: ['Pills', 'vs Bacteria'] } as const;

// ---------------------------------------------------------------- иконки 512×512

/** Иконка 1: капсула пробивает бактерию. */
const iconHit: Picture = {
  w: 512, h: 512,
  async draw(ctx, m) {
    background(ctx, 512, 512, 300, 215, 430, [[0, '#fff2a0'], [0.4, '#ffc93a'], [0.8, '#ff9420'], [1, '#ec6a12']]);
    rays(ctx, 300, 212, 520, 16, '#fff3b0', 0.5, 0.1);
    const giant = await m.germ('giant');
    shadow(ctx, 322, 222, 190, 0.45);
    put(ctx, giant, 312, 200, 146, 420, 0.12, 0, GIANT_LIGHT);
    const a = -0.72;
    trail(ctx, 170, 338, 330, 78, a, '#ffffff', 0.75);
    const hx = 262, hy = 256;
    burst(ctx, hx, hy, 122, 13, 5, '#ffe45c');
    spray(ctx, hx, hy, 15, 11, 95, 215, -2.7, -1.95, 17, '#ff8a8a', '#7c1230');
    spray(ctx, hx, hy, 13, 23, 95, 215, 0.35, 1.0, 17, '#ff8a8a', '#7c1230');
    capsule(ctx, 178, 332, 292, 70, a);
  },
};

/** Иконка 2: башня-таблетка в кольце бактерий. */
const iconTower: Picture = {
  w: 512, h: 512,
  async draw(ctx, m) {
    background(ctx, 512, 512, 256, 256, 380, [[0, '#7fe9ff'], [0.4, '#2b8df0'], [0.8, '#2546c4'], [1, '#1c2a92']]);
    rays(ctx, 256, 256, 420, 18, '#d8fbff', 0.32, 0.08);
    const tower = await m.tower('pill', 1, -40);
    const kinds: [Parameters<SpriteMaker['germ']>[0], number, number, number][] = [
      ['giant', 424, 88, 62], ['coccus', 74, 78, 62], ['mutant', 438, 434, 62], ['spore', 74, 434, 62],
    ];
    for (const [k, x, y, r] of kinds) {
      shadow(ctx, x + 4, y + 10, r * 1.35, 0.4);
      put(ctx, await m.germ(k), x, y, r, 420, 0, 0, k === 'giant' ? GIANT_LIGHT : 1);
    }
    glow(ctx, 256, 256, 270, '#bff4ff', 0.75);
    shadow(ctx, 262, 282, 225, 0.6);
    put(ctx, tower, 256, 256, 158, TOWER);
  },
};

/** Иконка 3: бактерии заперты в стеклянной половине капсулы. */
const iconTrap: Picture = {
  w: 512, h: 512,
  async draw(ctx, m) {
    background(ctx, 512, 512, 256, 240, 400, [[0, '#d6ff8a'], [0.4, '#58d86a'], [0.8, '#0f9c7c'], [1, '#08685f']]);
    rays(ctx, 256, 256, 430, 14, '#fbffd8', 0.4, 0.2);
    const a = -0.72;
    const inside: [Sprite, number, number, number][] = [
      [await m.germ('mutant'), 58, -50, 52], [await m.germ('spore'), 62, 54, 50], [await m.germ('leaper'), 134, 62, 40],
      [await m.germ('coccus'), 186, 26, 42], [await m.germ('giant'), 136, -30, 56], [await m.germ('swarm'), 192, -46, 24], [await m.germ('swarm'), 20, 4, 18],
    ];
    capsule(ctx, 256, 256, 470, 108, a, {
      glass: (c) => {
        for (const [s, x, y, r] of inside) put(c, s, x, y, r, 420, -a, 0, r === 56 ? GIANT_LIGHT : 1);
      },
    });
  },
};

// ---------------------------------------------------------------- обложки 800×470

/** Название игры двумя строками с обводкой и тенью. */
function title(ctx: Ctx, lang: 'ru' | 'en', x: number, y: number, size: number): void {
  const [l1, l2] = NAME[lang];
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const line = (text: string, ty: number, px: number, c0: string, c1: string): void => {
    ctx.font = `900 ${px}px "Arial Black", "Liberation Sans", Arial, sans-serif`;
    ctx.save();
    ctx.shadowColor = 'rgba(0,4,30,0.6)';
    ctx.shadowBlur = px * 0.25;
    ctx.shadowOffsetY = px * 0.12;
    ctx.strokeStyle = '#0a1b4e';
    ctx.lineWidth = px * 0.24;
    ctx.strokeText(text, x, ty);
    ctx.restore();
    const g = ctx.createLinearGradient(0, ty - px * 0.75, 0, ty + px * 0.1);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillText(text, x, ty);
  };
  line(l1, y, size, '#ffffff', '#9fd4ff');
  line(l2, y + size * 0.86, size * 0.66, '#fff3a6', '#ff9f2e');
  ctx.restore();
}

/** Плавная дорожка с подсвеченной кромкой. */
function road(ctx: Ctx, path: Path2D, width: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, c] of [[width + 26, 'rgba(90,200,255,0.16)'], [width + 12, '#4fb2ff'], [width + 4, '#0d1c4a'], [width - 8, '#142a66']] as const) {
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke(path);
  }
  ctx.restore();
}

/** Обложка 1: башни встречают поток бактерий на дорожке. */
const coverRoad: Picture = {
  w: 800, h: 470,
  async draw(ctx, m) {
    background(ctx, 800, 470, 250, 250, 720, [[0, '#3f8dfa'], [0.4, '#2a55d4'], [0.75, '#2a2f9e'], [1, '#1c1b66']]);
    const rnd = rng(3);
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = `rgba(140,200,255,${0.05 + rnd() * 0.08})`;
      ctx.beginPath();
      ctx.arc(rnd() * 800, rnd() * 470, 8 + rnd() * 42, 0, TAU);
      ctx.fill();
    }
    const p = new Path2D('M 860 60 C 700 40 640 150 560 210 C 470 280 400 250 330 300 C 250 355 180 420 -60 400');
    road(ctx, p, 118);
    glow(ctx, 690, 110, 300, '#ff3d7a', 0.55);
    const g = (k: Parameters<SpriteMaker['germ']>[0], x: number, y: number, r: number, rot = 0, light = 1): Promise<void> =>
      m.germ(k).then((s) => {
        shadow(ctx, x + 5, y + 12, r * 1.4, 0.55);
        put(ctx, s, x, y, r, 420, rot, 0, light);
      });
    await g('mutant', 775, 175, 40);
    await g('armored', 610, 62, 44);
    await g('giant', 700, 112, 88, 0.1, GIANT_LIGHT);
    await g('splitter', 545, 146, 42, 0.5);
    await g('regen', 588, 226, 34);
    await g('coccus', 505, 226, 36);
    await g('spore', 456, 292, 26);
    await g('leaper', 520, 296, 24);
    await g('swarm', 424, 246, 18);
    await g('swarm', 470, 184, 15);
    // выстрелы: капсулы летят от главной башни
    const shot = (x: number, y: number, a: number, len: number): void => {
      trail(ctx, x, y, len * 3, len * 0.24, a, '#8fe3ff', 0.9);
      capsule(ctx, x, y, len, len * 0.24, a);
    };
    shot(452, 158, -0.08, 78);
    burst(ctx, 420, 292, 36, 11, 9, '#ffd23d');
    spray(ctx, 456, 292, 9, 4, 32, 62, -1.2, 1.2, 7, '#ff9a9a', '#8c1626');
    shot(352, 292, 0, 56);
    const t = async (id: Parameters<SpriteMaker['tower']>[0], lv: number, a: number, x: number, y: number, r: number): Promise<void> => {
      shadow(ctx, x + 6, y + 16, r * 1.5, 0.6);
      put(ctx, await m.tower(id, lv, a), x, y, r, TOWER);
    };
    await t('frost', 5, 0, 398, 404, 44);
    await t('fizz', 6, -35, 545, 402, 54);
    await t('syringe', 5, -80, 684, 336, 52);
    await t('lamp', 5, 15, 414, 62, 42);
    glow(ctx, 175, 185, 210, '#9fe8ff', 0.5);
    await t('pill', 8, 0, 168, 186, 112);
    vignette(ctx, 800, 470, 0.3);
  },
};

/** Обложка 2: две стороны, посередине – граница столкновения; с названием игры. */
function coverVersus(lang: 'ru' | 'en'): Picture {
  return {
    w: 800, h: 470,
    async draw(ctx, m) {
      background(ctx, 800, 470, 200, 200, 560, [[0, '#79e4ff'], [0.45, '#2a8ff2'], [1, '#1d3cae']]);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(500, 0);
      ctx.lineTo(800, 0);
      ctx.lineTo(800, 470);
      ctx.lineTo(330, 470);
      ctx.closePath();
      ctx.clip();
      background(ctx, 800, 470, 620, 190, 480, [[0, '#ff7a5c'], [0.45, '#d92b63'], [1, '#6a1268']]);
      rays(ctx, 620, 190, 560, 18, '#ffd0a0', 0.25, 0.05);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(500, 0);
      ctx.lineTo(0, 0);
      ctx.lineTo(0, 470);
      ctx.lineTo(330, 470);
      ctx.closePath();
      ctx.clip();
      rays(ctx, 200, 180, 560, 18, '#e8fdff', 0.28, 0.12);
      ctx.restore();
      // граница
      ctx.save();
      ctx.lineCap = 'butt';
      for (const [w, c] of [[34, 'rgba(255,240,170,0.35)'], [16, '#ffe27a'], [7, '#ffffff']] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(507, -20);
        ctx.lineTo(323, 490);
        ctx.stroke();
      }
      ctx.restore();
      const g = async (k: Parameters<SpriteMaker['germ']>[0], x: number, y: number, r: number, light = 1): Promise<void> => {
        shadow(ctx, x + 5, y + 12, r * 1.4, 0.5);
        put(ctx, await m.germ(k), x, y, r, 420, 0, 0, light);
      };
      await g('mutant', 742, 66, 48);
      await g('armored', 566, 60, 40);
      await g('phago', 752, 268, 44);
      await g('giant', 640, 168, 108, GIANT_LIGHT);
      await g('coccus', 508, 158, 38);
      await g('leaper', 498, 262, 27);
      const t = async (id: Parameters<SpriteMaker['tower']>[0], lv: number, a: number, x: number, y: number, r: number): Promise<void> => {
        shadow(ctx, x + 6, y + 16, r * 1.5, 0.5);
        put(ctx, await m.tower(id, lv, a), x, y, r, TOWER);
      };
      await t('fizz', 6, 10, 62, 66, 36);
      await t('syringe', 6, 5, 62, 238, 36);
      await t('pill', 8, 0, 240, 150, 94);
      burst(ctx, 462, 150, 50, 12, 7, '#ffd23d');
      capsule(ctx, 432, 150, 64, 15, 0);
      title(ctx, lang, 34, lang === 'ru' ? 368 : 362, lang === 'ru' ? 88 : 98);
    },
  };
}

/** Обложка 3: сосуд изнутри, бактерии летят на зрителя, башни держат край. */
const coverVessel: Picture = {
  w: 800, h: 470,
  async draw(ctx, m) {
    ctx.fillStyle = '#4a0820';
    ctx.fillRect(0, 0, 800, 470);
    const cx = 455, cy = 190;
    // стенки: неровные кольца, к зрителю светлее
    const N = 13;
    for (let i = 0; i < N; i++) {
      const k = 1 - i / N;
      const r = 40 + 640 * Math.pow(k, 1.9);
      const x = cx + (400 - cx) * k * 0.6, y = cy + (250 - cy) * k * 0.6;
      const ring = (rr: number): void => {
        ctx.beginPath();
        for (let j = 0; j <= 90; j++) {
          const a = (j / 90) * TAU;
          const q = rr * (1 + 0.035 * Math.sin(a * 7 + i * 1.7) + 0.02 * Math.sin(a * 13 - i));
          ctx.lineTo(x + Math.cos(a) * q * 1.12, y + Math.sin(a) * q * 0.86);
        }
        ctx.closePath();
      };
      const f = (c0: number, c1: number): number => Math.round(c0 + (c1 - c0) * Math.pow(k, 0.8));
      ring(r);
      const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.12);
      g.addColorStop(0, `rgb(${f(255, 120)},${f(120, 8)},${f(84, 40)})`);
      g.addColorStop(0.55, `rgb(${f(255, 214)},${f(130, 34)},${f(90, 62)})`);
      g.addColorStop(1, `rgb(${f(255, 255)},${f(190, 128)},${f(140, 104)})`);
      ctx.fillStyle = g;
      ctx.save();
      ctx.shadowColor = 'rgba(70,0,24,0.75)';
      ctx.shadowBlur = 60 * k;
      ctx.fill();
      ctx.restore();
    }
    glow(ctx, cx, cy, 170, '#ffd08a', 0.6);
    const g = async (k: Parameters<SpriteMaker['germ']>[0], x: number, y: number, r: number, blur = 0, light = 1, rot = 0): Promise<void> => {
      if (!blur) shadow(ctx, x + 3, y + r * 0.3, r * 1.4, 0.45);
      put(ctx, await m.germ(k), x, y, r, 420, rot, blur, light);
    };
    // дальние – мельче и мягче
    await g('swarm', 430, 170, 9, 0.8);
    await g('coccus', 470, 160, 13, 0.8);
    await g('regen', 492, 196, 15, 0.6);
    await g('leaper', 440, 214, 14, 0.6);
    await g('swarm', 408, 196, 11, 0.5);
    await g('mutant', 540, 136, 26);
    await g('coccus', 380, 128, 27);
    await g('splitter', 580, 200, 32, 0, 1, 0.4);
    await g('armored', 330, 206, 34);
    await g('slick', 640, 92, 38);
    await g('regen', 262, 78, 44);
    await g('giant', 470, 250, 80, 0, GIANT_LIGHT);
    // выстрелы с двух сторон сходятся на боссе
    const beam = (x0: number, y0: number, x1: number, y1: number): void => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const [w, c] of [[22, 'rgba(60,170,255,0.35)'], [11, 'rgba(120,225,255,0.75)'], [4, '#ffffff']] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    };
    beam(690, 372, 520, 290);
    glow(ctx, 520, 290, 60, '#9fe8ff', 0.9);
    const a = -0.29;
    trail(ctx, 350, 312, 170, 24, a, '#ffffff', 0.85);
    burst(ctx, 408, 292, 50, 12, 3, '#ffd23d');
    capsule(ctx, 372, 305, 80, 20, a);
    const t = async (id: Parameters<SpriteMaker['tower']>[0], lv: number, ang: number, x: number, y: number, r: number): Promise<void> => {
      shadow(ctx, x + 6, y + 16, r * 1.5, 0.6);
      put(ctx, await m.tower(id, lv, ang), x, y, r, TOWER);
    };
    await t('syringe', 5, -154, 712, 376, 78);
    await t('pill', 8, -17, 146, 350, 108);
    for (const [x, y, r] of [[60, 60, 9], [130, 180, 6], [745, 230, 8], [715, 40, 6], [36, 210, 7], [560, 410, 7], [330, 430, 8]] as const) drop(ctx, x, y, r, '#ff9a8a', '#8c1530');
    vignette(ctx, 800, 470, 0.25);
  },
};

export const PICTURES: Record<string, Picture> = {
  'icon-1-hit': iconHit,
  'icon-2-tower': iconTower,
  'icon-3-trap': iconTrap,
  'cover-1-road': coverRoad,
  'cover-2-versus-ru': coverVersus('ru'),
  'cover-2-versus-en': coverVersus('en'),
  'cover-3-vessel': coverVessel,
};
