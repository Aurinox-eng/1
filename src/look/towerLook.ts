import type Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';
import type { TowerKey } from '../towerStats';
import { ADD, LOOK_DENSITY } from './battleArt';
import { cutFrames } from './files';
import { softDot } from './glow';

/** Кадр основания и кадр оружия на листах, точек; середина башни в кадре оружия. Уровни I–V лежат на листе слева направо. */
const BASE = { w: 250, h: 250 };
const WEAPON = { w: 333, h: 225, x: 112.5 / 333, y: 0.5 };
const LEVELS = 5;
/** Тень оружия на основании: сдвиг, пикселей. Свет падает сверху слева. */
const SHADE = { x: 3, y: 6, alpha: 0.42 };
/** Свет под оружием: яркость в покое и в миг выстрела, сколько секунд гаснет. */
const GLOW = { idle: 0.34, shot: 0.95, sec: 0.22, radius: 62 };
/** Ореол цвета лекарства вокруг основания: по нему башня видна на тёмном поле. */
const AURA = { radius: 104, alpha: 0.42 };

/** Цвет лекарства: свет под башней, след снаряда, вспышка. */
export const DRUG: Record<TowerKey, number> = {
  pill: 0x5fb4ff,
  syrup: 0xff8f24,
  fizz: 0xff3f98,
  syringe: 0x2ff0cc,
  ampule: 0xff7a3c,
  antibiotic: 0x7dff3a,
  lamp: 0xffe9a0,
  vitamin: 0xffa22e,
  frost: 0x7fe4ff,
  patch: 0xffc79a,
  serum: 0xa45cff,
  spray: 0x66ff4a,
  probiotic: 0xff6fc0,
  drip: 0x4a9cff,
  vaccine: 0x2fe0a8,
  sorbent: 0xc9a0ff,
};
/** Башни без ствола: оружие медленно вращается само, радиан в секунду, и не поворачивается за целью. */
const SPIN: Partial<Record<TowerKey, number>> = { vitamin: 0.22, frost: 0.3, probiotic: 0.26, sorbent: 0.55 };

function shadowArt(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-tower-shadow', squareBox(64), (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
    g.addColorStop(0, 'rgba(2,3,10,0.8)');
    g.addColorStop(0.66, 'rgba(2,3,10,0.72)');
    g.addColorStop(1, 'rgba(2,3,10,0)');
    c.fillStyle = g;
    c.fillRect(-64, -64, 128, 128);
  }, 1);
}

/** Объёмная башня: тень, основание с огнями уровня, свет лекарства и оружие, которое поворачивается на цель. */
export class TowerLook {
  readonly base: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  /** Тень оружия на основании. */
  readonly shade: Phaser.GameObjects.Image;
  readonly weapon: Phaser.GameObjects.Image;
  readonly barrel: Phaser.GameObjects.Container;
  private readonly spin: number;
  private clock = Math.random() * 10;
  private flash = 0;

  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, id: TowerKey, level: number) {
    const baseKey = cutFrames(scene, 'tower-base', BASE.w, BASE.h, LEVELS);
    const weaponKey = cutFrames(scene, `tower-${id}`, WEAPON.w, WEAPON.h, LEVELS);
    const weapon = (): Phaser.GameObjects.Image => scene.add.image(0, 0, weaponKey, 'f0').setOrigin(WEAPON.x, WEAPON.y).setScale(1 / LOOK_DENSITY);
    this.spin = SPIN[id] ?? 0;
    this.base = scene.add.image(0, 0, baseKey, 'f0').setScale(1 / LOOK_DENSITY);
    this.glow = scene.add.image(0, 0, softDot(scene)).setTint(DRUG[id]).setBlendMode(ADD).setScale(GLOW.radius / 64).setAlpha(GLOW.idle);
    this.shade = weapon().setPosition(SHADE.x, SHADE.y).setTintFill(0x01030a).setAlpha(SHADE.alpha);
    this.weapon = weapon();
    this.barrel = scene.add.container(0, 0, [this.weapon]);
    const aura = scene.add.image(0, 0, softDot(scene)).setTint(DRUG[id]).setBlendMode(ADD).setScale(AURA.radius / 64).setAlpha(AURA.alpha);
    parent.add([aura, scene.add.image(5, 9, shadowArt(scene)), this.base, this.glow, this.shade, this.barrel]);
    this.setLevel(level);
  }

  setLevel(level: number): void {
    const frame = `f${Math.min(level, LEVELS) - 1}`;
    this.base.setFrame(frame, false, false);
    this.weapon.setFrame(frame, false, false);
    this.shade.setFrame(frame, false, false);
  }

  /** Выстрел: свет под оружием вспыхивает. */
  kick(): void {
    this.flash = GLOW.sec;
  }

  step(dt: number): void {
    this.clock += dt;
    if (this.spin) this.weapon.rotation = this.clock * this.spin - this.barrel.rotation;
    this.shade.rotation = this.barrel.rotation + this.weapon.rotation;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
    const k = this.flash / GLOW.sec;
    this.glow.setAlpha(GLOW.idle + 0.07 * Math.sin(this.clock * 2.2) + (GLOW.shot - GLOW.idle) * k);
  }
}
