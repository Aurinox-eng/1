import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { DYES } from '../dyes';
import { css, mix, ramp, type Ctx, type Rgb } from '../organs/kit';
import { BUTTON, INK, paintCapsule, rgbOf, WHITE } from './skin';

/** Рисунки интерфейса партии: верхняя и нижняя полосы, карточки башен, монета, сердце, плашки. Постоянное рисуется один раз в картинку; на `Graphics` — только то, что меняет размер по ходу партии. */

/** Наклон цвета полос сверху вниз и светлая кромка на границе с картой. */
const BAR: readonly Rgb[] = [[62, 43, 104], [38, 25, 68], [21, 13, 41]];
const RIM: Rgb = [146, 112, 196];
/** Плотность полос: они рисуются на экране один к одному. */
const BAR_DENSITY = 1;

function paintBar(ctx: Ctx, w: number, h: number, rimAtTop: boolean): void {
  ctx.fillStyle = ramp(ctx, 0, 0, 0, h, ...BAR.map((c) => css(c)));
  ctx.fillRect(0, 0, w, h);
  const y = rimAtTop ? 0 : h - 3;
  ctx.fillStyle = css(INK, 0.9);
  ctx.fillRect(0, rimAtTop ? 0 : h - 1, w, 1);
  ctx.fillStyle = css(RIM);
  ctx.fillRect(0, rimAtTop ? y + 1 : y, w, 2);
}

/** Верхняя полоса с тёмными углублениями под волну, монеты и жизни. */
export function topBar(scene: Phaser.Scene, w: number, h: number, wells: readonly { x: number; w: number }[]): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w, h };
  return artImage(scene, bakeCanvasArt(scene, 'panel-top', box, (ctx) => {
    paintBar(ctx, w, h, false);
    for (const well of wells) {
      const r = (h - 12) / 2;
      ctx.beginPath();
      ctx.roundRect(well.x, 5, well.w, h - 12, r);
      ctx.fillStyle = ramp(ctx, 0, 5, 0, h - 7, 'rgba(8,4,18,0.95)', 'rgba(20,12,40,0.9)');
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ramp(ctx, 0, 5, 0, h - 7, 'rgba(0,0,0,0.6)', 'rgba(190,160,240,0.4)');
      ctx.stroke();
    }
  }, BAR_DENSITY), box);
}

/** Нижняя полоса. */
export function bottomBar(scene: Phaser.Scene, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w, h };
  return artImage(scene, bakeCanvasArt(scene, 'panel-bottom', box, (ctx) => paintBar(ctx, w, h, true), BAR_DENSITY), box).setPosition(0, y);
}

/** Кусок нижней полосы поверх списка башен: закрывает карточки за краем окна списка; первые `fade` пикселей проявляются плавно. */
export function barCover(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fade: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w, h };
  return artImage(scene, bakeCanvasArt(scene, `panel-cover-${w}-${fade}`, box, (ctx) => {
    paintBar(ctx, w, h, true);
    if (fade <= 0) return;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = ramp(ctx, 0, 0, fade, 0, 'rgba(0,0,0,0)', 'rgba(0,0,0,1)');
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }, BAR_DENSITY), box).setPosition(x, y);
}

/** Монета радиуса r. */
export function coinImage(scene: Phaser.Scene, x: number, y: number, r: number): Phaser.GameObjects.Image {
  const box = squareBox(r + 3);
  return artImage(scene, bakeCanvasArt(scene, `panel-coin-${r}`, box, (ctx) => {
    const disc = (k: number, fill: string | CanvasGradient): void => {
      ctx.beginPath();
      ctx.arc(0, 0, r * k, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    disc(1.18, css(INK, 0.9));
    disc(1, '#b36a08');
    disc(0.86, ramp(ctx, -r * 0.5, -r, r * 0.5, r, '#fff0a0', '#ffd23c', '#f0a015'));
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.lineWidth = r * 0.17;
    ctx.strokeStyle = 'rgba(160,88,4,0.75)';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.48, r * 0.3, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = css(WHITE, 0.8);
    ctx.fill();
  }), box).setPosition(x, y);
}

/** Сердце жизней: `lost` — жизней не осталось. */
export function heartImage(scene: Phaser.Scene, x: number, y: number, k: number, lost: boolean): Phaser.GameObjects.Image {
  const box = squareBox(k * 21);
  return artImage(scene, bakeCanvasArt(scene, `panel-heart-${k}-${lost}`, box, (ctx) => {
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const px = 16 * Math.sin(a) ** 3 * k;
      const py = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) * k;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6.5 * k;
    ctx.strokeStyle = css(INK, 0.95);
    ctx.stroke();
    ctx.fillStyle = lost ? '#5a4f78' : ramp(ctx, -9 * k, -14 * k, 9 * k, 14 * k, '#ff98a4', '#ff4761', '#b3123c');
    ctx.fill();
    if (lost) return;
    ctx.beginPath();
    ctx.ellipse(-7.5 * k, -7 * k, 3.8 * k, 2.6 * k, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = css(WHITE, 0.8);
    ctx.fill();
  }), box).setPosition(x, y);
}

const rounded = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/** Пластина карточки башни в списке: цвет башни, светлое пятно под рисунком башни, тёмная полоса под цену; `tower` null — закрытая башня. */
export function cardPlate(scene: Phaser.Scene, tower: string | null, w: number, h: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w, h };
  const { base, dark } = tower ? DYES[tower] : { base: [120, 108, 156] as Rgb, dark: [36, 29, 56] as Rgb };
  return artImage(scene, bakeCanvasArt(scene, `panel-card-${tower}`, box, (ctx) => {
    rounded(ctx, 0, 0, w, h, 14);
    ctx.fillStyle = css(INK);
    ctx.fill();
    rounded(ctx, 2, 2, w - 4, h - 4, 12);
    ctx.fillStyle = tower ? ramp(ctx, 0, 0, w * 0.4, h, css(mix(base, WHITE, 0.25)), css(mix(base, dark, 0.35)), css(mix(base, dark, 0.7))) : css(mix(dark, base, 0.3));
    ctx.fill();
    rounded(ctx, 4.5, 4.5, w - 9, h - 9, 10);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = ramp(ctx, 0, 0, 0, h, css(mix(dark, INK, 0.3)), css(mix(dark, base, tower ? 0.16 : 0.06)), css(mix(dark, INK, 0.2)));
    ctx.fillRect(0, 0, w, h);
    if (tower) {
      const spot = ctx.createRadialGradient(w / 2, 43, 4, w / 2, 43, w * 0.46);
      spot.addColorStop(0, css(base, 0.62));
      spot.addColorStop(0.55, css(base, 0.22));
      spot.addColorStop(1, css(base, 0));
      ctx.fillStyle = spot;
      ctx.fillRect(0, 23, w, h - 51);
    }
    ctx.fillStyle = css(INK, 0.55);
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 29, w, 29);
    ctx.restore();
  }), box);
}

/** Золотая рамка выбранной карточки. */
export function cardFrame(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: -8, y: -8, w: w + 16, h: h + 16 };
  return artImage(scene, bakeCanvasArt(scene, 'panel-card-frame', box, (ctx) => {
    for (const [lw, a] of [[12, 0.14], [9, 0.2]] as const) {
      rounded(ctx, 0, 0, w, h, 14);
      ctx.lineWidth = lw;
      ctx.strokeStyle = `rgba(255,204,64,${a})`;
      ctx.stroke();
    }
    rounded(ctx, 1, 1, w - 2, h - 2, 13);
    ctx.lineWidth = 5;
    ctx.strokeStyle = css(INK);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = ramp(ctx, 0, 0, w * 0.5, h, '#fff0a0', '#ffcf33', '#d98a10');
    ctx.stroke();
  }), box);
}

/** Тёмная завеса закрытой карточки: значок башни под ней едва виден. */
export function cardVeil(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Image {
  const box: ArtBox = { x: 0, y: 0, w, h };
  return artImage(scene, bakeCanvasArt(scene, 'panel-card-veil', box, (ctx) => {
    rounded(ctx, 4.5, 24, w - 9, h - 53, 2);
    ctx.fillStyle = 'rgba(20,14,36,0.72)';
    ctx.fill();
  }, 1), box);
}

/** Кнопка поворота луча Шприца: dir −1 — влево, 1 — вправо. */
export function turnImage(scene: Phaser.Scene, size: number, dir: 1 | -1): Phaser.GameObjects.Image {
  const box = squareBox(size / 2 + 8);
  return artImage(scene, bakeCanvasArt(scene, `panel-turn-${dir}`, box, (ctx) => {
    paintCapsule(ctx, size, size, BUTTON.alt, 13);
    ctx.beginPath();
    ctx.moveTo(dir * size * 0.24, -2);
    ctx.lineTo(-dir * size * 0.17, -size * 0.27 - 2);
    ctx.lineTo(-dir * size * 0.17, size * 0.27 - 2);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = css(INK, 0.85);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }), box);
}

const toHex = (c: Rgb): number => (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
const darker = (n: number, k: number): number => toHex(mix(rgbOf(n), INK, k));

/** Выпуклая кнопка на `Graphics` — там, где её размер меняется по ходу партии: тень, донышко, тело, светлая полоса под заголовок и кромка. */
export function drawBlock(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, tone: number, edge: number): void {
  g.fillStyle(0x090614, 0.5).fillRoundedRect(x - 1, y + 2, w + 2, h + 2, r + 1);
  g.fillStyle(darker(tone, 0.62), 1).fillRoundedRect(x, y, w, h, r);
  g.fillStyle(tone, 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 8, r - 2);
  g.fillStyle(0xffffff, 0.14).fillRoundedRect(x + 2, y + 2, w - 4, 31, { tl: r - 2, tr: r - 2, bl: 0, br: 0 });
  g.lineStyle(3, edge, 1).strokeRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, r - 1);
}

/** Пластина на `Graphics`: тёмный контур, тело, светлая кромка. */
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, tone: number, edge: number, alpha = 1): void {
  g.fillStyle(0x090614, 0.85 * alpha).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);
  g.fillStyle(tone, alpha).fillRoundedRect(x, y, w, h, r);
  g.lineStyle(2, edge, 1).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, r - 1);
}

/** Полоса прочности босса на `Graphics`: тёмный жёлоб со светлой кромкой и выпуклая заливка на долю `share`. */
export function drawGauge(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, share: number, tone: number): void {
  drawPanel(g, x - 2, y - 2, w + 4, h + 4, h / 2 + 2, 0x0b0716, 0xb79be0);
  const fw = Math.max(h, w * share);
  if (share <= 0) return;
  g.fillStyle(darker(tone, 0.4), 1).fillRoundedRect(x, y, fw, h, h / 2);
  g.fillStyle(tone, 1).fillRoundedRect(x, y, fw, h - 4, (h - 4) / 2);
  g.fillStyle(0xffffff, 0.35).fillRoundedRect(x + 5, y + 2, Math.max(4, fw - 10), 3, 1.5);
}

/** Тёмная плашка под подсказкой или сообщением. */
export function drawPlate(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, alpha = 0.88): void {
  g.clear();
  drawPanel(g, cx - w / 2, cy - h / 2, w, h, Math.min(h / 2, 28), 0x1d1236, 0x8a66b4, alpha);
}
