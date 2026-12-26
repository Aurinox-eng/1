import Phaser from 'phaser';
import { artImage } from '../art';
import { CONFIG } from '../config';
import { getLang } from '../lang';
import { settings } from '../settings';
import { lookKey } from './files';
import { bolt, flare, shockRing, softDot, trail } from './glow';
import { onePass, type PassValues } from './onePass';
import { solidArt } from './solid';

const { width: W, height: H } = CONFIG.screen;

/** Солнце, которое закрыла бактерия: середина кадра. */
export const SUN = { x: W / 2, y: 374 };
/** Ширина картинки бактерии на экране и радиус её тела. */
export const TITAN = { w: 1016, body: 176 };
/** Ширина картинки неба (с запасом: она сдвигается за указателем) и картинок лучей. */
const SKY_W = W * 1.06;
const RAYS_W = 1200;
const COLOR = { sky: 0x9fd0ff, bolt: 0x7fc4ff, hot: 0xe6f6ff, germ: 0x3dff8a, sun: 0xffb45a };
/** Логотип: ширина, у каждого языка — высота строк и размер верхнего слова («PILLS» короче и выше), тени под словами (y, ширина, высота, сила). */
const LOGO = {
  width: 560,
  ru: { y: [62, 113, 166], top: 1 },
  en: { y: [54, 113, 168], top: 0.9 },
  shade: [[70, 900, 230, 0.75], [160, 860, 200, 0.6]],
};
/** Насколько слой сдвигается за указателем, пикселей на половину экрана. */
const DEPTH = { sky: 5, sun: 9, far: 13, titan: 17, near: 34, front: 62, logo: 6 };

/** Капсула эскадры: место середины, ширина картинки, нос (доли ширины от середины), угол полёта, глубина. */
export interface Ship {
  art: string;
  x: number;
  y: number;
  w: number;
  nose: [number, number];
  angle: number;
  depth: number;
}
export const SHIPS: Ship[] = [
  { art: 'cap-c', x: 372, y: 520, w: 150, nose: [0.367, -0.137], angle: -0.5, depth: 24 },
  { art: 'cap-b', x: 162, y: 246, w: 226, nose: [0.417, -0.02], angle: 0.1, depth: 30 },
  { art: 'cap-a', x: 176, y: 462, w: 322, nose: [0.375, -0.158], angle: -0.34, depth: 40 },
];
interface Flyer extends Ship {
  side: -1 | 1;
  image: Phaser.GameObjects.Image;
  tail: Phaser.GameObjects.Image;
  phase: number;
  /** Отдача после выстрела, 1 → 0. */
  kick: number;
}
interface Drifter {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  spin: number;
  depth: number;
  phase: number;
}
interface Shot {
  image: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ms: number;
  dur: number;
}

/** Выстрел раз в столько миллисекунд (от и до), полёт заряда, «рёв» бактерии раз в столько. */
const SHOT_GAP = [260, 760];
const SHOT_MS = 380;
const ROAR_GAP = 11000;
const ROAR_MS = 2200;
/** Влёт эскадры и логотипа при открытии. */
const INTRO_MS = 1300;

const easeOut = (p: number): number => 1 - (1 - p) ** 3;
const back = (p: number): number => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** К краям кадр темнеет: взгляд держится на середине. В картинках неба и лучей это уже есть (tools/look/export_menu.py), здесь — для звёзд и дальних клеток. */
const lightAt = (x: number, y: number): number => 1 - 0.72 * clamp01((Math.hypot((x - W / 2) / W, (y - H / 2) / H) - 0.3) / 0.32);

/** Заставка меню: затмение, исполинская бактерия и две эскадры капсул, которые её обстреливают. */
export class MenuStage {
  private readonly layers: { box: Phaser.GameObjects.Container; depth: number }[] = [];
  private readonly stars: { image: Phaser.GameObjects.Image; speed: number; phase: number; power: number }[] = [];
  private readonly drifters: Drifter[] = [];
  private readonly fleet: Flyer[] = [];
  private readonly shots: Shot[] = [];
  private readonly titan: Phaser.GameObjects.Container;
  /** Числа двух больших проходов: небо с лучами и бактерия (src/look/onePass.ts). */
  private readonly sky: PassValues;
  private readonly germ: PassValues;
  private readonly fx: Phaser.GameObjects.Container;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly logo: Phaser.GameObjects.Image[] = [];
  private readonly pan = { x: 0, y: 0 };
  private readonly recoil = { x: 0, y: 0 };
  private ms = 0;
  private nextShot = INTRO_MS + 300;
  private nextRoar = 5200;
  private roarAt = -ROAR_MS;

  constructor(private readonly scene: Phaser.Scene) {
    const dot = softDot(scene);
    // небо, солнце (оно в первом слое лучей) и лучи короны
    const sky = this.layer(DEPTH.sky);
    const back = this.picture('sky', W / 2, H / 2, SKY_W);
    sky.add(back);
    this.sky = { uSpan: [back.displayWidth / RAYS_W, back.displayHeight / RAYS_W] };
    if (!onePass([back], 'sky', ['rays0', 'rays1'], this.sky)) sky.add(['rays0', 'rays1'].map((name) => this.lit(name, SUN.x, SUN.y, RAYS_W)));
    const random = new Phaser.Math.RandomDataGenerator(['pvb']);
    for (let i = 0; i < 190; i++) {
      const [x, y] = [random.between(-20, W + 20), random.between(-20, H + 20)];
      if (Math.hypot(x - SUN.x, y - SUN.y) < 260) continue;
      const power = 0.12 + 0.88 * random.frac() ** 4;
      const image = scene.add.image(x, y, dot).setScale(0.035 + 0.085 * power).setTint(random.frac() < 0.3 ? 0xffd9a8 : COLOR.sky).setBlendMode(Phaser.BlendModes.ADD);
      sky.add(image);
      this.stars.push({ image, speed: 0.4 + random.frac() * 1.4, phase: random.frac() * 7, power: power * lightAt(x, y) });
    }
    // дальние кровяные клетки
    const far = this.layer(DEPTH.far);
    [[262, 118, 58, 0], [1018, 118, 58, 1], [92, 372, 44, 2], [1188, 372, 44, 5]].forEach(([x, y, w, i], k) => far.add(this.cell(x, y, w, i, 0.55 * lightAt(x, y), k)));
    // бактерия: тело, свет прожилок и отсвет по краю
    const middle = this.layer(DEPTH.titan);
    this.titan = scene.add.container(SUN.x, SUN.y);
    const body = solidArt(scene, 'titan', 0, 0, TITAN.w / scene.textures.get(lookKey('titan')).source[0].width, 0.5);
    this.titan.add(body);
    this.germ = { uBody: TITAN.body / TITAN.w };
    if (!onePass(body, 'titan', ['titan-halo', 'titan-glow'], this.germ)) this.titan.add(['titan-halo', 'titan-glow'].map((name) => this.lit(name, 0, 0, TITAN.w)));
    middle.add(this.titan);
    // эскадры: слева и зеркально справа
    const jet = trail(scene);
    for (const ship of SHIPS)
      for (const side of [-1, 1] as const) {
        const box = this.layer(ship.depth);
        const tail = artImage(scene, jet, { x: -256, y: -32, w: 256, h: 64 }).setTint(COLOR.bolt).setBlendMode(Phaser.BlendModes.ADD);
        const image = this.picture(ship.art, 0, 0, ship.w).setFlipX(side > 0);
        box.add([tail, image]);
        this.fleet.push({ ...ship, side, image, tail, phase: random.frac() * 7, kick: 0 });
      }
    // заряды, вспышки и капли
    this.fx = this.layer(DEPTH.titan);
    this.sparks = scene.add.particles(0, 0, dot, { emitting: false, blendMode: 'ADD', lifespan: { min: 420, max: 900 }, speed: { min: 60, max: 330 }, scale: { start: 0.13, end: 0 }, alpha: { start: 1, end: 0 }, tint: [COLOR.germ, 0x9dffc4, COLOR.hot], gravityY: 0 });
    this.fx.add(this.sparks);
    // ближние клетки: не в фокусе, у самых краёв
    const front = this.layer(DEPTH.front);
    [[-28, 640, 210, 1], [W + 28, 640, 210, 3], [-10, 30, 130, 5], [W + 10, 30, 130, 2]].forEach(([x, y, w, i], k) => front.add(this.cell(x, y, w, i, 0.34, k + 20)));
    this.buildLogo();
    this.move(0);
  }

  private layer(depth: number): Phaser.GameObjects.Container {
    const box = this.scene.add.container(0, 0);
    this.layers.push({ box, depth });
    return box;
  }

  private picture(name: string, x: number, y: number, w: number): Phaser.GameObjects.Image {
    const image = this.scene.add.image(x, y, lookKey(name));
    return image.setScale(w / image.width);
  }

  /** Слой света: складывается с тем, что под ним. */
  private lit(name: string, x: number, y: number, w: number): Phaser.GameObjects.Image {
    return this.picture(name, x, y, w).setBlendMode(Phaser.BlendModes.ADD);
  }

  private cell(x: number, y: number, w: number, frame: number, alpha: number, phase: number): Phaser.GameObjects.Image {
    const texture = this.scene.textures.get(lookKey('cells'));
    const { width, height } = texture.source[0];
    if (!texture.has('c0')) for (let i = 0; i < 6; i++) texture.add(`c${i}`, 0, ((i % 3) * width) / 3, (Math.floor(i / 3) * height) / 2, width / 3, height / 2);
    const image = this.scene.add.image(x, y, lookKey('cells'), `c${frame}`).setAlpha(alpha).setFlipX(x > W / 2);
    image.setScale(w / (width / 3));
    this.drifters.push({ image, x, y, spin: (phase % 2 ? 1 : -1) * 0.05, depth: 0, phase: phase * 1.7 });
    return image;
  }

  private buildLogo(): void {
    const lang = getLang();
    const box = this.layer(DEPTH.logo);
    const parts = ['a', 'm', 'b'].map((part) => this.scene.add.image(SUN.x, 0, lookKey(`logo-${lang}-${part}`)));
    const k = LOGO.width / Math.max(...parts.map((p) => p.width));
    // строки ближе, чем в общей картинке: верхнее слово, черта с «против», нижнее слово
    parts.forEach((p, i) => p.setScale(k * (i === 0 ? LOGO[lang].top : 1)).setY(LOGO[lang].y[i]));
    this.logo.push(...parts);
    // тень под словами: лучи и жгуты бактерии не спорят с буквами
    for (const [y, w, h, alpha] of LOGO.shade) box.add(this.scene.add.image(SUN.x, y, softDot(this.scene)).setDisplaySize(w, h).setTint(0x02040c).setAlpha(alpha));
    box.add(parts);
  }

  /** Каждый кадр: `dt` — миллисекунд с прошлого. */
  move(dt: number): void {
    this.ms += Math.min(dt, 60);
    const calm = settings.calm;
    const t = this.ms / 1000;
    this.followPointer(t, dt);
    for (const s of this.stars) s.image.setAlpha(s.power * (0.66 + 0.34 * Math.sin(t * s.speed + s.phase)));
    const roar = calm ? 0 : this.roar();
    // корона: два слоя лучей навстречу друг другу дают мерцание
    this.sky.uTurn1 = [Math.cos(t * 0.021), Math.sin(t * 0.021)];
    this.sky.uTurn2 = [Math.cos(t * 0.016), -Math.sin(t * 0.016)];
    this.sky.uPower = [0.93 + 0.07 * Math.sin(t * 1.15), 0.58 + 0.16 * Math.sin(t * 0.63 + 2)];
    for (const d of this.drifters) d.image.setPosition(d.x + Math.sin(t * 0.21 + d.phase) * 9, d.y + Math.cos(t * 0.17 + d.phase) * 7).setRotation(t * d.spin + d.phase * 0.2);
    // бактерия
    const intro = easeOut(clamp01(this.ms / INTRO_MS));
    this.recoil.x *= 0.9;
    this.recoil.y *= 0.9;
    this.titan.setPosition(SUN.x + this.recoil.x, SUN.y + this.recoil.y + Math.sin(t * 0.7) * 3).setScale((0.86 + 0.14 * intro) * (1 + 0.012 * Math.sin(t * 1.15) + 0.045 * roar));
    this.germ.uTime = t;
    this.germ.uSway = calm ? 0.35 : 1 + roar * 0.9;
    this.germ.uPower = [(0.75 + 0.25 * roar) * intro, clamp01((0.62 + 0.38 * roar) * intro)];
    this.moveFleet(t, intro, roar);
    if (!calm) this.fight(dt);
    this.moveLogo();
  }

  /** Глубина: слои сдвигаются за указателем, ближние сильнее; на телефоне кадр сам медленно покачивается. */
  private followPointer(t: number, dt: number): void {
    const p = this.scene.input.activePointer;
    const mouse = p && !p.wasTouch && (p.x !== 0 || p.y !== 0);
    const aim = mouse ? { x: (p.x - W / 2) / (W / 2), y: (p.y - H / 2) / (H / 2) } : { x: Math.sin(t * 0.23) * 0.55, y: Math.cos(t * 0.19) * 0.4 };
    const k = 1 - Math.exp(-dt / 260);
    this.pan.x += (Phaser.Math.Clamp(aim.x, -1, 1) - this.pan.x) * k;
    this.pan.y += (Phaser.Math.Clamp(aim.y, -1, 1) - this.pan.y) * k;
    for (const l of this.layers) l.box.setPosition(-this.pan.x * l.depth, -this.pan.y * l.depth * 0.6);
    // лучи ближе неба: их середина сдвигается сильнее
    const [w, h] = (this.sky.uSpan as [number, number]).map((v) => v * RAYS_W);
    const lag = DEPTH.sun - DEPTH.sky;
    this.sky.uSun = [0.5 + (SUN.x - W / 2 - this.pan.x * lag) / w, 0.5 + (SUN.y - H / 2 - this.pan.y * lag * 0.6) / h];
  }

  /** «Рёв»: раз в несколько секунд бактерия вспыхивает, жгуты бьют шире, по кадру идёт волна. Возвращает силу 0…1. */
  private roar(): number {
    if (this.ms >= this.nextRoar) {
      this.nextRoar = this.ms + ROAR_GAP;
      this.roarAt = this.ms;
      this.wave(SUN.x, SUN.y, 90, 620, 1500, COLOR.germ, 0.5);
    }
    const p = (this.ms - this.roarAt) / ROAR_MS;
    return p >= 1 ? 0 : Math.sin(Math.min(1, p * 3.2) * (Math.PI / 2)) * (1 - easeOut(Math.max(0, (p - 0.25) / 0.75)));
  }

  private moveFleet(t: number, intro: number, roar: number): void {
    for (const f of this.fleet) {
      f.kick *= 0.88;
      const late = clamp01((this.ms - 120 - f.depth * 6) / (INTRO_MS - 200));
      const come = (1 - easeOut(late)) * 420;
      // отдача и «рёв» отбрасывают назад, против полёта
      const push = come + f.kick * 14 + roar * 16;
      const dir = f.side;
      const ang = f.angle + Math.sin(t * 0.8 + f.phase) * 0.018;
      const x = (dir < 0 ? f.x : W - f.x) + dir * Math.cos(f.angle) * push + Math.sin(t * 0.55 + f.phase) * 5;
      const y = f.y - Math.sin(f.angle) * push + Math.sin(t * 0.9 + f.phase * 2) * 6;
      f.image.setPosition(x, y).setRotation(-dir * (ang - f.angle));
      const [nx, ny] = f.nose;
      const long = 0.78 + 0.1 * Math.sin(t * 21 + f.phase * 9) + 0.06 * Math.sin(t * 34 + f.phase) + come * 0.004;
      f.tail
        .setPosition(x + dir * nx * f.w * 0.84, y - ny * f.w * 0.84)
        .setRotation(dir < 0 ? f.angle : Math.PI - f.angle)
        .setScale((f.w / 256) * long, (f.w / 150) * (0.9 + 0.1 * Math.sin(t * 17 + f.phase)))
        .setAlpha(0.55 * intro);
    }
  }

  /** Стрельба эскадры: заряд летит в тело бактерии, на месте попадания — вспышка, волна и капли. */
  private fight(dt: number): void {
    if (this.ms >= this.nextShot) {
      this.nextShot = this.ms + Phaser.Math.Between(SHOT_GAP[0], SHOT_GAP[1]);
      const f = Phaser.Utils.Array.GetRandom(this.fleet);
      const dir = f.side;
      const x0 = f.image.x - dir * f.nose[0] * f.w * 1.02;
      const y0 = f.image.y + f.nose[1] * f.w * 1.02;
      const a = Phaser.Math.FloatBetween(-1.15, 1.15);
      const r = TITAN.body * Phaser.Math.FloatBetween(0.35, 0.98);
      const x1 = SUN.x + dir * Math.cos(a) * r;
      const y1 = SUN.y + Math.sin(a) * r;
      const image = artImage(this.scene, bolt(this.scene), { x: -96, y: -16, w: 128, h: 32 }).setTint(COLOR.bolt).setBlendMode(Phaser.BlendModes.ADD).setRotation(Math.atan2(y1 - y0, x1 - x0));
      image.setScale(image.scaleX * (0.5 + f.w / 420));
      this.fx.add(image);
      this.shots.push({ image, x0, y0, x1, y1, ms: 0, dur: SHOT_MS });
      f.kick = 1;
      this.flash(x0, y0, 0.2 + f.w / 1300, COLOR.bolt, 170);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.ms += dt;
      const p = s.ms / s.dur;
      if (p < 1) {
        s.image.setPosition(s.x0 + (s.x1 - s.x0) * p, s.y0 + (s.y1 - s.y0) * p);
        continue;
      }
      s.image.destroy();
      this.shots.splice(i, 1);
      const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
      this.recoil.x += ((s.x1 - s.x0) / len) * 4;
      this.recoil.y += ((s.y1 - s.y0) / len) * 4;
      this.flash(s.x1, s.y1, 0.62, COLOR.hot, 260);
      this.wave(s.x1, s.y1, 8, 74, 420, COLOR.germ, 0.9);
      this.sparks.emitParticleAt(s.x1, s.y1, 16);
    }
  }

  private flash(x: number, y: number, size: number, tint: number, ms: number): void {
    const image = this.scene.add.image(x, y, flare(this.scene)).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(size).setRotation(Math.random() * 3);
    this.fx.add(image);
    this.scene.tweens.add({ targets: image, scale: size * 1.5, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => image.destroy() });
  }

  private wave(x: number, y: number, from: number, to: number, ms: number, tint: number, alpha: number): void {
    const image = this.scene.add.image(x, y, shockRing(this.scene)).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(from / 112).setAlpha(alpha);
    this.fx.add(image);
    this.scene.tweens.add({ targets: image, scale: to / 112, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => image.destroy() });
  }

  /** Слова логотипа влетают с двух сторон и встают на место. */
  private moveLogo(): void {
    const p = clamp01((this.ms - 150) / 760);
    const e = p >= 1 ? 1 : back(p);
    this.logo.forEach((image, i) => {
      const q = i === 1 ? easeOut(clamp01((this.ms - 620) / 420)) : e;
      image.setX(SUN.x + (i === 0 ? -1 : i === 2 ? 1 : 0) * (1 - q) * 520).setAlpha(clamp01(q * 1.6));
    });
  }
}
