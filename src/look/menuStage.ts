import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { CONFIG } from '../config';
import { t } from '../i18n';
import { getLang } from '../lang';
import type { Rect } from '../screens';
import { settings } from '../settings';
import { sfx } from '../sound';
import { MIN_FONT } from '../theme';
import { TITLE_FONT, UI_FONT } from './fonts';
import { thinRing, THIN_R } from './glow';
import { Lawn, STAND, type Zone } from './lawn';
import { GERM, groundArt, LAWN_FRAMES, LAWN_ORIGIN, LAWN_SCALE, lawnFrames, LOGO, logoArt, PLAY_COLOR, playTablet, sectionTablet, TABLET_PAD, zoneArt, ZONE_SCALE } from './menuArt';
import { disc, rgba } from './pen';

const { width: W, height: H } = CONFIG.screen;

/** Чашка посередине: название сверху, таблетка «Играть» снизу. Таблетка не в центре, поэтому волны от неё сверху расходятся шире. */
const DISH = { x: W / 2, y: 358, r: 316 };
const TABLET = { x: W / 2, y: 474, r: 94 };
const TITLE_Y = 154;
/** Разделы по бокам: сдвиг от середины экрана, чистый круг, таблетка и подпись в нём. */
const SIDE = { dx: 490, y: 446, r: 116, tablet: { r: 50, y: 426 }, label: 503 };
/** Мелкие кнопки в нижних углах: пилюли под надписями. */
const LINK = { r: 22, gap: 18, y: H - 36, row: 58, color: '#c3cdea' };
/** Область нажатия главной таблетки чуть больше её самой. */
const PLAY_HIT = 112;
/** Строки под главной таблеткой: очки ДНК и авторское право. */
const FOOT = [606, 640];

/** Раз в столько секунд волна лекарства доходит до края чистого места. */
const PERIOD = 2;
/** Край чистого места: прибавка под указателем, толчок от дошедшей волны и за сколько секунд он затухает. */
const SWELL = 9;
const KICK = { px: 5, s: 0.17 };
/** Свет толпы: первый ряд светлый, дальше быстро темнеет до DIM (FADE — пикселей до спада в е раз). Дошедшая волна отдаётся светом по рядам. */
const DIM = 0.24;
const FADE = 40;
const FLARE = { speed: 230, wide: 30, power: 0.5, far: 120 };
/** Свет и кадр жгутика у каждой бактерии обновляются раз в столько кадров, по очереди. */
const LIGHT_TURNS = 4;
/** Смельчаки: пауза между ними, секунд, и скорость, пикселей в секунду. */
const BRAVE = { gap: [0.6, 1.2], speed: 104 };
/** Чистое место у мыши и после нажатия на толпу (сколько секунд держится). */
const TOUCH = { mouse: 34, tap: 56, s: 0.4 };
/** Вход: таблетка падает, от неё расходится волна, открываются круги; затем название. Миллисекунды. */
const INTRO = { fall: 240, wave: 430, side: 150, title: 470, end: 1000 };
/** Затемнение у края, за которым видна страница (её цвет — в index.html): ширина и с какого зазора, пикселей страницы, оно нужно. */
const EDGE = { w: 80, from: 8, color: 0x04060c };
/** Уход: чистый круг нажатой таблетки накрывает весь экран. */
const LEAVE = { ms: 230, color: 0x0a1130 };

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeOut = (p: number): number => 1 - (1 - p) ** 3;
/** Чуть проскакивает и возвращается. */
const back = (p: number): number => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;

/** Чистое место: круг вокруг таблетки или пилюля под надписью. `p` — доля пути от таблетки до края. */
class Spot {
  readonly zone: Zone;
  over = false;
  /** Сколько прошла по толпе световая волна, пикселей. */
  flare = 1e6;
  /** Насколько открыто: во время входа растёт от 0 до 1. */
  open = 1;
  phase: number;
  private swell = 0;
  private kick = 0;

  constructor(
    readonly image: Phaser.GameObjects.Image,
    readonly x: number,
    readonly y: number,
    readonly half: number,
    readonly r: number,
    /** Откуда расходятся волны: таблетка. У пилюль их нет. */
    readonly from: { x: number; y: number; r: number } | null = null,
    readonly rings = 0,
    phase = 0,
  ) {
    this.zone = { x, y, r, half };
    this.phase = phase;
  }

  /** Круг волны на доле пути `p`: середина сдвигается от таблетки к середине чистого места. */
  at(p: number, out: Phaser.Geom.Circle): Phaser.Geom.Circle {
    const f = this.from ?? { x: this.x, y: this.y, r: 0 };
    return out.setTo(f.x + (this.x - f.x) * p, f.y + (this.y - f.y) * p, f.r + (this.zone.r - f.r) * p);
  }

  move(dt: number, calm: boolean): void {
    this.kick *= Math.exp(-dt / KICK.s);
    this.swell += ((this.over ? SWELL : 0) - this.swell) * (1 - Math.exp(-dt / 0.07));
    this.flare += FLARE.speed * dt;
    this.phase += this.rings ? dt / PERIOD : 0;
    if (this.phase >= 1) {
      this.phase -= 1;
      if (!calm && this.open === 1) [this.kick, this.flare] = [1, 0];
    }
    this.zone.r = this.r + this.swell + this.kick * KICK.px;
  }
}

interface Bug {
  image: Phaser.GameObjects.Image;
  frames: Phaser.Textures.Frame[];
  frame: number;
  phase: number;
}
/** Бактерия вне толпы: идёт к таблетке или стоит там, где скоро откроется чистое место. */
interface Brave {
  image: Phaser.GameObjects.Image;
  spot: Spot;
  /** Номер в толпе, −1 — только на время входа. */
  i: number;
  vx: number;
  vy: number;
}
export interface Action {
  label: string;
  go: () => void;
}
export interface Note {
  text: string;
  size: number;
  color: string;
  weight: string;
}
export interface Link {
  id: string;
  side: 'left' | 'right';
  label: string;
  /** Другие надписи этой кнопки: пилюля сразу шириной под самую длинную. */
  also?: string[];
  tap: (text: Phaser.GameObjects.Text) => void;
}

/** Вход показываем один раз за запуск игры: при возвращении в меню всё уже на местах. */
let entered = false;

/**
 * Заставка: лабораторная чашка. Газон бактерий, на нём таблетки-кнопки, и вокруг каждой чистый круг: волнами расходится лекарство, и кто переступил край, лопается.
 * То же, что в бою: башня и её радиус. Рисунки — `menuArt.ts`, толпа — `lawn.ts`, описание — docs/dish-look-2027-01-01.md.
 */
export class MenuStage {
  /** Кнопки для проверок: центр и размер на экране игры. */
  readonly rects: Record<string, Rect> = {};
  /** Строки под главной таблеткой. */
  readonly notes: Phaser.GameObjects.Text[];
  private readonly spots: Spot[] = [];
  /** Чистое место у указателя; для толпы оно идёт после остальных. */
  private readonly touch: Zone = { x: 0, y: 0, r: 0, half: 0 };
  private readonly lawn: Lawn;
  private readonly bugs: Bug[] = [];
  private readonly zones: Phaser.GameObjects.Container;
  private readonly rings: Phaser.GameObjects.Graphics;
  private readonly crowd: Phaser.GameObjects.Container;
  private readonly drops: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly cover: Phaser.GameObjects.Graphics;
  private readonly kinds: Phaser.Textures.Frame[][];
  private readonly random = new Phaser.Math.RandomDataGenerator(['чашка']);
  private readonly tmp = new Phaser.Geom.Circle();
  private braves: Brave[] = [];
  private entry: ((now: number) => void)[] = [];
  private time = 0;
  private stepped = 0;
  private tick = 0;
  private nextBrave = 1.6;
  private tapped = -1;
  private leaving: { spot: Spot; ms: number; go: () => void } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    acts: { play: Action; upgrades: Action; almanac: Action },
    links: Link[],
    notes: Note[],
  ) {
    this.kinds = lawnFrames(scene);
    this.zones = scene.add.container(0, 0);
    this.rings = scene.add.graphics();
    const dot = bakeCanvasArt(scene, 'menu-drop', squareBox(6), (c) => disc(c, 0, 0, 5, '#ffffff'), 2);
    this.drops = scene.add.particles(0, 0, dot, { emitting: false, lifespan: { min: 260, max: 460 }, speed: { min: 40, max: 150 }, scale: { start: 0.3, end: 0.05 }, tint: [GERM, GERM, 0xb9ffd2] });
    this.crowd = scene.add.container(0, 0).add(this.drops);
    this.cover = scene.add.graphics();

    const dish = this.place(DISH.x, DISH.y, 0, DISH.r, TABLET, 7);
    const title = artImage(scene, logoArt(scene, getLang(), t('gameTitle')), LOGO).setPosition(DISH.x, TITLE_Y);
    const play = this.tablet(playTablet(scene, TABLET.r), TABLET);
    const word = scene.add.text(0, 0, acts.play.label.toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '37px', fontStyle: '800', color: PLAY_COLOR, resolution: 2.25 }).setOrigin(0.5);
    play.add(word.setScale(Math.min(1, 152 / word.width)));
    this.button('play', dish, play, TABLET.x, TABLET.y, PLAY_HIT, acts.play.go);
    this.notes = notes.map((n, i) => this.label(DISH.x, FOOT[i], n.text, n.size, n.color, n.weight));
    const sides = ([['upgrades', 'tree', -1], ['almanac', 'book', 1]] as const).map(([id, sign, side]) => {
      const from = { x: DISH.x + side * SIDE.dx, ...SIDE.tablet };
      const spot = this.place(from.x, SIDE.y, 0, SIDE.r, from, 3, 0.5);
      const tablet = this.tablet(sectionTablet(scene, from.r, sign), from);
      const label = this.label(from.x, SIDE.label, acts[id].label, 24, '#ffffff', '700');
      this.button(id, spot, tablet, from.x, SIDE.y, SIDE.r, acts[id].go);
      return { spot, tablet, label };
    });
    const rows = { left: 0, right: 0 };
    const pills = links.map((link) => this.link(link, rows[link.side]++));

    // под всем этим, снизу вверх: земля, толпа, затемнение у краёв. Бактерии лежат прямо в списке экрана: в контейнере каждая стоит дороже
    const under = (image: Phaser.GameObjects.Image): unknown => scene.children.addAt(image, 0);
    this.softEdges().forEach(under);
    const zones = this.spots.map((s) => s.zone);
    this.lawn = new Lawn(W, H, [...zones, this.touch], () => this.random.frac());
    for (let i = 0; i < this.lawn.count; i++) {
      const frames = this.randomKind();
      const image = this.bugImage(frames[0], this.lawn.x[i], this.lawn.y[i]);
      under(image);
      this.bugs.push({ image, frames, frame: 0, phase: this.random.frac() * LAWN_FRAMES });
    }
    under(scene.make.image({ key: groundArt(scene, W, H, zones) }, false).setOrigin(0).setScale(2));

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => {
      if (!over.length) this.tap(p.x, p.y);
    });
    if (!entered && !settings.calm) this.enter(play, title, sides, pills);
    entered = true;
    // свет толпы обновляется по очереди: к первому кадру он должен быть готов у всех
    for (let i = 0; i < LIGHT_TURNS; i++) this.move(0);
  }

  // ---------- сборка ----------

  private randomKind(): Phaser.Textures.Frame[] {
    return this.kinds[this.random.pick([0, 0, 0, 1, 2])];
  }

  private bugImage(frame: Phaser.Textures.Frame, x: number, y: number): Phaser.GameObjects.Image {
    return this.scene.make.image({ key: frame.texture.key, frame: frame.name, x, y }, false).setOrigin(0.5, LAWN_ORIGIN).setScale(LAWN_SCALE);
  }

  private place(x: number, y: number, half: number, r: number, from: Spot['from'] = null, rings = 0, phase = 0): Spot {
    const image = this.scene.make.image({ key: zoneArt(this.scene, half, r, from ? { x: from.x - x, y: from.y - y } : undefined), x, y }, false);
    this.zones.add(image);
    const spot = new Spot(image, x, y, half, r, from, rings, phase);
    this.spots.push(spot);
    return spot;
  }

  private tablet(key: string, at: { x: number; y: number; r: number }): Phaser.GameObjects.Container {
    return this.scene.add.container(at.x, at.y).add(artImage(this.scene, key, squareBox(at.r + TABLET_PAD)));
  }

  private label(x: number, y: number, text: string, size: number, color: string, weight = '600'): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, text, { fontFamily: UI_FONT, fontSize: `${size}px`, fontStyle: weight, color, resolution: 2.25 }).setOrigin(0.5);
  }

  /** Круглая область нажатия: под мышью чистое место шире, а таблетка крупнее; от нажатия она проседает, и круг накрывает экран. */
  private button(id: string, spot: Spot, tablet: Phaser.GameObjects.Container, x: number, y: number, r: number, go: () => void): void {
    const { scene } = this;
    const to = (scale: number, duration = 130): unknown => scene.tweens.add({ targets: tablet, scale, duration, ease: 'Sine.easeOut' });
    scene.add
      .zone(x, y, r * 2, r * 2)
      .setInteractive({ hitArea: new Phaser.Geom.Circle(r, r, r), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true })
      .on('pointerover', () => {
        spot.over = true;
        to(1.045);
      })
      .on('pointerout', () => {
        spot.over = false;
        to(1);
      })
      .on('pointerdown', () => {
        if (this.leaving) return;
        sfx.uiTap();
        to(0.93, 70);
        if (settings.calm) {
          go();
          return;
        }
        this.leaving = { spot, ms: 0, go };
        for (const part of [this.cover, tablet]) scene.children.bringToTop(part);
      });
    this.rects[id] = { x, y, w: r * 2, h: r * 2 };
  }

  /** Мелкая кнопка: надпись на своей пилюле в нижнем углу. Область нажатия — до краёв экрана. */
  private link(link: Link, row: number): { spot: Spot; label: Phaser.GameObjects.Text } {
    const label = this.label(0, LINK.y - row * LINK.row, link.label, MIN_FONT, LINK.color);
    const wide = [...(link.also ?? []), link.label].map((s) => label.setText(s).width);
    const half = Math.ceil((Math.max(...wide) - LINK.r) / 2) + 2;
    const inset = LINK.gap + LINK.r + half;
    label.x = link.side === 'left' ? inset : W - inset;
    const spot = this.place(label.x, label.y, half, LINK.r);
    const rect = { x: label.x, y: label.y, w: inset * 2, h: LINK.row };
    this.scene.add
      .zone(rect.x, rect.y, rect.w, rect.h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        spot.over = true;
        label.setColor('#ffffff');
      })
      .on('pointerout', () => {
        spot.over = false;
        label.setColor(LINK.color);
      })
      .on('pointerdown', () => {
        sfx.uiTap();
        link.tap(label);
      });
    this.rects[link.id] = rect;
    return { spot, label };
  }

  /** На экранах других пропорций по бокам или сверху и снизу от игры видна страница: к этим краям газон темнеет до её цвета. */
  private softEdges(): Phaser.GameObjects.Image[] {
    const { scene } = this;
    const key = bakeCanvasArt(scene, 'menu-edge', { x: 0, y: 0, w: EDGE.w, h: 2 }, (c) => {
      const g = c.createLinearGradient(0, 0, EDGE.w, 0);
      for (const [at, alpha] of [[0, 1], [0.35, 0.62], [0.7, 0.18], [1, 0]]) g.addColorStop(at, rgba(EDGE.color, alpha));
      c.fillStyle = g;
      c.fillRect(0, 0, EDGE.w, 2);
    }, 1);
    const strip = (x: number, y: number, length: number, turn: number): Phaser.GameObjects.Image => scene.make.image({ key, x, y }, false).setOrigin(0, 0.5).setDisplaySize(EDGE.w, length).setRotation(turn);
    const sides = [strip(0, H / 2, H, 0), strip(W, H / 2, H, Math.PI)];
    const ends = [strip(W / 2, 0, W, Math.PI / 2), strip(W / 2, H, W, -Math.PI / 2)];
    const fit = (): void => {
      const { width, height } = scene.scale.canvasBounds;
      for (const s of sides) s.setVisible(window.innerWidth - width > EDGE.from);
      for (const s of ends) s.setVisible(window.innerHeight - height > EDGE.from);
    };
    fit();
    scene.scale.on(Phaser.Scale.Events.RESIZE, fit);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, fit));
    return [...sides, ...ends];
  }

  // ---------- вход ----------

  /** Часть входа: с `delay` за `ms` миллисекунд проходит `p` от 0 до 1. По своим часам: долгая сборка экрана на слабом телефоне не съедает начало. */
  private part(delay: number, ms: number, set: (p: number) => void): void {
    this.entry.push((now) => set(clamp01((now - delay) / ms)));
  }

  /** Бактерии повсюду, таблетка падает, волна от неё расчищает круги, затем встают название и подписи. */
  private enter(play: Phaser.GameObjects.Container, title: Phaser.GameObjects.Image, sides: { spot: Spot; tablet: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text }[], pills: { spot: Spot; label: Phaser.GameObjects.Text }[]): void {
    const drop = (tablet: Phaser.GameObjects.Container, delay: number): void => {
      this.part(delay, 60, (p) => tablet.setAlpha(p));
      this.part(delay, INTRO.fall, (p) => tablet.setScale(1 + 0.8 * (1 - p * p)));
    };
    const open = (spot: Spot, delay: number, ms: number): void => {
      spot.open = 0;
      this.sow(spot);
      this.part(delay, ms, (p) => (spot.open = easeOut(p)));
    };
    const show = (label: Phaser.GameObjects.Text, delay: number): void => this.part(delay, 200, (p) => label.setAlpha(p));
    drop(play, 0);
    open(this.spots[0], INTRO.fall, INTRO.wave);
    for (const { spot, tablet, label } of sides) {
      drop(tablet, INTRO.side);
      open(spot, INTRO.side + INTRO.fall, INTRO.wave * 0.7);
      show(label, INTRO.title);
    }
    for (const { spot, label } of pills) {
      open(spot, INTRO.title, 200);
      show(label, INTRO.title);
    }
    const full = title.scale;
    this.part(INTRO.title - 60, 120, (p) => title.setAlpha(p));
    this.part(INTRO.title - 60, 300, (p) => title.setScale(full * (0.86 + 0.14 * back(p))));
    for (const note of this.notes) show(note, INTRO.title + 120);
  }

  /** Бактерии там, где сейчас откроется чистое место: волна их лопнет. */
  private sow(spot: Spot): void {
    const from = spot.from ?? spot;
    for (let row = 0, y = spot.y - spot.r + 12; y < spot.y + spot.r; row++, y += 34)
      for (let x = spot.x - spot.half - spot.r + (row % 2) * 13; x < spot.x + spot.half + spot.r; x += 26) {
        const [px, py] = [x + this.random.frac() * 9, y + this.random.frac() * 9];
        if (Math.hypot(Math.max(0, Math.abs(px - spot.x) - spot.half), py - spot.y) > spot.r - 6) continue;
        const image = this.bugImage(this.randomKind()[0], px, py);
        image.setRotation(Math.atan2(from.x - px, py - from.y)).setAlpha(DIM * 1.7);
        this.crowd.add(image);
        this.braves.push({ image, spot, i: -1, vx: 0, vy: 0 });
      }
  }

  // ---------- каждый кадр ----------

  move(delta: number): void {
    const dt = Math.min(delta, 60) / 1000;
    const calm = settings.calm;
    this.time += dt;
    const now = this.time * 1000;
    for (const part of this.entry) part(now);
    if (now > INTRO.end) this.entry = [];
    this.followPointer(dt);
    for (const spot of this.spots) spot.move(dt, calm);
    this.drawSpots();
    // толпа считается реже кадров: сдвиги в ней мельче пикселя
    this.stepped += dt;
    if (this.stepped >= 1 / 40) {
      this.lawn.step(Math.min(0.05, this.stepped));
      this.stepped = 0;
    }
    this.drawLawn();
    this.moveBraves(dt, calm);
    this.leave(delta);
  }

  /** Для проверок: вход закончен, толпа и сколько бактерий из неё стоит внутри чистых мест. */
  info(): { ready: boolean; crowd: number; inside: number } {
    const { lawn } = this;
    let inside = 0;
    for (let i = 0; i < lawn.count; i++) if (!lawn.loose[i] && this.clear(lawn.x[i], lawn.y[i]) < 0) inside++;
    return { ready: !this.entry.length, crowd: lawn.count, inside };
  }

  /** Расстояние до края ближайшего чистого места, внутри него меньше нуля. */
  private clear(x: number, y: number): number {
    let best = 1e6;
    for (const s of this.spots) best = Math.min(best, Math.hypot(Math.max(0, Math.abs(x - s.x) - s.half), y - s.y) - s.zone.r);
    return best;
  }

  /** У мыши в толпе маленькое чистое место: бактерии расступаются и смотрят на указатель. */
  private followPointer(dt: number): void {
    const { touch } = this;
    const { input } = this.scene;
    const p = input.activePointer;
    const held = this.time < this.tapped;
    const mouse = !held && !p.wasTouch && input.manager.isOver && p.x + p.y > 0 && this.clear(p.x, p.y) > 0 && !input.hitTestPointer(p).length;
    if (mouse) [touch.x, touch.y] = [p.x, p.y];
    const aim = held ? TOUCH.tap : mouse ? TOUCH.mouse : 0;
    const r = touch.r + (aim - touch.r) * (1 - Math.exp(-dt / (aim > touch.r ? 0.06 : 0.2)));
    touch.r = r < 1 ? 0 : r;
  }

  private drawSpots(): void {
    const g = this.rings.clear();
    const c = this.tmp;
    for (const s of this.spots) {
      s.at(s.open, c);
      s.image.setPosition(c.x, c.y).setScale((ZONE_SCALE * c.radius) / s.r).setVisible(s.open > 0);
      for (let k = 0; k < s.rings; k++) {
        const p = (k + s.phase) / s.rings;
        if (p > s.open) continue;
        s.at(p, c);
        g.lineStyle(1.5, 0x8fa8ff, 0.36 * clamp01(p * 9) * (1 - 0.5 * p));
        g.strokeCircle(c.x, c.y, c.radius);
      }
    }
  }

  private drawLawn(): void {
    const { lawn, bugs, spots, time } = this;
    const tick = this.tick++;
    for (let i = 0; i < bugs.length; i++) {
      if (lawn.loose[i]) continue;
      const bug = bugs[i];
      const { image } = bug;
      const [x, y] = [lawn.x[i], lawn.y[i]];
      image.setPosition(x, y);
      image.rotation = lawn.turn[i] + Math.sin(time * 1.9 + bug.phase * 5) * 0.06;
      if ((i + tick) % LIGHT_TURNS) continue;
      image.visible = x > -24 && x < W + 24 && y > -28 && y < H + 28;
      const frame = Math.floor(time * 7 + bug.phase) % LAWN_FRAMES;
      if (frame !== bug.frame) image.setFrame(bug.frames[(bug.frame = frame)], false, false);
      // у указателя своего Spot нет: свет растёт вместе с чистым местом
      const spot: Spot | undefined = spots[lawn.near[i]];
      const far = lawn.far[i];
      let light = (spot ? spot.open : clamp01(this.touch.r / TOUCH.mouse)) * Math.exp(-Math.max(0, far - STAND - 5) / FADE);
      const gap = spot ? (far - spot.flare) / FLARE.wide : 1;
      if (gap > -1 && gap < 1) light += FLARE.power * (1 - gap * gap) * Math.exp(-spot.flare / FLARE.far);
      // углы экрана темнее середины
      const corner = Math.hypot((x - W / 2) / W, (y - H / 2) / H);
      image.alpha = Math.min(1, DIM + (1 - DIM) * light) * (1 - 0.45 * clamp01((corner - 0.42) / 0.28));
    }
  }

  // ---------- смельчаки ----------

  /** Из первого ряда кто-нибудь идёт к таблетке, до первой встречной волны. */
  private sendBrave(): void {
    const { lawn, bugs } = this;
    for (let attempt = 0; attempt < 40; attempt++) {
      const i = this.random.between(0, lawn.count - 1);
      const spot: Spot | undefined = this.spots[lawn.near[i]];
      if (!spot?.from || lawn.loose[i] || lawn.far[i] > STAND + 4 || !bugs[i].image.visible) continue;
      const image = this.step(i);
      const { x, y } = spot.from;
      const k = BRAVE.speed / Math.hypot(x - image.x, y - image.y);
      lawn.loose[i] = 1;
      this.braves.push({ image, spot, i, vx: (x - image.x) * k, vy: (y - image.y) * k });
      return;
    }
  }

  /** Бактерия вышла из толпы: вместо неё поверх чистых мест ставится такая же. */
  private step(i: number): Phaser.GameObjects.Image {
    const { lawn, bugs } = this;
    const image = this.bugImage(bugs[i].frames[0], lawn.x[i], lawn.y[i]).setRotation(lawn.turn[i]);
    bugs[i].image.visible = false;
    this.crowd.add(image);
    return image;
  }

  private moveBraves(dt: number, calm: boolean): void {
    this.nextBrave -= dt;
    if (this.nextBrave <= 0 && !calm && !this.leaving) {
      this.nextBrave = this.random.realInRange(BRAVE.gap[0], BRAVE.gap[1]);
      this.sendBrave();
    }
    if (!this.braves.length) return;
    this.braves = this.braves.filter(({ image, spot, i, vx, vy }) => {
      image.x += vx * dt;
      image.y += vy * dt;
      if (!this.reached(spot, image.x, image.y)) return true;
      // на входе лопаются сотни сразу: кольцо и капли не у каждой
      this.pop(image, i >= 0 || this.random.frac() < 0.22);
      if (i >= 0) this.lawn.rebirth(i);
      return false;
    });
  }

  /** Накрыла ли точку волна: на входе — край открывающегося места, потом — любое из колец. */
  private reached(spot: Spot, x: number, y: number): boolean {
    const inside = (p: number): boolean => {
      const c = spot.at(p, this.tmp);
      return Math.hypot(Math.max(0, Math.abs(x - c.x) - spot.half * p), y - c.y) < c.radius - 3;
    };
    if (this.entry.length) return spot.open === 1 || (spot.open > 0 && inside(spot.open));
    for (let k = 0; k < spot.rings; k++) if (inside((k + spot.phase) / spot.rings)) return true;
    return !spot.rings;
  }

  /** Гибель как в бою: тело раздувается и гаснет, расходится тонкое кольцо, летят капли. */
  private pop(image: Phaser.GameObjects.Image, rich: boolean): void {
    const { scene } = this;
    scene.tweens.add({ targets: image, scale: LAWN_SCALE * 1.5, alpha: 0, duration: 190, ease: 'Quad.easeOut', onComplete: () => image.destroy() });
    if (!rich) return;
    const ring = scene.make.image({ key: thinRing(scene), x: image.x, y: image.y }, false).setTint(GERM).setScale(9 / THIN_R);
    this.crowd.add(ring);
    scene.tweens.add({ targets: ring, scale: 32 / THIN_R, alpha: 0, duration: 340, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    this.drops.emitParticleAt(image.x, image.y, 6);
  }

  /** Нажатие на толпу: кто рядом, лопается, место на миг остаётся чистым. */
  private tap(x: number, y: number): void {
    const { lawn } = this;
    if (settings.calm || this.leaving || this.clear(x, y) <= 0) return;
    let n = 0;
    for (let i = 0; i < lawn.count; i++) {
      if (lawn.loose[i] || Math.hypot(lawn.x[i] - x, lawn.y[i] - y) > TOUCH.tap - 8) continue;
      this.pop(this.step(i), n++ < 5);
      lawn.rebirth(i);
    }
    if (n) sfx.destroy();
    [this.touch.x, this.touch.y] = [x, y];
    this.tapped = this.time + TOUCH.s;
  }

  // ---------- уход ----------

  private leave(delta: number): void {
    const { leaving } = this;
    if (!leaving) return;
    leaving.ms += delta;
    const p = clamp01(leaving.ms / LEAVE.ms);
    const { x, y, zone } = leaving.spot;
    const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 20;
    const r = zone.r + (far - zone.r) * p * p;
    this.cover.clear().fillStyle(LEAVE.color, easeOut(clamp01(p * 2))).fillCircle(x, y, r).lineStyle(3, 0xd6ecff, 0.9).strokeCircle(x, y, r);
    if (p < 1) return;
    this.leaving = null;
    leaving.go();
  }
}
