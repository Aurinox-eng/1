import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { currentOrgan, organPalette } from '../organTheme';

/**
 * Рисунки главы 2 «Рот и зубы» для листа образцов (`?qa&artsheet=c2`, `c2s`; план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4, 5; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4):
 * вид «Плёнка» и плёнка на дорожке, мини-боссы «Налёт» (Плёнка) и «Тень» (Скрытная), финальный босс «Кариес», препятствия «зуб» и «налёт», значки условий уровней 3 и 4.
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 * В игру — после «да» владельца по листу: тогда цвета переходят в `src/theme.ts`, вид — в таблицу `types`.
 */

type Ctx = CanvasRenderingContext2D;

const channels = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (c: number, to: number, k: number): number => {
  const [r, g, b] = channels(c);
  const [r2, g2, b2] = channels(to);
  const f = (a: number, z: number): number => Math.round(a + (z - a) * k);
  return (f(r, r2) << 16) | (f(g, g2) << 8) | f(b, b2);
};
export const lighten = (c: number, k: number): number => mix(c, 0xffffff, k);
export const darken = (c: number, k: number): number => mix(c, 0x000000, k);
export const css = (c: number, a = 1): string => {
  const [r, g, b] = channels(c);
  return `rgba(${r},${g},${b},${a})`;
};

/** Цвета тела: тело, оболочка; знак вида — свой цвет. */
export interface BodyColors {
  body: number;
  shell: number;
  sign: number;
}

/**
 * Плёнка — молочно-бирюзовая (заметно темнее белого, ободок мягкий: поправка 3.3 сообщения 1 от 2 ноября 2026) с прозрачной волнистой «юбкой»-плёнкой вокруг тела;
 * Зубной камень (мини-босс Плёнки, было «Налёт» — отменено 2 ноября 2026, п. 3.4) — жёлто-серый с бугристой коркой; Кариес — бурый с дуплами у одного края;
 * Тень — дымчато-фиолетовая полупрозрачная, без блика (п. 3.2).
 */
export const CH2_COLORS = {
  film: { body: 0x92cfd2, shell: 0x6eb2b8, sign: 0xd6f1f3 } as BodyColors,
  tartar: { body: 0xd8cf9c, shell: 0x857a4e, sign: 0xf1e8bf } as BodyColors,
  /** Корка препятствия «налёт» на карте (главы 2 и 7). */
  plaque: { body: 0xd8cf9c, shell: 0x857a4e, sign: 0xf1e8bf } as BodyColors,
  shadow: { body: 0xb6a4dc, shell: 0x8c7abd, sign: 0xe6dcff } as BodyColors,
  caries: { body: 0x7a5434, shell: 0x2f1c0e, sign: 0xc79a62 } as BodyColors,
  shadowTint: 0xa894d6,
  shadowSmoke: 0x4a3a6e,
  /** Кольцо босса «Кариес». */
  cariesRing: 0xe0a04a,
  /** Плёнка на дорожке (вид) и широкая плёнка (мини-босс Зубной камень). */
  patchFilm: 0xcdeef0,
  patchFilmEdge: 0x7cc4cf,
  patchPlaque: 0xd8cf9c,
  patchPlaqueEdge: 0xa89a62,
  enamel: 0xf4f7fb,
  enamelShade: 0xc9d3df,
  enamelLine: 0x7d8ca3,
  gum: 0xc76a7e,
};

/** Радиус вида «Плёнка», пикселей мира (как у скрытной: средний вид). Мини-босс и босс крупнее в `bossRules.scale` раз. */
export const FILM_RADIUS = 26;

export function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** Волнистый замкнутый контур: n волн, радиус r, глубина волны amp (доля радиуса). */
export function wavyPath(ctx: Ctx, r: number, n: number, amp: number, phase = 0): void {
  ctx.beginPath();
  const steps = n * 10;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * (1 + amp * Math.sin(a * n + phase));
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Тело в стиле пилота: мягкая тень, оболочка толщины sw с переходом цвета, тело, обводка тёмным оттенком оболочки, блик сверху слева. */
export function roundBody(ctx: Ctx, d: number, r: number, sw: number, col: BodyColors, soft = false, withShine = true): void {
  // soft — мягкий ободок без резкого тёмного кольца (Плёнка, Тень); withShine — блик сверху слева (у Тени и Плёнки нет: светлая точка на теле читалась как зрачок)
  const outline = darken(col.shell, soft ? 0.28 : 0.6);
  ctx.save();
  ctx.shadowColor = 'rgba(4,8,22,0.5)';
  ctx.shadowBlur = r * 0.3 * d;
  ctx.shadowOffsetX = r * 0.05 * d;
  ctx.shadowOffsetY = r * 0.14 * d;
  ctx.fillStyle = css(col.shell);
  circle(ctx, 0, 0, r);
  ctx.fill();
  ctx.restore();
  const shell = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.15);
  shell.addColorStop(0, css(lighten(col.shell, 0.45)));
  shell.addColorStop(0.5, css(col.shell));
  shell.addColorStop(1, css(darken(col.shell, soft ? 0.14 : 0.4)));
  ctx.fillStyle = shell;
  circle(ctx, 0, 0, r);
  ctx.fill();
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.38, r * 0.08, 0, 0, r * 1.05);
  body.addColorStop(0, css(lighten(col.body, 0.5)));
  body.addColorStop(0.45, css(col.body));
  body.addColorStop(1, css(darken(col.body, soft ? 0.16 : 0.3)));
  ctx.fillStyle = body;
  circle(ctx, 0, 0, Math.max(1, r - sw));
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = css(outline, 0.65);
  circle(ctx, 0, 0, Math.max(1, r - sw));
  ctx.stroke();
  ctx.lineWidth = Math.max(2, r * (soft ? 0.04 : 0.06));
  ctx.strokeStyle = css(outline, soft ? 0.7 : 1);
  circle(ctx, 0, 0, r - ctx.lineWidth / 2);
  ctx.stroke();
  if (!withShine) return;
  const shine = ctx.createRadialGradient(-r * 0.36, -r * 0.42, 0, -r * 0.36, -r * 0.42, r * 0.34);
  shine.addColorStop(0, 'rgba(255,255,255,0.7)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  circle(ctx, -r * 0.36, -r * 0.42, r * 0.34);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  circle(ctx, -r * 0.4, -r * 0.46, r * 0.06);
  ctx.fill();
}

/** Знак Плёнки: прозрачная волнистая «юбка» вокруг тела (под телом) — рисуется до тела. */
function filmSkirt(ctx: Ctx, r: number, col: BodyColors): void {
  wavyPath(ctx, r * 1.2, 9, 0.055, 0.4);
  ctx.fillStyle = css(col.sign, 0.5);
  ctx.fill();
  ctx.lineWidth = Math.max(1.6, r * 0.05);
  ctx.strokeStyle = css(lighten(col.shell, 0.55), 0.8);
  ctx.stroke();
}

/** Знак Плёнки поверх тела: два глянцевых изогнутых блика-«натёка» (плёнка блестит). */
function filmSheen(ctx: Ctx, r: number): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0.15 * Math.PI, 0.42 * Math.PI);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0.2 * Math.PI, 0.38 * Math.PI);
  ctx.stroke();
}

/** Неровный ком (корка налёта): многоугольник из n точек на радиусе r со случайным отклонением, сглаженный кривыми. rnd — свой генератор (рисунок одинаков при каждом запуске). */
function lumpPath(ctx: Ctx, x: number, y: number, r: number, rnd: () => number, n = 8, flat = 0.78): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
    const rr = r * (0.72 + rnd() * 0.36);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * flat]);
  }
  ctx.beginPath();
  const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  ctx.closePath();
}

/** Ком корки: тень снизу, переход цвета сверху слева, тонкая тёмная кромка. */
function lump(ctx: Ctx, x: number, y: number, r: number, col: BodyColors, rnd: () => number): void {
  const s = Math.floor(rnd() * 1e6);
  let a = s;
  const again = (): number => ((a = (a * 16807) % 2147483647 || 1) / 2147483647);
  let b = s;
  const same = (): number => ((b = (b * 16807) % 2147483647 || 1) / 2147483647);
  lumpPath(ctx, x, y + r * 0.12, r, again);
  ctx.fillStyle = css(darken(col.shell, 0.25), 0.85);
  ctx.fill();
  lumpPath(ctx, x, y, r, same);
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, 0, x, y, r * 1.1);
  g.addColorStop(0, css(lighten(col.body, 0.3)));
  g.addColorStop(0.6, css(col.body));
  g.addColorStop(1, css(darken(col.body, 0.22)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.strokeStyle = css(darken(col.shell, 0.1), 0.7);
  ctx.stroke();
}

/** Бугристая корка Налёта поверх тела: бугры с бликом сверху и тенью снизу, гуще на верхней половине. */
function plaqueCrust(ctx: Ctx, r: number, col: BodyColors): void {
  let seed = 41;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // корка — пласт неровных комьев на верхних двух третях тела; снизу видно гладкое тело
  const spots: [number, number, number][] = [
    [-0.42, -0.42, 0.3], [0.12, -0.58, 0.28], [0.52, -0.3, 0.27], [-0.66, 0.02, 0.22], [-0.16, -0.12, 0.3], [0.36, 0.08, 0.24], [-0.4, 0.36, 0.2], [0.62, 0.32, 0.16],
  ];
  for (const [x, y, s] of spots) lump(ctx, x * r, y * r, s * r, col, rnd);
}

/**
 * Дупла Кариеса (поправка 3.1 сообщения 1 от 2 ноября 2026): несимметрично — все у правого нижнего края тела, на разной высоте, разного размера, без центрального;
 * два — сколами по краю (тёмная выемка через кромку тела). Левая и верхняя части тела чистые.
 */
function cariesCavities(ctx: Ctx, r: number, col: BodyColors): void {
  // [x, y, полуось x, полуось y, поворот] в долях радиуса; высоты у всех разные
  const pits: [number, number, number, number, number][] = [
    [0.5, -0.24, 0.2, 0.15, 0.5], [0.24, 0.44, 0.13, 0.1, -0.2], [0.68, 0.18, 0.07, 0.06, 0.1], [0.02, 0.7, 0.06, 0.05, 0],
  ];
  for (const [px, py, rx, ry, rot] of pits) {
    ctx.beginPath();
    ctx.ellipse(px * r, py * r, rx * r * 1.2, ry * r * 1.28, rot, 0, Math.PI * 2);
    ctx.fillStyle = css(col.sign, 0.95);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px * r, py * r + ry * r * 0.12, rx * r, ry * r, rot, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(px * r, py * r + ry * r * 0.4, 0, px * r, py * r, rx * r);
    g.addColorStop(0, css(0x0c0603));
    g.addColorStop(1, css(darken(col.shell, 0.2)));
    ctx.fillStyle = g;
    ctx.fill();
  }
  // сколы по краю: неровная тёмная выемка, наполовину за кромкой тела, со светлой кромкой изнутри
  for (const [ang, size] of [[0.42, 0.17], [1.05, 0.11]] as const) {
    const cx = Math.cos(ang) * r * 0.98;
    const cy = Math.sin(ang) * r * 0.98;
    ctx.save();
    circle(ctx, 0, 0, r * 1.02);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const k = size * r * (0.8 + 0.35 * Math.abs(Math.sin(a * 2.3 + ang)));
      const x = cx + Math.cos(a) * k;
      const y = cy + Math.sin(a) * k * 0.85;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = css(0x120a05);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.03);
    ctx.strokeStyle = css(col.sign, 0.9);
    ctx.stroke();
    ctx.restore();
  }
}

export type Ch2Body = 'film' | 'tartar' | 'caries' | 'shadow';

/** Тело главы 2 на холсте (центр — 0, 0): для листа образцов (`ch2BodyImage`) и для картинки тела вида в игре (`styleBodyKey`, вид «Плёнка»). */
export function drawCh2Body(ctx: Ctx, d: number, which: Ch2Body, r: number, sw: number): void {
  const col = CH2_COLORS[which];
  ctx.lineJoin = 'round';
  if (which !== 'shadow') filmSkirt(ctx, r, which === 'film' ? col : { ...col, sign: which === 'tartar' ? col.sign : 0x9a7a52 });
  const soft = which === 'film' || which === 'shadow';
  roundBody(ctx, d, r, sw, col, soft, which === 'tartar'); // блик-точки нет у Плёнки, Тени и Кариеса: светлая точка рядом с тёмным читается как глаз
  if (which === 'film') filmSheen(ctx, r);
  if (which === 'tartar') plaqueCrust(ctx, r, col);
  if (which === 'shadow') {
    // знак скрытной: бледный пунктирный ободок внутри
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.strokeStyle = css(col.sign, 0.75);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, a, a + 0.38);
      ctx.stroke();
    }
  }
  if (which === 'caries') cariesCavities(ctx, r, col);
}

/** Рамка тела радиуса r с запасом под юбку и тень. */
function bodyBox(r: number): ArtBox {
  return squareBox(r * 1.3 + 14);
}

/**
 * Картинка тела главы 2: вид (`film`), мини-босс Зубной камень (`tartar`), босс Кариес (`caries`), мини-босс Тень (`shadow`: тело скрытной своим цветом, без юбки, со знаком вида —
 * пунктирным ободком внутри); sw — толщина оболочки (полная прочность — r × 0,22, 1 HP — r × 0,08).
 */
export function ch2BodyImage(scene: Phaser.Scene, which: Ch2Body, r: number, sw = r * 0.22): Phaser.GameObjects.Image {
  const box = bodyBox(r);
  const key = bakeCanvasArt(scene, `ch2-${which}-${r}-${Math.round(sw)}`, box, (ctx, d) => drawCh2Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Дымный рваный ореол мини-босса «Тень» (под телом скрытной): клочья дыма по кругу с разрывами. */
export function shadowHaloImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.75);
  const key = bakeCanvasArt(scene, `ch2-shadow-halo-${r}`, box, (ctx) => {
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
      if (i % 7 === 3) continue; // разрывы: ореол «рваный»
      const rr = r * (1.12 + rnd() * 0.28);
      const pr = r * (0.22 + rnd() * 0.16);
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      const g = ctx.createRadialGradient(x, y, 0, x, y, pr);
      g.addColorStop(0, css(CH2_COLORS.shadowSmoke, 0.85));
      g.addColorStop(1, css(CH2_COLORS.shadowSmoke, 0));
      ctx.fillStyle = g;
      circle(ctx, x, y, pr);
      ctx.fill();
    }
    ctx.lineWidth = Math.max(1.5, r * 0.035);
    ctx.strokeStyle = css(lighten(CH2_COLORS.shadowTint, 0.2), 0.55);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, a, a + 0.55);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}

/**
 * Плёнка на дорожке: вытянутое полупрозрачное пятно вдоль дорожки (ось x — направление дорожки) длиной len и шириной wid, с глянцевыми волнами внутри.
 * `wide` — плёнка мини-босса Налёт (жёлто-серая, шире и дольше).
 */
export function filmPatchImage(scene: Phaser.Scene, len: number, wid: number, wide = false): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -len / 2 - 6, y: -wid / 2 - 6, w: len + 12, h: wid + 12 };
  const fill = wide ? CH2_COLORS.patchPlaque : CH2_COLORS.patchFilm;
  const edge = wide ? CH2_COLORS.patchPlaqueEdge : CH2_COLORS.patchFilmEdge;
  const key = bakeCanvasArt(scene, `ch2-patch-${wide ? 'w' : 'n'}-${Math.round(len)}-${Math.round(wid)}`, box, (ctx) => {
    const blob = (): void => {
      ctx.beginPath();
      const n = 64;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const wob = 1 + 0.06 * Math.sin(a * 5 + 0.7) + 0.04 * Math.sin(a * 9);
        const x = Math.cos(a) * (len / 2) * wob;
        const y = Math.sin(a) * (wid / 2) * wob;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    blob();
    const g = ctx.createLinearGradient(0, -wid / 2, 0, wid / 2);
    g.addColorStop(0, css(lighten(fill, 0.3), 0.55));
    g.addColorStop(1, css(fill, 0.38));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = css(edge, 0.9);
    ctx.stroke();
    ctx.save();
    blob();
    ctx.clip();
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      const y0 = k * wid * 0.24;
      for (let i = 0; i <= 24; i++) {
        const x = -len / 2 + (i / 24) * len;
        const y = y0 + Math.sin((i / 24) * Math.PI * 4 + k) * wid * 0.05;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = k === 0 ? 2.4 : 1.6;
      ctx.strokeStyle = `rgba(255,255,255,${k === 0 ? 0.6 : 0.4})`;
      ctx.stroke();
    }
    ctx.restore();
  });
  return artImage(scene, key, box);
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Клетка-основа препятствия (как закрытая клетка карты: тёмная, цвета органа, со скруглением). Ключ картинки с ней содержит орган. */
export function cellBase(ctx: Ctx, size: number): void {
  const look = organPalette();
  rr(ctx, -size / 2, -size / 2, size, size, 12);
  ctx.fillStyle = look.blocked;
  ctx.fill();
  ctx.strokeStyle = look.blockedLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Зуб — непроходимое препятствие на одну клетку: коронка коренного зуба (эмаль, два бугра сверху), десна у основания. size — сторона клетки. */
export function toothImage(scene: Phaser.Scene, size: number): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 4);
  const key = bakeCanvasArt(scene, `ch2-tooth-${currentOrgan()}-${Math.round(size)}`, box, (ctx, d) => {
    cellBase(ctx, size);
    const w = size * 0.74;
    const h = size * 0.7;
    const top = -h / 2 - size * 0.02;
    const crown = (): void => {
      ctx.beginPath();
      ctx.moveTo(-w / 2, top + h * 0.3);
      ctx.quadraticCurveTo(-w / 2, top, -w * 0.25, top + h * 0.02);
      ctx.quadraticCurveTo(0, top + h * 0.2, w * 0.25, top + h * 0.02);
      ctx.quadraticCurveTo(w / 2, top, w / 2, top + h * 0.3);
      ctx.lineTo(w * 0.44, top + h * 0.82);
      ctx.quadraticCurveTo(w * 0.4, top + h, w * 0.18, top + h);
      ctx.lineTo(-w * 0.18, top + h);
      ctx.quadraticCurveTo(-w * 0.4, top + h, -w * 0.44, top + h * 0.82);
      ctx.closePath();
    };
    // десна под зубом
    ctx.beginPath();
    ctx.ellipse(0, top + h * 0.98, w * 0.56, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = css(CH2_COLORS.gum, 0.95);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.55)';
    ctx.shadowBlur = size * 0.08 * d;
    ctx.shadowOffsetY = size * 0.04 * d;
    crown();
    ctx.fillStyle = css(CH2_COLORS.enamelShade);
    ctx.fill();
    ctx.restore();
    crown();
    const g = ctx.createLinearGradient(-w / 2, top, w / 2, top + h);
    g.addColorStop(0, css(0xffffff));
    g.addColorStop(0.55, css(CH2_COLORS.enamel));
    g.addColorStop(1, css(CH2_COLORS.enamelShade));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = css(CH2_COLORS.enamelLine);
    ctx.stroke();
    // ложбинка между буграми и блик
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = css(CH2_COLORS.enamelLine, 0.55);
    ctx.beginPath();
    ctx.moveTo(0, top + h * 0.2);
    ctx.quadraticCurveTo(w * 0.04, top + h * 0.42, 0, top + h * 0.56);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, top + h * 0.3);
    ctx.quadraticCurveTo(-w * 0.34, top + h * 0.55, -w * 0.26, top + h * 0.72);
    ctx.stroke();
  });
  return artImage(scene, key, box);
}

/**
 * Налёт — разрушаемое препятствие на cells клеток в ряд (2–3): бугристая жёлто-серая корка; stage 0 — целый, 1 — треть разбита (трещины, откололся край),
 * 2 — две трети разбиты (крошится, сквозь корку видны клетки). size — сторона клетки, tile — шаг клеток.
 */
export function plaqueObstacleImage(scene: Phaser.Scene, cells: number, size: number, tile: number, stage: 0 | 1 | 2): Phaser.GameObjects.Image {
  const total = (cells - 1) * tile + size;
  const box: ArtBox = { x: -total / 2 - 6, y: -size / 2 - 6, w: total + 12, h: size + 12 };
  const key = bakeCanvasArt(scene, `ch2-plaque-${currentOrgan()}-${cells}-${Math.round(size)}-${stage}`, box, (ctx, d) => {
    for (let i = 0; i < cells; i++) {
      ctx.save();
      ctx.translate(-total / 2 + size / 2 + i * tile, 0);
      cellBase(ctx, size);
      ctx.restore();
    }
    let seed = 99;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const col = CH2_COLORS.plaque;
    // корка — неровные комья в пределах клеток (2 ряда по ширине клетки), гуще в середине
    const lumps: [number, number, number][] = [];
    const nx = cells * 3;
    const span = total - size * 0.2;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < 3; j++) {
        const x = -span / 2 + (i + 0.5 + (rnd() - 0.5) * 0.4) * (span / nx);
        const y = (j - 1) * size * 0.26 + (rnd() - 0.5) * size * 0.08;
        lumps.push([x, y, size * (0.17 + rnd() * 0.06)]);
      }
    }
    const kept = lumps.filter((_, k) => (stage === 0 ? true : stage === 1 ? k % 4 !== 1 && k < lumps.length * 0.8 : k % 3 === 0 || k % 5 === 2));
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.45)';
    ctx.shadowBlur = size * 0.06 * d;
    ctx.shadowOffsetY = size * 0.03 * d;
    for (let i = 0; i < cells; i++) {
      rr(ctx, -total / 2 + i * tile + size * 0.08, -size * 0.42, size * 0.84, size * 0.84, 10);
      ctx.fillStyle = css(darken(col.body, 0.35), stage === 0 ? 0.9 : stage === 1 ? 0.55 : 0.2);
      ctx.fill();
    }
    ctx.restore();
    for (const [x, y, r] of kept) lump(ctx, x, y, r, col, rnd);
    if (stage > 0) {
      // трещины поверх корки
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = css(darken(col.shell, 0.45), 0.9);
      ctx.lineWidth = 2.6;
      const cracks = stage === 1 ? 3 : 5;
      for (let c = 0; c < cracks; c++) {
        let x = -total / 2 + size * 0.3 + (c / Math.max(1, cracks - 1)) * (total - size * 0.6);
        let y = -size * 0.36;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 4; s++) {
          x += (rnd() - 0.5) * size * 0.3;
          y += size * 0.2;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  });
  return artImage(scene, key, box);
}

export type ConditionIcon = 'sweet' | 'nosell' | 'congestion' | 'reserve' | 'swelling' | 'crust' | 'sneeze' | 'breath' | 'acidic' | 'hunger' | 'flora' | 'peristalsis' | 'flush' | 'resistance' | 'filter' | 'dehydration' | 'detox' | 'exacerbation' | 'heat' | 'thrombus' | 'lymphnodes' | 'immune' | 'fragility' | 'fracture' | 'arrhythmia' | 'tachycardia' | 'barrier' | 'migraine';

/** Значок условия уровня (круглая плашка радиуса r): «Сладкое» — конфета в обёртке; «Без продажи» — монета, перечёркнутая красным кругом;
 *  «Заложенность» (глава 3) — ухо, звуковые дуги у него приглушены; «Запас» (глава 3) — три башни-кружка под чертой предела. */
export function conditionIconImage(scene: Phaser.Scene, id: ConditionIcon, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 6);
  const key = bakeCanvasArt(scene, `ch2-cond-${id}-${r}`, box, (ctx, d) => {
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.5)';
    ctx.shadowBlur = r * 0.2 * d;
    ctx.shadowOffsetY = r * 0.08 * d;
    circle(ctx, 0, 0, r);
    ctx.fillStyle = '#1d3a6a';
    ctx.fill();
    ctx.restore();
    const plate = ctx.createLinearGradient(0, -r, 0, r);
    plate.addColorStop(0, '#2f5694');
    plate.addColorStop(1, '#1a3360');
    circle(ctx, 0, 0, r);
    ctx.fillStyle = plate;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.strokeStyle = 'rgba(190,220,255,0.75)';
    ctx.stroke();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (id === 'sweet') {
      const k = r * 0.32;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * k * 0.9, 0);
        ctx.lineTo(s * k * 2.1, -k * 0.75);
        ctx.lineTo(s * k * 1.9, 0);
        ctx.lineTo(s * k * 2.1, k * 0.75);
        ctx.closePath();
        ctx.fillStyle = '#ff9ec4';
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, r * 0.05);
        ctx.strokeStyle = '#a3386a';
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(-k * 0.35, -k * 0.4, 0, 0, 0, k * 1.1);
      g.addColorStop(0, '#ffe0ee');
      g.addColorStop(1, '#ff5f9e');
      circle(ctx, 0, 0, k * 1.05);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.05);
      ctx.strokeStyle = '#a3386a';
      ctx.stroke();
      ctx.save();
      circle(ctx, 0, 0, k * 1.05);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = k * 0.28;
      for (const off of [-0.6, 0.15, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(off * k - k, -k * 1.2);
        ctx.lineTo(off * k + k, k * 1.2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (id === 'congestion') {
      // ухо: завиток раковины и внутренний изгиб, справа — гаснущие дуги «звука», перекрытые слизью
      const k = r * 0.5;
      ctx.lineWidth = Math.max(3, r * 0.13);
      ctx.strokeStyle = '#ffd2b8';
      ctx.beginPath();
      ctx.arc(-k * 0.25, -k * 0.1, k * 0.85, Math.PI * 0.6, Math.PI * 2.15);
      ctx.quadraticCurveTo(-k * 0.05, k * 0.9, -k * 0.55, k * 0.95);
      ctx.stroke();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath();
      ctx.arc(-k * 0.25, -k * 0.1, k * 0.38, Math.PI * 1.0, Math.PI * 2.2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = Math.max(1.5, r * (0.07 - i * 0.015));
        ctx.strokeStyle = `rgba(190,220,255,${0.85 - i * 0.28})`;
        ctx.beginPath();
        ctx.arc(-k * 0.25, -k * 0.1, k * (1.15 + i * 0.28), -Math.PI * 0.28, Math.PI * 0.28);
        ctx.stroke();
      }
      // капля слизи у входа в проход
      circle(ctx, k * 0.15, k * 0.05, k * 0.22);
      ctx.fillStyle = '#b6d43c';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.04);
      ctx.strokeStyle = '#5d7a12';
      ctx.stroke();
    } else if (id === 'reserve') {
      // три башни-кружка под чертой предела
      const k = r * 0.2;
      for (const x of [-k * 2.2, 0, k * 2.2]) {
        const g = ctx.createRadialGradient(x - k * 0.3, k * 0.5 - k * 0.35, 0, x, k * 0.5, k);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, '#8fb6e8');
        circle(ctx, x, k * 0.6, k);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, r * 0.05);
        ctx.strokeStyle = '#2a4a7a';
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(3, r * 0.12);
      ctx.strokeStyle = '#ffcf4a';
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -k * 1.1);
      ctx.lineTo(r * 0.62, -k * 1.1);
      ctx.stroke();
      for (const x of [-r * 0.62, r * 0.62]) {
        ctx.beginPath();
        ctx.moveTo(x, -k * 1.9);
        ctx.lineTo(x, -k * 0.3);
        ctx.stroke();
      }
    } else if (id === 'swelling') {
      // отёк: вздутый розовый бугор на коже и стрелка вверх (постройка дороже, награда больше)
      const k = r * 0.5;
      ctx.beginPath();
      ctx.moveTo(-k * 1.25, k * 0.75);
      ctx.bezierCurveTo(-k * 1.1, -k * 0.55, k * 0.2, -k * 0.75, k * 0.45, k * 0.75);
      ctx.closePath();
      const g = ctx.createRadialGradient(-k * 0.6, -k * 0.1, 0, -k * 0.4, k * 0.3, k * 1.2);
      g.addColorStop(0, '#ffd9cf');
      g.addColorStop(1, '#e8837a');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#9c3a36';
      ctx.stroke();
      ctx.strokeStyle = '#ffe08a';
      ctx.fillStyle = '#ffe08a';
      ctx.lineWidth = Math.max(2.5, r * 0.11);
      ctx.beginPath();
      ctx.moveTo(k * 0.95, k * 0.8);
      ctx.lineTo(k * 0.95, -k * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k * 0.95, -k * 0.95);
      ctx.lineTo(k * 1.4, -k * 0.3);
      ctx.lineTo(k * 0.5, -k * 0.3);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'crust') {
      // корка: бурая шестигранная пластина с трещинами (броня бактерий больше)
      const k = r * 0.58;
      ctx.beginPath();
      for (let a = 0; a < 6; a++) ctx.lineTo(Math.cos(Math.PI / 6 + (a * Math.PI) / 3) * k, Math.sin(Math.PI / 6 + (a * Math.PI) / 3) * k);
      ctx.closePath();
      const g = ctx.createLinearGradient(-k, -k, k, k);
      g.addColorStop(0, '#d8a36a');
      g.addColorStop(1, '#7a4a22');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#3e2410';
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(-k * 0.5, -k * 0.55);
      ctx.lineTo(-k * 0.1, -k * 0.05);
      ctx.lineTo(-k * 0.35, k * 0.45);
      ctx.moveTo(-k * 0.1, -k * 0.05);
      ctx.lineTo(k * 0.5, k * 0.1);
      ctx.stroke();
    } else if (id === 'sneeze') {
      // чих: облачко брызг слева и три линии порыва влево (бактерий сдувает вперёд, к организму)
      const k = r * 0.5;
      ctx.fillStyle = '#e6f6ff';
      for (const [x, y, s] of [[k * 0.55, -k * 0.2, 0.5], [k * 0.95, k * 0.15, 0.42], [k * 0.4, k * 0.35, 0.4], [k * 0.95, -k * 0.45, 0.32]] as [number, number, number][]) {
        circle(ctx, x, y, k * s);
        ctx.fill();
      }
      ctx.strokeStyle = '#e6f6ff';
      ctx.lineWidth = Math.max(2.2, r * 0.09);
      for (const [y, len] of [[-k * 0.5, 0.9], [0, 1.25], [k * 0.5, 0.9]] as [number, number][]) {
        ctx.beginPath();
        ctx.moveTo(-k * 0.05, y);
        ctx.lineTo(-k * (0.05 + len), y);
        ctx.stroke();
      }
      ctx.fillStyle = '#7fd0ff';
      for (const [x, y] of [[-k * 1.35, -k * 0.25], [-k * 1.1, k * 0.75], [-k * 1.45, k * 0.3]] as [number, number][]) {
        circle(ctx, x, y, k * 0.12);
        ctx.fill();
      }
    } else if (id === 'breath') {
      // глубокий вдох: два лёгких (розовые доли по бокам трахеи) и «×2» снизу (каждая 10-я волна вдвое больше)
      const k = r * 0.5;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sgn * k * 0.18, -k * 0.6);
        ctx.bezierCurveTo(sgn * k * 1.25, -k * 1.0, sgn * k * 1.35, k * 0.55, sgn * k * 0.95, k * 0.7);
        ctx.bezierCurveTo(sgn * k * 0.55, k * 0.8, sgn * k * 0.18, k * 0.5, sgn * k * 0.18, -k * 0.6);
        const g = ctx.createLinearGradient(0, -k, 0, k);
        g.addColorStop(0, '#ffc9d2');
        g.addColorStop(1, '#e06a82');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, r * 0.06);
        ctx.strokeStyle = '#8c2a40';
        ctx.stroke();
      }
      ctx.strokeStyle = '#e6f6ff';
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, -k * 1.15);
      ctx.lineTo(0, -k * 0.2);
      ctx.stroke();
      ctx.fillStyle = '#ffe08a';
      ctx.font = `bold ${Math.round(r * 0.5)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2', 0, k * 1.2);
    } else if (id === 'acidic') {
      // кислая среда: жёлто-зелёная капля кислоты сверху и короткая лужа снизу, перечёркнутая пополам (лужи вдвое короче)
      const k = r * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, -k * 1.2);
      ctx.bezierCurveTo(k * 0.75, -k * 0.35, k * 0.6, k * 0.25, 0, k * 0.28);
      ctx.bezierCurveTo(-k * 0.6, k * 0.25, -k * 0.75, -k * 0.35, 0, -k * 1.2);
      const g = ctx.createLinearGradient(0, -k * 1.2, 0, k * 0.3);
      g.addColorStop(0, '#f4ff9a');
      g.addColorStop(1, '#b8d82a');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#4e6a08';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-k * 0.45, k * 0.85, k * 0.5, k * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9f43';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(k * 0.45, k * 0.85, k * 0.5, k * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,159,67,0.3)';
      ctx.fill();
      ctx.setLineDash([k * 0.18, k * 0.14]);
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = 'rgba(255,184,102,0.9)';
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (id === 'flora') {
      // флора: три мелкие палочки-бактерии кишечника и росток (полезная микрофлора)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      for (const [x, y, a] of [[-0.55, 0.35, 0.5], [0.05, 0.6, -0.3], [0.6, 0.3, 0.9]] as [number, number, number][]) {
        ctx.save();
        ctx.translate(x * k, y * k);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, k * 0.16, k * 0.38, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffb4c4';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, r * 0.05);
        ctx.strokeStyle = '#8c3a4c';
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(0, k * 0.15);
      ctx.quadraticCurveTo(-k * 0.05, -k * 0.5, k * 0.05, -k * 0.95);
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.strokeStyle = '#5fbf5a';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(k * 0.32, -k * 0.65, k * 0.3, k * 0.14, -0.6, 0, Math.PI * 2);
      ctx.ellipse(-k * 0.28, -k * 0.35, k * 0.26, k * 0.12, 0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#8fe07a';
      ctx.fill();
    } else if (id === 'flush') {
      // промывание: три плотные пачки кружков-бактерий, подгоняемые волной воды (волны выходят пачками)
      const k = r * 0.5;
      for (const gx of [-0.75, 0.05, 0.85]) {
        for (const [dx, dy] of [[-0.14, -0.12], [0.14, -0.1], [0, 0.14]] as [number, number][]) {
          circle(ctx, (gx + dx) * k, (dy - 0.2) * k, k * 0.15);
          ctx.fillStyle = '#ffbf4a';
          ctx.fill();
          ctx.lineWidth = Math.max(1, r * 0.04);
          ctx.strokeStyle = '#8a5410';
          ctx.stroke();
        }
      }
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const x = -k * 1.15 + (i / 24) * k * 2.3;
        const y = k * 0.55 + Math.sin((i / 24) * Math.PI * 4) * k * 0.13;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.strokeStyle = '#7fd3ff';
      ctx.stroke();
    } else if (id === 'resistance') {
      // резистентность: капсула Антибиотика, от которой отскакивает щит (башня бьёт вдвое слабее)
      const k = r * 0.5;
      ctx.save();
      ctx.translate(-k * 0.35, k * 0.1);
      ctx.rotate(-0.6);
      ctx.beginPath();
      ctx.roundRect(-k * 0.28, -k * 0.7, k * 0.56, k * 1.4, k * 0.28);
      ctx.fillStyle = '#f4f7fb';
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-k * 0.28, -k * 0.7, k * 0.56, k * 0.7, [k * 0.28, k * 0.28, 0, 0]);
      ctx.fillStyle = '#e8574a';
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-k * 0.28, -k * 0.7, k * 0.56, k * 1.4, k * 0.28);
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#5b2a26';
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(k * 0.55, -k * 0.75);
      ctx.quadraticCurveTo(k * 1.05, -k * 0.65, k * 1.05, -k * 0.3);
      ctx.quadraticCurveTo(k * 1.05, k * 0.35, k * 0.55, k * 0.7);
      ctx.quadraticCurveTo(k * 0.05, k * 0.35, k * 0.05, -k * 0.3);
      ctx.quadraticCurveTo(k * 0.05, -k * 0.65, k * 0.55, -k * 0.75);
      ctx.closePath();
      ctx.fillStyle = 'rgba(164,96,158,0.9)';
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#f2c7ec';
      ctx.stroke();
    } else if (id === 'filter') {
      // фильтр: воронка-сито; мелкие кружки (рой, споры) проходят сквозь, крупная бактерия задержана сверху
      const k = r * 0.5;
      ctx.beginPath();
      ctx.moveTo(-k * 0.95, -k * 0.2);
      ctx.lineTo(k * 0.95, -k * 0.2);
      ctx.lineTo(k * 0.2, k * 0.55);
      ctx.lineTo(-k * 0.2, k * 0.55);
      ctx.closePath();
      ctx.fillStyle = '#d99aa0';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#5c2a30';
      ctx.stroke();
      for (const x of [-0.55, -0.2, 0.15, 0.5]) {
        circle(ctx, x * k, k * 0.05, k * 0.07);
        ctx.fillStyle = '#5c2a30';
        ctx.fill();
      }
      circle(ctx, k * 0.05, -k * 0.6, k * 0.32);
      ctx.fillStyle = '#9fd36a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#2f5a1a';
      ctx.stroke();
      for (const [x, y] of [[-0.1, 0.8], [0.15, 0.95]] as [number, number][]) {
        circle(ctx, x * k, y * k, k * 0.1);
        ctx.fillStyle = '#ffd27a';
        ctx.fill();
      }
    } else if (id === 'dehydration') {
      // обезвоживание: капля, наполовину пустая, и стрелка часов (паузы между волнами короче)
      const k = r * 0.5;
      const drop = (): void => {
        ctx.beginPath();
        ctx.moveTo(-k * 0.25, -k * 0.95);
        ctx.quadraticCurveTo(k * 0.35, -k * 0.2, k * 0.35, k * 0.25);
        ctx.arc(-k * 0.25, k * 0.25, k * 0.6, 0, Math.PI);
        ctx.quadraticCurveTo(-k * 0.85, -k * 0.2, -k * 0.25, -k * 0.95);
        ctx.closePath();
      };
      drop();
      ctx.fillStyle = 'rgba(127,211,255,0.18)';
      ctx.fill();
      ctx.save();
      drop();
      ctx.clip();
      ctx.fillStyle = '#7fd3ff';
      ctx.fillRect(-k, k * 0.3, k * 2, k);
      ctx.restore();
      drop();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#2a6fa0';
      ctx.stroke();
      circle(ctx, k * 0.62, -k * 0.45, k * 0.36);
      ctx.fillStyle = '#f4f7fb';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#4a5a78';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k * 0.62, -k * 0.45);
      ctx.lineTo(k * 0.62, -k * 0.7);
      ctx.moveTo(k * 0.62, -k * 0.45);
      ctx.lineTo(k * 0.8, -k * 0.38);
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (id === 'detox') {
      // детокс: капсула Антибиотика (яд сильнее) и зелёный крест лечения рядом (бактерии лечатся)
      const k = r * 0.5;
      ctx.save();
      ctx.translate(-k * 0.3, k * 0.1);
      ctx.rotate(-0.7);
      ctx.beginPath();
      ctx.roundRect(-k * 0.75, -k * 0.3, k * 1.5, k * 0.6, k * 0.3);
      ctx.fillStyle = '#f4f7fb';
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-k * 0.75, -k * 0.3, k * 1.5, k * 0.6, k * 0.3);
      ctx.clip();
      ctx.fillStyle = '#7ad04a';
      ctx.fillRect(0, -k * 0.3, k * 0.75, k * 0.6);
      ctx.restore();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#2f4a6a';
      ctx.beginPath();
      ctx.roundRect(-k * 0.75, -k * 0.3, k * 1.5, k * 0.6, k * 0.3);
      ctx.stroke();
      ctx.restore();
      // яд вдвое: две капли под капсулой
      for (const [x, y] of [[-k * 0.75, k * 0.72], [-k * 0.35, k * 0.85]] as [number, number][]) {
        ctx.beginPath();
        ctx.moveTo(x, y - k * 0.22);
        ctx.quadraticCurveTo(x + k * 0.14, y, x, y + k * 0.08);
        ctx.quadraticCurveTo(x - k * 0.14, y, x, y - k * 0.22);
        ctx.fillStyle = '#9be36a';
        ctx.fill();
      }
      // крест лечения
      const cx = k * 0.6;
      const cy = -k * 0.45;
      const a = k * 0.16;
      const b = k * 0.42;
      ctx.beginPath();
      ctx.rect(cx - a, cy - b, a * 2, b * 2);
      ctx.rect(cx - b, cy - a, b * 2, a * 2);
      ctx.fillStyle = '#ff8a8a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#7a2030';
      ctx.stroke();
    } else if (id === 'heat') {
      // жар: градусник со столбиком до верха и три волны тепла справа (бактерии и башни быстрее)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-k * 0.55, -k * 0.85);
      ctx.lineTo(-k * 0.55, k * 0.35);
      ctx.lineWidth = Math.max(5, r * 0.26);
      ctx.strokeStyle = '#7a1e0a';
      ctx.stroke();
      ctx.lineWidth = Math.max(3.5, r * 0.18);
      ctx.strokeStyle = '#f4f0ea';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-k * 0.55, k * 0.55, k * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4a3a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#7a1e0a';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-k * 0.55, k * 0.4);
      ctx.lineTo(-k * 0.55, -k * 0.75);
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.strokeStyle = '#ff4a3a';
      ctx.stroke();
      for (const dy of [-0.55, -0.05, 0.45]) {
        ctx.beginPath();
        ctx.moveTo(k * 0.1, dy * k);
        ctx.bezierCurveTo(k * 0.35, (dy - 0.2) * k, k * 0.6, (dy + 0.2) * k, k * 0.95, dy * k);
        ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.strokeStyle = '#ffb070';
        ctx.stroke();
      }
    } else if (id === 'thrombus') {
      // тромб: развилка, одна ветка перекрыта красным сгустком, по сгустку — бледные нити
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-k * 0.95, 0);
      ctx.lineTo(-k * 0.2, 0);
      ctx.lineTo(k * 0.85, -k * 0.6);
      ctx.moveTo(-k * 0.2, 0);
      ctx.lineTo(k * 0.85, k * 0.6);
      ctx.lineWidth = Math.max(4, r * 0.22);
      ctx.strokeStyle = '#e7909f';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(k * 0.45, k * 0.37, k * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#a01c2c';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#4a0810';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k * 0.2, k * 0.2);
      ctx.lineTo(k * 0.7, k * 0.55);
      ctx.moveTo(k * 0.2, k * 0.55);
      ctx.lineTo(k * 0.7, k * 0.2);
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#f4d8dc';
      ctx.stroke();
    } else if (id === 'lymphnodes') {
      // лимфоузлы: три узла на протоке, средний — с короной-зубцами (мини-боссы прочнее)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-k * 0.95, k * 0.45);
      ctx.lineTo(0, k * 0.05);
      ctx.lineTo(k * 0.95, k * 0.45);
      ctx.lineWidth = Math.max(3, r * 0.12);
      ctx.strokeStyle = '#8fa35a';
      ctx.stroke();
      for (const [x, y, q] of [[-0.85, 0.45, 0.28], [0.85, 0.45, 0.28], [0, 0.1, 0.5]] as [number, number, number][]) {
        ctx.beginPath();
        ctx.arc(x * k, y * k, q * k, 0, Math.PI * 2);
        ctx.fillStyle = '#d3e49c';
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, r * 0.06);
        ctx.strokeStyle = '#3f4f1c';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-k * 0.45, -k * 0.4);
      ctx.lineTo(-k * 0.5, -k * 0.95);
      ctx.lineTo(-k * 0.2, -k * 0.68);
      ctx.lineTo(0, -k * 1.02);
      ctx.lineTo(k * 0.2, -k * 0.68);
      ctx.lineTo(k * 0.5, -k * 0.95);
      ctx.lineTo(k * 0.45, -k * 0.4);
      ctx.closePath();
      ctx.fillStyle = '#ffd35a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#6a4a08';
      ctx.stroke();
    } else if (id === 'immune') {
      // иммунный ответ: щит с крестом (жизней больше) и монета с минусом (монет меньше)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-k * 0.95, -k * 0.75);
      ctx.quadraticCurveTo(-k * 0.25, -k * 1.05, k * 0.45, -k * 0.75);
      ctx.lineTo(k * 0.4, k * 0.05);
      ctx.quadraticCurveTo(k * 0.25, k * 0.6, -k * 0.25, k * 0.95);
      ctx.quadraticCurveTo(-k * 0.75, k * 0.6, -k * 0.9, k * 0.05);
      ctx.closePath();
      ctx.fillStyle = '#5fd08a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.strokeStyle = '#0f4a2a';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-k * 0.25, -k * 0.5);
      ctx.lineTo(-k * 0.25, k * 0.35);
      ctx.moveTo(-k * 0.65, -k * 0.08);
      ctx.lineTo(k * 0.15, -k * 0.08);
      ctx.lineWidth = Math.max(2.4, r * 0.12);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(k * 0.62, k * 0.55, k * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd35a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#7a5208';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k * 0.44, k * 0.55);
      ctx.lineTo(k * 0.8, k * 0.55);
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.stroke();
    } else if (id === 'fragility') {
      // ломкость: снежинка (Холод держит дольше) и стрелка вперёд (бактерии быстрее)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.strokeStyle = '#bfeaff';
      ctx.save();
      ctx.translate(-k * 0.2, -k * 0.2);
      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-k * 0.85, 0);
        ctx.lineTo(k * 0.85, 0);
        for (const e of [-1, 1]) {
          ctx.moveTo(e * k * 0.8, -k * 0.24);
          ctx.lineTo(e * k * 0.52, 0);
          ctx.lineTo(e * k * 0.8, k * 0.24);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-k * 0.35, k * 0.92);
      ctx.lineTo(k * 0.95, k * 0.92);
      ctx.moveTo(k * 0.58, k * 0.58);
      ctx.lineTo(k * 0.95, k * 0.92);
      ctx.lineTo(k * 0.58, k * 1.26);
      ctx.lineWidth = Math.max(2.4, r * 0.11);
      ctx.strokeStyle = '#ffb45a';
      ctx.stroke();
    } else if (id === 'fracture') {
      // перелом: сломанная кость и половина монеты (стартовых монет вдвое меньше)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.save();
      ctx.translate(-k * 0.05, -k * 0.3);
      ctx.rotate(-0.5);
      for (const e of [-1, 1]) {
        ctx.save();
        ctx.scale(e, 1);
        ctx.rotate(0.16);
        ctx.beginPath();
        ctx.moveTo(k * 0.14, -k * 0.2);
        ctx.lineTo(k * 0.78, -k * 0.2);
        ctx.arc(k * 0.98, -k * 0.24, k * 0.25, Math.PI * 0.95, Math.PI * 2.3);
        ctx.arc(k * 0.98, k * 0.24, k * 0.25, -Math.PI * 0.3, Math.PI * 1.05);
        ctx.lineTo(k * 0.2, k * 0.2);
        ctx.lineTo(k * 0.32, 0);
        ctx.closePath();
        ctx.fillStyle = '#f5ecd2';
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, r * 0.05);
        ctx.strokeStyle = '#6a5a38';
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(k * 0.3, k * 0.8, k * 0.46, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
      ctx.fillStyle = '#ffd35a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.05);
      ctx.strokeStyle = '#7a5208';
      ctx.stroke();
    } else if (id === 'arrhythmia' || id === 'tachycardia') {
      // аритмия: сердце и кривая с неровными промежутками; тахикардия: сердце, частая кривая и монета (бактерии быстрее, монет больше)
      const k = r * 0.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, k * 0.55);
      ctx.bezierCurveTo(-k * 1.35, -k * 0.3, -k * 0.75, -k * 1.35, 0, -k * 0.62);
      ctx.bezierCurveTo(k * 0.75, -k * 1.35, k * 1.35, -k * 0.3, 0, k * 0.55);
      ctx.closePath();
      ctx.fillStyle = '#ff4d6d';
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.05);
      ctx.strokeStyle = '#6a0c20';
      ctx.stroke();
      const beats = id === 'arrhythmia' ? [-0.95, -0.55, 0.75] : [-1, -0.6, -0.2, 0.2];
      const y = k * 0.86;
      ctx.beginPath();
      ctx.moveTo(-k * 1.4, y);
      for (const b of beats) {
        ctx.lineTo(b * k - k * 0.12, y);
        ctx.lineTo(b * k, y - k * 0.5);
        ctx.lineTo(b * k + k * 0.12, y + k * 0.28);
        ctx.lineTo(b * k + k * 0.2, y);
      }
      ctx.lineTo(id === 'arrhythmia' ? k * 1.4 : k * 0.6, y);
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      if (id === 'tachycardia') {
        circle(ctx, k * 0.98, k * 0.72, k * 0.4);
        ctx.fillStyle = '#ffd35a';
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, r * 0.05);
        ctx.strokeStyle = '#7a5208';
        ctx.stroke();
      }
    } else if (id === 'barrier') {
      // барьер: снаряд слева упирается в стенку из клеток, за стенкой — ослабленный след
      const k = r * 0.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const [y, shift] of [[-0.95, 0], [-0.32, 0.16], [0.31, 0], [0.94, 0.16]]) {
        ctx.beginPath();
        ctx.roundRect(k * (0.02 + shift - 0.16), k * (y - 0.27), k * 0.56, k * 0.54, k * 0.14);
        ctx.fillStyle = '#e0a8c4';
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, r * 0.05);
        ctx.strokeStyle = '#5c2c52';
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-k * 1.4, 0);
      ctx.lineTo(-k * 0.4, 0);
      ctx.moveTo(-k * 0.72, -k * 0.32);
      ctx.lineTo(-k * 0.38, 0);
      ctx.lineTo(-k * 0.72, k * 0.32);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.4, r * 0.05);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(k * 0.85, 0);
      ctx.lineTo(k * 1.35, 0);
      ctx.stroke();
    } else if (id === 'migraine') {
      // мигрень: башня-кружок под жёлтой молнией
      const k = r * 0.5;
      ctx.lineJoin = 'round';
      circle(ctx, 0, k * 0.55, k * 0.72);
      ctx.fillStyle = '#8c98b0';
      ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.05);
      ctx.strokeStyle = '#2a3142';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k * 0.34, -k * 1.4);
      ctx.lineTo(-k * 0.5, -k * 0.2);
      ctx.lineTo(-k * 0.04, -k * 0.2);
      ctx.lineTo(-k * 0.3, k * 0.86);
      ctx.lineTo(k * 0.56, -k * 0.5);
      ctx.lineTo(k * 0.08, -k * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#ffd35a';
      ctx.fill();
      ctx.strokeStyle = '#7a5208';
      ctx.stroke();
    } else if (id === 'exacerbation') {
      // обострение: две стрелки вперёд (волны чаще) и язычок пламени над ними
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const dx of [-0.45, 0.2]) {
        ctx.beginPath();
        ctx.moveTo((dx - 0.25) * k, k * 0.05);
        ctx.lineTo((dx + 0.25) * k, k * 0.45);
        ctx.lineTo((dx - 0.25) * k, k * 0.85);
        ctx.lineWidth = Math.max(2.5, r * 0.12);
        ctx.strokeStyle = '#ffb070';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(k * 0.1, -k * 0.95);
      ctx.quadraticCurveTo(k * 0.55, -k * 0.45, k * 0.3, -k * 0.1);
      ctx.quadraticCurveTo(k * 0.05, -k * 0.02, -k * 0.2, -k * 0.1);
      ctx.quadraticCurveTo(-k * 0.45, -k * 0.4, -k * 0.15, -k * 0.65);
      ctx.quadraticCurveTo(-k * 0.05, -k * 0.45, k * 0.02, -k * 0.5);
      ctx.quadraticCurveTo(-k * 0.05, -k * 0.75, k * 0.1, -k * 0.95);
      ctx.closePath();
      ctx.fillStyle = '#ff6a3a';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.strokeStyle = '#7a1e0a';
      ctx.stroke();
    } else if (id === 'peristalsis') {
      // перистальтика: волнистая стенка и стрелка вперёд (бактерии быстрее)
      const k = r * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const x = -k * 1.1 + (i / 24) * k * 2.2;
        const y = -k * 0.45 + Math.sin((i / 24) * Math.PI * 3) * k * 0.22;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.strokeStyle = '#e7909f';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k * 1.0, k * 0.45);
      ctx.lineTo(-k * 0.9, k * 0.45);
      ctx.moveTo(-k * 0.5, k * 0.15);
      ctx.lineTo(-k * 0.95, k * 0.45);
      ctx.lineTo(-k * 0.5, k * 0.75);
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.strokeStyle = '#ffd36b';
      ctx.stroke();
    } else if (id === 'hunger') {
      // голод: пустая миска и монета над ней со стрелкой вниз (награда меньше)
      const k = r * 0.5;
      ctx.beginPath();
      ctx.moveTo(-k * 1.15, k * 0.25);
      ctx.quadraticCurveTo(0, k * 1.55, k * 1.15, k * 0.25);
      ctx.closePath();
      ctx.fillStyle = '#e6f6ff';
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#7d8ca3';
      ctx.stroke();
      const cg = ctx.createRadialGradient(-k * 0.15, -k * 0.75, 0, 0, -k * 0.6, k * 0.45);
      cg.addColorStop(0, '#fff3a8');
      cg.addColorStop(1, '#d9a520');
      circle(ctx, 0, -k * 0.6, k * 0.42);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = '#7a5600';
      ctx.stroke();
      ctx.strokeStyle = '#ff6a6a';
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(k * 0.85, -k * 1.0);
      ctx.lineTo(k * 0.85, -k * 0.15);
      ctx.moveTo(k * 0.6, -k * 0.4);
      ctx.lineTo(k * 0.85, -k * 0.12);
      ctx.lineTo(k * 1.1, -k * 0.4);
      ctx.stroke();
    } else {
      const k = r * 0.5;
      const g = ctx.createRadialGradient(-k * 0.3, -k * 0.35, 0, 0, 0, k);
      g.addColorStop(0, '#fff3a8');
      g.addColorStop(0.6, '#f2c230');
      g.addColorStop(1, '#b8860b');
      circle(ctx, 0, 0, k);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.strokeStyle = '#7a5600';
      ctx.stroke();
      circle(ctx, 0, 0, k * 0.68);
      ctx.lineWidth = Math.max(1.2, r * 0.04);
      ctx.strokeStyle = 'rgba(122,86,0,0.7)';
      ctx.stroke();
      // красный круг с чертой «нельзя»
      ctx.lineWidth = Math.max(3, r * 0.13);
      ctx.strokeStyle = '#ff4a4a';
      circle(ctx, 0, 0, r * 0.74);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.52);
      ctx.lineTo(r * 0.52, r * 0.52);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}
