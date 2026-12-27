import type Phaser from 'phaser';
import type { Bacterium } from '../objects/Bacterium';
import type { TowerKey } from '../towerStats';
import { ShotLook } from './shots';

/** Отскок: скорость, пикселей в секунду, и сколько секунд снаряд гаснет. */
const BOUNCE = { speed: 250, sec: 0.45, spin: 13 };

/**
 * Холостой выстрел: рядом с башней только те, кого её удар не ранит. Снаряд отскакивает от бактерии и гаснет.
 * Урона нет, цель и перезарядка башни не меняются.
 */
export class BlankShot {
  private readonly container: Phaser.GameObjects.Container;
  private readonly look: ShotLook;
  private way = 0;
  private left = 0;
  private vx = 0;
  private vy = 0;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    private x: number,
    private y: number,
    readonly target: Bacterium,
    id: TowerKey,
    private readonly speed: number,
    /** Коснулся бактерии: `angle` — с какой стороны; false — её уже можно ранить, отскока нет. */
    private readonly touch: (angle: number) => boolean,
  ) {
    this.look = new ShotLook(scene, id);
    this.container = scene.add.container(x, y, this.look.parts);
    layer.add(this.container);
  }

  /** false — погас. */
  update(dt: number): boolean {
    if (this.left > 0) {
      this.left -= dt;
      const k = Math.max(0, this.left / BOUNCE.sec);
      this.x += this.vx * dt * k;
      this.y += this.vy * dt * k;
      this.container.setPosition(this.x, this.y).setAlpha(Math.min(1, k * 1.6)).setScale(0.7 + 0.3 * k);
      this.container.rotation += BOUNCE.spin * dt * k;
      return this.left > 0;
    }
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const distance = Math.hypot(dx, dy);
    if (this.target.hp <= 0) return false;
    const step = this.speed * dt;
    const back = Math.atan2(-dy, -dx);
    const edge = this.target.edgeAt(back) + 8;
    if (distance <= edge + step) {
      if (!this.touch(back)) return false;
      this.x = this.target.x + Math.cos(back) * edge;
      this.y = this.target.y + Math.sin(back) * edge;
      const out = back + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
      this.vx = Math.cos(out) * BOUNCE.speed;
      this.vy = Math.sin(out) * BOUNCE.speed;
      this.look.fly(0);
      this.left = BOUNCE.sec;
      this.container.setPosition(this.x, this.y);
      return true;
    }
    this.x += (dx / distance) * step;
    this.y += (dy / distance) * step;
    this.way += step;
    this.look.fly(this.way);
    this.container.setPosition(this.x, this.y).setRotation(Math.atan2(dy, dx));
    return true;
  }

  destroy(): void {
    this.container.destroy();
  }
}
