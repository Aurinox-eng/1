import { css, hex, mix, ramp, TAU, type Ctx, type Rgb } from './organs/kit';

/**
 * Рисунки «Выбора уровня»: прозрачное тело, как на рентгеновском снимке, и органы глав. Орган нарисован в квадрате −50…50 вокруг нуля: одна и та же картинка стоит и в кружке органа,
 * и в теле. Всё рисуется один раз в картинку. Лица у тела нет.
 */

const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [16, 6, 24];

export type OrganId = 'throat' | 'mouth' | 'ear' | 'skin' | 'lungs' | 'stomach' | 'intestine' | 'bladder' | 'kidney' | 'liver' | 'blood' | 'lymph' | 'bones' | 'heart' | 'brain';

/** Плоть органа: тёмный контур, объём (свет слева сверху), светлая кромка. */
function flesh(ctx: Ctx, path: () => void, tone: string, edge = 7): void {
  const c = hex(tone);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = css(mix(c, INK, 0.78));
  ctx.lineWidth = edge;
  ctx.stroke();
  const g = ctx.createRadialGradient(-20, -26, 4, -4, -4, 74);
  g.addColorStop(0, css(mix(c, WHITE, 0.42)));
  g.addColorStop(0.45, css(c));
  g.addColorStop(1, css(mix(c, INK, 0.42)));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.translate(2.4, 2.8);
  path();
  ctx.strokeStyle = css(WHITE, 0.34);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}
/** Линия поверх органа: борозда, сосуд, складка. */
function vein(ctx: Ctx, path: () => void, color: string, w: number): void {
  ctx.beginPath();
  path();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
/** Трубка: контур, тело и блик вдоль. */
function tube(ctx: Ctx, path: () => void, tone: string, w: number): void {
  const c = hex(tone);
  vein(ctx, path, css(mix(c, INK, 0.78)), w + 6);
  vein(ctx, path, css(c), w);
  ctx.save();
  ctx.translate(-w * 0.16, -w * 0.16);
  vein(ctx, path, css(mix(c, WHITE, 0.5), 0.75), w * 0.26);
  ctx.restore();
}
const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0): void => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, a, 0, TAU);
};

export const ORGAN_ART: Record<OrganId, (ctx: Ctx) => void> = {
  // гортань и трахея с хрящевыми кольцами
  throat(ctx) {
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-30, -46);
      ctx.bezierCurveTo(-34, -22, -22, -14, -17, -2);
      ctx.lineTo(-16, 48);
      ctx.lineTo(16, 48);
      ctx.lineTo(17, -2);
      ctx.bezierCurveTo(22, -14, 34, -22, 30, -46);
      ctx.bezierCurveTo(14, -36, -14, -36, -30, -46);
      ctx.closePath();
    }, '#f07a86');
    ctx.fillStyle = css(hex('#5c1024'));
    oval(ctx, 0, -22, 10, 13);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const y = 5 + i * 10;
      vein(ctx, () => { ctx.moveTo(-13, y); ctx.quadraticCurveTo(0, y + 6, 13, y); }, css(hex('#ffe4e0')), 5);
    }
  },
  // коренной зуб
  mouth(ctx) {
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-36, -20);
      ctx.bezierCurveTo(-40, -48, -12, -46, 0, -36);
      ctx.bezierCurveTo(12, -46, 40, -48, 36, -20);
      ctx.bezierCurveTo(35, 0, 26, 8, 26, 28);
      ctx.bezierCurveTo(25, 52, 10, 50, 8, 28);
      ctx.bezierCurveTo(6, 12, -6, 12, -8, 28);
      ctx.bezierCurveTo(-10, 50, -25, 52, -26, 28);
      ctx.bezierCurveTo(-26, 8, -35, 0, -36, -20);
      ctx.closePath();
    }, '#eef3ff');
    vein(ctx, () => { ctx.moveTo(-22, -24); ctx.quadraticCurveTo(-8, -14, 0, -22); ctx.quadraticCurveTo(8, -14, 22, -24); }, css(hex('#93a7d6'), 0.8), 4);
  },
  // ушная раковина
  ear(ctx) {
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-22, -18);
      ctx.bezierCurveTo(-22, -52, 34, -56, 36, -14);
      ctx.bezierCurveTo(37, 12, 14, 16, 12, 34);
      ctx.bezierCurveTo(10, 52, -16, 50, -16, 32);
      ctx.bezierCurveTo(-16, 18, -24, 8, -22, -18);
      ctx.closePath();
    }, '#f2b48c');
    vein(ctx, () => { ctx.moveTo(-10, -20); ctx.bezierCurveTo(-8, -40, 24, -40, 23, -14); ctx.bezierCurveTo(22, 4, 6, 6, 3, 20); }, css(hex('#8a4a30'), 0.85), 5);
    ctx.fillStyle = css(hex('#4c1e14'));
    oval(ctx, 1, -8, 8, 11, 0.3);
    ctx.fill();
  },
  // срез кожи: роговой слой с волосом, дерма, жир
  skin(ctx) {
    const wave = (y: number): void => {
      ctx.moveTo(-44, y);
      ctx.bezierCurveTo(-26, y - 8, -14, y + 7, 0, y);
      ctx.bezierCurveTo(14, y - 7, 28, y + 7, 44, y);
    };
    vein(ctx, () => { ctx.moveTo(-16, 4); ctx.bezierCurveTo(-20, -20, -14, -36, -2, -50); }, css(hex('#3a1c10')), 5);
    vein(ctx, () => { ctx.moveTo(20, 4); ctx.bezierCurveTo(18, -16, 26, -30, 36, -40); }, css(hex('#3a1c10')), 5);
    flesh(ctx, () => { ctx.beginPath(); ctx.roundRect(-44, -22, 88, 68, 12); }, '#f08a94');
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-42, -20, 84, 64, 10);
    ctx.clip();
    ctx.beginPath();
    wave(-4);
    ctx.lineTo(44, -30);
    ctx.lineTo(-44, -30);
    ctx.closePath();
    ctx.fillStyle = css(hex('#ffd9b0'));
    ctx.fill();
    vein(ctx, () => wave(-4), css(hex('#a8505c'), 0.9), 3.5);
    ctx.beginPath();
    wave(24);
    ctx.lineTo(44, 60);
    ctx.lineTo(-44, 60);
    ctx.closePath();
    ctx.fillStyle = css(hex('#ffce54'));
    ctx.fill();
    for (const [x, y, r] of [[-32, 36, 9], [-14, 34, 8], [3, 37, 9], [20, 33, 8], [36, 37, 9]] as const) {
      oval(ctx, x, y, r, r * 0.9);
      ctx.strokeStyle = css(hex('#c98a10'), 0.8);
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    vein(ctx, () => { ctx.moveTo(-40, 14); ctx.bezierCurveTo(-20, 6, 0, 20, 40, 9); }, css(hex('#c01f3c')), 4);
    ctx.restore();
  },
  // две доли и бронхи
  lungs(ctx) {
    const lobe = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(8 * k, -18);
      ctx.bezierCurveTo(10 * k, -44, 26 * k, -50, 38 * k, -24);
      ctx.bezierCurveTo(50 * k, 2, 52 * k, 34, 44 * k, 42);
      ctx.bezierCurveTo(34 * k, 48, 16 * k, 38, 10 * k, 26);
      ctx.bezierCurveTo(5 * k, 14, 8 * k, 0, 8 * k, -18);
      ctx.closePath();
    };
    flesh(ctx, () => lobe(-1), '#f58ea0');
    flesh(ctx, () => lobe(1), '#f58ea0');
    for (const k of [-1, 1]) vein(ctx, () => {
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(12 * k, -14, 22 * k, 0);
      ctx.lineTo(34 * k, 24);
      ctx.moveTo(22 * k, 0);
      ctx.lineTo(20 * k, 22);
      ctx.moveTo(16 * k, -9);
      ctx.lineTo(30 * k, -16);
    }, css(hex('#ffe3e6'), 0.85), 4);
    tube(ctx, () => { ctx.moveTo(0, -52); ctx.lineTo(0, -26); }, '#ffd3cf', 9);
  },
  stomach(ctx) {
    tube(ctx, () => { ctx.moveTo(2, -52); ctx.quadraticCurveTo(2, -36, 12, -28); }, '#e8607c', 10);
    tube(ctx, () => { ctx.moveTo(-28, 26); ctx.quadraticCurveTo(-46, 24, -46, 46); }, '#e8607c', 10);
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(4, -30);
      ctx.bezierCurveTo(14, -50, 48, -46, 48, -12);
      ctx.bezierCurveTo(48, 26, 16, 50, -20, 42);
      ctx.bezierCurveTo(-36, 38, -38, 18, -24, 16);
      ctx.bezierCurveTo(-4, 14, 6, 6, 4, -30);
      ctx.closePath();
    }, '#ff7f96');
    vein(ctx, () => { ctx.moveTo(24, -30); ctx.bezierCurveTo(26, 0, 14, 22, -14, 28); }, css(hex('#a02646'), 0.6), 4);
    vein(ctx, () => { ctx.moveTo(36, -20); ctx.bezierCurveTo(36, 10, 20, 32, -4, 36); }, css(hex('#a02646'), 0.45), 3.5);
  },
  // толстая кишка рамкой, внутри петли тонкой
  intestine(ctx) {
    const small = (): void => {
      ctx.moveTo(-22, -16);
      ctx.bezierCurveTo(-6, -28, 6, -6, 22, -16);
      ctx.bezierCurveTo(32, -4, 10, 0, -4, 0);
      ctx.bezierCurveTo(-30, 0, -26, 14, -8, 13);
      ctx.bezierCurveTo(8, 12, 26, 8, 22, 20);
      ctx.bezierCurveTo(16, 32, -6, 22, -14, 30);
    };
    tube(ctx, small, '#ffa58c', 11);
    const large = (): void => {
      ctx.moveTo(-36, 34);
      ctx.bezierCurveTo(-46, 10, -44, -14, -38, -32);
      ctx.bezierCurveTo(-18, -42, 18, -42, 38, -32);
      ctx.bezierCurveTo(46, -10, 46, 16, 34, 34);
      ctx.bezierCurveTo(24, 46, 6, 36, 2, 48);
    };
    tube(ctx, large, '#d9586a', 14);
    ctx.save();
    ctx.setLineDash([2.5, 10]);
    vein(ctx, large, css(hex('#7a1c34'), 0.7), 13);
    ctx.restore();
  },
  bladder(ctx) {
    for (const k of [-1, 1]) tube(ctx, () => { ctx.moveTo(34 * k, -50); ctx.quadraticCurveTo(36 * k, -26, 22 * k, -14); }, '#f0b860', 6);
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.bezierCurveTo(34, -30, 46, -4, 36, 16);
      ctx.bezierCurveTo(28, 32, 10, 32, 7, 48);
      ctx.lineTo(-7, 48);
      ctx.bezierCurveTo(-10, 32, -28, 32, -36, 16);
      ctx.bezierCurveTo(-46, -4, -34, -30, 0, -26);
      ctx.closePath();
    }, '#4fb8dc');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 21, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = css(hex('#ffd84a'), 0.92);
    ctx.beginPath();
    ctx.moveTo(-40, 4);
    ctx.quadraticCurveTo(-16, -6, 0, 2);
    ctx.quadraticCurveTo(18, 10, 40, 0);
    ctx.lineTo(40, 40);
    ctx.lineTo(-40, 40);
    ctx.fill();
    ctx.restore();
  },
  kidney(ctx) {
    for (const k of [-1, 1]) {
      tube(ctx, () => { ctx.moveTo(14 * k, -2); ctx.quadraticCurveTo(4 * k, 12, 8 * k, 50); }, '#f3c25c', 5);
      flesh(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(18 * k, -44);
        ctx.bezierCurveTo(50 * k, -48, 54 * k, 30, 22 * k, 34);
        ctx.bezierCurveTo(8 * k, 35, 6 * k, 18, 14 * k, 8);
        ctx.bezierCurveTo(20 * k, 0, 20 * k, -8, 12 * k, -16);
        ctx.bezierCurveTo(4 * k, -26, 6 * k, -42, 18 * k, -44);
        ctx.closePath();
      }, '#c24a52');
      vein(ctx, () => { ctx.moveTo(20 * k, -6); ctx.lineTo(31 * k, -20); ctx.moveTo(20 * k, -4); ctx.lineTo(35 * k, -4); ctx.moveTo(20 * k, -2); ctx.lineTo(30 * k, 14); }, css(hex('#ffc9a8'), 0.8), 3.5);
    }
  },
  liver(ctx) {
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-50, -2);
      ctx.bezierCurveTo(-50, -34, -10, -38, 18, -32);
      ctx.bezierCurveTo(40, -28, 54, -20, 50, -10);
      ctx.bezierCurveTo(42, 4, 22, 8, 8, 18);
      ctx.bezierCurveTo(-8, 30, -26, 40, -40, 30);
      ctx.bezierCurveTo(-50, 22, -50, 10, -50, -2);
      ctx.closePath();
    }, '#a8452e');
    vein(ctx, () => { ctx.moveTo(10, -32); ctx.quadraticCurveTo(4, -8, 8, 14); }, css(hex('#5a1a10'), 0.75), 4);
    flesh(ctx, () => oval(ctx, -8, 24, 7, 13, 0.5), '#58b848', 5);
  },
  // капля крови с эритроцитами
  blood(ctx) {
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, -50);
      ctx.bezierCurveTo(8, -26, 36, -6, 36, 16);
      ctx.arc(0, 16, 36, 0, Math.PI);
      ctx.bezierCurveTo(-36, -6, -8, -26, 0, -50);
      ctx.closePath();
    }, '#e8283e');
    for (const [x, y, r, a] of [[-14, 18, 12, 0.3], [13, 28, 11, -0.4], [8, 2, 9, 0.8]] as const) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      oval(ctx, 0, 0, r, r * 0.74);
      ctx.fillStyle = css(hex('#ff8a8a'));
      ctx.fill();
      oval(ctx, 0, 0, r * 0.5, r * 0.32);
      ctx.fillStyle = css(hex('#c0182e'));
      ctx.fill();
      ctx.restore();
    }
  },
  // лимфоузел и сосуды
  lymph(ctx) {
    tube(ctx, () => { ctx.moveTo(-50, -34); ctx.quadraticCurveTo(-24, -34, -14, -12); ctx.moveTo(-50, 26); ctx.quadraticCurveTo(-28, 24, -16, 10); ctx.moveTo(48, -40); ctx.quadraticCurveTo(26, -34, 14, -14); ctx.moveTo(6, 16); ctx.quadraticCurveTo(12, 34, 34, 48); }, '#8fe0b0', 7);
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-8, -30);
      ctx.bezierCurveTo(26, -38, 40, 2, 22, 24);
      ctx.bezierCurveTo(12, 34, 4, 22, -2, 24);
      ctx.bezierCurveTo(-24, 32, -40, -20, -8, -30);
      ctx.closePath();
    }, '#3fbf86');
    for (const [x, y, r] of [[-10, -10, 8], [10, -14, 8], [16, 6, 7], [-6, 10, 6.5]] as const) {
      oval(ctx, x, y, r, r);
      ctx.fillStyle = css(hex('#c9ffe0'), 0.85);
      ctx.fill();
      ctx.strokeStyle = css(hex('#0f5a3c'), 0.8);
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  },
  // сустав: две кости и хрящ
  bones(ctx) {
    const bone = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(-10, 52 * k);
      ctx.bezierCurveTo(-10, 34 * k, -28, 30 * k, -28, 16 * k);
      ctx.bezierCurveTo(-28, 4 * k, -10, 2 * k, 0, 9 * k);
      ctx.bezierCurveTo(10, 2 * k, 28, 4 * k, 28, 16 * k);
      ctx.bezierCurveTo(28, 30 * k, 10, 34 * k, 10, 52 * k);
      ctx.closePath();
    };
    ctx.save();
    ctx.rotate(0.42);
    flesh(ctx, () => bone(-1), '#fbeed2');
    flesh(ctx, () => bone(1), '#fbeed2');
    vein(ctx, () => { ctx.moveTo(-23, -10); ctx.bezierCurveTo(-14, -2, -6, -8, 0, -7); ctx.bezierCurveTo(6, -8, 14, -2, 23, -10); }, css(hex('#7fd0ff')), 6);
    vein(ctx, () => { ctx.moveTo(-23, 10); ctx.bezierCurveTo(-14, 2, -6, 8, 0, 7); ctx.bezierCurveTo(6, 8, 14, 2, 23, 10); }, css(hex('#7fd0ff')), 6);
    ctx.restore();
  },
  heart(ctx) {
    tube(ctx, () => { ctx.moveTo(-22, -10); ctx.lineTo(-24, -48); }, '#4a78e0', 11);
    tube(ctx, () => { ctx.moveTo(-2, -16); ctx.bezierCurveTo(-8, -50, 26, -54, 24, -26); }, '#ff5a5a', 12);
    tube(ctx, () => { ctx.moveTo(8, -14); ctx.quadraticCurveTo(22, -26, 42, -30); }, '#4a78e0', 9);
    flesh(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-30, -14);
      ctx.bezierCurveTo(-14, -30, 4, -20, 10, -20);
      ctx.bezierCurveTo(34, -26, 46, 2, 34, 22);
      ctx.bezierCurveTo(26, 38, 14, 46, 6, 50);
      ctx.bezierCurveTo(-14, 42, -44, 14, -30, -14);
      ctx.closePath();
    }, '#e23348');
    vein(ctx, () => { ctx.moveTo(2, -18); ctx.bezierCurveTo(10, 4, 4, 22, 10, 42); ctx.moveTo(7, 6); ctx.quadraticCurveTo(20, 8, 27, 20); ctx.moveTo(5, 14); ctx.quadraticCurveTo(-8, 14, -14, 24); }, css(hex('#ffd0a0'), 0.75), 3.2);
  },
  brain(ctx) {
    vein(ctx, () => { ctx.moveTo(10, 24); ctx.lineTo(16, 50); }, css(hex('#6a2a4c')), 17);
    vein(ctx, () => { ctx.moveTo(10, 24); ctx.lineTo(16, 48); }, css(hex('#d987a8')), 11);
    flesh(ctx, () => oval(ctx, 26, 26, 19, 13, -0.2), '#c8709a', 6);
    flesh(ctx, () => {
      ctx.beginPath();
      for (let i = 0; i <= 11; i++) {
        const a = (i / 11) * TAU - 2.6;
        const x = Math.cos(a) * 40;
        const y = -8 + Math.sin(a) * 27;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const m = ((i - 0.5) / 11) * TAU - 2.6;
          ctx.quadraticCurveTo(Math.cos(m) * 54, -8 + Math.sin(m) * 39, x, y);
        }
      }
      ctx.closePath();
    }, '#f49ac0');
    vein(ctx, () => {
      ctx.moveTo(-38, -6); ctx.bezierCurveTo(-24, -20, -22, 4, -10, -6); ctx.bezierCurveTo(0, -16, 2, 2, 14, -4); ctx.bezierCurveTo(24, -10, 30, 2, 40, -8);
      ctx.moveTo(-22, -30); ctx.bezierCurveTo(-14, -18, -4, -30, 0, -20); ctx.bezierCurveTo(6, -28, 16, -16, 26, -26);
      ctx.moveTo(-26, 12); ctx.bezierCurveTo(-14, 6, -8, 18, 4, 10); ctx.bezierCurveTo(12, 6, 18, 14, 26, 9);
    }, css(hex('#9c3a6c'), 0.8), 4);
  },
};

// ───────────── тело ─────────────

/**
 * Место органа в теле: точка и масштаб рисунка, `tip` — куда приходит выноска от кружка органа. `hidden` — на теле виден, только когда выбран: зуб, ухо и срез кожи на просвет не видны,
 * а вместе они складывались бы в лицо.
 */
export const ORGAN_SPOT: Record<OrganId, { x: number; y: number; s: number; tip: readonly [number, number]; hidden?: boolean }> = {
  throat: { x: 0, y: 150, s: 0.6, tip: [-10, 146] },
  mouth: { x: 0, y: 92, s: 0.36, tip: [-14, 92], hidden: true },
  ear: { x: -52, y: 68, s: 0.46, tip: [-62, 68], hidden: true },
  skin: { x: -126, y: 262, s: 0.56, tip: [-150, 264], hidden: true },
  lungs: { x: 0, y: 248, s: 1.4, tip: [-46, 262] },
  stomach: { x: 32, y: 344, s: 0.78, tip: [22, 366] },
  intestine: { x: 0, y: 432, s: 1.02, tip: [-38, 436] },
  bladder: { x: 0, y: 500, s: 0.46, tip: [-12, 502] },
  kidney: { x: 0, y: 388, s: 1.06, tip: [40, 382] },
  liver: { x: -24, y: 346, s: 0.92, tip: [14, 336] },
  blood: { x: 0, y: 0, s: 1, tip: [146, 392] },
  lymph: { x: 0, y: 0, s: 1, tip: [92, 226] },
  bones: { x: 0, y: 0, s: 1, tip: [130, 340] },
  heart: { x: 10, y: 262, s: 0.64, tip: [26, 262] },
  brain: { x: 0, y: 46, s: 0.8, tip: [30, 40] },
};
/** Порядок, в котором органы лежат в теле: первые — глубже. */
export const ORGAN_DEPTH: readonly OrganId[] = ['bones', 'lymph', 'blood', 'brain', 'throat', 'kidney', 'lungs', 'heart', 'liver', 'stomach', 'intestine', 'bladder', 'skin', 'ear', 'mouth'];

/** Тело: ширина −BODY.half…BODY.half, высота 0…BODY.h; ниже BODY.fade рисунок тает. */
export const BODY = { half: 176, h: 640, fade: 540 };

function silhouette(ctx: Ctx): void {
  ctx.beginPath();
  const side = (k: number, back: boolean): void => {
    const p: [number, number, number, number, number, number][] = [
      [30, 6, 46, 28, 46, 58], // темя и висок
      [46, 84, 36, 102, 22, 112],
      [22, 128, 22, 138, 26, 146], // шея
      [36, 162, 66, 164, 94, 174], // плечо
      [120, 182, 130, 204, 133, 230],
      [138, 266, 144, 300, 150, 338], // локоть
      [160, 384, 164, 424, 168, 462],
      [176, 486, 174, 518, 160, 524], // кисть
      [146, 526, 143, 510, 143, 494],
      [140, 466, 134, 432, 126, 398],
      [118, 368, 112, 336, 108, 306],
      [104, 280, 102, 262, 98, 250], // подмышка
      [97, 292, 88, 332, 84, 362], // талия
      [82, 394, 98, 424, 104, 460], // бедро
      [110, 510, 104, 580, 98, 660],
    ];
    const leg: [number, number][] = [[24, 660], [2, 520]];
    if (!back) {
      ctx.moveTo(0, 6);
      for (const [a, b, c, d, x, y] of p) ctx.bezierCurveTo(a * k, b, c * k, d, x * k, y);
      ctx.lineTo(leg[0][0] * k, leg[0][1]);
      ctx.quadraticCurveTo(20 * k, 570, leg[1][0] * k, leg[1][1]);
    } else {
      ctx.quadraticCurveTo(20 * k, 570, leg[0][0] * k, leg[0][1]);
      ctx.lineTo(98 * k, 660);
      for (let i = p.length - 1; i >= 0; i--) {
        const [a, b, c, d] = p[i];
        const [x, y] = i > 0 ? [p[i - 1][4], p[i - 1][5]] : [0, 6];
        ctx.bezierCurveTo(c * k, d, a * k, b, x * k, y);
      }
    }
  };
  side(1, false);
  side(-1, true);
  ctx.closePath();
}

/** Кости на просвет: позвоночник, рёбра, ключицы, таз, руки и ноги. */
function skeleton(ctx: Ctx, color: string): void {
  const l = (w: number, path: () => void): void => vein(ctx, path, color, w);
  for (let y = 150; y < 470; y += 15) l(9, () => { ctx.moveTo(-5, y); ctx.lineTo(5, y); });
  for (const k of [-1, 1]) {
    l(7, () => { ctx.moveTo(8 * k, 178); ctx.quadraticCurveTo(50 * k, 166, 94 * k, 186); });
    for (let i = 0; i < 9; i++) {
      const y = 192 + i * 17;
      const w = [46, 60, 69, 75, 78, 79, 77, 72, 62][i];
      l(5, () => { ctx.moveTo(8 * k, y); ctx.bezierCurveTo(w * 0.8 * k, y - 14, (w + 9) * k, y + 10, w * 0.9 * k, y + 30); });
    }
    l(9, () => { ctx.moveTo(106 * k, 204); ctx.lineTo(130 * k, 336); });
    l(6, () => { ctx.moveTo(133 * k, 350); ctx.lineTo(150 * k, 462); ctx.moveTo(141 * k, 346); ctx.lineTo(160 * k, 456); });
    for (let f = 0; f < 4; f++) l(4, () => { ctx.moveTo((149 + f * 4.5) * k, 474); ctx.lineTo((149 + f * 6) * k, 506 - Math.abs(f - 1.5) * 4); });
    l(10, () => { ctx.moveTo(10 * k, 462); ctx.bezierCurveTo(20 * k, 424, 74 * k, 420, 78 * k, 446); ctx.bezierCurveTo(76 * k, 474, 40 * k, 470, 34 * k, 500); ctx.quadraticCurveTo(22 * k, 512, 6 * k, 500); });
    l(12, () => { ctx.moveTo(74 * k, 484); ctx.lineTo(62 * k, 660); });
  }
}

/** Тело на просвет: тёплое свечение по краю, внутри кости. */
export function paintBody(ctx: Ctx): void {
  ctx.save();
  // ореол вокруг тела
  for (let i = 6; i >= 1; i--) {
    silhouette(ctx);
    ctx.lineJoin = 'round';
    ctx.lineWidth = i * 7;
    ctx.strokeStyle = 'rgba(96,150,255,0.05)';
    ctx.stroke();
  }
  silhouette(ctx);
  ctx.fillStyle = ramp(ctx, -120, 0, 120, 640, 'rgba(74,92,190,0.92)', 'rgba(52,52,140,0.92)', 'rgba(38,28,92,0.92)');
  ctx.fill();
  ctx.save();
  ctx.clip();
  skeleton(ctx, 'rgba(176,206,255,0.24)');
  // свет по краю тела: к середине слабее
  for (let i = 1; i <= 8; i++) {
    silhouette(ctx);
    ctx.lineWidth = i * 6;
    ctx.strokeStyle = 'rgba(150,196,255,0.075)';
    ctx.stroke();
  }
  ctx.restore();
  silhouette(ctx);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(196,224,255,0.9)';
  ctx.stroke();
  // ушные раковины выступают за голову
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(49 * k, 66, 7, 14, 0.12 * k, 0, TAU);
    ctx.fillStyle = 'rgba(80,98,198,1)';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  fadeOut(ctx);
}
/** Низ тела тает: ноги ниже бёдер на экран не помещаются. */
function fadeOut(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = ramp(ctx, 0, BODY.fade, 0, BODY.h, 'rgba(0,0,0,0)', 'rgba(0,0,0,1)');
  ctx.fillRect(-BODY.half - 60, BODY.fade, BODY.half * 2 + 120, BODY.h - BODY.fade + 60);
  ctx.restore();
}

export type NetId = 'blood' | 'lymph' | 'bones';
export const isNet = (organ: OrganId): organ is NetId => organ === 'blood' || organ === 'lymph' || organ === 'bones';
/** Кровь, лимфа и кости идут по всему телу: их рисунок — на всё тело. */
export function paintNet(ctx: Ctx, net: NetId): void {
  BODY_NETS[net](ctx);
  fadeOut(ctx);
}
const BODY_NETS: Record<NetId, (ctx: Ctx) => void> = {
  blood(ctx) {
    const run = (k: number, dx: number, color: string, w: number): void => vein(ctx, () => {
      ctx.moveTo(10 + dx, 236);
      ctx.bezierCurveTo(20 * k, 190, 70 * k, 176, (104 + dx) * k, 206);
      ctx.bezierCurveTo((120 + dx) * k, 250, (128 + dx) * k, 300, (136 + dx) * k, 344);
      ctx.bezierCurveTo((144 + dx) * k, 390, (150 + dx) * k, 430, (152 + dx) * k, 480);
      ctx.moveTo(4 + dx, 250);
      ctx.lineTo(4 + dx, 452);
      ctx.bezierCurveTo((10 + dx) * k, 480, (54 + dx) * k, 490, (58 + dx) * k, 560);
      ctx.lineTo((56 + dx) * k, 640);
      ctx.moveTo((8 + dx) * k, 214);
      ctx.lineTo((14 + dx) * k, 120);
    }, color, w);
    for (const k of [-1, 1]) {
      run(k, 0, '#5c0a1c', 9);
      run(k, 0, '#ff4a56', 5.5);
      run(k, 9, '#141c5c', 8);
      run(k, 9, '#5c8cff', 4.5);
    }
  },
  lymph(ctx) {
    for (const k of [-1, 1]) {
      const net = (): void => {
        ctx.moveTo(20 * k, 128);
        ctx.bezierCurveTo(30 * k, 170, 14 * k, 190, 6 * k, 220);
        ctx.lineTo(6 * k, 440);
        ctx.quadraticCurveTo(12 * k, 476, 52 * k, 492);
        ctx.quadraticCurveTo(66 * k, 550, 62 * k, 640);
        ctx.moveTo(14 * k, 200);
        ctx.quadraticCurveTo(60 * k, 200, 92 * k, 226);
        ctx.bezierCurveTo(112 * k, 280, 124 * k, 330, 146 * k, 470);
      };
      vein(ctx, net, '#0c3f2c', 7);
      vein(ctx, net, '#6fe6a8', 3.6);
      for (const [x, y, r] of [[22, 132, 8], [30, 150, 6], [90, 224, 10], [78, 214, 7], [98, 240, 7], [52, 490, 10], [64, 502, 7], [40, 484, 7], [6, 330, 7], [6, 400, 7]] as const) {
        oval(ctx, x * k, y, r, r * 1.2, 0.4 * k);
        ctx.fillStyle = '#0c3f2c';
        ctx.fill();
        oval(ctx, x * k, y, r - 2, r * 1.2 - 2.4, 0.4 * k);
        ctx.fillStyle = '#7ff0b4';
        ctx.fill();
      }
    }
  },
  bones(ctx) {
    skeleton(ctx, '#2a1c3c');
    ctx.save();
    ctx.translate(-0.6, -1);
    skeleton(ctx, 'rgba(255,244,220,0.96)');
    ctx.restore();
  },
};
