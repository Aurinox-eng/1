import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from './art';
import { CONFIG } from './config';
import { levelScenery, type MapView } from './mapPicture';
import { paintShot } from './menuArt';
import { wasMet } from './meta';
import type { BacteriumKind } from './objects/Bacterium';
import { styleIcon } from './objects/styleArt';
import { createTowerArt, type TowerId } from './objects/Tower';
import { rng } from './organs/kit';
import type { Vec } from './pathing';
import { isTowerOpen } from './progress';
import { dyeCss } from './treeArt';

/**
 * Живая сцена главного меню: по дорожке настоящей карты ползут бактерии, башни игрока стреляют по ним. Только картинка: чисел баланса, монет и жизней здесь нет.
 * Показываются лишь купленные башни и встреченные бактерии, как в Альманахе. Двигаются готовые картинки, ничего не перерисовывается.
 */

const { width: W, height: H } = CONFIG.screen;
/** Где сцена не закрыта столбцом кнопок и кнопкой «Настройки», пикселей экрана: здесь стоят башни. */
const STAGE = { left: 640, right: 1236, top: 118, bottom: 660 };
const LIFE = { walkers: 15, towers: 6, apart: 150, speedMin: 34, speedMax: 62, range: 200, hits: 3, flightMs: 230 };
/** Башни, которые в меню целятся и стреляют (у остальных действие без снаряда: аура, свет, ловушка, доход). */
const SHOOTS = new Set<string>(['radius', 'area', 'snipe', 'poison', 'knockback', 'antibody', 'drip', 'puddle', 'freeze']);

interface Route {
  pts: Vec[];
  cum: number[];
  length: number;
}
interface Walker {
  body: Phaser.GameObjects.Container;
  long: boolean;
  route: Route;
  s: number;
  speed: number;
  lane: number;
  seed: number;
  hits: number;
  down: boolean;
}
interface Gun {
  x: number;
  y: number;
  barrel: Phaser.GameObjects.Container;
  shoots: boolean;
  tint: number;
  wait: number;
}

const rgbNumber = (css: string): number => {
  const [r, g, b] = css.replace(/[^\d,.]/g, '').split(',').map(Number);
  return (r << 16) | (g << 8) | b;
};

export class MenuLife {
  private readonly routes: Route[];
  private readonly walkers: Walker[] = [];
  private readonly guns: Gun[] = [];
  private readonly rnd = rng(1 + Math.floor(Math.random() * 2e9));
  private readonly shotKey: string;
  private time = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly layer: Phaser.GameObjects.Container, level: number, private readonly view: MapView) {
    const toScreen = (p: Vec): Vec => ({ x: (p.x - view.x) * view.scale, y: (p.y - view.y) * view.scale });
    const { routes, sites } = levelScenery(level);
    this.routes = routes.map((pts) => {
      const screen = pts.map(toScreen);
      const cum = [0];
      for (let i = 1; i < screen.length; i++) cum.push(cum[i - 1] + Math.hypot(screen[i].x - screen[i - 1].x, screen[i].y - screen[i - 1].y));
      return { pts: screen, cum, length: cum[cum.length - 1] };
    });
    const box = squareBox(18);
    this.shotKey = bakeCanvasArt(scene, 'menu-shot', box, (ctx) => paintShot(ctx, 8));
    this.placeTowers(sites.map((s) => ({ ...toScreen(s), gap: s.gap })), level);
    const kinds = (Object.keys(CONFIG.types) as BacteriumKind[]).filter((kind) => wasMet(`b:${kind}`));
    const cast = kinds.length > 0 ? this.shuffle(kinds).slice(0, 7) : (['coccus'] as BacteriumKind[]);
    for (let i = 0; i < LIFE.walkers; i++) this.addWalker(cast[i % cast.length], (i + this.rnd()) / LIFE.walkers);
  }

  private shuffle<T>(list: T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** Башни игрока — на настоящих клетках у самой дорожки, не ближе `apart` друг к другу. Новому игроку — три Таблетки. */
  private placeTowers(sites: (Vec & { gap: number })[], level: number): void {
    const own = (Object.keys(CONFIG.towers) as TowerId[]).filter((id) => isTowerOpen(id));
    const team = own.length > 1 ? this.shuffle(own).slice(0, LIFE.towers) : (['pill', 'pill', 'pill'] as TowerId[]);
    const spots = this.shuffle(sites.filter((s) => s.x > STAGE.left && s.x < STAGE.right && s.y > STAGE.top && s.y < STAGE.bottom)).sort((a, b) => Math.round(a.gap / 24) - Math.round(b.gap / 24));
    const taken: Vec[] = [];
    for (const id of team) {
      const spot = spots.find((s) => taken.every((q) => Math.hypot(q.x - s.x, q.y - s.y) > LIFE.apart));
      if (!spot) break;
      taken.push(spot);
      const holder = this.scene.add.container(spot.x, spot.y).setScale(this.view.scale * 1.12);
      const barrel = createTowerArt(this.scene, holder, id, Math.min(4, 1 + Math.floor(level / 5)));
      this.layer.add(holder);
      this.guns.push({ x: spot.x, y: spot.y, barrel, shoots: SHOOTS.has(CONFIG.towers[id].targeting), tint: rgbNumber(dyeCss(id, 0.35)), wait: 0.4 + this.rnd() * 1.2 });
    }
  }

  private addWalker(kind: BacteriumKind, share: number): void {
    const cfg = CONFIG.types[kind];
    const extent = 'length' in cfg && (kind === 'rod' || kind === 'runner') ? (cfg.length ?? cfg.radius * 2) / 2 : cfg.radius;
    const body = this.scene.add.container(0, 0, [styleIcon(this.scene, kind, Math.min(34, extent * this.view.scale * 1.15))]);
    this.layer.add(body);
    const route = this.routes[Math.floor(this.rnd() * this.routes.length)];
    const w: Walker = { body, long: kind === 'rod' || kind === 'runner', route, s: route.length * share, speed: 0, lane: 0, seed: this.rnd() * 10, hits: 0, down: false };
    this.deal(w);
    this.walkers.push(w);
    this.stand(w);
  }

  /** Своя скорость и место поперёк дорожки. */
  private deal(w: Walker): void {
    w.speed = LIFE.speedMin + this.rnd() * (LIFE.speedMax - LIFE.speedMin);
    w.lane = (this.rnd() - 0.5) * CONFIG.map.pathWidth * this.view.scale * 0.34;
  }

  /** Снова ко входу по случайному пути. */
  private restart(w: Walker): void {
    w.route = this.routes[Math.floor(this.rnd() * this.routes.length)];
    w.s = 0;
    w.hits = 0;
    w.down = false;
    this.deal(w);
    w.body.setAlpha(1).setScale(1);
  }

  private stand(w: Walker): void {
    const { pts, cum } = w.route;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < w.s) i++;
    const a = pts[i - 1];
    const b = pts[i];
    const u = (w.s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    w.body.setPosition(a.x + (b.x - a.x) * u - Math.sin(angle) * w.lane, a.y + (b.y - a.y) * u + Math.cos(angle) * w.lane);
    if (w.long) w.body.setRotation(angle + Math.PI / 2);
  }

  update(dt: number, shooting: boolean): void {
    const step = Math.min(dt, 0.05);
    this.time += step;
    for (const w of this.walkers) {
      if (w.down) continue;
      w.s += w.speed * step;
      this.stand(w);
      const k = Math.sin(this.time * 5 + w.seed) * 0.045;
      w.body.setScale(1 + k, 1 - k);
      if (w.s >= w.route.length || w.body.x < -50) this.restart(w);
    }
    if (!shooting) return;
    for (const gun of this.guns) {
      if (!gun.shoots) continue;
      gun.wait -= step;
      const target = this.nearest(gun);
      if (!target) continue;
      const want = Math.atan2(target.body.y - gun.y, target.body.x - gun.x);
      gun.barrel.setRotation(Phaser.Math.Angle.RotateTo(gun.barrel.rotation, want, step * 7));
      if (gun.wait <= 0 && Math.abs(Phaser.Math.Angle.Wrap(want - gun.barrel.rotation)) < 0.12) {
        gun.wait = 0.8 + this.rnd() * 0.7;
        this.fire(gun, target);
      }
    }
  }

  private nearest(gun: Gun): Walker | null {
    let best: Walker | null = null;
    let bestD: number = LIFE.range;
    for (const w of this.walkers) {
      if (w.down || w.body.x > W - 10 || w.body.y < 0 || w.body.y > H) continue;
      const d = Math.hypot(w.body.x - gun.x, w.body.y - gun.y);
      if (d < bestD) [best, bestD] = [w, d];
    }
    return best;
  }

  private fire(gun: Gun, target: Walker): void {
    const box = squareBox(18);
    const muzzle = 30 * this.view.scale;
    const shot = artImage(this.scene, this.shotKey, box)
      .setPosition(gun.x + Math.cos(gun.barrel.rotation) * muzzle, gun.y + Math.sin(gun.barrel.rotation) * muzzle)
      .setTint(gun.tint);
    this.layer.add(shot);
    this.scene.tweens.add({
      targets: shot,
      x: target.body.x,
      y: target.body.y,
      duration: LIFE.flightMs,
      onComplete: () => {
        shot.destroy();
        if (target.down || !target.body.active) return;
        target.hits++;
        if (target.hits >= LIFE.hits) this.pop(target, gun.tint);
        else this.scene.tweens.add({ targets: target.body, alpha: { from: 0.55, to: 1 }, duration: 140 });
      },
    });
  }

  /** Бактерия лопнула: брызги её места и новый заход со входа. */
  private pop(w: Walker, tint: number): void {
    w.down = true;
    const { x, y } = w.body;
    const box = squareBox(18);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + w.seed;
      const drop = artImage(this.scene, this.shotKey, box).setPosition(x, y).setTint(tint);
      this.layer.add(drop);
      const base = drop.scaleX * (0.5 + this.rnd() * 0.4);
      const far = 26 + this.rnd() * 22;
      this.scene.tweens.add({ targets: drop, x: x + Math.cos(a) * far, y: y + Math.sin(a) * far, scale: { from: base, to: base * 0.2 }, alpha: { from: 1, to: 0 }, duration: 380, ease: 'Quad.easeOut', onComplete: () => drop.destroy() });
    }
    this.scene.tweens.add({ targets: w.body, scale: 1.35, alpha: 0, duration: 170, onComplete: () => this.scene.time.delayedCall(500 + this.rnd() * 1600, () => this.restart(w)) });
  }
}
