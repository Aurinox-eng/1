import type Phaser from 'phaser';
import { bakeCanvasArt, type ArtBox } from '../art';
import type { BossId, KindId } from '../config';
import { settings } from '../settings';
import { ADD, hasLook } from './battleArt';
import { BUGS, paintBug, type BugId } from './bugArt';
import { softDot } from './glow';

const BOSSES: Partial<Record<BossId, BugId>> = { colony: 'colony', rodLeader: 'leader', armadillo: 'armadillo', swarmQueen: 'queen', giantColony: 'giant' };
/** Плотность кадров: мелкие тела рисуются плотнее, боссы — реже; ряд кадров не шире 2048 точек. */
const DENSITY = { small: 2.25, boss: 1.75, bossFrom: 50, row: 2048 };
/** Ореол под телом: радиус в долях тела и яркость. */
const HALO = { size: 2.5, alpha: 0.2, bossAlpha: 0.3 };
/** Вспышка тела от попадания, секунд; чаще этого не повторяется. */
const HIT_SEC = 0.13;
const HIT_GAP_SEC = 0.11;

function idOf(scene: Phaser.Scene, kind: KindId, boss: BossId | null): BugId | null {
  if (!hasLook(scene)) return null;
  const id = boss ? BOSSES[boss] : (kind as string);
  return id && id in BUGS ? (id as BugId) : null;
}

/** Цвет вида (для капель и вспышек); null — вид ещё в прежнем рисунке. */
export function bugGlow(scene: Phaser.Scene, kind: KindId, boss: BossId | null = null): number | null {
  const id = idOf(scene, kind, boss);
  return id ? BUGS[id].color : null;
}

/** Кадры движения вида одной картинкой (`f0`, `f1`…): рисуются один раз. `limit` — сколько кадров дорисовать за этот вызов. */
function sheetOf(scene: Phaser.Scene, id: BugId, limit = Infinity): { key: string; density: number; ready: boolean } {
  const { r, w, h, cy, frames } = BUGS[id];
  const density = r < DENSITY.bossFrom ? DENSITY.small : DENSITY.boss;
  const key = `flat-bug-${id}`;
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

/** Рисует виды заранее, по кадру за вызов: выход нового вида или босса не останавливает игру. `false` — всё готово. */
export function warmBugs(scene: Phaser.Scene): boolean {
  for (const id of Object.keys(BUGS) as BugId[]) if (!sheetOf(scene, id, 0).ready) return sheetOf(scene, id, 1) !== null;
  return false;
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

  static of(scene: Phaser.Scene, kind: KindId, boss: BossId | null, radius: number): BugView | null {
    const id = idOf(scene, kind, boss);
    return id ? new BugView(scene, id, radius, boss !== null) : null;
  }

  private constructor(scene: Phaser.Scene, id: BugId, radius: number, boss: boolean) {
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
