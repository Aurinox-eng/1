import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { conditionLine, levelCondition } from '../conditions';
import { CONFIG } from '../config';
import { QA_MODE } from '../debug';
import { t, type TextKey } from '../i18n';
import { levelDots, LEVELS, paintLevelEmblem, paintLevels, paintStar, type LevelDot } from '../levelsArt';
import { isLevelBeaten, isLevelOpen, isLevelReady, levelBest, levelStars } from '../meta';
import { music } from '../music';
import { conditionIconImage } from '../objects/chapter2Art';
import { levelParams } from '../progress';
import { META_KEY } from '../save';
import { addButton, setScreenInfo, textStyle, type LevelCardInfo, type LevelNodeInfo } from '../screens';
import { sfx } from '../sound';
import { COLORS, FONT, TEXT_COLORS } from '../theme';
import { DETAIL, DETAIL_MID, HEAD_Y, MENU_BTN, MID, PLAY_BTN, sceneCanvas, spaceBackdrop, Sparks, Tip, VIEW, viewFrame, viewMask } from '../ui/atomUi';
import { buttonImage, panelImage } from '../ui/skin';

const COUNT = CONFIG.levels.count;
/** Касание засчитывается ближайшему узлу не дальше этого от его края, пикселей экрана. */
const REACH = 16;
/** Зона касания ядра, пикселей экрана. */
const CORE_HIT = { ...MID, w: (LEVELS.core + 16) * 2, h: (LEVELS.core + 16) * 2 };
/** Эмблема уровня вверху карточки: высота, центр и радиус орбиты; строки идут под ней. */
const EMBLEM = { h: 252, y: 128, r: 80 };
const COND_ICON_R = 22;
/** Нижний край, ниже которого строки карточки не заходят. */
const TEXT_LIMIT = DETAIL.y + DETAIL.h - 16;

/** Выбранный уровень и самый дальний открытый в момент выбора: запоминаются до перезапуска игры; открылся новый уровень — выбран он. */
let chosen: { level: number; far: number } | null = null;

/** Число и единица не расходятся по строкам: «20 %», «8 с» (неразрывный пробел). */
const keepUnits = (text: string): string => text.replace(/(\d) (?=(%|с|s)(\s|$|,))/g, '$1\u00a0');

function farthestOpen(): number {
  let far = 1;
  for (let level = 1; level <= COUNT; level++) if (isLevelOpen(level)) far = level;
  return far;
}

/**
 * Выбор уровня — атом, как древо улучшений (решение владельца 23 декабря 2026): 30 уровней стоят на трёх орбитах, пройденные — золотые, открытый — зелёный. Тап по узлу выбирает уровень,
 * справа — его карточка (звёзды, название, условие, лучшая волна), «Играть» или ядро начинают партию. При входе выбран самый дальний открытый уровень.
 */
export class LevelsScene extends Phaser.Scene {
  private dots: LevelDot[] = [];
  private level = 1;
  private field!: Phaser.Textures.CanvasTexture;
  private emblem!: Phaser.Textures.CanvasTexture;
  private sparks!: Sparks;
  private ring!: Phaser.GameObjects.Graphics;
  private tip!: Tip;
  private hovered: LevelDot | 'core' | null = null;
  /** Строки карточки и значок условия: заново при каждом выборе. */
  private lines: (Phaser.GameObjects.Text | Phaser.GameObjects.Image)[] = [];
  private card: LevelCardInfo = { level: 0, texts: [], condition: null, width: 0, bottom: 0, limit: TEXT_LIMIT };
  private playOn!: Phaser.GameObjects.Image;
  private playOff!: Phaser.GameObjects.Image;
  private playLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('Levels');
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.lines = [];
    this.hovered = null;
    this.cameras.main.setBackgroundColor(COLORS.background);
    spaceBackdrop(this);
    const title = this.add.text(MID.x, HEAD_Y, t('levelsTitle'), textStyle(42, TEXT_COLORS.accent)).setOrigin(0.5);
    this.dots = levelDots(COUNT, (level) => (isLevelBeaten(level) ? 'bought' : isLevelOpen(level) ? 'ready' : 'idle'), levelStars);
    this.addStarTotal();
    this.buildField();
    panelImage(this, DETAIL.x, DETAIL.y, DETAIL.w, DETAIL.h);
    this.emblem = sceneCanvas(this, 'levels-emblem', DETAIL.w, EMBLEM.h);
    this.add.image(DETAIL_MID, DETAIL.y + EMBLEM.h / 2, 'levels-emblem');
    this.playOn = buttonImage(this, PLAY_BTN, 'go');
    this.playOff = buttonImage(this, PLAY_BTN, 'off');
    this.playLabel = this.add.text(PLAY_BTN.x, PLAY_BTN.y, t('menuPlay'), textStyle(36)).setOrigin(0.5);
    this.add.zone(PLAY_BTN.x, PLAY_BTN.y, PLAY_BTN.w, PLAY_BTN.h).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play());
    const back = addButton(this, { ...MENU_BTN, label: t('toMenu'), fontSize: 28, tone: 'calm', onTap: () => this.scene.start('Menu') });

    const far = farthestOpen();
    if (chosen === null || chosen.far !== far) chosen = { level: far, far };
    this.choose(chosen.level);
    setScreenInfo(() => (this.scene.isActive() ? { scene: 'levels', buttons: { back, play: PLAY_BTN, core: CORE_HIT }, texts: [title.text], levels: this.describe(), card: this.card } : null));
    if (QA_MODE) window.__pvbLevels = { show: (level) => this.choose(level) };
    // сохранение изменили в другой вкладке — экран строится заново (находка аудита MASTER-0064)
    const onStorage = (event: StorageEvent): void => {
      if (event.key === META_KEY || event.key === null) this.scene.restart();
    };
    window.addEventListener('storage', onStorage);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('storage', onStorage);
      // партию начали нажатием на ядро — в бою курсор снова обычный
      this.input.setDefaultCursor('default');
    });
  }

  update(): void {
    this.sparks.move(MID.x, MID.y, LEVELS.reach, 1, (x, y) => this.dots.reduce((room, d) => Math.min(room, Math.hypot(x - d.x, y - d.y) - d.r - 6), Math.hypot(x, y) - LEVELS.core - 16));
  }

  /** Сколько звёзд собрано из всех. */
  private addStarTotal(): void {
    const label = this.add.text(0, HEAD_Y, `${this.dots.reduce((sum, d) => sum + d.stars, 0)} / ${COUNT * 3}`, textStyle(30)).setOrigin(0, 0.5);
    const r = 16;
    const box = squareBox(r * 1.4);
    const star = artImage(this, bakeCanvasArt(this, 'star-total', box, (c) => paintStar(c, 0, 0, r, true), 1), box);
    const width = r * 2 + 10 + label.width;
    star.setPosition(DETAIL_MID - width / 2 + r, HEAD_Y);
    label.setX(DETAIL_MID - width / 2 + r * 2 + 10);
  }

  private buildField(): void {
    this.field = sceneCanvas(this, 'levels-field', VIEW.w, VIEW.h);
    const mask = viewMask(this);
    this.add.image(MID.x, MID.y, 'levels-field').setMask(mask);
    this.sparks = new Sparks(this);
    for (const image of this.sparks.images) image.setMask(mask);
    this.ring = this.add.graphics();
    viewFrame(this);
    this.tip = new Tip(this);
    const area = this.add.zone(MID.x, MID.y, VIEW.w, VIEW.h).setInteractive();
    area.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const at = this.at(p.x, p.y);
      if (at === 'core') this.play();
      else if (at && at.level !== this.level) {
        sfx.select();
        this.choose(at.level);
      }
    });
    area.on('pointermove', (p: Phaser.Input.Pointer) => this.hover(p.wasTouch ? null : this.at(p.x, p.y)));
    area.on('pointerout', () => this.hover(null));
  }

  /** Что под точкой экрана: ближайший узел уровня, ядро или ничего. */
  private at(sx: number, sy: number): LevelDot | 'core' | null {
    const [x, y] = [sx - MID.x, sy - MID.y];
    if (Math.hypot(x, y) <= CORE_HIT.w / 2) return 'core';
    let best: LevelDot | null = null;
    let least = REACH;
    for (const d of this.dots) {
      const gap = Math.hypot(x - d.x, y - d.y) - d.r;
      if (gap < least) [best, least] = [d, gap];
    }
    return best;
  }

  /** Обод и название уровня под мышью. */
  private hover(at: LevelDot | 'core' | null): void {
    if (at === this.hovered) return;
    this.hovered = at;
    this.input.setDefaultCursor(at ? 'pointer' : 'default');
    this.ring.clear();
    this.tip.hide();
    if (at === null || at === 'core') return;
    this.ring.lineStyle(2.5, 0xffffff, 0.9).strokeCircle(MID.x + at.x, MID.y + at.y, at.r * 1.24 + 2);
    this.tip.show(t(`levelName${at.level}` as TextKey), MID.x + at.x, MID.y + at.y, at.r);
  }

  private choose(level: number): LevelCardInfo {
    this.level = level;
    chosen = { level, far: farthestOpen() };
    const c = this.field.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0);
    paintLevels(c, VIEW.w, VIEW.h, this.dots, level, FONT);
    this.field.refresh();
    const open = isLevelOpen(level);
    this.playOn.setVisible(open);
    this.playOff.setVisible(!open);
    this.playLabel.setColor(open ? TEXT_COLORS.main : TEXT_COLORS.dim);
    this.card = this.showCard(open);
    return this.card;
  }

  /** Карточка выбранного уровня: эмблема, название, номер, лучшая волна или что нужно, чтобы открыть, и особое условие. */
  private showCard(open: boolean): LevelCardInfo {
    const { level } = this;
    const dot = this.dots[level - 1];
    const best = levelBest(level);
    const waves = levelParams(level).total;
    const c = this.emblem.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, DETAIL.w, EMBLEM.h);
    c.translate(DETAIL.w / 2, EMBLEM.y);
    paintLevelEmblem(c, EMBLEM.r, { level, state: dot.state, stars: dot.stars, waves, cleared: dot.state === 'bought' ? waves : best }, FONT);
    this.emblem.refresh();

    for (const line of this.lines) line.destroy();
    this.lines = [];
    const card: LevelCardInfo = { level, texts: [], condition: null, width: 0, bottom: 0, limit: TEXT_LIMIT };
    let y = DETAIL.y + EMBLEM.h;
    const add = (text: string, size: number, color: string, gap: number, stroke = false): void => {
      const line = this.add.text(DETAIL_MID, y, text, { ...textStyle(size, color, stroke), align: 'center', wordWrap: { width: DETAIL.w - 32 } }).setOrigin(0.5, 0);
      this.lines.push(line);
      card.texts.push(text);
      card.width = Math.max(card.width, line.width);
      card.bottom = y + line.height;
      y += line.height + gap;
    };
    add(t(`levelName${level}` as TextKey), 32, TEXT_COLORS.accent, 2, true);
    add(t('levelLabel', { n: level }), 24, TEXT_COLORS.soft, 12);
    if (!open) add(t(isLevelReady(level) ? 'levelLocked' : 'levelSoon', { n: level - 1 }), 22, TEXT_COLORS.main, 0);
    else {
      if (dot.stars === 0 && best > 0) add(t('levelBest', { n: best }), 22, TEXT_COLORS.bad, 12);
      // особое условие уровня (с 3-го; план docs/content-plan-2026-10-26.md, раздел 5)
      const cond = levelCondition(level);
      if (cond) {
        this.lines.push(conditionIconImage(this, cond, COND_ICON_R).setPosition(DETAIL_MID, y + COND_ICON_R));
        y += COND_ICON_R * 2 + 10;
        card.condition = keepUnits(conditionLine(cond));
        add(card.condition, 22, TEXT_COLORS.main, 0);
      }
    }
    return card;
  }

  private play(): void {
    if (isLevelOpen(this.level)) {
      sfx.uiTap();
      this.scene.start('Game', { level: this.level });
    } else sfx.denied();
  }

  /** Узлы уровней для проверок. */
  private describe(): LevelNodeInfo[] {
    return this.dots.map((d) => ({ level: d.level, open: isLevelOpen(d.level), stars: d.stars, best: levelBest(d.level), rect: { x: MID.x + d.x, y: MID.y + d.y, w: d.r * 2, h: d.r * 2 } }));
  }
}
