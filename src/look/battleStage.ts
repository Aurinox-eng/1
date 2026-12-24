import Phaser from 'phaser';
import { bakeCanvasArt, squareBox } from '../art';
import type { CameraRig } from '../cameraRig';
import { CONFIG } from '../config';
import { t } from '../i18n';
import { BLOCKED_TILES, EDGES_FROM, ENTRANCE_EDGES, LEVEL, PATH_TILES, WORLD, cellKey } from '../level';
import { pointAt, tileCenter, type Edge } from '../pathing';
import { settings } from '../settings';
import { VIEW } from '../ui/Panel';
import { ADD, mapLook } from './battleArt';
import { lookKey } from './files';
import { TITLE_FONT } from './fonts';
import { bolt, shockRing, softDot } from './glow';
import { solidArt } from './solid';

const COLOR = { star: 0xb9d4ff, warm: 0xffd7a0, flow: 0x9fd8ff, plasma: 0xff9d8a, spore: 0x4dff9a, socket: 0x8fc4ff, ready: 0xffd58a, sun: 0xffb14a, wound: 0xff3a2a };
/** Картинка организма: её левый край в мире и плотность подсветки под сосудом. */
const ORGANISM = { x: -120, airDensity: 0.25, farW: 800, farDensity: 0.5, wordX: 66 };
/** За правым краем карты сосуды уходят в туман заразы: где начинаются картинки сосудов и тумана (в мире) и плотность тумана. */
const BEYOND = { x: -50, y: 180, mistX: -620, mistY: -246, mistDensity: 0.25 };
/** Небо сдвигается за картой: доля сдвига самой карты; запас картинки за краями окна, доля. */
const SKY = { shift: 0.035, zoom: 0.05, spare: 1.14 };
const STARS = 96;
/** Токи в сосуде: сколько искр, скорость (пикселей мира в секунду, от и до), разброс от середины сосуда. */
const FLOW = { count: 84, speed: [70, 150], spread: 25 };
const SPORES = 22;
/** Места под башни: яркость в покое, при выбранной башне и размах дыхания; половина стороны картинки. */
const SOCKET = { idle: 0.17, ready: 0.92, beat: 0.2, density: 2.25, half: 32 };
/** Рана организма (дошла бактерия): сколько секунд светится. */
const WOUND_SEC = 0.9;

/** Место под башню: тонкое кольцо с четырьмя засечками и слабым светом внутри. */
function socketArt(scene: Phaser.Scene): string {
  return bakeCanvasArt(scene, 'look-socket', squareBox(SOCKET.half), (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.26)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(255,255,255,0.16)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 28, 0, Math.PI * 2);
    c.fill();
    c.lineCap = 'round';
    for (const [w, k] of [[5, 0.12], [1.5, 0.75]]) {
      c.lineWidth = w;
      c.strokeStyle = `rgba(255,255,255,${k})`;
      c.beginPath();
      c.arc(0, 0, 28, 0, Math.PI * 2);
      c.stroke();
    }
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,255,255,1)';
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      c.beginPath();
      c.arc(0, 0, 28, a - 0.16, a + 0.16);
      c.stroke();
    }
  }, SOCKET.density);
}

interface Spark {
  image: Phaser.GameObjects.Image;
  edge: Edge;
  s: number;
  speed: number;
  /** Сдвиг от середины сосуда и насколько он гуляет. */
  side: number;
  phase: number;
  power: number;
}
interface Floater {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}
interface Star {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  depth: number;
  phase: number;
  speed: number;
  power: number;
}

const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const between = ([a, b]: readonly number[]): number => a + (b - a) * Math.random();

/** Поле боя нового образа: небо, стеклянный сосуд, по которому идут бактерии, места под башни и организм — светило у левого края. Пути и клетки — из `level.ts`, здесь только вид. */
export class BattleStage {
  private readonly sky: Phaser.GameObjects.Image;
  private readonly stars: Star[] = [];
  private readonly sparks: Spark[] = [];
  private readonly spores: Floater[] = [];
  private readonly sockets: Phaser.GameObjects.Blitter;
  private readonly readySockets: Phaser.GameObjects.Blitter;
  private readonly air: Phaser.GameObjects.Image;
  private readonly mist: Phaser.GameObjects.Image;
  private readonly wounds: { ring: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; left: number }[] = [];
  private readonly front: Phaser.GameObjects.Container;
  private time = Math.random() * 100;
  private ready = 0;

  /**
   * @param back слой мира под лужами и бактериями
   * @param front слой мира над бактериями: стекло сосуда и край организма
   */
  constructor(
    private readonly scene: Phaser.Scene,
    back: Phaser.GameObjects.Container,
    front: Phaser.GameObjects.Container,
  ) {
    const look = mapLook()!;
    const dot = softDot(scene);
    this.front = front;
    this.sky = scene.add.image(0, 0, lookKey(look.sky)).setDepth(-3);
    for (let i = 0; i < STARS; i++) {
      const power = 0.15 + 0.85 * Math.random() ** 4;
      const image = scene.add.image(0, 0, dot).setDepth(-2).setBlendMode(ADD).setTint(Math.random() < 0.3 ? COLOR.warm : COLOR.star).setScale(0.03 + 0.075 * power);
      this.stars.push({ image, x: Math.random(), y: Math.random(), depth: 0.02 + 0.05 * power, phase: Math.random() * 7, speed: 0.5 + Math.random() * 1.6, power });
    }

    this.air = scene.add.image(ORGANISM.x, 0, lookKey('organism-air')).setOrigin(0).setScale(1 / ORGANISM.airDensity).setBlendMode(ADD);
    back.add(this.air);
    back.add(solidArt(scene, `${look.files}-far`, WORLD.w + BEYOND.x, BEYOND.y));
    const [halfW, halfH] = [Math.ceil(WORLD.w / 2), Math.ceil(WORLD.h / 2)];
    for (const qx of [0, 1])
      for (const qy of [0, 1]) back.add(solidArt(scene, `${look.files}-${qx}${qy}`, qx * halfW, qy * halfH, 0.5));

    // свободные клетки: одна картинка на все (Blitter); при выбранной башне поверх загорается второй, яркий слой
    const socket = socketArt(scene);
    const rack = scene.add.container(0, 0).setScale(1 / SOCKET.density);
    const row = (tint: number, alpha: number): Phaser.GameObjects.Blitter => {
      const blitter = scene.add.blitter(0, 0, socket).setBlendMode(ADD).setAlpha(alpha);
      for (let c = 0; c < LEVEL.cols; c++)
        for (let r = 0; r < LEVEL.rows; r++) {
          const key = cellKey(c, r);
          if (PATH_TILES.has(key) || BLOCKED_TILES.has(key)) continue;
          const at = tileCenter(c, r);
          blitter.create((at.x - SOCKET.half) * SOCKET.density, (at.y - SOCKET.half) * SOCKET.density).setTint(tint);
        }
      rack.add(blitter);
      return blitter;
    };
    this.sockets = row(COLOR.socket, SOCKET.idle);
    this.readySockets = row(COLOR.ready, 0).setVisible(false);
    back.add(rack);

    // споры у входов: зелёный туман, из которого выходят бактерии
    for (const edge of ENTRANCE_EDGES)
      for (let i = 0; i < SPORES / 2; i++) {
        const from = edge.pts[0];
        const image = scene.add.image(0, 0, dot).setTint(COLOR.spore).setBlendMode(ADD);
        const mist = i < 4;
        image.setScale(mist ? 2.2 + Math.random() : 0.08 + Math.random() * 0.14).setAlpha(mist ? 0.13 : 0.8);
        this.spores.push({ image, x: from.x - 40 - Math.random() * (mist ? 60 : 190), y: from.y + (Math.random() - 0.5) * (mist ? 30 : 74), r: mist ? 26 : 12, phase: Math.random() * 7, speed: 0.3 + Math.random() * 0.8 });
        back.add(image);
      }

    // токи: искры летят по сосуду в ту же сторону, куда идут бактерии
    const streak = bolt(scene);
    for (let i = 0; i < FLOW.count; i++) {
      const power = Math.random();
      const image = scene.add.image(0, 0, streak).setOrigin(0.75, 0.5).setTint(Math.random() < 0.28 ? COLOR.plasma : COLOR.flow).setBlendMode(ADD).setScale(0.16 + 0.26 * power, 0.14 + 0.12 * power);
      const spark: Spark = { image, edge: any(ENTRANCE_EDGES), s: 0, speed: between(FLOW.speed), side: (Math.random() * 2 - 1) * FLOW.spread, phase: Math.random() * 7, power };
      // в начале искры уже разнесены по всему пути
      for (let left = Math.random() * 3400; left > 0; ) {
        if (left <= spark.edge.length) {
          spark.s = left;
          break;
        }
        left -= spark.edge.length;
        spark.edge = this.after(spark.edge);
      }
      back.add(image);
      this.sparks.push(spark);
    }

    front.add(solidArt(scene, `${look.files}-glass`, 0, 0).map((image) => image.setBlendMode(ADD).setAlpha(0.5)));
    this.mist = scene.add.image(WORLD.w + BEYOND.mistX, BEYOND.mistY, lookKey(`${look.files}-mist`)).setOrigin(0).setScale(1 / BEYOND.mistDensity).setBlendMode(ADD);
    front.add(this.mist);
    front.add(scene.add.image(ORGANISM.x - ORGANISM.farW, 0, lookKey('organism-far')).setOrigin(0).setScale(1 / ORGANISM.farDensity));
    front.add(scene.add.image(ORGANISM.x, 0, lookKey('organism')).setOrigin(0));
    const word = scene.add.text(ORGANISM.wordX, WORLD.h / 2, t('organism').toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '30px', fontStyle: '800', color: '#ffe9c4', resolution: SOCKET.density });
    front.add(word.setLetterSpacing(9).setOrigin(0.5).setAngle(-90).setAlpha(0.5).setBlendMode(ADD));
  }

  private after(edge: Edge): Edge {
    const next = EDGES_FROM[edge.to];
    return next && next.length > 0 ? any(next) : any(ENTRANCE_EDGES);
  }

  /** Бактерия вошла в организм: от места входа по его краю расходится красная волна. */
  wound(y: number): void {
    if (settings.calm) return;
    const free = this.wounds.find((w) => w.left <= 0);
    const x = CONFIG.map.orgW - 12;
    const wound = free ?? { ring: this.scene.add.image(0, 0, shockRing(this.scene)), glow: this.scene.add.image(0, 0, softDot(this.scene)), left: 0 };
    if (!free) {
      for (const image of [wound.glow, wound.ring]) this.front.add(image.setTint(COLOR.wound).setBlendMode(ADD));
      this.wounds.push(wound);
    }
    wound.left = WOUND_SEC;
    wound.ring.setPosition(x, y).setVisible(true);
    wound.glow.setPosition(x, y).setVisible(true);
  }

  /** Каждый кадр, реальное время: небо за картой, искры, споры, места под башни (`placing` — выбрана башня для постановки). */
  update(dt: number, rig: CameraRig, placing: boolean): void {
    this.time += dt;
    const now = this.time;
    const [mx, my] = [VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2];
    // небо
    const zoom = 1 + (rig.zoom - 1) * SKY.zoom;
    const [px, py] = [(rig.cx - WORLD.w / 2) * rig.zoom, (rig.cy - WORLD.h / 2) * rig.zoom];
    const cover = Math.max(VIEW.w / this.sky.width, VIEW.h / this.sky.height) * SKY.spare;
    this.sky.setPosition(mx - px * SKY.shift, my - py * SKY.shift).setScale(cover * zoom);
    for (const star of this.stars) {
      const wrap = (v: number, size: number): number => ((v % size) + size) % size;
      const [w, h] = [VIEW.w + 40, VIEW.h + 40];
      star.image.setPosition(VIEW.x - 20 + wrap(star.x * w - px * star.depth, w), VIEW.y - 20 + wrap(star.y * h - py * star.depth, h));
      star.image.setAlpha((0.35 + 0.65 * star.power) * (0.7 + 0.3 * Math.sin(now * star.speed + star.phase)));
    }
    // организм дышит светом
    this.air.setAlpha(0.88 + 0.12 * Math.sin(now * 1.1));
    this.mist.setAlpha(0.86 + 0.14 * Math.sin(now * 0.7));
    // места под башни
    this.ready += ((placing ? 1 : 0) - this.ready) * Math.min(1, dt * 9);
    this.sockets.setAlpha(SOCKET.idle * (1 - 0.6 * this.ready));
    this.readySockets.setVisible(this.ready > 0.01).setAlpha(this.ready * (SOCKET.ready - SOCKET.beat * (0.5 + 0.5 * Math.sin(now * 5))));
    // споры
    for (const s of this.spores) s.image.setPosition(s.x + Math.cos(now * s.speed + s.phase) * s.r, s.y + Math.sin(now * s.speed * 1.3 + s.phase * 2) * s.r);
    // искры
    for (const spark of this.sparks) {
      spark.s += spark.speed * dt;
      while (spark.s >= spark.edge.length) {
        spark.s -= spark.edge.length;
        spark.edge = this.after(spark.edge);
      }
      const p = pointAt(spark.edge, spark.s);
      const side = spark.side * (0.8 + 0.2 * Math.sin(now * 0.9 + spark.phase));
      spark.image.setPosition(p.x - Math.sin(p.angle) * side, p.y + Math.cos(p.angle) * side).setRotation(p.angle).setAlpha((0.16 + 0.5 * spark.power) * (0.75 + 0.25 * Math.sin(now * 2 + spark.phase)));
    }
    for (const w of this.wounds) {
      if (w.left <= 0) continue;
      w.left -= dt;
      const k = Math.max(0, w.left / WOUND_SEC);
      const visible = w.left > 0;
      w.ring.setVisible(visible).setScale(0.3 + 2.4 * (1 - k * k)).setAlpha(k * 0.9);
      w.glow.setVisible(visible).setScale(2.4 + 1.5 * (1 - k)).setAlpha(k);
    }
  }
}
