import Phaser from 'phaser';
import { bakeCanvasArt } from '../art';
import { CONFIG } from '../config';
import { Effects, type Burst, type FxArt } from '../effects';
import type { BacteriumKind } from '../objects/Bacterium';
import { settings } from '../settings';
import { COLORS } from '../theme';
import { ADD } from './battleArt';
import { bugGlow } from './bugs';
import { TITLE_FONT, UI_FONT } from './fonts';
import { flare, shockRing, softDot, wideRing } from './glow';
import { DRUG } from './towerLook';

/** Радиус кромки у картинки волны (`shockRing`), то же у широкой волны и с какого радиуса она берётся, радиус картинки вспышки (`flare`). */
const WAVE_R = 112;
const WIDE = { r: 240, from: 100 };
const FLARE_R = 128;
const WHITE = 0xffffff;
const GOLD = 0xffc862;

const cubicOut = (p: number): number => 1 - (1 - p) ** 3;
const quadOut = (p: number): number => 1 - (1 - p) ** 2;

/** Луч Шприца: белая нить в бирюзовом свечении; к дальнему концу гаснет. */
function beamArt(scene: Phaser.Scene): string {
  const [w, h] = [256, 56];
  return bakeCanvasArt(scene, 'look-beam', { x: 0, y: -h / 2, w, h }, (c) => {
    const [r, g, b] = [DRUG.syringe >> 16, (DRUG.syringe >> 8) & 255, DRUG.syringe & 255];
    const image = c.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const d = y + 0.5 - h / 2;
      const core = Math.exp(-((d / 2.1) ** 2));
      const halo = 0.6 * Math.exp(-((d / 7) ** 2)) + 0.2 * Math.exp(-((d / 14) ** 2));
      for (let x = 0; x < w; x++) {
        const k = Math.min(1, (x + 1) / 8) * Math.min(1, ((w - x) / w) * 2.4);
        const at = (y * w + x) * 4;
        const total = Math.min(1, core + halo);
        const mix = (v: number): number => (total > 0 ? Math.min(255, (255 * core + v * halo) / (core + halo)) : 0);
        image.data[at] = mix(r);
        image.data[at + 1] = mix(g);
        image.data[at + 2] = mix(b);
        image.data[at + 3] = 255 * total * k;
      }
    }
    c.putImageData(image, 0, 0);
  }, 1);
}

function lookArt(scene: Phaser.Scene): FxArt {
  const dot = softDot(scene);
  // у мягкого пятна яркая середина впятеро меньше самой картинки: масштаб — по видимому размеру
  return { dot: { key: dot, unit: 2.6 / 64 }, disc: { key: dot, unit: 1.5 / 64 }, flash: { key: flare(scene), unit: 2.1 / FLARE_R }, beam: { key: beamArt(scene), unit: 1 }, font: TITLE_FONT, digits: UI_FONT, glow: true };
}

/** Взрывы, вспышки и волны нового образа: всё — свет, цвет — у лекарства или у бактерии. Счётчики и запасы картинок — у основы. */
export class LookEffects extends Effects {
  private readonly star: string;
  private readonly wave: string;
  private readonly wide: string;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, shake: (ms: number, intensity: number) => void) {
    super(scene, layer, shake, lookArt(scene));
    this.star = flare(scene);
    this.wave = shockRing(scene);
    this.wide = wideRing(scene);
  }

  protected override burstColor(kind: BacteriumKind): number {
    return bugGlow(this.scene, kind) ?? COLORS.kinds[kind].body;
  }

  /** Гибель: тело лопается вспышкой своего же рисунка, от него расходится волна, капли светятся цветом бактерии. */
  override burst(x: number, y: number, kind: BacteriumKind, of?: Burst): void {
    super.burst(x, y, kind, of);
    const color = this.burstColor(kind);
    const r = of?.radius ?? 28;
    if (of?.body) {
      const { key, frame, originX, originY, scale, rotation } = of.body;
      this.spawnFx(key, ADD, WHITE, x, y, x, y, scale, scale * 1.4, 0.85, 210, quadOut).setFrame(frame, false, false).setOrigin(originX, originY).setRotation(rotation);
    }
    this.spawnFx(this.star, ADD, color, x, y, x, y, (r * 2) / FLARE_R, (r * 3.4) / FLARE_R, 0.95, 260, quadOut);
    this.pulse(x, y, r * 0.5, r * 2.3, color, 0.8, 380);
    if (!of?.boss) return;
    // босс: три волны подряд, белая середина и дрожь поля
    this.spawnFx(this.star, ADD, WHITE, x, y, x, y, (r * 1.2) / FLARE_R, (r * 6) / FLARE_R, 1, 620, quadOut);
    for (const [ms, grow] of [[140, 3.6], [300, 5]]) this.scene.time.delayedCall(ms, () => this.pulse(x, y, r * 0.6, r * grow, color, 1, 620));
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const far = r * (2 + Math.random() * 2.6);
      const size = (5 + Math.random() * 7) * this.art.dot.unit;
      this.spawnFx(this.art.dot.key, ADD, i % 4 === 0 ? WHITE : color, x, y, x + Math.cos(a) * far, y + Math.sin(a) * far, size, size * 0.3, 1, 700, cubicOut);
    }
    if (!settings.calm) this.shake(320, 0.007);
  }

  override muzzle(x: number, y: number, angle: number, color: number): void {
    const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
    this.spawnFx(this.star, ADD, color, x, y, x + ca * 8, y + sa * 8, 0.1, 0.26, 1, 140, quadOut);
    this.spawnFx(this.art.dot.key, ADD, WHITE, x, y, x + ca * 18, y + sa * 18, 0.2, 0.3, 0.8, 110, quadOut);
  }

  override placed(x: number, y: number): void {
    super.placed(x, y);
    this.spawnFx(this.star, ADD, 0x9fd4ff, x, y, x, y, 0.5, 0.9, 0.9, 320, quadOut);
  }

  override merged(x: number, y: number): void {
    super.merged(x, y);
    this.spawnFx(this.star, ADD, GOLD, x, y, x, y, 0.6, 1.5, 1, 520, quadOut);
    this.pulse(x, y, 30, 150, GOLD, 0.9, 620);
  }

  override blast(x: number, y: number, radius: number): void {
    super.blast(x, y, radius);
    this.spawnFx(this.star, ADD, DRUG.fizz, x, y, x, y, (radius * 0.9) / FLARE_R, (radius * 1.7) / FLARE_R, 1, 300, quadOut);
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const far = radius * (0.5 + Math.random() * 0.6);
      const size = (3 + Math.random() * 4) * this.art.dot.unit;
      this.spawnFx(this.art.dot.key, ADD, i % 3 === 0 ? WHITE : DRUG.fizz, x, y, x + Math.cos(a) * far, y + Math.sin(a) * far, size, size * 0.35, 1, 420, cubicOut);
    }
  }

  /** Рана: красный свет заливает экран от края с организмом и по кромкам, середина поля остаётся чистой. */
  protected override lifeFlashArt(): Phaser.GameObjects.Image {
    const { width, height } = CONFIG.screen;
    const [w, h] = [width / 8, height / 8];
    const key = bakeCanvasArt(this.scene, 'look-wound', { x: 0, y: 0, w, h }, (c) => {
      const side = c.createLinearGradient(0, 0, w, 0);
      for (const [at, alpha] of [[0, 1], [0.1, 0.62], [0.3, 0.16], [0.5, 0]]) side.addColorStop(at, `rgba(255,44,30,${alpha})`);
      c.fillStyle = side;
      c.fillRect(0, 0, w, h);
      const rim = c.createRadialGradient(w / 2, h / 2, h * 0.5, w / 2, h / 2, w * 0.6);
      rim.addColorStop(0, 'rgba(255,44,30,0)');
      rim.addColorStop(1, 'rgba(255,44,30,0.75)');
      c.fillStyle = rim;
      c.fillRect(0, 0, w, h);
    }, 1);
    return this.scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(width, height);
  }

  /** Кольцо — светящаяся волна: толщина у неё своя. */
  protected override ring(x: number, y: number, radius: number, _width: number, color: number, grow: number, ms: number): void {
    this.pulse(x, y, radius, radius * grow, color, 0.95, ms);
  }

  private pulse(x: number, y: number, from: number, to: number, color: number, alpha: number, ms: number): void {
    const wide = to > WIDE.from;
    const r = wide ? WIDE.r : WAVE_R;
    this.spawnFx(wide ? this.wide : this.wave, ADD, color, x, y, x, y, from / r, to / r, alpha, ms, cubicOut);
  }
}
