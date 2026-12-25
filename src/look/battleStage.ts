import Phaser from 'phaser';
import { bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { CONFIG } from '../config';
import { t } from '../i18n';
import { getLang } from '../lang';
import { EDGES_FROM, ENTRANCE_EDGES, FLOW_EDGES, MAP_ID, WORLD } from '../level';
import { pointAt, type Edge } from '../pathing';
import { settings } from '../settings';
import { ADD } from './battleArt';
import type { BugId } from './bugArt';
import { dropBugs, warmBugs } from './bugs';
import { fieldPainter, freeCells, membraneX, paintSpot, spare } from './fieldArt';
import { TITLE_FONT } from './fonts';
import { softDot, thinRing } from './glow';
import { rgba } from './pen';

/** Картинка поля: плотность (как у холста, но не больше), на сколько кусков разрезана, запас на стыках (пикселей мира). За краем `near` — боковые куски для дальнего вида, они реже. */
const FIELD = { density: 2, cols: 3, rows: 2, overlap: 2, near: 120, farDensity: 0.75 };
/** Места под башни. `far` — яркость мест, до которых от дорожки дальше `reach[1]` пикселей мира (ближе `reach[0]` — полная); `freshSec` — как часто проверяется, какие места свободны. */
const SPOT = { half: 32, density: 2.25, far: 0.45, reach: [95, 285], freshSec: 0.25 };
const SPOT_LOOK = { open: { color: 0xa9bfff, alpha: 0.85 }, pick: { color: 0xffd48a, alpha: 1 } } as const;
type SpotLook = keyof typeof SPOT_LOOK;
/** Когда места видны: `open` — в начале боя, пока не поставлена первая башня; `pick` — башня выбрана на панели; `hidden` — в остальное время. */
export type SpotMode = SpotLook | 'hidden';
/** Огоньки на дорожке: летят к организму и показывают ход. Сколько их, скорость (пикселей мира в секунду), отклонение от середины, во сколько раз быстрее на течении. */
const FLOW = { count: 26, speed: [70, 120], side: 24, color: 0x9db8ff, rush: 2.4 };
/** Свет мембраны: плотность картинки, яркость в покое и размах дыхания. */
const AURA = { density: 0.25, idle: 0.55, beat: 0.25, color: 0xffa947, wound: 0xff3a3a };
/** Рана организма (дошла бактерия): сколько секунд светится. */
const WOUND_SEC = 0.8;

interface Spark {
  image: Phaser.GameObjects.Image;
  edge: Edge;
  s: number;
  speed: number;
  side: number;
  phase: number;
}

const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Огонёк с хвостом: яркая точка справа, хвост гаснет влево. */
function cometArt(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-comet', { x: -52, y: -4, w: 60, h: 8 }, (c) => {
    const g = c.createLinearGradient(-50, 0, 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.7)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-50, 0);
    c.lineTo(0, -1.6);
    c.arc(0, 0, 1.6, -Math.PI / 2, Math.PI / 2);
    c.closePath();
    c.fill();
  }, 2);
}

/** Поле боя плоским рисунком: поле с дорожкой и организмом (одна картинка кусками), места под башни, огоньки хода и свет мембраны. */
export class BattleStage {
  private readonly sparks: Spark[] = [];
  private readonly spots: { mode: SpotLook; blitter: Phaser.GameObjects.Blitter; bobs: { key: string; bob: Phaser.GameObjects.Bob }[]; shown: number }[];
  private readonly aura: Phaser.GameObjects.Image;
  private readonly alarm: Phaser.GameObjects.Image;
  private readonly wounds: { ring: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; left: number }[] = [];
  private time = Math.random() * 100;
  private mode: SpotMode = 'hidden';
  private freshIn = 0;
  /** Чьи рисунки готовятся сейчас. */
  private cast: readonly BugId[] = [];
  private warming = false;

  /** @param layer слой мира под лужами и бактериями */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Container,
    /** Свободна ли клетка. */
    private readonly isFree: (key: string) => boolean,
  ) {
    this.addField();
    const pad = spare();
    const auraBox: ArtBox = { x: CONFIG.map.orgW - 260, y: -pad.y, w: 420, h: WORLD.h + pad.y * 2 };
    const aura = bakeCanvasArt(scene, `look-aura-${WORLD.h}`, auraBox, (c) => {
      for (let y = auraBox.y; y < auraBox.y + auraBox.h; y += 4) {
        const x = membraneX(y);
        const g = c.createLinearGradient(x - 130, 0, x + 130, 0);
        for (const [at, alpha] of [[0, 0], [0.35, 0.16], [0.5, 0.5], [0.65, 0.16], [1, 0]]) g.addColorStop(at, rgba(0xffffff, alpha));
        c.fillStyle = g;
        c.fillRect(x - 130, y, 260, 4);
      }
    }, AURA.density);
    const shine = (color: number): Phaser.GameObjects.Image => scene.add.image(auraBox.x, auraBox.y, aura).setOrigin(0).setScale(1 / AURA.density).setTint(color).setBlendMode(ADD);
    this.aura = shine(AURA.color);
    this.alarm = shine(AURA.wound).setVisible(false);
    layer.add([this.aura, this.alarm]);

    // места под башни: на каждый вид одна картинка на все клетки (Blitter)
    const cells = freeCells();
    const rack = scene.add.container(0, 0).setScale(1 / SPOT.density);
    this.spots = (Object.keys(SPOT_LOOK) as SpotLook[]).map((mode) => {
      const art = bakeCanvasArt(scene, `look-spot-${mode}`, squareBox(SPOT.half), (c) => paintSpot(c, mode === 'pick'), SPOT.density);
      const blitter = scene.add.blitter(0, 0, art).setVisible(false);
      const bobs = cells.map(({ key, x, y, far }) => {
        const bob = blitter.create((x - SPOT.half) * SPOT.density, (y - SPOT.half) * SPOT.density);
        bob.setTint(SPOT_LOOK[mode].color).setAlpha(1 - (1 - SPOT.far) * Phaser.Math.Clamp((far - SPOT.reach[0]) / (SPOT.reach[1] - SPOT.reach[0]), 0, 1));
        return { key, bob };
      });
      rack.add(blitter);
      return { mode, blitter, bobs, shown: 0 };
    });
    layer.add(rack);

    const comet = cometArt(scene);
    for (let i = 0; i < FLOW.count; i++) {
      const image = scene.add.image(0, 0, comet).setOrigin(52 / 60, 0.5).setScale(0.5).setTint(FLOW.color).setBlendMode(ADD);
      const spark: Spark = { image, edge: any(ENTRANCE_EDGES), s: 0, speed: FLOW.speed[0] + Math.random() * (FLOW.speed[1] - FLOW.speed[0]), side: (Math.random() * 2 - 1) * FLOW.side, phase: Math.random() * 7 };
      this.sparks.push(spark);
      // в начале огоньки уже разнесены по всему пути
      this.move(spark, Math.random() * 3400);
      layer.add(image);
    }
  }

  /** Поле рисуется один раз на карту и язык; при новой партии готовые куски берутся снова, куски другой карты удаляются. */
  private addField(): void {
    const { scene, layer } = this;
    const prefix = `field-${MAP_ID}-${getLang()}-`;
    for (const key of scene.textures.getTextureKeys()) if (key.startsWith('field-') && !key.startsWith(prefix)) scene.textures.remove(key);
    const pad = spare();
    const { near, overlap, cols, rows } = FIELD;
    const density = Phaser.Math.Clamp(scene.game.canvas.width / CONFIG.screen.width, 1, FIELD.density);
    const [w, h] = [Math.ceil((WORLD.w + near * 2) / cols), Math.ceil((WORLD.h + pad.y * 2) / rows)];
    const cuts = [-pad.x, WORLD.w + near].map((x) => ({ x, y: -pad.y, w: pad.x - near, h: WORLD.h + pad.y * 2, density: FIELD.farDensity }));
    for (let q = 0; q < cols; q++) for (let r = 0; r < rows; r++) cuts.push({ x: q * w - near, y: r * h - pad.y, w, h, density });
    let paint: ReturnType<typeof fieldPainter> | null = null;
    for (const [i, cut] of cuts.entries()) {
      const key = `${prefix}${i}`;
      if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, Math.ceil((cut.w + overlap) * cut.density), Math.ceil((cut.h + overlap) * cut.density));
        if (!texture) continue;
        paint ??= fieldPainter(t('organism').toUpperCase(), TITLE_FONT);
        paint(texture.getContext(), cut);
        texture.refresh();
        texture.customData = { density: cut.density };
      }
      const { density: drawn } = scene.textures.get(key).customData as { density: number };
      layer.add(scene.add.image(cut.x, cut.y, key).setOrigin(0).setScale(1 / drawn));
    }
  }

  private move(spark: Spark, way: number): void {
    spark.s += way;
    while (spark.s >= spark.edge.length) {
      spark.s -= spark.edge.length;
      const next = EDGES_FROM[spark.edge.to];
      spark.edge = any(next && next.length > 0 ? next : ENTRANCE_EDGES);
    }
  }

  /** Места под башни проступают и гаснут плавно; занятые клетки не показываются. */
  private showSpots(dt: number, mode: SpotMode): void {
    this.freshIn -= dt;
    if (mode !== this.mode || this.freshIn <= 0) {
      // места открываются и в бою: разбит налёт или пробка
      for (const row of this.spots) if (row.mode === mode) for (const { key, bob } of row.bobs) bob.setVisible(this.isFree(key));
      this.mode = mode;
      this.freshIn = SPOT.freshSec;
    }
    for (const row of this.spots) {
      const goal = row.mode === mode ? 1 : 0;
      if (row.shown === goal) continue;
      row.shown = Math.abs(goal - row.shown) < 0.01 ? goal : row.shown + (goal - row.shown) * Math.min(1, dt * 10);
      row.blitter.setVisible(row.shown > 0).setAlpha(row.shown * SPOT_LOOK[row.mode].alpha);
    }
  }

  /** Бактерия вошла в организм: мембрана вспыхивает красным, от места входа расходится кольцо. */
  wound(y: number): void {
    if (settings.calm) return;
    let wound = this.wounds.find((w) => w.left <= 0);
    if (!wound) {
      const make = (key: string): Phaser.GameObjects.Image => this.scene.add.image(0, 0, key).setTint(AURA.wound).setBlendMode(ADD);
      wound = { ring: make(thinRing(this.scene)), glow: make(softDot(this.scene)), left: 0 };
      this.layer.add([wound.glow, wound.ring]);
      this.wounds.push(wound);
    }
    wound.left = WOUND_SEC;
    const x = membraneX(y);
    wound.ring.setPosition(x, y).setVisible(true);
    wound.glow.setPosition(x, y).setVisible(true);
  }

  /** Готовит рисунки тех, кто скоро выйдет (`soon`); рисунки тех, кого нет ни там, ни в `keep`, убираются из памяти. */
  prepare(soon: readonly BugId[], keep: readonly BugId[]): void {
    dropBugs(this.scene, [...soon, ...keep]);
    this.cast = soon;
    this.warming = true;
  }

  /** Какие места под башни видны сейчас. */
  get spotMode(): SpotMode {
    return this.mode;
  }

  /** Каждый кадр, реальное время. */
  update(dt: number, mode: SpotMode): void {
    if (this.warming) this.warming = warmBugs(this.scene, this.cast);
    this.time += dt;
    const now = this.time;
    this.aura.setAlpha(AURA.idle + AURA.beat * Math.sin(now * 1.3));
    this.showSpots(dt, mode);
    for (const spark of this.sparks) {
      this.move(spark, spark.speed * dt * (FLOW_EDGES.has(spark.edge.id) ? FLOW.rush : 1));
      const p = pointAt(spark.edge, spark.s);
      spark.image.setPosition(p.x - Math.sin(p.angle) * spark.side, p.y + Math.cos(p.angle) * spark.side).setRotation(p.angle).setAlpha(0.42 + 0.22 * Math.sin(now * 1.7 + spark.phase));
    }
    let alarm = 0;
    for (const w of this.wounds) {
      if (w.left <= 0) continue;
      w.left -= dt;
      const k = Math.max(0, w.left / WOUND_SEC);
      alarm = Math.max(alarm, k);
      w.ring.setVisible(k > 0).setScale(0.25 + 1.5 * (1 - k * k)).setAlpha(k);
      w.glow.setVisible(k > 0).setScale(1.8 + (1 - k)).setAlpha(0.8 * k);
    }
    this.alarm.setVisible(alarm > 0).setAlpha(alarm);
  }
}
