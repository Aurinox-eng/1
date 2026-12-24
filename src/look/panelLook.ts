import type Phaser from 'phaser';
import { settings } from '../settings';
import type { TowerKey } from '../towerStats';
import { ADD, hasLook } from './battleArt';
import { cutFrames, lookKey } from './files';
import { barImage, CARD_SPILL, towerCard, type CardState } from './glassUi';
import { softDot } from './glow';
import { DRUG } from './towerLook';

/** Лист значков башен: 4 × 4 кадра, порядок — слева направо, сверху вниз. */
const ICONS = { w: 300, h: 240, cols: 4 };
const ICON_ORDER: TowerKey[] = ['pill', 'syrup', 'fizz', 'syringe', 'ampule', 'antibiotic', 'lamp', 'vitamin', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'drip', 'vaccine', 'sorbent'];
/** Видимый размер предмета на его картинке, точек: монета и сердце — поперечник, круглая кнопка — поперечник, большая — ширина. */
const SEEN = { coin: 100, heart: 80, round: 190, wave: 405 };

export function towerIcon(scene: Phaser.Scene, id: TowerKey): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, cutFrames(scene, 'icons', ICONS.w, ICONS.h, ICON_ORDER.length, ICONS.cols), `f${ICON_ORDER.indexOf(id)}`);
}

/** Нижняя панель и верхняя полоса нового образа: картинки вместо фигур, места и размеры — у `Panel`. */
export class PanelLook {
  static of(scene: Phaser.Scene): PanelLook | null {
    return hasLook(scene) ? new PanelLook(scene) : null;
  }

  private constructor(private readonly scene: Phaser.Scene) {}

  bar(x: number, y: number, w: number, h: number, edge: 'top' | 'bottom'): Phaser.GameObjects.Image {
    return barImage(this.scene, w, h, edge).setPosition(x, y);
  }

  coin(x: number, y: number, size: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, lookKey('coin')).setScale(size / SEEN.coin);
  }

  heart(x: number, y: number, size: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, lookKey('heart')).setScale(size / SEEN.heart);
  }

  round(x: number, y: number, size: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, lookKey('btn-round')).setScale(size / SEEN.round);
  }

  /** Кнопка волны и её дышащий отсвет. */
  wave(x: number, y: number, w: number): [Phaser.GameObjects.Image, Phaser.GameObjects.Image] {
    const glow = this.scene.add.image(x, y, softDot(this.scene)).setTint(0xff6a2a).setBlendMode(ADD).setScale((w * 1.55) / 128, (w * 1.05) / 128).setAlpha(0.45);
    if (!settings.calm) this.scene.tweens.add({ targets: glow, alpha: 0.9, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return [glow, this.scene.add.image(x, y, lookKey('btn-wave')).setScale(w / SEEN.wave)];
  }

  card(w: number, h: number): Phaser.GameObjects.Image {
    return this.scene.add.image(-CARD_SPILL, -CARD_SPILL, towerCard(this.scene, w, h, 0, 'shut')).setOrigin(0).setScale(0.5);
  }

  drawCard(image: Phaser.GameObjects.Image, id: TowerKey, w: number, h: number, state: CardState): void {
    image.setTexture(towerCard(this.scene, w, h, DRUG[id], state)).setOrigin(0).setScale(0.5);
  }
}
