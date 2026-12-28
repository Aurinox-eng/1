import type Phaser from 'phaser';

/** Вид камеры: приближение и точка мира в середине окна карты. */
export interface Shot {
  zoom: number;
  cx: number;
  cy: number;
}

/**
 * «Камера» карты: сдвиг и приближение. Устроена просто — двигается и масштабируется контейнер с миром;
 * полосы интерфейса (верхняя и нижняя) лежат поверх и никуда не двигаются. Центр окна карты (cx, cy) задаётся в пикселях мира.
 */
export class CameraRig {
  zoom = 1;
  cx = 0;
  cy = 0;
  /** Тряска только карты (потеря жизни): сколько миллисекунд осталась, сколько всего и размах в пикселях экрана; панели и экран конца уровня не трясутся. */
  private shakeLeft = 0;
  private shakeTotal = 0;
  private shakeAmp = { x: 0, y: 0 };
  private shakeOffset = { x: 0, y: 0 };
  /** Пролёт камеры: сколько ещё стоять на месте, сколько лететь (мс) и откуда куда. */
  private flight: { waitMs: number; leftMs: number; ms: number; from: Shot; to: Shot } | null = null;

  /**
   * @param view окно, через которое видна карта (экран без верхней и нижней полос), пикселей экрана: левый верхний угол (x, y) и размер (w, h)
   * @param world размер мира, пикселей
   */
  constructor(
    private readonly target: Phaser.GameObjects.Container,
    private readonly view: { x: number; y: number; w: number; h: number },
    private readonly world: { w: number; h: number },
    private readonly limits: { min: number; max: number },
  ) {}

  /** Вид сейчас. */
  get shot(): Shot {
    return { zoom: this.zoom, cx: this.cx, cy: this.cy };
  }

  /** Карта всё ещё в этом виде: с тех пор её никто не двигал и не приближал. */
  isAt(shot: Shot): boolean {
    return this.zoom === shot.zoom && this.cx === shot.cx && this.cy === shot.cy;
  }

  set(zoom: number, cx: number, cy: number): void {
    this.zoom = Math.max(this.limits.min, Math.min(this.limits.max, zoom));
    this.cx = cx;
    this.cy = cy;
    this.clampCenter();
    this.apply();
  }

  /** Пролёт: постоять `waitMs`, затем за `ms` плавно прийти к нужному виду. Любое движение карты рукой его прерывает. */
  flyTo(zoom: number, cx: number, cy: number, waitMs: number, ms: number): void {
    const from: Shot = { zoom: this.zoom, cx: this.cx, cy: this.cy };
    this.set(zoom, cx, cy);
    const to: Shot = { zoom: this.zoom, cx: this.cx, cy: this.cy };
    this.set(from.zoom, from.cx, from.cy);
    this.flight = { waitMs, leftMs: ms, ms, from, to };
  }

  /** Игрок уже действует: остаток пролёта — быстро, за `ms`. Ответ — идёт ли сейчас пролёт. */
  landSoon(ms: number): boolean {
    const f = this.flight;
    if (!f) return false;
    if (f.waitMs > 0 || f.leftMs > ms) this.flight = { waitMs: 0, leftMs: ms, ms, from: { zoom: this.zoom, cx: this.cx, cy: this.cy }, to: f.to };
    return true;
  }

  /** Шаг пролёта (каждый кадр, реальное время, мс). Приближение меняется в одинаковое число раз за равное время, точка, к которой летим, не дёргается. */
  tickFlight(deltaMs: number): void {
    const f = this.flight;
    if (!f) return;
    if (f.waitMs > 0) {
      f.waitMs -= deltaMs;
      return;
    }
    f.leftMs = Math.max(0, f.leftMs - deltaMs);
    const t = 1 - f.leftMs / f.ms;
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const zoom = f.from.zoom * (f.to.zoom / f.from.zoom) ** eased;
    const same = Math.abs(f.to.zoom - f.from.zoom) < 1e-4;
    const k = same ? eased : (1 / f.from.zoom - 1 / zoom) / (1 / f.from.zoom - 1 / f.to.zoom);
    this.set(zoom, f.from.cx + (f.to.cx - f.from.cx) * k, f.from.cy + (f.to.cy - f.from.cy) * k);
    if (f.leftMs === 0) this.flight = null;
  }

  /** Запустить тряску карты: размах — доля размеров окна карты (как у `cameras.main.shake`: 0,012 ≈ 15 px по ширине). */
  shake(ms: number, intensity: number): void {
    this.shakeLeft = ms;
    this.shakeTotal = ms;
    this.shakeAmp = { x: intensity * this.view.w, y: intensity * this.view.h };
  }

  /** Шаг тряски (вызывается каждый кадр с реальным временем кадра, мс). */
  tickShake(deltaMs: number): void {
    if (this.shakeLeft <= 0) return;
    this.shakeLeft = Math.max(0, this.shakeLeft - deltaMs);
    const k = this.shakeTotal > 0 ? this.shakeLeft / this.shakeTotal : 0;
    this.shakeOffset = this.shakeLeft > 0 ? { x: (Math.random() * 2 - 1) * this.shakeAmp.x * k, y: (Math.random() * 2 - 1) * this.shakeAmp.y * k } : { x: 0, y: 0 };
    this.apply();
  }

  /** Состояние тряски карты для проверок: идёт ли, текущее смещение и положение контейнера карты на экране (с учётом смещения). */
  shakeInfo(): { active: boolean; offset: { x: number; y: number }; mapX: number; mapY: number } {
    return { active: this.shakeLeft > 0, offset: { ...this.shakeOffset }, mapX: this.target.x, mapY: this.target.y };
  }

  /** Точка мира под точкой экрана. */
  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.cx + (sx - this.view.x - this.view.w / 2) / this.zoom, y: this.cy + (sy - this.view.y - this.view.h / 2) / this.zoom };
  }

  /** Где на экране сейчас находится точка мира. */
  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return { x: this.view.x + this.view.w / 2 + (wx - this.cx) * this.zoom, y: this.view.y + this.view.h / 2 + (wy - this.cy) * this.zoom };
  }

  /** Сдвиг карты за пальцем: dsx, dsy — на сколько сместился палец на экране. */
  panBy(dsx: number, dsy: number): void {
    this.flight = null;
    this.cx -= dsx / this.zoom;
    this.cy -= dsy / this.zoom;
    this.clampCenter();
    this.apply();
  }

  /** Приближение в factor раз так, чтобы точка мира под (sx, sy) осталась на месте. */
  zoomAt(factor: number, sx: number, sy: number): void {
    this.flight = null;
    const anchor = this.screenToWorld(sx, sy);
    this.zoom = Math.max(this.limits.min, Math.min(this.limits.max, this.zoom * factor));
    this.cx = anchor.x - (sx - this.view.x - this.view.w / 2) / this.zoom;
    this.cy = anchor.y - (sy - this.view.y - this.view.h / 2) / this.zoom;
    this.clampCenter();
    this.apply();
  }

  /** Карта не уезжает за край: экран всегда внутри мира (а если мир меньше экрана — по центру). */
  private clampCenter(): void {
    const hx = this.view.w / 2 / this.zoom;
    const hy = this.view.h / 2 / this.zoom;
    this.cx = hx * 2 >= this.world.w ? this.world.w / 2 : Math.max(hx, Math.min(this.world.w - hx, this.cx));
    this.cy = hy * 2 >= this.world.h ? this.world.h / 2 : Math.max(hy, Math.min(this.world.h - hy, this.cy));
  }

  private apply(): void {
    this.target.setScale(this.zoom);
    this.target.setPosition(this.view.x + this.view.w / 2 - this.cx * this.zoom + this.shakeOffset.x, this.view.y + this.view.h / 2 - this.cy * this.zoom + this.shakeOffset.y);
  }
}
