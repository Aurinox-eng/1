import type Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';
import { settings } from '../settings';
import type { TowerKey } from '../towerStats';
import { disc, INK, inside, line, poly, rgba, ring, type Pen, type Point } from './pen';
import { DRUG, paintSign } from './towerSigns';

/** Знаки над бактерией вместо колец: щит, пока её не ранить, и лекарства, которые на неё сейчас действуют. */
const DENSITY = 3;
const SHIELD: ArtBox = { x: -20, y: -20, w: 40, h: 40 };
const BADGE: ArtBox = { x: -14, y: -14, w: 28, h: 28 };
/** Дуга отскока рисуется под размер тела с таким шагом радиуса: толщина линии у всех одна. */
const ARC_STEP = 8;
/** Ширина значка лекарства в ряду, пикселей мира. */
const BADGE_W = 24;
/** Сколько секунд щит появляется, вспыхивает, раскалывается и сколько его нет после прошедшего удара. */
const TIME = { rise: 0.18, flash: 0.3, split: 0.42, open: 0.7, peek: 0.55, gap: 0.45 };

/** Приглашение нажать на бактерию: сколько длится одно кольцо, сколько их и во сколько раз оно вырастает. */
const CALL = { sec: 0.9, times: 4, grow: 0.9 };

function shieldPath(c: Pen): void {
  c.beginPath();
  c.moveTo(0, -15);
  c.quadraticCurveTo(6, -11, 13, -11);
  c.lineTo(13, -1);
  c.quadraticCurveTo(12, 9.5, 0, 15.5);
  c.quadraticCurveTo(-12, 9.5, -13, -1);
  c.lineTo(-13, -11);
  c.quadraticCurveTo(-6, -11, 0, -15);
  c.closePath();
}

function paintShield(c: Pen): void {
  c.lineJoin = 'round';
  shieldPath(c);
  c.lineWidth = 5.5;
  c.strokeStyle = INK.dark;
  c.stroke();
  const g = c.createLinearGradient(-12, -14, 12, 14);
  g.addColorStop(0, '#f5f8ff');
  g.addColorStop(1, '#9db1e6');
  c.fillStyle = g;
  c.fill();
  c.save();
  shieldPath(c);
  c.clip();
  c.fillStyle = 'rgba(30,46,110,0.36)';
  c.fillRect(0, -20, 20, 40);
  c.restore();
  shieldPath(c);
  c.lineWidth = 1.8;
  c.strokeStyle = INK.white;
  c.stroke();
}

/** Излом, по которому щит раскалывается. */
const CRACK: readonly Point[] = [[1, -20], [3, -9], [-3, -3], [3, 3], [-2, 9], [1, 20]];

function paintHalf(c: Pen, side: -1 | 1): void {
  c.save();
  poly(c, [...CRACK, [side * 22, 20], [side * 22, -20]]);
  c.clip();
  paintShield(c);
  c.restore();
}

/** Мишень: метка Вакцины. */
function paintTarget(c: Pen, color: string): void {
  ring(c, 0, 0, 5, 1.8, INK.white);
  disc(c, 0, 0, 1.9, color);
  for (let i = 0; i < 4; i++) inside(c, 0, 0, (i * Math.PI) / 2, 1, () => line(c, 1.8, INK.white, [4.4, 0], [8, 0]));
}

/** Значок: тёмный кружок в ободке цвета лекарства, внутри его знак, как на башне. */
function paintBadge(c: Pen, id: TowerKey): void {
  disc(c, 0, 0, 12, INK.dark);
  ring(c, 0, 0, 10.6, 2, rgba(DRUG[id], 1));
  // у Вакцины знак сам щит, а метка значит обратное: удары по бактерии сильнее. Поэтому мишень
  if (id === 'vaccine') return paintTarget(c, rgba(DRUG.vaccine, 1));
  inside(c, 0, 0, id === 'syrup' ? -Math.PI / 2 : id === 'antibiotic' ? -Math.PI / 4 : 0, 0.33, () => paintSign(c, id, 1));
}

/** Дуга там, где удар не прошёл: середина смотрит вправо, длина около 50 пикселей при любом радиусе. */
function paintArc(c: Pen, r: number): void {
  const half = Math.min(0.75, 34 / r);
  c.lineCap = 'round';
  ring(c, 0, 0, r, 10, 'rgba(157,177,230,0.4)', -half, half);
  ring(c, 0, 0, r, 4.5, '#f5f8ff', -half, half);
}
const arcImage = (scene: Phaser.Scene, r: number): Phaser.GameObjects.Image => {
  const box: ArtBox = { x: r * 0.7 - 10, y: -44, w: r * 0.3 + 20, h: 88 };
  return artImage(scene, bakeCanvasArt(scene, `flat-shield-arc-${r}`, box, (c) => paintArc(c, r), DENSITY), box);
};

const shieldKey = (scene: Phaser.Scene): string => bakeCanvasArt(scene, 'flat-shield', SHIELD, paintShield, DENSITY);
const halfKey = (scene: Phaser.Scene, side: -1 | 1): string => bakeCanvasArt(scene, `flat-shield-${side}`, SHIELD, (c) => paintHalf(c, side), DENSITY);

/** Щит отдельно: для карточки бактерии. */
export const shieldImage = (scene: Phaser.Scene): Phaser.GameObjects.Image => artImage(scene, shieldKey(scene), SHIELD);

export class BugSigns {
  private readonly badges = new Map<TowerKey, Phaser.GameObjects.Image>();
  private readonly on = new Set<TowerKey>();
  private shield: Phaser.GameObjects.Image | null = null;
  private halves: Phaser.GameObjects.Image[] = [];
  private arc: Phaser.GameObjects.Image | null = null;
  private arcR = 0;
  private ringMark: Phaser.GameObjects.Image | null = null;
  /** Щит: виден ли, стоит ли постоянно, сколько ещё появляется, вспыхивает, раскалывается, закрыт после прошедшего удара, показан на миг. */
  private up = false;
  private firm = false;
  private rise = 0;
  private flash = 0;
  private quiet = 0;
  private split = 0;
  private open = 0;
  private peek = 0;
  private dirty = false;
  private top = 0;
  /** Щит стоит неподвижно: пока так, его не пересчитываем. */
  private still = false;
  private call: { image: Phaser.GameObjects.Image; base: number; left: number } | null = null;
  private called = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Container,
    /** Во сколько раз знаки крупнее (босс) и насколько крупным выходит щит на этом теле. */
    private readonly size: number,
    private readonly bulk: number,
  ) {}

  /** Лекарство подействовало или перестало. */
  set(id: TowerKey, on: boolean): void {
    if (this.on.has(id) === on) return;
    if (on) {
      this.on.add(id);
      if (!this.badges.has(id)) {
        const image = artImage(this.scene, bakeCanvasArt(this.scene, `flat-badge-${id}`, BADGE, (c) => paintBadge(c, id), DENSITY), BADGE);
        this.layer.add(image);
        this.badges.set(id, image);
      }
    } else this.on.delete(id);
    this.badges.get(id)?.setVisible(on);
    this.dirty = true;
  }

  /** Удар не прошёл: щит вспыхивает, там, куда он пришёлся, светится дуга; `reach` — сколько там от середины до края тела. */
  block(angle: number | null, reach: number): void {
    if (this.quiet > 0) return;
    this.quiet = TIME.gap;
    this.flash = TIME.flash;
    this.still = false;
    if (!this.up) this.peek = TIME.peek;
    if (angle === null) return;
    const r = Math.max(24, Math.round((reach + 7) / ARC_STEP) * ARC_STEP);
    if (this.arcR !== r) {
      this.arc?.destroy();
      this.arc = arcImage(this.scene, r);
      this.arcR = r;
      this.layer.add(this.arc);
    }
    this.arc?.setRotation(angle).setVisible(true);
  }

  /** Удар прошёл сквозь защиту: щит раскалывается и какое-то время не встаёт. */
  pierced(): void {
    this.open = TIME.open;
  }

  /** Приглашение нажать: от тела несколько раз расходится кольцо `image`. */
  invite(image: Phaser.GameObjects.Image): void {
    if (this.called) return image.destroy();
    this.called = true;
    this.call = { image, base: image.scaleX, left: CALL.sec * CALL.times };
    this.layer.add(image);
  }

  /** Виден ли щит. */
  get shielded(): boolean {
    return this.up;
  }

  /** Есть ли значки лекарств. */
  get badged(): boolean {
    return this.on.size > 0;
  }

  /** Есть ли что считать в этом кадре: у бактерии без знаков кадр ничего не стоит. */
  get busy(): boolean {
    return this.up || this.badged || this.dirty || this.split > 0 || this.flash > 0 || this.open > 0 || this.peek > 0 || this.quiet > 0 || this.call !== null;
  }

  /** Бактерия выбрана нажатием. */
  pick(image: Phaser.GameObjects.Image | null): void {
    if (this.call && image) this.call.left = 0;
    this.ringMark?.destroy();
    this.ringMark = image;
    if (image) this.layer.add(image);
  }

  /** `guarded` — сейчас её не ранить; `top` — сколько от середины тела до его верхнего края. */
  step(dt: number, guarded: boolean, top: number): void {
    if (this.open > 0) this.open -= dt;
    if (this.peek > 0) this.peek -= dt;
    if (this.quiet > 0) this.quiet -= dt;
    const firm = guarded && this.open <= 0;
    // постоянный щит раскалывается: бактерию стало можно ранить; показанный на миг просто гаснет
    if (this.firm && !firm) this.crack();
    this.firm = firm;
    const up = firm || this.peek > 0;
    if (up !== this.up) {
      this.up = up;
      this.still = false;
      if (up) {
        this.rise = TIME.rise;
        if (!this.shield) {
          this.shield = shieldImage(this.scene);
          this.layer.add(this.shield);
        }
      }
      this.shield?.setVisible(up);
    }
    if (this.dirty || Math.abs(top - this.top) > 1) this.arrange(top);
    if (this.up && this.shield && !this.still) {
      this.still = firm && this.rise <= 0 && this.flash <= 0;
      if (this.rise > 0) this.rise = Math.max(0, this.rise - dt);
      const born = this.rise / TIME.rise;
      const beat = this.flash > 0 ? Math.sin((Math.PI * this.flash) / TIME.flash) : 0;
      this.shield.setScale((this.bulk * (1 + born * 0.8 + beat * 0.45)) / DENSITY).setAlpha(firm ? 1 - born : Math.min(1 - born, this.peek / 0.2));
      if (this.flash > TIME.flash * 0.6 && !settings.calm) this.shield.setTintFill(0xffffff);
      else this.shield.clearTint();
    }
    if (this.flash > 0) {
      this.flash -= dt;
      this.arc?.setAlpha(Math.max(0, this.flash / TIME.flash));
      if (this.flash <= 0) this.arc?.setVisible(false);
    }
    if (this.call) {
      const { image, base } = this.call;
      this.call.left -= dt;
      const p = 1 - (Math.max(0, this.call.left) % CALL.sec) / CALL.sec;
      image.setScale(base * (1 + p * CALL.grow)).setAlpha(1 - p);
      if (this.call.left <= 0) {
        image.destroy();
        this.call = null;
      }
    }
    if (this.split > 0) {
      this.split -= dt;
      const p = 1 - Math.max(0, this.split) / TIME.split;
      const far = 1 - (1 - p) * (1 - p);
      this.halves.forEach((half, i) => {
        const side = i === 0 ? -1 : 1;
        half.setPosition(side * far * 20 * this.bulk, far * 6 * this.bulk).setRotation(side * far * 0.6).setAlpha(1 - p * p).setVisible(this.split > 0);
      });
    }
  }

  private crack(): void {
    if (this.halves.length === 0) {
      this.halves = ([-1, 1] as const).map((side) => artImage(this.scene, halfKey(this.scene, side), SHIELD).setScale(this.bulk / DENSITY));
      this.layer.add(this.halves);
    }
    this.split = TIME.split;
  }

  /** Щит — на самом теле, значки лекарств — в ряд над ним. */
  private arrange(top: number): void {
    this.top = top;
    this.dirty = false;
    const shown = [...this.on].map((id) => this.badges.get(id)!);
    shown.forEach((image, i) => image.setPosition((i - (shown.length - 1) / 2) * BADGE_W * this.size, -top - 10 * this.size).setScale(this.size / DENSITY));
  }
}
