import Phaser from 'phaser';
import { artImage, bakeCanvasArt, type ArtBox } from '../art';
import { CONFIG } from '../config';
import { t } from '../i18n';
import { attemptLog, canBuy, dnaAtCap, farLevel, hasProgress, metaDna, resetProgress } from '../meta';
import { copyText } from '../attempt';
import { COPY_ENABLED } from '../debug';
import { levelShade, paintLevelMap, type MapView } from '../mapPicture';
import { LOGO, paintLogo, paintVeil } from '../menuArt';
import { MenuLife } from '../menuLife';
import { setCurrentLevel } from '../progress';
import { addButton, addPlate, setScreenInfo, textStyle, titleText, type Rect } from '../screens';
import { settings } from '../settings';
import { MIN_FONT, TEXT_COLORS, fs } from '../theme';
import { FPS_ENABLED, FpsMeter } from '../perf';
import { signImage } from '../treeArt';
import { SettingsWindow } from '../ui/SettingsWindow';
import { music } from '../music';

const { width: W, height: H } = CONFIG.screen;

/** Столбец слева: середина, название, счёт ДНК и кнопки (центры по вертикали). */
const COL = { x: 290, w: 460, logo: { x: 14, y: 14 }, dna: 266, play: 344, upgrades: 450, almanac: 546, small: 662 };
/** Карта фоном: во сколько раз мельче мира. Правый край — входы бактерий. */
const MAP_SCALE = 0.8;

/**
 * Главное меню (этап 5, docs/stage-5-plan.md): слева название, очки ДНК и кнопки «Играть» (выбор уровня), «Улучшения», «Альманах»; «Настройки» (этап 8) — справа вверху,
 * «Сбросить прогресс» (с подтверждением) и «Скопировать все попытки» — слева внизу. Фон — карта самого дальнего открытого уровня, на ней башни игрока отбиваются от бактерий.
 */
export class MenuScene extends Phaser.Scene {
  private life: MenuLife | null = null;
  /** Рисование карты — вторым кадром: меню с кнопками появляется сразу. */
  private later: (() => void) | null = null;

  constructor() {
    super('Menu');
  }

  update(_time: number, delta: number): void {
    this.life?.update(delta / 1000, !settings.calm);
    const paint = this.later;
    this.later = null;
    paint?.();
  }

  /** Фон: карта уровня, живая сцена на ней и затемнение под столбцом кнопок. */
  private buildBackdrop(): void {
    const level = farLevel();
    const all: ArtBox = { x: 0, y: 0, w: W, h: H };
    const shade = levelShade(level);
    const view: MapView = { x: CONFIG.map.orgW + 24 * CONFIG.map.tile - W / MAP_SCALE, y: (19 * CONFIG.map.tile - H / MAP_SCALE) / 2, scale: MAP_SCALE };
    const back = this.add.container(0, 0);
    artImage(this, bakeCanvasArt(this, `menu-veil-${shade}`, all, (ctx) => paintVeil(ctx, W, H, shade), 0.5), all);
    const [r, g, b] = shade.split(',').map(Number);
    this.cameras.main.setBackgroundColor(Phaser.Display.Color.GetColor(r * 0.6 + 8, g * 0.6 + 6, b * 0.6 + 14));
    const key = `menu-map-${level}`;
    const show = (fresh: boolean): void => {
      // карта прошлого уровня больше не нужна: память картинок на телефоне ограничена
      for (const other of this.textures.getTextureKeys()) if (other.startsWith('menu-map-') && other !== key) this.textures.remove(other);
      const map = artImage(this, bakeCanvasArt(this, key, all, (ctx) => paintLevelMap(ctx, level, view, W, H), 1), all);
      const stage = this.add.container(0, 0);
      back.add([map, stage]);
      this.life = new MenuLife(this, stage, level, view);
      if (fresh && !settings.calm) this.tweens.add({ targets: back.setAlpha(0), alpha: 1, duration: 260 });
    };
    if (this.textures.exists(key)) show(false);
    else this.later = () => show(true);
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.life = null;
    this.later = null;
    this.buildBackdrop();
    const logo: ArtBox = { x: 0, y: 0, w: LOGO.w, h: LOGO.h };
    artImage(this, bakeCanvasArt(this, `menu-logo-${t('gameTitle')}`, logo, (ctx) => paintLogo(ctx, t('gameTitle')), 1), logo).setPosition(COL.logo.x, COL.logo.y);
    // на пределе счёта ДНК — серый, без текста (сообщение 2 от 28 октября 2026, п. 3)
    const balance = this.add.text(COL.x + 14, COL.dna, t('dnaBalance', { n: metaDna() }), textStyle(30, dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main)).setOrigin(0.5);
    const chip = this.add.graphics();
    const chipW = balance.width + 78;
    chip.fillStyle(0x0b0716, 0.72).fillRoundedRect(COL.x - chipW / 2, COL.dna - 23, chipW, 46, 23).lineStyle(2, 0xa9d8ff, 0.5).strokeRoundedRect(COL.x - chipW / 2, COL.dna - 23, chipW, 46, 23);
    this.children.moveBelow(chip as Phaser.GameObjects.GameObject, balance);
    signImage(this, 'helix', 16, '#8fe6ff').setPosition(COL.x - chipW / 2 + 28, COL.dna);
    const play = addButton(this, { x: COL.x, y: COL.play, w: COL.w, h: 98, label: t('menuPlay'), fontSize: 46, onTap: () => this.scene.start('Levels') });
    const upgrades = addButton(this, { x: COL.x, y: COL.upgrades, w: COL.w, h: 88, label: t('upgradesBtn'), fontSize: 40, look: 'alt', onTap: () => this.scene.start('Upgrades', { from: 'menu' }) });
    // хватает ДНК хотя бы на один узел — зелёная стрелка на кнопке
    if (Object.keys(CONFIG.meta.upgrades).some(canBuy)) this.addReadyMark(COL.x + COL.w / 2 - 20, COL.upgrades - 34);
    const almanac = addButton(this, { x: COL.x, y: COL.almanac, w: COL.w, h: 78, label: t('almanacBtn'), fontSize: 36, look: 'calm', onTap: () => this.scene.start('Almanac', { from: 'menu' }) });
    // «Настройки» (этап 8: громкость, режим без вспышек, клавиши): маленькая кнопка в правом верхнем углу — на месте прежней кнопки «Звук»; по тапу — окно поверх меню
    let settingsWin: SettingsWindow | null = null;
    const settingsBtn = addButton(this, {
      x: W - 130,
      y: 48,
      w: 220,
      h: 62,
      label: t('settingsTitle'),
      fontSize: 28,
      look: 'calm',
      onTap: () => {
        if (!settingsWin) settingsWin = new SettingsWindow(this, 1000, () => (settingsWin = null));
      },
    });
    // «Сбросить прогресс»: маленькая кнопка внизу слева, цвета кнопки «Альманах»; показывается, только когда есть что сбрасывать (очки ДНК, узлы или звёзды);
    // по тапу — окно подтверждения поверх меню (нижние кнопки под ним не нажимаются)
    let dialog: { yes: Rect; no: Rect; plate: Rect; texts: string[] } | null = null;
    const reset = hasProgress()
      ? addButton(this, {
          x: 158,
          y: COL.small,
          w: 256,
          h: 54,
          label: t('resetBtn'),
          fontSize: 23,
          look: 'calm',
          onTap: () => {
            if (!dialog) dialog = this.openResetDialog();
          },
        })
      : null;

    // «Скопировать все попытки» (строки итога последних попыток, по строке на попытку): рядом со сбросом; показывается, когда в журнале есть строки
    const log = attemptLog();
    let copyAll: Rect | null = null;
    if (COPY_ENABLED && log.length > 0) {
      const x = reset ? 456 : 188;
      // под кнопкой — получилось ли скопировать (сама кнопка надпись не меняет)
      const status = this.add.text(x, 705, '', textStyle(fs(20, 22), TEXT_COLORS.soft)).setOrigin(0.5);
      copyAll = addButton(this, {
        x,
        y: COL.small,
        w: 316,
        h: 54,
        label: t('copyAllAttempts'),
        fontSize: 23,
        look: 'calm',
        onTap: () => {
          void copyText(log.join('\n')).then((ok) => status.setText(t(ok ? 'copyAttemptDone' : 'copyAttemptFail')));
        },
      });
    }

    // Знак авторского права — в правом нижнем углу: слева внизу мелкие кнопки
    const copyright = this.add.text(W - 104, H - 20, t('copyright'), textStyle(MIN_FONT, TEXT_COLORS.main)).setOrigin(0.5);
    if (FPS_ENABLED) new FpsMeter(this, 'bottom');
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'menu', buttons: { play, upgrades, almanac, settings: settingsBtn, ...(reset ? { reset } : {}), ...(copyAll ? { copyAll } : {}), ...(dialog ? { resetYes: dialog.yes, resetNo: dialog.no } : {}), ...(settingsWin ? settingsWin.buttons() : {}) }, texts: [t('gameTitle'), balance.text, ...(dialog ? dialog.texts : []), ...(settingsWin ? settingsWin.info().texts : [])], labels: { copyright: { x: copyright.x, y: copyright.y, w: copyright.width, h: copyright.height }, ...(dialog ? { resetPlate: dialog.plate } : {}) } }
        : null,
    );
  }

  /** Зелёный кружок со стрелкой вверх на кнопке «Улучшения». */
  private addReadyMark(x: number, y: number): void {
    const mark = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x0b0716, 1).fillCircle(0, 0, 21).fillStyle(0x35c76a, 1).fillCircle(0, 0, 17);
    g.lineStyle(5, 0xffffff, 1).beginPath().moveTo(0, 9).lineTo(0, -8).strokePath();
    g.beginPath().moveTo(-7.5, -1.5).lineTo(0, -9).lineTo(7.5, -1.5).strokePath();
    mark.add(g);
    if (!settings.calm) this.tweens.add({ targets: mark, scale: { from: 1, to: 1.14 }, duration: 640, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /**
   * Окно подтверждения сброса: затемнение на весь экран поверх меню (глушит нажатия под ним), непрозрачная подложка под заголовком, текстом и кнопками (кнопки меню сквозь неё не просвечивают),
   * вопрос, пояснение, «Да, сбросить» и «Отмена». Все части создаются после кнопок меню, поэтому лежат над ними.
   */
  private openResetDialog(): { yes: Rect; no: Rect; plate: Rect; texts: string[] } {
    this.add.rectangle(W / 2, H / 2, W, H, 0x080412, 0.78);
    this.add.zone(W / 2, H / 2, W, H).setInteractive();
    const plate: Rect = { x: W / 2, y: H / 2 + 15, w: W - 140, h: 370 };
    addPlate(this, plate);
    const title = titleText(this, W / 2, H / 2 - 112, t('resetTitle'), 52);
    const text = this.add.text(W / 2, H / 2 - 30, t('resetText'), { ...textStyle(30), align: 'center', wordWrap: { width: W - 200 } }).setOrigin(0.5);
    const close = (): void => {
      this.scene.restart();
    };
    const yes = addButton(this, {
      x: W / 2 - 180,
      y: H / 2 + 120,
      w: 320,
      h: 84,
      label: t('resetYes'),
      fontSize: 34,
      look: 'danger',
      onTap: () => {
        resetProgress();
        setCurrentLevel(1);
        close();
      },
    });
    const no = addButton(this, { x: W / 2 + 180, y: H / 2 + 120, w: 320, h: 84, label: t('resetNo'), fontSize: 34, look: 'calm', onTap: close });
    return { yes, no, plate, texts: [title.text, text.text] };
  }
}
