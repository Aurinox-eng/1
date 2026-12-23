import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { towerStamp } from '../atomArt';
import { ATOM_TOWERS } from '../atomLayout';
import { paintNucleus } from '../atomParts';
import { CONFIG } from '../config';
import { t } from '../i18n';
import { attemptLog, dnaAtCap, hasProgress, metaDna, resetProgress } from '../meta';
import { copyText } from '../attempt';
import { COPY_ENABLED } from '../debug';
import { paintMenuField, paintSection } from '../menuArt';
import { medicineArt } from '../objects/Tower';
import { isTowerOpen, setCurrentLevel } from '../progress';
import { addButton, setScreenInfo, textStyle, type Rect } from '../screens';
import { COLORS, MIN_FONT, TEXT_COLORS, fs } from '../theme';
import { Sparks } from '../ui/atomUi';
import { SettingsWindow } from '../ui/SettingsWindow';
import { panelImage, SHADE } from '../ui/skin';
import { music } from '../music';
import { sfx } from '../sound';

const { width: W, height: H } = CONFIG.screen;

/** Атом меню: центр, край круга, кольцо открытых башен, длина наклонных орбит; ядро — кнопка «Играть», на концах лежащей орбиты — «Улучшения» и «Альманах». */
const ATOM_AT = { x: W / 2, y: 414, rim: 264, ring: 174, reach: 304, nucleus: 88 };
/** Половина диагонали ромба раздела и открытой башни. */
const SECTION = 78;
const TOWER = 27;
/** Зона касания раздела вместе с подписью под ним. */
const SECTION_HIT = { w: 210, h: 210 };
/** Кнопки внизу экрана: центр по вертикали и высота. */
const FOOT = { y: 668, h: 60 };

/**
 * Главное меню (этап 5, docs/stage-5-plan.md) — атом, как древо улучшений (решение владельца 23 декабря 2026): ядро — «Играть» (выбор уровня), слева «Улучшения», справа «Альманах»,
 * вокруг ядра через равные углы — открытые башни; внизу «Сбросить прогресс» (с подтверждением) и «Настройки» (этап 8).
 */
export class MenuScene extends Phaser.Scene {
  private sparks!: Sparks;

  constructor() {
    super('Menu');
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.cameras.main.setBackgroundColor(COLORS.background);
    const field = { x: 0, y: 0, w: W, h: H };
    artImage(this, bakeCanvasArt(this, 'menu-field', field, (c) => paintMenuField(c, W, H, ATOM_AT), 1), field);
    this.sparks = new Sparks(this);
    const title = this.add.text(W / 2, 60, t('gameTitle'), textStyle(68, TEXT_COLORS.accent)).setOrigin(0.5);
    // на пределе счёта ДНК — серый, без текста (сообщение 2 от 28 октября 2026, п. 3)
    const balance = this.add.text(W / 2, 118, t('dnaBalance', { n: metaDna() }), textStyle(32, dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main)).setOrigin(0.5);
    this.addTowers();
    const play = this.addPlay();
    const upgrades = this.addSection(-1, 'tree', t('upgradesBtn'), () => this.scene.start('Upgrades', { from: 'menu' }));
    const almanac = this.addSection(1, 'book', t('almanacBtn'), () => this.scene.start('Almanac', { from: 'menu' }));
    // «Настройки» (этап 8: громкость, режим без вспышек, клавиши): окно поверх меню
    let settingsWin: SettingsWindow | null = null;
    const settingsBtn = addButton(this, {
      x: W - 134,
      y: FOOT.y,
      w: 220,
      h: FOOT.h,
      label: t('settingsTitle'),
      fontSize: 28,
      tone: 'calm',
      onTap: () => {
        if (!settingsWin) settingsWin = new SettingsWindow(this, 1000, () => (settingsWin = null));
      },
    });
    // «Сбросить прогресс»: показывается, только когда есть что сбрасывать (очки ДНК, узлы или звёзды); по тапу — окно подтверждения поверх меню (кнопки под ним не нажимаются)
    let dialog: { yes: Rect; no: Rect; plate: Rect; texts: string[] } | null = null;
    const reset = hasProgress()
      ? addButton(this, {
          x: 184,
          y: FOOT.y,
          w: 320,
          h: FOOT.h,
          label: t('resetBtn'),
          fontSize: 28,
          tone: 'calm',
          onTap: () => {
            if (!dialog) dialog = this.openResetDialog();
          },
        })
      : null;

    // «Скопировать все попытки» (строки итога последних попыток, по строке на попытку): над кнопкой сброса; показывается, когда в журнале есть строки
    const log = attemptLog();
    let copyAll: Rect | null = null;
    if (COPY_ENABLED && log.length > 0) {
      // над кнопкой — получилось ли скопировать (сама кнопка надпись не меняет)
      const status = this.add.text(184, FOOT.y - 122, '', textStyle(fs(20, 22), TEXT_COLORS.soft, false)).setOrigin(0.5);
      copyAll = addButton(this, {
        x: 184,
        y: FOOT.y - 76,
        w: 320,
        h: 56,
        label: t('copyAllAttempts'),
        fontSize: 23,
        tone: 'calm',
        onTap: () => {
          void copyText(log.join('\n')).then((ok) => status.setText(t(ok ? 'copyAttemptDone' : 'copyAttemptFail')));
        },
      });
    }

    // Знак авторского права внизу по центру, под атомом
    const copyright = this.add.text(W / 2, H - 20, t('copyright'), textStyle(MIN_FONT, TEXT_COLORS.soft, false)).setOrigin(0.5);
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'menu', buttons: { play, upgrades, almanac, settings: settingsBtn, ...(reset ? { reset } : {}), ...(copyAll ? { copyAll } : {}), ...(dialog ? { resetYes: dialog.yes, resetNo: dialog.no } : {}), ...(settingsWin ? settingsWin.buttons() : {}) }, texts: [title.text, balance.text, ...(dialog ? dialog.texts : []), ...(settingsWin ? settingsWin.info().texts : [])], labels: { copyright: { x: copyright.x, y: copyright.y, w: copyright.width, h: copyright.height }, ...(dialog ? { resetPlate: dialog.plate } : {}) } }
        : null,
    );
  }

  update(): void {
    const { x, y, nucleus, reach } = ATOM_AT;
    this.sparks.move(x, y, reach, 1, (px, py) => Math.min(Math.hypot(px, py) - nucleus - 8, Math.hypot(Math.abs(px) - reach, py) - SECTION * 0.8));
  }

  /** Открытые башни — на кольце вокруг ядра через равные углы, сколько бы их ни было. */
  private addTowers(): void {
    const own = ATOM_TOWERS.filter((id) => isTowerOpen(id));
    own.forEach((id, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / own.length;
      const box = squareBox(TOWER * 1.5);
      const key = bakeCanvasArt(this, `menu-tower-${id}`, box, (c) => {
        const art = towerStamp(id, TOWER * 2, 'bought', false, medicineArt(this, id));
        c.drawImage(art, box.x, box.y, box.w, box.h);
      }, 1);
      artImage(this, key, box).setPosition(ATOM_AT.x + Math.cos(a) * ATOM_AT.ring, ATOM_AT.y + Math.sin(a) * ATOM_AT.ring);
    });
  }

  /** Ядро — кнопка «Играть». */
  private addPlay(): Rect {
    const r = ATOM_AT.nucleus;
    const box = squareBox(r * 1.6);
    const ball = artImage(this, bakeCanvasArt(this, 'menu-nucleus', box, (c) => paintNucleus(c, r, 1, r * 1.6), 1), box).setPosition(ATOM_AT.x, ATOM_AT.y);
    const label = this.add.text(ATOM_AT.x, ATOM_AT.y, t('menuPlay'), { ...textStyle(44, '#3a2700'), stroke: '#ffe9a0', strokeThickness: 3 }).setOrigin(0.5);
    label.setScale(Math.min(1, (r * 1.72) / label.width));
    const rect = { x: ATOM_AT.x, y: ATOM_AT.y, w: r * 2, h: r * 2 };
    this.addTap(rect, [ball, label], () => this.scene.start('Levels'));
    return rect;
  }

  /** Раздел меню на конце лежащей орбиты: слева (−1) или справа (1). */
  private addSection(side: -1 | 1, icon: 'tree' | 'book', label: string, onTap: () => void): Rect {
    const x = ATOM_AT.x + side * ATOM_AT.reach;
    const box = squareBox(SECTION * 1.5);
    const art = artImage(this, bakeCanvasArt(this, `menu-${icon}`, box, (c) => paintSection(c, SECTION, icon), 1), box).setPosition(x, ATOM_AT.y);
    const text = this.add.text(x, ATOM_AT.y + SECTION + 28, label, textStyle(32)).setOrigin(0.5);
    const rect = { x, y: ATOM_AT.y + 18, w: SECTION_HIT.w, h: SECTION_HIT.h };
    this.addTap(rect, [art, text], onTap);
    return rect;
  }

  /** Касание с откликом: под мышью рисунок чуть больше. */
  private addTap(r: Rect, art: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[], onTap: () => void): void {
    const rest = art.map((a) => a.scale);
    const grow = (k: number): void => art.forEach((a, i) => a.setScale(rest[i] * k));
    this.add
      .zone(r.x, r.y, r.w, r.h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => grow(1.05))
      .on('pointerout', () => grow(1))
      .on('pointerdown', () => {
        sfx.uiTap();
        onTap();
      });
  }

  /**
   * Окно подтверждения сброса: затемнение на весь экран поверх меню (глушит нажатия под ним), непрозрачная подложка под заголовком, текстом и кнопками (кнопки меню сквозь неё не просвечивают),
   * вопрос, пояснение, «Да, сбросить» и «Отмена». Все части создаются после кнопок меню, поэтому лежат над ними.
   */
  private openResetDialog(): { yes: Rect; no: Rect; plate: Rect; texts: string[] } {
    this.add.rectangle(W / 2, H / 2, W, H, SHADE.color, SHADE.alpha);
    this.add.zone(W / 2, H / 2, W, H).setInteractive();
    const plate: Rect = { x: W / 2, y: H / 2 + 15, w: W - 140, h: 370 };
    panelImage(this, plate.x - plate.w / 2, plate.y - plate.h / 2, plate.w, plate.h);
    const title = this.add.text(W / 2, H / 2 - 120, t('resetTitle'), textStyle(52, TEXT_COLORS.accent)).setOrigin(0.5);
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
      tone: 'stop',
      onTap: () => {
        resetProgress();
        setCurrentLevel(1);
        close();
      },
    });
    const no = addButton(this, { x: W / 2 + 180, y: H / 2 + 120, w: 320, h: 84, label: t('resetNo'), fontSize: 34, tone: 'calm', onTap: close });
    return { yes, no, plate, texts: [title.text, text.text] };
  }
}
