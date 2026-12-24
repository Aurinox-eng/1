import Phaser from 'phaser';
import { CONFIG } from '../config';
import { COLORS } from '../theme';

type Kind = keyof typeof CONFIG.types;

/** Какую долю радиуса (у палочки — половины ширины) занимает оболочка при полном HP (у кокка и споры оболочка тонкая и не меняется).
 *  Доля меньше половины, поэтому тело внутри не исчезает при любом числе HP в config.ts (раньше толщина росла на фиксированное число
 *  пикселей за каждое HP, и у бронированной с 14 HP радиус тела выходил отрицательным — режим canvas на этом падал). */
const SHELL_MAX_SHARE: Record<Kind, number> = { coccus: 0, rod: 0.45, splitter: 0.4, armored: 0.45, spore: 0, swarm: 0, runner: 0.4, healer: 0.3, slick: 0.25, regen: 0.3, commander: 0.3, brood: 0.3, giant: 0.4, leaper: 0.3, phago: 0.35, stealth: 0.2, toxin: 0.3, mutant: 0.3, parasite: 0.3, film: 0.25, spitter: 0.25, thief: 0.3, carrier: 0.25, ram: 0.25, merger: 0.25, popper: 0.25, tracker: 0.25, resistant: 0.3, diver: 0.3, shielder: 0.3, driller: 0.3, nester: 0.3, egg: 0, scavenger: 0.3 };
const SHELL_BASE = 4;
/** Самая тонкая и самая толстая оболочка вида, пикселей (при 1 HP и при полном HP): по ним картинки тела округляются до немногих толщин (`styleBodyKey`). */
export function shellRange(kind: Kind): [number, number] {
  const top = Math.max(SHELL_BASE, CONFIG.types[kind].radius * SHELL_MAX_SHARE[kind]);
  return [SHELL_BASE, top];
}
/** Расстояние от центра делящейся до центра каждой доли, в радиусах доли (чем больше, тем глубже перетяжка). */
export const SPLITTER_LOBE_OFFSET = 0.95;

/**
 * Толщина оболочки: чем больше осталось HP, тем толще (от SHELL_BASE при 1 HP до доли радиуса при полном HP). Так здоровье видно без текста.
 * `maxHp` — настоящий максимум этой бактерии (прочность вида × множитель волны и уровня): без него (по умолчанию — прочность вида из таблицы) оболочка у усиленных бактерий
 * оставалась бы полной, пока не потеряно почти всё HP (на 30-й волне уровня 6 — до потери 99 %).
 */
export function shellWidth(kind: Kind, hp: number, maxHp: number = CONFIG.types[kind].hp): number {
  const { radius } = CONFIG.types[kind];
  const share = SHELL_MAX_SHARE[kind];
  if (maxHp <= 1 || share <= 0) return SHELL_BASE;
  const top = Math.max(SHELL_BASE, radius * share);
  return SHELL_BASE + (top - SHELL_BASE) * Math.min(1, Math.max(0, hp - 1) / (maxHp - 1));
}

type Pt = [number, number];
/** Область, куда трещины не заходят (лицо и знаки на нём): круг или прямоугольник в координатах рисунка. */
type Keepout = { circle: [number, number, number] } | { rect: [number, number, number, number] };

/** Доля радиуса, внутрь которой трещины круглых типов не заходят: там лицо (оно стоит прямо, а трещины поворачиваются картинкой, поэтому для них область лица — круг). У лекаря, командира
 *  и регенератора знаки (крест, звезда, кольцо-стрелка) лежат до 0,8 радиуса. */
const FACE_FREE_SHARE: Partial<Record<Kind, number>> = { healer: 0.8, commander: 0.8, regen: 0.8 };
const FACE_FREE_DEFAULT = 0.72;

/** Область лица для видов с трещинами «на месте» (палочка, бегун — прямоугольник головы; делящаяся — глаза долей и улыбка на перетяжке). Размеры — из лиц в `styleArt.ts`. */
function faceKeepout(kind: Kind): Keepout[] {
  if (kind === 'rod') return [{ rect: [-19, -40, 19, -12] }];
  if (kind === 'runner') return [{ rect: [-17, -24, 17, 5.5] }];
  const r = CONFIG.types[kind].radius;
  if (kind === 'splitter') {
    const off = r * SPLITTER_LOBE_OFFSET;
    return [{ circle: [-off, -r * 0.08, r * 0.38] }, { circle: [off, -r * 0.08, r * 0.38] }, { circle: [0, r * 0.5, r * 0.22] }];
  }
  return [{ circle: [0, 0, r * (FACE_FREE_SHARE[kind] ?? FACE_FREE_DEFAULT)] }];
}

/** Часть отрезка a→b (доли t от 0 до 1), лежащая внутри области; null — отрезок области не касается. */
function insideSpan(a: Pt, b: Pt, area: Keepout): [number, number] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if ('circle' in area) {
    const [cx, cy, R] = area.circle;
    const fx = a[0] - cx;
    const fy = a[1] - cy;
    const A = dx * dx + dy * dy;
    if (A === 0) return null;
    const B = 2 * (fx * dx + fy * dy);
    const C = fx * fx + fy * fy - R * R;
    const D = B * B - 4 * A * C;
    if (D <= 0) return null;
    const root = Math.sqrt(D);
    const t0 = Math.max(0, (-B - root) / (2 * A));
    const t1 = Math.min(1, (-B + root) / (2 * A));
    return t0 < t1 ? [t0, t1] : null;
  }
  const [x0, y0, x1, y1] = area.rect;
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]] as const) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  return t0 < t1 ? [t0, t1] : null;
}

/** Ломаная-трещина от точки на краю внутрь тела; части, попавшие в область лица (`keepout`), не рисуются. */
function crack(g: Phaser.GameObjects.Graphics, color: number, keepout: Keepout[], ...points: Pt[]): void {
  g.lineStyle(3.5, color, 1);
  let open = false; // линия начата и кончается в конце прошлого отрезка
  const flush = (): void => {
    if (open) g.strokePath();
    open = false;
  };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    // что вне области: дополнение к объединению частей отрезка, лежащих внутри неё
    const spans = keepout.map((k) => insideSpan(a, b, k)).filter((x): x is [number, number] => x !== null).sort((u, v) => u[0] - v[0]);
    const outside: [number, number][] = [];
    let from = 0;
    for (const [t0, t1] of spans) {
      if (t0 > from) outside.push([from, t0]);
      from = Math.max(from, t1);
    }
    if (from < 1) outside.push([from, 1]);
    if (open && (outside.length === 0 || outside[0][0] > 0)) flush();
    const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (const [t0, t1] of outside) {
      if (!(open && t0 === 0)) {
        flush();
        g.beginPath();
        const p = at(t0);
        g.moveTo(p[0], p[1]);
      }
      const q = at(t1);
      g.lineTo(q[0], q[1]);
      open = true;
      if (t1 < 1) flush();
    }
  }
  flush();
}

/** Блик — маленький светлый кружок: тело выглядит объёмнее. */
function shine(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number): void {
  g.fillStyle(0xffffff, 0.35);
  g.fillCircle(x, y, r);
}

export interface BodyState {
  hp: number;
  maxHp: number;
  /** Насколько раздвинуты доли делящейся (перед самоделением). */
  spread: number;
  /** Случайное число, чтобы трещины у разных бактерий шли по-разному. */
  seed: number;
}

/** Сколько трещин рисуется при таком HP: чем больше потеряно, тем их больше (не больше 9, даже у бронированной с 20 HP). */
export function crackCount(hp: number, maxHp: number): number {
  return Math.round(Math.min(1, Math.max(0, maxHp - hp) / maxHp) * Math.min(maxHp, 9));
}

/** Круглые типы: трещины идут от края к центру под углом seed, поэтому их можно нарисовать один раз и поворачивать картинкой. */
export function hasRadialCracks(kind: Kind): boolean {
  return kind !== 'runner' && kind !== 'rod' && kind !== 'splitter';
}

/** Насколько рисунок типа выходит за центр по горизонтали и вертикали (с запасом на толщину линий), пикселей мира. */
export function bodyHalfSize(kind: Kind): { hx: number; hy: number } {
  const { radius: r, length: l } = CONFIG.types[kind];
  const pad = 4;
  if (kind === 'runner') return { hx: r + pad, hy: l / 2 + 24 };
  if (kind === 'rod') return { hx: r + pad, hy: l / 2 + pad };
  if (kind === 'splitter') return { hx: r * SPLITTER_LOBE_OFFSET + r + pad, hy: r + pad };
  if (kind === 'giant') return { hx: r * 1.28 + pad, hy: r * 1.28 + pad };
  if (kind === 'leaper') return { hx: r + pad, hy: r * 1.35 + pad };
  if (kind === 'slick') return { hx: r + pad, hy: r * 1.52 + pad };
  // у Паразита — щупальце снизу; рамка с запасом под щупальца-присоски Пиявки и Присоска (глава 8), их тело рисуется в размере вида-основы
  if (kind === 'parasite') return { hx: r * 1.95 + pad, hy: r * 1.95 + pad };
  // глава 10: слои оболочки Резистентной и пластины Панциря; пятна-переливы Хамелеона и Перевёртыша (вид-основа — Мутант)
  if (kind === 'resistant') return { hx: r * 1.55 + pad, hy: r * 1.55 + pad };
  // глава 11: гребень Ныряльщицы, гребни по кругу у Глубинной
  if (kind === 'diver') return { hx: r * 1.45 + pad, hy: r * 1.45 + pad };
  // глава 12: зубцы Бастиона и стена Цитадели
  if (kind === 'shielder') return { hx: r * 1.4 + pad, hy: r * 1.4 + pad };
  // глава 13: буры и лапы
  if (kind === 'driller') return { hx: r * 1.68 + pad, hy: r * 1.68 + pad };
  // глава 14: яйца за спиной, сосуды Мотора, тень яйца
  if (kind === 'nester') return { hx: r * 1.5 + pad, hy: r * 1.5 + pad };
  if (kind === 'egg') return { hx: r * 1.25 + pad, hy: r * 1.25 + pad };
  // глава 15: бахрома, перья, разряды Разума
  if (kind === 'scavenger') return { hx: r * 1.52 + pad, hy: r * 1.52 + pad };
  if (kind === 'mutant') return { hx: r * 1.2 + pad, hy: r * 1.2 + pad };
  return { hx: r + pad, hy: r + pad };
}

/**
 * Рисует тело бактерии в её собственных координатах (центр в 0,0).
 * Форма зависит от типа, толщина оболочки и число трещин — от оставшегося HP.
 */
export function drawBody(g: Phaser.GameObjects.Graphics, kind: Kind, state: BodyState): void {
  g.clear();
  drawShape(g, kind, shellWidth(kind, state.hp, state.maxHp), state.spread);
  drawCracks(g, kind, crackCount(state.hp, state.maxHp), state.maxHp, state.seed);
}

/** Тело без трещин: sw — толщина оболочки (от HP, см. shellWidth), spread — насколько раздвинуты доли делящейся. */
export function drawShape(g: Phaser.GameObjects.Graphics, kind: Kind, sw: number, spread = 0): void {
  const cfg = CONFIG.types[kind];
  const col = COLORS.kinds[kind];

  if (kind === 'runner') {
    // Бегун: острая «капля», голова вперёд (вверх по своим осям), сзади три полоски скорости
    const w = cfg.radius * 2;
    const l = cfg.length;
    g.lineStyle(4, col.shell, 0.55);
    for (const dx of [-w * 0.28, 0, w * 0.28]) g.lineBetween(dx, l / 2 + 4, dx, l / 2 + 14 + Math.abs(dx) * 0.3);
    g.fillStyle(col.shell, 1);
    g.fillEllipse(0, 0, w, l);
    g.fillStyle(col.body, 1);
    g.fillEllipse(0, 0, Math.max(2, w - 2 * sw), Math.max(2, l - 2 * sw));
    shine(g, -w * 0.12, -l * 0.22, w * 0.1);
    return;
  }

  if (kind === 'rod') {
    // Палочка: вытянутая капсула
    const w = cfg.radius * 2;
    const l = cfg.length;
    g.fillStyle(col.shell, 1);
    g.fillRoundedRect(-w / 2, -l / 2, w, l, w / 2);
    g.fillStyle(col.body, 1);
    g.fillRoundedRect(-w / 2 + sw, -l / 2 + sw, Math.max(1, w - 2 * sw), Math.max(1, l - 2 * sw), Math.max(1, w - 2 * sw) / 2);
    shine(g, -w * 0.18, -l * 0.28, w * 0.1);
    return;
  }

  if (kind === 'splitter') {
    // Делящаяся: две доли с перетяжкой посередине
    const r = cfg.radius;
    const off = r * SPLITTER_LOBE_OFFSET + spread;
    g.fillStyle(col.shell, 1);
    g.fillCircle(-off, 0, r);
    g.fillCircle(off, 0, r);
    g.fillStyle(col.body, 1);
    g.fillCircle(-off, 0, Math.max(1, r - sw));
    g.fillCircle(off, 0, Math.max(1, r - sw));
    // перетяжка: тёмная перегородка и две «зарубки» сверху и снизу
    const waist = Math.sqrt(Math.max(1, r * r - (r * SPLITTER_LOBE_OFFSET) ** 2)) + 2;
    g.lineStyle(5, COLORS.septum, 1);
    g.lineBetween(0, -waist - spread * 0.3, 0, waist + spread * 0.3);
    shine(g, -off - r * 0.3, -r * 0.35, r * 0.16);
    shine(g, off - r * 0.3, -r * 0.35, r * 0.16);
    return;
  }

  // Кокк, бронированная, спора и остальные круглые: круг. Оболочка — кольцо по краю, толщина зависит от HP.
  const r = cfg.radius;
  if (kind === 'giant') {
    // Гигант: шипы по кругу (под телом)
    g.fillStyle(COLORS.spike, 1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      g.fillTriangle(nx * (r - 4) - ny * r * 0.16, ny * (r - 4) + nx * r * 0.16, nx * (r - 4) + ny * r * 0.16, ny * (r - 4) - nx * r * 0.16, nx * (r + r * 0.28), ny * (r + r * 0.28));
    }
  }
  if (kind === 'slick') {
    // Слизень: подтёки под телом
    g.fillStyle(col.shell, 1);
    for (const [dx, len] of [[-0.45, 0.45], [0.05, 0.62], [0.5, 0.38]] as const) g.fillRoundedRect(dx * r - r * 0.12, r * 0.5, r * 0.24, r * len + r * 0.4, r * 0.12);
  }
  if (kind === 'leaper') {
    // Прыгун: «пружинка» под телом — три дуги-витка разной ширины
    g.lineStyle(Math.max(3, r * 0.14), col.shell, 1);
    for (let i = 0; i < 3; i++) g.strokeEllipse(0, r * (0.92 + i * 0.14), r * (0.95 - i * 0.2), r * 0.2);
  }
  if (kind === 'parasite') {
    // Паразит: щупальце с присоской свисает вниз (под телом) — изогнутая линия и диск на конце
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      pts.push([r * 0.25 + Math.sin(u * Math.PI * 1.6) * r * 0.32, r * 0.55 + u * r * 0.85]);
    }
    g.lineStyle(Math.max(4, r * 0.22), col.shell, 1);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [px, py] of pts.slice(1)) g.lineTo(px, py);
    g.strokePath();
    const [tx, ty] = pts[pts.length - 1];
    g.fillStyle(col.shell, 1);
    g.fillCircle(tx, ty, r * 0.3);
    g.fillStyle(0xd9b98a, 1);
    g.fillCircle(tx, ty, r * 0.19);
    g.fillStyle(col.crack, 1);
    g.fillCircle(tx, ty, r * 0.08);
  }
  g.fillStyle(col.shell, 1);
  g.fillCircle(0, 0, r);
  g.fillStyle(col.body, 1);
  g.fillCircle(0, 0, Math.max(1, r - sw));
  shine(g, -r * 0.35, -r * 0.38, r * (kind === 'slick' ? 0.24 : 0.16));
  if (kind === 'mutant') {
    // Мутант: радужные пятна (бирюзовое, розовое, лаймовое) и белая «спираль»-переливание
    for (const [bx, by, br, color] of [
      [-0.32, -0.12, 0.3, COLORS.mutantA],
      [0.3, -0.3, 0.24, COLORS.mutantB],
      [0.28, 0.28, 0.3, COLORS.mutantC],
      [-0.25, 0.38, 0.2, COLORS.mutantB],
    ] as const) {
      g.fillStyle(color, 0.6);
      g.fillCircle(bx * r, by * r, br * r);
    }
    g.lineStyle(Math.max(2, r * 0.07), 0xffffff, 0.7);
    g.beginPath();
    g.arc(0, 0, r * 0.52, 0.4, 2.6);
    g.strokePath();
    g.beginPath();
    g.arc(0, 0, r * 0.26, 3.4, 5.6);
    g.strokePath();
  }
  if (kind === 'parasite') {
    // Присоска на теле: светлое кольцо с тёмным центром и короткими лучами
    g.fillStyle(0xd9b98a, 0.95);
    g.fillCircle(-r * 0.05, -r * 0.05, r * 0.42);
    g.lineStyle(2, col.shell, 0.9);
    g.strokeCircle(-r * 0.05, -r * 0.05, r * 0.42);
    g.fillStyle(col.crack, 1);
    g.fillCircle(-r * 0.05, -r * 0.05, r * 0.17);
    g.lineStyle(2, col.shell, 0.8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.lineBetween(-r * 0.05 + Math.cos(a) * r * 0.22, -r * 0.05 + Math.sin(a) * r * 0.22, -r * 0.05 + Math.cos(a) * r * 0.38, -r * 0.05 + Math.sin(a) * r * 0.38);
    }
  }
  if (kind === 'leaper') {
    // «Галочка» вверх — знак прыжка
    g.lineStyle(Math.max(3, r * 0.14), col.shell, 0.95);
    g.beginPath();
    g.moveTo(-r * 0.4, r * 0.18);
    g.lineTo(0, -r * 0.24);
    g.lineTo(r * 0.4, r * 0.18);
    g.strokePath();
  }
  if (kind === 'phago') {
    // Фагоцит: большой тёмный «рот» полукругом снизу, зубчики по верхнему краю рта и три вакуоли
    g.fillStyle(col.crack, 1);
    g.beginPath();
    g.arc(0, r * 0.02, r * 0.52, 0, Math.PI, false);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.95);
    for (const dx of [-0.3, 0, 0.3]) g.fillTriangle(dx * r - r * 0.09, r * 0.02, dx * r + r * 0.09, r * 0.02, dx * r, r * 0.17);
    for (const [vx, vy, vr] of [[-0.38, -0.38, 0.15], [0.3, -0.45, 0.11], [0.5, -0.12, 0.09]] as const) {
      g.fillStyle(0xffffff, 0.55);
      g.fillCircle(vx * r, vy * r, vr * r);
      g.lineStyle(2, col.shell, 0.8);
      g.strokeCircle(vx * r, vy * r, vr * r);
    }
  }
  if (kind === 'stealth') {
    // Скрытная: бледный пунктирный круг внутри тёмного тела и два холодных «глаза» (само тело на экране полупрозрачное)
    g.lineStyle(Math.max(2, r * 0.07), COLORS.stealthRim, 0.7);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.beginPath();
      g.arc(0, 0, r * 0.62, a, a + 0.38);
      g.strokePath();
    }
    g.fillStyle(COLORS.stealthRim, 0.9);
    for (const dx of [-0.24, 0.24]) g.fillEllipse(dx * r, -0.06 * r, r * 0.16, r * 0.3);
  }
  if (kind === 'toxin') {
    // Токсин: жёлтые пузыри разного размера по болотному телу
    for (const [bx, by, br] of [[-0.35, -0.2, 0.22], [0.28, -0.32, 0.16], [0.32, 0.18, 0.24], [-0.2, 0.34, 0.14], [0.02, 0.0, 0.1]] as const) {
      g.fillStyle(COLORS.cloudBubble, 0.92);
      g.fillCircle(bx * r, by * r, br * r);
      g.lineStyle(2, col.shell, 0.9);
      g.strokeCircle(bx * r, by * r, br * r);
      g.fillStyle(0xffffff, 0.6);
      g.fillCircle((bx - br * 0.3) * r, (by - br * 0.3) * r, br * r * 0.28);
    }
  }
  if (kind === 'regen') {
    // Регенератор: белая стрелка-кольцо (круговая)
    g.lineStyle(Math.max(3, r * 0.1), 0xffffff, 0.9);
    g.beginPath();
    g.arc(0, 0, r * 0.5, -0.4, Math.PI * 1.45);
    g.strokePath();
    const tipA = Math.PI * 1.45;
    const tx = Math.cos(tipA) * r * 0.5;
    const ty = Math.sin(tipA) * r * 0.5;
    g.fillStyle(0xffffff, 0.95);
    g.fillTriangle(tx + r * 0.2, ty - r * 0.02, tx - r * 0.14, ty - r * 0.2, tx - r * 0.14, ty + r * 0.2);
  }
  if (kind === 'commander') {
    // Командир: золотая звезда
    g.fillStyle(COLORS.star, 1);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 0.62 : r * 0.28;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fillPath();
  }
  if (kind === 'brood') {
    // Матка: светлые «яйца» внутри
    g.fillStyle(COLORS.egg, 0.95);
    for (const [ex, ey, er] of [[-0.3, 0.18, 0.2], [0.3, 0.3, 0.17], [0.05, -0.28, 0.19], [0.38, -0.12, 0.12], [-0.28, -0.3, 0.1]] as const) g.fillCircle(ex * r, ey * r, er * r);
    g.lineStyle(2, col.shell, 0.8);
    for (const [ex, ey, er] of [[-0.3, 0.18, 0.2], [0.3, 0.3, 0.17], [0.05, -0.28, 0.19]] as const) g.strokeCircle(ex * r, ey * r, er * r);
  }
  if (kind === 'healer') {
    // Лекарь: розовый крест на белом теле
    g.fillStyle(COLORS.cross, 1);
    g.fillRoundedRect(-r * 0.13, -r * 0.55, r * 0.26, r * 1.1, 3);
    g.fillRoundedRect(-r * 0.55, -r * 0.13, r * 1.1, r * 0.26, 3);
  }
}

/**
 * Трещины поверх тела: damage — сколько (crackCount), maxHp — полное HP этой бактерии, seed — угол первой трещины у круглых типов.
 * `avoidFace` — трещины не заходят на лицо (новый рисунок, у которого лицо нарисовано на теле): у круглых видов они короче и кончаются у границы лица, у палочки и бегуна идут ниже головы,
 * у делящейся обходят глаза долей; прежний рисунок (`drawShape`) лица не имеет.
 */
export function drawCracks(g: Phaser.GameObjects.Graphics, kind: Kind, damage: number, maxHp: number, seed: number, avoidFace = false): void {
  const cfg = CONFIG.types[kind];
  const col = COLORS.kinds[kind];
  const keepout: Keepout[] = avoidFace ? faceKeepout(kind) : [];
  if (kind === 'runner') {
    const w = cfg.radius * 2;
    const l = cfg.length;
    for (let i = 0; i < damage; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      if (avoidFace) {
        const y = 6 + ((i >> 1) % 4) * 4; // ниже лица: четыре места, дальше повторяются
        crack(g, col.crack, keepout, [side * w * 0.5, y], [side * w * 0.12, y + 4], [0, y + 7]);
      } else crack(g, col.crack, keepout, [side * w * 0.5, -l * 0.2 + i * 7], [side * w * 0.1, -l * 0.1 + i * 7], [0, l * 0.05 + i * 5]);
    }
    return;
  }
  if (kind === 'rod') {
    const w = cfg.radius * 2;
    const l = cfg.length;
    const slots = avoidFace ? Math.max(damage, Math.min(maxHp, 9)) : maxHp;
    for (let i = 0; i < damage; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      // с лицом: места трещин делят участок ниже головы (от −10 до l/2 − 4), а не всю палочку
      const y = avoidFace ? -10 + ((i + 1) * (l / 2 - 4 + 10)) / (slots + 1) : -l / 2 + ((i + 1) * l) / (maxHp + 1);
      crack(g, col.crack, keepout, [side * w * 0.5, y], [side * w * 0.12, y + 9], [-side * w * 0.08, y - 5]);
    }
    return;
  }
  if (kind === 'splitter') {
    const r = cfg.radius;
    const off = r * SPLITTER_LOBE_OFFSET;
    for (let i = 0; i < damage; i++) {
      const cx = i % 2 === 0 ? -off : off;
      crack(g, col.crack, keepout, [cx - r * 0.9, -r * 0.2 + i * 6], [cx - r * 0.45, r * 0.1], [cx - r * 0.2, -r * 0.05]);
    }
    return;
  }
  const r = cfg.radius;
  const step = (Math.PI * 2) / Math.max(3, Math.min(9, maxHp));
  // внутренний край трещины: прежний (0,45 радиуса) или граница лица
  const inner = avoidFace ? (FACE_FREE_SHARE[kind] ?? FACE_FREE_DEFAULT) : 0.45;
  const mid = avoidFace ? 1 - 0.55 * (1 - inner) : 0.72;
  for (let i = 0; i < damage; i++) {
    const a = seed + i * step;
    crack(
      g,
      col.crack,
      keepout,
      [Math.cos(a) * r, Math.sin(a) * r],
      [Math.cos(a + 0.14) * r * mid, Math.sin(a + 0.14) * r * mid],
      [Math.cos(a - 0.1) * r * inner, Math.sin(a - 0.1) * r * inner],
    );
  }
}
