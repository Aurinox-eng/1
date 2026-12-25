import type { BossId } from '../config';
import { blob, broken, cell, flesh, fur, hair, lit, pill, pillEdge, round, shell, shore, starAt, thorns, thread, veins, wave, whip, whips, type Bug } from './bugBrush';
import { MUTANT_HUES, amoeba, arrow, bubbles, cup, drill, eggShape, facets, feelers, gear, hooks, knobs, ladder, loot, lumps, manta, meal, mine, needle, nest, nozzle, plough, rainbow, redCell, sack, scales, shields, specks, sporule, spring } from './bugShapes';
import { TAU, disc, inside, line, mix, polar, rgba, ring, type Point } from './pen';

/** Точки пути: `n` шагов, `at(k)` — место на доле `k`. */
const track = (n: number, at: (k: number) => Point): Point[] => Array.from({ length: n + 1 }, (_, i) => at(i / n));

/** Мини-боссы и боссы: родня своего вида, крупнее и сложнее. */
export const BOSSES: Record<BossId, Bug> = {
  // Горло
  /** Колония: семь тел в общем ворсе. */
  colony: {
    r: 60, w: 2.7, h: 2.7, cy: 0.5, color: 0x4be37f, frames: 12, fps: 9, half: [1, 1],
    paint: (c, t, d, h, r) => {
      fur(c, 78, 9, r * 0.27, r * 0.024, t, h, round(r * 0.84));
      whips(c, 7, r, 0.8, 0.42, t, h, 0.3);
      const cells: Point[] = [...Array.from({ length: 6 }, (_, i) => polar((i * TAU) / 6 + 0.26, r * (0.54 + 0.014 * wave(t, i / 6)))), [0, 0]];
      for (const [i, [x, y]] of cells.entries())
        inside(c, x, y, i, 1, () => {
          blob(c, (a) => r * (0.335 + 0.008 * Math.sin(a * 3 + t * TAU + i)));
          flesh(c, d, r * 0.34, h, r * 0.036);
          veins(c, d, r * 0.23, h, 31 + i, 4, r * 0.026, 0.5 + 0.5 * wave(t, i / 7));
        });
    },
  },
  /** Вожак палочек: огромная палочка, жгутики со всех сторон. */
  rodLeader: {
    r: 34, w: 3.6, h: 6.8, cy: 0.5, color: 0x55b4ff, frames: 12, fps: 11, along: true, half: [2.4, 1],
    paint: (c, t, d, h, r) => {
      const [half, w] = [r * 1.35, r * 0.95];
      const edge = pillEdge(half, w * 0.94);
      for (let i = 0; i < 12; i++) {
        const { p, out } = edge(((i + 0.5) * TAU) / 12);
        whip(c, p, out + 0.5 * Math.cos(out), r * 1.05, r * 0.085, 1.2, r * 0.2, t * TAU + i * 1.3, h.root, h.rim);
      }
      fur(c, 70, 15, r * 0.26, r * 0.035, t, h, edge);
      pill(c, half, w);
      flesh(c, d, half + w, h, r * 0.075);
      c.lineWidth = r * 0.03;
      c.strokeStyle = rgba(h.color, 0.5);
      pill(c, half, w * 0.82);
      c.stroke();
      thread(c, d, half * 1.05, w * 0.42, 3.4, t, r * 0.085, h);
    },
  },
  /** Броненосец: двойной ряд пластин. */
  armadillo: {
    r: 66, w: 2.6, h: 2.6, cy: 0.5, color: 0xa87bff, frames: 10, fps: 8, half: [1, 1],
    paint: (c, t, d, h, r) => {
      shell(c, d, r * 0.93, h, 10, t, 0.66);
      shell(c, d, r * 0.56, h, 6, 1 - t, 0.46);
    },
  },
  /** Матка роя: большая, вокруг кружат маленькие. */
  swarmQueen: {
    r: 60, w: 3, h: 3, cy: 0.5, color: 0x4fe8d2, frames: 12, fps: 10, half: [1, 1],
    paint: (c, t, d, h, r) => {
      whips(c, 9, r, 0.6, 0.72, t, h, 0.45);
      fur(c, 60, 19, r * 0.22, r * 0.024, t, h, round(r * 0.62));
      blob(c, (a) => r * 0.65 * (1 + 0.018 * Math.sin(a * 4 + t * TAU)));
      flesh(c, d, r * 0.65, h, r * 0.045);
      for (let i = 0; i < 6; i++) {
        const [x, y] = polar(((i + t) * TAU) / 6, r * 0.37);
        disc(c, x, y, r * 0.135, h.edge);
        ring(c, x, y, r * 0.135, r * 0.03, h.rim);
        disc(c, x, y, r * 0.05, h.hot);
      }
      veins(c, d, r * 0.2, h, 41, 5, r * 0.03, 0.5 + 0.5 * wave(t));
    },
  },
  /** Колония-гигант: та самая бактерия с заставки — густой ворс, длинные щупальца, сеть прожилок во всё тело. */
  giantColony: {
    r: 84, w: 3.2, h: 3.2, cy: 0.5, color: 0x4be37f, frames: 12, fps: 9, half: [1, 1],
    paint: (c, t, d, h, r) => {
      whips(c, 13, r, 0.66, 0.9, t, h, 0.34);
      fur(c, 120, 23, r * 0.36, r * 0.022, t, h, round(r * 0.68));
      fur(c, 90, 27, r * 0.24, r * 0.02, t, h, round(r * 0.66));
      blob(c, (a) => r * 0.72 * (1 + 0.012 * Math.sin(a * 5 + t * TAU)));
      flesh(c, d, r * 0.72, h, r * 0.035);
      fur(c, 60, 29, r * 0.16, r * 0.014, t, { ...h, rim: rgba(mix(h.color, 0x050a18, 0.35), 1), hot: h.rim }, round(r * 0.52));
      veins(c, d, r * 0.64, h, 73, 8, r * 0.034, 0.5 + 0.5 * wave(t), 3);
    },
  },

  // Нос
  /** Споровик: большая спора, внутри кружат маленькие. */
  sporeling: {
    r: 45, w: 2.9, h: 2.9, cy: 0.5, color: 0xc58bff, frames: 10, fps: 8, half: [1.1, 1.1],
    paint: (c, t, d, h, r) => {
      knobs(c, h, r, 16, (t * TAU) / 8, [1.14, 0.94], 0.075);
      blob(c, () => r * 0.76);
      flesh(c, d, r * 0.76, h, r * 0.055);
      for (let i = 0; i < 5; i++) sporule(c, d, h, ...polar(((i - t) * TAU) / 5, r * 0.45), r * 0.18, t * TAU + i);
      lit(c, d, h, r * 0.2, () => disc(c, 0, 0, r * (0.12 + 0.02 * wave(t)), h.hot));
    },
  },
  /** Знахарь: крест в кольце, между лучами четыре малых креста. */
  shaman: {
    r: 60, w: 2.9, h: 2.9, cy: 0.5, color: 0x7ff0b8, frames: 12, fps: 8, half: [1.05, 1.05],
    paint: (c, t, d, h, r) => {
      const body = starAt(4, r * 0.5, 1, () => r * 0.5);
      whips(c, 8, r, 0.62, 0.5, t, h, 0.3);
      fur(c, 80, 61, r * 0.2, r * 0.022, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.05);
      for (let i = 0; i < 4; i++) {
        const [x, y] = polar(((i + 0.5) * TAU) / 4, r * 0.86);
        const s = r * (0.12 + 0.02 * wave(t, i / 4));
        lit(c, d, h, r * 0.12, () => {
          line(c, r * 0.075, h.hot, [x - s, y], [x + s, y]);
          line(c, r * 0.075, h.hot, [x, y - s], [x, y + s]);
        });
      }
      ring(c, 0, 0, r * 0.52, r * 0.03, rgba(h.color, 0.7));
      lit(c, d, h, r * 0.3, () => {
        const s = r * (0.34 + 0.03 * wave(t));
        for (const q of [0, 1]) inside(c, 0, 0, (q * Math.PI) / 2, 1, () => line(c, r * 0.16, h.hot, [-s, 0], [s, 0]));
      });
    },
  },
  /** Скакун: панцирь на двух пружинах. */
  hopper: {
    r: 55, w: 2.7, h: 3.2, cy: 0.44, color: 0xffb74a, frames: 10, fps: 12, along: true, half: [1.3, 0.9],
    paint: (c, t, d, h, r) => {
      const k = 0.5 + 0.5 * wave(t);
      for (const s of [-1, 1]) inside(c, s * r * 0.46, 0, -s * 0.12, 1, () => spring(c, d, h, r * 0.62, r * 0.2, r * (0.72 + 0.36 * k), r * 0.25));
      inside(c, 0, -r * (0.26 + 0.12 * k), 0, 1, () => shell(c, d, r * 0.88, h, 8, t, 0.56));
    },
  },
  /** Мать спор: мешок с колючими спорами внутри, щупальца по кругу. */
  sporeMother: {
    r: 95, w: 2.8, h: 2.8, cy: 0.5, color: 0xf06ac0, frames: 10, fps: 7, half: [1, 1],
    paint: (c, t, d, h, r) => {
      whips(c, 11, r, 0.74, 0.5, t, h, 0.4);
      fur(c, 96, 63, r * 0.17, r * 0.016, t, h, round(r * 0.8));
      blob(c, (a) => r * (0.83 + 0.014 * Math.sin(a * 5 + t * TAU)));
      flesh(c, d, r * 0.83, h, r * 0.036);
      for (let i = 0; i < 6; i++) sporule(c, d, h, ...polar((i * TAU) / 6 + 0.2, r * (0.5 + 0.015 * wave(t, i / 6))), r * 0.2, 0.4 * wave(t, i / 6) + i);
      sporule(c, d, h, 0, 0, r * 0.24, -0.4 * wave(t));
    },
  },
  /** Глушитель: в два ряда булав, внутрь со всех сторон втягиваются волны звука. */
  silencer: {
    r: 45, w: 3, h: 3, cy: 0.5, color: 0x9a74ff, frames: 12, fps: 9, half: [1.12, 1.12],
    paint: (c, t, d, h, r) => {
      knobs(c, h, r, 24, (t * TAU) / 12, [1.22, 1], 0.06);
      blob(c, () => r * 0.84);
      flesh(c, d, r * 0.84, h, r * 0.05);
      lit(c, d, h, r * 0.1, () => {
        for (let i = 0; i < 4; i++) {
          const k = (i + 1 - t) / 4;
          c.globalAlpha = Math.min(1, k * 2.6, (1 - k) * 5);
          for (let q = 0; q < 4; q++) ring(c, 0, 0, r * (0.18 + 0.58 * k), r * 0.05, i % 2 ? h.rim : h.hot, (q * TAU) / 4 + 0.32, ((q + 1) * TAU) / 4 - 0.32);
        }
        c.globalAlpha = 1;
        disc(c, 0, 0, r * (0.13 + 0.03 * wave(t)), h.hot);
      });
    },
  },

  // Рот и зубы
  /** Зубной камень: огранённая глыба в тонкой плёнке. */
  tartar: {
    r: 65, w: 2.7, h: 2.7, cy: 0.5, color: 0xf0e08c, frames: 8, fps: 5, half: [1.1, 1.1],
    paint: (c, t, d, h, r) => {
      blob(c, (a) => r * (1.12 + 0.05 * Math.sin(a * 8 + t * TAU) + 0.03 * Math.sin(a * 5 - t * TAU)));
      c.fillStyle = rgba(h.color, 0.14);
      c.fill();
      c.lineWidth = r * 0.028;
      c.strokeStyle = rgba(h.color, 0.7);
      c.stroke();
      facets(c, d, h, r * 0.98, [0.94, 0.82, 1, 0.86, 0.93, 1, 0.8, 0.96, 0.87], r * 0.045);
    },
  },
  /** Тень: три прерывистых края, дымные щупальца. */
  shadow: {
    r: 60, w: 3, h: 3, cy: 0.5, color: 0xc9b6ff, frames: 12, fps: 8, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const smoke = { ...h, root: rgba(h.color, 0.4), rim: rgba(h.color, 0.22) };
      whips(c, 12, r, 0.7, 0.72, t, smoke, 0.5);
      const body = (a: number): number => r * (0.9 + 0.06 * Math.sin(a * 3 + t * TAU) + 0.035 * Math.sin(a * 5 - t * TAU));
      blob(c, body);
      c.fillStyle = rgba(0x0a0c20, 0.72);
      c.fill();
      lit(c, d, h, r * 0.14, () => {
        broken(c, body, 11, 0.6, t / 11, r * 0.06, h.rim);
        broken(c, (a) => body(a) * 0.7, 8, 0.55, -t / 8, r * 0.045, rgba(h.color, 0.75));
        broken(c, (a) => body(a) * 0.42, 5, 0.5, t / 5, r * 0.035, rgba(h.color, 0.6));
        disc(c, 0, 0, r * 0.1, h.hot);
      });
    },
  },
  /** Кариес: край изъеден, внутри чёрные дыры, от них трещины. */
  caries: {
    r: 65, w: 2.8, h: 2.8, cy: 0.5, color: 0xf0a24a, frames: 10, fps: 7, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const bites: readonly (readonly [at: number, deep: number, wide: number])[] = [[0.35, 0.34, 0.26], [1.75, 0.22, 0.2], [2.95, 0.36, 0.3], [4.2, 0.2, 0.17], [5.25, 0.3, 0.22]];
      const body = (a: number): number => {
        let k = 1.02 + 0.015 * Math.sin(a * 6 + t * TAU);
        for (const [at, deep, wide] of bites) k -= deep * Math.exp(-((Math.atan2(Math.sin(a - at), Math.cos(a - at)) / wide) ** 2));
        return r * k;
      };
      fur(c, 90, 67, r * 0.17, r * 0.02, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.05);
      veins(c, d, r * 0.72, h, 71, 7, r * 0.028, 0.5 + 0.5 * wave(t), 2);
      for (const [x, y, s] of [[-0.12, -0.34, 0.23], [0.4, 0.2, 0.17], [-0.36, 0.26, 0.2], [0.1, 0.56, 0.1], [0.42, -0.3, 0.1]] as const) {
        inside(c, x * r, y * r, x * 9, 1, () => {
          blob(c, (a) => r * s * (1 + 0.14 * Math.sin(a * 3 + x * 9) + 0.07 * Math.sin(a * 5)));
          c.fillStyle = 'rgba(3,4,10,0.94)';
          c.fill();
          lit(c, d, h, r * 0.08, () => {
            c.lineWidth = r * 0.035;
            c.strokeStyle = h.hot;
            c.stroke();
          });
        });
      }
    },
  },

  // Ухо
  /** Живучий: восемь длинных лучей, они отрастают по кругу. */
  hardy: {
    r: 75, w: 2.7, h: 2.7, cy: 0.5, color: 0x35dc9c, frames: 12, fps: 8, half: [1.05, 1.05],
    paint: (c, t, d, h, r) => {
      const reach = (i: number): number => r * 0.72 * (1 - 0.4 * Math.max(0, Math.cos((t - i / 8) * TAU)) ** 3);
      const body = starAt(8, r * 0.42, 1.5, reach);
      fur(c, 96, 69, r * 0.12, r * 0.018, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.045);
      lit(c, d, h, r * 0.12, () => {
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8 - Math.PI / 2;
          const end = r * 0.3 + reach(i) * 0.7;
          line(c, r * 0.04, h.hot, polar(a, r * 0.24), polar(a, end * 0.66));
          for (const k of [0.78, 0.92]) disc(c, ...polar(a, end * k), r * 0.03, h.hot);
        }
      });
      cell(c, d, 0, 0, r * (0.2 + 0.015 * wave(t)), h, r * 0.04, 0.4);
    },
  },
  /** Мортира: два сопла, капли летят по очереди. */
  mortar: {
    r: 65, w: 2.9, h: 3.2, cy: 0.56, color: 0xc6dc4e, frames: 12, fps: 9, along: true, half: [1.15, 0.95],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1]) inside(c, s * r * 0.34, r * 0.16, s * 0.26, 1, () => nozzle(c, (t + (s > 0 ? 0.5 : 0)) % 1, d, h, r * 0.72, r * 0.46, r * 1.14));
      const sac = r * (0.82 + 0.025 * wave(t));
      fur(c, 60, 73, r * 0.18, r * 0.022, t, h, (a) => ({ p: polar(a, sac * 0.96, 0, r * 0.26), out: a }));
      inside(c, 0, r * 0.26, 0, 1, () => {
        blob(c, () => sac);
        flesh(c, d, sac, h, r * 0.05);
        // уровень слизи: волна, под ней пузыри
        const level = (x: number): number => r * (-0.12 + 0.05 * Math.sin(x * 5 + t * TAU));
        c.save();
        blob(c, () => sac * 0.84);
        c.clip();
        c.beginPath();
        c.moveTo(-r, r);
        for (let x = -1; x <= 1; x += 0.05) c.lineTo(x * r, level(x));
        c.lineTo(r, r);
        c.closePath();
        c.fillStyle = rgba(h.color, 0.24);
        c.fill();
        line(c, r * 0.045, h.hot, ...track(40, (k) => [(k * 2 - 1) * r, level(k * 2 - 1)]));
        for (let i = 0; i < 7; i++) {
          const k = (t + i * 0.618) % 1;
          c.globalAlpha = Math.sin(k * Math.PI) ** 0.6;
          ring(c, r * 0.17 * (i - 3), r * (0.58 - 0.56 * k), r * (0.04 + 0.012 * (i % 3)), r * 0.024, h.rim);
        }
        c.restore();
      });
    },
  },
  /** Отит: воспалённая улитка, спираль светится, вокруг щупальца. */
  otitis: {
    r: 75, w: 2.9, h: 2.9, cy: 0.5, color: 0xff8660, frames: 12, fps: 8, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const body = starAt(5, r * 0.66, 0.9, (i) => r * (0.3 + 0.04 * wave(t, i / 5)));
      whips(c, 10, r, 0.7, 0.6, t, h, 0.4);
      fur(c, 90, 77, r * 0.17, r * 0.018, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.045);
      const coil = (k: number): Point => polar(k * 2.6 * TAU + t * TAU, r * (0.05 + 0.6 * k ** 0.9));
      lit(c, d, h, r * 0.14, () => {
        line(c, r * 0.05, h.hot, ...track(90, coil));
        for (let i = 6; i < 40; i++) {
          const k = i / 40;
          const [x, y] = coil(k);
          line(c, r * 0.016, rgba(h.color, 0.9), [x * (1 + 0.05 / (0.1 + k)), y * (1 + 0.05 / (0.1 + k))], [x * (1 + 0.13 / (0.16 + k)), y * (1 + 0.13 / (0.16 + k))]);
        }
      });
    },
  },

  // Кожа
  /** Генерал: большая стрела и две малые по бокам. */
  general: {
    r: 65, w: 3.1, h: 2.9, cy: 0.54, color: 0xffc23a, frames: 10, fps: 10, along: true, half: [1.05, 1.3],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1]) inside(c, s * r * 0.92, r * (0.42 + 0.03 * wave(t, s / 4)), s * 0.12, 1, () => arrow(c, t, d, h, r * 0.44, 2));
      arrow(c, t, d, h, r * 0.98, 4);
    },
  },
  /** Казначей: большой мешок монет. */
  treasurer: {
    r: 55, w: 3, h: 3.6, cy: 0.45, color: 0xd8f070, frames: 10, fps: 11, along: true, half: [1.2, 0.98],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1]) for (const q of [0, 1]) whip(c, [s * r * (0.7 - 0.24 * q), r * (0.36 + 0.2 * q)], Math.PI / 2 - s * (0.62 - 0.3 * q), r * (1.05 + 0.2 * q), r * 0.07, 1.1, r * 0.16, t * TAU + s + q * 2, h.root, h.rim);
      c.lineJoin = 'round';
      sack(c, r * 1.04, r * 0.1 * wave(t));
      flesh(c, d, r, h, r * 0.055);
      line(c, r * 0.1, h.hot, [-r * 0.32, r * 0.86], [r * 0.32, r * 0.86]);
      for (const [i, [x, y]] of ([[-0.44, 0.02], [0.44, 0.04], [0, 0.2], [-0.24, -0.36], [0.26, -0.34], [0, -0.7]] as const).entries()) loot(c, d, x * r, r * (y + 0.018 * wave(t, i / 6)), r * 0.22);
    },
  },
  /** Нарыв: воспалённые сосуды расходятся от раскалённой середины. */
  abscess: {
    r: 55, w: 3, h: 3, cy: 0.5, color: 0xff5a7a, frames: 12, fps: 8, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const beat = 0.5 + 0.5 * wave(t);
      lit(c, d, h, r * 0.08, () => {
        for (let i = 0; i < 14; i++) {
          const a = (i * TAU) / 14;
          const long = i % 2 ? 1.36 : 1.18;
          const bend = 0.09 * Math.sin(i * 2.1);
          line(c, r * 0.05, h.rim, polar(a, r * 0.8), polar(a + bend, r * (long - 0.2)), polar(a - bend * 0.4, r * long));
          line(c, r * 0.034, h.rim, polar(a + bend, r * (long - 0.2)), polar(a + bend + 0.13, r * (long - 0.02)));
        }
      });
      for (const [i, k] of [0.96, 0.72, 0.48].entries()) {
        blob(c, (a) => r * (k + 0.025 * (i % 2 ? beat : 1 - beat) + 0.03 * Math.sin(a * (3 + i) + i * 2 + t * TAU)));
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r * k);
        g.addColorStop(0, rgba(mix(h.color, 0x050a18, 0.42 - 0.12 * i), 1));
        g.addColorStop(1, rgba(mix(h.color, 0x050a18, 0.84 - 0.12 * i), 1));
        c.fillStyle = g;
        c.fill();
        lit(c, d, h, r * 0.12, () => {
          c.lineWidth = r * (0.06 - 0.01 * i);
          c.strokeStyle = h.rim;
          c.stroke();
        });
      }
      lit(c, d, h, r * 0.5, () => {
        blob(c, (a) => r * (0.24 + 0.04 * beat + 0.02 * Math.sin(a * 5 - t * TAU)));
        c.fillStyle = h.hot;
        c.fill();
      });
    },
  },

  // Лёгкие
  /** Сундук: большая капсула, в ней три нити ДНК. */
  chest: {
    r: 60, w: 2.7, h: 3.1, cy: 0.5, color: 0x5ff0e0, frames: 12, fps: 8, along: true, half: [1.28, 0.98],
    paint: (c, t, d, h, r) => {
      const edge = pillEdge(r * 0.36, r * 0.9);
      fur(c, 70, 79, r * 0.16, r * 0.022, t, h, edge);
      pill(c, r * 0.36, r * 0.94);
      flesh(c, d, r * 1.3, h, r * 0.05);
      pill(c, r * 0.36, r * 0.8);
      c.fillStyle = rgba(h.color, 0.1);
      c.fill();
      c.lineWidth = r * 0.024;
      c.strokeStyle = rgba(h.color, 0.6);
      c.stroke();
      for (const [x, half] of [[-0.44, 0.62], [0, 0.86], [0.44, 0.62]] as const) inside(c, x * r, 0, 0, 1, () => ladder(c, d, r * half, r * 0.15, 1.6 * half + 0.2, t + x, r * 0.045));
    },
  },
  /** Каверна: губчатое тело, сквозь него видны пустоты. */
  cavity: {
    r: 95, w: 2.7, h: 2.7, cy: 0.5, color: 0xd890ff, frames: 10, fps: 7, half: [1, 1],
    paint: (c, t, d, h, r) => {
      whips(c, 12, r, 0.78, 0.44, t, h, 0.4);
      const body = (a: number): number => r * (0.9 + 0.03 * Math.sin(a * 5 + t * TAU) + 0.03 * Math.sin(a * 3 - t * TAU));
      fur(c, 100, 81, r * 0.13, r * 0.014, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r * 0.9, h, r * 0.036);
      veins(c, d, r * 0.72, h, 87, 9, r * 0.018, 0.5 + 0.5 * wave(t), 2);
      const holes = [[0.02, -0.04, 0.27], [-0.5, -0.28, 0.17], [0.46, -0.38, 0.2], [0.52, 0.22, 0.15], [-0.42, 0.3, 0.21], [0.08, 0.56, 0.17], [-0.08, -0.6, 0.13], [0.36, 0.58, 0.08], [-0.7, 0.04, 0.08]] as const;
      for (const [i, [x, y, s]] of holes.entries())
        inside(c, x * r, y * r, i, 1, () => {
          blob(c, (a) => r * s * (1 + 0.08 * Math.sin(a * 3 + i + t * TAU)));
          c.fillStyle = 'rgba(4,5,14,0.95)';
          c.fill();
          lit(c, d, h, r * 0.06, () => {
            c.lineWidth = r * 0.026;
            c.strokeStyle = h.hot;
            c.stroke();
          });
          if (s > 0.14) for (const q of [0, 1, 2]) disc(c, ...polar(q * 2.1 + t * TAU, r * s * 0.42), r * s * 0.13, h.rim);
        });
    },
  },

  // Желудок
  /** Бульдозер: два щита один за другим, по бокам бегут гусеницы. */
  bulldozer: {
    r: 65, w: 2.8, h: 2.9, cy: 0.52, color: 0xff8a3c, frames: 8, fps: 11, along: true, half: [1.12, 1.12],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.roundRect(s * r * 0.72 - r * 0.2, -r * 0.52, r * 0.4, r * 1.52, r * 0.19);
        flesh(c, d, r, h, r * 0.045);
        c.save();
        c.clip();
        for (let i = -1; i < 8; i++) line(c, r * 0.05, rgba(h.color, 0.8), [s * r * 0.72 - r * 0.2, r * (-0.5 + (i + t) * 0.2)], [s * r * 0.72 + r * 0.2, r * (-0.5 + (i + t) * 0.2)]);
        c.restore();
      }
      inside(c, 0, r * 0.22, 0, 1, () => {
        fur(c, 50, 83, r * 0.16, r * 0.022, t, h, round(r * 0.6));
        blob(c, () => r * 0.64);
        flesh(c, d, r * 0.64, h, r * 0.045);
        veins(c, d, r * 0.42, h, 89, 6, r * 0.032, 0.5 + 0.5 * wave(t), 2);
      });
      plough(c, d, h, r * 0.62, r * 0.78, -r * 0.6, r * 0.2);
      plough(c, d, h, r * 0.8, r * 1.16, -r * (0.98 + 0.02 * wave(t)), r * 0.28);
      for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) disc(c, x * r, r * (-0.96 + 0.26 * x * x), r * 0.04, h.hot);
    },
  },
  /** Ядовитое облако: клубы и пузыри, внутри знак токсина. */
  toxicCloud: {
    r: 70, w: 3, h: 3, cy: 0.5, color: 0xa4e34c, frames: 12, fps: 8, half: [1.04, 1.04],
    paint: (c, t, d, h, r) => {
      bubbles(c, t, h, 13, r * 0.84, r * 0.42, r * 0.07);
      const puffs = Array.from({ length: 9 }, (_, i) => [...polar((i * TAU) / 9, r * 0.6), r * (0.34 + 0.05 * Math.sin(i * 2.4) + 0.02 * wave(t, i / 9))] as const);
      lit(c, d, h, r * 0.14, () => {
        c.lineWidth = r * 0.09;
        c.strokeStyle = h.rim;
        for (const [x, y, s] of puffs) ring(c, x, y, s, r * 0.09, h.rim);
      });
      for (const [x, y, s] of [...puffs, [0, 0, r * 0.62] as const]) disc(c, x, y, s, h.edge);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.86);
      g.addColorStop(0, rgba(h.color, 0.3));
      g.addColorStop(1, rgba(h.color, 0));
      disc(c, 0, 0, r * 0.86, g);
      for (const [x, y, s] of puffs) ring(c, x * 0.9, y * 0.9, s * 0.62, r * 0.022, rgba(h.color, 0.45), Math.atan2(y, x) - 1.2, Math.atan2(y, x) + 1.2);
      lit(c, d, h, r * 0.16, () => {
        for (let i = 0; i < 3; i++) {
          const a = (i * TAU) / 3 - Math.PI / 2;
          ring(c, ...polar(a, r * 0.29), r * (0.2 + 0.012 * wave(t, i / 3)), r * 0.06, h.hot, a - 2.35, a + 2.35);
        }
        disc(c, 0, 0, r * 0.075, h.hot);
      });
    },
  },
  /** Кислотник: кипит изнутри, капли летят с потёков во все стороны. */
  acidifier: {
    r: 70, w: 3.1, h: 3.1, cy: 0.5, color: 0xe8ff4a, frames: 12, fps: 9, half: [1.06, 1.06],
    paint: (c, t, d, h, r) => {
      const n = 9;
      const body = (a: number): number => {
        const i = ((Math.round((a * n) / TAU) % n) + n) % n;
        return r * (0.72 + (0.3 + 0.06 * wave(t, i / n)) * ((1 + Math.cos(a * n)) / 2) ** 5);
      };
      for (let i = 0; i < n; i++) {
        const k = (t + i / n) % 1;
        const [a, at] = [(i * TAU) / n, r * (1.08 + 0.4 * k)];
        c.globalAlpha = 1 - k ** 3;
        inside(c, ...polar(a, at), a + Math.PI / 2, 1, () => {
          c.beginPath();
          c.moveTo(0, r * 0.13);
          c.quadraticCurveTo(r * 0.09, 0, 0, -r * 0.06);
          c.quadraticCurveTo(-r * 0.09, 0, 0, r * 0.13);
          c.fillStyle = h.rim;
          c.fill();
        });
      }
      c.globalAlpha = 1;
      blob(c, body);
      flesh(c, d, r * 0.9, h, r * 0.05);
      for (let i = 0; i < 11; i++) {
        const k = (t + i * 0.618) % 1;
        const [x, y] = polar(i * 2.4, r * 0.56 * Math.sqrt((i + 0.5) / 11));
        c.globalAlpha = Math.sin(k * Math.PI) ** 0.6;
        ring(c, x, y, r * (0.04 + 0.11 * k), r * 0.032, i % 3 ? h.rim : h.hot);
      }
      c.globalAlpha = 1;
    },
  },

  // Кишечник
  /** Ком: семь сшитых клеток, все разного размера. */
  lump: {
    r: 65, w: 2.6, h: 2.6, cy: 0.5, color: 0xff7a52, frames: 12, fps: 7, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const cells = [[0, 0.02, 0.42], [-0.52, -0.3, 0.38], [0.08, -0.6, 0.35], [0.58, -0.22, 0.34], [0.44, 0.42, 0.4], [-0.14, 0.62, 0.34], [-0.6, 0.28, 0.36]].map(([x, y, s], i) => [x * r, y * r, s * r * (1 + 0.025 * wave(t, i / 7))] as const);
      lumps(c, d, h, cells, r * 0.045);
      cells.forEach(([x, y, s], i) => inside(c, x * 1.08, y * 1.08, i, 1, () => veins(c, d, s * 0.5, h, 113 + i, 4, r * 0.03, 0.5 + 0.5 * wave(t, i / 7))));
    },
  },
  /** Обжора: амёба, полная проглоченных таблеток. */
  glutton: {
    r: 80, w: 2.7, h: 2.7, cy: 0.5, color: 0xff9cc8, frames: 14, fps: 8, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const body = amoeba(r * 1.16, t, 2);
      fur(c, 60, 91, r * 0.1, r * 0.014, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.045);
      for (const [x, y, s] of [[0.42, 0.42, 0.085], [-0.66, 0.1, 0.06], [0.1, 0.6, 0.06], [0.06, -0.58, 0.07]] as const) ring(c, x * r, y * r, r * (s + 0.012 * wave(t, x)), r * 0.026, h.rim);
      for (const [i, [x, y, s]] of ([[-0.02, 0.02, 0.33], [0.46, -0.24, 0.17], [-0.48, -0.26, 0.15], [-0.3, 0.42, 0.18]] as const).entries())
        meal(c, x * r, y * r, r * (s + 0.01 * wave(t, i / 4)), 0.6 + i * 1.3 + 0.4 * wave(t, i / 5), h);
    },
  },
  /** Слиток: семь клеток сплавились в соты. */
  ingot: {
    r: 65, w: 2.6, h: 2.6, cy: 0.5, color: 0xffd45a, frames: 10, fps: 7, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const R = r * 0.4;
      const cells: Point[] = [[0, 0], ...Array.from({ length: 6 }, (_, i) => polar((i * TAU) / 6 + Math.PI / 6, R * Math.sqrt(3)))];
      const hex = (x: number, y: number, k: number): void => {
        c.beginPath();
        for (let q = 0; q < 6; q++) c.lineTo(...polar((q * TAU) / 6, R * k, x, y));
        c.closePath();
      };
      c.lineJoin = 'round';
      lit(c, d, h, r * 0.18, () => {
        c.lineWidth = r * 0.17;
        c.strokeStyle = h.rim;
        for (const [x, y] of cells) {
          hex(x, y, 1);
          c.stroke();
        }
      });
      for (const [i, [x, y]] of cells.entries()) {
        hex(x, y, 1.02);
        const g = c.createRadialGradient(x, y, 0, x, y, R);
        const glow = 0.5 + 0.5 * wave(t, i / 7);
        g.addColorStop(0, rgba(mix(h.color, 0x050a18, 0.62 - 0.22 * glow), 1));
        g.addColorStop(1, h.edge);
        c.fillStyle = g;
        c.fill();
        lit(c, d, h, r * 0.08, () => {
          hex(x, y, 0.92);
          c.lineWidth = r * 0.036;
          c.strokeStyle = h.rim;
          c.stroke();
          hex(x, y, 0.52);
          c.lineWidth = r * 0.03;
          c.strokeStyle = rgba(h.color, 0.4 + 0.6 * glow);
          c.stroke();
          disc(c, x, y, r * 0.05, h.hot);
        });
      }
    },
  },

  // Мочевой пузырь
  /** Фугас: морская мина с рогами между вздутиями. */
  fougasse: {
    r: 65, w: 2.8, h: 2.8, cy: 0.5, color: 0xff7b47, frames: 10, fps: 10, half: [1.08, 1.08],
    paint: (c, t, d, h, r) => {
      thorns(c, 12, r * 0.8, r * 0.38, 0.1, h, 0, TAU / 24);
      mine(c, t, d, h, r, 12);
    },
  },
  /** Пиявка: длинное тело кольцами, присоски с двух концов. */
  leech: {
    r: 55, w: 2.6, h: 4, cy: 0.5, color: 0xeba75a, frames: 12, fps: 9, along: true, half: [1.7, 0.75],
    paint: (c, t, d, h, r) => {
      const n = 11;
      const spine = (k: number): Point => [Math.sin(k * TAU * 0.9 - t * TAU) * r * 0.24, r * (k * 2 - 1) * 1.24];
      for (let i = n; i >= 0; i--) {
        const k = i / n;
        const [x, y] = spine(k);
        const s = r * (0.3 + 0.34 * Math.sin(Math.PI * (0.12 + 0.76 * k)));
        c.beginPath();
        c.ellipse(x, y, s, s * 0.42, 0, 0, TAU);
        flesh(c, d, s, h, r * 0.045);
        line(c, r * 0.03, h.hot, [x - s * 0.36, y - s * 0.03], [x, y - s * 0.12], [x + s * 0.36, y - s * 0.03]);
      }
      const [a, b] = [spine(0), spine(1)];
      cup(c, d, h, a[0], a[1] - r * 0.2, r * 0.3, t);
      cup(c, d, h, b[0], b[1] + r * 0.2, r * 0.34, -t);
    },
  },
  /** Присосок: купол и восемь толстых щупалец с присосками. */
  sucker: {
    r: 55, w: 3.4, h: 3.4, cy: 0.5, color: 0xf07ae0, frames: 14, fps: 8, half: [1.1, 1.1],
    paint: (c, t, d, h, r) => {
      const arm = (i: number, k: number): Point => {
        const a = (i * TAU) / 8;
        const s = Math.sin(k * TAU * 0.8 - t * TAU + i * 0.9) * r * 0.24 * k;
        const at = r * (0.5 + 1.04 * k);
        return [Math.cos(a) * at - Math.sin(a) * s, Math.sin(a) * at + Math.cos(a) * s];
      };
      c.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const pts = track(16, (k) => arm(i, k));
        for (let q = 0; q < 16; q++) line(c, r * (0.3 - 0.25 * (q / 16)), h.rim, pts[q], pts[q + 1]);
        for (let q = 0; q < 16; q++) line(c, r * (0.3 - 0.25 * (q / 16)) - r * 0.075, h.edge, pts[q], pts[q + 1]);
        for (const q of [4, 7, 10]) disc(c, ...pts[q], r * (0.075 - 0.004 * q), h.hot);
      }
      blob(c, (a) => r * (0.62 + 0.02 * Math.sin(a * 8 + t * TAU)));
      flesh(c, d, r * 0.62, h, r * 0.06);
      for (let i = 0; i < 3; i++) cup(c, d, h, ...polar((i * TAU) / 3 - Math.PI / 2, r * 0.32), r * (0.17 + 0.015 * wave(t, i / 3)), t + i);
    },
  },

  // Почки
  /** Проводник: две пары усов, компас в тонком кольце с рисками. */
  guide: {
    r: 60, w: 3.2, h: 3.4, cy: 0.58, color: 0xffd070, frames: 12, fps: 9, along: true, half: [1.05, 0.95],
    paint: (c, t, d, h, r) => {
      feelers(c, t, h, r, 2);
      inside(c, 0, r * 0.2, 0, 1, () => {
        fur(c, 60, 93, r * 0.18, r * 0.024, t, h, round(r * 0.74));
        blob(c, () => r * 0.78);
        flesh(c, d, r * 0.78, h, r * 0.05);
        ring(c, 0, 0, r * 0.6, r * 0.022, rgba(h.color, 0.8));
        for (let i = 0; i < 24; i++) line(c, r * 0.02, rgba(h.color, i % 6 ? 0.6 : 1), polar((i * TAU) / 24, r * (i % 6 ? 0.53 : 0.47)), polar((i * TAU) / 24, r * 0.59));
        inside(c, 0, 0, 0.26 * wave(t), 1, () => needle(c, d, h, r * 0.44));
      });
    },
  },
  /** Лабиринт: кольца стен с проходами, по ним бежит огонёк. */
  labyrinth: {
    r: 60, w: 2.9, h: 2.9, cy: 0.5, color: 0xff6c86, frames: 16, fps: 7, half: [1.05, 1.05],
    paint: (c, t, d, h, r) => {
      whips(c, 10, r, 0.88, 0.36, t, h, 0.3);
      fur(c, 80, 95, r * 0.15, r * 0.02, t, h, round(r * 0.92));
      blob(c, () => r * 0.96);
      flesh(c, d, r * 0.96, h, r * 0.05);
      const walls: readonly (readonly [at: number, door: number])[] = [[0.76, 0.5], [0.57, 3.4], [0.38, 1.5], [0.2, 4.6]];
      lit(c, d, h, r * 0.08, () => {
        c.lineCap = 'butt';
        for (const [at, door] of walls) ring(c, 0, 0, r * at, r * 0.045, h.rim, door + 0.13 / at, door + TAU - 0.13 / at);
        for (const [a, from, to] of [[1.6, 0.57, 0.76], [4.4, 0.57, 0.76], [5.7, 0.38, 0.57], [2.5, 0.38, 0.57], [0.1, 0.2, 0.38], [3.2, 0.2, 0.38]] as const) line(c, r * 0.045, h.rim, polar(a, r * from), polar(a, r * to));
        disc(c, 0, 0, r * 0.075, h.hot);
        // огонёк проходит по проходу между первой и второй стеной
        const a = 0.5 + t * TAU;
        for (let i = 0; i < 5; i++) {
          c.globalAlpha = 1 - i * 0.2;
          disc(c, ...polar(a - i * 0.09, r * 0.665), r * (0.05 - 0.006 * i), h.hot);
        }
        c.globalAlpha = 1;
      });
    },
  },

  // Печень
  /** Панцирь: чешуя в три ряда. */
  shell: {
    r: 60, w: 2.6, h: 2.6, cy: 0.5, color: 0xb8d4f0, frames: 10, fps: 6, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      disc(c, 0, 0, r * 0.9, h.edge);
      scales(c, d, h, [[r * 0.78, 12, r * 0.24], [r * 0.52, 9, r * 0.22], [r * 0.28, 6, r * 0.18]], 0.5 * wave(t) * 0.1, r * 0.036);
      cell(c, d, 0, 0, r * 0.17, h, r * 0.036, 0.46);
    },
  },
  /** Хамелеон: радужный край и пятна, внутри закрученный хвост. */
  chameleon: {
    r: 75, w: 2.8, h: 2.8, cy: 0.5, color: 0xd8a8ff, frames: 16, fps: 8, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const body = (a: number): number => r * (0.92 + 0.07 * Math.sin(a * 3 + t * TAU) + 0.05 * Math.sin(a * 5 - t * TAU + 1) + 0.03 * Math.sin(a * 8 + t * TAU));
      blob(c, body);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, h.core);
      g.addColorStop(1, h.edge);
      c.fillStyle = g;
      c.fill();
      rainbow(c, d, body, MUTANT_HUES, r * 0.06, t);
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + 0.2;
        const k = ((i / 10 + t) % 1) * MUTANT_HUES.length;
        const color = mix(MUTANT_HUES[Math.floor(k) % 4], MUTANT_HUES[(Math.floor(k) + 1) % 4], k % 1);
        const [x, y] = polar(a, r * (i % 2 ? 0.7 : 0.62));
        disc(c, x, y, r * (i % 2 ? 0.075 : 0.105), rgba(color, 0.28));
        ring(c, x, y, r * (i % 2 ? 0.075 : 0.105), r * 0.026, rgba(color, 1));
      }
      const colors = [0xff7ad9, 0x6fd8ff];
      for (const [i, color] of colors.entries())
        inside(c, 0, 0, i * Math.PI + t * TAU, 1, () => lit(c, d, { ...h, rim: rgba(color, 1) }, r * 0.12, () => line(c, r * 0.05, rgba(mix(color, 0xffffff, 0.25), 1), ...track(40, (k) => polar(k * 1.35 * TAU, r * 0.42 * k ** 0.85)))));
    },
  },
  /** Перевёртыш: две половины разных цветов перетекают друг в друга. */
  turncoat: {
    r: 75, w: 2.8, h: 2.8, cy: 0.5, color: 0xffa860, frames: 16, fps: 6, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const other = 0x62c8ff;
      const R = r * 0.94;
      const half = (color: number, turn: number): void =>
        inside(c, 0, 0, turn, 1, () => {
          const own = { ...h, color, rim: rgba(color, 1), hot: rgba(mix(color, 0xffffff, 0.55), 1), root: rgba(mix(color, 0x050a18, 0.45), 1), core: rgba(mix(color, 0x050a18, 0.5), 1), edge: rgba(mix(color, 0x050a18, 0.84), 1) };
          fur(c, 46, 97, r * 0.2, r * 0.02, t, own, (a) => ({ p: polar(a / 2 - Math.PI / 2, R * 0.97), out: a / 2 - Math.PI / 2 }));
          c.beginPath();
          c.arc(0, 0, R, -Math.PI / 2, Math.PI / 2);
          c.arc(0, R / 2, R / 2, Math.PI / 2, -Math.PI / 2);
          c.arc(0, -R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true);
          c.closePath();
          flesh(c, d, r, own, r * 0.045);
          inside(c, r * 0.44, -r * 0.1, 0.4, 1, () => veins(c, d, r * 0.36, own, 131, 5, r * 0.034, 0.5 + 0.5 * wave(t), 2));
        });
      const turn = t * TAU;
      half(h.color, turn);
      half(other, turn + Math.PI);
      for (const s of [-1, 1]) {
        const [x, y] = polar(turn + (s * Math.PI) / 2, R / 2);
        const color = s > 0 ? h.color : other;
        disc(c, x, y, r * 0.15, rgba(mix(color, 0x050a18, 0.62), 1));
        lit(c, d, { ...h, rim: rgba(color, 1) }, r * 0.1, () => ring(c, x, y, r * 0.15, r * 0.045, rgba(color, 1)));
      }
    },
  },

  // Кровь
  /** Глубинная: двойные крылья, рога и шипастый хвост. */
  deep: {
    r: 55, w: 3.4, h: 3.8, cy: 0.4, color: 0x74ecf4, frames: 12, fps: 10, along: true, half: [1.05, 1.3],
    paint: (c, t, d, h, r) => {
      whip(c, [0, r * 0.8], Math.PI / 2, r * 1.42, r * 0.1, 1, r * 0.2, t * TAU, h.root, h.rim);
      for (const i of [0, 1, 2]) line(c, r * 0.05, h.rim, [-r * 0.16, r * (1.12 + i * 0.24)], [0, r * (0.98 + i * 0.24)], [r * 0.16, r * (1.12 + i * 0.24)]);
      c.lineJoin = 'round';
      inside(c, 0, r * 0.46, 0, 1, () => {
        manta(c, r * 0.94, -0.16 + 0.14 * wave(t, 0.25));
        flesh(c, d, r, h, r * 0.05);
      });
      for (const s of [-1, 1]) hair(c, [s * r * 0.2, -r * 0.84], -Math.PI / 2 - s * 0.24, r * 0.5, r * 0.07, -s * r * 0.16, h.core, h.hot);
      manta(c, r * 1.12, 0.14 * wave(t));
      flesh(c, d, r, h, r * 0.055);
      lit(c, d, h, r * 0.12, () => {
        for (const [i, w] of [0.2, 0.36, 0.44, 0.34, 0.2].entries()) line(c, r * 0.05, h.hot, [-w * r, r * (-0.5 + i * 0.24)], [0, r * (-0.64 + i * 0.24)], [w * r, r * (-0.5 + i * 0.24)]);
        for (const s of [-1, 1]) for (const [x, y, k] of [[0.62, -0.1, 0.05], [0.84, 0, 0.036]]) disc(c, s * x * r, y * r, k * r, h.hot);
      });
    },
  },
  /** Сгусток: красные клетки в сети нитей. */
  clot: {
    r: 55, w: 3, h: 3, cy: 0.5, color: 0xff6478, frames: 12, fps: 7, half: [1.04, 1.04],
    paint: (c, t, d, h, r) => {
      const n = 13;
      c.lineCap = 'round';
      for (let i = 0; i < n * 2; i++) {
        const a = (i * TAU) / (n * 2) + 0.1 * Math.sin(i * 1.7);
        line(c, r * 0.03, h.root, polar(a, r * 0.8), polar(a + 0.12 * wave(t, i / n), r * (1.12 + 0.16 * Math.sin(i * 2.7))));
      }
      blob(c, (a) => r * (0.93 + 0.035 * Math.sin(a * 6 + t * TAU) + 0.03 * Math.sin(a * 4 - t * TAU)));
      flesh(c, d, r, h, r * 0.055);
      for (const [i, [x, y, s]] of ([[0, 0, 0.27], [-0.5, -0.24, 0.24], [0.44, -0.36, 0.25], [0.5, 0.26, 0.22], [-0.3, 0.46, 0.25], [0.12, 0.62, 0.17], [-0.06, -0.62, 0.19]] as const).entries())
        redCell(c, h, x * r, y * r, s * r, i + 0.2 * wave(t, i / 7), i % 3 ? 0.92 : 0.62);
      lit(c, d, h, r * 0.06, () => {
        for (let i = 0; i < n; i++) {
          const [a, b] = [(i * TAU) / n, (i * TAU) / n + 2.1 + 0.5 * Math.sin(i * 2.3)];
          c.beginPath();
          c.moveTo(...polar(a, r * 0.94));
          c.quadraticCurveTo(...polar((a + b) / 2, r * (0.2 + 0.05 * wave(t, i / n))), ...polar(b, r * 0.94));
          c.lineWidth = r * 0.024;
          c.strokeStyle = h.hot;
          c.globalAlpha = 0.8;
          c.stroke();
        }
        c.globalAlpha = 1;
      });
    },
  },

  // Лимфа
  /** Бастион: четыре стены и угловые башенки. */
  bastion: {
    r: 57, w: 2.8, h: 2.8, cy: 0.5, color: 0xf2dc8a, frames: 10, fps: 7, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      c.lineJoin = 'round';
      for (const [at, width, fill] of [[1.02, 0.055, 0.5], [0.8, 0.04, 0.72]] as const) {
        c.beginPath();
        c.roundRect(-r * at * 0.86, -r * at * 0.86, r * at * 1.72, r * at * 1.72, r * 0.12);
        c.fillStyle = rgba(mix(h.color, 0x050a18, fill), 1);
        c.fill();
        lit(c, d, h, r * 0.1, () => {
          c.lineWidth = r * width;
          c.strokeStyle = h.rim;
          c.stroke();
        });
      }
      // зубцы стен
      for (let q = 0; q < 4; q++)
        inside(c, 0, 0, (q * TAU) / 4, 1, () => {
          for (const x of [-0.4, 0, 0.4]) {
            c.beginPath();
            c.roundRect(r * (x - 0.11), -r * 1.02, r * 0.22, r * 0.17, r * 0.03);
            c.fillStyle = h.core;
            c.fill();
            c.lineWidth = r * 0.04;
            c.strokeStyle = h.rim;
            c.stroke();
          }
        });
      for (let i = 0; i < 4; i++) cell(c, d, ...polar((i * TAU) / 4 + TAU / 8, r * 1.13), r * (0.2 + 0.012 * wave(t, i / 4)), h, r * 0.05, 0.36);
      fur(c, 40, 99, r * 0.12, r * 0.02, t, h, round(r * 0.4));
      blob(c, () => r * 0.42);
      flesh(c, d, r * 0.42, h, r * 0.045);
      veins(c, d, r * 0.28, h, 137, 5, r * 0.03, 0.5 + 0.5 * wave(t));
    },
  },
  /** Цитадель: звёздная крепость в два ряда стен, снаружи кружат щиты. */
  citadel: {
    r: 57, w: 3, h: 3, cy: 0.5, color: 0x93a8ff, frames: 12, fps: 8, half: [1.1, 1.1],
    paint: (c, t, d, h, r) => {
      shields(c, d, h, r, 8, t / 8, 1.2, 0.13, 0.66);
      const star = (at: number, deep: number, turn: number, width: number, shade: number): void => {
        c.lineJoin = 'round';
        c.beginPath();
        for (let i = 0; i < 16; i++) c.lineTo(...polar((i * TAU) / 16 + turn, r * at * (i % 2 ? deep : 1)));
        c.closePath();
        c.fillStyle = rgba(mix(h.color, 0x050a18, shade), 1);
        c.fill();
        lit(c, d, h, r * 0.1, () => {
          c.lineWidth = r * width;
          c.strokeStyle = h.rim;
          c.stroke();
        });
      };
      star(1.04, 0.74, 0, 0.05, 0.66);
      star(0.74, 0.76, 0, 0.036, 0.8);
      for (let i = 0; i < 8; i++) line(c, r * 0.03, rgba(h.color, 0.7), polar((i * TAU) / 8, r * 0.74), polar((i * TAU) / 8, r * 1));
      blob(c, () => r * 0.38);
      flesh(c, d, r * 0.38, h, r * 0.045);
      lit(c, d, h, r * 0.2, () => {
        disc(c, 0, 0, r * (0.12 + 0.02 * wave(t)), h.hot);
        for (let i = 0; i < 8; i++) disc(c, ...polar(((i + t) * TAU) / 8, r * 0.26), r * 0.028, h.hot);
      });
    },
  },

  // Кости и суставы
  /** Крот: бур и две лапы с когтями, они гребут. */
  mole: {
    r: 55, w: 3.2, h: 3.4, cy: 0.56, color: 0xffb866, frames: 10, fps: 12, along: true, half: [1.25, 1.05],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1])
        inside(c, s * r * 0.6, r * 0.42, s * (0.3 + 0.34 * wave(t, s / 4)), 1, () => {
          for (const q of [-1.5, -0.5, 0.5, 1.5]) hair(c, [s * r * 0.5, -r * 0.18 + q * r * 0.07], s > 0 ? -0.75 + q * 0.3 : Math.PI + 0.75 - q * 0.3, r * 0.46, r * 0.06, -s * r * 0.1, h.rim, h.hot);
          c.beginPath();
          c.ellipse(s * r * 0.36, -r * 0.1, r * 0.34, r * 0.17, -s * 0.36, 0, TAU);
          flesh(c, d, r * 0.3, h, r * 0.05);
        });
      fur(c, 60, 101, r * 0.2, r * 0.026, t, h, (a) => ({ p: polar(a, r * 0.74, 0, r * 0.36), out: a }));
      drill(c, t, d, h, r * 0.8, -r * 0.18, -r * 1.42, r * 0.5, 6);
      inside(c, 0, r * 0.36, 0, 1, () => {
        blob(c, (a) => r * 0.78 * (1 + 0.01 * Math.sin(a * 5 + t * TAU)));
        flesh(c, d, r * 0.78, h, r * 0.055);
        veins(c, d, r * 0.52, h, 139, 6, r * 0.036, 0.5 + 0.5 * wave(t), 2);
      });
    },
  },
  /** Костолом: три бура, на теле рёбра и позвонки. */
  bonebreaker: {
    r: 55, w: 3.1, h: 3.4, cy: 0.56, color: 0xfff0c8, frames: 10, fps: 11, along: true, half: [1.25, 1.05],
    paint: (c, t, d, h, r) => {
      thorns(c, 14, r * 0.8, r * 0.26, 0.1, h, 0.1, 0.2);
      for (const s of [-1, 1]) inside(c, s * r * 0.66, r * 0.06, s * 0.3, 1, () => drill(c, (t + 0.5) % 1, d, h, r * 0.6, -r * 0.34, -r * 1.14, r * 0.27, 5));
      drill(c, t, d, h, r * 0.8, -r * 0.4, -r * 1.56, r * 0.4, 6);
      inside(c, 0, r * 0.16, 0, 1, () => {
        blob(c, () => r * 0.86);
        flesh(c, d, r * 0.86, h, r * 0.055);
        lit(c, d, h, r * 0.06, () => {
          for (const [i, w] of [0.42, 0.62, 0.66, 0.54, 0.34].entries()) {
            const y = r * (-0.52 + i * 0.27);
            for (const s of [-1, 1]) {
              c.beginPath();
              c.moveTo(s * r * 0.1, y);
              c.bezierCurveTo(s * r * w * 0.7, y - r * 0.06, s * r * w, y + r * 0.04, s * r * w * 0.94, y + r * 0.17);
              c.lineWidth = r * 0.055;
              c.strokeStyle = h.rim;
              c.stroke();
            }
            c.beginPath();
            c.roundRect(-r * 0.09, y - r * 0.08, r * 0.18, r * 0.17, r * 0.05);
            c.fillStyle = h.hot;
            c.fill();
          }
        });
      });
    },
  },

  // Сердце
  /** Кладка: колючее гнездо с шестью яйцами. */
  clutch: {
    r: 65, w: 2.8, h: 2.8, cy: 0.5, color: 0xffc9a0, frames: 10, fps: 7, half: [1.04, 1.04],
    paint: (c, t, d, h, r) => {
      c.lineCap = 'round';
      for (let i = 0; i < 34; i++) {
        const a = (i * TAU) / 34;
        const lean = i % 2 ? 0.2 : -0.17;
        line(c, r * 0.04, i % 3 ? h.root : h.rim, polar(a, r * 0.9), polar(a + lean, r * (1.12 + 0.07 * Math.sin(i * 2.9))));
      }
      disc(c, 0, 0, r * 0.94, h.edge);
      nest(c, d, h, r * 0.92, r * 0.05, t / 3);
      const eggs: readonly (readonly [x: number, y: number, turn: number])[] = [[0, 0, 0.3], ...Array.from({ length: 5 }, (_, i) => [...polar((i * TAU) / 5 - Math.PI / 2, r * 0.52), (i * TAU) / 5] as const)];
      for (const [i, [x, y, turn]] of eggs.entries())
        inside(c, x, y, turn, 1, () => {
          eggShape(c, r * (0.225 + 0.008 * wave(t, i / 6)));
          flesh(c, d, r * 0.24, h, r * 0.038);
          specks(c, h, r * 0.19);
        });
    },
  },
  /** Колосс: шипы, под ними ряд пластин и густая сеть прожилок. */
  colossus: {
    r: 90, w: 2.8, h: 2.8, cy: 0.5, color: 0xff5f74, frames: 10, fps: 6, half: [1.04, 1.04],
    paint: (c, t, d, h, r) => {
      thorns(c, 11, r * 0.8, r * 0.46, 0.15, h, 0.06, 0.015 * wave(t));
      thorns(c, 11, r * 0.8, r * 0.28, 0.1, h, 0.05, TAU / 22);
      shell(c, d, r * 0.88, h, 11, t, 0.68);
      blob(c, () => r * 0.56);
      flesh(c, d, r * 0.56, h, r * 0.036);
      veins(c, d, r * 0.5, h, 149, 8, r * 0.028, 0.5 + 0.5 * wave(t), 3);
    },
  },
  /** Мотор: зубчатое колесо, внутри бьётся пульс. */
  motor: {
    r: 65, w: 2.7, h: 2.7, cy: 0.5, color: 0xff4d6d, frames: 12, fps: 11, half: [1.04, 1.04],
    paint: (c, t, d, h, r) => {
      const beat = Math.exp(-(((t - 0.18) / 0.09) ** 2)) + 0.6 * Math.exp(-(((t - 0.42) / 0.1) ** 2));
      gear(c, d, h, r * 1.1, 12, t, r * 0.05);
      ring(c, 0, 0, r * 0.76, r * 0.03, rgba(h.color, 0.6));
      for (let i = 0; i < 12; i++) disc(c, ...polar(((i + t) * TAU) / 12, r * 0.86), r * 0.03, h.hot);
      const s = 0.62 + 0.07 * beat;
      blob(c, () => r * s);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r * s);
      g.addColorStop(0, rgba(mix(h.color, 0x050a18, 0.62 - 0.24 * beat), 1));
      g.addColorStop(1, h.edge);
      c.fillStyle = g;
      c.fill();
      lit(c, d, h, r * (0.12 + 0.16 * beat), () => {
        c.lineWidth = r * 0.045;
        c.strokeStyle = h.rim;
        c.stroke();
        // строка пульса: зубец пробегает слева направо
        const at = (k: number): number => {
          const q = k - t;
          const hump = (m: number, w: number): number => Math.exp(-(((((q - m + 1.5) % 1) - 0.5) / w) ** 2));
          return -0.36 * hump(0, 0.03) + 0.17 * hump(0.055, 0.028) - 0.08 * hump(-0.12, 0.05);
        };
        line(c, r * 0.05, h.hot, ...track(60, (k) => [r * (k * 1.04 - 0.52), r * at(k)]));
      });
    },
  },

  // Мозг
  /** Стервятник: два ряда когтей крутятся навстречу. */
  vulture: {
    r: 62, w: 3, h: 3, cy: 0.5, color: 0xc6d2f8, frames: 8, fps: 8, half: [1.1, 1.1],
    paint: (c, t, d, h, r) => {
      hooks(c, d, h, 9, r * 0.66, r * 0.56, (t * TAU) / 9, r * 0.13);
      inside(c, 0, 0, 0, 1, () => {
        c.scale(-1, 1);
        hooks(c, d, h, 7, r * 0.44, r * 0.4, (t * TAU) / 7, r * 0.11);
      });
      blob(c, () => r * 0.5);
      flesh(c, d, r * 0.5, h, r * 0.045);
      veins(c, d, r * 0.36, h, 151, 6, r * 0.032, 0.5 + 0.5 * wave(t), 2);
    },
  },
  /** Разум: два полушария в извилинах, от них тянутся нейроны. */
  mind: {
    r: 78, w: 3.3, h: 3.3, cy: 0.5, color: 0xd88cff, frames: 14, fps: 8, half: [1.05, 1.05],
    paint: (c, t, d, h, r) => {
      const n = 18;
      fur(c, 90, 157, r * 0.13, r * 0.014, t, h, round(r * 0.9));
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * TAU) / n;
        const long = r * (i % 2 ? 0.68 : 0.46);
        whip(c, polar(a, r * 0.84), a, long, r * 0.055, 0.8, r * 0.1, t * TAU + i * 1.9, h.root, h.rim);
        // импульс бежит по нейрону от тела к кончику
        const k = (t + i * 0.382) % 1;
        const s = Math.sin(k * 0.8 * TAU - t * TAU - i * 1.9) * r * 0.1 * k ** 0.8;
        const at = r * 0.84 + long * k;
        lit(c, d, h, r * 0.1, () => disc(c, Math.cos(a) * at - Math.sin(a) * s, Math.sin(a) * at + Math.cos(a) * s, r * 0.034, h.hot));
      }
      for (const s of [-1, 1])
        inside(c, 0, 0, 0, 1, () => {
          c.scale(s, 1);
          const lobe = (k: number, wobble: number): Point[] =>
            track(110, (q) => {
              const a = -Math.PI / 2 + q * Math.PI;
              const e = k * (1 + wobble * Math.sin(q * 34 + k * 11 + t * TAU));
              return [r * (0.05 + 0.88 * e * Math.cos(a) ** 0.72), r * 0.94 * e * Math.sin(a)];
            });
          c.beginPath();
          for (const p of lobe(1, 0.018)) c.lineTo(...p);
          c.closePath();
          flesh(c, d, r, h, r * 0.045);
          lit(c, d, h, r * 0.07, () => {
            for (const [k, w] of [[0.82, 0.06], [0.63, 0.1], [0.44, 0.14], [0.24, 0.2]] as const) line(c, r * 0.032, k < 0.5 ? h.hot : h.rim, ...lobe(k, w).map(([x, y]): Point => [x + r * 0.05, y]));
          });
        });
    },
  },
};
