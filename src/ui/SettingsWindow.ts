import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { COLOR, paintNucleus } from '../atomParts';
import { CONFIG } from '../config';
import { QA_MODE } from '../debug';
import { fullscreenAvailable, fullscreenOn, onFullscreenChange, toggleFullscreen } from '../fullscreen';
import { t } from '../i18n';
import { inLook } from '../look/battleArt';
import { fontOf, TITLE_FONT } from '../look/fonts';
import { isTouchScreen } from '../orientation';
import { clampVolume, setCalm, setMusic, setVolume, settings } from '../settings';
import { sfx } from '../sound';
import { TEXT_COLORS } from '../theme';
import { buttonImage, panelImage, roundImage, SHADE } from './skin';

const { width: W, height: H } = CONFIG.screen;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Что видно в окне «Настройки» — для проверок (`window.__pvbSettings.get()`, только `?qa`). */
export interface SettingsInfo {
  open: boolean;
  /** Громкость звуков и музыки, процентов, и режим «Без вспышек и тряски» (как в сохранении). */
  volume: number;
  music: number;
  calm: boolean;
  /** Включён ли полный экран. */
  fullscreen: boolean;
  /** Громкость шины музыки сейчас (null — звук ещё не запущен). */
  musicGain: number | null;
  /** Громкость общего усилителя звука сейчас (null — звук ещё не запущен), сколько звуков сыграно, выключен ли звук. */
  gain: number | null;
  played: number;
  muted: boolean;
  /** Кнопки окна (центр и размер на экране игры 1280×720); пусто, когда окно закрыто. track — полоса ползунка: x0/x1 — где 0 % и 100 %. */
  rects: {
    close?: Rect;
    minus?: Rect;
    plus?: Rect;
    track?: Rect & { x0: number; x1: number };
    musicMinus?: Rect;
    musicPlus?: Rect;
    musicTrack?: Rect & { x0: number; x1: number };
    calm?: Rect;
    /** «На весь экран»: нет, если браузер не поддерживает полный экран. */
    fullscreen?: Rect;
  };
  /** Надписи окна. */
  texts: string[];
}

declare global {
  interface Window {
    __pvbSettings?: { get: () => SettingsInfo };
  }
}

// Раскладка окна, пикселей экрана игры 1280×720 (на телефоне 844×390 всё в 0,54 раза меньше: кнопки не меньше 80 px игры ≈ 44 точки)
const PLATE = { x: W / 2, y: H / 2, w: 780, h: 680 };
const LEFT = PLATE.x - PLATE.w / 2 + 60;
const RIGHT = PLATE.x + PLATE.w / 2 - 60;
// два ползунка — «Звуки» и «Музыка» (план звука 4 декабря 2026, вариант Б)
const ROW = { title: PLATE.y - 285, volume: PLATE.y - 215, slider: PLATE.y - 150, music: PLATE.y - 80, musicSlider: PLATE.y - 15, calm: PLATE.y + 70, keys: PLATE.y + 150, close: PLATE.y + 260 };
/** Без строки клавиш переключатель стоит ниже: посередине между ползунком музыки и кнопками, пикселей. */
const CALM_SHIFT = 35;
/** Кнопки «−» и «+» у ползунка: видимый радиус и зона касания. */
const STEP_R = 34;
const HIT = 84;
/** Полоса ползунка: от правого края «−» до левого края «+». */
const TRACK = { x0: LEFT + HIT + 24, x1: RIGHT - HIT - 24, h: 12, knob: 24 };
/** Переключатель «Без вспышек и тряски». */
const SWITCH = { w: 112, h: 56 };
/** Нижние кнопки: «На весь экран» и «Закрыть» рядом; без первой «Закрыть» стоит по центру. */
const BOTTOM = { w: 320, h: 80, gap: 20 };

/** Металл и стекло полос и переключателя — как у рам окна. */
const SKIN = { glass: 0x0a0d18, bronze: 0x94804f, gold: 0xe9bd68, green: 0x1f6d4c, cream: 0xfff6dc, dust: 0xa7adbd };

/** Ручка ползунка: маленькое солнце. */
function knobImage(scene: Phaser.Scene, y: number): Phaser.GameObjects.Image {
  const r = TRACK.knob * 0.72;
  const box = squareBox(r * 4.2);
  return artImage(scene, bakeCanvasArt(scene, 'settings-knob', box, (c) => paintNucleus(c, r, 1), 1), box).setPosition(TRACK.x0, y);
}

let current: SettingsWindow | null = null;

if (QA_MODE) {
  window.__pvbSettings = {
    get: () =>
      current?.info() ?? { open: false, volume: settings.volume, music: settings.music, calm: settings.calm, fullscreen: fullscreenOn(), gain: sfx.gain, musicGain: sfx.musicGain, played: sfx.played, muted: sfx.muted, rects: {}, texts: [] },
  };
}

/**
 * Окно «Настройки» (этап 8, пп. 2–4; решение владельца 20 ноября 2026, сообщение 1, п. 6): громкость — ползунок 0–100 % шагом 10 % с кнопками «−» и «+», переключатель «Без вспышек и тряски»,
 * строка клавиш, «На весь экран» (решение владельца 22 декабря 2026, сообщение N, п. 6) и «Закрыть». Открывается из главного меню и из паузы (вместо прежней кнопки «Звук»). Затемнение на весь экран глушит нажатия под окном и не пропускает их к сцене
 * (на паузе тап по свободному месту не продолжает игру, пока окно открыто). Вид — как у окна сброса прогресса и паузы.
 */
export class SettingsWindow {
  private readonly box: Phaser.GameObjects.Container;
  private readonly sliderGfx: Phaser.GameObjects.Graphics;
  private readonly volumeKnob: Phaser.GameObjects.Image;
  private readonly musicKnob: Phaser.GameObjects.Image;
  private readonly switchGfx: Phaser.GameObjects.Graphics;
  private readonly valueText: Phaser.GameObjects.Text;
  private readonly musicGfx: Phaser.GameObjects.Graphics;
  private readonly musicText: Phaser.GameObjects.Text;
  /** Какой ползунок тянет указатель. */
  private dragKind: 'volume' | 'music' = 'volume';
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly rects: SettingsInfo['rects'] = {};
  /** Указатель, который тянет ползунок (null — никто). */
  private dragId: number | null = null;
  private closed = false;
  /** Высота строки «Без вспышек и тряски». */
  private readonly calmY = ROW.calm + (isTouchScreen() ? CALM_SHIFT : 0);
  /** Кнопка «На весь экран» (null — браузер полный экран не поддерживает) и отписка от смены режима. */
  private full: { on: Phaser.GameObjects.Image; off: Phaser.GameObjects.Image } | null = null;
  private readonly offFullscreen: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
    private readonly onClose: () => void,
  ) {
    current?.close();
    current = this;
    const stop = (event: Phaser.Types.Input.EventData): void => event.stopPropagation();
    const items: Phaser.GameObjects.GameObject[] = [];
    items.push(scene.add.rectangle(W / 2, H / 2, W, H, SHADE.color, SHADE.alpha));
    items.push(
      scene.add
        .zone(W / 2, H / 2, W, H)
        .setInteractive()
        .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => stop(e)),
    );
    items.push(panelImage(scene, PLATE.x - PLATE.w / 2, PLATE.y - PLATE.h / 2, PLATE.w, PLATE.h, [ROW.title + 40 - (PLATE.y - PLATE.h / 2)]));
    const title = this.label(PLATE.x, ROW.title, t('settingsTitle'), 46, COLOR.gold, 0.5);
    items.push(inLook(scene) ? title.setFontFamily(TITLE_FONT).setFontSize(38) : title);

    // Громкость: подпись слева, значение справа; ниже «−», ползунок, «+»
    items.push(this.label(LEFT, ROW.volume, t('settingsVolume'), 34, TEXT_COLORS.main, 0));
    this.valueText = this.label(RIGHT, ROW.volume, '', 34, COLOR.gold, 1);
    items.push(this.valueText);
    this.sliderGfx = scene.add.graphics();
    this.volumeKnob = knobImage(scene, ROW.slider);
    items.push(this.sliderGfx, this.volumeKnob);
    const step = CONFIG.settings.volumeStep;
    items.push(...this.roundButton(LEFT + HIT / 2, ROW.slider, '−', 'minus', () => this.changeVolume(settings.volume - step)));
    items.push(...this.roundButton(RIGHT - HIT / 2, ROW.slider, '+', 'plus', () => this.changeVolume(settings.volume + step)));
    const trackW = TRACK.x1 - TRACK.x0;
    const trackZone = scene.add
      .zone((TRACK.x0 + TRACK.x1) / 2, ROW.slider, trackW + TRACK.knob * 2, HIT)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        stop(e);
        this.dragId = pointer.id;
        this.dragKind = 'volume';
        this.changeVolume(this.volumeAt(pointer.x));
      });
    items.push(trackZone);
    this.rects.track = { x: (TRACK.x0 + TRACK.x1) / 2, y: ROW.slider, w: trackW + TRACK.knob * 2, h: HIT, x0: TRACK.x0, x1: TRACK.x1 };

    // Музыка: такой же ползунок
    items.push(this.label(LEFT, ROW.music, t('settingsMusic'), 34, TEXT_COLORS.main, 0));
    this.musicText = this.label(RIGHT, ROW.music, '', 34, COLOR.gold, 1);
    items.push(this.musicText);
    this.musicGfx = scene.add.graphics();
    this.musicKnob = knobImage(scene, ROW.musicSlider);
    items.push(this.musicGfx, this.musicKnob);
    items.push(...this.roundButton(LEFT + HIT / 2, ROW.musicSlider, '−', 'musicMinus', () => this.changeMusic(settings.music - step)));
    items.push(...this.roundButton(RIGHT - HIT / 2, ROW.musicSlider, '+', 'musicPlus', () => this.changeMusic(settings.music + step)));
    items.push(
      scene.add
        .zone((TRACK.x0 + TRACK.x1) / 2, ROW.musicSlider, trackW + TRACK.knob * 2, HIT)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
          stop(e);
          this.dragId = pointer.id;
          this.dragKind = 'music';
          this.changeMusic(this.volumeAt(pointer.x));
        }),
    );
    this.rects.musicTrack = { x: (TRACK.x0 + TRACK.x1) / 2, y: ROW.musicSlider, w: trackW + TRACK.knob * 2, h: HIT, x0: TRACK.x0, x1: TRACK.x1 };
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);

    // «Без вспышек и тряски»: подпись и переключатель; нажимается вся строка
    items.push(this.label(LEFT, this.calmY, t('settingsCalm'), 34, TEXT_COLORS.main, 0));
    this.switchGfx = scene.add.graphics();
    items.push(this.switchGfx);
    const calmRect: Rect = { x: PLATE.x, y: this.calmY, w: RIGHT - LEFT, h: HIT };
    items.push(
      scene.add
        .zone(calmRect.x, calmRect.y, calmRect.w, calmRect.h)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
          stop(e);
          setCalm(!settings.calm);
          sfx.select();
          this.redraw();
        }),
    );
    this.rects.calm = calmRect;

    // Клавиши (п. 2): в бою подсказок нет, поэтому список — здесь; на телефоне и планшете клавиш нет, и строки нет
    if (!isTouchScreen()) items.push(this.label(PLATE.x, ROW.keys, t('settingsKeys'), 24, TEXT_COLORS.soft, 0.5).setWordWrapWidth(PLATE.w - 50).setAlign('center'));

    // «На весь экран»: включает и возвращает обычный экран
    const full = fullscreenAvailable();
    const shift = full ? (BOTTOM.w + BOTTOM.gap) / 2 : 0;
    if (full) {
      const r: Rect = { x: PLATE.x - shift, y: ROW.close, w: BOTTOM.w, h: BOTTOM.h };
      this.full = { on: buttonImage(scene, r, 'go'), off: buttonImage(scene, r, 'calm') };
      let downId: number | null = null;
      items.push(
        this.full.on,
        this.full.off,
        this.label(r.x, r.y, t('settingsFullscreen'), 34, TEXT_COLORS.main, 0.5),
        scene.add
          .zone(r.x, r.y, r.w, r.h)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
            stop(e);
            downId = pointer.id;
            sfx.uiTap();
          })
          .on('pointerout', () => (downId = null))
          // по отпусканию: касание браузер считает действием игрока, только когда палец поднят
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (pointer.id !== downId) return;
            downId = null;
            void toggleFullscreen().then(() => this.redraw());
          }),
      );
      this.rects.fullscreen = r;
    }
    this.offFullscreen = onFullscreenChange(() => this.redraw());

    // «Закрыть»
    const close: Rect = { x: PLATE.x + shift, y: ROW.close, w: BOTTOM.w, h: BOTTOM.h };
    items.push(buttonImage(scene, close, 'calm'), this.label(close.x, close.y, t('settingsClose'), 34, TEXT_COLORS.main, 0.5));
    items.push(
      scene.add
        .zone(close.x, close.y, close.w, close.h)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
          stop(e);
          sfx.uiTap();
          this.close();
        }),
    );
    this.rects.close = close;

    this.box = scene.add.container(0, 0, items).setDepth(depth);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.close(false));
    this.redraw();
  }

  get isOpen(): boolean {
    return !this.closed;
  }

  /** Закрыть окно (`notify` — сообщить сцене: false, когда сцена сама закрывается). */
  close(notify = true): void {
    if (this.closed) return;
    this.closed = true;
    if (current === this) current = null;
    this.offFullscreen();
    this.scene.input.off('pointermove', this.onMove, this);
    this.scene.input.off('pointerup', this.onUp, this);
    this.scene.input.off('pointerupoutside', this.onUp, this);
    this.box.destroy();
    if (notify) this.onClose();
  }

  info(): SettingsInfo {
    return {
      open: !this.closed,
      volume: settings.volume,
      music: settings.music,
      calm: settings.calm,
      fullscreen: fullscreenOn(),
      gain: sfx.gain,
      musicGain: sfx.musicGain,
      played: sfx.played,
      muted: sfx.muted,
      rects: this.closed ? {} : { ...this.rects },
      texts: this.closed ? [] : this.texts.map((x) => x.text),
    };
  }

  /** Кнопки окна для описания экрана меню (`window.__pvbUi`). */
  buttons(): Record<string, Rect> {
    const r = this.rects;
    const out: Record<string, Rect> = {};
    if (r.close) out.settingsClose = r.close;
    if (r.minus) out.volumeMinus = r.minus;
    if (r.plus) out.volumePlus = r.plus;
    if (r.track) out.volumeTrack = { x: r.track.x, y: r.track.y, w: r.track.w, h: r.track.h };
    if (r.musicMinus) out.musicMinus = r.musicMinus;
    if (r.musicPlus) out.musicPlus = r.musicPlus;
    if (r.musicTrack) out.musicTrack = { x: r.musicTrack.x, y: r.musicTrack.y, w: r.musicTrack.w, h: r.musicTrack.h };
    if (r.calm) out.calmToggle = r.calm;
    if (r.fullscreen) out.fullscreenToggle = r.fullscreen;
    return out;
  }

  private volumeAt(x: number): number {
    return clampVolume(((x - TRACK.x0) / (TRACK.x1 - TRACK.x0)) * 100);
  }

  private changeVolume(value: number): void {
    const before = settings.volume;
    setVolume(value);
    if (settings.volume !== before) {
      this.redraw();
      // короткий «тик» новой громкостью: слышно, как громко стало (на 0 % — тишина)
      sfx.select();
    }
  }

  private changeMusic(value: number): void {
    const before = settings.music;
    setMusic(value);
    if (settings.music !== before) this.redraw();
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (this.dragId === null || pointer.id !== this.dragId || !pointer.isDown) return;
    if (this.dragKind === 'music') this.changeMusic(this.volumeAt(pointer.x));
    else this.changeVolume(this.volumeAt(pointer.x));
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.dragId) this.dragId = null;
  }

  /** Ползунок, значение и переключатель по текущим настройкам. */
  private redraw(): void {
    if (this.closed) return;
    // «На весь экран»: в полном экране — зелёная, как включённый переключатель
    this.full?.on.setVisible(fullscreenOn());
    this.full?.off.setVisible(!fullscreenOn());
    this.valueText.setText(t('settingsVolumeValue', { n: settings.volume }));
    this.musicText.setText(t('settingsVolumeValue', { n: settings.music }));
    this.drawSlider(this.sliderGfx, this.volumeKnob, ROW.slider, settings.volume);
    this.drawSlider(this.musicGfx, this.musicKnob, ROW.musicSlider, settings.music);
    const s = this.switchGfx.clear();
    const on = settings.calm;
    const sx = RIGHT - SWITCH.w;
    const sy = this.calmY - SWITCH.h / 2;
    s.fillStyle(on ? SKIN.green : SKIN.glass, 1).fillRoundedRect(sx, sy, SWITCH.w, SWITCH.h, SWITCH.h / 2);
    s.lineStyle(2.6, on ? SKIN.gold : SKIN.bronze, 1).strokeRoundedRect(sx, sy, SWITCH.w, SWITCH.h, SWITCH.h / 2);
    const r = SWITCH.h / 2 - 9;
    s.fillStyle(on ? SKIN.cream : SKIN.dust, 1).fillCircle(on ? sx + SWITCH.w - SWITCH.h / 2 : sx + SWITCH.h / 2, this.calmY, r);
  }

  /** Ползунок: полоса, пройденная часть золотом, отметки шагов 0, 10, …, 100 %, ручка — маленькое солнце. */
  private drawSlider(gfx: Phaser.GameObjects.Graphics, knob: Phaser.GameObjects.Image, y: number, v: number): void {
    const g = gfx.clear();
    const { x0, x1, h } = TRACK;
    const kx = x0 + ((x1 - x0) * v) / 100;
    g.fillStyle(SKIN.glass, 1).fillRoundedRect(x0, y - h / 2, x1 - x0, h, h / 2);
    g.lineStyle(2, SKIN.bronze, 1).strokeRoundedRect(x0, y - h / 2, x1 - x0, h, h / 2);
    if (v > 0) g.fillStyle(SKIN.gold, 1).fillRoundedRect(x0, y - h / 2, Math.max(h, kx - x0), h, h / 2);
    const steps = 100 / CONFIG.settings.volumeStep;
    for (let i = 0; i <= steps; i++) g.fillStyle((i * CONFIG.settings.volumeStep) <= v ? SKIN.gold : SKIN.bronze, 1).fillCircle(x0 + ((x1 - x0) * i) / steps, y + h / 2 + 12, 3.5);
    knob.setX(kx);
  }

  /** Круглая кнопка «−» или «+»: видимый круг радиуса STEP_R, зона касания HIT × HIT. */
  private roundButton(x: number, y: number, sign: string, key: 'minus' | 'plus' | 'musicMinus' | 'musicPlus', onTap: () => void): Phaser.GameObjects.GameObject[] {
    const plate = roundImage(this.scene, STEP_R).setPosition(x, y);
    const zone = this.scene.add
      .zone(x, y, HIT, HIT)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        onTap();
      });
    this.rects[key] = { x, y, w: HIT, h: HIT };
    return [plate, this.label(x, y - 2, sign, 44, TEXT_COLORS.main, 0.5), zone];
  }

  private label(x: number, y: number, text: string, size: number, color: string, ox: number): Phaser.GameObjects.Text {
    const label = this.scene.add
      .text(x, y, text, { fontFamily: fontOf(this.scene), fontSize: `${size}px`, fontStyle: 'bold', color, stroke: TEXT_COLORS.stroke, strokeThickness: 4, resolution: 2 })
      .setOrigin(ox, 0.5);
    this.texts.push(label);
    return label;
  }
}
