import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { putTower } from '../atomArt';
import { FIGURES } from '../atomFigures';
import { ATOM_TOWERS } from '../atomLayout';
import { COLOR, paintNucleus, putGlow } from '../atomParts';
import { CONFIG } from '../config';
import { t } from '../i18n';
import { attemptLog, dnaAtCap, hasProgress, metaDna, resetProgress } from '../meta';
import { copyText } from '../attempt';
import { COPY_ENABLED } from '../debug';
import { MENU, paintMenuMap, paintSection, SECTION, type SectionId } from '../menuArt';
import { medicineArt } from '../objects/Tower';
import { isTowerOpen, setCurrentLevel } from '../progress';
import { addButton, setScreenInfo, textStyle, type Rect } from '../screens';
import { MIN_FONT, TEXT_COLORS, fs } from '../theme';
import { Comets, pageTitle, sceneCanvas, Sky } from '../ui/atomUi';
import { SettingsWindow } from '../ui/SettingsWindow';
import { panelImage, SHADE } from '../ui/skin';
import { music } from '../music';
import { sfx } from '../sound';

const { width: W, height: H } = CONFIG.screen;

/** Солнце меню. */
const SUN = { x: W / 2, y: 404 };
/** Радиус медальона открытой башни на орбите. */
const TOWER_R = 25;
/** Зона касания раздела вместе с подписью под ним. */
const SECTION_HIT = { w: 220, h: 236 };
/** Кнопки внизу экрана — в углах, одинаковые: отступ середины от края, центр по вертикали, ширина и высота. */
const FOOT = { x: 190, y: 668, w: 316, h: 60 };

/**
 * Главное меню (этап 5, docs/stage-5-plan.md) в виде древа улучшений (решение владельца 24 декабря 2026): солнце — «Играть» (выбор уровня), слева «Улучшения», справа «Альманах»,
 * вокруг солнца через равные углы — открытые башни; внизу «Сбросить прогресс» (с подтверждением) и «Настройки» (этап 8).
 */
export class MenuScene extends Phaser.Scene {
  private sky!: Sky;
  private comets!: Comets;

  constructor() {
    super('Menu');
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.cameras.main.setBackgroundColor(COLOR.night);
    this.sky = new Sky(this, SUN);
    this.buildMap();
    const title = pageTitle(this, W / 2, 58, t('gameTitle'), 62);
    // на пределе счёта ДНК — серый, без текста (сообщение 2 от 28 октября 2026, п. 3)
    const balance = this.add.text(W / 2, 116, t('dnaBalance', { n: metaDna() }), textStyle(32, dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main)).setOrigin(0.5);
    const play = this.addPlay();
    const upgrades = this.addSection(-1, 'tree', t('upgradesBtn'), () => this.scene.start('Upgrades', { from: 'menu' }));
    const almanac = this.addSection(1, 'book', t('almanacBtn'), () => this.scene.start('Almanac', { from: 'menu' }));
    // «Настройки» (этап 8: громкость, режим без вспышек, клавиши): окно поверх меню
    let settingsWin: SettingsWindow | null = null;
    const settingsBtn = addButton(this, {
      x: W - FOOT.x,
      y: FOOT.y,
      w: FOOT.w,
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
          x: FOOT.x,
          y: FOOT.y,
          w: FOOT.w,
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
      const status = this.add.text(FOOT.x, FOOT.y - 126, '', textStyle(fs(20, 22), TEXT_COLORS.soft, false)).setOrigin(0.5);
      copyAll = addButton(this, {
        x: FOOT.x,
        y: FOOT.y - 78,
        w: FOOT.w,
        h: 56,
        label: t('copyAllAttempts'),
        fontSize: 23,
        tone: 'calm',
        onTap: () => {
          void copyText(log.join('\n')).then((ok) => status.setText(t(ok ? 'copyAttemptDone' : 'copyAttemptFail')));
        },
      });
    }

    // Знак авторского права внизу по центру, под орбитами
    const copyright = this.add.text(W / 2, H - 20, t('copyright'), textStyle(MIN_FONT, TEXT_COLORS.soft, false)).setOrigin(0.5);
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'menu', buttons: { play, upgrades, almanac, settings: settingsBtn, ...(reset ? { reset } : {}), ...(copyAll ? { copyAll } : {}), ...(dialog ? { resetYes: dialog.yes, resetNo: dialog.no } : {}), ...(settingsWin ? settingsWin.buttons() : {}) }, texts: [title.text, balance.text, ...(dialog ? dialog.texts : []), ...(settingsWin ? settingsWin.info().texts : [])], labels: { copyright: { x: copyright.x, y: copyright.y, w: copyright.width, h: copyright.height }, ...(dialog ? { resetPlate: dialog.plate } : {}) } }
        : null,
    );
  }

  update(): void {
    this.sky.move({ x: 0, y: 0 }, 1);
    this.comets.move(MENU.reach, 1, (x, y) => Math.min(Math.hypot(x, y) - MENU.sun - 16, Math.hypot(Math.abs(x) - MENU.wing, y) - SECTION.ring));
  }

  /** Орбиты, дороги и открытые башни: они стоят на орбите через равные углы, сколько бы их ни было. */
  private buildMap(): void {
    const half = { w: W / 2, h: 330 };
    const map = sceneCanvas(this, 'menu-map', half.w * 2, half.h * 2);
    const c = map.getContext();
    c.translate(half.w, half.h);
    paintMenuMap(c);
    const own = ATOM_TOWERS.filter((id) => isTowerOpen(id));
    own.forEach((id, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / own.length;
      const [x, y] = [Math.cos(a) * MENU.ring, Math.sin(a) * MENU.ring];
      putGlow(c, x, y, TOWER_R, 1, FIGURES[id].hue[1], 2, 0.6);
      putTower(c, x, y, TOWER_R, 1, 'bought', id, medicineArt(this, id));
    });
    map.refresh();
    this.add.image(SUN.x, SUN.y, 'menu-map');
    this.comets = new Comets(this);
    this.add.container(SUN.x, SUN.y, this.comets.images);
  }

  /** Солнце — кнопка «Играть». */
  private addPlay(): Rect {
    const r = MENU.sun;
    const box = squareBox(r * 4.2);
    const sun = artImage(this, bakeCanvasArt(this, 'menu-sun', box, (c) => paintNucleus(c, r, 1), 1), box).setPosition(SUN.x, SUN.y);
    const label = this.add.text(SUN.x, SUN.y, t('menuPlay'), { ...textStyle(46, '#3c1a02'), stroke: '#ffeab0', strokeThickness: 5 }).setOrigin(0.5);
    const rect = { x: SUN.x, y: SUN.y, w: r * 2, h: r * 2 };
    this.addTap(rect, [sun, label], () => this.scene.start('Levels'));
    return rect;
  }

  /** Раздел меню на конце золотой дороги: слева (−1) или справа (1). */
  private addSection(side: -1 | 1, id: SectionId, label: string, onTap: () => void): Rect {
    const x = SUN.x + side * MENU.wing;
    const box = squareBox(SECTION.ring * 1.6);
    const art = artImage(this, bakeCanvasArt(this, `menu-${id}`, box, (c) => paintSection(c, id), 1), box).setPosition(x, SUN.y);
    const text = this.add.text(x, SUN.y + SECTION.ring + 28, label, textStyle(34)).setOrigin(0.5);
    const rect = { x, y: SUN.y + 24, w: SECTION_HIT.w, h: SECTION_HIT.h };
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
    const plate: Rect = { x: W / 2, y: H / 2 + 10, w: 900, h: 400 };
    panelImage(this, plate.x - plate.w / 2, plate.y - plate.h / 2, plate.w, plate.h, [112]);
    const title = this.add.text(W / 2, plate.y - 140, t('resetTitle'), textStyle(46, COLOR.gold)).setOrigin(0.5);
    const text = this.add.text(W / 2, plate.y - 16, t('resetText'), { ...textStyle(28), align: 'center', wordWrap: { width: plate.w - 100 } }).setOrigin(0.5);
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
