import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { ELLIPSE, paintSpace, paintSpark, TILTS } from '../atomParts';
import { CONFIG } from '../config';
import { textStyle } from '../screens';
import { settings } from '../settings';
import { TEXT_COLORS } from '../theme';

/** Общее для экранов в языке «Атома»: раскладка, холст экрана, фон, имя под мышью и электроны на наклонных орбитах. */

const { width: W, height: H } = CONFIG.screen;

/**
 * Раскладка экранов «Улучшения» и «Выбор уровня» (экран игры 1280×720): слева почти на всю высоту — окно с атомом, над ним заголовок; справа счёт, карточка выбранного, «В меню» и «Играть».
 */
export const VIEW = { x: 20, y: 72, w: 850, h: 632 };
export const MID = { x: VIEW.x + VIEW.w / 2, y: VIEW.y + VIEW.h / 2 };
export const DETAIL = { x: 890, y: 72, w: 370, h: 538 };
export const DETAIL_MID = DETAIL.x + DETAIL.w / 2;
export const MENU_BTN = { x: 965, y: 665, w: 150, h: 78 };
export const PLAY_BTN = { x: 1156, y: 665, w: 208, h: 78 };
/** Верхняя строка: заголовок над окном и счёт над карточкой. */
export const HEAD_Y = 36;
/** По два электрона на каждой наклонной орбите, оборот за столько секунд. */
const PER_ORBIT = 2;
const TURN_SEC = 26;
const SPARK = 14;

/** Холст, который живёт, пока открыт экран: картинка большая и нужна только ему. */
export function sceneCanvas(scene: Phaser.Scene, key: string, w: number, h: number): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
  return scene.textures.createCanvas(key, w, h)!;
}

/** Картинка одного окна: рисуется при его открытии, текстура исчезает вместе с ней. */
export function windowArt(scene: Phaser.Scene, key: string, box: ArtBox, draw: (c: CanvasRenderingContext2D) => void): Phaser.GameObjects.Image {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const image = artImage(scene, bakeCanvasArt(scene, key, box, draw, 1), box);
  image.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(key));
  return image;
}

/** Фон на весь экран — то же тёмно-синее небо, что в окне древа. */
export function spaceBackdrop(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const box = { x: 0, y: 0, w: W, h: H };
  return artImage(scene, bakeCanvasArt(scene, 'atom-space', box, (c) => paintSpace(c, W, H), 0.5), box);
}

/** Рамка окна с атомом и маска: рисунок не выходит за её скруглённые углы. */
export function viewMask(scene: Phaser.Scene): Phaser.Display.Masks.GeometryMask {
  return scene.make.graphics({ x: 0, y: 0 }, false).fillStyle(0xffffff, 1).fillRoundedRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 18).createGeometryMask();
}
export function viewFrame(scene: Phaser.Scene): void {
  scene.add.graphics().lineStyle(3, 0x4f80d4, 1).strokeRoundedRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 18);
}

/** Имя узла под мышью: плашка над узлом, у верхнего края окна — под ним. */
export class Tip {
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.box = scene.add.graphics();
    this.text = scene.add.text(0, 0, '', textStyle(22, TEXT_COLORS.main, false)).setOrigin(0.5);
    this.hide();
  }

  hide(): void {
    this.box.setVisible(false);
    this.text.setVisible(false);
  }

  /** `r` — радиус узла на экране. */
  show(name: string, x: number, y: number, r: number): void {
    this.text.setText(name).setVisible(true);
    const w = this.text.width + 24;
    const h = 34;
    const cx = Phaser.Math.Clamp(x, VIEW.x + w / 2 + 6, VIEW.x + VIEW.w - w / 2 - 6);
    const cy = y - r - 14 - h / 2 < VIEW.y + 4 ? y + r + 14 + h / 2 : y - r - 14 - h / 2;
    this.text.setPosition(cx, cy);
    this.box.setVisible(true).clear().fillStyle(0x0b1638, 0.96).fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 10).lineStyle(2, 0x6f9de6, 1).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 10);
  }
}

/** Электроны, бегущие по трём наклонным орбитам; в режиме «Без вспышек и тряски» стоят на концах орбит. */
export class Sparks {
  readonly images: Phaser.GameObjects.Image[];

  constructor(private readonly scene: Phaser.Scene) {
    const box = squareBox(SPARK);
    const key = bakeCanvasArt(scene, 'atom-spark', box, (c) => paintSpark(c, SPARK), 1);
    this.images = Array.from({ length: TILTS.length * PER_ORBIT }, () => artImage(scene, key, box));
  }

  /** Ставит электроны на орбиты с длинной полуосью `reach` вокруг (x0, y0). `room` — сколько до ближайшего ядра или башни: у их края электрон гаснет и проходит за ними. */
  move(x0: number, y0: number, reach: number, zoom: number, room: (x: number, y: number) => number): void {
    const turn = settings.calm ? 0 : (this.scene.time.now / 1000 / TURN_SEC) * Math.PI * 2;
    this.images.forEach((spark, i) => {
      const a = turn + ((i % PER_ORBIT) * Math.PI * 2) / PER_ORBIT;
      const tilt = (TILTS[Math.floor(i / PER_ORBIT)] * Math.PI) / 180;
      const [ex, ey] = [Math.cos(a) * reach, Math.sin(a) * reach * ELLIPSE];
      const x = ex * Math.cos(tilt) - ey * Math.sin(tilt);
      const y = ex * Math.sin(tilt) + ey * Math.cos(tilt);
      spark.setPosition(x0 + x, y0 + y).setScale(1 / zoom).setAlpha(Phaser.Math.Clamp((room(x, y) * zoom) / 12, 0, 1));
    });
  }
}
