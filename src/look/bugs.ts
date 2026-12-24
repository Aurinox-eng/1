import type Phaser from 'phaser';
import type { BossId, KindId } from '../config';
import { settings } from '../settings';
import { ADD, hasLook } from './battleArt';
import { cutFrames } from './files';
import SHEET_LIST from './battle/sheets.json';
import { softDot } from './glow';

/** Лист кадров бактерии: сколько кадров и колонок, размер кадра, где в кадре середина тела (доли) и сколько точек картинки приходится на радиус тела. */
interface Sheet {
  frames: number;
  cols: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  r: number;
}
type SheetId = 'coccus' | 'rod' | 'swarm' | 'runner' | 'splitter' | 'armored' | 'slick' | 'colony' | 'leader' | 'armadillo' | 'queen' | 'giant';
const SHEETS: Partial<Record<SheetId, Sheet>> = SHEET_LIST;
/** Кадров в секунду; тело вытянуто по ходу (голова в кадре — вверх, игра поворачивает его по дорожке); цвет свечения. */
interface Motion {
  fps: number;
  along?: boolean;
  glow: number;
}
const MOTION: Record<SheetId, Motion> = {
  coccus: { fps: 13, glow: 0x2dff7a },
  rod: { fps: 15, along: true, glow: 0x3f9dff },
  swarm: { fps: 20, along: true, glow: 0x35ffe0 },
  runner: { fps: 20, along: true, glow: 0xff4fc0 },
  splitter: { fps: 15, glow: 0xffa030 },
  armored: { fps: 11, glow: 0x9a5cff },
  slick: { fps: 13, along: true, glow: 0xb8ff2e },
  colony: { fps: 11, glow: 0x2dff7a },
  leader: { fps: 13, along: true, glow: 0x3f9dff },
  armadillo: { fps: 10, glow: 0x9a5cff },
  queen: { fps: 12, glow: 0x35ffe0 },
  giant: { fps: 10, glow: 0x2dff8a },
};
const BOSSES: Partial<Record<BossId, SheetId>> = { colony: 'colony', rodLeader: 'leader', armadillo: 'armadillo', swarmQueen: 'queen', giantColony: 'giant' };

/** Вспышка тела от попадания, секунд; чаще этого не повторяется. */
const HIT_SEC = 0.13;
const HIT_GAP_SEC = 0.11;

function sheetOf(scene: Phaser.Scene, kind: KindId, boss: BossId | null): SheetId | null {
  if (!hasLook(scene)) return null;
  const id = boss ? BOSSES[boss] : (kind as SheetId);
  return id && SHEETS[id] ? id : null;
}

/** Цвет свечения вида (для капель и вспышек); null — вид ещё в прежнем рисунке. */
export function bugGlow(scene: Phaser.Scene, kind: KindId, boss: BossId | null = null): number | null {
  const id = sheetOf(scene, kind, boss);
  return id ? MOTION[id].glow : null;
}

/** Объёмная бактерия: кадры готовой модели, ореол своего цвета и вспышка от попаданий. Лежит в `shape` бактерии (он задаёт размер боссов). */
export class BugView {
  readonly along: boolean;
  readonly body: Phaser.GameObjects.Image;
  private readonly next: Phaser.GameObjects.Image | null = null;
  private readonly flash: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly sheet: Sheet;
  private readonly fps: number;
  private clock = Math.random() * 20;
  private hot = 0;
  private wait = 0;
  private shown = -1;

  static of(scene: Phaser.Scene, kind: KindId, boss: BossId | null, radius: number): BugView | null {
    const id = sheetOf(scene, kind, boss);
    return id ? new BugView(scene, id, radius, boss !== null) : null;
  }

  private constructor(scene: Phaser.Scene, id: SheetId, radius: number, boss: boolean) {
    this.sheet = SHEETS[id]!;
    const { frames, cols, w, h, cx, cy, r } = this.sheet;
    const { fps, along, glow } = MOTION[id];
    this.fps = fps * (0.9 + Math.random() * 0.2);
    this.along = along === true;
    const key = cutFrames(scene, `bug-${id}`, w, h, frames, cols);
    const make = (): Phaser.GameObjects.Image => scene.add.image(0, 0, key, 'f0').setOrigin(cx, cy).setScale(radius / r);
    this.halo = scene.add.image(0, 0, softDot(scene)).setTint(glow).setBlendMode(ADD).setAlpha(boss ? 0.34 : 0.22).setScale((radius * (boss ? 3.1 : 2.7)) / 64);
    this.body = make();
    // у боссов соседние кадры плавно переходят друг в друга: на крупном теле смена кадров была бы видна
    if (boss) this.next = make();
    this.flash = make().setBlendMode(ADD).setVisible(false);
    this.step(0);
  }

  get parts(): Phaser.GameObjects.Image[] {
    return [this.halo, this.body, ...(this.next ? [this.next] : []), this.flash];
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
    const at = this.clock % this.sheet.frames;
    const frame = Math.floor(at);
    if (frame !== this.shown) {
      this.shown = frame;
      this.body.setFrame(`f${frame}`, false, false);
      this.next?.setFrame(`f${(frame + 1) % this.sheet.frames}`, false, false);
    }
    this.next?.setAlpha(at - frame);
    if (this.wait > 0) this.wait -= dt;
    if (this.hot <= 0) return;
    this.hot -= dt;
    if (this.hot <= 0) this.flash.setVisible(false);
    else this.flash.setFrame(`f${frame}`, false, false).setAlpha((0.85 * this.hot) / HIT_SEC);
  }
}
