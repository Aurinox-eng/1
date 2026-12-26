import type { KindId } from '../config';
import { blob, broken, cell, dashes, fur, flesh, lit, pill, pillEdge, round, shell, shore, starAt, thorns, thread, veins, wave, whip, type Bug, type Painter } from './bugBrush';
import { MUTANT_HUES, amoeba, arrow, bubbles, cup, drill, eggShape, feelers, hooks, ladder, layers, leg, loot, lumps, manta, meal, mine, needle, nest, plough, rainbow, sack, shields, specks, spring } from './bugShapes';
import { TAU, disc, inside, line, mix, polar, rgba, ring, type Point } from './pen';

/** Рисунок делящейся: два тела с перетяжкой (овал Кассини), она дышит. */
const splitter: Painter = (c, t, d, h, r) => {
  const [a, b] = [r * 0.78, r * (0.858 + 0.012 * wave(t))];
  const edge = (q: number): Point => {
    const k = Math.sqrt(a * a * Math.cos(2 * q) + Math.sqrt(b ** 4 - (a * a * Math.sin(2 * q)) ** 2));
    return [Math.cos(q) * k, Math.sin(q) * k * 1.42];
  };
  fur(c, 52, 7, r * 0.32, r * 0.05, t, h, (q) => {
    const [p, from, to] = [edge(q), edge(q - 0.03), edge(q + 0.03)];
    return { p: [p[0] * 0.96, p[1] * 0.96], out: Math.atan2(from[0] - to[0], to[1] - from[1]) };
  });
  c.beginPath();
  for (let i = 0; i < 72; i++) c.lineTo(...edge((i * TAU) / 72));
  c.closePath();
  flesh(c, d, r * 1.05, h, r * 0.085);
  for (const s of [-1, 1]) inside(c, s * r * 0.58, 0, s > 0 ? 0.6 : 2.2, 1, () => veins(c, d, r * 0.44, h, 21, 4, r * 0.075, 0.5 + 0.5 * wave(t, s * 0.25)));
};

/** Слизень: гладкое тело скользит в прозрачной слизи, она тянется за ним хвостом. */
const slick: Painter = (c, t, d, h, r) => {
  const drop = (w: number, head: number, tail: number, sway: number): void => {
    const tip = sway * wave(t);
    c.beginPath();
    c.moveTo(0, -r * head);
    c.bezierCurveTo(r * w * 0.56, -r * head, r * w, -r * head * 0.52, r * w, 0);
    c.bezierCurveTo(r * w, r * 0.78, r * 0.2 + tip * 0.4, r * tail * 0.56, tip, r * tail);
    c.bezierCurveTo(-r * 0.2 + tip * 0.4, r * tail * 0.56, -r * w, r * 0.78, -r * w, 0);
    c.bezierCurveTo(-r * w, -r * head * 0.52, -r * w * 0.56, -r * head, 0, -r * head);
    c.closePath();
  };
  drop(0.96, 1, 2.1, r * 0.3);
  c.fillStyle = rgba(h.color, 0.15);
  c.fill();
  c.lineWidth = r * 0.05;
  c.strokeStyle = rgba(h.color, 0.55);
  c.stroke();
  drop(0.7, 0.74, 1.4, r * 0.18);
  flesh(c, d, r * 0.95, h, r * 0.08);
  // внутри плывут три пузыря, они поднимаются к голове один за другим
  for (const i of [0, 1, 2]) {
    const k = (t + i / 3) % 1;
    const y = r * (0.72 - k * 1.18);
    c.globalAlpha = Math.sin(k * Math.PI) ** 0.6;
    c.lineWidth = r * 0.07;
    c.strokeStyle = h.hot;
    c.beginPath();
    c.ellipse(Math.sin(k * 5 + i * 2) * r * 0.16, y, r * (0.13 + 0.07 * k), r * (0.15 + 0.08 * k), 0, 0, TAU);
    c.stroke();
  }
  c.globalAlpha = 1;
};

/** Виды бактерий: размер, цвет, кадры и рисунок. */
export const KINDS: Record<KindId, Bug> = {
  /** Обычная: круглая, в коротком ворсе, внутри светится сеть прожилок. */
  coccus: {
    r: 30, w: 3, h: 3, cy: 0.5, color: 0x4be37f, frames: 12, fps: 11, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const body = r * 0.76;
      fur(c, 44, 3, r * 0.42, r * 0.05, t, h, round(body * 0.95));
      blob(c, (a) => body * (1 + 0.022 * Math.sin(a * 3 + t * TAU)));
      flesh(c, d, body, h, r * 0.075);
      veins(c, d, body * 0.7, h, 11, 5, r * 0.07, 0.5 + 0.5 * wave(t));
    },
  },
  /** Палочка: длинная, с двумя жгутиками сзади; внутри светится скрученная нить. */
  rod: {
    r: 22, w: 3.4, h: 6.8, cy: 0.405, color: 0x55b4ff, frames: 12, fps: 14, along: true, half: [2.3, 0.9],
    paint: (c, t, d, h, r) => {
      const [half, w] = [r * 1.42, r * 0.86];
      for (const s of [-1, 1]) whip(c, [s * w * 0.35, half + w * 0.8], Math.PI / 2 + s * 0.12, r * 1.9, r * 0.13, 1.35, r * 0.3, t * TAU + (s > 0 ? 1.2 : 0), h.root, h.rim);
      fur(c, 46, 5, r * 0.36, r * 0.05, t, h, pillEdge(half, w * 0.94));
      pill(c, half, w);
      flesh(c, d, half + w, h, r * 0.1);
      thread(c, d, half * 1.02, w * 0.42, 2.4, t, r * 0.11, h);
    },
  },
  /** Рой: маленькая капля с одним быстрым жгутиком. */
  swarm: {
    r: 14, w: 3, h: 4.6, cy: 0.36, color: 0x4fe8d2, frames: 10, fps: 20, along: true, half: [0.95, 0.75],
    paint: (c, t, d, h, r) => {
      whip(c, [0, r * 0.75], Math.PI / 2, r * 2.1, r * 0.2, 1.2, r * 0.42, t * TAU, h.root, h.rim);
      blob(c, (a) => r * (0.8 + 0.1 * Math.sin(a)), 0.88, 1.05);
      flesh(c, d, r, h, r * 0.14);
      disc(c, 0, r * 0.02, r * 0.27, h.hot);
    },
  },
  /** Бегун: острый нос, три длинных жгутика. */
  runner: {
    r: 20, w: 3, h: 6, cy: 0.33, color: 0xff62c8, frames: 10, fps: 20, along: true, half: [1.45, 0.75],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 0, 1]) whip(c, [s * r * 0.3, r * 0.95], Math.PI / 2 + s * 0.16, r * (s ? 2.3 : 2.75), r * 0.13, 1.3, r * 0.3, t * TAU + s, h.root, h.rim);
      c.beginPath();
      c.moveTo(0, -r * 1.7);
      c.bezierCurveTo(r * 0.75, -r * 0.8, r * 1.02, r * 0.1, r * 0.56, r * 0.92);
      c.quadraticCurveTo(0, r * 1.36, -r * 0.56, r * 0.92);
      c.bezierCurveTo(-r * 1.02, r * 0.1, -r * 0.75, -r * 0.8, 0, -r * 1.7);
      c.closePath();
      flesh(c, d, r * 1.2, h, r * 0.11);
      inside(c, 0, 0, 0, 1, () => thread(c, d, r * 0.72, r * 0.24, 1.5, t, r * 0.12, h));
    },
  },
  /** Делящаяся: два тела с перетяжкой, вот-вот разойдутся. */
  splitter: { r: 27, w: 3.2, h: 3.2, cy: 0.5, color: 0xff9238, frames: 14, fps: 12, half: [0.85, 1.2], paint: splitter },
  /** Бронированная: шесть твёрдых пластин, в щелях светится тело; ворса нет. */
  armored: { r: 48, w: 2.5, h: 2.5, cy: 0.5, color: 0xa87bff, frames: 10, fps: 8, half: [0.97, 0.97], paint: (c, t, d, h, r) => shell(c, d, r * 0.9, h, 6, t, 0.5) },
  slick: { r: 28, w: 2.8, h: 3.6, cy: 0.36, color: 0xbde64a, frames: 12, fps: 11, along: true, half: [1.5, 0.96], paint: slick },
  /** Спора: твёрдый шар в булавах, медленно вращается. */
  spore: {
    r: 18, w: 3, h: 3, cy: 0.5, color: 0xff5f57, frames: 8, fps: 11, half: [1.15, 1.15],
    paint: (c, t, d, h, r) => {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = ((i + t) * TAU) / n;
        line(c, r * 0.13, h.rim, polar(a, r * 0.6), polar(a, r * 1.02));
        disc(c, ...polar(a, r * 1.08), r * 0.16, h.hot);
      }
      blob(c, () => r * 0.74);
      flesh(c, d, r * 0.74, h, r * 0.12);
      lit(c, d, h, r * 0.4, () => disc(c, 0, 0, r * (0.27 + 0.05 * wave(t)), h.hot));
    },
  },
  /** Лекарь: тело крестом в мягком ворсе. */
  healer: {
    r: 24, w: 3, h: 3, cy: 0.5, color: 0xffa6d8, frames: 10, fps: 9, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const body = starAt(4, r * 0.56, 0.9, () => r * (0.38 + 0.02 * wave(t)));
      fur(c, 52, 13, r * 0.3, r * 0.045, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.09);
      lit(c, d, h, r * 0.4, () => {
        const s = r * (0.4 + 0.045 * wave(t));
        for (const q of [0, 1]) inside(c, 0, 0, (q * Math.PI) / 2, 1, () => line(c, r * 0.2, h.hot, [-s, 0], [s, 0]));
      });
    },
  },
  /** Регенератор: морская звезда, лучи по очереди укорачиваются и отрастают. */
  regen: {
    r: 30, w: 3, h: 3, cy: 0.5, color: 0x2fd6a8, frames: 12, fps: 9, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      const reach = (i: number): number => r * 0.66 * (1 - 0.42 * Math.max(0, Math.cos((t - i / 5) * TAU)) ** 3);
      const body = starAt(5, r * 0.42, 1.25, reach);
      fur(c, 60, 17, r * 0.18, r * 0.04, t, h, shore(body));
      blob(c, body);
      flesh(c, d, r, h, r * 0.075);
      lit(c, d, h, r * 0.24, () => {
        for (let i = 0; i < 5; i++) {
          const a = (i * TAU) / 5 - Math.PI / 2;
          const end = r * 0.26 + reach(i) * 0.72;
          line(c, r * 0.065, h.hot, [0, 0], polar(a, end * 0.62));
          for (const k of [0.78, 1]) disc(c, ...polar(a, end * k), r * 0.05, h.hot);
        }
        disc(c, 0, 0, r * 0.12, h.hot);
      });
    },
  },
  /** Командир: стрела, внутри вперёд бегут уголки. */
  commander: { r: 26, w: 3, h: 3.2, cy: 0.56, color: 0xff7048, frames: 10, fps: 12, along: true, half: [1.05, 1.05], paint: (c, t, d, h, r) => arrow(c, t, d, h, r, 3) },
  /** Матка: большой мешок, внутри зреют яйца. */
  brood: {
    r: 38, w: 2.8, h: 3, cy: 0.5, color: 0xf2b27a, frames: 12, fps: 9, along: true, half: [1.1, 0.92],
    paint: (c, t, d, h, r) => {
      const body = (a: number): number => r * (0.94 + 0.02 * Math.sin(a * 4 + t * TAU));
      fur(c, 58, 19, r * 0.24, r * 0.03, t, h, (a) => {
        const { p, out } = shore(body)(a);
        return { p: [p[0] * 0.88, p[1] * 1.08], out };
      });
      blob(c, body, 0.88, 1.08);
      flesh(c, d, r, h, r * 0.055);
      const eggs: readonly Point[] = [[0, -0.6], [-0.4, -0.18], [0.4, -0.18], [-0.24, 0.36], [0.27, 0.34], [0, 0.02]];
      eggs.forEach(([x, y], i) => cell(c, d, x * r, (y + 0.05) * r, r * (0.19 + 0.018 * wave(t, i / 6)), h, r * 0.034, 0.42));
    },
  },
  /** Гигант: толстые шипы, прожилки во всё тело. */
  giant: {
    r: 66, w: 2.7, h: 2.7, cy: 0.5, color: 0xff4d6d, frames: 10, fps: 7, half: [1.05, 1.05],
    paint: (c, t, d, h, r) => {
      thorns(c, 13, r * 0.66, r * 0.44, 0.17, h, 0.05, 0.02 * wave(t));
      fur(c, 70, 25, r * 0.15, r * 0.02, t, h, round(r * 0.72));
      blob(c, (a) => r * 0.75 * (1 + 0.012 * Math.sin(a * 5 + t * TAU)));
      flesh(c, d, r * 0.75, h, r * 0.05);
      ring(c, 0, 0, r * 0.62, r * 0.018, rgba(h.color, 0.5));
      veins(c, d, r * 0.56, h, 83, 7, r * 0.036, 0.5 + 0.5 * wave(t), 2);
    },
  },
  /** Прыгун: тело на пружине, она сжимается и распрямляется. */
  leaper: {
    r: 22, w: 2.8, h: 4, cy: 0.42, color: 0xffe14d, frames: 10, fps: 14, along: true, half: [1.35, 0.8],
    paint: (c, t, d, h, r) => {
      const k = 0.5 + 0.5 * wave(t);
      spring(c, d, h, r, r * 0.16, r * (0.86 + 0.42 * k), r * 0.46);
      inside(c, 0, -r * (0.36 + 0.16 * k), 0, 1, () => {
        fur(c, 30, 31, r * 0.26, r * 0.045, t, h, round(r * 0.66));
        blob(c, () => r * 0.7, 1.04 - 0.08 * k, 0.96 + 0.08 * k);
        flesh(c, d, r * 0.7, h, r * 0.1);
        lit(c, d, h, r * 0.3, () => disc(c, 0, 0, r * 0.22, h.hot));
      });
    },
  },
  /** Поглотитель: амёба, внутри в пузыре проглоченная таблетка. */
  phago: {
    r: 32, w: 3, h: 3, cy: 0.5, color: 0xff8fc0, frames: 14, fps: 9, half: [0.98, 0.98],
    paint: (c, t, d, h, r) => {
      const body = amoeba(r * 1.08, t);
      blob(c, body);
      flesh(c, d, r, h, r * 0.075);
      for (const [x, y, s] of [[0.44, 0.3, 0.1], [-0.36, -0.42, 0.13], [-0.1, 0.56, 0.07]] as const) ring(c, x * r, y * r, r * (s + 0.02 * wave(t, x)), r * 0.05, h.rim);
      meal(c, r * 0.02, -r * 0.02, r * (0.36 + 0.02 * wave(t)), 0.6 + 0.35 * wave(t, 0.2), h);
    },
  },
  /** Скрытная: одни штрихи по кругу, середина почти пустая. */
  stealth: {
    r: 24, w: 2.8, h: 2.8, cy: 0.5, color: 0xb9c8f2, frames: 10, fps: 9, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const body = (a: number): number => r * (0.92 + 0.07 * Math.sin(a * 3 + t * TAU) + 0.03 * Math.sin(a * 5 - t * TAU));
      blob(c, body);
      c.fillStyle = rgba(h.color, 0.1);
      c.fill();
      lit(c, d, h, r * 0.24, () => {
        broken(c, body, 9, 0.55, t / 9, r * 0.1, h.rim);
        broken(c, (a) => body(a) * 0.66, 6, 0.5, -t / 6, r * 0.075, rgba(h.color, 0.75));
        disc(c, 0, 0, r * 0.17, h.hot);
      });
    },
  },
  /** Токсин: тело в три доли, от него отрываются пузыри. */
  toxin: {
    r: 28, w: 3.2, h: 3.2, cy: 0.5, color: 0xa4e34c, frames: 12, fps: 9, half: [1.02, 1.02],
    paint: (c, t, d, h, r) => {
      bubbles(c, t, h, 9, r * 0.74, r * 0.5, r * 0.13);
      const body = starAt(3, r * 0.6, 0.9, () => r * 0.3);
      blob(c, body);
      flesh(c, d, r * 0.95, h, r * 0.08);
      lit(c, d, h, r * 0.24, () => {
        for (let i = 0; i < 3; i++) {
          const a = (i * TAU) / 3 - Math.PI / 2;
          const [x, y] = polar(a, r * 0.4);
          ring(c, x, y, r * (0.2 + 0.02 * wave(t, i / 3)), r * 0.075, h.hot, a - 2.3, a + 2.3);
        }
        disc(c, 0, 0, r * 0.1, h.hot);
      });
    },
  },
  /** Мутант: форма и цвет края всё время меняются. */
  mutant: {
    r: 30, w: 3, h: 3, cy: 0.5, color: 0xc77bff, frames: 16, fps: 10, half: [1, 1],
    paint: (c, t, d, h, r) => {
      const body = (a: number): number => r * (0.8 + 0.1 * Math.sin(a * 3 + t * TAU) + 0.08 * Math.sin(a * 4 - t * TAU + 1) + 0.045 * Math.sin(a * 7 + t * TAU));
      blob(c, body);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, h.core);
      g.addColorStop(1, h.edge);
      c.fillStyle = g;
      c.fill();
      rainbow(c, d, body, MUTANT_HUES, r * 0.085, t);
      for (const [turn, color] of [[0.5, 0xff7ad9], [-0.9, 0x6fd8ff]] as const)
        inside(c, 0, 0, turn, 1, () => thread(c, d, r * 0.5, r * 0.15, 1.2, t, r * 0.065, { ...h, rim: rgba(color, 1), hot: rgba(mix(color, 0xffffff, 0.5), 1) }));
    },
  },
  /** Паразит: клещ с лапками и круглой присоской спереди. */
  parasite: {
    r: 22, w: 3.4, h: 3.4, cy: 0.52, color: 0xe8a860, frames: 10, fps: 13, along: true, half: [1.2, 1.2],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1])
        for (const [i, y] of [-0.22, 0.2, 0.62].entries()) leg(c, h, [s * r * 0.5, r * y], s, r * (0.24 + 0.14 * wave(t, i / 3 + (s > 0 ? 0.5 : 0))), r * 0.92, r * 0.1);
      line(c, r * 0.24, h.root, [0, -r * 0.6], [0, -r * 0.92]);
      cup(c, d, h, 0, -r * 1.14, r * (0.3 + 0.03 * wave(t)));
      blob(c, (a) => r * (0.74 + 0.06 * Math.sin(a)), 0.86, 1.12);
      flesh(c, d, r * 0.86, h, r * 0.09);
      for (const y of [-0.2, 0.12, 0.44]) line(c, r * 0.065, h.hot, [-r * 0.34, r * (y + 0.1)], [0, r * y], [r * 0.34, r * (y + 0.1)]);
    },
  },
  /** Плёнка: маленькое тело в широкой прозрачной кайме. */
  film: {
    r: 26, w: 3.2, h: 3.2, cy: 0.5, color: 0x93f0e2, frames: 12, fps: 8, half: [1.16, 1.16],
    paint: (c, t, d, h, r) => {
      const skirt = (a: number): number => r * (1.14 + 0.09 * Math.sin(a * 7 + t * TAU) + 0.05 * Math.sin(a * 4 - t * TAU));
      blob(c, skirt);
      const g = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.2);
      g.addColorStop(0, rgba(h.color, 0.05));
      g.addColorStop(1, rgba(h.color, 0.3));
      c.fillStyle = g;
      c.fill();
      c.lineWidth = r * 0.055;
      c.strokeStyle = rgba(h.color, 0.85);
      c.stroke();
      blob(c, (a) => skirt(a) - r * 0.2);
      c.lineWidth = r * 0.03;
      c.strokeStyle = rgba(h.color, 0.4);
      c.stroke();
      blob(c, () => r * 0.6);
      flesh(c, d, r * 0.6, h, r * 0.085);
      veins(c, d, r * 0.4, h, 91, 4, r * 0.06, 0.5 + 0.5 * wave(t));
    },
  },
  /** Плевун: зоб сзади раздувается, вперёд смотрит сопло. */
  spitter: {
    r: 26, w: 3, h: 3.8, cy: 0.56, color: 0xd3d64e, frames: 12, fps: 10, along: true, half: [1.2, 0.86],
    paint: (c, t, d, h, r) => {
      const sac = r * (0.74 + 0.07 * wave(t));
      fur(c, 24, 37, r * 0.26, r * 0.04, t, h, (a) => ({ p: polar(a / 2 + 0.05, sac * 0.94, 0, r * 0.3), out: a / 2 + 0.05 }));
      c.beginPath();
      c.moveTo(-r * 0.46, -r * 1.02);
      c.bezierCurveTo(-r * 0.2, -r * 0.7, -sac, -r * 0.56, -sac, r * 0.3);
      c.arc(0, r * 0.3, sac, Math.PI, 0, true);
      c.bezierCurveTo(sac, -r * 0.56, r * 0.2, -r * 0.7, r * 0.46, -r * 1.02);
      c.closePath();
      flesh(c, d, r, h, r * 0.08);
      disc(c, 0, r * 0.3, sac * 0.62, rgba(h.color, 0.2));
      ring(c, 0, r * 0.3, sac * 0.62, r * 0.05, rgba(h.color, 0.8));
      for (const [x, y, s] of [[-0.16, 0.34, 0.1], [0.18, 0.18, 0.075], [0.06, 0.5, 0.06]]) disc(c, x * r, y * r, s * r, h.hot);
      lit(c, d, h, r * 0.2, () => line(c, r * 0.12, h.rim, [-r * 0.46, -r * 1.02], [0, -r * 0.94], [r * 0.46, -r * 1.02]));
      const k = (t * 1.4) % 1.4;
      if (k < 1) {
        c.globalAlpha = 1 - k * 0.7;
        disc(c, 0, -r * (1.2 + 0.55 * k), r * (0.12 - 0.04 * k), h.hot);
        c.globalAlpha = 1;
      }
    },
  },
  /** Воришка: мешок с украденной монетой. */
  thief: {
    r: 22, w: 3, h: 3.8, cy: 0.44, color: 0x9fe8a0, frames: 10, fps: 15, along: true, half: [1.25, 0.95],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1]) whip(c, [s * r * 0.62, r * 0.5], Math.PI / 2 - s * 0.42, r * 1.3, r * 0.1, 1.1, r * 0.2, t * TAU + s, h.root, h.rim);
      c.lineJoin = 'round';
      sack(c, r, r * 0.12 * wave(t));
      flesh(c, d, r, h, r * 0.09);
      line(c, r * 0.13, h.hot, [-r * 0.3, r * 0.82], [r * 0.3, r * 0.82]);
      loot(c, d, 0, -r * 0.16, r * 0.42);
    },
  },
  /** Носитель: прозрачная капсула, в ней видна золотая ДНК. */
  carrier: {
    r: 24, w: 3, h: 4.4, cy: 0.44, color: 0xa6dcff, frames: 12, fps: 9, along: true, half: [1.35, 0.8],
    paint: (c, t, d, h, r) => {
      for (const s of [-1, 1]) whip(c, [s * r * 0.3, r * 1.1], Math.PI / 2 + s * 0.2, r * 1.15, r * 0.1, 1.1, r * 0.2, t * TAU + s, h.root, h.rim);
      pill(c, r * 0.56, r * 0.76);
      flesh(c, d, r * 1.2, h, r * 0.08);
      pill(c, r * 0.56, r * 0.6);
      c.fillStyle = rgba(h.color, 0.12);
      c.fill();
      c.lineWidth = r * 0.035;
      c.strokeStyle = rgba(h.color, 0.5);
      c.stroke();
      ladder(c, d, r * 0.86, r * 0.34, 1.25, t, r * 0.085);
    },
  },
  /** Таран: толстая пластина впереди тела. */
  ram: {
    r: 26, w: 3, h: 3.4, cy: 0.52, color: 0xe5946a, frames: 10, fps: 9, along: true, half: [1.2, 1.05],
    paint: (c, t, d, h, r) => {
      fur(c, 40, 41, r * 0.3, r * 0.045, t, h, (a) => ({ p: polar(a, r * 0.66, 0, r * 0.32), out: a }));
      inside(c, 0, r * 0.32, 0, 1, () => {
        blob(c, (a) => r * 0.72 * (1 + 0.018 * Math.sin(a * 3 + t * TAU)));
        flesh(c, d, r * 0.72, h, r * 0.075);
        veins(c, d, r * 0.42, h, 97, 4, r * 0.06, 0.5 + 0.5 * wave(t));
      });
      inside(c, 0, -r * 0.03 * wave(t), 0, 1, () => plough(c, d, h, r, r * 1.04, -r * 0.86, r * 0.36));
      for (const x of [-0.5, 0, 0.5]) disc(c, x * r, r * (-0.78 + 0.34 * x * x), r * 0.065, h.hot);
    },
  },
  /** Сливающаяся: три клетки, сшитые в одну. */
  merger: {
    r: 26, w: 2.8, h: 2.8, cy: 0.5, color: 0xff8070, frames: 12, fps: 8, half: [0.98, 0.98],
    paint: (c, t, d, h, r) => {
      const cells = [0, 1, 2].map((i) => [...polar((i * TAU) / 3 - Math.PI / 2, r * (0.42 + 0.02 * wave(t, i / 3))), r * 0.56] as const);
      lumps(c, d, h, cells, r * 0.07);
      cells.forEach(([x, y], i) => inside(c, x * 1.2, y * 1.2, i * 2, 1, () => veins(c, d, r * 0.27, h, 107 + i, 4, r * 0.05, 0.5 + 0.5 * wave(t, i / 3))));
    },
  },
  /** Подрывник: вздутия по кругу, от раскалённой середины расходятся трещины. */
  popper: {
    r: 26, w: 3, h: 3, cy: 0.5, color: 0xffb545, frames: 10, fps: 11, half: [1.04, 1.04],
    paint: (c, t, d, h, r) => mine(c, t, d, h, r, 8),
  },
  /** Следопыт: два длинных уса и стрелка внутри. */
  tracker: {
    r: 24, w: 3.2, h: 4, cy: 0.6, color: 0x8cf06a, frames: 12, fps: 11, along: true, half: [1.05, 0.82],
    paint: (c, t, d, h, r) => {
      feelers(c, t, h, r, 1);
      inside(c, 0, r * 0.24, 0, 1, () => {
        fur(c, 38, 43, r * 0.26, r * 0.045, t, h, round(r * 0.66));
        blob(c, () => r * 0.7);
        flesh(c, d, r * 0.7, h, r * 0.085);
        inside(c, 0, 0, 0.16 * wave(t), 1, () => needle(c, d, h, r * 0.52));
      });
    },
  },
  /** Устойчивая: три слоя оболочки, щели в них не совпадают. */
  resistant: {
    r: 24, w: 2.8, h: 2.8, cy: 0.5, color: 0xa9c6e8, frames: 12, fps: 8, half: [1, 1],
    paint: (c, t, d, h, r) => layers(c, t, d, h, r, [[0.95, 5], [0.68, 4], [0.42, 3]]),
  },
  /** Ныряльщица: крылья и длинный хвост, как у ската. */
  diver: {
    r: 22, w: 3.4, h: 4, cy: 0.38, color: 0x3fd0f0, frames: 12, fps: 13, along: true, half: [1, 1.2],
    paint: (c, t, d, h, r) => {
      whip(c, [0, r * 0.8], Math.PI / 2, r * 1.5, r * 0.13, 1, r * 0.22, t * TAU, h.root, h.rim);
      c.lineJoin = 'round';
      manta(c, r, 0.14 * wave(t));
      flesh(c, d, r, h, r * 0.09);
      lit(c, d, h, r * 0.2, () => {
        for (const [i, w] of [0.2, 0.34, 0.26, 0.14].entries()) line(c, r * 0.075, h.hot, [-w * r, r * (-0.42 + i * 0.27)], [0, r * (-0.54 + i * 0.27)], [w * r, r * (-0.42 + i * 0.27)]);
      });
    },
  },
  /** Щитоносец: вокруг тела кружат три щита. */
  shielder: {
    r: 23, w: 3, h: 3, cy: 0.5, color: 0x93a4ff, frames: 12, fps: 10, half: [1.06, 1.06],
    paint: (c, t, d, h, r) => {
      fur(c, 30, 47, r * 0.2, r * 0.04, t, h, round(r * 0.5));
      blob(c, () => r * 0.54);
      flesh(c, d, r * 0.54, h, r * 0.09);
      disc(c, 0, 0, r * 0.18, h.hot);
      shields(c, d, h, r, 3, t / 3, 0.92, 0.24, 0.72);
    },
  },
  /** Бурильщик: спиральный бур впереди. */
  driller: {
    r: 22, w: 3, h: 4.2, cy: 0.6, color: 0xecb87c, frames: 10, fps: 16, along: true, half: [1.3, 0.8],
    paint: (c, t, d, h, r) => {
      fur(c, 34, 53, r * 0.3, r * 0.045, t, h, (a) => ({ p: polar(a, r * 0.66, 0, r * 0.4), out: a }));
      drill(c, t, d, h, r, r * 0.02, -r * 1.62, r * 0.62);
      inside(c, 0, r * 0.4, 0, 1, () => {
        blob(c, () => r * 0.7, 1, 0.9);
        flesh(c, d, r * 0.7, h, r * 0.085);
        dashes(c, r * 0.4, 6, 0.5, t, r * 0.075, h.hot);
      });
    },
  },
  /** Наседка: гнездо с тремя яйцами. */
  nester: {
    r: 26, w: 2.8, h: 2.8, cy: 0.5, color: 0xffb99a, frames: 12, fps: 8, half: [1, 1],
    paint: (c, t, d, h, r) => {
      disc(c, 0, 0, r * 0.9, h.edge);
      nest(c, d, h, r * 0.88, r * 0.075, t / 3);
      for (let i = 0; i < 3; i++)
        inside(c, ...polar((i * TAU) / 3 - Math.PI / 2, r * 0.36), (i * TAU) / 3, 1, () => {
          eggShape(c, r * (0.26 + 0.012 * wave(t, i / 3)));
          flesh(c, d, r * 0.26, h, r * 0.055);
          specks(c, h, r * 0.22);
        });
    },
  },
  /** Яйцо Наседки: в крапинку. */
  egg: {
    r: 13, w: 3, h: 3.2, cy: 0.52, color: 0xffe2b8, frames: 8, fps: 8, half: [1, 0.9],
    paint: (c, t, d, h, r) => {
      eggShape(c, r);
      flesh(c, d, r, h, r * 0.15);
      specks(c, h, r * (0.86 + 0.05 * wave(t)));
    },
  },
  /** Падальщик: когти по кругу, вращаются. */
  scavenger: {
    r: 25, w: 3.2, h: 3.2, cy: 0.5, color: 0xc4bcea, frames: 8, fps: 10, half: [1.1, 1.1],
    paint: (c, t, d, h, r) => {
      hooks(c, d, h, 6, r * 0.5, r * 0.62, (t * TAU) / 6, r * 0.2);
      blob(c, () => r * 0.6);
      flesh(c, d, r * 0.6, h, r * 0.085);
      veins(c, d, r * 0.38, h, 101, 4, r * 0.06, 0.5 + 0.5 * wave(t));
    },
  },
};
