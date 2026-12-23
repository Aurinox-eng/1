import Phaser from 'phaser';
import { CONFIG } from '../config';
import { conditionLine, levelCondition } from '../conditions';
import { conditionIconImage } from '../objects/chapter2Art';
import { t, type TextKey } from '../i18n';
import { isLevelOpen, isLevelReady, levelBest, levelStars } from '../meta';
import { META_KEY } from '../save';
import { addButton, drawLock, drawStar, setScreenInfo, textStyle, type LevelCardInfo, type Rect } from '../screens';
import { sfx } from '../sound';
import { music } from '../music';
import { COLORS, MIN_FONT, TEXT_COLORS, fs } from '../theme';

const { width: W } = CONFIG.screen;

/** Раскладка: пять карточек в ряд, два ряда (страница — 10 уровней); сверху заголовок, снизу «Назад» и стрелки страниц. Координаты — экран игры 1280×720. */
const CARD = { w: 234, h: 270, gap: 15, cols: 5, left: 25, top: 88, rowGap: 12 };
/** Кнопки под карточками: центр по вертикали. */
const BUTTONS_Y = 678;
/** Внутри карточки, от её верха: номер уровня (значок условия — слева от него), название, начало строки условия; `side` — поле слева и справа от текста. */
const INNER = { label: 8, name: 41, body: 75, side: 9 };
const COND_ICON_R = 16;
/** Ряд звёзд: радиус, шаг и расстояние центра от низа карточки; `air` — просвет между строкой условия, «Лучшей волной» и звёздами. */
const STARS = { r: 17, step: 46, fromBottom: 24, air: 4 };
/** Уровней на странице выбора (уровней в игре больше 10 — с главы 6). */
const PER_PAGE = 10;
/** Открытая страница: запоминается до перезапуска игры; при первом входе — страница самого дальнего открытого уровня. */
let shownPage: number | null = null;

const levelName = (level: number): string => t(`levelName${level}` as TextKey);

/** Число и единица не расходятся по строкам: «20 %», «8 с» (неразрывный пробел). */
const keepUnits = (text: string): string => text.replace(/(\d) (?=(%|с|s)(\s|$|,))/g, '$1\u00a0');

/** Выбор уровня: по 10 карточек на странице (номер, название, что нового, звёзды или замок), тап по открытой начинает партию, по закрытой — «нельзя»; стрелки внизу листают страницы. */
export class LevelsScene extends Phaser.Scene {
  private cards: LevelCardInfo[] = [];
  private back!: Rect;

  constructor() {
    super('Levels');
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.cards = [];
    this.cameras.main.setBackgroundColor(COLORS.background);
    const title = this.add.text(W / 2, 46, t('levelsTitle'), textStyle(50, TEXT_COLORS.accent)).setOrigin(0.5);
    const pages = Math.ceil(CONFIG.levels.count / PER_PAGE);
    if (shownPage === null) {
      let far = 1;
      for (let level = 1; level <= CONFIG.levels.count; level++) if (isLevelOpen(level)) far = level;
      shownPage = Math.floor((far - 1) / PER_PAGE);
    }
    const page = Math.min(pages - 1, Math.max(0, shownPage));
    const first = page * PER_PAGE + 1;
    const last = Math.min(CONFIG.levels.count, first + PER_PAGE - 1);
    for (let level = first; level <= last; level++) this.addCard(level);
    this.back = addButton(this, { x: 150, y: BUTTONS_Y, w: 240, h: 60, label: t('back'), fontSize: 30, fill: 0x2a3550, line: 0x4a5c82, onTap: () => this.scene.start('Menu') });
    const buttons: Record<string, Rect> = { back: this.back };
    const texts = [title.text];
    if (pages > 1) {
      const turn = (to: number): void => {
        shownPage = to;
        this.scene.restart();
      };
      const pageText = this.add.text(W / 2, BUTTONS_Y, t('levelsPage', { a: first, b: last }), textStyle(28, TEXT_COLORS.soft)).setOrigin(0.5);
      texts.push(pageText.text);
      if (page > 0) buttons.pagePrev = addButton(this, { x: W / 2 - 230, y: BUTTONS_Y, w: 110, h: 60, label: t('pagePrev'), fontSize: 34, fill: 0x2a3550, line: 0x4a5c82, onTap: () => turn(page - 1) });
      if (page < pages - 1) buttons.pageNext = addButton(this, { x: W / 2 + 230, y: BUTTONS_Y, w: 110, h: 60, label: t('pageNext'), fontSize: 34, fill: 0x2a3550, line: 0x4a5c82, onTap: () => turn(page + 1) });
    }
    setScreenInfo(() => (this.scene.isActive() ? { scene: 'levels', buttons, texts, levels: this.cards } : null));
    // сохранение изменили в другой вкладке — карточки перерисовываются (находка аудита MASTER-0064)
    const onStorage = (event: StorageEvent): void => {
      if (event.key === META_KEY || event.key === null) this.scene.restart();
    };
    window.addEventListener('storage', onStorage);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('storage', onStorage));
  }

  private addCard(level: number): void {
    const i = (level - 1) % PER_PAGE;
    const col = i % CARD.cols;
    const row = Math.floor(i / CARD.cols);
    const x0 = CARD.left + col * (CARD.w + CARD.gap);
    const y0 = CARD.top + row * (CARD.h + CARD.rowGap);
    const cx = x0 + CARD.w / 2;
    const open = isLevelOpen(level);
    const stars = levelStars(level);
    const best = levelBest(level);
    const g = this.add.graphics();
    g.fillStyle(open ? 0x14264b : 0x1a1f2e, 1).fillRoundedRect(x0, y0, CARD.w, CARD.h, 20);
    g.lineStyle(4, !open ? 0x2c3448 : stars > 0 ? COLORS.gold : 0x3a5f9c, 1).strokeRoundedRect(x0, y0, CARD.w, CARD.h, 20);

    const texts: string[] = [];
    let textsBottom = 0;
    let lowerTopOut = 0;
    let textsWidth = 0;
    let bestBottom = 0;
    let starsTopOut = 0;
    const add = (y: number, text: string, size: number, color: string, wrap = false): Phaser.GameObjects.Text => {
      const obj = this.add.text(cx, y, text, textStyle(size, color, false)).setOrigin(0.5, 0);
      if (wrap) obj.setWordWrapWidth(CARD.w - INNER.side * 2).setAlign('center');
      texts.push(text);
      return obj;
    };
    const label = add(y0 + INNER.label, t('levelLabel', { n: level }), 30, open ? TEXT_COLORS.main : TEXT_COLORS.dim);
    add(y0 + INNER.name, levelName(level), 26, open ? TEXT_COLORS.accent : TEXT_COLORS.dim);

    if (!open) {
      add(y0 + 100, t(isLevelReady(level) ? 'levelLocked' : 'levelSoon', { n: level - 1 }), fs(20, 22), TEXT_COLORS.dim, true);
      drawLock(g, cx, y0 + CARD.h - 50, 44);
    } else {
      // Снизу вверх: звёзды, «Лучшая волна» (если уровень проигран); строка условия идёт сверху вниз по реальной высоте текста и сжимается по размеру шрифта, пока не уместится над ними.
      // Башни открываются в древе улучшений, поэтому строки «Открыто» на карточке уровня нет (документ дизайна docs/redesign-2026-10-19.md, раздел 5.1)
      const starsY = y0 + CARD.h - STARS.fromBottom;
      const starsTop = starsY - STARS.r;
      let lowerTop = starsTop;
      if (stars === 0 && best > 0) {
        const bestText = add(0, t('levelBest', { n: best }), fs(20, 22), TEXT_COLORS.bad);
        lowerTop = starsTop - STARS.air - bestText.height;
        bestText.setY(lowerTop);
        bestBottom = lowerTop + bestText.height;
      }
      // строки «Новая: …» нет: она называла бактерий до встречи, а Альманах и игра показывают только встреченное (находка аудита MASTER-0108, решение владельца 28 октября 2026, сообщение 2, п. 5.4)
      // особое условие уровня (с 3-го; план docs/content-plan-2026-10-26.md, раздел 5): значок слева от номера уровня и строка под названием
      const cond = levelCondition(level);
      if (cond) {
        const iconW = COND_ICON_R * 2 + 8;
        label.setX(cx + iconW / 2);
        conditionIconImage(this, cond, COND_ICON_R).setPosition(label.x - label.width / 2 - 8 - COND_ICON_R, label.y + label.height / 2);
        let size = fs(20, 22);
        const line = add(y0 + INNER.body, keepUnits(conditionLine(cond)), size, TEXT_COLORS.soft, true);
        while (line.y + line.height > lowerTop - STARS.air && size > MIN_FONT) line.setFontSize(--size);
        textsBottom = line.y + line.height;
        textsWidth = line.width;
      }
      lowerTopOut = lowerTop;
      starsTopOut = starsTop;
      for (let s = 0; s < 3; s++) drawStar(g, cx + (s - 1) * STARS.step, starsY, STARS.r, s < stars);
    }
    this.add
      .zone(cx, y0 + CARD.h / 2, CARD.w, CARD.h)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        if (isLevelOpen(level)) {
          sfx.uiTap();
          this.scene.start('Game', { level });
        } else {
          sfx.denied();
        }
      });
    this.cards.push({ level, open, stars, best, rect: { x: cx, y: y0 + CARD.h / 2, w: CARD.w, h: CARD.h }, texts, textsBottom, lowerTop: lowerTopOut, textsWidth, bestBottom, starsTop: starsTopOut });
  }
}
