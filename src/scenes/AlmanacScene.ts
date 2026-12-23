import Phaser from 'phaser';
import { ALMANAC_BEATEN_BY, ALMANAC_TOWERS } from '../almanac';
import { paintBench, paintPetri } from '../almanacArt';
import { artImage, bakeCanvasArt, squareBox, type ArtBox } from '../art';
import { CONFIG, type BossId, type HardWalls } from '../config';
import { dyeDish } from '../dyes';
import { t, type TextKey } from '../i18n';
import type { BacteriumKind } from '../objects/Bacterium';
import { styleIcon } from '../objects/styleArt';
import { createTowerArt, type TowerId } from '../objects/Tower';
import { isLevelOpen, wasMet } from '../meta';
import { FPS_ENABLED, FpsMeter } from '../perf';
import { isTowerOpen, levelKinds } from '../progress';
import { addButton, setScreenInfo, textStyle, titleText, type Rect, type ScreenInfo } from '../screens';
import { COLORS, SMALL_FONT, TEXT_COLORS, fitText, fs } from '../theme';
import { BUTTON, capsuleImage, plateImage } from '../ui/skin';

const { width: W, height: H } = CONFIG.screen;

/** Область списка: слева направо на всю ширину, сверху вниз от полосы вкладок до низа экрана, пикселей. */
const LIST = { x: 40, y: 138, w: W - 80, h: H - 138 - 16 };
const ROW_H = 92;
const ICON_X = 52;
const NAME_X = 120;
const LINE_X = 330;
const LINE_W = 470;
const MARKS_X = 830;
const MARK = 46;
/** Чашка с рисунком записи: радиус; цвета пластины строки (открытая и закрытая запись), среды и борта чашки. */
const DISH_R = 40;
const ROW_LOOK = { open: { tone: 0x15404c, edge: 0x5fb3bf }, closed: { tone: 0x10262f, edge: 0x2f5560 } };
const DISH_LOOK = { bacterium: { tone: 0x2a5a5e, rim: 0xa9d6dc }, closed: { tone: 0x16323a, rim: 0x3d6068 } };
/** Высота строки о сером кольце над списком бактерий. */
const HINT_H = 40;

type Tab = 'towers' | 'bacteria' | 'bosses';

const TOWERS = Object.keys(CONFIG.towers) as TowerId[];
const KINDS = Object.keys(CONFIG.types) as BacteriumKind[];
const BOSSES = Object.keys(CONFIG.bosses) as BossId[];

const cap = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1);

/**
 * Открыта ли запись (решение владельца 25 октября 2026, сообщение 5, п. 2.1): башня — куплена в древе (Таблетка — с начала); бактерия и босс — с первого выхода на поле
 * (`b:вид`, `boss:id` в сохранении). Закрытая запись — только «Ещё не встречалось» (п. 2.2).
 */
function isOpenEntry(tab: Tab, id: string): boolean {
  if (tab === 'towers') return isTowerOpen(id);
  return wasMet(tab === 'bosses' ? `boss:${id}` : `b:${id}`);
}

/**
 * Жёсткое свойство вида (`plan.hardWalls`), ключ его строки в Альманахе и башня, которую строка называет: строка выводится, только если эта башня куплена
 * (решение владельца 26 октября 2026, сообщение 1, п. 2.1: нельзя знать, что делает неоткрытая башня); null — строка башню не называет.
 */
const WARD_LINES: [keyof HardWalls, BacteriumKind, TextKey, TowerId | null][] = [
  ['runnerSlow', 'runner', 'almWardRunner', 'syrup'],
  ['armoredPierce', 'armored', 'almWardArmored', null],
  ['slickBeam', 'slick', 'almWardSlick', 'syringe'],
];

/** Части описания вида, которые называют башню: выводятся, только если башня куплена (там же, п. 2.1). Порядок — порядок в строке. */
const KIND_TOWER_PARTS: Partial<Record<BacteriumKind, [TowerId, TextKey][]>> = {
  slick: [['syrup', 'almSlickSyrup'], ['frost', 'almImmFrost'], ['patch', 'almImmPatch']],
  giant: [['frost', 'almImmFrost']],
  leaper: [['syrup', 'almImmSyrup'], ['patch', 'almImmPatch']],
  stealth: [['lamp', 'almStealthLamp']],
};

/** Краткое описание вида (решение владельца 26 октября 2026, сообщение 1, «Далее»): особенность вида и части о купленных башнях через точку; у кокка — ничего. */
function kindLine(kind: BacteriumKind): string {
  const parts = [t(`almBac${cap(kind)}` as TextKey), ...(KIND_TOWER_PARTS[kind] ?? []).filter(([tower]) => isTowerOpen(tower)).map(([, key]) => t(key))];
  return parts.filter((part) => part.length > 0).join('. ');
}

/**
 * Башня, которую жёсткое свойство вида делает бесполезной против него (решение владельца 22 октября 2026, сообщение 4, п. 2.1): луч Шприца проходит слизня насквозь.
 * Пока на открытых уровнях этот вид выходит только со свойством, башни нет в «Бьют» у вида, а вид стоит у башни в «Слаба против»; открыт уровень, где вид выходит без свойства, — как в `almanac.ts`.
 */
// Пластырь при «броне» Бронированной не ранит, только держит (находка аудита MASTER-0037, решение владельца 28 октября 2026, сообщение 2, п. 5)
const WARD_TOWERS: [keyof HardWalls, BacteriumKind, TowerId][] = [['slickBeam', 'slick', 'syringe'], ['armoredPierce', 'armored', 'patch'],
  // удар этих башен Бронированную не ранит, а бронебойной мутации у них нет (решение владельца 22 декабря 2026, сообщение N, п. 2.3)
  ['armoredPierce', 'armored', 'fizz'], ['armoredPierce', 'armored', 'antibiotic'], ['armoredPierce', 'armored', 'lamp'], ['armoredPierce', 'armored', 'drip']];

/** Выходит ли вид `kind` на открытых уровнях только с жёстким свойством `ward` (на открытых уровнях без вида — тоже да). */
function wardedOnOpenLevels(ward: keyof HardWalls, kind: BacteriumKind): boolean {
  for (let level = 1; level <= CONFIG.levels.count; level++) {
    if (!isLevelOpen(level) || !levelKinds(level).includes(kind)) continue;
    if (!CONFIG.levels.specs[level - 1]?.plan?.hardWalls?.[ward]) return false;
  }
  return true;
}

/** «Бьют» бактерию: таблица `almanac.ts` без башен, которые жёсткое свойство вида на открытых уровнях делает бесполезными. */
const beatenBy = (kind: BacteriumKind): TowerId[] =>
  ALMANAC_BEATEN_BY[kind].filter((tower) => isTowerOpen(tower) && !WARD_TOWERS.some(([ward, k, tw]) => k === kind && tw === tower && wardedOnOpenLevels(ward, kind)));

/** «Плохо бьют» бактерию: купленные башни, у которых этот вид стоит в «Слаба против» (решение владельца 22 декабря 2026, сообщение N, п. 2.3). */
const resistedBy = (kind: BacteriumKind): TowerId[] => TOWERS.filter((tower) => isTowerOpen(tower) && weakAgainst(tower).includes(kind));

/** «Слаба против» башни: таблица `almanac.ts` и виды, которых она на открытых уровнях не ранит из-за жёсткого свойства. */
const weakAgainst = (tower: TowerId): BacteriumKind[] => {
  const extra = WARD_TOWERS.filter(([ward, kind, tw]) => tw === tower && wardedOnOpenLevels(ward, kind)).map(([, kind]) => kind);
  return [...ALMANAC_TOWERS[tower].weak, ...extra.filter((kind) => !ALMANAC_TOWERS[tower].weak.includes(kind))].filter(met);
};

/** «Сильна против» башни: таблица `almanac.ts` без видов, которых она на открытых уровнях не ранит из-за жёсткого свойства. */
const strongAgainst = (tower: TowerId): BacteriumKind[] =>
  ALMANAC_TOWERS[tower].strong.filter((kind) => !WARD_TOWERS.some(([ward, k, tw]) => k === kind && tw === tower && wardedOnOpenLevels(ward, kind))).filter(met);

/** Значки «Бьют», «Сильна против», «Слаба против» — только купленные башни и встреченные бактерии (решение владельца 25 октября 2026, сообщение 5, п. 2.3). */
const met = (kind: BacteriumKind): boolean => wasMet(`b:${kind}`);

/** Включено ли жёсткое свойство `ward` хотя бы на одном уровне. */
const wardUsed = (ward: keyof HardWalls): boolean => CONFIG.levels.specs.some((spec) => Boolean(spec.plan?.hardWalls?.[ward]));

/** Строка о жёстком свойстве вида — одна, без чисел (решение владельца 25 октября 2026, сообщение 5, п. 2.6); свойства нет ни на одном уровне или его башня не куплена — пусто. */
function wardNote(kind: BacteriumKind): string {
  return WARD_LINES.filter(([ward, wardKind]) => wardKind === kind && wardUsed(ward))
    .map(([, , key, tower]) => (tower === null || isTowerOpen(tower) ? key : WARD_LINE_NO_TOWER[key]))
    .filter((key): key is TextKey => key !== undefined)
    .map((key) => t(key))
    .join('\n');
}

/**
 * Строка о жёстком свойстве без имени башни — пока башня не куплена (решение владельца 4 ноября 2026, сообщение 2, п. 2.3, по отзыву эксперта): у Бегуна до покупки Сиропа —
 * «Ранят только в луже…», как у Бронированной (башню не называет); после покупки — прежняя строка с Сиропом. Нет записи — до покупки строки нет.
 */
const WARD_LINE_NO_TOWER: Partial<Record<TextKey, TextKey>> = { almWardRunner: 'almWardRunnerAny' };

/**
 * Примечание под строкой босса (решение владельца 4 ноября 2026, сообщение 2, п. 2.2): последнюю фазу Гигантской колонии ранят только взрыв Шипучки и луч Шприца (`bossArea`, ward.ts);
 * показывается, только когда обе башни куплены (правило 26 октября 2026, сообщение 1, п. 2.1), без чисел.
 */
const BOSS_NOTES: Partial<Record<BossId, [keyof HardWalls, TextKey, TowerId[]]>> = { giantColony: ['bossArea', 'almBossAreaNote', ['fizz', 'syringe']] };

function bossNote(id: BossId): string {
  const entry = BOSS_NOTES[id];
  if (!entry) return '';
  const [ward, key, towers] = entry;
  return wardUsed(ward) && towers.every((tower) => isTowerOpen(tower)) ? t(key) : '';
}

/**
 * «Альманах» (решение владельца 8 октября 2026, docs/expert-plan.md, раздел 3): вместо плашек с автопаузой — один экран со списком башен и бактерий.
 * Запись: рисунок, название, одна короткая строка и значки (против кого башня сильна и слаба; какие башни бьют бактерию). Без заголовков и подписей-абзацев.
 * Открывается из главного меню и с паузы партии (тогда партия стоит под экраном и после «Назад» продолжается с паузы).
 */
/**
 * Строка Витамина: башни, на которые аура не действует, называются, только если куплены (решение владельца 28 октября 2026, сообщение 2, п. 5.3; находка аудита MASTER-0106;
 * правило 26 октября 2026, сообщение 1, п. 2.1: о некупленной башне ничего не известно). Ни одной не куплено — строка без «кроме».
 */
function vitaminLine(): string {
  const names = CONFIG.mutationCaps.auraExcluded.filter((id) => id !== 'vitamin' && isTowerOpen(id)).map((id) => t(`almExcept${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey));
  if (names.length === 0) return t('almTowerVitamin');
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${t('listAnd')} ${names[names.length - 1]}`;
  return t('almTowerVitaminExcept', { list });
}

export class AlmanacScene extends Phaser.Scene {
  private from: 'menu' | 'game' = 'menu';
  private tab: Tab = 'towers';
  private list!: Phaser.GameObjects.Container;
  private scrollY = 0;
  private maxScroll = 0;
  private tabLooks = {} as Record<Tab, { on: Phaser.GameObjects.Image; off: Phaser.GameObjects.Image }>;
  private tabRects: Record<Tab, Rect> = { towers: { x: 0, y: 0, w: 0, h: 0 }, bacteria: { x: 0, y: 0, w: 0, h: 0 }, bosses: { x: 0, y: 0, w: 0, h: 0 } };
  private backRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private rowTexts: string[] = [];
  /** Строка над списком и ряды «Бьют» и «Плохо бьют» по видам — для проверок. */
  private hint = '';
  private marks: NonNullable<ScreenInfo['marks']> = {};

  constructor() {
    super('Almanac');
  }

  init(data?: { from?: 'menu' | 'game' }): void {
    this.from = data?.from === 'game' ? 'game' : 'menu';
    this.tab = 'towers';
    this.scrollY = 0;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    // Сплошной фон: под экраном может стоять приостановленная партия
    const all: ArtBox = { x: 0, y: 0, w: W, h: H };
    artImage(this, bakeCanvasArt(this, 'almanac-bench', all, (ctx) => paintBench(ctx, W, H), 0.6), all).setDepth(-1);
    titleText(this, W / 2, 38, t('almanacTitle'), 48);
    this.backRect = addButton(this, { x: 130, y: 44, w: 190, h: 64, label: t('almBack'), fontSize: 32, look: 'calm', onTap: () => this.leave() });

    const count = (tab: Tab, ids: string[]): { n: number; m: number } => ({ n: ids.filter((id) => isOpenEntry(tab, id)).length, m: ids.length });
    this.tabRects.towers = this.addTab(W / 2 - 280, 100, 'towers', t('almTabTowers', count('towers', TOWERS)));
    this.tabRects.bacteria = this.addTab(W / 2, 100, 'bacteria', t('almTabBacteria', count('bacteria', KINDS)));
    this.tabRects.bosses = this.addTab(W / 2 + 280, 100, 'bosses', t('almTabBosses', count('bosses', BOSSES)));

    this.list = this.add.container(LIST.x, LIST.y);
    const maskShape = this.make.graphics({ x: 0, y: 0 }, false);
    maskShape.fillStyle(0xffffff, 1).fillRect(LIST.x, LIST.y, LIST.w, LIST.h);
    this.list.setMask(maskShape.createGeometryMask());

    // Прокрутка: пальцем (тянуть список) и колесом мыши
    const area = this.add.zone(LIST.x + LIST.w / 2, LIST.y + LIST.h / 2, LIST.w, LIST.h).setInteractive();
    area.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) this.scrollBy(pointer.y - pointer.prevPosition.y);
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.scrollBy(-dy));

    this.showTab('towers');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setScreenInfo(null));
    if (FPS_ENABLED) new FpsMeter(this, 'bottom');
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'almanac', buttons: { back: this.backRect, towers: this.tabRects.towers, bacteria: this.tabRects.bacteria, bosses: this.tabRects.bosses }, texts: this.rowTexts, hint: this.hint, marks: this.marks }
        : null,
    );
  }

  private addTab(x: number, y: number, tab: Tab, label: string): Rect {
    const w = 260;
    const h = 56;
    this.tabLooks[tab] = { on: capsuleImage(this, x, y, w, h, BUTTON.alt), off: capsuleImage(this, x, y, w, h, BUTTON.calm) };
    const text = this.add.text(x, y - 2, label, textStyle(28)).setOrigin(0.5);
    fitText(text, w - 30);
    this.add
      .zone(x, y, w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.showTab(tab));
    return { x, y, w, h };
  }

  private drawTabs(): void {
    for (const tab of ['towers', 'bacteria', 'bosses'] as Tab[]) {
      this.tabLooks[tab].on.setVisible(tab === this.tab);
      this.tabLooks[tab].off.setVisible(tab !== this.tab);
    }
  }

  private showTab(tab: Tab): void {
    this.tab = tab;
    this.scrollY = 0;
    this.drawTabs();
    this.list.removeAll(true);
    this.list.y = LIST.y;
    this.rowTexts = [];
    this.marks = {};
    this.hint = '';
    let y = 0;
    if (tab === 'bacteria') {
      // строка вверху вкладки: что значит серое кольцо в бою (решение владельца 22 декабря 2026, сообщение N, п. 2.4)
      this.hint = t('almRingHint');
      this.list.add(this.add.text(LIST.w / 2, HINT_H / 2, this.hint, textStyle(22, TEXT_COLORS.main, false)).setOrigin(0.5));
      y = HINT_H;
    }
    const ids: string[] = tab === 'towers' ? TOWERS : tab === 'bacteria' ? KINDS : BOSSES;
    for (const id of ids) y += this.addRow(tab, id, y);
    this.maxScroll = Math.max(0, y - LIST.h);
  }

  private scrollBy(dy: number): void {
    this.scrollY = Phaser.Math.Clamp(this.scrollY - dy, 0, this.maxScroll);
    this.list.y = LIST.y - this.scrollY;
  }

  /**
   * Ряд записи: рисунок, название, строка и примечание под ней; высота ряда — по тексту, не меньше ROW_H. Возвращает высоту ряда.
   * Закрытая запись — только «Ещё не встречалось», без имени, рисунка, роли и цены; босс — рисунок и имя, без чисел и свойств (решение владельца 25 октября 2026, сообщение 5, пп. 2.2, 2.5).
   */
  private addRow(tab: Tab, id: string, y: number): number {
    const key = cap(id);
    const open = isOpenEntry(tab, id);
    if (!open) {
      const closed = t('almBacClosed');
      this.rowTexts.push(closed);
      this.addRowPlate(y, ROW_H, ROW_LOOK.closed);
      this.list.add([this.dish(y + ROW_H / 2, DISH_LOOK.closed), this.add.text(NAME_X, y + ROW_H / 2, closed, { ...textStyle(24, TEXT_COLORS.dim, false), fontStyle: 'normal' }).setOrigin(0, 0.5)]);
      return ROW_H;
    }
    const plateAt = this.list.length; // пластина строки ложится под текст: её высота известна, когда текст готов
    let name: string;
    let line = '';
    let note = '';
    if (tab === 'towers') {
      name = t(`tower${key}` as TextKey);
      line = id === 'vitamin' ? vitaminLine() : t(`almTower${key}` as TextKey);
    } else if (tab === 'bacteria') {
      name = t(`bacName${key}` as TextKey);
      line = kindLine(id as BacteriumKind);
      note = wardNote(id as BacteriumKind);
    } else {
      // Босс: имя и короткая строка особенностей без чисел (решение владельца 26 октября 2026, сообщение 1, «Далее»)
      name = t(`boss${key}` as TextKey);
      line = t(`almBoss${key}` as TextKey);
      note = bossNote(id as BossId);
    }
    // для проверок: «Название: строка», примечание — после « | »
    this.rowTexts.push(`${line ? `${name}: ${line}` : name}${note ? ` | ${note.replace(/\n/g, ' | ')}` : ''}`);
    // Строка и примечание мелко под ней, вместе — по центру ряда
    const lineText = line ? this.add.text(LINE_X, 0, line, { ...textStyle(22, TEXT_COLORS.main, false), fontStyle: 'normal', wordWrap: { width: LINE_W } }) : null;
    if (lineText) this.list.add(lineText);
    const noteText = note ? this.add.text(LINE_X, 0, note, { ...textStyle(SMALL_FONT, TEXT_COLORS.soft, false), fontStyle: 'normal', wordWrap: { width: LINE_W } }) : null;
    if (noteText) this.list.add(noteText);
    const content = (lineText?.height ?? 0) + (noteText ? 4 + noteText.height : 0);
    const rowH = Math.max(ROW_H, Math.ceil(content) + 24);
    this.addRowPlate(y, rowH, ROW_LOOK.open, plateAt);
    const cy = y + rowH / 2;
    const top = cy - content / 2;
    lineText?.setY(top);
    noteText?.setY(top + (lineText?.height ?? 0) + 4);
    // Длинное название («Бронированная», «Гигантская колония») сжимается по ширине, чтобы не заходить на описание (оно начинается с LINE_X); мельче 21 px — переносится на вторую строку
    const nameText = this.add.text(NAME_X, cy, name, textStyle(28)).setOrigin(0, 0.5);
    fitText(nameText, LINE_X - NAME_X - 12, false);
    this.list.add(nameText);

    if (tab === 'bosses') {
      // Значок босса — вид-основа в кольце своего цвета
      const boss = CONFIG.bosses[id as BossId];
      this.list.add([this.dish(cy, { tone: DISH_LOOK.bacterium.tone, rim: boss.color }), this.bacteriumIcon(boss.base as BacteriumKind, ICON_X, cy, 29)]);
      return rowH;
    }
    if (tab === 'towers') {
      this.list.add([this.dish(cy, dyeDish(id)), this.towerIcon(ICON_X, cy, id as TowerId, 0.74)]);
      const strong = strongAgainst(id as TowerId);
      const weak = weakAgainst(id as TowerId);
      // одна строка значков — по центру записи; две — мельче, чтобы шипы и капли не выходили за её край
      const two = strong.length > 0 && weak.length > 0;
      const dy = two ? 20 : 0;
      const icons = (kinds: BacteriumKind[]): Phaser.GameObjects.Container[] => kinds.map((k) => this.bacteriumIcon(k, 0, 0, two ? 16 : MARK / 2 - 2));
      this.addMarks(MARKS_X, cy - dy, t('almStrong'), icons(strong), COLORS.merge);
      this.addMarks(MARKS_X, cy + dy, t('almWeak'), icons(weak), COLORS.loseLine);
    } else {
      this.list.add([this.dish(cy, DISH_LOOK.bacterium), this.bacteriumIcon(id as BacteriumKind, ICON_X, cy, 27)]);
      const kind = id as BacteriumKind;
      // Бронированную ранит только бронебойный удар: вместо значков — слова «все остальные»
      const allOthers = kind === 'armored' && wardedOnOpenLevels('armoredPierce', kind);
      const good = beatenBy(kind);
      const bad = allOthers ? [] : resistedBy(kind);
      const second = allOthers || bad.length > 0;
      const icons = (towers: TowerId[]): Phaser.GameObjects.Container[] => towers.map((tower) => this.towerIcon(0, 0, tower, second ? 0.5 : 0.6));
      this.addMarks(MARKS_X, second ? cy - 20 : cy, t('almBeatenBy'), icons(good), COLORS.merge);
      if (allOthers) {
        const label = this.addMarkLabel(MARKS_X, cy + 20, t('almResists'), COLORS.loseLine);
        this.list.add(this.add.text(MARKS_X + label.width + 14, cy + 20, t('almAllOthers'), textStyle(22, TEXT_COLORS.main, false)).setOrigin(0, 0.5));
      } else this.addMarks(MARKS_X, cy + 20, t('almResists'), icons(bad), COLORS.loseLine);
      this.marks[kind] = { good, bad: allOthers ? 'all' : bad };
    }
    return rowH;
  }

  private addRowPlate(y: number, rowH: number, look: { tone: number; edge: number }, at = this.list.length): void {
    this.list.addAt(plateImage(this, 0, y + 3, LIST.w, rowH - 6, 20, look.tone, look.edge), at);
  }

  /** Чашка под рисунком записи. */
  private dish(cy: number, look: { tone: number; rim: number }): Phaser.GameObjects.Image {
    const box = squareBox(DISH_R + 5);
    return artImage(this, bakeCanvasArt(this, `almanac-dish-${look.tone}-${look.rim}`, box, (ctx) => paintPetri(ctx, DISH_R, look.tone, look.rim)), box).setPosition(ICON_X, cy);
  }

  /** Подпись и ряд значков справа в строке; значки создаются без позиции и расставляются здесь. */
  private addMarks(x: number, cy: number, label: string, icons: Phaser.GameObjects.Container[], color: number): void {
    // Пустой список (у Витамина) — без подписи
    if (icons.length === 0) return;
    const text = this.addMarkLabel(x, cy, label, color);
    let ix = x + text.width + 14 + MARK / 2;
    // много значков — ставятся теснее, чтобы ряд не выходил за край строки
    const step = Math.min(MARK + 6, (LIST.w - 10 - MARK / 2 - ix) / Math.max(1, icons.length - 1));
    for (const icon of icons) {
      icon.setPosition(ix, cy);
      this.list.add(icon);
      ix += step;
    }
  }

  private addMarkLabel(x: number, cy: number, label: string, color: number): Phaser.GameObjects.Text {
    const text = this.add.text(x, cy, label, { ...textStyle(fs(18, 22), '#' + color.toString(16).padStart(6, '0'), false) }).setOrigin(0, 0.5);
    this.list.add(text);
    return text;
  }

  private towerIcon(x: number, y: number, id: TowerId, scale: number): Phaser.GameObjects.Container {
    const holder = this.add.container(x, y).setScale(scale);
    createTowerArt(this, holder, id);
    return holder;
  }

  /** Значок бактерии: тело нужного вида, вписанное в круг радиуса `radius` (по умолчанию — значок для ряда справа). */
  private bacteriumIcon(kind: BacteriumKind, x = 0, y = 0, radius = MARK / 2 - 2): Phaser.GameObjects.Container {
    // Значок — картинка нового рисунка (первый кадр: полное HP, глаза открыты)
    return this.add.container(x, y, [styleIcon(this, kind, radius)]);
  }

  private leave(): void {
    if (this.from === 'game') {
      this.scene.stop();
      this.scene.resume('Game');
    } else {
      this.scene.start('Menu');
    }
  }
}
