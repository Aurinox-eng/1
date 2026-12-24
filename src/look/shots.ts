import type Phaser from 'phaser';
import type { TowerKey } from '../towerStats';
import { ADD } from './battleArt';
import { lookKey } from './files';
import { softDot, trail } from './glow';
import { DRUG } from './towerLook';

/** Снаряды: картинка и её масштаб, длина хвоста света (пикселей), толщина хвоста, радиус свечения. */
interface ShotArt {
  art: string;
  scale: number;
  tail: number;
  thick: number;
  glow: number;
}
const SHOTS: Partial<Record<TowerKey, ShotArt>> = {
  syrup: { art: 'shot-syrup', scale: 0.4, tail: 62, thick: 0.42, glow: 26 },
  fizz: { art: 'shot-fizz', scale: 0.38, tail: 74, thick: 0.6, glow: 34 },
  ampule: { art: 'shot-ampule', scale: 0.4, tail: 120, thick: 0.34, glow: 26 },
  antibiotic: { art: 'shot-antibiotic', scale: 0.4, tail: 66, thick: 0.4, glow: 24 },
};
const PILL: ShotArt = { art: 'shot-pill', scale: 0.4, tail: 70, thick: 0.4, glow: 24 };
const TAIL_W = 256;

/** Летящий снаряд: лекарство, свечение и хвост света, который вырастает по мере полёта (в дуло башни он не заходит). */
export class ShotLook {
  readonly parts: Phaser.GameObjects.Image[];
  private readonly tail: Phaser.GameObjects.Image;
  private readonly art: ShotArt;

  constructor(scene: Phaser.Scene, id: TowerKey) {
    this.art = SHOTS[id] ?? PILL;
    const color = DRUG[id];
    this.tail = scene.add.image(0, 0, trail(scene)).setOrigin(1, 0.5).setTint(color).setBlendMode(ADD).setScale(0, this.art.thick);
    const glow = scene.add.image(0, 0, softDot(scene)).setTint(color).setBlendMode(ADD).setAlpha(0.75).setScale(this.art.glow / 32);
    this.parts = [this.tail, glow, scene.add.image(0, 0, lookKey(this.art.art)).setScale(this.art.scale)];
  }

  /** Пройденный путь, пикселей. */
  fly(way: number): void {
    this.tail.scaleX = Math.min(way, this.art.tail) / TAIL_W;
  }
}
