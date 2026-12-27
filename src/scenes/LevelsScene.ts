import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { COLOR } from '../atomParts';
import { conditionText, levelCondition } from '../conditions';
import { CONFIG } from '../config';
import { QA_MODE } from '../debug';
import { t, type TextKey } from '../i18n';
import { paintSeal, paintStar, paintStarMap, STAR_MAP, starMap, type LevelSpot, type OrganSpot } from '../levelsArt';
import { isLevelBeaten, isLevelOpen, isLevelReady, levelBest, levelStars } from '../meta';
import { music } from '../music';
import { conditionIconImage } from '../objects/chapter2Art';
import { organOf } from '../organSigns';
import { levelParams } from '../progress';
import { META_KEY } from '../save';
import { addButton, setScreenInfo, textStyle, type LevelCardInfo, type LevelNodeInfo } from '../screens';
import { sfx } from '../sound';
import { FONT, TEXT_COLORS } from '../theme';
import { Breath, Comets, DETAIL, DETAIL_MID, HEAD_Y, MENU_BTN, MID, pageTitle, PLAY_BTN, sceneCanvas, Sky, Tip, VIEW } from '../ui/atomUi';
import { buttonImage, panelImage } from '../ui/skin';

const { height: H } = CONFIG.screen;
const COUNT = CONFIG.levels.count;
/** Карта занимает всё место до карточки: туманности крайних созвездий не обрезаны. */
const FIELD = { key: 'levels-map', w: DETAIL.x - 6, h: H };
/** Мимо созвездия касание засчитывается уровню не дальше этого от края его узла, пикселей экрана; внутри круга созвездия — ближайшему его уровню. */
const REACH = 16;
/** Длинная полуось наклонных орбит, по которым летят кометы. */
const COMET_REACH = 330;
/** Верх карточки: эмблема уровня (высота картинки, центр и радиус круга волн), разделитель, звёзды. */
const EMBLEM = { key: 'levels-emblem', h: 256, y: 100, r: 62 };
const DIVIDER = 194;
const CARD_STARS = { y: 226, r: 15, step: 42 };
const COND_ICON_R = 22;
/** Нижний край, ниже которого строки карточки не заходят. */
const TEXT_LIMIT = DETAIL.y + DETAIL.h - 18;

/** Выбранный уровень и самый дальний открытый в момент выбора: запоминаются до перезапуска игры; открылся новый уровень — выбран он. */
let chosen: { level: number; far: number } | null = null;

function farthestOpen(): number {
  let far = 1;
  for (let level = 1; level <= COUNT; level++) if (isLevelOpen(level)) far = level;
  return far;
}

/**
 * Выбор уровня — звёздная карта в виде древа улучшений (решение владельца 24 декабря 2026): вокруг солнца 16 созвездий-органов, в них узлы уровней с номерами; пройденные — золотые, открытый — зелёный,
 * закрытые видны слабо. Тап по узлу или его созвездию выбирает уровень, справа — карточка (орган, звёзды, название, лучшая волна, условие), «Играть» начинает партию. При входе выбран самый дальний открытый уровень.
 */
export class LevelsScene extends Phaser.Scene {
  private organs: OrganSpot[] = [];
  private spots: LevelSpot[] = [];
  private level = 1;
  private sky!: Sky;
  private comets!: Comets;
  private breath!: Breath;
  private chosenRing!: Phaser.GameObjects.Graphics;
  private hoverRing!: Phaser.GameObjects.Graphics;
  private tip!: Tip;
  private hovered: LevelSpot | null = null;
  private emblem!: Phaser.Textures.CanvasTexture;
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
    this.sky = new Sky(this);
    const map = starMap(COUNT, (level) => (isLevelBeaten(level) ? 'bought' : isLevelOpen(level) ? 'ready' : 'idle'), levelStars);
    this.organs = map.organs;
    this.spots = map.levels;
    this.buildMap();
    const title = pageTitle(this, MID.x, HEAD_Y, t('levelsTitle'), 42);
    this.addStarTotal();
    panelImage(this, DETAIL.x, DETAIL.y, DETAIL.w, DETAIL.h, [DIVIDER]);
    this.emblem = sceneCanvas(this, EMBLEM.key, DETAIL.w, EMBLEM.h);
    this.add.image(DETAIL_MID, DETAIL.y + EMBLEM.h / 2, EMBLEM.key);
    this.playOn = buttonImage(this, PLAY_BTN, 'go');
    this.playOff = buttonImage(this, PLAY_BTN, 'off');
    this.playLabel = this.add.text(PLAY_BTN.x, PLAY_BTN.y, t('menuPlay'), textStyle(36)).setOrigin(0.5);
    this.add.zone(PLAY_BTN.x, PLAY_BTN.y, PLAY_BTN.w, PLAY_BTN.h).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play());
    const back = addButton(this, { ...MENU_BTN, label: t('toMenu'), fontSize: 28, tone: 'calm', onTap: () => this.scene.start('Menu') });

    const far = farthestOpen();
    if (chosen === null || chosen.far !== far) chosen = { level: far, far };
    this.choose(chosen.level);
    const organs = this.organs.map((o) => ({ x: MID.x + o.x, y: MID.y + o.y, w: STAR_MAP.ring * 2, h: STAR_MAP.ring * 2 }));
    setScreenInfo(() => (this.scene.isActive() ? { scene: 'levels', buttons: { back, play: PLAY_BTN }, texts: [title.text], levels: this.describe(), organs, card: this.card } : null));
    if (QA_MODE) window.__pvbLevels = { show: (level) => this.choose(level) };
    // сохранение изменили в другой вкладке — экран строится заново (находка аудита MASTER-0064)
    const onStorage = (event: StorageEvent): void => {
      if (event.key === META_KEY || event.key === null) this.scene.restart();
    };
    window.addEventListener('storage', onStorage);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('storage', onStorage));
  }

  update(): void {
    this.sky.move({ x: 0, y: 0 }, 1);
    this.breath.update();
    this.comets.move(COMET_REACH, 1, (x, y) => this.organs.reduce((room, o) => Math.min(room, Math.hypot(x - o.x, y - o.y) - STAR_MAP.ring), Math.hypot(x, y) - STAR_MAP.sun - 16));
  }

  /** Сколько звёзд собрано из всех. */
  private addStarTotal(): void {
    const label = this.add.text(0, HEAD_Y, `${this.spots.reduce((sum, s) => sum + s.stars, 0)} / ${COUNT * 3}`, textStyle(30)).setOrigin(0, 0.5);
    const r = 16;
    const box = squareBox(r * 1.4);
    const star = artImage(this, bakeCanvasArt(this, 'star-total', box, (c) => paintStar(c, 0, 0, r, true), 1), box);
    const left = DETAIL_MID - (r * 2 + 10 + label.width) / 2;
    star.setPosition(left + r, HEAD_Y);
    label.setX(left + r * 2 + 10);
  }

  private buildMap(): void {
    const field = sceneCanvas(this, FIELD.key, FIELD.w, FIELD.h);
    const c = field.getContext();
    c.translate(MID.x, MID.y);
    paintStarMap(c, { organs: this.organs, levels: this.spots }, COMET_REACH, FONT);
    field.refresh();
    this.add.image(0, 0, FIELD.key).setOrigin(0);
    const world = this.add.container(MID.x, MID.y);
    this.comets = new Comets(this);
    world.add(this.comets.images);
    this.breath = new Breath(this, world);
    this.breath.place(this.spots.filter((s) => s.state === 'ready'));
    this.hoverRing = this.add.graphics();
    this.chosenRing = this.add.graphics();
    world.add([this.hoverRing, this.chosenRing]);
    const area = this.add.zone(MID.x, MID.y, VIEW.w, VIEW.h).setInteractive();
    area.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const spot = this.at(p.x, p.y);
      if (!spot || spot.level === this.level) return;
      sfx.select();
      this.choose(spot.level);
    });
    area.on('pointermove', (p: Phaser.Input.Pointer) => this.hover(p.wasTouch ? null : this.at(p.x, p.y)));
    area.on('pointerout', () => this.hover(null));
    this.tip = new Tip(this);
  }

  /** Уровень под точкой экрана: ближайший узел созвездия, в круг которого попали, иначе — узел рядом. */
  private at(sx: number, sy: number): LevelSpot | null {
    const [x, y] = [sx - MID.x, sy - MID.y];
    const inside = this.organs.findIndex((o) => Math.hypot(x - o.x, y - o.y) <= STAR_MAP.ring);
    let best: LevelSpot | null = null;
    let least = Infinity;
    for (const s of this.spots) {
      const gap = Math.hypot(x - s.x, y - s.y) - s.r;
      if (gap < least && (gap <= REACH || s.organ === inside)) [best, least] = [s, gap];
    }
    return best;
  }

  /** Обод и название уровня под мышью. */
  private hover(at: LevelSpot | null): void {
    if (at === this.hovered) return;
    this.hovered = at;
    this.input.setDefaultCursor(at ? 'pointer' : 'default');
    this.hoverRing.clear();
    this.tip.hide();
    if (!at) return;
    this.hoverRing.lineStyle(2, 0xffffff, 0.8).strokeCircle(at.x, at.y, at.r * 1.14 + 4);
    this.tip.show(t(`levelName${at.level}` as TextKey), MID.x + at.x, MID.y + at.y, at.r);
  }

  private choose(level: number): LevelCardInfo {
    this.level = level;
    chosen = { level, far: farthestOpen() };
    const spot = this.spots[level - 1];
    // обод выбранного узла — как в древе: белый круг с четырьмя засечками
    const r = spot.r * 1.14 + 5;
    const g = this.chosenRing.clear().lineStyle(2.2, 0xffffff, 1).strokeCircle(spot.x, spot.y, r);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      g.lineBetween(spot.x + Math.cos(a) * r, spot.y + Math.sin(a) * r, spot.x + Math.cos(a) * (r + 6), spot.y + Math.sin(a) * (r + 6));
    }
    const open = isLevelOpen(level);
    this.playOn.setVisible(open);
    this.playOff.setVisible(!open);
    this.playLabel.setColor(open ? TEXT_COLORS.main : TEXT_COLORS.soft);
    this.card = this.showCard(open);
    return this.card;
  }

  /** Карточка выбранного уровня: эмблема органа с путём волн, звёзды, название, номер, лучшая волна или что нужно, чтобы открыть, и особое условие. */
  private showCard(open: boolean): LevelCardInfo {
    const { level } = this;
    const beaten = isLevelBeaten(level);
    const best = levelBest(level);
    const waves = levelParams(level).total;
    const c = this.emblem.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, DETAIL.w, EMBLEM.h);
    c.translate(DETAIL.w / 2, EMBLEM.y);
    paintSeal(c, EMBLEM.r, { organ: organOf(level), closed: !open, waves, cleared: beaten ? waves : best });
    c.setTransform(1, 0, 0, 1, DETAIL.w / 2, CARD_STARS.y);
    if (open) for (const i of [-1, 0, 1]) paintStar(c, i * CARD_STARS.step, 0, CARD_STARS.r, i + 1 < levelStars(level));
    this.emblem.refresh();

    // «Три звезды: …» — пока звёзд меньше трёх; у уровня с длинным условием места для неё нет, там карточка без неё
    const hint = beaten && levelStars(level) < 3;
    const card = this.fillCard(level, open, hint);
    return hint && card.bottom > card.limit ? this.fillCard(level, open, false) : card;
  }

  /** Строки карточки под печатью. */
  private fillCard(level: number, open: boolean, starHint: boolean): LevelCardInfo {
    const best = levelBest(level);
    for (const line of this.lines) line.destroy();
    this.lines = [];
    const card: LevelCardInfo = { level, texts: [], condition: null, width: 0, bottom: 0, limit: TEXT_LIMIT };
    let y = DETAIL.y + (open ? EMBLEM.h - 6 : DIVIDER + 16);
    const add = (text: string, size: number, color: string, gap: number, stroke = false): void => {
      const line = this.add.text(DETAIL_MID, y, text, { ...textStyle(size, color, stroke), align: 'center', wordWrap: { width: DETAIL.w - 40 } }).setOrigin(0.5, 0);
      this.lines.push(line);
      card.texts.push(text);
      card.width = Math.max(card.width, line.width);
      card.bottom = y + line.height;
      y += line.height + gap;
    };
    add(t(`levelName${level}` as TextKey), 30, COLOR.gold, 2, true);
    add(t('levelLabel', { n: level }), 22, TEXT_COLORS.soft, 12);
    if (!open) add(t(isLevelReady(level) ? 'levelLocked' : 'levelSoon', { n: level - 1 }), 22, TEXT_COLORS.main, 0);
    else {
      if (!isLevelBeaten(level) && best > 0) add(t('levelBest', { n: best }), 22, TEXT_COLORS.bad, 12);
      if (starHint) add(t('levelStars3', { n: CONFIG.levels.stars.maxLostFor3 }), 22, TEXT_COLORS.soft, 12);
      // особое условие уровня (с 3-го; план docs/content-plan-2026-10-26.md, раздел 5)
      const cond = levelCondition(level);
      if (cond) {
        this.lines.push(conditionIconImage(this, cond, COND_ICON_R).setPosition(DETAIL_MID, y + COND_ICON_R));
        y += COND_ICON_R * 2 + 10;
        card.condition = conditionText(cond);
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
    return this.spots.map((s) => ({ level: s.level, open: isLevelOpen(s.level), stars: s.stars, best: levelBest(s.level), rect: { x: MID.x + s.x, y: MID.y + s.y, w: s.r * 2, h: s.r * 2 } }));
  }
}
