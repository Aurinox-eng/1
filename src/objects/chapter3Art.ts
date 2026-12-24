import Phaser from 'phaser';
import { artImage, bakeCanvasArt, dusky, squareBox, type ArtBox } from '../art';
import { cellBase, circle, css, darken, lighten, roundBody, rr, type BodyColors } from './chapter2Art';

/**
 * Рисунки главы 3 «Ухо» (план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4, 5; `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4; состав — `docs/chapter3-build-2026-12-05.md`):
 * вид «Плевун», мини-боссы «Живучий» (Регенератор) и «Мортира» (Плевун), финальный босс «Отит», препятствия «хрящ» и «пробка», комок слизи и слизь на башне.
 * Стиль пилота (вариант Б): объём, мягкая тень, свет сверху слева, без глаз и черт лица — только знаки вида. Рисуется стандартным Canvas 2D один раз в картинку (bakeCanvasArt).
 */

type Ctx = CanvasRenderingContext2D;

/**
 * Плевун — оливковый с бледным горловым мешком спереди (снизу слева) и каплями у мешка; Мортира — тёмно-оливковая с раздутым мешком;
 * Живучий — изумрудный с двумя стрелками-кольцами; Отит — воспалённо-красный с жёлтыми гнойными пятнами, стрелкой-кольцом и мешком.
 */
export const CH3_COLORS = {
  spitter: { body: 0xa9b84c, shell: 0x66761f, sign: 0xeef4b0 } as BodyColors,
  mortar: { body: 0x8c9a2e, shell: 0x4c5714, sign: 0xe0ea8c } as BodyColors,
  hardy: { body: 0x2fd08a, shell: 0x0f7a4a, sign: 0xd6ffec } as BodyColors,
  otitis: { body: 0xd8694a, shell: 0x6e1e12, sign: 0xffd45e } as BodyColors,
  /** Слизь плевка: комок и пятна на башне. */
  slime: 0xb6d43c,
  slimeDark: 0x5d7a12,
  /** Пробка (ушная сера) и капсула ДНК в ней. */
  wax: 0xd99a3a,
  waxDark: 0x7a4a14,
  waxLight: 0xffd894,
  capsule: 0x6fe0ff,
  /** Хрящ: светлый голубовато-белый, волокна. */
  cartilage: 0xdbe6ef,
  cartilageShade: 0x9fb4c8,
  cartilageLine: 0x667f98,
};

/** Радиус вида «Плевун», пикселей мира (как у Плёнки: средний вид). Мини-босс и босс крупнее в `bossRules.scale` раз. */
export const SPITTER_RADIUS = 26;

/** Горловой мешок спереди-снизу (слева внизу: бактерии идут к организму влево): бледный полупрозрачный пузырь, выходящий за край тела; size — во сколько раз он крупнее обычного. */
function throatSac(ctx: Ctx, r: number, col: BodyColors, size: number): void {
  const cx = -r * 0.5;
  const cy = r * 0.42;
  const rx = r * 0.46 * size;
  const ry = r * 0.36 * size;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.5, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.4, 0, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, css(lighten(col.sign, 0.4), 0.95));
  g.addColorStop(1, css(col.sign, 0.75));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.6, r * 0.06);
  ctx.strokeStyle = css(darken(col.shell, 0.3), 0.85);
  ctx.stroke();
  // блик мешка (без складок: дуги складок читались как губы — лиц нет ни у кого, решение 26 октября 2026, сообщение 4)
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.3, cy - ry * 0.35, rx * 0.28, ry * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = css(0xffffff, 0.45);
  ctx.fill();
  ctx.restore();
}

/** Капли слизи у мешка (n штук): знак плевка. */
function slimeDrops(ctx: Ctx, r: number, n: number): void {
  const spots: [number, number, number][] = [[-1.08, 0.78, 0.13], [-1.2, 0.36, 0.09], [-0.86, 1.08, 0.08]];
  for (const [x, y, s] of spots.slice(0, n)) {
    ctx.beginPath();
    ctx.arc(x * r, y * r, s * r, 0, Math.PI * 2);
    ctx.fillStyle = css(CH3_COLORS.slime, 0.95);
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.strokeStyle = css(CH3_COLORS.slimeDark, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc((x - s * 0.3) * r, (y - s * 0.35) * r, s * r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  }
}

/** Стрелка-кольцо (знак Регенератора): дуга почти в полный круг радиуса rad со стрелкой на конце, от угла a0. */
function arrowRing(ctx: Ctx, rad: number, a0: number, width: number, color: string): void {
  const a1 = a0 + Math.PI * 1.45;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, rad, a0, a1);
  ctx.stroke();
  const tx = Math.cos(a1) * rad;
  const ty = Math.sin(a1) * rad;
  const dir = a1 + Math.PI / 2;
  const h = width * 2.1;
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(dir) * h, ty + Math.sin(dir) * h);
  ctx.lineTo(tx + Math.cos(dir + 2.4) * h * 0.95, ty + Math.sin(dir + 2.4) * h * 0.95);
  ctx.lineTo(tx + Math.cos(dir - 2.4) * h * 0.95, ty + Math.sin(dir - 2.4) * h * 0.95);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Гнойные пятна Отита: жёлтые бугорки с бликом. */
function pustules(ctx: Ctx, r: number, col: BodyColors): void {
  const spots: [number, number, number][] = [[0.3, -0.36, 0.17], [0.46, 0.22, 0.13], [-0.1, 0.5, 0.11], [-0.42, -0.2, 0.1]];
  for (const [x, y, s] of spots) {
    ctx.beginPath();
    ctx.arc(x * r, y * r, s * r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient((x - s * 0.3) * r, (y - s * 0.3) * r, 0, x * r, y * r, s * r);
    g.addColorStop(0, css(lighten(col.sign, 0.5)));
    g.addColorStop(1, css(col.sign));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.strokeStyle = css(darken(col.sign, 0.45), 0.9);
    ctx.stroke();
  }
}

export type Ch3Body = 'spitter' | 'mortar' | 'hardy' | 'otitis';

/** Тело главы 3 на холсте (центр — 0, 0): для листа образцов (`ch3BodyImage`) и для картинки тела в игре (вид «Плевун» — `styleBodyKey`, боссы — `styleCh3BossKey`). */
export function drawCh3Body(ctx: Ctx, d: number, which: Ch3Body, r: number, sw: number): void {
  const col = CH3_COLORS[which];
  ctx.lineJoin = 'round';
  roundBody(ctx, d, r, sw, col, false, false);
  if (which === 'spitter' || which === 'mortar') {
    throatSac(ctx, r, col, which === 'mortar' ? 1.55 : 1);
    slimeDrops(ctx, r, which === 'mortar' ? 3 : 2);
    return;
  }
  if (which === 'hardy') {
    arrowRing(ctx, r * 0.58, -Math.PI * 0.9, Math.max(2.4, r * 0.1), css(col.sign, 0.95));
    arrowRing(ctx, r * 0.32, Math.PI * 0.1, Math.max(2, r * 0.08), css(col.sign, 0.9));
    return;
  }
  pustules(ctx, r, col);
  arrowRing(ctx, r * 0.72, -Math.PI * 0.6, Math.max(2, r * 0.07), css(lighten(col.body, 0.55), 0.85));
  throatSac(ctx, r, { ...col, sign: lighten(col.body, 0.45) }, 0.85);
}

/** Рамка тела радиуса r с запасом под мешок, капли и тень. */
function bodyBox(r: number): ArtBox {
  return squareBox(r * 1.35 + 14);
}

/** Картинка тела главы 3: вид (`spitter`), мини-боссы Мортира (`mortar`) и Живучий (`hardy`), босс Отит (`otitis`); sw — толщина оболочки. */
export function ch3BodyImage(scene: Phaser.Scene, which: Ch3Body, r: number, sw = r * 0.22): Phaser.GameObjects.Image {
  const box = bodyBox(r);
  const key = bakeCanvasArt(scene, `ch3-${which}-${r}-${Math.round(sw)}`, box, (ctx, d) => drawCh3Body(ctx, d, which, r, sw));
  return artImage(scene, key, box);
}

/** Хрящ — непроходимое препятствие на одну клетку: светлая упругая пластина в форме завитка уха с волокнами. size — сторона клетки. */
export function cartilageImage(scene: Phaser.Scene, size: number, base = true): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 4);
  const key = bakeCanvasArt(scene, `ch3-cartilage-${Math.round(size)}${base ? '' : '-n'}`, box, dusky((ctx, d) => {
    if (base) cellBase(ctx, size);
    const R = size * 0.36;
    const shape = (): void => {
      // завиток: толстая дуга (как край ушной раковины)
      ctx.beginPath();
      ctx.arc(0, 0, R, Math.PI * 0.75, Math.PI * 2.35);
      ctx.arc(R * 0.12, R * 0.1, R * 0.48, Math.PI * 2.35, Math.PI * 0.75, true);
      ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.55)';
    ctx.shadowBlur = size * 0.08 * d;
    ctx.shadowOffsetY = size * 0.04 * d;
    shape();
    ctx.fillStyle = css(CH3_COLORS.cartilageShade);
    ctx.fill();
    ctx.restore();
    shape();
    const g = ctx.createLinearGradient(-R, -R, R, R);
    g.addColorStop(0, css(0xffffff));
    g.addColorStop(0.5, css(CH3_COLORS.cartilage));
    g.addColorStop(1, css(CH3_COLORS.cartilageShade));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = css(CH3_COLORS.cartilageLine);
    ctx.stroke();
    // волокна вдоль завитка
    ctx.save();
    shape();
    ctx.clip();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = css(CH3_COLORS.cartilageLine, 0.45);
    for (const k of [0.62, 0.74, 0.86]) {
      ctx.beginPath();
      ctx.arc(R * 0.06 * (1 - k), R * 0.05 * (1 - k), R * k, Math.PI * 0.8, Math.PI * 2.3);
      ctx.stroke();
    }
    ctx.restore();
    // блик
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.86, Math.PI * 1.05, Math.PI * 1.35);
    ctx.stroke();
  }));
  return artImage(scene, key, box);
}

/**
 * Пробка (ушная сера) на дорожке: бугристый янтарный ком поперёк ветки; stage 0 — целая, 1 — треть разбита (трещины), 2 — две трети (крошится, сколы);
 * capsule — внутри просвечивает капсула ДНК (редкая). size — поперечник пробки, пикселей.
 */
export function plugImage(scene: Phaser.Scene, size: number, stage: 0 | 1 | 2, capsule: boolean): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 10);
  const key = bakeCanvasArt(scene, `ch3-plug-${Math.round(size)}-${stage}-${capsule ? 1 : 0}`, box, dusky((ctx, d) => {
    const R = size / 2;
    let seed = 11 + stage * 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const lumps: [number, number, number][] = [[0, 0, 0.78], [-0.42, -0.3, 0.42], [0.4, -0.32, 0.4], [0.44, 0.34, 0.4], [-0.4, 0.36, 0.42], [0, -0.55, 0.34], [0, 0.56, 0.34]];
    const outline = (): void => {
      ctx.beginPath();
      for (const [x, y, s] of lumps) {
        ctx.moveTo(x * R + s * R, y * R);
        ctx.arc(x * R, y * R, s * R, 0, Math.PI * 2);
      }
    };
    ctx.save();
    ctx.shadowColor = 'rgba(4,8,22,0.55)';
    ctx.shadowBlur = R * 0.25 * d;
    ctx.shadowOffsetY = R * 0.1 * d;
    outline();
    ctx.fillStyle = css(CH3_COLORS.waxDark);
    ctx.fill();
    ctx.restore();
    for (const [x, y, s] of lumps) {
      const g = ctx.createRadialGradient((x - s * 0.35) * R, (y - s * 0.4) * R, 0, x * R, y * R, s * R);
      g.addColorStop(0, css(CH3_COLORS.waxLight));
      g.addColorStop(0.55, css(CH3_COLORS.wax));
      g.addColorStop(1, css(darken(CH3_COLORS.wax, 0.3)));
      circle(ctx, x * R, y * R, s * R * 0.96);
      ctx.fillStyle = g;
      ctx.fill();
    }
    outline();
    ctx.lineWidth = Math.max(2, R * 0.05);
    ctx.strokeStyle = css(CH3_COLORS.waxDark, 0.9);
    ctx.stroke();
    if (capsule) {
      // капсула ДНК: голубая продолговатая, внутри — двойная спираль
      ctx.save();
      ctx.rotate(-0.5);
      ctx.shadowColor = css(CH3_COLORS.capsule, 0.9);
      ctx.shadowBlur = R * 0.3 * d;
      rr(ctx, -R * 0.34, -R * 0.14, R * 0.68, R * 0.28, R * 0.14);
      ctx.fillStyle = css(CH3_COLORS.capsule, 0.9);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(-0.5);
      ctx.lineWidth = Math.max(1.4, R * 0.035);
      ctx.strokeStyle = 'rgba(10,60,90,0.9)';
      for (const ph of [0, Math.PI]) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const x = -R * 0.28 + (i / 20) * R * 0.56;
          const y = Math.sin((i / 20) * Math.PI * 3 + ph) * R * 0.07;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    // трещины и сколы по стадиям
    if (stage > 0) {
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, R * 0.05);
      ctx.strokeStyle = css(darken(CH3_COLORS.waxDark, 0.3), 0.95);
      const cracks = stage === 1 ? 3 : 6;
      for (let i = 0; i < cracks; i++) {
        const a = rnd() * Math.PI * 2;
        let x = Math.cos(a) * R * 0.95;
        let y = Math.sin(a) * R * 0.95;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 3; k++) {
          x *= 0.62;
          y *= 0.62;
          x += (rnd() - 0.5) * R * 0.2;
          y += (rnd() - 0.5) * R * 0.2;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (stage === 2) {
        for (let i = 0; i < 5; i++) {
          const a = rnd() * Math.PI * 2;
          circle(ctx, Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, R * (0.06 + rnd() * 0.06));
          ctx.fillStyle = css(CH3_COLORS.wax, 0.9);
          ctx.fill();
        }
      }
    }
    // блик
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-R * 0.3, -R * 0.38, R * 0.2, R * 0.1, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }));
  return artImage(scene, key, box);
}

/** Комок слизи в полёте (плевок): капля радиуса r со светлым бликом. */
export function spitBlobImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 4);
  const key = bakeCanvasArt(scene, `ch3-spit-${r}`, box, (ctx) => {
    circle(ctx, 0, 0, r);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 0, 0, 0, r);
    g.addColorStop(0, css(lighten(CH3_COLORS.slime, 0.45)));
    g.addColorStop(1, css(CH3_COLORS.slime));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.strokeStyle = css(CH3_COLORS.slimeDark);
    ctx.stroke();
    circle(ctx, -r * 0.32, -r * 0.34, r * 0.26);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fill();
  });
  return artImage(scene, key, box);
}

/** Слизь на башне (дальность снижена плевком): потёки и капли по краю основания башни радиуса r. */
export function slimeMarkImage(scene: Phaser.Scene, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r * 1.25 + 6);
  const key = bakeCanvasArt(scene, `ch3-slimemark-${r}`, box, (ctx) => {
    ctx.lineCap = 'round';
    // кольцо потёков по краю
    ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.strokeStyle = css(CH3_COLORS.slime, 0.85);
    for (const [a0, a1] of [[-2.6, -1.4], [-0.9, 0.2], [0.7, 1.6], [2.0, 2.9]]) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.98, a0, a1);
      ctx.stroke();
    }
    // потёки вниз и капли
    for (const [a, len] of [[0.5, 0.42], [1.3, 0.3], [2.3, 0.36]]) {
      const x = Math.cos(a) * r * 0.98;
      const y = Math.sin(a) * r * 0.98;
      ctx.lineWidth = Math.max(2.5, r * 0.1);
      ctx.strokeStyle = css(CH3_COLORS.slime, 0.85);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + r * len);
      ctx.stroke();
      circle(ctx, x, y + r * len, r * 0.09);
      ctx.fillStyle = css(CH3_COLORS.slime, 0.95);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = css(CH3_COLORS.slimeDark, 0.9);
      ctx.stroke();
    }
  });
  return artImage(scene, key, box);
}

/** Клетка у закрытой ветки (под постройку — после того, как пробка разбита): как закрытая клетка карты — тёмная со штриховкой. size — сторона клетки. */
export function lockedCellImage(scene: Phaser.Scene, size: number, shade?: string): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 2);
  const key = bakeCanvasArt(scene, `ch3-locked-${Math.round(size)}${shade ? `-${shade}` : ''}`, box, (ctx) => {
    rr(ctx, -size / 2, -size / 2, size, size, shade ? 26 : 12);
    ctx.fillStyle = shade ? `rgba(${shade},0.62)` : '#0d1830';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = shade ? 'rgba(255,255,255,0.13)' : 'rgba(70,105,165,0.22)';
    ctx.lineWidth = 3;
    for (let k = -size; k < size * 2; k += 16) {
      ctx.beginPath();
      ctx.moveTo(-size / 2 + k, -size / 2);
      ctx.lineTo(-size / 2 + k - size, size / 2);
      ctx.stroke();
    }
    ctx.restore();
    rr(ctx, -size / 2, -size / 2, size, size, shade ? 26 : 12);
    ctx.strokeStyle = shade ? 'rgba(255,255,255,0.2)' : 'rgba(40,70,125,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  return artImage(scene, key, box);
}
