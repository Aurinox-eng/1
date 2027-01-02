import Phaser from 'phaser';
import { createTowerArt, type TowerId } from '../objects/Tower';
import { t } from '../i18n';
import { BIG_TEXT, COLORS, fitText, fs, SMALL_FONT, TEXT_COLORS } from '../theme';
import { hasLook } from '../look/battleArt';
import { fontOf } from '../look/fonts';
import { cutPlate, GLASS, padlock } from './panelArt';

/** Что показывает карточка выбранной башни (тексты уже на нужном языке; считает сцена). */
export interface CardModel {
  /** Какая башня (для значка). */
  id: TowerId;
  name: string;
  level: number;
  maxLevel: number;
  /** До трёх строк чисел башни. */
  stats: string[];
  /** Два варианта мутации на выбор (если выбор ждёт) или null; change — «было → станет» и достигнутый потолок. */
  pending: { name: string; desc: string; change: string }[] | null;
  /** Уже выбранные мутации. */
  picked: { name: string; desc: string }[];
  /** Башня с лучом: показываются кнопки поворота на 22,5° влево и вправо. */
  beam: boolean;
  /** Слияние: можно («ready»), нет пары («none»), высший уровень («max»), идёт выбор пары («active» — кнопка «Отмена»). */
  /** cap — башня на пределе роста уровня игры (`growthLimits`): кнопка серая, на ней замок без текста. */
  merge: 'ready' | 'none' | 'max' | 'cap' | 'active';
  /** Сколько монет вернёт продажа; null — продавать нельзя (условие уровня «Без продажи»): кнопки нет. */
  sell: number | null;
  /** Подсказка режима слияния (рисуется в узкой полосе вместо полной карточки); null — не режим слияния. */
  mergeHint: string | null;
}

export interface CardCallbacks {
  onMerge: () => void;
  onSell: () => void;
  onPick: (index: number) => void;
  onRotate: (dir: 1 | -1) => void;
  onClose: () => void;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardGeometry {
  visible: boolean;
  /** capped — вместо надписи замок: башня на пределе слияния уровня. */
  merge: Rect & { enabled: boolean; capped: boolean };
  sell: Rect;
  picks: (Rect & { visible: boolean })[];
  rotateLeft: Rect & { visible: boolean };
  rotateRight: Rect & { visible: boolean };
  close: Rect;
  /** Что написано на карточке: строки чисел башни и строка выбранных мутаций (для проверок: показанное должно совпадать с боем). */
  lines: { stats: string[]; mutations: string; pending: string[]; changes: string[] };
  /** Верхний край карточки на экране и размер шрифта описания и строки «было → станет» (для проверок: строка не мельче описания, не сжата, умещается в кнопке выбора). */
  top: number;
  pickText: { descSize: number; changeSize: number; changeScale: number[]; fits: boolean[] };
  /** Числа башни и список модификаций не выходят за края карточки. */
  listFits: boolean;
}

/** Высота кнопок «Слить», «Продать» и выбора мутации; ширина «Слить» и «Продать». Между «Слить» и «Продать» — зазор SELL_GAP (решение владельца 8 и 13 октября 2026: без подтверждений, зазор больше). */
const BTN_H = 84;
const BTN_W = 180;
const SELL_GAP = 40;
const PICK_W = 300;
/** Размер шрифта описания мутации и строки «было → станет» с потолком (одинаковый: строка не мельче описания), пикселей; не меньше 21 (этап 8, п. 1). */
const PICK_FONT = SMALL_FONT;
/** Карточка с выбором мутации выше обычной (104 px): описание и «было → станет» с потолком идут в несколько строк без сжатия; кнопки выбора — на всю высоту карточки за вычетом отступов. */
const PICK_CARD_H = BIG_TEXT ? 200 : 156;
const PICK_BTN_H = BIG_TEXT ? 180 : 136;
/** Шаг строк чисел башни, пикселей. */
const STAT_STEP = BIG_TEXT ? 24 : 18;
const PAD = 12;
/** Сторона кнопок поворота луча (Шприц), пикселей. */
const ROT = 40;
const CLOSE = 44;
/** Невидимая зона касания маленьких кнопок («✕», поворот луча) — не меньше 80×80 px игры (≈ 44 px на экране 844×390; решение владельца 28 октября 2026, сообщение 1, п. 7.1, находка аудита MASTER-0087). */
const HIT = 80;
/** Высота узкой полосы карточки в режиме слияния, пикселей: полная карточка (104 px) и подсказка над ней закрывали бы кандидатов в нижней части карты. */
export const CARD_COMPACT_H = 60;
const COMPACT_BTN_H = 46;
/** Срез углов кнопок и вид «Отмена» в режиме слияния. */
const BTN_CUT = 14;
const CANCEL = { fill: 0x6b431c, line: 0xd9a14e, width: 3 };
/** Замок на «Слить», когда башня дошла до предела слияния уровня. */
const LOCK = 0x9fb3d9;

/**
 * Карточка выбранной стоящей башни: полоса над нижней панелью, на карте. Слева «✕», значок, название и уровень; дальше числа башни (или две кнопки выбора мутации);
 * справа поворот луча (Шприц), «Слить» и «Продать» (между ними зазор). Кнопки-зоны созданы один раз и только переносятся (внутри нажатия ничего не уничтожается).
 */
export class TowerCard {
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly btns: Phaser.GameObjects.Graphics;
  private readonly all: Phaser.GameObjects.GameObject[] = [];
  private readonly icon: Phaser.GameObjects.Container;
  private iconKey = '';
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly statTexts: Phaser.GameObjects.Text[];
  private readonly pickNames: Phaser.GameObjects.Text[];
  private readonly pickDescs: Phaser.GameObjects.Text[];
  private readonly pickChanges: Phaser.GameObjects.Text[];
  private readonly listText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;
  private readonly mergeText: Phaser.GameObjects.Text;
  private readonly mergeSub: Phaser.GameObjects.Text;
  private readonly sellText: Phaser.GameObjects.Text;
  private readonly sellSub: Phaser.GameObjects.Text;
  private readonly closeText: Phaser.GameObjects.Text;
  private readonly zones: Record<'close' | 'merge' | 'sell' | 'pick0' | 'pick1' | 'rotL' | 'rotR', Phaser.GameObjects.Zone>;
  private readonly rects: Record<string, Rect> = {};
  private shown = false;
  private mergeEnabled = false;
  private mergeCapped = false;
  /** Показанные строки чисел и мутаций (только для `geometry().lines`). */
  private shownStats: string[] = [];
  private shownMutations = '';
  private shownPending: string[] = [];
  private shownChanges: string[] = [];
  private sellVisible = true;
  private pickVisible = [false, false];
  /** Умещаются ли описание и «было → станет» в кнопке выбора (для проверок). */
  private pickFits = [true, true];
  /** Верхний край показанной карточки на экране. */
  private cardTopY = 0;
  /** Когда (performance.now) нажали кнопку карточки: нажатие, после которого карточка перерисовалась или закрылась, всё равно принадлежит карточке, а не карте под ней. */
  private pressedAt = -1e9;
  private rotVisible = false;
  private compact = false;
  /** Высота кнопок выбора мутации сейчас: обычная `PICK_BTN_H` или больше, если текст варианта длиннее (этап 8, п. 1: 21 px без сжатия). */
  private pickBtnH = PICK_BTN_H;
  /** На сколько пикселей карточка с числами выше обычной: длинный список модификаций растит её вверх. */
  private listExtra = 0;
  private listFits = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly area: Rect,
    private readonly depth: number,
    private readonly callbacks: CardCallbacks,
  ) {
    const d = depth;
    this.bg = scene.add.graphics().setDepth(d);
    this.btns = scene.add.graphics().setDepth(d + 1);
    this.icon = scene.add.container(0, 0).setDepth(d + 2).setScale(hasLook(scene) ? 0.92 : 0.6);
    this.all.push(this.bg, this.btns, this.icon);
    this.nameText = this.text(0, 0, '', 22, TEXT_COLORS.main, 0);
    this.levelText = this.text(0, 0, '', fs(17, 22), TEXT_COLORS.accent, 0);
    this.statTexts = [0, 1, 2].map(() => this.text(0, 0, '', SMALL_FONT, TEXT_COLORS.soft, 0).setFontStyle('normal'));
    this.pickNames = [0, 1].map(() => this.text(0, 0, '', fs(17, 22), TEXT_COLORS.main, 0));
    this.pickDescs = [0, 1].map(() => this.text(0, 0, '', PICK_FONT, TEXT_COLORS.soft, 0).setFontStyle('normal').setWordWrapWidth(PICK_W - 20));
    this.pickChanges = [0, 1].map(() => this.text(0, 0, '', PICK_FONT, TEXT_COLORS.accent, 0).setFontStyle('normal').setWordWrapWidth(PICK_W - 20));
    this.listText = this.text(0, 0, '', SMALL_FONT, TEXT_COLORS.main, 0).setFontStyle('normal').setWordWrapWidth(330);
    this.hintText = this.text(0, 0, '', fs(18, 22), TEXT_COLORS.accent, 0).setFontStyle('normal').setVisible(false);
    this.mergeText = this.text(0, 0, '', 24, TEXT_COLORS.main);
    this.mergeSub = this.text(0, 0, '', SMALL_FONT, TEXT_COLORS.main).setFontStyle('normal');
    this.sellText = this.text(0, 0, '', 24, TEXT_COLORS.main);
    this.sellSub = this.text(0, 0, '', SMALL_FONT, TEXT_COLORS.main).setFontStyle('normal');
    this.closeText = this.text(0, 0, '✕', 22, TEXT_COLORS.soft);
    // Карточка лежит на карте: нажатия мимо её кнопок проходят к карте под ней (иначе клетки в нижней полосе окна нельзя было бы тапнуть, например при выборе пары для слияния)
    const zone = (w: number, h: number, handler: () => void): Phaser.GameObjects.Zone => {
      const press = (): void => {
        this.pressedAt = performance.now();
        handler();
      };
      const z = scene.add.zone(0, 0, w, h).setDepth(d + 3).setInteractive({ useHandCursor: true }).on('pointerdown', press);
      this.all.push(z);
      return z;
    };
    this.zones = {
      close: zone(HIT, HIT, callbacks.onClose),
      merge: zone(BTN_W, BTN_H, () => {
        if (this.mergeEnabled) callbacks.onMerge();
      }),
      sell: zone(BTN_W, BTN_H, callbacks.onSell),
      pick0: zone(PICK_W, PICK_BTN_H, () => callbacks.onPick(0)),
      pick1: zone(PICK_W, PICK_BTN_H, () => callbacks.onPick(1)),
      rotL: zone(HIT, HIT, () => callbacks.onRotate(-1)),
      rotR: zone(HIT, HIT, () => callbacks.onRotate(1)),
    };
    this.setShown(false);
  }

  /** Область карточки: при выборе мутации и с длинным списком модификаций — выше обычной, растёт вверх от нижнего края. */
  private areaFor(m: CardModel): Rect {
    const bottom = this.area.y + this.area.h;
    const h = m.pending ? this.pickBtnH + (PICK_CARD_H - PICK_BTN_H) : this.area.h + this.listExtra;
    return { x: this.area.x, y: bottom - h, w: this.area.w, h };
  }

  /** Верхний край карточки на экране (выше него камера держит выбранную башню). */
  get top(): number {
    return this.compact ? this.area.y + this.area.h - CARD_COMPACT_H : this.cardTopY || this.area.y;
  }

  get visible(): boolean {
    return this.shown;
  }

  /** Карточка сейчас узкая полоса режима слияния (а не полная). */
  get isCompact(): boolean {
    return this.shown && this.compact;
  }

  hide(): void {
    this.setShown(false);
  }

  /** Показывает карточку и раскладывает всё по модели. */
  show(m: CardModel): void {
    this.pickBtnH = PICK_BTN_H;
    this.listExtra = 0;
    this.layout(m, false);
  }

  /**
   * Раскладка карточки. При выборе мутации описание и «было → станет» (21 px, без сжатия) могут не уместиться в кнопке выбора обычной высоты: тогда кнопки и карточка
   * становятся выше (карточка растёт вверх) и раскладка повторяется один раз (`relaid`). Так же растёт карточка с числами, когда список модификаций длинный.
   */
  private layout(m: CardModel, relaid: boolean): void {
    this.compact = m.merge === 'active';
    if (this.compact) {
      this.showCompact(m);
      return;
    }
    const { x, y, w, h } = this.areaFor(m);
    this.cardTopY = y;
    this.setShown(true);
    this.zones.merge.setSize(BTN_W, BTN_H);
    this.bg.clear();
    cutPlate(this.bg, x, y, w, h, 16, { fill: GLASS.bar, alpha: 0.93, line: GLASS.bronze });
    this.btns.clear();
    const cy = y + h / 2;

    // Слева: «✕», значок, название и уровень слияния
    const closeX = x + PAD + CLOSE / 2;
    this.closeText.setPosition(closeX, cy);
    this.zones.close.setPosition(closeX, cy);
    this.btns.fillStyle(GLASS.card, 1).fillCircle(closeX, cy, CLOSE / 2);
    this.btns.lineStyle(2, GLASS.bronze, 1).strokeCircle(closeX, cy, CLOSE / 2);
    this.rects.close = { x: closeX, y: cy, w: HIT, h: HIT };
    // в плоском бою значок — сама башня с её точками уровня
    const iconLevel = hasLook(this.scene) ? m.level : 1;
    if (this.iconKey !== `${m.id}${iconLevel}`) {
      this.icon.removeAll(true);
      createTowerArt(this.scene, this.icon, m.id, iconLevel);
      this.iconKey = `${m.id}${iconLevel}`;
    }
    const iconX = closeX + CLOSE / 2 + 12 + 30;
    this.icon.setPosition(iconX, cy);
    const nameX = iconX + 40;
    this.nameText.setText(m.name).setPosition(nameX, cy - 26);
    this.levelText.setText(t('cardLevel', { n: m.level, max: m.maxLevel })).setPosition(nameX, cy + (BIG_TEXT ? 4 : 2));

    // Справа: «Продать» и левее неё «Слить» с зазором; левее — поворот луча (Шприц)
    const sellX = x + w - PAD - BTN_W / 2;
    const mergeX = sellX - BTN_W - SELL_GAP;
    const rightEdge = mergeX - BTN_W / 2 - 14;
    // крупный шрифт (план MASTER-0025): на время выбора мутации кнопок поворота луча нет — варианты шире
    this.rotVisible = m.beam && !(BIG_TEXT && m.pending);
    let midRight = rightEdge; // правее этой черты в середине карточки места нет
    if (this.rotVisible) {
      // кнопки видимым размером ROT, зоны касания HIT × HIT не перекрываются и не заходят на «Слить»
      const half = ROT / 2;
      const xr = rightEdge - HIT / 2;
      const xl = xr - HIT;
      for (const [dir, zone, cx] of [[-1, this.zones.rotL, xl], [1, this.zones.rotR, xr]] as const) {
        zone.setPosition(cx, cy);
        cutPlate(this.btns, cx - half, cy - half, ROT, ROT, 9, { fill: GLASS.card, line: COLORS.needle });
        this.btns.fillStyle(COLORS.needle, 1).fillTriangle(cx + dir * 10, cy, cx - dir * 7, cy - 10, cx - dir * 7, cy + 10);
      }
      this.rects.rotL = { x: xl, y: cy, w: HIT, h: HIT };
      this.rects.rotR = { x: xr, y: cy, w: HIT, h: HIT };
      midRight = xl - HIT / 2;
    }

    // Середина: выбор мутации (две кнопки) или числа башни и выбранные мутации
    // варианты и числа начинаются сразу за именем и уровнем (не дальше прежних 190 px): крупному шрифту нужна ширина вариантов мутации
    const midX = nameX + Math.min(190, Math.ceil(Math.max(this.nameText.width, this.levelText.width)) + 20);
    this.pickVisible = [false, false];
    this.listText.setVisible(false);
    for (let i = 0; i < 2; i++) {
      this.pickNames[i].setVisible(false);
      this.pickDescs[i].setVisible(false);
      this.pickChanges[i].setVisible(false);
    }
    this.statTexts.forEach((text) => text.setVisible(false));
    this.shownStats = [];
    this.shownMutations = '';
    this.shownPending = [];
    this.shownChanges = [];
    this.listFits = true;
    if (m.pending) {
      this.shownPending = m.pending.slice(0, 2).map((o) => `${o.name} — ${o.desc}`);
      this.shownChanges = m.pending.slice(0, 2).map((o) => o.change);
      // у башни с лучом справа от вариантов стоят кнопки поворота: варианты уже, чтобы не налезать на них
      const pickW = Math.min(PICK_W, Math.floor((midRight - midX - 8) / 2));
      const btnH = this.pickBtnH;
      let need = 0;
      m.pending.slice(0, 2).forEach((opt, i) => {
        const bx = midX + i * (pickW + 8);
        const top = cy - btnH / 2;
        cutPlate(this.btns, bx, top, pickW, btnH, 12, { fill: GLASS.armed, line: GLASS.gold, width: 3 });
        this.pickDescs[i].setWordWrapWidth(pickW - 20);
        this.pickChanges[i].setWordWrapWidth(pickW - 20);
        this.pickNames[i].setVisible(true).setText(opt.name).setPosition(bx + 10, top + 6);
        this.pickDescs[i].setVisible(true).setText(opt.desc).setPosition(bx + 10, top + (BIG_TEXT ? 34 : 30));
        // «было → станет» и потолок — под описанием, тем же шрифтом и без сжатия: длинная строка переносится
        const change = this.pickChanges[i].setVisible(true).setText(opt.change).setScale(1);
        change.setPosition(bx + 10, top + (BIG_TEXT ? 34 : 30) + this.pickDescs[i].height + 6);
        this.pickFits[i] = change.y + change.height <= top + btnH - 4;
        need = Math.max(need, Math.ceil(change.y + change.height + 8 - top));
        const zone = i === 0 ? this.zones.pick0 : this.zones.pick1;
        zone.setSize(pickW, btnH).setPosition(bx + pickW / 2, cy);
        this.pickVisible[i] = true;
        this.rects[`pick${i}`] = { x: bx + pickW / 2, y: cy, w: pickW, h: btnH };
      });
      // текст не уместился — кнопки выше, раскладка заново (один раз)
      if (!relaid && need > btnH) {
        this.pickBtnH = need;
        this.layout(m, true);
        return;
      }
    } else {
      // длинная строка (пауза с пометкой «×0,4, Витамин, Лихорадка») сжимается до места перед кнопками, но не мельче 21 px — дальше переносится (этап 8, п. 1); строки идут друг под другом
      const room = midRight - midX;
      let ty = y + 9;
      this.statTexts.forEach((text, i) => {
        text.setVisible(i < m.stats.length).setText(m.stats[i] ?? '').setPosition(midX, ty);
        if (room > 0) fitText(text, room, false);
        if (i < m.stats.length) ty += Math.max(STAT_STEP, text.displayHeight);
      });
      if (m.stats.length === 0) ty += STAT_STEP;
      ty += 2;
      this.shownStats = m.stats.slice();
      if (m.picked.length > 0) {
        this.listText.setVisible(true).setText(`${t('cardMutations')} ${m.picked.map((p) => p.name).join(', ')}`).setPosition(midX, ty).setWordWrapWidth(Math.max(200, room));
        this.shownMutations = this.listText.text;
      }
      // строки — по середине карточки: перенос в списке модификаций не выводит их за её край
      const end = m.picked.length > 0 ? this.listText.y + this.listText.height : ty - 2;
      // строки не уместились — карточка выше, раскладка заново (один раз)
      const block = end - (y + 9);
      if (!relaid && block > h) {
        this.listExtra = Math.ceil(block + 18 - h);
        this.layout(m, true);
        return;
      }
      this.listFits = block <= h;
      const shift = Math.round(cy - (y + 9 + end) / 2);
      for (const text of [...this.statTexts, this.listText]) text.setY(text.y + shift);
    }
    this.applyEnabled();

    // «Слить» и «Продать»
    this.sellVisible = m.merge !== 'active' && m.sell !== null; // в режиме слияния «Продать» скрыта: выбор пары по карте не должен заканчиваться случайной продажей
    this.mergeEnabled = m.merge === 'ready' || m.merge === 'active';
    this.mergeCapped = m.merge === 'cap';
    cutPlate(this.btns, mergeX - BTN_W / 2, cy - BTN_H / 2, BTN_W, BTN_H, BTN_CUT, m.merge === 'active' ? CANCEL : this.mergeEnabled ? { fill: 0x17523a, line: GLASS.gold, width: 3 } : { fill: GLASS.shut, line: GLASS.dim, width: 3 });
    const mergeLabel = { ready: t('cardMerge'), active: t('cardMergeCancel'), none: t('cardNoPair'), max: t('cardMaxLevel'), cap: '' }[m.merge];
    this.mergeText.setText(mergeLabel).setColor(this.mergeEnabled ? TEXT_COLORS.main : TEXT_COLORS.dim);
    // длинная надпись («Рядом нет пары») — в две строки, а не мельче 21 px (этап 8, п. 1)
    fitText(this.mergeText, BTN_W - 16);
    this.mergeText.setPosition(mergeX, cy);
    if (this.mergeCapped) padlock(this.btns, mergeX, cy, 1.9, LOCK, GLASS.shut);
    this.mergeSub.setVisible(false);
    this.zones.merge.setPosition(mergeX, cy);
    this.rects.merge = { x: mergeX, y: cy, w: BTN_W, h: BTN_H };
    if (this.sellVisible) {
      cutPlate(this.btns, sellX - BTN_W / 2, cy - BTN_H / 2, BTN_W, BTN_H, BTN_CUT, { fill: 0x55202a, line: 0xb0765a, width: 3 });
      this.sellText.setText(t('cardSell', { n: m.sell ?? 0 })).setPosition(sellX, cy);
      fitText(this.sellText, BTN_W - 16);
      this.zones.sell.setPosition(sellX, cy);
      this.rects.sell = { x: sellX, y: cy, w: BTN_W, h: BTN_H };
    } else {
      this.rects.sell = { x: 0, y: 0, w: 0, h: 0 };
    }
    this.sellText.setVisible(this.sellVisible);
    this.sellSub.setVisible(false);
    this.applyEnabled();
  }

  /**
   * Режим слияния: вместо полной карточки узкая полоса у нижнего края области карточки — «✕», название и уровень, подсказка и «Отмена». «Продать», мутации, числа и поворот скрыты:
   * выбор пары по карте не должен заканчиваться случайной продажей, а полоса закрывает всего CARD_COMPACT_H px карты, а не 104 + подсказку над ней.
   */
  private showCompact(m: CardModel): void {
    const { x, y, w, h } = this.area;
    const sh = CARD_COMPACT_H;
    const sy = y + h - sh;
    const cy = sy + sh / 2;
    this.setShown(true);
    this.bg.clear();
    cutPlate(this.bg, x, sy, w, sh, 14, { fill: GLASS.bar, alpha: 0.93, line: CANCEL.line });
    this.btns.clear();
    const closeX = x + PAD + CLOSE / 2;
    this.closeText.setPosition(closeX, cy);
    // узкая полоса ниже зоны касания: зона поднята, чтобы не заходить на нижнюю панель
    const closeY = y + h - HIT / 2;
    this.zones.close.setPosition(closeX, closeY);
    this.btns.fillStyle(GLASS.card, 1).fillCircle(closeX, cy, CLOSE / 2);
    this.btns.lineStyle(2, GLASS.bronze, 1).strokeCircle(closeX, cy, CLOSE / 2);
    this.rects.close = { x: closeX, y: closeY, w: HIT, h: HIT };
    this.icon.setVisible(false);
    const nameX = closeX + CLOSE / 2 + 14;
    this.nameText.setText(m.name).setPosition(nameX, cy - 26);
    this.levelText.setText(t('cardLevel', { n: m.level, max: m.maxLevel })).setPosition(nameX, cy + 1);
    // Справа «Отмена»; между названием и ней — подсказка
    const cancelX = x + w - PAD - BTN_W / 2;
    cutPlate(this.btns, cancelX - BTN_W / 2, cy - COMPACT_BTN_H / 2, BTN_W, COMPACT_BTN_H, BTN_CUT, CANCEL);
    this.mergeText.setText(t('cardMergeCancel')).setColor(TEXT_COLORS.main).setPosition(cancelX, cy);
    fitText(this.mergeText, BTN_W - 16);
    this.mergeSub.setVisible(false);
    this.zones.merge.setSize(BTN_W, COMPACT_BTN_H).setPosition(cancelX, cy);
    this.rects.merge = { x: cancelX, y: cy, w: BTN_W, h: COMPACT_BTN_H };
    this.mergeEnabled = true;
    this.mergeCapped = false;
    this.sellVisible = false;
    this.pickVisible = [false, false];
    this.rotVisible = false;
    this.rects.sell = { x: 0, y: 0, w: 0, h: 0 };
    for (const text of [...this.statTexts, ...this.pickNames, ...this.pickDescs, ...this.pickChanges, this.listText, this.sellText, this.sellSub]) text.setVisible(false);
    const hintX = nameX + 180;
    const hintW = cancelX - BTN_W / 2 - 14 - hintX;
    this.hintText.setWordWrapWidth(hintW).setText(m.mergeHint ?? '').setPosition(hintX, cy - this.hintText.height / 2).setVisible(true);
    this.hintText.setY(cy - this.hintText.height / 2);
    this.applyEnabled();
  }

  /**
   * Нажатие в точке (x, y) экрана игры: если там кнопка карточки — выполняет её. Нужно, потому что нажатие, которое Phaser отдал не кнопке карточки,
   * а подложке (только что показанная карточка иногда не успевает стать «верхней»), иначе пропало бы.
   */
  pressAt(x: number, y: number): boolean {
    if (!this.shown) return false;
    const hit = (key: string): boolean => {
      const r = this.rects[key];
      return Boolean(r) && Math.abs(x - r.x) <= r.w / 2 && Math.abs(y - r.y) <= r.h / 2;
    };
    if (hit('close')) this.callbacks.onClose();
    else if (this.pickVisible[0] && hit('pick0')) this.callbacks.onPick(0);
    else if (this.pickVisible[1] && hit('pick1')) this.callbacks.onPick(1);
    else if (this.rotVisible && hit('rotL')) this.callbacks.onRotate(-1);
    else if (this.rotVisible && hit('rotR')) this.callbacks.onRotate(1);
    else if (hit('merge')) {
      if (this.mergeEnabled) this.callbacks.onMerge();
    } else if (this.sellVisible && hit('sell')) this.callbacks.onSell();
    else return false;
    return true;
  }

  /** Точка (x, y) экрана игры попадает на кнопку карточки (с запасом 4 px): такое нажатие принадлежит карточке, а не карте. */
  coversButton(x: number, y: number): boolean {
    // кнопка карточки сработала только что (то же нажатие): после выбора мутации, «✕» или «Продать» кнопки уже другие или карточки нет, а нажатие карте не принадлежит
    if (performance.now() - this.pressedAt < 30) return true;
    if (!this.shown) return false;
    const keys = ['close', 'merge'];
    if (this.sellVisible) keys.push('sell');
    if (this.pickVisible[0]) keys.push('pick0');
    if (this.pickVisible[1]) keys.push('pick1');
    if (this.rotVisible) keys.push('rotL', 'rotR');
    return keys.some((key) => {
      const r = this.rects[key];
      return Boolean(r) && Math.abs(x - r.x) <= r.w / 2 + 4 && Math.abs(y - r.y) <= r.h / 2 + 4;
    });
  }

  /** Где кнопки карточки на экране игры (для проверок и бота); когда карточка скрыта, visible = false. */
  geometry(): CardGeometry {
    const r = (key: string): Rect => this.rects[key] ?? { x: 0, y: 0, w: 0, h: 0 };
    return {
      visible: this.shown,
      merge: { ...r('merge'), enabled: this.shown && this.mergeEnabled, capped: this.shown && this.mergeCapped },
      sell: r('sell'),
      picks: [0, 1].map((i) => ({ ...r(`pick${i}`), visible: this.shown && this.pickVisible[i] })),
      rotateLeft: { ...r('rotL'), visible: this.shown && this.rotVisible },
      rotateRight: { ...r('rotR'), visible: this.shown && this.rotVisible },
      close: r('close'),
      top: this.shown ? this.cardTopY : this.area.y,
      pickText: { descSize: PICK_FONT, changeSize: PICK_FONT, changeScale: this.pickChanges.map((c) => c.scaleX), fits: [...this.pickFits] },
      listFits: this.listFits,
      lines: { stats: this.shown ? [...this.shownStats] : [], mutations: this.shown ? this.shownMutations : '', pending: this.shown ? [...this.shownPending] : [], changes: this.shown ? [...this.shownChanges] : [] },
    };
  }

  private setShown(on: boolean): void {
    this.shown = on;
    for (const item of this.all) (item as unknown as { setVisible(v: boolean): unknown }).setVisible(on);
    for (const text of [this.nameText, this.levelText, ...this.statTexts, ...this.pickNames, ...this.pickDescs, ...this.pickChanges, this.listText, this.mergeText, this.mergeSub, this.sellText, this.sellSub, this.closeText]) {
      text.setVisible(on);
    }
    this.hintText.setVisible(on && this.compact);
    this.applyEnabled();
  }

  /** Включает только нужные зоны-кнопки (скрытые не должны ловить нажатия). */
  private applyEnabled(): void {
    const on = this.shown;
    this.setZone(this.zones.close, on);
    this.setZone(this.zones.merge, on);
    this.setZone(this.zones.sell, on && this.sellVisible);
    this.setZone(this.zones.pick0, on && this.pickVisible[0]);
    this.setZone(this.zones.pick1, on && this.pickVisible[1]);
    this.setZone(this.zones.rotL, on && this.rotVisible);
    this.setZone(this.zones.rotR, on && this.rotVisible);
  }

  private setZone(zone: Phaser.GameObjects.Zone, on: boolean): void {
    if (zone.input) zone.input.enabled = on;
  }

  private text(x: number, y: number, str: string, size: number, color: string, ox = 0.5): Phaser.GameObjects.Text {
    const text = this.scene.add
      .text(x, y, str, { fontFamily: fontOf(this.scene), fontSize: `${size}px`, fontStyle: 'bold', color, stroke: TEXT_COLORS.stroke, strokeThickness: size > SMALL_FONT ? 4 : 0, resolution: 2 })
      .setOrigin(ox, ox === 0 ? 0 : 0.5)
      .setDepth(this.depth + 2);
    return text;
  }
}
