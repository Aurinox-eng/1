import type Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';
import type { TowerKey } from '../towerStats';
import { ADD } from './battleArt';
import { trail } from './glow';
import { paintShot } from './propArt';
import { DRUG } from './towerSigns';

/** Хвост света: длина и толщина, пикселей мира. */
const TAIL: Partial<Record<TowerKey, { len: number; thick: number }>> = { fizz: { len: 54, thick: 0.34 }, ampule: { len: 110, thick: 0.2 } };
const PLAIN = { len: 58, thick: 0.22 };
const TAIL_W = 256;
const DENSITY = 3;

/** Летящий снаряд: маленькое лекарство и хвост света, который вырастает по мере полёта (в башню он не заходит). */
export class ShotLook {
  readonly parts: Phaser.GameObjects.Image[];
  private readonly tail: Phaser.GameObjects.Image;
  private readonly len: number;

  constructor(scene: Phaser.Scene, id: TowerKey) {
    const { len, thick } = TAIL[id] ?? PLAIN;
    this.len = len;
    this.tail = scene.add.image(0, 0, trail(scene)).setOrigin(1, 0.5).setTint(DRUG[id]).setBlendMode(ADD).setScale(0, thick);
    const art = bakeCanvasArt(scene, `flat-shot-${id}`, squareBox(20), (c) => paintShot(c, id), DENSITY);
    this.parts = [this.tail, scene.add.image(0, 0, art).setScale(1 / DENSITY)];
  }

  /** Пройденный путь, пикселей. */
  fly(way: number): void {
    this.tail.scaleX = Math.min(way, this.len) / TAIL_W;
  }
}
