import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { BODY, isNet, ORGAN_ART, ORGAN_DEPTH, ORGAN_SPOT, paintBody, paintNet, type OrganId } from '../bodyArt';
import { CONFIG } from '../config';
import { conditionLine, levelCondition } from '../conditions';
import { conditionIconImage } from '../objects/chapter2Art';
import { t, type TextKey } from '../i18n';
import { paintCardBase, paintCardMap, paintDish, paintGo, paintLightbox, type CardLook } from '../levelsArt';
import { levelShade, mapViewFor, paintLevelMap } from '../mapPicture';
import { isLevelOpen, isLevelReady, levelBest, levelStars } from '../meta';
import { META_KEY } from '../save';
import { addButton, setScreenInfo, textStyle, titleText, type LevelCardInfo, type Rect } from '../screens';
import { settings } from '../settings';
import { sfx } from '../sound';
import { music } from '../music';
import { MIN_FONT, TEXT_COLORS, fs } from '../theme';
import { DIM_TEXT, lockImage, starImage } from '../ui/skin';

const { width: W, height: H } = CONFIG.screen;

/** Органы по порядку уровней: на каждый по два уровня («Горло» — уровень 1, «Нос» — уровень 2). */
const ORGANS: readonly OrganId[] = ['throat', 'mouth', 'ear', 'skin', 'lungs', 'stomach', 'intestine', 'bladder', 'kidney', 'liver', 'blood', 'lymph', 'bones', 'heart', 'brain'];
const PER_ORGAN = 2;
const firstLevel = (organ: number): number => organ * PER_ORGAN + 1;
const levelsOf = (organ: number): number[] => Array.from({ length: PER_ORGAN }, (_, i) => firstLevel(organ) + i);

/** Тело: середина по горизонтали и верх головы. */
const FIGURE = { x: 324, y: 72 };
/** Кружки органов: два столбца по бокам тела, `rows` в столбце; r — радиус, w × h — зона нажатия. */
const DISH = { left: 92, right: 560, top: 111, step: 79, r: 31, rows: 8, w: 164, h: 78 };
/** Карточки двух уровней органа справа; карта — от `map` до правого края карточки, `fade` — на какой ширине она тает под текстом. */
const CARD = { x: 660, y: 86, w: 602, h: 300, gap: 14, map: 190, fade: 96 };
/** Внутри карточки, от её угла: поле слева, номер уровня, название, условие; `wrap` — ширина строк. */
const INNER = { left: 26, label: 14, name: 49, body: 82, wrap: 254 };
const COND_ICON_R = 17;
/** Звёзды: радиус, шаг, расстояние центра от низа; `air` — просвет между условием, «Лучшей волной» и звёздами. */
const STARS = { r: 20, step: 48, fromBottom: 36, air: 6 };
/** Кнопка «играть» в углу карточки. */
const GO = { r: 34, right: 54, bottom: 52 };

/** Выбранный орган: запоминается до перезапуска игры; при первом входе — орган самого дальнего открытого уровня. */
let shownOrgan: number | null = null;

const levelName = (level: number): string => t(`levelName${level}` as TextKey);
/** Подпись кружка: название уровней органа; у первой главы их два — «Горло и нос». */
function organName(organ: number): string {
  const names = [...new Set(levelsOf(organ).map(levelName))];
  return names.length === 1 ? names[0] : `${names[0]} ${t('listAnd')} ${names[1].toLowerCase()}`;
}

/** Число и единица не расходятся по строкам: «20 %», «8 с» (неразрывный пробел). */
const keepUnits = (text: string): string => text.replace(/(\d) (?=(%|с|s)(\s|$|,))/g, '$1\u00a0');

/**
 * Выбор уровня: тело на просвет, вокруг — органы (кольцо кружка — звёзды двух уровней), справа — карточки двух уровней выбранного органа с их настоящими картами.
 * Тап по органу показывает его уровни, по открытой карточке — начинает партию, по закрытой — «нельзя».
 */
export class LevelsScene extends Phaser.Scene {
  private cards: LevelCardInfo[] = [];
  private organ = 0;
  private side: Phaser.GameObjects.Container | null = null;
  private figure!: Phaser.GameObjects.Container;
  private organs = new Map<OrganId, Phaser.GameObjects.Image>();
  private dishes: { ring: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }[] = [];
  private lead!: Phaser.GameObjects.Graphics;
  private pulse: Phaser.Tweens.Tween | null = null;
  /** Карты карточек рисуются по одной за кадр: рисунок одной занимает десятки миллисекунд. */
  private paints: (() => void)[] = [];

  constructor() {
    super('Levels');
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2)
    music.play('menu');
    music.duck(false);
    this.cards = [];
    this.side = null;
    this.pulse = null;
    this.paints = [];
    this.dishes = [];
    this.organs.clear();
    const all: ArtBox = { x: 0, y: 0, w: W, h: H };
    artImage(this, bakeCanvasArt(this, 'levels-lightbox', all, (ctx) => paintLightbox(ctx, W, H, FIGURE.x, FIGURE.y + 260), 0.5), all);
    if (shownOrgan === null) {
      let far = 1;
      for (let level = 1; level <= CONFIG.levels.count; level++) if (isLevelOpen(level)) far = level;
      shownOrgan = Math.floor((far - 1) / PER_ORGAN);
    }
    this.buildFigure();
    const title = titleText(this, CARD.x + CARD.w / 2, 43, t('levelsTitle'), 44);
    const buttons: Record<string, Rect> = {};
    buttons.back = addButton(this, { x: 96, y: 42, w: 164, h: 60, label: t('back'), fontSize: 28, look: 'calm', onTap: () => this.scene.start('Menu') });
    ORGANS.forEach((_, i) => (buttons[`organ${i + 1}`] = this.addDish(i)));
    this.show(shownOrgan, false);
    setScreenInfo(() =>
      this.scene.isActive() ? { scene: 'levels', buttons, texts: [title.text, ...this.dishes.map((d) => d.label.text)], levels: this.cards, organ: this.organ + 1 } : null,
    );
    // сохранение изменили в другой вкладке — экран строится заново (находка аудита MASTER-0064)
    const onStorage = (event: StorageEvent): void => {
      if (event.key === META_KEY || event.key === null) this.scene.restart();
    };
    window.addEventListener('storage', onStorage);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('storage', onStorage));
  }

  update(): void {
    this.paints.shift()?.();
  }

  // ───────────── тело ─────────────

  /** Тело и органы в нём: открытые — в цвете, закрытые — тенью, как всё остальное на просвет. */
  private buildFigure(): void {
    const box: ArtBox = { x: -BODY.half - 46, y: -40, w: (BODY.half + 46) * 2, h: BODY.h + 40 };
    this.figure = this.add.container(FIGURE.x, FIGURE.y);
    this.figure.add(artImage(this, bakeCanvasArt(this, 'levels-body', box, paintBody, 1), box));
    for (const id of ORGAN_DEPTH) {
      const spot = ORGAN_SPOT[id];
      const own = squareBox(60);
      const image = isNet(id)
        ? artImage(this, bakeCanvasArt(this, `levels-net-${id}`, box, (ctx) => paintNet(ctx, id), 1), box)
        : artImage(this, bakeCanvasArt(this, `levels-organ-${id}`, own, ORGAN_ART[id]), own);
      image.setPosition(spot.x, spot.y).setScale(image.scaleX * spot.s);
      this.organs.set(id, image);
      this.figure.add(image);
    }
    this.lead = this.add.graphics();
  }

  private organOpen(organ: number): boolean {
    return levelsOf(organ).some(isLevelOpen);
  }

  /** Вид органов в теле и выноска от кружка к выбранному. */
  private lightOrgan(): void {
    this.pulse?.stop();
    this.pulse = null;
    ORGANS.forEach((id, i) => {
      const image = this.organs.get(id)!;
      const spot = ORGAN_SPOT[id];
      const on = i === this.organ;
      const open = this.organOpen(i);
      const net = isNet(id);
      image.setScale(spot.s / (net ? 1 : 1.5));
      image.setVisible(on || !spot.hidden);
      if (open) image.clearTint();
      else image.setTint(on ? 0x9db4ff : 0x7f92e6);
      image.setAlpha(on ? (open ? 1 : 0.75) : net ? (open ? 0.34 : 0.1) : open ? 0.92 : 0.26);
    });
    for (const id of ORGAN_DEPTH) this.figure.bringToTop(this.organs.get(id)!);
    const id = ORGANS[this.organ];
    const image = this.organs.get(id)!;
    this.figure.bringToTop(image);
    if (!settings.calm) {
      const base = image.scaleX;
      const target = isNet(id) ? { alpha: { from: image.alpha, to: image.alpha * 0.55 } } : { scale: { from: base, to: base * 1.09 } };
      this.pulse = this.tweens.add({ targets: image, ...target, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const c = this.dishCenter(this.organ);
    const left = this.organ < DISH.rows;
    const [tx, ty] = ORGAN_SPOT[id].tip;
    const from = { x: c.x + (left ? 1 : -1) * (DISH.r + 3), y: c.y };
    const to = { x: FIGURE.x + tx, y: FIGURE.y + ty };
    const bend = { x: from.x + (left ? 1 : -1) * 22, y: from.y };
    const g = this.lead;
    g.clear();
    for (const [w, color, alpha] of [[7, 0x0b0820, 0.65], [3, 0xdcebff, 1]] as const) {
      g.lineStyle(w, color, alpha).beginPath().moveTo(from.x, from.y).lineTo(bend.x, bend.y).lineTo(to.x, to.y).strokePath();
      g.fillStyle(color, alpha).fillCircle(to.x, to.y, w === 7 ? 8 : 5.5);
    }
  }

  // ───────────── кружки органов ─────────────

  private dishCenter(organ: number): { x: number; y: number } {
    const left = organ < DISH.rows;
    return { x: left ? DISH.left : DISH.right, y: DISH.top + (organ % DISH.rows) * DISH.step };
  }

  private addDish(organ: number): Rect {
    const { x, y } = this.dishCenter(organ);
    const open = this.organOpen(organ);
    const levels = levelsOf(organ);
    const earned = levels.reduce((sum, level) => sum + levelStars(level), 0);
    const box = squareBox(DISH.r + 8);
    artImage(this, bakeCanvasArt(this, `levels-dish-${organ}-${open}-${earned}`, box, (ctx) => paintDish(ctx, ORGANS[organ], DISH.r, open, earned, levels.length * 3)), box).setPosition(x, y);
    const ringBox = squareBox(DISH.r + 10);
    const ring = artImage(this, bakeCanvasArt(this, 'levels-pick', ringBox, (ctx) => {
      for (const [w, style] of [[9, 'rgba(180,214,255,0.28)'], [3.5, '#ffffff']] as const) {
        ctx.beginPath();
        ctx.arc(0, 0, DISH.r + 4, 0, Math.PI * 2);
        ctx.lineWidth = w;
        ctx.strokeStyle = style;
        ctx.stroke();
      }
    }), ringBox).setPosition(x, y).setVisible(false);
    const label = this.add.text(x, y + DISH.r - 8, organName(organ), textStyle(MIN_FONT, open ? TEXT_COLORS.main : DIM_TEXT)).setOrigin(0.5, 0).setDepth(1);
    this.dishes.push({ ring, label });
    const zone: Rect = { x, y: y + 6, w: DISH.w, h: DISH.h };
    this.add
      .zone(zone.x, zone.y, zone.w, zone.h)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        if (organ === this.organ) return;
        sfx.uiTap();
        this.show(organ, true);
      });
    return zone;
  }

  // ───────────── карточки уровней ─────────────

  private show(organ: number, slide: boolean): void {
    this.organ = shownOrgan = organ;
    this.dishes.forEach(({ ring, label }, i) => {
      ring.setVisible(i === organ);
      label.setColor(i === organ ? TEXT_COLORS.accent : this.organOpen(i) ? TEXT_COLORS.main : DIM_TEXT);
    });
    this.lightOrgan();
    this.paints = [];
    this.cards = [];
    this.side?.destroy();
    this.side = this.add.container(0, 0);
    levelsOf(organ).forEach((level, i) => this.addCard(level, CARD.y + i * (CARD.h + CARD.gap)));
    if (slide && !settings.calm) {
      this.side.setAlpha(0).setX(26);
      this.tweens.add({ targets: this.side, alpha: 1, x: 0, duration: 170, ease: 'Quad.easeOut' });
    }
  }

  private addCard(level: number, y0: number): void {
    const side = this.side!;
    const x0 = CARD.x;
    const open = isLevelOpen(level);
    const stars = levelStars(level);
    const best = levelBest(level);
    const look: CardLook = { open, beaten: stars > 0, shade: levelShade(level) };
    const box: ArtBox = { x: 0, y: 0, w: CARD.w, h: CARD.h };
    const state = `${level}-${open}-${stars > 0}`;
    side.add(artImage(this, bakeCanvasArt(this, `levels-base-${look.shade}-${open}-${stars > 0}`, box, (ctx) => paintCardBase(ctx, CARD.w, CARD.h, look), 1), box).setPosition(x0, y0));

    // карта: готовая — сразу, иначе в одном из следующих кадров
    const mapKey = `levels-map-${state}`;
    const mapImage = (fresh: boolean): void => {
      const image = artImage(this, bakeCanvasArt(this, mapKey, box, (ctx) => {
        paintCardMap(ctx, CARD.w, CARD.h, look, CARD.map, CARD.fade, (c) => paintLevelMap(c, level, mapViewFor(CARD.w - CARD.map, CARD.h, CONFIG.map.orgW), CARD.w - CARD.map, CARD.h));
      }, 1), box).setPosition(x0, y0);
      side.addAt(image, side.getIndex(mark) + 1);
      if (fresh && !settings.calm) this.tweens.add({ targets: image.setAlpha(0), alpha: 1, duration: 200 });
    };
    const mark = this.add.zone(0, 0, 1, 1);
    side.add(mark);
    if (this.textures.exists(mapKey)) mapImage(false);
    else this.paints.push(() => mapImage(true));

    const texts: string[] = [];
    let textsBottom = 0;
    let lowerTop = 0;
    let textsWidth = 0;
    let bestBottom = 0;
    let starsTop = 0;
    const add = (dy: number, text: string, size: number, color: string, wrap = false): Phaser.GameObjects.Text => {
      const obj = this.add.text(x0 + INNER.left, y0 + dy, text, textStyle(size, color));
      if (wrap) obj.setLineSpacing(-3).setWordWrapWidth(INNER.wrap);
      texts.push(text);
      side.add(obj);
      return obj;
    };
    const label = add(INNER.label, t('levelLabel', { n: level }), 32, open ? TEXT_COLORS.main : DIM_TEXT);
    add(INNER.name, levelName(level), 26, open ? TEXT_COLORS.accent : DIM_TEXT);

    if (!open) {
      add(INNER.body + 8, t(isLevelReady(level) ? 'levelLocked' : 'levelSoon', { n: level - 1 }), fs(20, 22), TEXT_COLORS.soft, true);
      side.add(lockImage(this, x0 + CARD.map + (CARD.w - CARD.map) / 2 + 20, y0 + CARD.h / 2 + 8, 74));
    } else {
      // Снизу вверх: звёзды, «Лучшая волна» (если уровень проигран); строка условия идёт сверху вниз по реальной высоте текста и сжимается по размеру шрифта, пока не уместится над ними.
      // Башни открываются в древе улучшений, поэтому строки «Открыто» на карточке уровня нет (документ дизайна docs/redesign-2026-10-19.md, раздел 5.1)
      const starsY = CARD.h - STARS.fromBottom;
      const top = starsY - STARS.r - 2;
      let lower = top;
      if (stars === 0 && best > 0) {
        const bestText = add(0, t('levelBest', { n: best }), fs(20, 22), TEXT_COLORS.bad);
        lower = top - STARS.air - bestText.height;
        bestText.setY(y0 + lower);
        bestBottom = y0 + lower + bestText.height;
      }
      // строки «Новая: …» нет: она называла бактерий до встречи, а Альманах и игра показывают только встреченное (находка аудита MASTER-0108, решение владельца 28 октября 2026, сообщение 2, п. 5.4)
      // особое условие уровня (с 3-го; план docs/content-plan-2026-10-26.md, раздел 5): значок справа от номера уровня и строка под названием
      const cond = levelCondition(level);
      if (cond) {
        side.add(conditionIconImage(this, cond, COND_ICON_R).setPosition(label.x + label.width + 10 + COND_ICON_R, label.y + label.height / 2));
        let size = fs(20, 22);
        const line = add(INNER.body, keepUnits(conditionLine(cond)), size, TEXT_COLORS.main, true);
        while (line.y + line.height > y0 + lower - STARS.air && size > MIN_FONT) line.setFontSize(--size);
        textsBottom = line.y + line.height;
        textsWidth = line.width;
      }
      lowerTop = y0 + lower;
      starsTop = y0 + top;
      for (let s = 0; s < 3; s++) side.add(starImage(this, x0 + INNER.left + STARS.r + s * STARS.step, y0 + starsY, STARS.r, s < stars));
      const goBox = squareBox(GO.r + 8);
      side.add(artImage(this, bakeCanvasArt(this, 'levels-go', goBox, (ctx) => paintGo(ctx, GO.r)), goBox).setPosition(x0 + CARD.w - GO.right, y0 + CARD.h - GO.bottom));
    }
    const rect: Rect = { x: x0 + CARD.w / 2, y: y0 + CARD.h / 2, w: CARD.w, h: CARD.h };
    side.add(
      this.add
        .zone(rect.x, rect.y, rect.w, rect.h)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          if (isLevelOpen(level)) {
            sfx.uiTap();
            this.scene.start('Game', { level });
          } else {
            sfx.denied();
          }
        }),
    );
    this.cards.push({ level, open, stars, best, rect, texts, textsBottom, lowerTop, textsWidth, bestBottom, starsTop });
  }
}
