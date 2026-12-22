import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from './art';
import { css, hex, mix, ramp, rng, TAU, type Ctx, type Rgb } from './organs/kit';
import { COLONY, type ColonyCell } from './treeColony';

/**
 * Рисунки древа улучшений «Колония»: клетки башен, узлы со значками, сосуды между клетками, ядро и фон. Всё рисуется Canvas 2D один раз в картинку (`bakeCanvasArt`) и перерисовывается
 * только при покупке и сбросе; каждый кадр не рисуется ничего. Свет слева сверху, контуры тёмного оттенка своего цвета, лиц нет (`docs/art-style.md`).
 */

interface Dye {
  base: Rgb;
  dark: Rgb;
}
const dye = (base: string, dark: string): Dye => ({ base: hex(base), dark: hex(dark) });

/** Цвет клетки: у башни — цвет её вида, сдвинутый там, где соседние клетки были бы похожи. */
const DYES: Record<string, Dye> = {
  body: dye('#ff6468', '#560c1c'),
  defense: dye('#f4e6d2', '#4c3b46'),
  pill: dye('#5fa9ff', '#12305f'),
  syrup: dye('#e8892c', '#4c2106'),
  fizz: dye('#ff5a9e', '#5c1038'),
  syringe: dye('#35d6ee', '#083f52'),
  ampule: dye('#9db0ff', '#232c6c'),
  lamp: dye('#ffd84a', '#5c4204'),
  antibiotic: dye('#45c870', '#0c3f20'),
  vitamin: dye('#ff9a2a', '#63280a'),
  frost: dye('#bdeeff', '#1d5377'),
  patch: dye('#f0c190', '#5c3616'),
  serum: dye('#c3a0ff', '#3a2374'),
  spray: dye('#a6e04c', '#33520c'),
  probiotic: dye('#ffa0dc', '#5e2450'),
  drip: dye('#6f9dff', '#1a2f70'),
  vaccine: dye('#4fdcc0', '#0c4a40'),
  sorbent: dye('#98a2b8', '#23262f'),
};
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [8, 6, 16];
const GOLD: Rgb = [255, 216, 77];
const GOLD_DARK: Rgb = [122, 82, 8];

export const dyeCss = (sector: string, light = 0, a = 1): string => css(mix(DYES[sector].base, light >= 0 ? WHITE : DYES[sector].dark, Math.abs(light)), a);

/** Состояние узла: куплен, можно взять (соседний со взятым), виден, но путь к нему не подведён. */
export type NodeLook = 'bought' | 'open' | 'idle';
/** Что усиливает узел: значок на нём. */
export type NodeSign = 'power' | 'rate' | 'range' | 'cheap' | 'link' | 'gem' | 'coin' | 'helix' | 'bug' | 'heart' | 'shield' | 'recycle' | 'wave' | 'fever' | 'auto';

export interface CellDot {
  x: number;
  y: number;
  r: number;
  look: NodeLook;
  /** Нет значка — медальон башни. */
  sign: NodeSign | null;
}
export interface CellLink {
  a: CellDot;
  b: CellDot;
  look: NodeLook;
}
/** Что нарисовать: видимая часть клетки. Клетка растёт вместе с видимыми узлами. */
export interface CellView {
  cell: ColonyCell;
  dots: CellDot[];
  links: CellLink[];
  /** Башня куплена (у организма и защиты — всегда): клетка в полном цвете. */
  awake: boolean;
}

type P2 = readonly [number, number];
const pol = (r: number, a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r];
const deg = (d: number): number => (d * Math.PI) / 180;

// ───────────── узоры клеток (в координатах фигуры) ─────────────

const line = (ctx: Ctx, pts: readonly P2[], close = false): void => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
};
const disc = (ctx: Ctx, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
};

type Pattern = (ctx: Ctx, light: (a: number) => string, dark: (a: number) => string) => void;
const PATTERNS: Record<string, Pattern> = {
  // капсула: белая половина, шов и гранулы
  pill(ctx, light, dark) {
    ctx.fillStyle = 'rgba(240,247,255,0.5)';
    ctx.fillRect(-220, -160, 220, 320);
    ctx.fillStyle = dark(0.55);
    ctx.fillRect(-4, -160, 8, 320);
    ctx.fillStyle = light(0.7);
    ctx.fillRect(4, -160, 3, 320);
    const r = rng(41);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 3 ? light(0.4) : dark(0.35);
      disc(ctx, 14 + r() * 160, -120 + r() * 240, 2 + r() * 4);
      ctx.fill();
    }
  },
  // воронка: витки густого сиропа
  syrup(ctx, light, dark) {
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 6; arm++) {
      const pts: P2[] = [];
      for (let t = 0; t <= 5.4; t += 0.12) pts.push(pol(34 + 21 * t, deg(60 * arm + 30) + t));
      line(ctx, pts);
      ctx.strokeStyle = arm % 2 ? light(0.28) : dark(0.4);
      ctx.lineWidth = arm % 2 ? 9 : 13;
      ctx.stroke();
    }
  },
  // пузыри
  fizz(ctx, light) {
    const r = rng(77);
    for (let i = 0; i < 150; i++) {
      const x = -60 + r() * 400;
      const y = -290 + r() * 460;
      const s = 3 + r() * r() * 13;
      ctx.strokeStyle = light(0.55);
      ctx.lineWidth = 1.6;
      disc(ctx, x, y, s);
      ctx.stroke();
      ctx.fillStyle = light(0.7);
      disc(ctx, x - s * 0.35, y - s * 0.35, s * 0.22);
      ctx.fill();
    }
  },
  // шприц: раствор в цилиндре и деления
  syringe(ctx, light, dark) {
    ctx.fillStyle = light(0.26);
    ctx.fillRect(46, -100, 130, 200);
    ctx.fillStyle = dark(0.6);
    ctx.fillRect(40, -100, 9, 200);
    ctx.fillRect(-92, -110, 7, 220);
    ctx.fillStyle = light(0.75);
    for (let i = 0; i < 12; i++) ctx.fillRect(54 + i * 11, 74 - (i % 3 ? 0 : 8), 2.4, i % 3 ? 12 : 20);
  },
  // прицел: кольца и перекрестие
  ampule(ctx, light) {
    ctx.strokeStyle = light(0.6);
    ctx.lineWidth = 2.4;
    for (const r of [48, 90, 134]) {
      disc(ctx, 0, 0, r);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      line(ctx, [pol(40, (k * TAU) / 4), pol(230, (k * TAU) / 4)]);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    for (let k = 0; k < 48; k++) {
      line(ctx, [pol(126, (k * TAU) / 48), pol(k % 4 ? 132 : 140, (k * TAU) / 48)]);
      ctx.stroke();
    }
  },
  // лучи света от лампы
  lamp(ctx, light) {
    for (let k = -4; k <= 4; k++) {
      const a = deg(k * 13);
      line(ctx, [[0, 0], pol(260, a - deg(3.4)), pol(260, a + deg(3.4))], true);
      ctx.fillStyle = light(0.34);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 190);
    g.addColorStop(0, light(0.75));
    g.addColorStop(1, light(0));
    ctx.fillStyle = g;
    ctx.fillRect(-120, -240, 380, 480);
  },
  // соты
  antibiotic(ctx, light, dark) {
    const p = 47;
    for (let q = -5; q <= 5; q++) {
      for (let r = -5; r <= 5; r++) {
        const x = p * (q + r / 2);
        const y = (p * r * Math.sqrt(3)) / 2;
        const pts = Array.from({ length: 6 }, (_, k): P2 => {
          const [dx, dy] = pol(p / Math.sqrt(3) - 1.5, deg(60 * k + 30));
          return [x + dx, y + dy];
        });
        line(ctx, pts, true);
        ctx.fillStyle = (q - r + 30) % 3 ? dark(0.2) : light(0.14);
        ctx.fill();
        ctx.strokeStyle = light(0.6);
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }
  },
  // долька цитруса: перепонки и мякоть
  vitamin(ctx, light, dark) {
    const r = rng(19);
    for (let k = 0; k < 10; k++) {
      const a = deg(36 * k + 18);
      for (let i = 0; i < 9; i++) {
        const b = a + deg(5 + r() * 26);
        const R = 52 + r() * 84;
        const [x, y] = pol(R, b);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b);
        ctx.fillStyle = i % 2 ? light(0.3) : dark(0.22);
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 3.6, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      line(ctx, [pol(38, a), pol(170, a)]);
      ctx.strokeStyle = 'rgba(255,246,220,0.85)';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,246,220,0.75)';
    ctx.lineWidth = 4;
    disc(ctx, 0, 0, 45);
    ctx.stroke();
  },
  // снежинка: лучи и ветки льда
  frost(ctx, light) {
    ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const a = deg(60 * k);
      ctx.strokeStyle = light(0.9);
      ctx.lineWidth = 4;
      line(ctx, [pol(34, a), pol(190, a)]);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      for (const r of [58, 82, 124, 146]) {
        const [x, y] = pol(r, a);
        for (const s of [-1, 1]) {
          const [dx, dy] = pol(r < 100 ? 26 : 32, a + s * deg(58));
          line(ctx, [[x, y], [x + dx, y + dy]]);
          ctx.stroke();
        }
      }
    }
  },
  // пластырь: дырочки и подушечка
  patch(ctx, light, dark) {
    ctx.fillStyle = dark(0.4);
    for (let i = -12; i <= 12; i++) {
      for (let j = -12; j <= 12; j++) {
        disc(ctx, i * 14.6, j * 14.6, 2.1);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,250,240,0.8)';
    ctx.beginPath();
    ctx.roundRect(-52, -52, 104, 104, 14);
    ctx.fill();
    ctx.strokeStyle = light(0.5);
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      line(ctx, [[i * 15, -50], [i * 15, 50]]);
      ctx.stroke();
    }
  },
  // антитела: мелкие Y
  serum(ctx, light) {
    const r = rng(23);
    ctx.lineCap = 'round';
    ctx.strokeStyle = light(0.55);
    ctx.lineWidth = 3;
    for (let i = 0; i < 90; i++) {
      const x = -260 + r() * 460;
      const y = -190 + r() * 380;
      const a = r() * TAU;
      for (const b of [0, deg(130), deg(230)]) {
        const [dx, dy] = pol(8, a + b);
        line(ctx, [[x, y], [x + dx, y + dy]]);
        ctx.stroke();
      }
    }
  },
  // струя капель
  spray(ctx, light) {
    const r = rng(31);
    for (let i = 0; i < 260; i++) {
      const a = deg(-48 + r() * 96);
      const R = 40 + r() * 320;
      const [x, y] = pol(R, a);
      const s = 1.6 + (R / 340) * 4 * r();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = light(0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 2.3, s, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
  // палочки: поперечные полоски
  probiotic(ctx, light, dark) {
    for (let i = -30; i < 40; i++) {
      line(ctx, [[i * 13 - 90, -260], [i * 13 + 90, 260]]);
      ctx.strokeStyle = i % 2 ? light(0.32) : dark(0.18);
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }
  },
  // подтёки: струи вниз
  drip(ctx, light, dark) {
    const r = rng(53);
    ctx.lineCap = 'round';
    for (let i = -11; i <= 11; i++) {
      const y = i * 14;
      const from = -40 + r() * 60;
      line(ctx, [[from, y], [from + 160 + r() * 160, y]]);
      ctx.strokeStyle = i % 2 ? light(0.36) : dark(0.3);
      ctx.lineWidth = 3 + r() * 5;
      ctx.stroke();
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = light(0.6);
      disc(ctx, 30 + r() * 270, -140 + r() * 280, 2 + r() * 4);
      ctx.fill();
    }
  },
  // щит: чеканка
  vaccine(ctx, light, dark) {
    for (const k of [1, 0.78, 0.56, 0.36]) {
      line(ctx, [[-128 * k, -112 * k], [-128 * k, 112 * k], [-60 * k, 150 * k], [70 * k, 96 * k], [178 * k, 0], [70 * k, -96 * k], [-60 * k, -150 * k]], true);
      ctx.strokeStyle = k === 1 || k === 0.56 ? light(0.6) : dark(0.45);
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.fillStyle = light(0.3);
    ctx.fillRect(-140, -9, 320, 18);
    ctx.fillRect(-32, -160, 18, 320);
  },
  // гранулы угля
  sorbent(ctx, light, dark) {
    const r = rng(67);
    for (let i = 0; i < 170; i++) {
      const x = -200 + r() * 400;
      const y = -180 + r() * 360;
      const s = 9 + r() * 13;
      const n = 5 + Math.floor(r() * 3);
      const a = r() * TAU;
      line(ctx, Array.from({ length: n }, (_, k): P2 => {
        const [dx, dy] = pol(s * (0.75 + r() * 0.4), a + (k * TAU) / n);
        return [x + dx, y + dy];
      }), true);
      ctx.fillStyle = i % 3 ? dark(0.5) : light(0.22);
      ctx.fill();
      ctx.strokeStyle = light(0.3);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  },
  // хромосома: поперечные полосы плеч
  body(ctx, light, dark) {
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.rotate(deg(45 + 90 * k));
      [[24, 14], [66, 18], [108, 16], [150, 14]].forEach(([x, w], i) => {
        ctx.fillStyle = i % 2 ? light(0.4) : dark(0.55);
        ctx.fillRect(x, -70, w, 140);
      });
      ctx.restore();
    }
  },
  // кладка из плотно сомкнутых клеток
  defense(ctx, light, dark) {
    for (let j = -4; j <= 4; j++) {
      for (let i = -4; i <= 4; i++) {
        const x = i * 50 + (j % 2 ? 25 : 0);
        const y = j * 44;
        ctx.beginPath();
        ctx.roundRect(x - 23, y - 20, 46, 40, 9);
        ctx.fillStyle = (i * 2 + j * 3 + 40) % 4 ? light(0.2) : light(0.42);
        ctx.fill();
        ctx.strokeStyle = dark(0.75);
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  },
};

// ───────────── клетка ─────────────

/** Маленький запасной холст: мягкая тень и свечение клетки — её силуэт, растянутый с него. */
let blurred: HTMLCanvasElement | null = null;
/** Во сколько раз запасной холст мельче мира. */
const BLUR = 0.14;

/** Рамка картинки клетки в мире: видимые узлы с мембраной и свечением. */
export function cellBox(dots: readonly CellDot[]): { x: number; y: number; w: number; h: number } {
  const pad = COLONY.membrane + 22;
  const x = Math.min(...dots.map((p) => p.x - p.r)) - pad;
  const y = Math.min(...dots.map((p) => p.y - p.r)) - pad;
  return { x, y, w: Math.max(...dots.map((p) => p.x + p.r)) + pad - x, h: Math.max(...dots.map((p) => p.y + p.r)) + pad + 8 - y };
}

/** Рисует видимую часть клетки. ctx — пустой холст в координатах мира, box — рамка картинки. Слои — без запасных холстов: содержимое, потом под него (`destination-over`) мембрана и тень, сверху узлы. */
export function paintCell(ctx: Ctx, view: CellView, box: { x: number; y: number; w: number; h: number }): void {
  const { cell, dots, links } = view;
  const { base, dark } = DYES[cell.sector];
  const { nodeR, membrane } = COLONY;
  const gray = (c: Rgb): Rgb => (view.awake ? c : mix(c, [92, 98, 128], 0.62));
  const main = gray(base);
  const deep = gray(dark);
  const pale = mix(main, WHITE, 0.55);
  // клетка — слитый контур: круги узлов и толстые перемычки между близкими узлами и по связям
  const bonds: [CellDot, CellDot][] = links.map((l) => [l.a, l.b]);
  dots.forEach((a, i) => {
    for (let j = i + 1; j < dots.length; j++) if (Math.hypot(a.x - dots[j].x, a.y - dots[j].y) < 74) bonds.push([a, dots[j]]);
  });
  const skin = (c: Ctx, extra: number, style: string | CanvasGradient): void => {
    c.fillStyle = style;
    c.strokeStyle = style;
    c.lineCap = 'round';
    c.lineWidth = 2 * (nodeR + extra);
    c.beginPath();
    for (const [a, b] of bonds) {
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
    }
    c.stroke();
    c.beginPath();
    for (const p of dots) {
      c.moveTo(p.x + p.r + extra, p.y);
      c.arc(p.x, p.y, p.r + extra, 0, TAU);
    }
    c.fill();
  };
  const slope = (...stops: string[]): CanvasGradient => ramp(ctx, box.x, box.y, box.x + box.w * 0.78, box.y + box.h, ...stops);

  // содержимое: цвет, узор фигуры, свет слева сверху
  skin(ctx, membrane - 9.4, css(mix(main, deep, 0.42)));
  ctx.globalCompositeOperation = 'source-atop';
  ctx.save();
  ctx.translate(cell.x, cell.y);
  ctx.rotate(cell.turn);
  PATTERNS[cell.sector]?.(ctx, (a) => css(pale, a), (a) => css(deep, a));
  ctx.restore();
  ctx.fillStyle = slope(css(WHITE, 0.2), css(main, 0.05), css(deep, 0.5));
  ctx.fillRect(box.x, box.y, box.w, box.h);
  if (!view.awake) {
    ctx.fillStyle = css(BLACK, 0.34);
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }

  // мембрана — под содержимое: тёмная кромка, светлый слой, тёмный контур
  ctx.globalCompositeOperation = 'destination-over';
  skin(ctx, membrane - 7.4, css(mix(deep, main, 0.18)));
  const film = mix(main, WHITE, 0.12);
  skin(ctx, membrane - 2.6, slope(css(mix(film, WHITE, 0.62)), css(mix(film, WHITE, 0.08)), css(mix(film, deep, 0.5))));
  skin(ctx, membrane, css(mix(deep, BLACK, 0.35)));

  // свечение цвета клетки и мягкая тень под ним
  const soft = (blurred ??= document.createElement('canvas'));
  ctx.imageSmoothingEnabled = true;
  for (const [style, extra, dy, a] of [[css(main), membrane + 8, 0, view.awake ? 0.42 : 0.1], [css(BLACK), membrane + 3, 11, 0.62]] as const) {
    soft.width = Math.ceil(box.w * BLUR);
    soft.height = Math.ceil(box.h * BLUR);
    const s = soft.getContext('2d') as Ctx;
    s.setTransform(BLUR, 0, 0, BLUR, -box.x * BLUR, -box.y * BLUR);
    skin(s, extra, style);
    ctx.globalAlpha = a;
    ctx.drawImage(soft, box.x, box.y + dy, soft.width / BLUR, soft.height / BLUR);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // связи: трубочки между узлами
  const trace = (list: CellLink[], width: number, style: string, dy = 0): void => {
    if (!list.length) return;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.beginPath();
    for (const { a, b: e } of list) {
      ctx.moveTo(a.x, a.y + dy);
      ctx.lineTo(e.x, e.y + dy);
    }
    ctx.stroke();
  };
  const got = links.filter((l) => l.look === 'bought');
  const rest = links.filter((l) => l.look !== 'bought');
  trace(rest, 10, css(mix(deep, BLACK, 0.4), 0.75));
  trace(rest, 5, css(mix(deep, main, 0.45)));
  trace(got, 12, css(mix(deep, BLACK, 0.4), 0.85));
  trace(got, 7.5, css(mix(GOLD, main, 0.12)));
  trace(got, 2.6, css(WHITE, 0.75), -1.4);

  if (cell.medal) for (const p of dots.filter((q) => q.sign === null)) paintMedal(ctx, p, main, deep, view.awake);
  for (const p of dots) if (p.sign) paintNode(ctx, p, main, deep);
}

/** Медальон башни: чашка, в которой стоит рисунок башни (сам рисунок — отдельным объектом сверху). */
function paintMedal(ctx: Ctx, p: CellDot, main: Rgb, deep: Rgb, awake: boolean): void {
  const { x, y, r } = p;
  disc(ctx, x, y + 3, r + 2);
  ctx.fillStyle = css(BLACK, 0.5);
  ctx.fill();
  disc(ctx, x, y, r);
  ctx.fillStyle = css(mix(deep, BLACK, 0.45));
  ctx.fill();
  const rim = awake ? GOLD : mix(main, WHITE, 0.35);
  ctx.strokeStyle = ramp(ctx, x - r, y - r, x + r, y + r, css(mix(rim, WHITE, 0.6)), css(rim), css(mix(rim, awake ? GOLD_DARK : deep, 0.75)));
  ctx.lineWidth = 5;
  disc(ctx, x, y, r - 3.4);
  ctx.stroke();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 2, x, y, r - 6);
  g.addColorStop(0, css(mix(main, WHITE, 0.45)));
  g.addColorStop(0.65, css(mix(main, deep, 0.35)));
  g.addColorStop(1, css(mix(deep, BLACK, 0.2)));
  disc(ctx, x, y, r - 6);
  ctx.fillStyle = g;
  ctx.fill();
}

/** Узел: купленный — в цвете клетки с золотым ободом, доступный — светлый, без подведённого пути — тёмный. */
function paintNode(ctx: Ctx, p: CellDot, main: Rgb, deep: Rgb): void {
  const { x, y, r, look } = p;
  const big = p.sign === 'gem' || p.sign === 'fever' || p.sign === 'auto';
  const shape = (R: number): void => {
    if (!big) return disc(ctx, x, y, R);
    // ключевой узел и умения — восьмигранник
    line(ctx, Array.from({ length: 8 }, (_, k): P2 => {
      const [dx, dy] = pol(R * 1.05, deg(45 * k + 22.5));
      return [x + dx, y + dy];
    }), true);
  };
  ctx.lineJoin = 'round';
  shape(r + 2.2);
  ctx.fillStyle = css(BLACK, 0.55);
  ctx.save();
  ctx.translate(0, 3);
  ctx.fill();
  ctx.restore();
  shape(r + 1.4);
  ctx.fillStyle = css(mix(deep, BLACK, 0.5));
  ctx.fill();
  const rim: Rgb = look === 'bought' ? GOLD : look === 'open' ? mix(main, WHITE, 0.75) : mix(deep, main, 0.5);
  shape(r);
  ctx.fillStyle = ramp(ctx, x - r, y - r, x + r, y + r, css(mix(rim, WHITE, 0.55)), css(rim), css(mix(rim, look === 'bought' ? GOLD_DARK : deep, 0.7)));
  ctx.fill();
  const face: Rgb = look === 'bought' ? mix(main, deep, 0.12) : look === 'open' ? mix(deep, main, 0.22) : mix(deep, BLACK, 0.45);
  shape(r - (big ? 4 : 3));
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
  g.addColorStop(0, css(mix(face, WHITE, look === 'bought' ? 0.55 : 0.2)));
  g.addColorStop(0.6, css(face));
  g.addColorStop(1, css(mix(face, deep, 0.55)));
  ctx.fillStyle = g;
  ctx.fill();
  if (p.sign) paintSign(ctx, p.sign, x, y, (r - 3) / 12, look === 'bought' ? '#ffffff' : look === 'open' ? css(mix(main, WHITE, 0.7)) : css(mix(main, deep, 0.35)), css(mix(deep, BLACK, 0.5), look === 'bought' ? 0.8 : 0.5));
  if (look === 'bought') {
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.5, r * 0.36, r * 0.17, -0.6, 0, TAU);
    ctx.fillStyle = css(WHITE, 0.7);
    ctx.fill();
  }
}

/** Значок узла в круге радиуса 12·k с центром (x, y): тёмная подложка и светлый рисунок. */
export function paintSign(ctx: Ctx, sign: NodeSign, x: number, y: number, k: number, color: string, under: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [c, extra] of [[under, 2.6], [color, 0]] as const) {
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    const pen = (w: number): void => {
      ctx.lineWidth = w + extra;
      ctx.stroke();
    };
    const solid = (): void => {
      ctx.fill();
      if (extra) {
        ctx.lineWidth = extra;
        ctx.stroke();
      }
    };
    switch (sign) {
      case 'power':
        line(ctx, [[2.2, -9], [-5.6, 1.4], [-0.6, 1.4], [-2.4, 9], [5.8, -2.2], [0.8, -2.2]], true);
        solid();
        break;
      case 'rate':
        line(ctx, [[-6, -6], [0, 0], [-6, 6]]);
        pen(3.2);
        line(ctx, [[1, -6], [7, 0], [1, 6]]);
        pen(3.2);
        break;
      case 'range':
        disc(ctx, 0, 0, 5.4);
        pen(2.2);
        disc(ctx, 0, 0, 1.7);
        solid();
        for (let i = 0; i < 4; i++) {
          line(ctx, [pol(5.6, (i * TAU) / 4), pol(9, (i * TAU) / 4)]);
          pen(2.2);
        }
        break;
      case 'coin':
      case 'cheap':
        disc(ctx, 0, 0, 7.4);
        pen(2.4);
        // монета; у «дешевле» — стрелка вниз
        line(ctx, sign === 'coin' ? [[0, -3.4], [0, 3.4]] : [[0, -3.8], [0, 3.6]]);
        pen(2.6);
        if (sign === 'cheap') {
          line(ctx, [[-3, 0.8], [0, 3.8], [3, 0.8]]);
          pen(2.4);
        }
        break;
      case 'wave':
        disc(ctx, 0, 0, 7.4);
        pen(2.4);
        line(ctx, [[-3.6, 0], [3.6, 0]]);
        pen(2.6);
        line(ctx, [[0, -3.6], [0, 3.6]]);
        pen(2.6);
        break;
      case 'link':
        ctx.save();
        ctx.rotate(-0.7);
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.roundRect(s * 3.6 - 5.2, -3.4, 10.4, 6.8, 3.4);
          pen(2.3);
        }
        ctx.restore();
        break;
      case 'gem':
        line(ctx, [[-4.6, -6], [4.6, -6], [8.4, -1.2], [0, 8], [-8.4, -1.2]], true);
        if (extra) solid();
        else {
          pen(2.2);
          line(ctx, [[-8.4, -1.2], [8.4, -1.2]]);
          pen(1.7);
          line(ctx, [[-3.2, -1.2], [0, 7.4], [3.2, -1.2], [0, -6]]);
          pen(1.5);
        }
        break;
      case 'helix':
        for (const s of [-1, 1]) {
          line(ctx, Array.from({ length: 13 }, (_, i): P2 => [s * 4.4 * Math.sin((i / 12) * Math.PI * 1.9 + 0.35), -8.4 + i * 1.4]));
          pen(2.2);
        }
        line(ctx, [[-3.6, -5.6], [3.6, -5.6]]);
        pen(1.6);
        line(ctx, [[-3.4, 1.4], [3.4, 1.4]]);
        pen(1.6);
        break;
      case 'bug':
        // бактерия со жгутиками
        for (const a of [-150, -90, -30, 30, 90, 150]) {
          line(ctx, [pol(4, deg(a)), pol(8.8, deg(a + 12))]);
          pen(1.9);
        }
        disc(ctx, 0, 0, 5.2);
        solid();
        break;
      case 'heart':
        ctx.beginPath();
        ctx.moveTo(0, 7.6);
        ctx.bezierCurveTo(-11, -0.6, -7.4, -8.6, -3.4, -7.4);
        ctx.quadraticCurveTo(-0.8, -6.8, 0, -3.8);
        ctx.quadraticCurveTo(0.8, -6.8, 3.4, -7.4);
        ctx.bezierCurveTo(7.4, -8.6, 11, -0.6, 0, 7.6);
        solid();
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -8.4);
        ctx.quadraticCurveTo(4, -5.8, 7.2, -5.8);
        ctx.quadraticCurveTo(7.6, 4, 0, 8.6);
        ctx.quadraticCurveTo(-7.6, 4, -7.2, -5.8);
        ctx.quadraticCurveTo(-4, -5.8, 0, -8.4);
        solid();
        break;
      case 'recycle':
        ctx.beginPath();
        ctx.arc(0, 0, 6.4, -0.35, Math.PI * 1.42);
        pen(2.7);
        line(ctx, [[2.6, -3.2], [6.8, -1.6], [8, -6]], true);
        solid();
        break;
      case 'fever':
        ctx.beginPath();
        ctx.moveTo(0.6, -9.4);
        ctx.bezierCurveTo(2, -4.4, 7.6, -3, 6.6, 3);
        ctx.bezierCurveTo(6, 7, 3, 9, 0, 9);
        ctx.bezierCurveTo(-4, 9, -7, 6.4, -6.6, 2.2);
        ctx.bezierCurveTo(-6.4, -0.6, -4.4, -2, -3.8, -4.4);
        ctx.bezierCurveTo(-2.4, -3.4, -1.8, -2.4, -1.6, -1);
        ctx.bezierCurveTo(0.4, -3, 1.2, -6, 0.6, -9.4);
        solid();
        break;
      case 'auto':
        line(ctx, [[-7.6, -6], [0, 0], [-7.6, 6]], true);
        solid();
        line(ctx, [[0.6, -6], [8.2, 0], [0.6, 6]], true);
        solid();
        break;
    }
  }
  ctx.restore();
}

// ───────────── сосуды между клетками ─────────────

export interface Vessel {
  a: P2;
  b: P2;
  look: NodeLook;
  /** Ствол — от ядра и от башни к башне, ветка — начало цепочки другой клетки, перемычка — связь соседних клеток по орбите. */
  kind: 'trunk' | 'branch' | 'orbit';
}

/** Сосуды под клетками: плавные дуги, толстые — от башни к башне. */
export function paintVessels(ctx: Ctx, list: readonly Vessel[]): void {
  ctx.lineCap = 'round';
  const path = (v: Vessel): void => {
    const [ax, ay] = v.a;
    const [bx, by] = v.b;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    // дуга выгибается наружу от ядра
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const out = Math.hypot(mx, my) || 1;
    const lift = Math.min(90, len * 0.2);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx + (mx / out) * lift, my + (my / out) * lift, bx, by);
  };
  const WIDTH = { trunk: 16, branch: 9, orbit: 5 };
  const rank = (v: Vessel): number => (v.kind === 'trunk' ? 4 : v.kind === 'branch' ? 2 : 0) + (v.look === 'open' ? 1 : 0);
  for (const v of [...list].sort((p, q) => rank(p) - rank(q))) {
    const w = WIDTH[v.kind];
    // взятые перемычки ничего не открывают — едва видны
    const faint = v.kind === 'orbit' && v.look !== 'open' ? 0.32 : 1;
    path(v);
    ctx.globalAlpha = 0.75 * faint;
    ctx.strokeStyle = '#0c0414';
    ctx.lineWidth = w + 6;
    ctx.stroke();
    ctx.globalAlpha = faint;
    ctx.strokeStyle = v.look === 'bought' ? '#c22f45' : v.look === 'open' ? '#2a9a62' : '#51405f';
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.globalAlpha = 0.65 * faint;
    ctx.strokeStyle = v.look === 'bought' ? '#ff9a98' : v.look === 'open' ? '#a9ffd0' : '#8a7a9c';
    ctx.lineWidth = w * 0.28;
    ctx.save();
    ctx.translate(-w * 0.12, -w * 0.2);
    path(v);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ───────────── ядро ─────────────

/** Ядро «Сильное вещество»: золотая капля вещества со спиралью внутри. */
export function paintCore(ctx: Ctx): void {
  const R = COLONY.coreR;
  const halo = ctx.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 2.1);
  halo.addColorStop(0, 'rgba(255,214,90,0.55)');
  halo.addColorStop(0.45, 'rgba(255,170,60,0.18)');
  halo.addColorStop(1, 'rgba(255,170,60,0)');
  disc(ctx, 0, 0, R * 2.1);
  ctx.fillStyle = halo;
  ctx.fill();
  disc(ctx, 0, 0, R + 5);
  ctx.fillStyle = '#4a2a04';
  ctx.fill();
  disc(ctx, 0, 0, R + 2);
  ctx.fillStyle = ramp(ctx, -R, -R, R, R, '#fff6cf', '#ffcf3f', '#a86a08');
  ctx.fill();
  disc(ctx, 0, 0, R - 5);
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.42, 3, 0, 0, R);
  g.addColorStop(0, '#fff3b8');
  g.addColorStop(0.45, '#ffcb3a');
  g.addColorStop(0.85, '#e08d12');
  g.addColorStop(1, '#a85c08');
  ctx.fillStyle = g;
  ctx.fill();
  // спираль вещества
  ctx.save();
  disc(ctx, 0, 0, R - 6);
  ctx.clip();
  ctx.rotate(-0.5);
  ctx.lineCap = 'round';
  for (let i = -8; i <= 8; i++) {
    const h = Math.sin(i * 0.62) * 17;
    line(ctx, [[i * 7, -h], [i * 7, h]]);
    ctx.strokeStyle = 'rgba(150,84,6,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (const s of [-1, 1]) {
    line(ctx, Array.from({ length: 41 }, (_, i): P2 => [(i - 20) * 3, s * Math.sin((i - 20) * 0.266) * 17]));
    ctx.strokeStyle = s > 0 ? 'rgba(150,84,6,0.42)' : 'rgba(255,250,214,0.5)';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(-R * 0.36, -R * 0.56, R * 0.34, R * 0.15, -0.55, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
}

/** Орбита вокруг ядра («Атом»): наклонный эллипс с двумя частицами; три таких медленно вращаются. */
export const ORBIT = { rx: 118, ry: 40 };
export function paintOrbit(ctx: Ctx, tint: string): void {
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20,8,26,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 0, ORBIT.rx, ORBIT.ry, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = tint;
  ctx.stroke();
  for (const s of [0.6, 0.6 + Math.PI]) {
    const x = Math.cos(s) * ORBIT.rx;
    const y = Math.sin(s) * ORBIT.ry;
    disc(ctx, x, y, 8);
    ctx.fillStyle = '#3a1c06';
    ctx.fill();
    const g = ctx.createRadialGradient(x - 2, y - 2.6, 0.6, x, y, 7);
    g.addColorStop(0, '#fffbe2');
    g.addColorStop(1, tint);
    disc(ctx, x, y, 6.4);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

// ───────────── фон ─────────────

/** Кровяное тельце вне фокуса: диск с ямкой. */
function redCell(ctx: Ctx, x: number, y: number, r: number, squash: number, a: number, tone: Rgb): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.08, 0, 0, r);
  g.addColorStop(0, css(mix(tone, BLACK, 0.5)));
  g.addColorStop(0.42, css(mix(tone, BLACK, 0.18)));
  g.addColorStop(0.72, css(mix(tone, WHITE, 0.16)));
  g.addColorStop(1, css(mix(tone, BLACK, 0.45)));
  ctx.fillStyle = g;
  disc(ctx, 0, 0, r);
  ctx.fill();
  ctx.restore();
}

/** Глубина под колонией: плазма, волокна и свет от ядра; w × h — размер окна. */
export function paintPlasma(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createRadialGradient(w * 0.46, h * 0.46, 40, w * 0.5, h * 0.5, w * 0.72);
  g.addColorStop(0, '#5a1f3e');
  g.addColorStop(0.45, '#33122f');
  g.addColorStop(1, '#130a1f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(5);
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * TAU;
    const [dx, dy] = pol(120 + r() * 260, a);
    const [cx, cy] = pol(60 + r() * 90, a + 1.4);
    ctx.beginPath();
    ctx.moveTo(x - dx, y - dy);
    ctx.quadraticCurveTo(x + cx, y + cy, x + dx, y + dy);
    ctx.strokeStyle = `rgba(214,110,140,${0.03 + r() * 0.06})`;
    ctx.lineWidth = 2 + r() * 9;
    ctx.stroke();
  }
}

/** Слой кровяных телец (прозрачный, сдвигается медленнее колонии): n телец радиуса от r0 до r1. */
export function paintBloodCells(ctx: Ctx, w: number, h: number, seed: number, n: number, r0: number, r1: number, tone: string): void {
  const r = rng(seed);
  const t = hex(tone);
  for (let i = 0; i < n; i++) {
    const R = r0 + r() * (r1 - r0);
    redCell(ctx, R + r() * (w - 2 * R), R + r() * (h - 2 * R), R, 0.45 + r() * 0.5, r() * TAU, mix(t, BLACK, r() * 0.35));
  }
}

// ───────────── кольца вокруг узлов ─────────────

/** Радиусы на картинках колец: выбранный узел и свечение (масштабируются под узел). */
export const PICK_R = 24;
export const GLOW_R = 15;
export const PICK_BOX = squareBox(PICK_R + 6);
export const GLOW_BOX = squareBox(GLOW_R * 2);

/** Кольцо выбранного узла: три белые дуги. */
export function paintPick(ctx: Ctx): void {
  ctx.lineCap = 'round';
  for (const [w, style] of [[7, 'rgba(12,6,20,0.7)'], [3.6, '#ffffff']] as const) {
    ctx.lineWidth = w;
    ctx.strokeStyle = style;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, PICK_R, deg(120 * i + 12), deg(120 * i + 96));
      ctx.stroke();
    }
  }
}

/** Зелёное свечение узла, на который хватает ДНК. */
export function paintGlow(ctx: Ctx): void {
  const g = ctx.createRadialGradient(0, 0, GLOW_R * 0.9, 0, 0, GLOW_R * 1.95);
  g.addColorStop(0, 'rgba(93,255,154,0.75)');
  g.addColorStop(1, 'rgba(93,255,154,0)');
  ctx.beginPath();
  ctx.arc(0, 0, GLOW_R * 1.95, 0, TAU);
  ctx.arc(0, 0, GLOW_R * 0.92, 0, TAU, true);
  ctx.fillStyle = g;
  ctx.fill();
  disc(ctx, 0, 0, GLOW_R + 0.6);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7dffb0';
  ctx.stroke();
}

/** Кольцо покупки (белое: цвет — оттенком картинки). */
export function paintBurst(ctx: Ctx): void {
  disc(ctx, 0, 0, PICK_R);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

/** Картинка значка: r — радиус круга, в который он вписан, пикселей экрана игры. */
export function signImage(scene: Phaser.Scene, sign: NodeSign, r: number, color: string): Phaser.GameObjects.Image {
  const box = squareBox(r + 3);
  const key = bakeCanvasArt(scene, `sign-${sign}-${r}-${color}`, box, (ctx) => paintSign(ctx, sign, 0, 0, r / 10, color, 'rgba(12,6,24,0.7)'));
  return artImage(scene, key, box);
}

// ───────────── колонка справа ─────────────

/** Колонка экрана «Улучшения» шириной w на всю высоту h: тёмная пластина со светлой кромкой и тенью на древо (x < 0). */
export function paintSide(ctx: Ctx, w: number, h: number): void {
  ctx.fillStyle = ramp(ctx, -18, 0, 0, 0, 'rgba(6,3,14,0)', 'rgba(6,3,14,0.7)');
  ctx.fillRect(-18, 0, 18, h);
  ctx.fillStyle = ramp(ctx, 0, 0, w * 0.4, h, '#3a2660', '#281a47', '#170e2c');
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ramp(ctx, 0, 0, 0, h, '#c39be8', '#8a66b4', '#4c3576');
  ctx.fillRect(0, 0, 3, h);
}

/** Центр чашки с рисунком в голове карточки. */
export const CARD_DISH = { x: 54, y: 52, r: 42 };

/** Голова карточки улучшения: узор клетки и чашка для рисунка башни. */
export function paintCardHead(ctx: Ctx, sector: string, w: number, h: number): void {
  const { base, dark } = DYES[sector];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, [17, 17, 6, 6]);
  ctx.clip();
  ctx.fillStyle = css(mix(base, dark, 0.42));
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(CARD_DISH.x, CARD_DISH.y);
  PATTERNS[sector]?.(ctx, (a) => css(mix(base, WHITE, 0.55), a), (a) => css(dark, a));
  ctx.restore();
  // к названию узор темнеет: белые и жёлтые буквы читаются
  ctx.fillStyle = ramp(ctx, 60, 0, w, 0, css(mix(dark, BLACK, 0.5), 0.05), css(mix(dark, BLACK, 0.5), 0.72), css(mix(dark, BLACK, 0.5), 0.86));
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = css(WHITE, 0.25);
  ctx.fillRect(0, 0, w, 2);
  ctx.fillStyle = css(BLACK, 0.6);
  ctx.fillRect(0, h - 3, w, 3);
  ctx.restore();
  paintMedal(ctx, { x: CARD_DISH.x, y: CARD_DISH.y, r: CARD_DISH.r, look: 'bought', sign: null }, base, dark, true);
}
