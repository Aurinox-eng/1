import Phaser from 'phaser';
import { artImage, bakeArt, bakeCanvasArt, shLine, squareBox, type ArtBox } from '../art';
import { EDGES_TO } from '../level';
import { pointAt, type Edge } from '../pathing';
import { hasLook } from '../look/battleArt';
import { paintAntibody } from '../look/propArt';
import { COLORS } from '../theme';

/** Рамка рисунка антитела (знак «Y» смотрит вправо — по ходу движения). */
const BOX: ArtBox = squareBox(18);
/** Сколько секунд в конце пути антитело бледнеет. */
const FADE_SEC = 0.3;

/** Картинка антитела: светло-сиреневый знак «Y» с тёмной обводкой (одна на всех). */
export function antibodyImage(scene: Phaser.Scene): Phaser.GameObjects.Image {
  if (hasLook(scene)) return artImage(scene, bakeCanvasArt(scene, 'flat-antibody', BOX, paintAntibody), BOX);
  const key = bakeArt(scene, 'antibody', BOX, (g) => {
    for (const [w, c] of [[7.5, COLORS.serumEdge], [4.5, COLORS.serumLight]] as [number, number][]) {
      shLine(g, -9, 0, 0, 0, c, w);
      shLine(g, 0, 0, 9, -8, c, w);
      shLine(g, 0, 0, 9, 8, c, w);
    }
  });
  return artImage(scene, key, BOX);
}

/**
 * Антитело Сыворотки (этап 7, пачка 1): идёт по дорожке назад — навстречу бактериям, к входу; на слиянии выбирает входящее ребро случайно, у входа карты исчезает.
 * Встречу с бактерией и её последствия (поглощение, удержание) решает сцена (`GameScene.updateAntibodies`). Рисунок — одна готовая картинка, поворачивается по ходу.
 */
export class Antibody {
  x = 0;
  y = 0;
  /** Сколько пикселей пути осталось. */
  private left: number;
  private readonly image: Phaser.GameObjects.Image;
  private readonly total: number;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    private edge: Edge,
    private s: number,
    readonly speed: number,
    path: number,
    /** Не гибнет в облаке токсина («Антитоксин»). */
    readonly antitoxin: boolean,
    /** Числа выпустившей башни (удержание, «Лизис», «Иммунный ответ»). */
    readonly holdSec: number,
    readonly holdDamageMul: number,
    readonly lysis: boolean,
  ) {
    this.left = path;
    this.total = path;
    this.image = antibodyImage(scene);
    layer.add(this.image);
    this.place();
  }

  /** Шаг: назад по дорожке на speed·dt; false — путь кончился или дошло до входа карты. */
  update(dt: number): boolean {
    let step = Math.min(this.left, this.speed * dt);
    this.left -= step;
    while (step > 0) {
      if (this.s >= step) {
        this.s -= step;
        step = 0;
        break;
      }
      step -= this.s;
      const prev = EDGES_TO[this.edge.from];
      if (!prev || prev.length === 0) return false;
      this.edge = prev[Math.floor(Math.random() * prev.length)];
      this.s = this.edge.length;
    }
    this.place();
    if (this.left < this.speed * FADE_SEC) this.image.setAlpha(Math.max(0.2, this.left / (this.speed * FADE_SEC)));
    return this.left > 0;
  }

  private place(): void {
    const p = pointAt(this.edge, this.s);
    this.x = p.x;
    this.y = p.y;
    // смотрит против хода дорожки (навстречу бактериям)
    this.image.setPosition(p.x, p.y).setRotation(p.angle + Math.PI);
  }

  /** Доля пройденного пути (для проверок). */
  get progress(): number {
    return this.total > 0 ? 1 - this.left / this.total : 1;
  }

  destroy(): void {
    this.image.destroy();
  }
}
