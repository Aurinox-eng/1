/**
 * Газон бактерий заставки. Так лекарства проверяют в лаборатории: чашку засевают бактериями, кладут на неё таблетки, и вокруг каждой остаётся чистый круг.
 * Здесь только расчёт: толпа ползёт к чистым местам, встаёт вокруг них головами внутрь, соседи расталкивают друг друга. Рисует `menuStage.ts`.
 */

/** Чистое место: круг, а с прямой частью — лежачая пилюля. Место с радиусом 0 закрыто. */
export interface Zone {
  x: number;
  y: number;
  r: number;
  /** Полудлина прямой части, 0 — круг. */
  half: number;
}

/** Сколько места нужно бактерии вдоль тела и поперёк, пикселей. */
const LONG = 43;
const WIDE = 28;
/** Ближе этого середина тела к краю чистого места не подходит. */
export const STAND = 24;
/** Насколько газон больше экрана: новые бактерии заползают из-за края. */
const BEYOND = 60;
/** Скорость, с которой толпа сползается к чистому месту, пикселей в секунду, и на каком расстоянии от него она вдвое меньше. */
const CREEP = 24;
const LAZY = 90;
/** Шагов расчёта до первого кадра: толпа уже стоит ровно. */
const SETTLE = 110;

export class Lawn {
  readonly count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** Поворот тела: 0 — голова вверх. */
  readonly turn: Float32Array;
  /** Расстояние до края ближайшего чистого места: внутри него меньше нуля. */
  readonly far: Float32Array;
  /** Направление от ближайшего чистого места. */
  readonly outX: Float32Array;
  readonly outY: Float32Array;
  /** Номер ближайшего чистого места. */
  readonly near: Uint8Array;
  /** 1 — вышла из толпы: её ведёт заставка, соседи её не держат. */
  readonly loose: Uint8Array;
  private readonly cols: number;
  private readonly heads: Int32Array;
  private readonly next: Int32Array;

  constructor(
    private readonly w: number,
    private readonly h: number,
    private readonly zones: readonly Zone[],
    private readonly random: () => number,
  ) {
    const [xs, ys] = [[] as number[], [] as number[]];
    for (let row = 0, y = -BEYOND; y < h + BEYOND; row++, y += LONG * 0.84)
      for (let x = -BEYOND + (row % 2) * WIDE * 0.5; x < w + BEYOND; x += WIDE) {
        const [px, py] = [x + (random() - 0.5) * 10, y + (random() - 0.5) * 10];
        if (this.farFrom(px, py) < STAND) continue;
        xs.push(px);
        ys.push(py);
      }
    const n = (this.count = xs.length);
    this.x = Float32Array.from(xs);
    this.y = Float32Array.from(ys);
    this.turn = new Float32Array(n);
    this.far = new Float32Array(n);
    this.outX = new Float32Array(n);
    this.outY = new Float32Array(n);
    this.near = new Uint8Array(n);
    this.loose = new Uint8Array(n);
    this.cols = Math.ceil((w + BEYOND * 2) / LONG) + 1;
    this.heads = new Int32Array(this.cols * (Math.ceil((h + BEYOND * 2) / LONG) + 1));
    this.next = new Int32Array(n);
    this.look();
    for (let i = 0; i < n; i++) this.turn[i] = this.aim(i);
    for (let i = 0; i < SETTLE; i++) this.step(0.05);
  }

  /** Расстояние от точки до края ближайшего чистого места. */
  farFrom(px: number, py: number): number {
    let best = Infinity;
    for (const z of this.zones) if (z.r > 0) best = Math.min(best, Math.hypot(Math.max(0, Math.abs(px - z.x) - z.half), py - z.y) - z.r);
    return best;
  }

  private look(): void {
    const { x, y, far, outX, outY, near, zones } = this;
    for (let i = 0; i < this.count; i++) {
      let best = 1e6;
      for (let k = 0; k < zones.length; k++) {
        const z = zones[k];
        if (z.r <= 0) continue;
        const dx = x[i] - z.x;
        const over = Math.abs(dx) - z.half;
        const cx = over <= 0 ? 0 : dx > 0 ? over : -over;
        const cy = y[i] - z.y;
        const len = Math.sqrt(cx * cx + cy * cy) || 0.001;
        if (len - z.r >= best) continue;
        best = len - z.r;
        near[i] = k;
        outX[i] = cx / len;
        outY[i] = cy / len;
      }
      far[i] = best;
    }
  }

  /** Поворот, при котором голова смотрит на чистое место. */
  private aim(i: number): number {
    return Math.atan2(-this.outX[i], this.outY[i]);
  }

  /** Вернуть бактерию из-за края экрана: её место в толпе уже заняли соседи. */
  rebirth(i: number): void {
    const side = Math.floor(this.random() * 4);
    const along = this.random();
    this.x[i] = side === 0 ? -BEYOND : side === 1 ? this.w + BEYOND : along * this.w;
    this.y[i] = side === 2 ? -BEYOND : side === 3 ? this.h + BEYOND : along * this.h;
    this.loose[i] = 0;
  }

  /** Один шаг, `dt` — секунд. */
  step(dt: number): void {
    this.look();
    const { x, y, far, outX, outY, turn, loose } = this;
    for (let i = 0; i < this.count; i++) {
      if (loose[i]) continue;
      const over = far[i] - STAND;
      // край выталкивает быстро, толпа притягивается медленно
      const move = over > 0 ? -Math.min(over, (CREEP * dt) / (1 + over / LAZY)) : -over * Math.min(1, dt * 16);
      x[i] += outX[i] * move;
      y[i] += outY[i] * move;
      const d = this.aim(i) - turn[i];
      turn[i] += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 5);
    }
    this.spread();
  }

  /** Соседи расталкивают друг друга: вдоль тела места нужно больше, чем поперёк. */
  private spread(): void {
    const { x, y, turn, loose, heads, next, cols, count } = this;
    const [right, low] = [this.w + BEYOND, this.h + BEYOND];
    const cellOf = (i: number): number => Math.floor((y[i] + BEYOND) / LONG) * cols + Math.floor((x[i] + BEYOND) / LONG);
    heads.fill(-1);
    for (let i = 0; i < count; i++) {
      if (loose[i]) continue;
      x[i] = Math.min(right, Math.max(-BEYOND, x[i]));
      y[i] = Math.min(low, Math.max(-BEYOND, y[i]));
      const c = cellOf(i);
      next[i] = heads[c];
      heads[c] = i;
    }
    // пара считается один раз: соседи впереди в своей клетке и в четырёх соседних
    const around = [0, 1, cols - 1, cols, cols + 1];
    for (let c = 0; c < heads.length; c++)
      for (let i = heads[c]; i >= 0; i = next[i]) {
        // голова смотрит по (sin, −cos)
        const [ax, ay] = [Math.sin(turn[i]), -Math.cos(turn[i])];
        for (const shift of around)
          for (let j = shift ? (c + shift < heads.length ? heads[c + shift] : -1) : next[i]; j >= 0; j = next[j]) {
            const dx = x[j] - x[i];
            const dy = y[j] - y[i];
            const along = (dx * ax + dy * ay) / LONG;
            const across = (dy * ax - dx * ay) / WIDE;
            const q2 = along * along + across * across;
            if (q2 >= 1 || q2 === 0) continue;
            const q = Math.sqrt(q2);
            const k = ((1 - q) / q) * 0.34;
            const pl = along * LONG * k;
            const pw = across * WIDE * k;
            const px = pl * ax - pw * ay;
            const py = pl * ay + pw * ax;
            x[i] -= px;
            y[i] -= py;
            x[j] += px;
            y[j] += py;
          }
      }
  }
}
