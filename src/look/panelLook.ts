import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { settings } from '../settings';
import type { TowerKey } from '../towerStats';
import { ADD, hasLook } from './battleArt';
import { barImage, CARD_SPILL, towerCard, type CardState } from './glassUi';
import { softDot } from './glow';
import { INK, box, disc, ring, type Pen } from './pen';
import { paintCoin, paintHeart } from './propArt';
import { signKey } from './towerLook';
import { DRUG } from './towerSigns';

/** Плотность мелких знаков панели. */
const DENSITY = 3;
/** Поля вокруг кнопок под тень. */
const SPILL = 12;

/** Знак башни для списка: лекарство уровня I без основания; 1 — размер знака на поле. */
export function towerIcon(scene: Phaser.Scene, id: TowerKey): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, signKey(scene, id, 1, DENSITY)).setScale(1 / DENSITY);
}

const gold = (c: Pen, x0: number, y0: number, x1: number, y1: number): CanvasGradient => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of [[0, '#ffe7b0'], [0.35, INK.goldMid], [0.7, '#a8702a'], [1, INK.gold]] as const) g.addColorStop(at, color);
  return g;
};

/** Круглая кнопка: тёмный кружок в тонкой золотой оправе, как основание башни. */
function paintRound(c: Pen, d: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 9 * d;
  c.shadowOffsetY = 3 * d;
  disc(c, 0, 0, r, INK.dark);
  c.restore();
  const body = c.createLinearGradient(0, -r, 0, r);
  body.addColorStop(0, '#22336b');
  body.addColorStop(1, '#0c1433');
  disc(c, 0, 0, r, body);
  ring(c, 0, 0, r - 1, 2, gold(c, -r, -r, r, r));
}

/** Белые концы кнопки волны, пикселей: между ними надпись. */
const WAVE_CAP = 8;
/** На столько картинка кнопки шире места нажатия, пикселей: строки «Начать волну» и «Монеты +905» стоят без сжатия (не мельче 21 px). */
export const WAVE_EXTRA = 6;

/** Кнопка волны — капсула меню плоским рисунком: белые концы, золотые пояски, цветная середина. */
function paintCapsule(c: Pen, d: number, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 10 * d;
  c.shadowOffsetY = 3 * d;
  c.fillStyle = INK.dark;
  box(c, -w / 2, -h / 2, w, h, h * 0.36);
  c.fill();
  c.restore();
  c.save();
  box(c, -w / 2, -h / 2, w, h, h * 0.36);
  c.clip();
  c.fillStyle = INK.white;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.fillStyle = 'rgba(40,60,130,0.22)';
  c.fillRect(-w / 2, h * 0.16, w, h);
  const middle = c.createLinearGradient(0, -h / 2, 0, h / 2);
  middle.addColorStop(0, '#4f86ff');
  middle.addColorStop(0.62, '#2c5be0');
  middle.addColorStop(1, '#1f45b8');
  const edge = w / 2 - WAVE_CAP;
  c.fillStyle = middle;
  c.fillRect(-edge, -h / 2, edge * 2, h);
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.fillRect(-edge, -h / 2 + 7, edge * 2, 6);
  for (const s of [-1, 1]) {
    c.fillStyle = gold(c, 0, -h / 2, 0, h / 2);
    c.fillRect(s * edge - 2, -h / 2, 4, h);
  }
  c.restore();
}

/** Нижняя панель и верхняя полоса плоским рисунком; места и размеры — у `Panel`. */
export class PanelLook {
  static of(scene: Phaser.Scene): PanelLook | null {
    return hasLook(scene) ? new PanelLook(scene) : null;
  }

  private constructor(private readonly scene: Phaser.Scene) {}

  bar(x: number, y: number, w: number, h: number, edge: 'top' | 'bottom'): Phaser.GameObjects.Image {
    return barImage(this.scene, w, h, edge).setPosition(x, y);
  }

  coin(x: number, y: number, size: number): Phaser.GameObjects.Image {
    return this.art(`flat-coin-${size}`, squareBox(size / 2 + 1), (c) => paintCoin(c, size / 2)).setPosition(x, y);
  }

  heart(x: number, y: number, size: number): Phaser.GameObjects.Image {
    return this.art(`flat-heart-${size}`, squareBox(size / 2 + 3), (c) => paintHeart(c, size / 2)).setPosition(x, y);
  }

  round(x: number, y: number, size: number): Phaser.GameObjects.Image {
    return this.art(`flat-round-${size}`, squareBox(size / 2 + SPILL), (c, d) => paintRound(c, d, size / 2)).setPosition(x, y);
  }

  /** Кнопка волны и её дышащий отсвет. */
  wave(x: number, y: number, w: number, h: number): [Phaser.GameObjects.Image, Phaser.GameObjects.Image] {
    const glow = this.scene.add.image(x, y, softDot(this.scene)).setTint(0x4f86ff).setBlendMode(ADD).setScale((w * 1.7) / 128, (h * 1.9) / 128).setAlpha(0.35);
    if (!settings.calm) this.scene.tweens.add({ targets: glow, alpha: 0.8, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const frame: ArtBox = { x: -w / 2 - SPILL, y: -h / 2 - SPILL, w: w + SPILL * 2, h: h + SPILL * 2 };
    return [glow, this.art(`flat-wave-${w}x${h}`, frame, (c, d) => paintCapsule(c, d, w, h)).setPosition(x, y)];
  }

  card(w: number, h: number): Phaser.GameObjects.Image {
    return this.scene.add.image(-CARD_SPILL, -CARD_SPILL, towerCard(this.scene, w, h, 0, 'shut')).setOrigin(0).setScale(0.5);
  }

  drawCard(image: Phaser.GameObjects.Image, id: TowerKey, w: number, h: number, state: CardState): void {
    image.setTexture(towerCard(this.scene, w, h, DRUG[id], state)).setOrigin(0).setScale(0.5);
  }

  private art(key: string, frame: ArtBox, draw: (c: Pen, d: number) => void): Phaser.GameObjects.Image {
    return artImage(this.scene, bakeCanvasArt(this.scene, key, frame, draw, DENSITY), frame);
  }
}
