import Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';
import { CONFIG } from '../config';
import { Effects, type Burst, type FxArt } from '../effects';
import type { BacteriumKind } from '../objects/Bacterium';
import { settings } from '../settings';
import { COLORS } from '../theme';
import { ADD } from './battleArt';
import { bugGlow } from './bugs';
import { TITLE_FONT, UI_FONT } from './fonts';
import { thinRing, THIN_R, wideRing } from './glow';
import { disc, line } from './pen';
import { paintSpark } from './propArt';
import { DRUG } from './towerSigns';

const NORMAL = Phaser.BlendModes.NORMAL;
/** Радиус точки и круга на картинках; у широкого кольца — радиус линии и с какого радиуса волны оно берётся. */
const DOT_R = 16;
const DISC_R = 64;
const WIDE = { r: 240, from: 90 };
const WHITE = 0xffffff;
const GOLD = 0xffcf7a;

const cubicOut = (p: number): number => 1 - (1 - p) ** 3;
const quadOut = (p: number): number => 1 - (1 - p) ** 2;

/** Луч Шприца: белая нить в тонкой бирюзовой кайме, к дальнему концу гаснет. */
function beamArt(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'flat-beam', { x: 0, y: -14, w: 256, h: 28 }, (c) => {
    const [r, g, b] = [DRUG.syringe >> 16, (DRUG.syringe >> 8) & 255, DRUG.syringe & 255];
    for (const [width, rgb, alpha] of [[16, `${r},${g},${b}`, 0.22], [7, `${r},${g},${b}`, 0.75], [2.6, '255,255,255', 1]] as const) {
      const fade = c.createLinearGradient(0, 0, 256, 0);
      for (const [at, k] of [[0, 1], [0.6, 0.85], [1, 0]]) fade.addColorStop(at, `rgba(${rgb},${alpha * k})`);
      line(c, width, fade, [0, 0], [256, 0]);
    }
  }, 1);
}

function flatArt(scene: Phaser.Scene): FxArt {
  const dot = bakeCanvasArt(scene, 'flat-dot', squareBox(DOT_R + 2), (c) => disc(c, 0, 0, DOT_R, '#ffffff'), 1);
  const wide = bakeCanvasArt(scene, 'flat-disc', squareBox(DISC_R + 2), (c) => disc(c, 0, 0, DISC_R, '#ffffff'), 2);
  return { dot: { key: dot, unit: 1 / DOT_R }, disc: { key: wide, unit: 0.5 / DISC_R }, flash: { key: thinRing(scene), unit: 0.85 / THIN_R }, beam: { key: beamArt(scene), unit: 1 }, font: TITLE_FONT, digits: UI_FONT, glow: true };
}

/** Взрывы, вспышки и волны плоским рисунком: тонкие кольца, ровные капли, цвет — у лекарства или у бактерии. Счётчики и запасы картинок — у основы. */
export class LookEffects extends Effects {
  private readonly thin: string;
  private readonly wide: string;
  private readonly spark: string;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, shake: (ms: number, intensity: number) => void) {
    super(scene, layer, shake, flatArt(scene));
    this.thin = thinRing(scene);
    this.wide = wideRing(scene);
    this.spark = bakeCanvasArt(scene, 'flat-spark', { x: -32, y: -5, w: 64, h: 10 }, paintSpark, 2);
  }

  protected override burstColor(kind: BacteriumKind): number {
    return bugGlow(this.scene, kind) ?? COLORS.kinds[kind].body;
  }

  /** Гибель: тело раздувается и гаснет, от него расходится тонкое кольцо и летят капли цвета бактерии. */
  override burst(x: number, y: number, kind: BacteriumKind, of?: Burst): void {
    super.burst(x, y, kind, of);
    const color = this.burstColor(kind);
    const r = of?.radius ?? 28;
    if (of?.body) {
      const { key, frame, originX, originY, scale, rotation } = of.body;
      this.spawnFx(key, ADD, WHITE, x, y, x, y, scale, scale * 1.35, 0.8, 200, quadOut).setFrame(frame, false, false).setOrigin(originX, originY).setRotation(rotation);
    }
    this.pulse(x, y, r * 0.6, r * 1.9, color, 0.9, 340);
    if (!of?.boss) return;
    // босс: ещё два кольца и дальние капли, поле вздрагивает
    for (const [ms, grow] of [[130, 3], [280, 4.4]]) this.scene.time.delayedCall(ms, () => this.pulse(x, y, r * 0.6, r * grow, color, 1, 620));
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
      const far = r * (1.8 + Math.random() * 2.4);
      const size = (3 + Math.random() * 7) * this.art.dot.unit;
      this.spawnFx(this.art.dot.key, NORMAL, i % 4 === 0 ? WHITE : color, x, y, x + Math.cos(a) * far, y + Math.sin(a) * far, size, size * 0.3, 1, 720, cubicOut);
    }
    if (!settings.calm) this.shake(320, 0.007);
  }

  override muzzle(x: number, y: number, angle: number, color: number): void {
    const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
    this.spawnFx(this.spark, ADD, color, x, y, x + ca * 7, y + sa * 7, 0.42, 0.62, 1, 130, quadOut).setRotation(angle);
  }

  override merged(x: number, y: number): void {
    super.merged(x, y);
    this.pulse(x, y, 30, 130, GOLD, 0.9, 560);
  }

  /** Взрыв Шипучки: ровный круг во всю площадь взрыва гаснет, по краю кольцо, вверх летят пузыри. */
  override blast(x: number, y: number, radius: number): void {
    super.blast(x, y, radius);
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
      const [from, far] = [radius * 0.3, radius * (0.6 + Math.random() * 0.6)];
      const size = (4 + Math.random() * 6) / THIN_R;
      this.spawnFx(this.thin, NORMAL, i % 3 === 0 ? WHITE : DRUG.fizz, x + Math.cos(a) * from, y + Math.sin(a) * from, x + Math.cos(a) * far, y + Math.sin(a) * far, size * 0.6, size, 1, 460, cubicOut);
    }
  }

  /** Рана: красный свет от края с организмом и по кромкам, середина поля остаётся чистой. */
  protected override lifeFlashArt(): Phaser.GameObjects.Image {
    const { width, height } = CONFIG.screen;
    const [w, h] = [width / 8, height / 8];
    const key = bakeCanvasArt(this.scene, 'look-wound', { x: 0, y: 0, w, h }, (c) => {
      const side = c.createLinearGradient(0, 0, w, 0);
      for (const [at, alpha] of [[0, 0.95], [0.06, 0.5], [0.16, 0.18], [0.34, 0]]) side.addColorStop(at, `rgba(255,52,44,${alpha})`);
      c.fillStyle = side;
      c.fillRect(0, 0, w, h);
      const rim = c.createRadialGradient(w / 2, h / 2, h * 0.5, w / 2, h / 2, w * 0.6);
      rim.addColorStop(0, 'rgba(255,52,44,0)');
      rim.addColorStop(1, 'rgba(255,52,44,0.5)');
      c.fillStyle = rim;
      c.fillRect(0, 0, w, h);
    }, 1);
    return this.scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(width, height);
  }

  /** Кольца основы — тонкие, одной толщины. */
  protected override ring(x: number, y: number, radius: number, _width: number, color: number, grow: number, ms: number): void {
    this.pulse(x, y, radius, radius * grow, color, 0.95, ms);
  }

  private pulse(x: number, y: number, from: number, to: number, color: number, alpha: number, ms: number): void {
    const wide = to > WIDE.from;
    const r = wide ? WIDE.r : THIN_R;
    this.spawnFx(wide ? this.wide : this.thin, wide ? ADD : NORMAL, color, x, y, x, y, from / r, to / r, alpha, ms, cubicOut);
  }
}
