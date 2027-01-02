import Phaser from 'phaser';
import { COLOR } from '../atomParts';
import { copyText } from '../attempt';
import { CONFIG } from '../config';
import { COPY_ENABLED } from '../debug';
import { t } from '../i18n';
import { TITLE_FONT, UI_FONT } from '../look/fonts';
import { MenuStage, type Link } from '../look/menuStage';
import { attemptLog, dnaAtCap, hasProgress, metaDna, resetProgress } from '../meta';
import { music } from '../music';
import { setCurrentLevel } from '../progress';
import { addButton, leaveOnce, rebuildOnSave, setScreenInfo, textStyle, type Rect } from '../screens';
import { MIN_FONT, TEXT_COLORS } from '../theme';
import { dropUnfinished } from '../unfinished';
import { SettingsWindow } from '../ui/SettingsWindow';
import { panelImage, SHADE } from '../ui/skin';

const { width: W, height: H } = CONFIG.screen;

/**
 * Главное меню: лабораторная чашка с бактериями, таблетки-кнопки и чистые круги вокруг них (`look/menuStage.ts`, docs/dish-look-2027-01-01.md). Посередине название и «Играть»,
 * по бокам «Улучшения» и «Альманах», в углах «Сбросить прогресс» (с подтверждением) и «Настройки».
 */
export class MenuScene extends Phaser.Scene {
  private stage!: MenuStage;

  constructor() {
    super('Menu');
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    // «Настройки» (этап 8: громкость, режим без вспышек, клавиши): окно поверх меню
    let settingsWin: SettingsWindow | null = null;
    let dialog: { yes: Rect; no: Rect; plate: Rect; texts: string[] } | null = null;
    const links: Link[] = [
      {
        id: 'settings',
        side: 'right',
        label: t('settingsTitle'),
        tap: () => {
          if (!settingsWin) settingsWin = new SettingsWindow(this, 1000, () => (settingsWin = null));
        },
      },
    ];
    // «Сбросить прогресс»: показывается, только когда есть что сбрасывать (очки ДНК, узлы или звёзды); по тапу — окно подтверждения поверх меню (кнопки под ним не нажимаются)
    if (hasProgress())
      links.push({
        id: 'reset',
        side: 'left',
        label: t('resetBtn'),
        tap: () => {
          if (!dialog) dialog = this.openResetDialog();
        },
      });
    // «Скопировать все попытки» (строки итога последних попыток, по строке на попытку): над кнопкой сброса; показывается, когда в журнале есть строки
    const log = attemptLog();
    if (COPY_ENABLED && log.length > 0)
      links.push({
        id: 'copyAll',
        side: 'left',
        label: t('copyAllAttempts'),
        also: [t('copyAttemptDone'), t('copyAttemptFail')],
        // надпись кнопки говорит, получилось ли скопировать; экран могли закрыть раньше ответа
        tap: (text) => void copyText(log.join('\n')).then((ok) => text.active && text.setText(t(ok ? 'copyAttemptDone' : 'copyAttemptFail'))),
      });
    this.stage = new MenuStage(
      this,
      {
        play: { label: t('menuPlay'), go: () => leaveOnce(this, () => this.scene.start('Levels')) },
        upgrades: { label: t('upgradesBtn'), go: () => leaveOnce(this, () => this.scene.start('Upgrades', { from: 'menu' })) },
        almanac: { label: t('almanacBtn'), go: () => leaveOnce(this, () => this.scene.start('Almanac', { from: 'menu' })) },
      },
      links,
      [
        // на пределе счёта ДНК — серый, без текста (сообщение 2 от 28 октября 2026, п. 3)
        { text: t('dnaBalance', { n: metaDna() }), size: 24, color: dnaAtCap() ? TEXT_COLORS.dim : '#ffcf7a', weight: '700' },
        { text: t('copyright'), size: MIN_FONT, color: '#8b9bd0', weight: '600' },
      ],
    );
    const [balance, copyright] = this.stage.notes;

    rebuildOnSave(this);
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'menu', buttons: { ...this.stage.rects, ...(dialog ? { resetYes: dialog.yes, resetNo: dialog.no } : {}), ...(settingsWin ? settingsWin.buttons() : {}) }, texts: [t('gameTitle'), balance.text, ...(dialog ? dialog.texts : []), ...(settingsWin ? settingsWin.info().texts : [])], labels: { copyright: { x: copyright.x, y: copyright.y, w: copyright.width, h: copyright.height }, ...(dialog ? { resetPlate: dialog.plate } : {}) }, stage: this.stage.info() }
        : null,
    );
  }

  /** Время кадра берётся настоящее: сглаженное движок первые 120 кадров и без фокуса считает не больше 1/60 секунды, и на медленном телефоне вход и уход шли бы в несколько раз дольше. */
  update(): void {
    this.stage.move(this.game.loop.rawDelta);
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
        dropUnfinished();
        setCurrentLevel(1);
        close();
      },
    });
    const no = addButton(this, { x: W / 2 + 190, y: plate.y + 124, w: 340, h: 84, label: t('resetNo'), fontSize: 34, tone: 'calm', onTap: close });
    return { yes, no, plate, texts: [title.text, text.text] };
  }
}
