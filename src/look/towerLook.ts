import type Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';
import type { TowerKey } from '../towerStats';
import { ADD, LOOK_DENSITY } from './battleArt';
import { ring } from './pen';
import { DRUG, paintPlate, paintSign, PLATE_R, SPIN } from './towerSigns';

/** Рамки картинок: основание с лучами, знак (длинные выходят за основание), тень. */
const BOX = { plate: squareBox(42), sign: squareBox(40), shadow: squareBox(46), flash: squareBox(44) };
/** Вспышка оправы от выстрела: яркость и сколько секунд гаснет. */
const FLASH = { alpha: 0.9, sec: 0.26 };

export const signKey = (scene: Phaser.Scene, id: TowerKey, level: number, density = LOOK_DENSITY): string =>
  bakeCanvasArt(scene, `flat-sign-${id}-${level >= 5 ? 5 : level >= 3 ? 3 : 1}-${density}`, BOX.sign, (c) => paintSign(c, id, level), density);

const plateKey = (scene: Phaser.Scene, level: number): string => bakeCanvasArt(scene, `flat-plate-${level}`, BOX.plate, (c) => paintPlate(c, level), LOOK_DENSITY);

function shadowKey(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'flat-tower-shadow', BOX.shadow, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 45);
    for (const [at, alpha] of [[0, 0.75], [0.62, 0.7], [1, 0]]) g.addColorStop(at, `rgba(2,3,10,${alpha})`);
    c.fillStyle = g;
    c.fillRect(-46, -46, 92, 92);
  }, 1);
}

function flashKey(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'flat-tower-flash', BOX.flash, (c) => {
    for (const [w, alpha] of [[13, 0.08], [8.5, 0.14], [5, 0.3], [2.6, 0.9]]) ring(c, 0, 0, PLATE_R, w, `rgba(255,255,255,${alpha})`);
  }, 2);
}

/** Плоская башня: тень, круглое основание с точками уровня, знак лекарства; знак со стволом поворачивается на цель. */
export class TowerLook {
  readonly base: Phaser.GameObjects.Image;
  /** Вспышка оправы. */
  readonly glow: Phaser.GameObjects.Image;
  readonly shade: Phaser.GameObjects.Image;
  readonly weapon: Phaser.GameObjects.Image;
  readonly barrel: Phaser.GameObjects.Container;
  private readonly spin: number | undefined;
  private clock = Math.random() * 10;
  private flash = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    private readonly id: TowerKey,
    level: number,
  ) {
    this.spin = SPIN[id];
    this.shade = scene.add.image(2, 5, shadowKey(scene));
    this.base = scene.add.image(0, 0, plateKey(scene, level)).setScale(1 / LOOK_DENSITY);
    this.glow = scene.add.image(0, 0, flashKey(scene)).setScale(0.5).setTint(DRUG[id]).setBlendMode(ADD).setVisible(false);
    this.weapon = scene.add.image(0, 0, signKey(scene, id, level)).setScale(1 / LOOK_DENSITY);
    this.barrel = scene.add.container(0, 0, [this.weapon]);
    parent.add([this.shade, this.base, this.glow, this.barrel]);
  }

  setLevel(level: number): void {
    this.base.setTexture(plateKey(this.scene, level));
    this.weapon.setTexture(signKey(this.scene, this.id, level));
  }

  /** Выстрел: оправа вспыхивает цветом лекарства. */
  kick(): void {
    this.flash = FLASH.sec;
    this.glow.setVisible(true);
  }

  step(dt: number): void {
    if (this.spin !== undefined) {
      this.clock += dt;
      this.weapon.rotation = this.clock * this.spin - this.barrel.rotation;
    }
    if (this.flash <= 0) return;
    this.flash = Math.max(0, this.flash - dt);
    const k = this.flash / FLASH.sec;
    this.glow.setAlpha(FLASH.alpha * k).setScale(0.5 * (1 + 0.16 * (1 - k))).setVisible(k > 0);
  }
}
