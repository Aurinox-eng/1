import './density';
import Phaser from 'phaser';
import { CONFIG } from '../src/config';
import { styleIcon, styleCh10Key, styleBodyBox, type StyleKind } from '../src/objects/styleArt';
import { createTowerArtSample, type TowerId } from '../src/objects/Tower';

/** Сторона картинки одного предмета, px, и радиус предмета в ней. */
export const SPRITE_PX = 1200;

/** Точки уровня под башней (V–VIII) – знак для поля боя, на промокартинке не нужны: кружки с их местом и размером (`drawHighTop`) уводятся за край рисунка. */
const arc = CanvasRenderingContext2D.prototype.arc;
CanvasRenderingContext2D.prototype.arc = function (x, y, r, a0, a1, ccw) {
  arc.call(this, x, r === 5 && (y === 46 || y === 57.5) ? 1e6 : y, r, a0, a1, ccw);
};

/** Во сколько раз башня в своей картинке крупнее, чем в мире игры. */
export const TOWER_SCALE = 6;

export type Sprite = HTMLCanvasElement;

/** Рисует предметы игры её же кодом (башни и бактерии) в отдельные прозрачные картинки. */
export class SpriteMaker {
  private constructor(private scene: Phaser.Scene) {}

  static create(): Promise<SpriteMaker> {
    return new Promise((resolve) => {
      new Phaser.Game({
        type: Phaser.WEBGL,
        width: SPRITE_PX,
        height: SPRITE_PX,
        parent: 'stage',
        transparent: true,
        preserveDrawingBuffer: true,
        audio: { noAudio: true },
        scene: { create(this: Phaser.Scene) { resolve(new SpriteMaker(this)); } },
      });
    });
  }

  private grab(build: (c: Phaser.GameObjects.Container) => void, scale: number): Promise<Sprite> {
    const { scene } = this;
    const holder = scene.add.container(SPRITE_PX / 2, SPRITE_PX / 2);
    build(holder);
    holder.setScale(scale);
    return new Promise((resolve) => {
      scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        const out = document.createElement('canvas');
        out.width = out.height = SPRITE_PX;
        out.getContext('2d')!.drawImage(scene.game.canvas, 0, 0);
        holder.destroy(true);
        resolve(out);
      });
    });
  }

  /** Башня V–VIII уровня; angle – поворот ствола в градусах, scale – px картинки на px мира. */
  tower(id: TowerId, level: number, angle = 0, scale = TOWER_SCALE): Promise<Sprite> {
    return this.grab((c) => {
      createTowerArtSample(this.scene, c, id, level, false, false, true).setAngle(angle);
    }, scale).then((s) => {
      // свечение дула в игре обрезано рамкой картинки – край смягчается
      const ctx = s.getContext('2d')!;
      ctx.globalCompositeOperation = 'destination-in';
      ctx.translate(SPRITE_PX / 2, SPRITE_PX / 2);
      ctx.rotate((angle * Math.PI) / 180);
      const g = ctx.createLinearGradient(76 * scale, 0, 86 * scale, 0);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = id === 'syringe' ? '#000' : g;
      ctx.fillRect(-SPRITE_PX, -SPRITE_PX, SPRITE_PX * 2, SPRITE_PX * 2);
      return s;
    });
  }

  /** Бактерия, вписанная в круг радиуса radius px. */
  germ(kind: StyleKind, radius = 420): Promise<Sprite> {
    return this.grab((c) => c.add(styleIcon(this.scene, kind, radius)), 1);
  }

  /** Босс главы 10 «Перевёртыш» или «Хамелеон». */
  boss(which: 'turncoat' | 'chameleon' | 'shell', radius = 420): Promise<Sprite> {
    return this.grab((c) => {
      const kind: StyleKind = 'giant';
      const key = styleCh10Key(this.scene, kind, which, 6);
      const box = styleBodyBox(kind);
      c.add(this.scene.add.image(0, 0, key).setOrigin(-box.x / box.w, -box.y / box.h).setScale(radius / CONFIG.types.giant.radius / CONFIG.camera.zoomMax));
    }, 1);
  }
}
