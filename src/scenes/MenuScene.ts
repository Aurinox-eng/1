import Phaser from 'phaser';
import { COLOR } from '../atomParts';
import { copyText } from '../attempt';
import { CONFIG } from '../config';
import { COPY_ENABLED, QA_MODE } from '../debug';
import { t } from '../i18n';
import { mapOfLevel } from '../level';
import { mapLook } from '../look/battleArt';
import { loadBattleArt, loadMenuArt, lookKey } from '../look/files';
import { TITLE_FONT, UI_FONT } from '../look/fonts';
import { softDot } from '../look/glow';
import { loadingPill } from '../look/loading';
import { MenuStage, SUN } from '../look/menuStage';
import { attemptLog, dnaAtCap, hasProgress, metaDna, resetProgress } from '../meta';
import { music } from '../music';
import { currentLevel, setCurrentLevel } from '../progress';
import { addButton, setScreenInfo, textStyle, type Rect } from '../screens';
import { sfx } from '../sound';
import { MIN_FONT, TEXT_COLORS } from '../theme';
import { SettingsWindow } from '../ui/SettingsWindow';
import { panelImage, SHADE } from '../ui/skin';

const { width: W, height: H } = CONFIG.screen;

/** Кнопки-пилюли внизу: главная посередине, по сторонам от неё — разделы. Ширина картинки больше самой пилюли: вокруг неё запас под блики. */
const PLAY = { x: SUN.x, y: 606, w: 330, h: 92, art: 358 };
const SECTION = { x: 312, y: 608, w: 266, h: 64, art: 288 };
/** Строки под главной кнопкой: очки ДНК и авторское право; мелкие кнопки — в нижних углах. */
const DNA_Y = 674;
const FOOT_Y = 700;
/** Отступ мелких кнопок от краёв экрана. */
const FOOT_X = 28;
/** Через сколько после открытия меню начинать загрузку картинок боя, мс. */
const WARM_UP_MS = 2600;

/**
 * Главное меню в образе «Микрокосмос» (docs/cosmos-look-2026-12-24.md): исполинская бактерия закрыла солнце, две эскадры капсул её обстреливают (`look/menuStage.ts`), сверху логотип,
 * внизу «Играть» между «Улучшениями» и «Альманахом», в углах «Сбросить прогресс» (с подтверждением) и «Настройки».
 */
export class MenuScene extends Phaser.Scene {
  private stage!: MenuStage;

  constructor() {
    super('Menu');
  }

  preload(): void {
    loadMenuArt(this);
    loadingPill(this);
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.cameras.main.setBackgroundColor(COLOR.night);
    this.stage = new MenuStage(this);
    this.warmUpBattle();
    // на пределе счёта ДНК — серый, без текста (сообщение 2 от 28 октября 2026, п. 3)
    const balance = this.add.text(SUN.x, DNA_Y, t('dnaBalance', { n: metaDna() }), { fontFamily: UI_FONT, fontSize: '24px', fontStyle: '700', color: dnaAtCap() ? TEXT_COLORS.dim : '#ffd58a', resolution: 2 }).setOrigin(0.5);
    balance.setShadow(0, 1, '#02040c', 6, false, true);
    const play = this.addPill(PLAY, 'btn-play', t('menuPlay'), 36, () => this.scene.start('Levels'));
    const upgrades = this.addPill({ ...SECTION, x: SUN.x - SECTION.x }, 'btn-small', t('upgradesBtn'), 21, () => this.scene.start('Upgrades', { from: 'menu' }));
    const almanac = this.addPill({ ...SECTION, x: SUN.x + SECTION.x }, 'btn-small', t('almanacBtn'), 21, () => this.scene.start('Almanac', { from: 'menu' }));
    // «Настройки» (этап 8: громкость, режим без вспышек, клавиши): окно поверх меню
    let settingsWin: SettingsWindow | null = null;
    const settingsBtn = this.addLink('right', t('settingsTitle'), () => {
      if (!settingsWin) settingsWin = new SettingsWindow(this, 1000, () => (settingsWin = null));
    });
    // «Сбросить прогресс»: показывается, только когда есть что сбрасывать (очки ДНК, узлы или звёзды); по тапу — окно подтверждения поверх меню (кнопки под ним не нажимаются)
    let dialog: { yes: Rect; no: Rect; plate: Rect; texts: string[] } | null = null;
    const reset = hasProgress()
      ? this.addLink('left', t('resetBtn'), () => {
          if (!dialog) dialog = this.openResetDialog();
        })
      : null;

    // «Скопировать все попытки» (строки итога последних попыток, по строке на попытку): над кнопкой сброса; показывается, когда в журнале есть строки
    const log = attemptLog();
    let copyAll: Rect | null = null;
    if (COPY_ENABLED && log.length > 0) {
      const link = this.addLink('left', t('copyAllAttempts'), () => {
        // надпись кнопки на время говорит, получилось ли скопировать
        void copyText(log.join('\n')).then((ok) => status.setText(t(ok ? 'copyAttemptDone' : 'copyAttemptFail')));
      }, FOOT_Y - 40);
      const status = this.add.text(FOOT_X, FOOT_Y - 74, '', { ...textStyle(MIN_FONT, TEXT_COLORS.soft, false), fontFamily: UI_FONT }).setOrigin(0, 0.5);
      copyAll = link;
    }

    // Знак авторского права внизу по центру
    const copyright = this.add.text(W / 2, FOOT_Y, t('copyright'), { fontFamily: UI_FONT, fontSize: `${MIN_FONT}px`, fontStyle: '600', color: '#8b97b8', resolution: 2 }).setOrigin(0.5);
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'menu', buttons: { play, upgrades, almanac, settings: settingsBtn, ...(reset ? { reset } : {}), ...(copyAll ? { copyAll } : {}), ...(dialog ? { resetYes: dialog.yes, resetNo: dialog.no } : {}), ...(settingsWin ? settingsWin.buttons() : {}) }, texts: [t('gameTitle'), balance.text, ...(dialog ? dialog.texts : []), ...(settingsWin ? settingsWin.info().texts : [])], labels: { copyright: { x: copyright.x, y: copyright.y, w: copyright.width, h: copyright.height }, ...(dialog ? { resetPlate: dialog.plate } : {}) } }
        : null,
    );
  }

  update(_time: number, delta: number): void {
    this.stage.move(delta);
  }

  /** Картинки боя подгружаются, пока игрок в меню: по одной, после заставки, чтобы она шла ровно. Чего не успели — загрузит сам бой. */
  private warmUpBattle(): void {
    const look = mapLook(mapOfLevel(currentLevel()));
    if (QA_MODE || !look) return;
    this.time.delayedCall(WARM_UP_MS, () => {
      this.load.maxParallelDownloads = 1;
      loadBattleArt(this, look.files);
      this.load.start();
    });
  }

  /** Кнопка-пилюля: под мышью чуть крупнее, при нажатии проседает и вспыхивает, затем открывается экран. */
  private addPill(at: { x: number; y: number; w: number; h: number; art: number }, art: string, label: string, size: number, onTap: () => void): Rect {
    const box = this.add.container(at.x, at.y);
    const glow = this.add.image(0, 0, softDot(this)).setTint(0x3f86ff).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(at.w * 1.5, at.h * 2.5).setAlpha(0.34);
    const image = this.add.image(0, 0, lookKey(art));
    image.setScale(at.art / image.width);
    const text = this.add.text(0, 1, label.toUpperCase(), { fontFamily: TITLE_FONT, fontSize: `${size}px`, fontStyle: '800', color: '#ffffff', resolution: 2.25 }).setOrigin(0.5).setShadow(0, 2, '#020a2c', 7, false, true);
    box.add([glow, image, text]);
    const grow = (scale: number, alpha: number): void => {
      this.tweens.killTweensOf([box, glow]);
      this.tweens.add({ targets: box, scale, duration: 140, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: glow, alpha, duration: 140 });
    };
    let done = false;
    this.add
      .zone(at.x, at.y, at.w, at.h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => grow(1.05, 0.62))
      .on('pointerout', () => grow(1, 0.34))
      .on('pointerdown', () => {
        if (done) return;
        done = true;
        sfx.uiTap();
        grow(0.95, 0.9);
        onTap();
      });
    return { x: at.x, y: at.y, w: at.w, h: at.h };
  }

  /** Мелкая кнопка в углу: одна надпись, под мышью светлее. */
  private addLink(side: 'left' | 'right', label: string, onTap: () => void, y = FOOT_Y): Rect {
    const left = side === 'left';
    const text = this.add.text(left ? FOOT_X : W - FOOT_X, y, label, { fontFamily: UI_FONT, fontSize: `${MIN_FONT}px`, fontStyle: '600', color: '#aab6d6', resolution: 2 }).setOrigin(left ? 0 : 1, 0.5);
    // область нажатия — от самого края экрана
    const w = Math.max(text.width + FOOT_X + 20, 180);
    const rect = { x: left ? w / 2 : W - w / 2, y, w, h: 38 };
    this.add
      .zone(rect.x, rect.y, rect.w, rect.h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => text.setColor('#ffffff'))
      .on('pointerout', () => text.setColor('#aab6d6'))
      .on('pointerdown', () => {
        sfx.uiTap();
        onTap();
      });
    return rect;
  }

  /**
   * Окно подтверждения сброса: затемнение на весь экран поверх меню (глушит нажатия под ним), непрозрачная подложка под заголовком, текстом и кнопками (кнопки меню сквозь неё не просвечивают),
   * вопрос, пояснение, «Да, сбросить» и «Отмена». Все части создаются после кнопок меню, поэтому лежат над ними.
   */
  private openResetDialog(): { yes: Rect; no: Rect; plate: Rect; texts: string[] } {
    this.add.rectangle(W / 2, H / 2, W, H, SHADE.color, SHADE.alpha);
    this.add.zone(W / 2, H / 2, W, H).setInteractive();
    const plate: Rect = { x: W / 2, y: H / 2 + 10, w: 900, h: 400 };
    panelImage(this, plate.x - plate.w / 2, plate.y - plate.h / 2, plate.w, plate.h, [112]);
    const title = this.add.text(W / 2, plate.y - 140, t('resetTitle'), textStyle(38, COLOR.gold)).setFontFamily(TITLE_FONT).setOrigin(0.5);
    const text = this.add.text(W / 2, plate.y - 16, t('resetText'), { ...textStyle(28), fontFamily: UI_FONT, align: 'center', wordWrap: { width: plate.w - 100 } }).setOrigin(0.5);
    const close = (): void => {
      this.scene.restart();
    };
    const yes = addButton(this, {
      x: W / 2 - 190,
      y: plate.y + 124,
      w: 340,
      h: 84,
      label: t('resetYes'),
      fontSize: 34,
      tone: 'stop',
      onTap: () => {
        resetProgress();
        setCurrentLevel(1);
        close();
      },
    });
    const no = addButton(this, { x: W / 2 + 190, y: plate.y + 124, w: 340, h: 84, label: t('resetNo'), fontSize: 34, tone: 'calm', onTap: close });
    return { yes, no, plate, texts: [title.text, text.text] };
  }
}
