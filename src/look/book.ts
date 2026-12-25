import Phaser from 'phaser';
import { artImage, bakeCanvasArt, setArt, squareBox } from '../art';
import type { TowerKey } from '../towerStats';
import { BUGS, paintBug, type BugId } from './bugArt';
import { TAU, disc, rgba, ring, type Pen } from './pen';
import { DRUG, paintPlate, paintSign, PLATE_R } from './towerSigns';

/** Рисунки Альманаха: бактерии, боссы и башни точно такие, как в бою, одним кадром. */
const PREFIX = 'book-';
const DENSITY = 2.25;
/** Рамка картинки в радиусах рисунка: за круг выходят ворс, жгутики и свечение. */
const SPILL = 1.55;
/** Сколько миллисекунд за кадр уходит на рисование: вкладка открывается сразу, рисунки появляются сверху вниз. */
const BUDGET_MS = 9;
/** Вытянутые виды стоят наискось: так они крупнее. */
const LEAN = -Math.PI / 4;

function glow(c: Pen, radius: number, color: number, alpha: number): void {
  const g = c.createRadialGradient(0, 0, radius * 0.4, 0, 0, radius * SPILL);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g;
  c.fillRect(-radius * SPILL, -radius * SPILL, radius * SPILL * 2, radius * SPILL * 2);
}

function drawBug(c: Pen, d: number, id: BugId, radius: number): void {
  const { r, h, cy, half, along, color } = BUGS[id];
  const k = radius / (r * Math.max(...half, h * 0.36));
  glow(c, radius, color, 0.2);
  if (along) c.rotate(LEAN);
  c.scale(k, k);
  c.translate(0, h * r * (cy - 0.5) * 0.8);
  paintBug(c, id, 0, d * k);
}

function drawTower(c: Pen, id: TowerKey, radius: number): void {
  glow(c, radius, DRUG[id], 0.22);
  c.scale(radius / (PLATE_R + 3), radius / (PLATE_R + 3));
  paintPlate(c, 1);
  paintSign(c, id, 1);
}

/** Пустое место вместо рисунка: запись ещё закрыта. */
function drawEmpty(c: Pen, radius: number): void {
  disc(c, 0, 0, radius * 0.86, 'rgba(6,10,30,0.55)');
  c.setLineDash([(radius * 0.86 * TAU) / 48, (radius * 0.86 * TAU) / 48]);
  ring(c, 0, 0, radius * 0.86, 1.6, 'rgba(150,170,230,0.45)');
  c.setLineDash([]);
}

type Draw = (c: Pen, d: number) => void;

export class Book {
  private queue: { image: Phaser.GameObjects.Image; bake: () => void }[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    // бой держит свои картинки сам, а эти нужны только здесь
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const key of scene.textures.getTextureKeys()) if (key.startsWith(PREFIX)) scene.textures.remove(key);
    });
  }

  /** Бактерия или босс в круге радиуса `radius`. */
  bug(id: BugId, radius: number): Phaser.GameObjects.Image {
    return this.picture(id, radius, (c, d) => drawBug(c, d, id, radius));
  }

  /** Башня уровня I на своём основании. */
  tower(id: TowerKey, radius: number): Phaser.GameObjects.Image {
    return this.picture(`tower-${id}`, radius, (c) => drawTower(c, id, radius));
  }

  empty(radius: number): Phaser.GameObjects.Image {
    return this.picture('empty', radius, (c) => drawEmpty(c, radius));
  }

  /** Дорисовывает то, чего ещё нет; зовётся каждый кадр. */
  update(): void {
    const until = performance.now() + BUDGET_MS;
    while (this.queue.length > 0 && performance.now() < until) {
      const { image, bake } = this.queue.shift()!;
      if (image.active) bake();
    }
  }

  private picture(name: string, radius: number, draw: Draw): Phaser.GameObjects.Image {
    const { scene } = this;
    const key = `${PREFIX}${name}-${radius}`;
    const box = squareBox(radius * SPILL);
    if (scene.textures.exists(key)) return artImage(scene, key, box);
    const image = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    const bake = (): void => {
      setArt(image, bakeCanvasArt(scene, key, box, draw, DENSITY), box);
      image.setVisible(true);
    };
    this.queue.push({ image, bake });
    return image;
  }
}
