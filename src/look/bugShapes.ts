import { blob, flesh, lit, wave, type Hues } from './bugBrush';
import { INK, TAU, disc, inside, line, mix, polar, rgba, ring, type Pen, type Point } from './pen';

/** Знаки видов: части тел, по которым вид узнаётся. Боссы вида собраны из них же, только крупнее и сложнее. */

/** Наконечник командира: стрела по ходу, внутри вперёд бегут уголки. */
export function arrow(c: Pen, t: number, d: number, h: Hues, r: number, marks: number): void {
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(0, -r * 1.28);
  c.quadraticCurveTo(r * 0.72, -r * 0.34, r * 1.06, r * 0.72);
  c.quadraticCurveTo(r * 0.5, r * 0.42, 0, r * 0.56);
  c.quadraticCurveTo(-r * 0.5, r * 0.42, -r * 1.06, r * 0.72);
  c.quadraticCurveTo(-r * 0.72, -r * 0.34, 0, -r * 1.28);
  c.closePath();
  flesh(c, d, r, h, r * 0.09);
  lit(c, d, h, r * 0.26, () => {
    for (let i = 0; i < marks; i++) {
      const k = (t + i) / marks;
      const y = r * (0.36 - k * 1.02);
      const w = r * (0.52 - k * 0.32);
      c.globalAlpha = Math.min(1, k * 5, (1 - k) * 4);
      line(c, r * 0.12, h.hot, [-w, y + w * 0.62], [0, y], [w, y + w * 0.62]);
    }
  });
}

/** Пружина прыгуна: сжатие `k` от 0 до 1. */
export function spring(c: Pen, d: number, h: Hues, r: number, from: number, len: number, wide: number): void {
  const turns = 4;
  lit(c, d, h, r * 0.2, () => {
    c.lineWidth = r * 0.1;
    for (let i = 0; i < turns; i++) {
      const [a, b] = [from + (len * i) / turns, from + (len * (i + 1)) / turns];
      c.strokeStyle = h.root;
      c.beginPath();
      c.moveTo(wide, a);
      c.bezierCurveTo(wide * 0.6, (a + b) / 2, -wide * 0.6, (a + b) / 2, -wide, (a + b) / 2);
      c.stroke();
    }
    for (let i = 0; i < turns; i++) {
      const [a, b] = [from + (len * i) / turns, from + (len * (i + 1)) / turns];
      c.strokeStyle = h.rim;
      c.beginPath();
      c.moveTo(-wide, (a + b) / 2);
      c.bezierCurveTo(-wide * 0.6, b, wide * 0.6, b, wide, b);
      c.stroke();
    }
    line(c, r * 0.13, h.rim, [-wide * 1.15, from + len], [wide * 1.15, from + len]);
  });
}

/** Контур амёбы: ложноножки медленно перетекают. */
export const amoeba = (r: number, t: number, seed = 0) => (a: number): number =>
  r * (0.76 + 0.09 * Math.sin(a * 2 + t * TAU + seed) + 0.075 * Math.sin(a * 3 - t * TAU + seed * 2) + 0.05 * Math.sin(a * 5 + t * TAU + seed));

/** Пузыри, которые отрываются от тела и тают. */
export function bubbles(c: Pen, t: number, h: Hues, count: number, from: number, way: number, size: number): void {
  for (let i = 0; i < count; i++) {
    const k = (t + (i * 0.618) % 1) % 1;
    const a = (i * TAU) / count + 0.4;
    c.globalAlpha = Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 0.5;
    const s = size * (0.55 + 0.75 * k);
    const [x, y] = polar(a, from + way * k);
    disc(c, x, y, s, h.edge);
    ring(c, x, y, s, size * 0.24, h.rim);
  }
  c.globalAlpha = 1;
}

/** Край меняет цвет по кругу: у мутанта и его боссов. */
export function rainbow(c: Pen, d: number, at: (a: number) => number, colors: readonly number[], width: number, turn: number): void {
  const n = 60;
  c.save();
  c.lineCap = 'round';
  c.lineWidth = width;
  for (let i = 0; i < n; i++) {
    const q = (((i / n + turn) % 1) + 1) % 1 * colors.length;
    const color = mix(colors[Math.floor(q) % colors.length], colors[(Math.floor(q) + 1) % colors.length], q % 1);
    c.shadowColor = c.strokeStyle = rgba(color, 1);
    c.shadowBlur = width * 2.6 * d;
    const [a, b] = [(i * TAU) / n, ((i + 1) * TAU) / n];
    c.beginPath();
    c.moveTo(...polar(a, at(a)));
    c.lineTo(...polar(b, at(b)));
    c.stroke();
  }
  c.restore();
}
export const MUTANT_HUES = [0xc77bff, 0xff7ad9, 0x6fd8ff, 0x9dff8a] as const;

/** Мешок с горлом: круглое дно вперёд, перевязь и хвостики сзади. */
export function sack(c: Pen, r: number, sway: number): void {
  c.beginPath();
  c.moveTo(0, -r);
  c.bezierCurveTo(r * 0.72, -r, r * 1.02, -r * 0.36, r * 0.9, r * 0.12);
  c.bezierCurveTo(r * 0.78, r * 0.56, r * 0.3, r * 0.6, r * 0.24, r * 0.84);
  c.quadraticCurveTo(r * 0.36, r * 1.05, r * 0.56 + sway, r * 1.34);
  c.quadraticCurveTo(r * 0.2, r * 1.2, sway * 0.4, r * 1.26);
  c.quadraticCurveTo(-r * 0.2, r * 1.2, -r * 0.56 + sway, r * 1.34);
  c.quadraticCurveTo(-r * 0.36, r * 1.05, -r * 0.24, r * 0.84);
  c.bezierCurveTo(-r * 0.3, r * 0.6, -r * 0.78, r * 0.56, -r * 0.9, r * 0.12);
  c.bezierCurveTo(-r * 1.02, -r * 0.36, -r * 0.72, -r, 0, -r);
  c.closePath();
}
/** Украденная монета: золото игрока внутри чужого тела. */
export function loot(c: Pen, d: number, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = INK.gold;
  c.shadowBlur = r * 0.8 * d;
  disc(c, x, y, r, INK.goldMid);
  c.restore();
  ring(c, x, y, r * 0.82, r * 0.2, INK.gold);
  inside(c, x, y, 0.7, 1, () => line(c, r * 0.26, INK.gold, [0, -r * 0.36], [0, r * 0.36]));
}

/** ДНК лесенкой: две нити и перекладины; золотая, как награда за неё. */
export function ladder(c: Pen, d: number, half: number, amp: number, turns: number, t: number, width: number): void {
  c.save();
  c.lineCap = 'round';
  const x = (k: number): number => Math.sin(k * turns * TAU - t * TAU) * amp;
  const steps = Math.round(turns * 5);
  for (let i = 0; i <= steps; i++) {
    const k = (i + 0.5) / (steps + 1);
    line(c, width * 0.55, rgba(0xffcf7a, 0.65), [x(k), (k * 2 - 1) * half], [-x(k), (k * 2 - 1) * half]);
  }
  c.shadowColor = INK.gold;
  c.shadowBlur = width * 3 * d;
  for (const s of [-1, 1]) line(c, width, s > 0 ? '#fff0cc' : INK.gold, ...Array.from({ length: 41 }, (_, i): Point => [x(i / 40) * s, (i / 20 - 1) * half]));
  c.restore();
}

/** Щит-лоб: толстая дуга спереди. */
export function plough(c: Pen, d: number, h: Hues, r: number, wide: number, top: number, thick: number): void {
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-wide, top + r * 0.62);
  c.quadraticCurveTo(-wide * 0.86, top - r * 0.12, 0, top - r * 0.16);
  c.quadraticCurveTo(wide * 0.86, top - r * 0.12, wide, top + r * 0.62);
  c.lineTo(wide - thick * 0.9, top + r * 0.62);
  c.quadraticCurveTo(wide * 0.62, top + thick * 0.92, 0, top + thick * 0.86);
  c.quadraticCurveTo(-wide * 0.62, top + thick * 0.92, -wide + thick * 0.9, top + r * 0.62);
  c.closePath();
  const g = c.createLinearGradient(0, top - r * 0.2, 0, top + r * 0.7);
  g.addColorStop(0, rgba(mix(h.color, 0x050a18, 0.28), 1));
  g.addColorStop(1, rgba(mix(h.color, 0x050a18, 0.72), 1));
  c.fillStyle = g;
  c.fill();
  lit(c, d, h, r * 0.2, () => {
    c.lineWidth = r * 0.08;
    c.strokeStyle = h.rim;
    c.stroke();
  });
}

/** Слипшиеся клетки одним телом: общий край и швы между ними. */
export function lumps(c: Pen, d: number, h: Hues, cells: readonly (readonly [x: number, y: number, r: number])[], width: number): void {
  lit(c, d, h, width * 3, () => {
    c.lineWidth = width * 2;
    c.strokeStyle = h.rim;
    for (const [x, y, r] of cells) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.stroke();
    }
  });
  for (const [x, y, r] of cells) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, h.core);
    g.addColorStop(1, h.edge);
    disc(c, x, y, r, g);
  }
  // швы: там, где две клетки касаются, поперёк линии стыка идут стежки
  c.lineCap = 'round';
  for (let i = 0; i < cells.length; i++)
    for (let j = i + 1; j < cells.length; j++) {
      const [[x1, y1, r1], [x2, y2, r2]] = [cells[i], cells[j]];
      const gap = Math.hypot(x2 - x1, y2 - y1);
      if (gap >= r1 + r2 - width) continue;
      const a = Math.atan2(y2 - y1, x2 - x1);
      const to = (gap * gap + r1 * r1 - r2 * r2) / (2 * gap);
      const high = Math.sqrt(Math.max(0, r1 * r1 - to * to)) * 0.82;
      const at = (along: number, side: number): Point => [x1 + Math.cos(a) * (to + along) - Math.sin(a) * side, y1 + Math.sin(a) * (to + along) + Math.cos(a) * side];
      line(c, width * 0.7, rgba(h.color, 0.55), at(0, -high), at(0, high));
      const count = Math.max(2, Math.round((high * 2) / (width * 3.4)));
      for (let k = 0; k < count; k++) {
        const side = high * (((k + 0.5) / count) * 2 - 1);
        line(c, width * 0.85, h.hot, at(-width * 1.5, side), at(width * 1.5, side));
      }
    }
}

/** Бур: конус вперёд, по нему бегут витки. `tip` — остриё, `base` — где начинается, `wide` — полуширина. */
export function drill(c: Pen, t: number, d: number, h: Hues, r: number, base: number, tip: number, wide: number, turns = 5): void {
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-wide, base);
  c.lineTo(0, tip);
  c.lineTo(wide, base);
  c.quadraticCurveTo(0, base + wide * 0.4, -wide, base);
  c.closePath();
  const g = c.createLinearGradient(-wide, 0, wide, 0);
  g.addColorStop(0, h.core);
  g.addColorStop(0.35, rgba(mix(h.color, 0x050a18, 0.4), 1));
  g.addColorStop(1, h.edge);
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  for (let i = -1; i <= turns; i++) {
    const k = (i + t) / turns;
    const y = tip + (base - tip) * k;
    line(c, r * 0.1, h.hot, [-wide * k - r * 0.1, y - wide * 0.18], [wide * k + r * 0.1, y + wide * 0.32]);
  }
  c.restore();
  c.beginPath();
  c.moveTo(-wide, base);
  c.lineTo(0, tip);
  c.lineTo(wide, base);
  c.closePath();
  lit(c, d, h, r * 0.24, () => {
    c.lineWidth = r * 0.08;
    c.strokeStyle = h.rim;
    c.stroke();
  });
}

/** Когти по кругу, загнуты в одну сторону. */
export function hooks(c: Pen, d: number, h: Hues, count: number, from: number, len: number, turn: number, width: number): void {
  for (let i = 0; i < count; i++)
    inside(c, 0, 0, turn + (i * TAU) / count, 1, () => {
      c.beginPath();
      c.moveTo(from * 0.94, -width);
      c.quadraticCurveTo(from + len * 0.9, -width * 1.5, from + len * 0.82, len * 0.92);
      c.quadraticCurveTo(from + len * 0.44, width * 0.9, from * 0.94, width);
      c.closePath();
      c.fillStyle = h.core;
      c.fill();
      lit(c, d, h, width * 0.5, () => {
        c.lineWidth = width * 0.3;
        c.strokeStyle = h.rim;
        c.stroke();
      });
    });
}

/** Гнездо: три переплетённых обода. */
export function nest(c: Pen, d: number, h: Hues, r: number, width: number, t: number): void {
  lit(c, d, h, width * 1.6, () => {
    for (const i of [0, 1, 2]) {
      blob(c, (a) => r * (1 + 0.075 * Math.sin(a * 6 + (i * TAU) / 3 + t * TAU)));
      c.lineWidth = width;
      c.strokeStyle = i ? h.rim : h.hot;
      c.stroke();
    }
  });
}
/** Яйцо острым концом вверх. */
export function eggShape(c: Pen, r: number): void {
  c.beginPath();
  c.moveTo(0, -r * 1.18);
  c.bezierCurveTo(r * 0.62, -r * 1.18, r * 0.94, -r * 0.2, r * 0.94, r * 0.2);
  c.bezierCurveTo(r * 0.94, r * 0.74, r * 0.5, r, 0, r);
  c.bezierCurveTo(-r * 0.5, r, -r * 0.94, r * 0.74, -r * 0.94, r * 0.2);
  c.bezierCurveTo(-r * 0.94, -r * 0.2, -r * 0.62, -r * 1.18, 0, -r * 1.18);
  c.closePath();
}

/** Лапка паразита: два колена, коготь наружу. */
export function leg(c: Pen, h: Hues, from: Point, side: number, lift: number, len: number, width: number): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const [x, y] = from;
  line(c, width, h.rim, from, [x + side * len * 0.62, y - lift], [x + side * len, y + len * 0.3 - lift * 0.4]);
}

/** Манта ныряльщицы: крылья машут, хвост тянется. */
export function manta(c: Pen, r: number, flap: number): void {
  c.beginPath();
  c.moveTo(0, -r * 1.02);
  c.bezierCurveTo(r * 0.36, -r * 0.92, r * 0.62, -r * 0.42, r * 1.24, r * (0.1 - flap));
  c.bezierCurveTo(r * 0.8, r * (0.24 - flap * 0.4), r * 0.42, r * 0.36, r * 0.16, r * 0.84);
  c.quadraticCurveTo(0, r * 0.98, -r * 0.16, r * 0.84);
  c.bezierCurveTo(-r * 0.42, r * 0.36, -r * 0.8, r * (0.24 - flap * 0.4), -r * 1.24, r * (0.1 - flap));
  c.bezierCurveTo(-r * 0.62, -r * 0.42, -r * 0.36, -r * 0.92, 0, -r * 1.02);
  c.closePath();
}

/** Мина: `count` вздутий по кругу, трещины от середины к ним. */
export function mine(c: Pen, t: number, d: number, h: Hues, r: number, count: number): void {
  const puff = 0.5 + 0.5 * wave(t);
  for (let i = 0; i < count; i++) {
    const [x, y] = polar((i * TAU) / count, r * 0.78);
    const s = r * (1.75 / count) * (0.94 + 0.12 * (i % 2 ? puff : 1 - puff));
    const g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, rgba(mix(h.color, 0x050a18, 0.3), 1));
    g.addColorStop(1, h.core);
    disc(c, x, y, s, g);
    ring(c, x, y, s, r * 0.06, h.rim);
  }
  blob(c, () => r * 0.74);
  flesh(c, d, r * 0.74, h, r * 0.075);
  lit(c, d, h, r * 0.3, () => {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      const bend = i % 2 ? 0.16 : -0.16;
      line(c, r * 0.055, h.rim, polar(a, r * 0.2), polar(a + bend, r * 0.42), polar(a, r * 0.66));
    }
    disc(c, 0, 0, r * (0.22 + 0.07 * puff), h.hot);
  });
}

/** Усы следопыта: `pairs` пар, снаружи гребешок; между ними бегут дуги. */
export function feelers(c: Pen, t: number, h: Hues, r: number, pairs: number): void {
  c.lineCap = 'round';
  for (let i = 0; i < pairs; i++)
    for (const s of [-1, 1]) {
      const wide = r * (0.86 + 0.36 * i + 0.06 * wave(t, s * 0.25));
      const [from, bend, end]: Point[] = [[s * r * (0.2 + 0.24 * i), -r * 0.3], [s * r * 0.24, -r * (1.12 - 0.2 * i)], [s * wide, -r * (1.3 - 0.36 * i)]];
      const at = (k: number): Point => [(1 - k) ** 2 * from[0] + 2 * k * (1 - k) * bend[0] + k * k * end[0], (1 - k) ** 2 * from[1] + 2 * k * (1 - k) * bend[1] + k * k * end[1]];
      for (let q = 5; q <= 12; q++) {
        const [x, y] = at(q / 12);
        line(c, r * 0.05, h.root, [x, y], [x + s * r * 0.05, y + r * (0.16 + 0.1 * Math.sin((q / 12) * Math.PI))]);
      }
      line(c, r * 0.09, h.rim, ...Array.from({ length: 13 }, (_, q) => at(q / 12)));
    }
  for (const i of [0, 1]) {
    const k = (t + i / 2) % 1;
    c.globalAlpha = Math.sin(k * Math.PI) * 0.9;
    ring(c, 0, -r * 0.42, r * (0.3 + 0.62 * k), r * 0.055, h.hot, -Math.PI * 0.66, -Math.PI * 0.34);
  }
  c.globalAlpha = 1;
}
/** Стрелка компаса, вверх. */
export function needle(c: Pen, d: number, h: Hues, len: number): void {
  lit(c, d, h, len * 0.4, () => {
    c.beginPath();
    c.moveTo(0, -len * 0.92);
    c.lineTo(len * 0.5, len * 0.62);
    c.lineTo(0, len * 0.28);
    c.lineTo(-len * 0.5, len * 0.62);
    c.closePath();
    c.fillStyle = h.hot;
    c.fill();
  });
}

/** Слои оболочки: у каждого своё число пластин, слои медленно поворачиваются навстречу. */
export function layers(c: Pen, t: number, d: number, h: Hues, r: number, rows: readonly (readonly [at: number, count: number])[], thick = 0.17): void {
  disc(c, 0, 0, r * rows[0][0], h.edge);
  rows.forEach(([at, count], i) => shields(c, d, h, r, count, ((i % 2 ? -t : t) + i * 0.4) / count, at, thick, 0.86));
  lit(c, d, h, r * 0.3, () => disc(c, 0, 0, r * (0.15 + 0.02 * wave(t)), h.hot));
}

/** Щиты вокруг тела: `count` дуг на расстоянии `at`, толщина `thick`, доля круга `fill`. */
export function shields(c: Pen, d: number, h: Hues, r: number, count: number, turn: number, at: number, thick: number, fill: number): void {
  const step = TAU / count;
  for (let i = 0; i < count; i++) {
    const a = turn * TAU + i * step - (step * fill) / 2;
    const b = a + step * fill;
    c.beginPath();
    c.arc(0, 0, r * (at + thick / 2), a, b);
    c.arc(0, 0, r * (at - thick / 2), b, a, true);
    c.closePath();
    const g = c.createRadialGradient(0, 0, r * (at - thick / 2), 0, 0, r * (at + thick / 2));
    g.addColorStop(0, h.edge);
    g.addColorStop(1, rgba(mix(h.color, 0x050a18, 0.36), 1));
    c.fillStyle = g;
    c.fill();
    lit(c, d, h, r * 0.16, () => {
      c.lineWidth = r * 0.07;
      c.strokeStyle = h.rim;
      c.stroke();
    });
  }
}

/** Присоска: кольцо с насечками внутрь. */
export function cup(c: Pen, d: number, h: Hues, x: number, y: number, r: number, turn = 0): void {
  disc(c, x, y, r, h.edge);
  lit(c, d, h, r * 0.6, () => {
    ring(c, x, y, r, r * 0.34, h.rim);
    for (let i = 0; i < 6; i++) line(c, r * 0.2, h.hot, polar(turn + (i * TAU) / 6, r * 0.66, x, y), polar(turn + (i * TAU) / 6, r * 0.34, x, y));
  });
}

/** Проглоченная таблетка в пустом пузыре. */
export function meal(c: Pen, x: number, y: number, r: number, turn: number, h: Hues): void {
  disc(c, x, y, r, 'rgba(4,6,15,0.88)');
  ring(c, x, y, r, r * 0.17, h.hot);
  inside(c, x, y, turn, 1, () => {
    const [half, w] = [r * 0.3, r * 0.27];
    c.fillStyle = INK.white;
    c.beginPath();
    c.roundRect(-half - w, -w, (half + w) * 2, w * 2, w);
    c.fill();
    c.save();
    c.beginPath();
    c.rect(0, -w, half + w, w * 2);
    c.clip();
    c.fillStyle = '#4b83f0';
    c.beginPath();
    c.roundRect(-half - w, -w, (half + w) * 2, w * 2, w);
    c.fill();
    c.restore();
  });
}

/** Крапинки на яйце. */
export function specks(c: Pen, h: Hues, r: number): void {
  for (const [x, y, k] of [[-0.34, -0.1, 0.13], [0.22, -0.46, 0.1], [0.36, 0.22, 0.14], [-0.12, 0.5, 0.11], [0.02, 0.02, 0.09]] as const) disc(c, x * r, y * r, k * r, h.hot);
}

/** Булавы по кругу: ножка и светлый шарик; через одну могут быть короче. */
export function knobs(c: Pen, h: Hues, r: number, count: number, turn: number, reach: readonly [long: number, short: number], size: number): void {
  c.lineCap = 'butt';
  for (let i = 0; i < count; i++) {
    const a = turn + (i * TAU) / count;
    const to = r * reach[i % 2];
    line(c, r * size * 0.8, h.rim, polar(a, r * 0.5), polar(a, to));
    disc(c, ...polar(a, to), r * size, h.hot);
  }
}
/** Маленькая спора внутри большого тела. */
export function sporule(c: Pen, d: number, h: Hues, x: number, y: number, r: number, turn: number): void {
  inside(c, x, y, turn, 1, () => {
    knobs(c, h, r, 6, 0, [1.05, 1.05], 0.17);
    blob(c, () => r * 0.66);
    flesh(c, d, r * 0.66, h, r * 0.13);
  });
}

/** Сопло плевуна с раструбом; `spit` — где летит капля, доля пути. */
export function nozzle(c: Pen, t: number, d: number, h: Hues, r: number, from: number, to: number): void {
  c.beginPath();
  c.moveTo(-r * 0.4, -to);
  c.bezierCurveTo(-r * 0.12, -to + r * 0.34, -r * 0.26, -from - r * 0.1, -r * 0.4, -from);
  c.lineTo(r * 0.4, -from);
  c.bezierCurveTo(r * 0.26, -from - r * 0.1, r * 0.12, -to + r * 0.34, r * 0.4, -to);
  c.closePath();
  flesh(c, d, r * 0.5, h, r * 0.075);
  lit(c, d, h, r * 0.2, () => line(c, r * 0.12, h.rim, [-r * 0.42, -to], [0, -to + r * 0.08], [r * 0.42, -to]));
  const k = (t * 1.4) % 1.4;
  if (k >= 1) return;
  c.globalAlpha = 1 - k * 0.7;
  disc(c, 0, -to - r * (0.16 + 0.5 * k), r * (0.13 - 0.04 * k), h.hot);
  c.globalAlpha = 1;
}

/** Огранённый камень: неровный многоугольник, внутри второй, между ними рёбра. */
export function facets(c: Pen, d: number, h: Hues, r: number, sizes: readonly number[], width: number): void {
  const n = sizes.length;
  const outer = sizes.map((k, i) => polar((i * TAU) / n - 0.3, r * k));
  const inner = sizes.map((k, i) => polar(((i + 0.5) * TAU) / n - 0.3, r * 0.52 * (k * 0.4 + sizes[(i + 1) % n] * 0.6)));
  const face = (points: readonly Point[], shade: number): void => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = rgba(mix(h.color, 0x050a18, shade), 1);
    c.fill();
  };
  c.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const [a, b, q, p] = [outer[i], outer[(i + 1) % n], inner[i], inner[(i + n - 1) % n]];
    face([a, b, q], 0.6 + 0.2 * Math.sin(i * 2.4));
    face([a, q, p], 0.74 + 0.12 * Math.cos(i * 1.7));
  }
  face(inner, 0.56);
  lit(c, d, h, width * 3, () => {
    line(c, width, h.rim, ...outer, outer[0], outer[1]);
    for (let i = 0; i < n; i++) line(c, width * 0.5, rgba(h.color, 0.75), inner[(i + n - 1) % n], outer[i], inner[i]);
    line(c, width * 0.7, h.hot, ...inner, inner[0], inner[1]);
  });
}

/** Панцирь из чешуек: ряды полукругов, каждый следующий ряд лежит на предыдущем. */
export function scales(c: Pen, d: number, h: Hues, rows: readonly (readonly [at: number, count: number, size: number])[], turn: number, width: number): void {
  rows.forEach(([at, count, size], row) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) / 2 + (row % 2 ? -turn : turn)) * TAU) / count;
      inside(c, ...polar(a, at), a, 1, () => {
        c.beginPath();
        c.ellipse(0, 0, size * 0.86, size, 0, 0, TAU);
        const g = c.createLinearGradient(-size, 0, size, 0);
        g.addColorStop(0, h.edge);
        g.addColorStop(1, rgba(mix(h.color, 0x050a18, 0.45), 1));
        c.fillStyle = g;
        c.fill();
        lit(c, d, h, width * 2, () => {
          c.lineWidth = width;
          c.strokeStyle = h.rim;
          c.stroke();
        });
      });
    }
  });
}

/** Шестерня: `count` зубцов, поворот `turn` в долях зубца. */
export function gear(c: Pen, d: number, h: Hues, r: number, count: number, turn: number, width: number): void {
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < count; i++) {
    const a = ((i + turn) * TAU) / count;
    const s = TAU / count;
    for (const [q, k] of [[-0.3, 0.8], [-0.2, 1], [0.2, 1], [0.3, 0.8]] as const) c.lineTo(...polar(a + q * s, r * k));
  }
  c.closePath();
  flesh(c, d, r, h, width);
}

/** Пятно эритроцита: круг с ямкой, `flat` — сплющен ли. */
export function redCell(c: Pen, h: Hues, x: number, y: number, r: number, turn: number, flat: number): void {
  inside(c, x, y, turn, 1, () => {
    c.beginPath();
    c.ellipse(0, 0, r, r * flat, 0, 0, TAU);
    c.fillStyle = h.core;
    c.fill();
    c.lineWidth = r * 0.2;
    c.strokeStyle = h.rim;
    c.stroke();
    c.beginPath();
    c.ellipse(0, 0, r * 0.42, r * 0.42 * flat, 0, 0, TAU);
    c.lineWidth = r * 0.13;
    c.strokeStyle = rgba(h.color, 0.6);
    c.stroke();
  });
}
