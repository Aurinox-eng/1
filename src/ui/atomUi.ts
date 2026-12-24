import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { COLOR, ELLIPSE, paintComet, paintNight, paintStars, paintTwinkle, seeded, TILTS, tint } from '../atomParts';
import { CONFIG } from '../config';
import { textStyle } from '../screens';
import { settings } from '../settings';
import { flourish } from './skin';

/** Общие части экранов в виде звёздного атласа («Улучшения», меню, выбор уровня, «Альманах»): раскладка экрана, небо с глубиной, заголовок, кометы на орбитах, мерцание узлов, имя под мышью. */

const { width: W, height: H } = CONFIG.screen;

/** Раскладка «Улучшений» и выбора уровня, экран 1280×720: слева почти на всю высоту — древо или карта, над ними заголовок; справа счёт, карточка выбранного, «В меню» и «Играть». */
export const VIEW = { x: 20, y: 72, w: 850, h: 632 };
export const MID = { x: VIEW.x + VIEW.w / 2, y: VIEW.y + VIEW.h / 2 };
export const DETAIL = { x: 890, y: 72, w: 370, h: 538 };
export const DETAIL_MID = DETAIL.x + DETAIL.w / 2;
export const MENU_BTN = { x: 965, y: 665, w: 150, h: 78 };
export const PLAY_BTN = { x: 1156, y: 665, w: 208, h: 78 };
/** Верхняя строка: заголовок над окном и счёт над карточкой. */
export const HEAD_Y = 36;
/** Докуда вправо видно древо: дальше карточка. */
const SIGHT = DETAIL.x - 6;

/** Холст, который живёт, пока открыт экран: картинка большая и нужна только ему. */
export function sceneCanvas(scene: Phaser.Scene, key: string, w: number, h: number): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
  return scene.textures.createCanvas(key, w, h)!;
}

/** Заголовок экрана: золотая надпись с росчерками по сторонам. */
export function pageTitle(scene: Phaser.Scene, x: number, y: number, text: string, size: number): Phaser.GameObjects.Text {
  const title = scene.add.text(x, y, text, textStyle(size, COLOR.gold)).setOrigin(0.5);
  for (const side of [-1, 1]) flourish(scene, x + side * (title.width / 2 + 18), y, side);
  return title;
}

/** Во сколько раз крупные звёзды сдвигаются меньше древа. */
const DEPTH = 0.13;

/** Небо: туманности и мелкие звёзды стоят, крупные звёзды и мерцающие сдвигаются вслед за древом медленнее его — видна глубина. */
export class Sky {
  /** Крупные звёзды отдельным слоем — только там, где небо сдвигается: лишний слой на весь экран замедляет каждый кадр. */
  private readonly stars: Phaser.GameObjects.TileSprite | null;
  private readonly lights: { image: Phaser.GameObjects.Image; x: number; y: number; speed: number; phase: number; power: number }[];

  /** `heart` — середина экрана, вокруг неё небо светлее. `deep` — небо сдвигается вслед за древом; иначе крупные звёзды нарисованы на той же картинке. */
  constructor(private readonly scene: Phaser.Scene, heart: { x: number; y: number } = MID, deep = false) {
    const box = { x: 0, y: 0, w: W, h: H };
    const n = 512;
    const stars = bakeCanvasArt(scene, 'tree-stars', { x: 0, y: 0, w: n, h: n }, (c) => paintStars(c, n, n, 46, 0.7, 1.5, 19), 1);
    const night = bakeCanvasArt(scene, `night-${heart.x}-${heart.y}${deep ? '-deep' : ''}`, box, (c) => {
      paintNight(c, W, H, heart.x, heart.y);
      paintStars(c, W, H, 820, 0.4, 0.95, 7);
      if (deep) return;
      const tile = scene.textures.get(stars).getSourceImage() as HTMLCanvasElement;
      for (let x = 0; x < W; x += n) for (let y = 0; y < H; y += n) c.drawImage(tile, x, y);
    }, 1);
    artImage(scene, night, box);
    this.stars = deep ? scene.add.tileSprite(W / 2, H / 2, W, H, stars) : null;
    const light = squareBox(24);
    const key = bakeCanvasArt(scene, 'tree-twinkle', light, (c) => paintTwinkle(c, 22, '#dfe9ff'), 1);
    const random = seeded(23);
    this.lights = Array.from({ length: 18 }, () => ({ image: artImage(scene, key, light), x: random() * W, y: random() * H, speed: 0.5 + random() * 1.1, phase: random() * 7, power: 0.25 + 0.55 * random() ** 2 }));
    for (const l of this.lights) l.image.setScale(0.35 + 0.65 * l.power);
  }

  /** `pan` — сдвиг древа, `near` — во сколько раз оно крупнее общего вида. */
  move(pan: { x: number; y: number }, near: number): void {
    this.stars?.setTilePosition(-pan.x * DEPTH, -pan.y * DEPTH).setTileScale(near ** 0.1);
    const now = settings.calm ? 0 : this.scene.time.now / 1000;
    for (const l of this.lights) {
      const [x, y] = [l.x + pan.x * DEPTH, l.y + pan.y * DEPTH];
      l.image.setPosition(((x % W) + W) % W, ((y % H) + H) % H).setAlpha(l.power * (0.62 + 0.38 * Math.sin(now * l.speed + l.phase)));
    }
  }
}

/** Где видно древо: до карточки справа. */
export function viewMask(scene: Phaser.Scene): Phaser.Display.Masks.GeometryMask {
  return scene.make.graphics({ x: 0, y: 0 }, false).fillStyle(0xffffff, 1).fillRect(0, 0, SIGHT, H).createGeometryMask();
}

/** Древо гаснет у верхней строки и у карточки: рамки вокруг него нет. */
export function viewFade(scene: Phaser.Scene): void {
  // переход идёт в одну сторону: узкая полоска растягивается на всю длину
  const veil = (key: string, w: number, h: number, stops: [number, number][], down: boolean): Phaser.GameObjects.Image => {
    const box = { x: 0, y: 0, w: down ? 4 : w, h: down ? h : 4 };
    const art = bakeCanvasArt(scene, key, box, (c) => {
      const g = c.createLinearGradient(0, 0, down ? 0 : w, down ? h : 0);
      for (const [k, alpha] of stops) g.addColorStop(k, tint(COLOR.night, alpha));
      c.fillStyle = g;
      c.fillRect(0, 0, box.w, box.h);
    }, 1);
    return artImage(scene, art, box).setDisplaySize(w, h);
  };
  veil('tree-veil-top', W, VIEW.y + 6, [[0, 0.96], [0.7, 0.86], [1, 0]], true);
  veil('tree-veil-side', 70, H, [[0, 0], [1, 0.94]], false).setX(SIGHT - 70);
  scene.add.rectangle(SIGHT, 0, W - SIGHT, H, Phaser.Display.Color.HexStringToColor(COLOR.night).color, 0.6).setOrigin(0);
}

/** Имя узла под мышью: плашка над узлом, у верхнего края окна — под ним. */
export class Tip {
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.box = scene.add.graphics();
    this.text = scene.add.text(0, 0, '', textStyle(22, COLOR.cream, false)).setOrigin(0.5);
    this.hide();
  }

  hide(): void {
    this.box.setVisible(false);
    this.text.setVisible(false);
  }

  /** `r` — радиус узла на экране. */
  show(name: string, x: number, y: number, r: number): void {
    this.text.setText(name).setVisible(true);
    const w = this.text.width + 26;
    const h = 36;
    const cx = Phaser.Math.Clamp(x, VIEW.x + w / 2 + 6, VIEW.x + VIEW.w - w / 2 - 6);
    const cy = y - r - 14 - h / 2 < VIEW.y + 4 ? y + r + 14 + h / 2 : y - r - 14 - h / 2;
    this.text.setPosition(cx, cy);
    this.box.setVisible(true).clear().fillStyle(0x07090f, 0.95).fillRect(cx - w / 2, cy - h / 2, w, h).lineStyle(1.5, 0xa98f58, 1).strokeRect(cx - w / 2, cy - h / 2, w, h);
    // ромбы на концах, как у рамок этого экрана
    for (const side of [-1, 1]) {
      const px = cx + (side * w) / 2;
      this.box.fillStyle(0xd9b46c, 1).fillPoints([{ x: px, y: cy - 5 }, { x: px + 5, y: cy }, { x: px, y: cy + 5 }, { x: px - 5, y: cy }].map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
    }
  }
}

/** По две кометы на каждой наклонной орбите, оборот за столько секунд. */
const PER_ORBIT = 2;
const TURN_SEC = 34;

/** Электроны «Атома» — кометы на трёх наклонных орбитах; в режиме «Без вспышек и тряски» стоят на месте. */
export class Comets {
  readonly images: Phaser.GameObjects.Image[];

  constructor(private readonly scene: Phaser.Scene) {
    const box = { x: -84, y: -14, w: 98, h: 28 };
    const key = bakeCanvasArt(scene, 'tree-comet', box, (c) => paintComet(c, 82, 26), 1);
    this.images = Array.from({ length: TILTS.length * PER_ORBIT }, () => artImage(scene, key, box));
  }

  /** `reach` — длинная полуось орбит, `room` — сколько до ближайшего созвездия или ядра: у их края комета гаснет и проходит за ними. */
  move(reach: number, zoom: number, room: (x: number, y: number) => number): void {
    const turn = settings.calm ? 0.6 : (this.scene.time.now / 1000 / TURN_SEC) * Math.PI * 2;
    this.images.forEach((image, i) => {
      const a = turn + ((i % PER_ORBIT) * Math.PI * 2) / PER_ORBIT + Math.floor(i / PER_ORBIT) * 1.1;
      const tilt = (TILTS[Math.floor(i / PER_ORBIT)] * Math.PI) / 180;
      const turned = (ex: number, ey: number): [number, number] => [ex * Math.cos(tilt) - ey * Math.sin(tilt), ex * Math.sin(tilt) + ey * Math.cos(tilt)];
      const [x, y] = turned(Math.cos(a) * reach, Math.sin(a) * reach * ELLIPSE);
      const [vx, vy] = turned(-Math.sin(a), Math.cos(a) * ELLIPSE);
      image.setPosition(x, y).setRotation(Math.atan2(vy, vx)).setScale(0.8 / zoom).setAlpha(Phaser.Math.Clamp((room(x, y) * zoom) / 16, 0, 0.9));
    });
  }
}

/** Дыхание света у узлов, которые можно взять. */
export class Breath {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private readonly key: string;
  private readonly box = squareBox(32);
  private used = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly parent: Phaser.GameObjects.Container) {
    this.key = bakeCanvasArt(scene, 'tree-breath', this.box, (c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
      for (const [k, alpha] of [[0, 0], [0.34, 0.1], [0.44, 0.8], [0.6, 0.28], [1, 0]]) g.addColorStop(k, tint(COLOR.ready, alpha));
      c.fillStyle = g;
      c.fillRect(-32, -32, 64, 64);
    }, 1);
  }

  /** Узлы в координатах древа, `r` — радиус там же. */
  place(nodes: { x: number; y: number; r: number }[]): void {
    this.used = nodes.length;
    nodes.forEach((n, i) => {
      if (!this.images[i]) {
        this.images[i] = artImage(this.scene, this.key, this.box);
        this.parent.addAt(this.images[i], 0);
      }
      this.images[i].setVisible(true).setPosition(n.x, n.y).setScale((n.r * 1.25) / 14);
    });
    for (let i = nodes.length; i < this.images.length; i++) this.images[i].setVisible(false);
  }

  update(): void {
    const k = settings.calm ? 0.5 : 0.5 + 0.5 * Math.sin((this.scene.time.now / 1000) * 2.4);
    for (let i = 0; i < this.used; i++) this.images[i].setAlpha(0.15 + 0.75 * k);
  }
}
