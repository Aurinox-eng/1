import Phaser from 'phaser';
import { artImage, bakeArt, bakeCanvasArt, squareBox } from '../art';
import { hasLook } from '../look/battleArt';
import { paintPuddle } from '../look/propArt';
import { COLORS } from '../theme';
import type { Bacterium } from './Bacterium';

/**
 * Лужа сиропа на дорожке: живёт `seconds` секунд; бактерия, стоящая в луже, замедляется (это делает сцена каждый кадр).
 * Рисунок — тёмно-карамельное полупрозрачное пятно с пузырьками (не оранжевое: оранжевая делящаяся на нём терялась); перед исчезновением бледнеет.
 */
export class Puddle {
  /** Сколько секунд лужа ещё живёт. */
  left: number;
  private readonly container: Phaser.GameObjects.Container;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    readonly x: number,
    readonly y: number,
    readonly radius: number,
    seconds: number,
    /** Замедление в луже: во сколько раз медленнее и сколько секунд держится после выхода из неё. */
    readonly slowFactor: number,
    readonly slowSec: number,
    /** Яд (мутация «Едкая»): сколько HP в секунду теряют все в луже; 0 — лужа не жжёт. */
    readonly poison = 0,
    /** Сколько секунд она жила бы без условий уровня и кислоты: по этому числу сравнивают, какая лужа сильнее. */
    readonly fullSec = seconds,
  ) {
    this.left = seconds;
    // Рисунок — одна картинка на радиус и вид лужи (обычная или едкая)
    const box = squareBox(radius + 3);
    const name = `puddle-${Math.round(radius * 10) / 10}-${poison > 0 ? 'acid' : 'syrup'}`;
    const look = hasLook(scene) ? bakeCanvasArt(scene, `flat-${name}`, box, (c) => paintPuddle(c, radius, poison > 0)) : null;
    const key = look ?? bakeArt(scene, name, box, (g) => {
      g.fillStyle(poison > 0 ? COLORS.acid : COLORS.puddle, 0.42).fillCircle(0, 0, radius);
      g.fillStyle(0xd9902f, 0.24).fillCircle(-radius * 0.15, -radius * 0.1, radius * 0.7);
      g.lineStyle(3, 0xb8782a, 0.95).strokeCircle(0, 0, radius);
      // пузырьки: фиксированные по месту, чтобы пятно выглядело «липким»
      for (const [bx, by, br] of [[-0.45, -0.2, 0.1], [0.3, -0.45, 0.07], [0.35, 0.3, 0.12], [-0.2, 0.42, 0.06], [0.0, 0.0, 0.08]] as const) {
        g.lineStyle(2, 0xffffff, 0.45).strokeCircle(bx * radius, by * radius, br * radius);
      }
    });
    const image = artImage(scene, key, box);
    if (look) image.setRotation(Math.random() * Math.PI * 2);
    this.container = scene.add.container(x, y, [image]).setScale(0.3);
    layer.add(this.container);
    scene.tweens.add({ targets: this.container, scale: 1, duration: 220, ease: 'Back.easeOut' });
  }

  /** Лужа `next` сильнее этой: хотя бы одно её число лучше (замедление, радиус, время, яд) и ни одно не хуже. */
  weakerThan(next: { radius: number; seconds: number; slowFactor: number; poison: number }): boolean {
    const gains = [next.radius - this.radius, next.seconds - this.fullSec, this.slowFactor - next.slowFactor, next.poison - this.poison];
    return gains.every((gain) => gain > -1e-9) && gains.some((gain) => gain > 1e-9);
  }

  /** Бактерия стоит в луже (её центр не дальше радиуса лужи плюс треть радиуса бактерии). */
  covers(b: Bacterium): boolean {
    return Math.hypot(b.x - this.x, b.y - this.y) <= this.radius + b.radius * 0.35;
  }

  /** Время вышло? Последние секунды лужа бледнеет. */
  update(dt: number): boolean {
    this.left -= dt;
    if (this.left < 1.2) this.container.setAlpha(Math.max(0, this.left / 1.2));
    return this.left > 0;
  }

  destroy(): void {
    this.container.destroy();
  }
}
