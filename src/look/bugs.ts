import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { CONFIG, type BossId, type KindId } from '../config';
import { settings } from '../settings';
import { ADD, hasLook } from './battleArt';
import { BUGS, paintBug, type BugId } from './bugArt';
import { huesOf } from './bugBrush';
import { shields } from './bugShapes';
import { softDot } from './glow';
import { TAU, line, polar, type Point } from './pen';

/** Плотность кадров: мелкие тела рисуются плотнее, боссы — реже; ряд кадров не шире 2048 точек. */
const DENSITY = { small: 2.25, boss: 1.5, bossFrom: 40, row: 2048 };
const PREFIX = 'flat-bug-';
/** Ореол под телом: радиус в долях тела и яркость. */
const HALO = { size: 2.5, alpha: 0.2, bossAlpha: 0.3 };
/** Вспышка тела от попадания, секунд; чаще этого не повторяется. */
const HIT_SEC = 0.13;
const HIT_GAP_SEC = 0.11;

/** Цвет вида (для капель и вспышек); null — бой в прежнем виде. */
export const bugGlow = (scene: Phaser.Scene, kind: KindId, boss: BossId | null = null): number | null => (hasLook(scene) ? BUGS[boss ?? kind].color : null);

/** Кто выйдет на поле за бой: виды и боссы волн и все, кого они выпускают. */
export function castOf(kinds: readonly KindId[], bosses: readonly BossId[]): BugId[] {
  const cast = new Set<BugId>();
  const add = (kind: KindId | undefined): void => {
    if (!kind || cast.has(kind)) return;
    cast.add(kind);
    const { splitCount, brewCount } = CONFIG.types[kind];
    if (splitCount > 0) add('coccus');
    if (brewCount > 0) add('swarm');
    if (kind === 'nester') add('egg');
    if (kind === 'egg') add(CONFIG.eggRules.hatchKind);
  };
  kinds.forEach(add);
  for (const id of bosses) {
    cast.add(id);
    const { burstKind, spawnKind, eggCount, phases = [] } = CONFIG.bosses[id];
    for (const kind of [burstKind, spawnKind, eggCount ? 'egg' : undefined, ...phases.map((p) => p.spawnKind)] as const) add(kind);
  }
  return [...cast];
}

/** Кадры движения вида одной картинкой (`f0`, `f1`…): рисуются один раз. `limit` — сколько кадров дорисовать за этот вызов. */
function sheetOf(scene: Phaser.Scene, id: BugId, limit = Infinity): { key: string; density: number; ready: boolean } {
  const { r, w, h, cy, frames } = BUGS[id];
  const density = r < DENSITY.bossFrom ? DENSITY.small : DENSITY.boss;
  const key = PREFIX + id;
  const [fw, fh] = [Math.ceil(w * r * density), Math.ceil(h * r * density)];
  const cols = Math.min(frames, Math.floor(DENSITY.row / fw));
  const texture = (scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, cols * fw, Math.ceil(frames / cols) * fh)) as Phaser.Textures.CanvasTexture;
  const state = texture.customData as { drawn?: number };
  let drawn = state.drawn ?? 0;
  if (drawn === frames) return { key, density, ready: true };
  const c = texture.getContext();
  for (const end = Math.min(frames, drawn + limit); drawn < end; drawn++) {
    const [x, y] = [(drawn % cols) * fw, Math.floor(drawn / cols) * fh];
    c.save();
    c.beginPath();
    c.rect(x, y, fw, fh);
    c.clip();
    c.translate(x + fw / 2, y + fh * cy);
    c.scale(density, density);
    paintBug(c, id, drawn / frames, density);
    c.restore();
    texture.add(`f${drawn}`, 0, x, y, fw, fh);
  }
  state.drawn = drawn;
  if (drawn === frames) texture.refresh();
  return { key, density, ready: drawn === frames };
}

/** Рисует виды боя заранее, по кадру за вызов: выход нового вида или босса не останавливает игру. `false` — всё готово. */
export function warmBugs(scene: Phaser.Scene, cast: readonly BugId[]): boolean {
  for (const id of cast) if (!sheetOf(scene, id, 0).ready) return sheetOf(scene, id, 1) !== null;
  return false;
}
/** Убирает из памяти рисунки, которых в этом бою не будет. */
export function dropBugs(scene: Phaser.Scene, cast: readonly BugId[]): void {
  const keep = new Set(cast.map((id) => PREFIX + id));
  for (const key of scene.textures.getTextureKeys()) if (key.startsWith(PREFIX) && !keep.has(key)) scene.textures.remove(key);
}

/** Обод вокруг тела: броня — кольцо пластин, заряд — молнии (глушит башни). Рисунок белый, радиус тела в нём 100. */
export type Girdle = 'armor' | 'charge';
const GIRDLE = { r: 100, box: squareBox(132), density: 1.5, at: 1.12, spin: 0.35 };
function girdleImage(scene: Phaser.Scene, name: Girdle): Phaser.GameObjects.Image {
  const { r, box, density, at } = GIRDLE;
  const key = bakeCanvasArt(scene, `flat-girdle-${name}`, box, (c) => {
    if (name === 'armor') return shields(c, density, huesOf(0xffffff), r, 10, 0, at, 0.075, 0.8);
    c.lineJoin = 'round';
    for (let i = 0; i < 9; i++) {
      const bolt = [0, 1, 2, 3, 4, 5].map((q): Point => polar(((i + q * 0.14) * TAU) / 9, r * (at + (q % 2 ? 0.07 : -0.05))));
      c.shadowColor = '#ffffff';
      c.shadowBlur = 8 * density;
      line(c, 3.2, '#ffffff', ...bolt);
    }
  }, density);
  return artImage(scene, key, box);
}
/** Слой привыкания Устойчивой: тонкие дуги снаружи тела, `n` — сколько слоёв. Радиус тела в рисунке 24. */
function crustImage(scene: Phaser.Scene, n: number): Phaser.GameObjects.Image {
  const r = BUGS.resistant.r;
  const box = squareBox(r * (1.2 + n * 0.17));
  const key = bakeCanvasArt(scene, `flat-crust-${n}`, box, (c) => {
    for (let i = 0; i < n; i++) shields(c, DENSITY.small, huesOf(BUGS.resistant.color), r, 6 + i, i * 0.09, 1.2 + i * 0.17, 0.07, 0.8);
  }, DENSITY.small);
  return artImage(scene, key, box);
}
/** Трещина на яйце: вот-вот вылупится. */
function crackImage(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const { r, color } = BUGS.egg;
  const box = squareBox(r * 1.3);
  const key = bakeCanvasArt(scene, 'flat-egg-crack', box, (c) => {
    const { hot } = huesOf(color);
    c.lineCap = c.lineJoin = 'round';
    c.shadowColor = hot;
    c.shadowBlur = r * 0.4 * DENSITY.small;
    line(c, r * 0.16, '#ffffff', ...([[-0.86, -0.06], [-0.5, -0.3], [-0.24, 0.02], [0.06, -0.3], [0.34, 0.04], [0.58, -0.24], [0.88, 0.02]] as const).map(([x, y]): Point => [x * r, y * r]));
  }, DENSITY.small);
  return artImage(scene, key, box);
}

/** Полоска прочности: рамка картинки, толщина на поле, отступ под телом, доля прочности, с которой она красная. */
const BAR = { box: { x: 0, y: -6, w: 96, h: 12 } as ArtBox, thick: 4, gap: 7, low: 0.25, red: 0xff5a4a, back: 0x02040c };

/** Полоска прочности плоского боя: тонкая, со скруглёнными концами, цвета самой бактерии; на исходе — красная. */
export class BugBar {
  readonly parts: Phaser.GameObjects.Image[];
  private readonly back: Phaser.GameObjects.Image;
  private readonly fill: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    private readonly width: number,
    private readonly color: number,
  ) {
    const key = bakeCanvasArt(scene, 'flat-bar', BAR.box, (c) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.roundRect(0, -6, 96, 12, 6);
      c.fill();
    }, 1);
    const make = (): Phaser.GameObjects.Image => scene.add.image(-width / 2, 0, key).setOrigin(0, 0.5);
    this.back = make().setTint(BAR.back).setAlpha(0.72).setX(-width / 2 - 1.5).setScale((width + 3) / 96, (BAR.thick + 3) / 12);
    this.fill = make();
    this.parts = [this.back, this.fill];
  }

  /** `below` — сколько от середины тела до его нижнего края. */
  place(below: number): void {
    for (const part of this.parts) part.setY(below + BAR.gap);
  }

  show(share: number | null): void {
    for (const part of this.parts) part.setVisible(share !== null);
    if (share === null) return;
    this.fill.setScale((this.width * Math.max(share, 0.06)) / 96, BAR.thick / 12).setTint(share > BAR.low ? this.color : BAR.red);
  }
}

/** Плоская бактерия: кадры движения, ореол своего цвета и вспышка от попаданий. Лежит в `shape` бактерии (он задаёт размер босса и смену при делении). */
export class BugView {
  readonly along: boolean;
  /** Цвет вида. */
  readonly color: number;
  /** Полудлина и полуширина тела, пикселей мира. */
  private readonly half: readonly [number, number];
  readonly body: Phaser.GameObjects.Image;
  private readonly next: Phaser.GameObjects.Image | null = null;
  private readonly flash: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly frames: number;
  private readonly fps: number;
  private clock = Math.random() * 20;
  private hot = 0;
  private wait = 0;
  private shown = -1;

  private girdle: { name: Girdle; image: Phaser.GameObjects.Image } | null = null;
  private crust: Phaser.GameObjects.Image | null = null;

  static of(scene: Phaser.Scene, kind: KindId, boss: BossId | null, radius: number): BugView | null {
    return hasLook(scene) ? new BugView(scene, boss ?? kind, radius, boss !== null) : null;
  }

  private constructor(
    private readonly scene: Phaser.Scene,
    id: BugId,
    radius: number,
    boss: boolean,
  ) {
    const { r, cy, color, frames, fps, along, half } = BUGS[id];
    this.color = color;
    this.half = [half[0] * radius, half[1] * radius];
    this.frames = frames;
    this.fps = fps * (0.9 + Math.random() * 0.2);
    this.along = along === true;
    const { key, density } = sheetOf(scene, id);
    const make = (): Phaser.GameObjects.Image => scene.add.image(0, 0, key, 'f0').setOrigin(0.5, cy).setScale(radius / r / density);
    this.halo = scene.add.image(0, 0, softDot(scene)).setTint(color).setBlendMode(ADD).setAlpha(boss ? HALO.bossAlpha : HALO.alpha).setScale((radius * HALO.size) / 64);
    this.body = make();
    // у боссов соседние кадры плавно переходят друг в друга: на крупном теле смена кадров была бы видна
    if (boss) this.next = make();
    this.flash = make().setBlendMode(ADD).setVisible(false);
    this.step(0);
  }

  get parts(): Phaser.GameObjects.Image[] {
    return [this.halo, this.body, ...(this.next ? [this.next] : []), this.flash];
  }

  /** Обод брони или заряда у босса; null — снят. `shape` — контейнер тела. */
  wear(name: Girdle | null, shape: Phaser.GameObjects.Container): void {
    if ((this.girdle?.name ?? null) === name) return;
    this.girdle?.image.destroy();
    this.girdle = null;
    if (!name) return;
    const image = girdleImage(this.scene, name);
    image.setScale((image.scaleX * Math.max(...this.half)) / GIRDLE.r).setTint(this.color);
    shape.add(image);
    this.girdle = { name, image };
  }

  /** Сколько слоёв привыкания на Устойчивой. */
  setCrust(n: number, shape: Phaser.GameObjects.Container): void {
    this.crust?.destroy();
    this.crust = n > 0 ? crustImage(this.scene, n) : null;
    if (this.crust) shape.add(this.crust);
  }

  /** Яйцо треснуло. */
  crack(): Phaser.GameObjects.Image {
    return crackImage(this.scene);
  }

  /** Сколько от середины тела до его нижнего края при таком повороте. */
  below(rotation: number): number {
    const [long, wide] = this.half;
    const [ca, sa] = [Math.cos(rotation) * long, Math.sin(rotation) * wide];
    return Math.sqrt(ca * ca + sa * sa);
  }

  /** Попадание: тело вспыхивает. */
  hit(): void {
    if (this.wait > 0 || settings.calm) return;
    this.hot = HIT_SEC;
    this.wait = HIT_SEC + HIT_GAP_SEC;
    this.flash.setVisible(true);
  }

  /** Шаг движения; `still` — заморожена или приклеена: кадр стоит. */
  step(dt: number, still = false): void {
    if (!still) this.clock += dt * this.fps;
    if (this.girdle) this.girdle.image.rotation += dt * GIRDLE.spin;
    const at = this.clock % this.frames;
    const frame = Math.floor(at);
    if (frame !== this.shown) {
      this.shown = frame;
      this.body.setFrame(`f${frame}`, false, false);
      this.next?.setFrame(`f${(frame + 1) % this.frames}`, false, false);
    }
    this.next?.setAlpha(at - frame);
    if (this.wait > 0) this.wait -= dt;
    if (this.hot <= 0) return;
    this.hot -= dt;
    if (this.hot <= 0) this.flash.setVisible(false);
    else this.flash.setFrame(`f${frame}`, false, false).setAlpha((0.85 * this.hot) / HIT_SEC);
  }
}
