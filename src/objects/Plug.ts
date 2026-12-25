import Phaser from 'phaser';
import { CONFIG } from '../config';
import { cellKey, EDGES, LEVEL, PLUG_EDGES, PLUG_LOCKED } from '../level';
import { hasLook } from '../look/battleArt';
import { blockImage } from '../look/blockArt';
import { organShade } from '../organs';
import { pointAt, tileCenter } from '../pathing';
import { lockedCellImage, plugImage } from './chapter3Art';
import { ch11BodyImage } from './chapter11Art';
import { lymphNodeImage } from './chapter12Art';

/** Во сколько раз лимфоузел крупнее пробки. */
const LYMPH_SIZE_MUL = 1.35;
/** Где на закрытой ветке стоит пробка: столько пикселей от начала ветки (не дальше доли PLUG_AT_SHARE её длины) — сразу за развилкой, видно, что ветка закрыта. */
const PLUG_AT_PX = 150;
const PLUG_AT_SHARE = 0.3;
/** Тромб — рисунок бактерии Сгусток, но это препятствие: приглушён, как остальные (`dusky` в art.ts). */
const THROMBUS_TINT = 0x8088a0;
/** Поперечник пробки — во столько раз шире дорожки. */
const PLUG_SIZE_MUL = 1.55;

/**
 * Пробка на карте (глава 3 «Ухо», план docs/content-plan-2026-10-26.md, раздел 4): закрывает короткую ветку дорожки — пока цела, бактерии по ветке не ходят, а клетки,
 * которые достают только эту ветку, закрыты для постройки (тёмные со штриховкой). Башни, у которых в зоне нет бактерий, бьют её, как налёт; после `obstacles.plugHits` ударов
 * пробка разбита — ветка открыта (сцена вызывает `openPlug`), клетки — под постройку; в одной пробке карты — редкая капсула ДНК (`obstacles.plugDna`).
 */
export class Plug {
  hits = 0;
  /** Клетки, которые откроются под постройку (ключи «колонка,ряд»). */
  readonly keys: string[];
  readonly x: number;
  readonly y: number;
  /** Радиус пробки, пикселей (для «достаёт ли башня»). */
  readonly radius: number;
  private image: Phaser.GameObjects.Image;
  private stage: 0 | 1 | 2 = 0;
  private readonly locks: Phaser.GameObjects.Image[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Container,
    /** Номер пробки в `LEVEL.plugs`. */
    readonly index: number,
    /** Капсула ДНК внутри. */
    readonly capsule: boolean,
    /** Тромб (глава 11, условие «Тромб»): башни его не бьют, сцена растворяет его с волны `conditions.thrombus.untilWave` (`dissolve`). */
    readonly thrombus = false,
    /** Лимфоузел (глава 12): крупнее пробки, ударов нужно больше (`obstacles.lymphHits`). */
    readonly lymph = false,
  ) {
    const edge = EDGES[PLUG_EDGES[index]];
    const share = LEVEL.plugs?.[index].at;
    const at = pointAt(edge, share === undefined ? Math.min(PLUG_AT_PX, edge.length * PLUG_AT_SHARE) : edge.length * share);
    this.x = at.x;
    this.y = at.y;
    this.radius = ((CONFIG.map.pathWidth * PLUG_SIZE_MUL) / 2) * (lymph ? LYMPH_SIZE_MUL : 1);
    const cells = PLUG_LOCKED[index] ?? [];
    this.keys = cells.map(([c, r]) => cellKey(c, r));
    const { tile } = CONFIG.map;
    this.locks = cells.map(([c, r]) => {
      const p = tileCenter(c, r);
      const img = (hasLook(scene) ? blockImage(scene, 'lock') : lockedCellImage(scene, tile - 6, organShade())).setPosition(p.x, p.y);
      layer.add(img);
      return img;
    });
    this.image = this.draw();
  }

  get broken(): boolean {
    return this.hits >= this.hitsNeeded;
  }

  /** Сколько ударов нужно, чтобы разбить. */
  get hitsNeeded(): number {
    return this.lymph ? CONFIG.obstacles.lymphHits : CONFIG.obstacles.plugHits;
  }

  /** Расстояние от точки (x, y) до края пробки, пикселей (0 — внутри). */
  distanceTo(x: number, y: number): number {
    return Math.max(0, Math.hypot(x - this.x, y - this.y) - this.radius);
  }

  /** Один удар башни; возвращает true, если пробка разбита этим ударом. */
  hit(): boolean {
    if (this.broken) return false;
    this.hits++;
    const share = this.hits / this.hitsNeeded;
    const stage: 0 | 1 | 2 = share >= 2 / 3 ? 2 : share >= 1 / 3 ? 1 : 0;
    if (this.broken) {
      const img = this.image;
      this.scene.tweens.add({ targets: img, alpha: 0, scale: 1.15, duration: 300, onComplete: () => img.destroy() });
      for (const lock of this.locks) this.scene.tweens.add({ targets: lock, alpha: 0, duration: 300, onComplete: () => lock.destroy() });
      return true;
    }
    if (stage !== this.stage) {
      this.stage = stage;
      this.image.destroy();
      this.image = this.draw();
    }
    return false;
  }

  /** Тромб растворился (условие «Тромб»): ветка открыта, клетки — под постройку (сцена вызывает `openPlug`). */
  dissolve(): void {
    if (this.broken) return;
    this.hits = this.hitsNeeded;
    const img = this.image;
    this.scene.tweens.add({ targets: img, alpha: 0, scale: 0.6, duration: 600, onComplete: () => img.destroy() });
    for (const lock of this.locks) this.scene.tweens.add({ targets: lock, alpha: 0, duration: 300, onComplete: () => lock.destroy() });
  }

  private draw(): Phaser.GameObjects.Image {
    // тромб — комок красных клеток по рисунку Сгустка главы 11
    const flat = (): Phaser.GameObjects.Image => (this.thrombus ? blockImage(this.scene, 'clot', this.radius * 0.8) : blockImage(this.scene, this.lymph ? 'node' : 'plug', this.radius, this.stage, Number(this.capsule)));
    const img = (hasLook(this.scene) ? flat() : this.thrombus ? ch11BodyImage(this.scene, 'clot', this.radius * 0.8).setTint(THROMBUS_TINT) : this.lymph ? lymphNodeImage(this.scene, this.radius * 2, this.stage, this.capsule) : plugImage(this.scene, this.radius * 2, this.stage, this.capsule)).setPosition(this.x, this.y);
    this.layer.add(img);
    return img;
  }

  destroy(): void {
    this.image.destroy();
    for (const lock of this.locks) lock.destroy();
  }
}
