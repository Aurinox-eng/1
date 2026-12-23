/**
 * Значки узлов древа (Canvas 2D). Каждый нарисован в круге радиуса 1 с центром в 0, 0 цветом, который уже задан: у обычных узлов значок по виду улучшения, у ключевого узла каждой башни — свой.
 */

type C2 = CanvasRenderingContext2D;
type P = readonly [x: number, y: number];
const TAU = Math.PI * 2;

const line = (c: C2, width: number, ...lines: P[][]): void => {
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  for (const l of lines) l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};
const area = (c: C2, ...points: P[]): void => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};
const dot = (c: C2, x: number, y: number, r: number): void => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
const ring = (c: C2, x: number, y: number, r: number, width: number, from = 0, to = TAU): void => {
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.stroke();
};
const at = (deg: number, r: number, x = 0, y = 0): P => [x + Math.sin((deg * Math.PI) / 180) * r, y - Math.cos((deg * Math.PI) / 180) * r];
const burst = (c: C2, rays: number, inner: number, turn = 0): void => area(c, ...Array.from({ length: rays * 2 }, (_, i) => at(turn + (i * 180) / rays, i % 2 ? inner : 1)));
const drop = (c: C2, x: number, y: number, r: number): void => {
  c.beginPath();
  c.moveTo(x, y - r * 1.55);
  c.bezierCurveTo(x + r * 0.5, y - r * 0.7, x + r, y - r * 0.35, x + r, y + r * 0.15);
  c.arc(x, y + r * 0.15, r, 0, Math.PI);
  c.bezierCurveTo(x - r, y - r * 0.35, x - r * 0.5, y - r * 0.7, x, y - r * 1.55);
  c.fill();
};
const shield = (c: C2): void => {
  c.beginPath();
  c.moveTo(0, -0.95);
  c.quadraticCurveTo(0.42, -0.62, 0.84, -0.62);
  c.bezierCurveTo(0.86, 0.2, 0.5, 0.72, 0, 1);
  c.bezierCurveTo(-0.5, 0.72, -0.86, 0.2, -0.84, -0.62);
  c.quadraticCurveTo(-0.42, -0.62, 0, -0.95);
  c.closePath();
};
const arrow = (c: C2, x: number, y: number, deg: number, r: number): void => area(c, at(deg, r, x, y), at(deg + 128, r, x, y), at(deg - 128, r, x, y));

const GLYPHS = {
  /** Сила: вспышка. */
  power: (c: C2) => burst(c, 8, 0.45),
  /** Чаще: двойная стрелка. */
  rate: (c: C2) => line(c, 0.3, [[-0.68, 0.06], [0, -0.62], [0.68, 0.06]], [[-0.68, 0.72], [0, 0.04], [0.68, 0.72]]),
  /** Дальше: цель. */
  range: (c: C2) => {
    ring(c, 0, 0, 0.66, 0.2);
    dot(c, 0, 0, 0.24);
    line(c, 0.2, ...[0, 90, 180, 270].map((d) => [at(d, 0.7), at(d, 0.98)]));
  },
  /** Дешевле: монета со стрелкой вниз. */
  cheap: (c: C2) => {
    ring(c, 0, 0, 0.88, 0.18);
    line(c, 0.22, [[0, -0.42], [0, 0.32]], [[-0.34, 0.04], [0, 0.4], [0.34, 0.04]]);
  },
  /** «Связка»: два звена. */
  link: (c: C2) => {
    ring(c, -0.36, 0.3, 0.5, 0.21, -0.35, 4.85);
    ring(c, 0.36, -0.3, 0.5, 0.21, 2.8, 8);
  },
  /** «Сильное вещество»: колба. */
  damage: (c: C2) => {
    line(c, 0.18, [[-0.36, -0.88], [0.36, -0.88]], [[-0.2, -0.84], [-0.2, -0.3], [-0.74, 0.62], [-0.56, 0.86], [0.56, 0.86], [0.74, 0.62], [0.2, -0.3], [0.2, -0.84]]);
    area(c, [-0.44, 0.24], [0.44, 0.24], [0.66, 0.64], [0.5, 0.8], [-0.5, 0.8], [-0.66, 0.64]);
  },
  /** Стартовые монеты: монета с плюсом. */
  coins: (c: C2) => {
    ring(c, 0, 0, 0.88, 0.18);
    line(c, 0.24, [[0, -0.4], [0, 0.4]], [[-0.4, 0], [0.4, 0]]);
  },
  /** Монеты за бактерию: монета со стрелкой вверх. */
  reward: (c: C2) => {
    ring(c, 0, 0, 0.88, 0.18);
    line(c, 0.22, [[0, 0.42], [0, -0.32]], [[-0.34, -0.04], [0, -0.4], [0.34, -0.04]]);
  },
  lives: (c: C2) => {
    c.beginPath();
    c.moveTo(0, 0.92);
    c.bezierCurveTo(-1.5, -0.1, -0.86, -1.22, 0, -0.46);
    c.bezierCurveTo(0.86, -1.22, 1.5, -0.1, 0, 0.92);
    c.fill();
  },
  shield: (c: C2) => {
    shield(c);
    c.fill();
  },
  /** Утилизация: стрелка по кругу. */
  recycle: (c: C2) => {
    ring(c, 0, 0, 0.68, 0.24, -0.4, 4.4);
    arrow(c, 0.7, -0.34, 24, 0.46);
  },
  /** Подкрепление: крест. */
  reinforce: (c: C2) => line(c, 0.52, [[0, -0.62], [0, 0.62]], [[-0.62, 0], [0.62, 0]]),
  /** Лихорадка: градусник. */
  fever: (c: C2) => {
    line(c, 0.34, [[0, -0.8], [0, 0.4]]);
    dot(c, 0, 0.56, 0.42);
    line(c, 0.14, [[0.42, -0.62], [0.66, -0.62]], [[0.42, -0.26], [0.66, -0.26]]);
  },
  /** Автостарт: «дальше». */
  autoWave: (c: C2) => {
    area(c, [-0.82, -0.62], [0, 0], [-0.82, 0.62]);
    area(c, [-0.06, -0.62], [0.76, 0], [-0.06, 0.62]);
    line(c, 0.2, [[0.86, -0.56], [0.86, 0.56]]);
  },

  // ───── ключевые узлы ─────
  pillKey: (c: C2) => {
    line(c, 0.2, [[-0.86, -0.72], [-0.26, 0.5], [0.44, -0.44]]);
    arrow(c, 0.56, -0.6, 38, 0.42);
    line(c, 0.16, [[-0.86, 0.78], [0.86, 0.78]]);
  },
  syrupKey: (c: C2) => {
    drop(c, 0, -0.26, 0.38);
    for (const [y, r] of [[0.52, 0.56], [0.84, 0.92]] as const) line(c, 0.18, [[-r, y], [-r / 2, y - 0.13], [0, y], [r / 2, y + 0.13], [r, y]]);
  },
  fizzKey: (c: C2) => {
    dot(c, 0, 0, 0.24);
    for (let d = 0; d < 360; d += 60) area(c, at(d, 1), at(d + 16, 0.46), at(d - 16, 0.46));
  },
  syringeKey: (c: C2) => area(c, [0.22, -1], [-0.6, 0.16], [-0.06, 0.16], [-0.24, 1], [0.6, -0.22], [0.06, -0.22]),
  ampuleKey: (c: C2) => {
    ring(c, 0, 0, 0.42, 0.18);
    line(c, 0.18, ...Array.from({ length: 8 }, (_, i) => [at(i * 45, 0.68), at(i * 45, i % 2 ? 0.86 : 1)]));
  },
  antibioticKey: (c: C2) => {
    dot(c, -0.56, 0.36, 0.4);
    ring(c, 0.56, -0.36, 0.32, 0.17);
    line(c, 0.17, [[-0.2, 0.12], [0.14, -0.1]]);
    arrow(c, -0.5, -0.62, 45, 0.24);
  },
  lampKey: (c: C2) => {
    dot(c, 0, -0.66, 0.3);
    c.save();
    c.globalAlpha *= 0.62;
    area(c, [-0.16, -0.44], [0.16, -0.44], [0.84, 0.94], [-0.84, 0.94]);
    c.restore();
  },
  vitaminKey: (c: C2) => {
    c.lineWidth = 0.18;
    c.lineJoin = 'round';
    shield(c);
    c.stroke();
    line(c, 0.22, [[0, -0.3], [0, 0.36]], [[-0.33, 0.03], [0.33, 0.03]]);
  },
  frostKey: (c: C2) => {
    line(c, 0.17, ...[0, 60, 120].map((d) => [at(d, 0.95), at(d + 180, 0.95)]));
    line(c, 0.14, ...[0, 60, 120, 180, 240, 300].map((d) => [at(d - 24, 0.74), at(d, 0.48), at(d + 24, 0.74)]));
  },
  patchKey: (c: C2) => {
    for (const s of [1, -1]) {
      ring(c, 0, 0.16 * s, 0.76, 0.17, s > 0 ? 0.2 : Math.PI + 0.2, s > 0 ? Math.PI - 0.2 : TAU - 0.2);
      for (const x of [-0.42, 0, 0.42]) area(c, [x - 0.15, s * (0.78 - Math.abs(x) * 0.3)], [x + 0.15, s * (0.78 - Math.abs(x) * 0.3)], [x, s * 0.2]);
    }
  },
  serumKey: (c: C2) => {
    line(c, 0.27, [[0, 0.92], [0, 0.04], [-0.6, -0.62]], [[0, 0.04], [0.6, -0.62]]);
    line(c, 0.17, [[-0.92, -0.42], [-0.66, -0.12]], [[0.92, -0.42], [0.66, -0.12]]);
  },
  sprayKey: (c: C2) => {
    for (const y of [-0.62, 0, 0.62]) line(c, 0.17, [[-0.92, y], [-0.44, y - 0.16], [0, y], [0.36, y]]);
    for (const y of [-0.62, 0, 0.62]) arrow(c, 0.56, y, 90, 0.34);
  },
  probioticKey: (c: C2) => {
    line(c, 0.15, [at(0, 0.6), at(120, 0.6), at(240, 0.6), at(0, 0.6)]);
    for (const d of [0, 120, 240]) dot(c, ...at(d, 0.6), 0.34);
  },
  dripKey: (c: C2) => {
    drop(c, -0.42, 0.3, 0.42);
    drop(c, 0.46, -0.12, 0.42);
  },
  vaccineKey: (c: C2) => {
    c.lineWidth = 0.18;
    c.lineJoin = 'round';
    shield(c);
    c.stroke();
    line(c, 0.22, [[-0.36, -0.02], [-0.06, 0.3], [0.4, -0.32]]);
  },
  sorbentKey: (c: C2) => {
    c.lineWidth = 0.19;
    c.lineCap = 'round';
    for (const turn of [0, TAU / 3, (TAU * 2) / 3]) {
      c.beginPath();
      for (let i = 0; i <= 14; i++) {
        const [a, r] = [turn + i * 0.17, 0.22 + i * 0.052];
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.stroke();
    }
    dot(c, 0, 0, 0.15);
  },
};

export type Glyph = keyof typeof GLYPHS;

/** Значок улучшения `upgrade` (`pillPower`, `damage`…). */
export function glyphOf(upgrade: string): Glyph {
  if (upgrade in GLYPHS) return upgrade as Glyph;
  const kind = /[A-Z][a-z]*$/.exec(upgrade)?.[0].toLowerCase() ?? '';
  return kind === 'harvest' ? 'reward' : kind in GLYPHS ? (kind as Glyph) : 'power';
}

/** Рисует значок радиуса `r` вокруг 0, 0. */
export function paintGlyph(c: C2, glyph: Glyph, r: number, color: string): void {
  c.save();
  c.scale(r, r);
  c.fillStyle = c.strokeStyle = color;
  GLYPHS[glyph](c);
  c.restore();
}

export const GLYPH_NAMES = Object.keys(GLYPHS) as Glyph[];
