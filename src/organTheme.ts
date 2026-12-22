import { CONFIG } from './config';
import { MAP_ID, WORLD } from './level';

/**
 * Вид органов: палитра и узор ткани каждой карты (решение владельца 22 декабря 2026, 14:06 UTC, п. 3; принятый лист — «vid-organov.png»).
 * Меняются только цвета карты и узор; башни, бактерии и правила игры — прежние. Карта рисуется один раз в текстуру (`src/mapArt.ts`), на кадр это не влияет.
 */

type Ctx = CanvasRenderingContext2D;

/** Органы игры; имя органа — имя карты (`MAPS` в `src/level.ts`) без номера уровня. */
export type Organ =
  | 'throat' | 'nose' | 'mouth' | 'ear' | 'skin' | 'lungs' | 'stomach' | 'intestine' | 'bladder' | 'kidney' | 'liver' | 'blood' | 'lymph' | 'bones' | 'heart' | 'brain';

interface OrganLook {
  /** Тон, градусов (HSL). */
  hue: number;
  /** Насыщенность, % (HSL). */
  sat: number;
  /** Сдвиг яркости, пунктов HSL. */
  shift: number;
  /** Узор ткани: добавляет линии в текущий путь или рисует их сам; толщину и цвет задаёт `paintPattern`. */
  pattern: (ctx: Ctx) => void;
}

/** Яркость частей карты, % (HSL), до сдвига органа. */
const LIGHT = {
  cellTop: 35,
  cellBottom: 26,
  cellLine: 44,
  backInner: 19,
  backOuter: 11,
  blocked: 11,
  lane: 8,
  laneEdge: 27,
  pattern: 78,
} as const;
/** Прозрачность узора. */
const PATTERN_ALPHA = 0.13;
/** Тёмные части (фон, закрытая клетка, дорожка, кайма) сдвигаются на эту долю сдвига органа: так на принятом листе. */
const DARK_SHIFT = 0.3;

const TILE = CONFIG.map.tile;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ узоры

/** Повторяемые случайные числа: узор одинаков при каждом запуске и во всех кусках карты. */
function random(seed: number): () => number {
  let s = seed;
  for (let i = 0; i < 5; i++) s = (s * 16807) % 2147483647;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Точки россыпью по всей карте: по одной в квадрате со стороной step, со случайным сдвигом — без пустот и слипшихся куч. */
function scatter(step: number, seed: number, draw: (x: number, y: number, rnd: () => number) => void): void {
  const rnd = random(seed);
  for (let y = 0; y < WORLD.h + step; y += step) {
    for (let x = CONFIG.map.orgW; x < WORLD.w + step; x += step) draw(x + rnd() * step, y + rnd() * step, rnd);
  }
}

/** Все линии узора — одним штрихом: в местах пересечений яркость не складывается. */
function strokes(ctx: Ctx, width: number, path: () => void): void {
  ctx.lineWidth = width * TILE;
  ctx.beginPath();
  path();
  ctx.stroke();
}

/** Кольцо отдельным куском пути. */
function ring(ctx: Ctx, x: number, y: number, rx: number, ry = rx, turn = 0): void {
  ctx.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
  ctx.ellipse(x, y, rx, ry, turn, 0, TAU);
}

/** Волнистые линии: вдоль столбцов (vertical) или рядов. */
function waves(ctx: Ctx, vertical: boolean, step: number, amp: number, length: number, phase: (i: number) => number): void {
  const across = vertical ? WORLD.w : WORLD.h;
  const along = vertical ? WORLD.h : WORLD.w;
  for (let i = 0; i * step * TILE < across + TILE; i++) {
    for (let p = 0; p <= along + 24; p += 24) {
      const q = i * step * TILE + Math.sin((p / (length * TILE)) * TAU + phase(i)) * amp * TILE;
      if (p === 0) ctx.moveTo(vertical ? q : p, vertical ? p : q);
      else ctx.lineTo(vertical ? q : p, vertical ? p : q);
    }
  }
}

/** Соты из шестиугольников со стороной side клеток; at — что ещё нарисовать в центре. */
function honeycomb(ctx: Ctx, side: number, at?: (x: number, y: number) => void): void {
  const r = side * TILE;
  const w = r * Math.sqrt(3);
  for (let row = 0; row * r * 1.5 < WORLD.h + r * 2; row++) {
    for (let x = row % 2 ? w / 2 : 0; x < WORLD.w + w; x += w) {
      const y = row * r * 1.5;
      // три стороны из шести: остальные рисуют соседи
      ctx.moveTo(x - w / 2, y - r / 2);
      ctx.lineTo(x, y - r);
      ctx.lineTo(x + w / 2, y - r / 2);
      ctx.lineTo(x + w / 2, y + r / 2);
      at?.(x, y);
    }
  }
}

/** Извилистая линия из n звеньев длиной len клеток; bend — как круто она поворачивает, радиан. */
function squiggle(ctx: Ctx, x0: number, y0: number, n: number, len: number, bend: number, rnd: () => number): void {
  let x = x0;
  let y = y0;
  let a = rnd() * TAU;
  let turn = rnd() < 0.5 ? -1 : 1;
  ctx.moveTo(x, y);
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.4) turn = -turn;
    a += turn * bend * (0.5 + rnd());
    const mx = x + Math.cos(a) * len * TILE;
    const my = y + Math.sin(a) * len * TILE;
    a += turn * bend * 0.5;
    x = mx + Math.cos(a) * len * TILE;
    y = my + Math.sin(a) * len * TILE;
    ctx.quadraticCurveTo(mx, my, x, y);
  }
}

/** Горло: вертикальные складки. */
const folds = (ctx: Ctx): void => strokes(ctx, 0.06, () => waves(ctx, true, 0.72, 0.14, 9, (i) => i * 0.25));

/** Нос: волоски — короткие изогнутые штрихи. */
const hairs = (ctx: Ctx): void =>
  strokes(ctx, 0.045, () =>
    scatter(0.95 * TILE, 21, (x, y, rnd) => {
      const a = -0.5 + rnd();
      const l = (0.35 + rnd() * 0.35) * TILE;
      const dx = Math.cos(a) * l;
      const dy = Math.sin(a) * l;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + dx * 0.5 + dy * 0.5, y + dy * 0.5 - l * 0.45, x + dx, y + dy);
    }),
  );

/** Рот: сосочки языка — точки разного размера. */
const papillae = (ctx: Ctx): void => {
  ctx.beginPath();
  scatter(0.6 * TILE, 33, (x, y, rnd) => ring(ctx, x, y, (0.05 + rnd() * rnd() * 0.13) * TILE));
  ctx.fill();
};

/** Ухо: спирали улитки. */
const spirals = (ctx: Ctx): void =>
  strokes(ctx, 0.055, () =>
    scatter(3.9 * TILE, 47, (x, y, rnd) => {
      const R = (1.1 + rnd() * 0.8) * TILE;
      const a0 = rnd() * TAU;
      const turns = 3.2;
      for (let i = 0; i <= 90; i++) {
        const a = a0 + (i / 90) * turns * TAU;
        const r = (0.06 + 0.94 * (i / 90)) * R;
        if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
    }),
  );

/** Кожа: мелкие шестиугольные клетки. */
const skinCells = (ctx: Ctx): void => strokes(ctx, 0.05, () => honeycomb(ctx, 0.36));

/** Лёгкие: пузырьки (альвеолы) — гроздья колец. */
const bubbles = (ctx: Ctx): void =>
  strokes(ctx, 0.04, () =>
    scatter(1.9 * TILE, 59, (x, y, rnd) => {
      const n = 4 + Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU;
        const d = (0.15 + rnd() * 0.6) * TILE;
        ring(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, (0.16 + rnd() * 0.2) * TILE);
      }
    }),
  );

/** Желудок: волнистые складки. */
const rugae = (ctx: Ctx): void => strokes(ctx, 0.1, () => waves(ctx, false, 0.85, 0.2, 5.2, (i) => i * 0.9));

/** Кишечник: ворсинки — ряды узких пальцев. */
const villi = (ctx: Ctx): void =>
  strokes(ctx, 0.05, () => {
    const w = 0.13 * TILE;
    for (let row = 0; row * 0.95 * TILE < WORLD.h + TILE; row++) {
      for (let x = row % 2 ? 0.2 * TILE : 0; x < WORLD.w + TILE; x += 0.4 * TILE) {
        const base = (row * 0.95 + 0.72) * TILE;
        const top = base - 0.42 * TILE;
        ctx.moveTo(x - w, base);
        ctx.lineTo(x - w, top);
        ctx.arc(x, top, w, Math.PI, 0);
        ctx.lineTo(x + w, base);
      }
    }
  });

/** Мочевой пузырь: круги волн. */
const ripples = (ctx: Ctx): void =>
  strokes(ctx, 0.045, () =>
    scatter(5.6 * TILE, 71, (x, y, rnd) => {
      const n = 5 + Math.floor(rnd() * 3);
      for (let i = 1; i <= n; i++) ring(ctx, x, y, i * 0.42 * TILE);
    }),
  );

/** Почки: извитые канальцы. */
const tubules = (ctx: Ctx): void => strokes(ctx, 0.05, () => scatter(1.7 * TILE, 83, (x, y, rnd) => squiggle(ctx, x, y, 7, 0.16, 1.1, rnd)));

/** Печень: шестиугольные дольки с веной в центре. */
const lobules = (ctx: Ctx): void => {
  const centers: [number, number][] = [];
  strokes(ctx, 0.055, () => honeycomb(ctx, 0.74, (x, y) => centers.push([x, y])));
  ctx.beginPath();
  for (const [x, y] of centers) ring(ctx, x, y, 0.09 * TILE);
  ctx.fill();
};

/** Кровь: эритроциты — наклонные диски с вмятиной. */
const redCells = (ctx: Ctx): void =>
  strokes(ctx, 0.05, () =>
    scatter(1.25 * TILE, 97, (x, y, rnd) => {
      const r = (0.26 + rnd() * 0.12) * TILE;
      const flat = 0.6 + rnd() * 0.4;
      const turn = rnd() * Math.PI;
      ring(ctx, x, y, r, r * flat, turn);
      ring(ctx, x, y, r * 0.42, r * 0.42 * flat, turn);
    }),
  );

/** Лимфа: сеть сосудов с узлами — точка соединена с соседями справа и снизу. */
const lymphNet = (ctx: Ctx): void => {
  const step = 2.1 * TILE;
  const cols = Math.ceil(WORLD.w / step) + 2;
  const nodes: [number, number][] = [];
  const rnd = random(109);
  const rows = Math.ceil(WORLD.h / step) + 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) nodes.push([(c - 0.5 + rnd() * 0.8) * step, (r - 0.5 + rnd() * 0.8) * step]);
  strokes(ctx, 0.05, () => {
    for (let i = 0; i < nodes.length; i++) {
      const links = [i % cols < cols - 1 ? i + 1 : -1, i + cols, i % cols < cols - 1 && rnd() < 0.35 ? i + cols + 1 : -1];
      for (const j of links) {
        if (j < 0 || j >= nodes.length || rnd() < 0.15) continue;
        ctx.moveTo(...nodes[i]);
        ctx.lineTo(...nodes[j]);
      }
    }
  });
  ctx.beginPath();
  for (const [x, y] of nodes) ring(ctx, x, y, 0.12 * TILE);
  ctx.fill();
};

/** Кости: ячейки губчатой кости. */
const spongy = (ctx: Ctx): void =>
  strokes(ctx, 0.06, () => scatter(0.95 * TILE, 127, (x, y, rnd) => ring(ctx, x, y, (0.28 + rnd() * 0.2) * TILE, (0.18 + rnd() * 0.14) * TILE, rnd() * Math.PI)));

/** Сердце: мышечные волокна — косые линии. */
const fibers = (ctx: Ctx): void =>
  strokes(ctx, 0.05, () => {
    const step = 0.36 * TILE;
    for (let x = -WORLD.h; x < WORLD.w + WORLD.h; x += step) {
      ctx.moveTo(x, WORLD.h);
      ctx.bezierCurveTo(x + WORLD.h * 0.36, WORLD.h * 0.66, x + WORLD.h * 0.28, WORLD.h * 0.34, x + WORLD.h * 0.64, 0);
    }
  });

/** Мозг: извилины — толстые петляющие борозды. */
const gyri = (ctx: Ctx): void => strokes(ctx, 0.13, () => scatter(1.9 * TILE, 139, (x, y, rnd) => squiggle(ctx, x, y, 7, 0.24, 0.95, rnd)));

// ------------------------------------------------------------------ палитра

export const ORGANS: Record<Organ, OrganLook> = {
  throat: { hue: 342, sat: 46, shift: 0, pattern: folds },
  nose: { hue: 24, sat: 48, shift: 0, pattern: hairs },
  mouth: { hue: 4, sat: 50, shift: 0, pattern: papillae },
  ear: { hue: 40, sat: 52, shift: 0, pattern: spirals },
  skin: { hue: 18, sat: 30, shift: 5, pattern: skinCells },
  lungs: { hue: 196, sat: 48, shift: 0, pattern: bubbles },
  stomach: { hue: 76, sat: 40, shift: 0, pattern: rugae },
  intestine: { hue: 12, sat: 34, shift: 0, pattern: villi },
  bladder: { hue: 172, sat: 44, shift: 0, pattern: ripples },
  kidney: { hue: 322, sat: 36, shift: 0, pattern: tubules },
  liver: { hue: 14, sat: 58, shift: -5, pattern: lobules },
  blood: { hue: 354, sat: 62, shift: 0, pattern: redCells },
  lymph: { hue: 142, sat: 32, shift: 0, pattern: lymphNet },
  bones: { hue: 44, sat: 16, shift: 8, pattern: spongy },
  heart: { hue: 348, sat: 54, shift: -3, pattern: fibers },
  brain: { hue: 286, sat: 26, shift: 4, pattern: gyri },
};

/** Орган текущей карты; у тестовой карты «корни» своего органа нет — у неё вид Горла. */
export function currentOrgan(): Organ {
  const name = MAP_ID.replace(/\d+$/, '');
  return name in ORGANS ? (name as Organ) : 'throat';
}

/** Цвет органа с яркостью light (% HSL, уже со сдвигом) и прозрачностью. */
function shade(organ: Organ, light: number, alpha = 1): string {
  const { hue, sat } = ORGANS[organ];
  return `hsla(${hue}, ${sat}%, ${light}%, ${alpha})`;
}

/** Цвета карты органа, в формате CSS. */
export interface OrganPalette {
  cellTop: string;
  cellBottom: string;
  cellLine: string;
  /** Светлая кромка свободной клетки сверху. */
  cellRim: string;
  backInner: string;
  backOuter: string;
  /** Россыпь светлых пятен фона; прозрачность — от вызова. */
  speck: (alpha: number) => string;
  blocked: string;
  blockedHatch: string;
  blockedLine: string;
  lane: string;
  laneEdge: string;
  laneGlow: string;
  /** Светлая середина дорожки. */
  laneMiddle: string;
}

export function organPalette(organ: Organ = currentOrgan()): OrganPalette {
  const { shift } = ORGANS[organ];
  const light = (value: number): number => value + shift;
  const dark = (value: number): number => value + shift * DARK_SHIFT;
  return {
    cellTop: shade(organ, light(LIGHT.cellTop)),
    cellBottom: shade(organ, light(LIGHT.cellBottom)),
    cellLine: shade(organ, light(LIGHT.cellLine)),
    cellRim: shade(organ, 87, 0.16),
    backInner: shade(organ, dark(LIGHT.backInner)),
    backOuter: shade(organ, dark(LIGHT.backOuter)),
    speck: (alpha) => shade(organ, 74, alpha),
    blocked: shade(organ, dark(LIGHT.blocked)),
    blockedHatch: shade(organ, 46, 0.22),
    blockedLine: shade(organ, 32, 0.7),
    lane: shade(organ, dark(LIGHT.lane)),
    laneEdge: shade(organ, dark(LIGHT.laneEdge)),
    laneGlow: shade(organ, 72, 0.35),
    laneMiddle: shade(organ, 57, 0.1),
  };
}

/** Узор ткани органа: поверх клеток и под дорожками. */
export function paintPattern(ctx: Ctx, organ: Organ = currentOrgan()): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = shade(organ, LIGHT.pattern, PATTERN_ALPHA);
  ctx.fillStyle = shade(organ, LIGHT.pattern, PATTERN_ALPHA);
  ORGANS[organ].pattern(ctx);
  ctx.restore();
}
