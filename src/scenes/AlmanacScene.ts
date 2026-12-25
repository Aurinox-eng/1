import Phaser from 'phaser';
import { ALMANAC_BEATEN_BY, ALMANAC_TOWERS } from '../almanac';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { putTower } from '../atomArt';
import { COLOR, putGlow, putMedallion, type Hue } from '../atomParts';
import { CONFIG, type BossId, type HardWalls } from '../config';
import { t, type TextKey } from '../i18n';
import type { BacteriumKind } from '../objects/Bacterium';
import { styleIcon } from '../objects/styleArt';
import { createTowerArt, medicineArt, type TowerId } from '../objects/Tower';
import { isLevelOpen, wasMet } from '../meta';
import { isTowerOpen, levelKinds } from '../progress';
import { addButton, setScreenInfo, textStyle, type Rect, type ScreenInfo } from '../screens';
import { COLORS, SMALL_FONT, TEXT_COLORS, fitText, fs } from '../theme';
import { pageTitle, Sky } from '../ui/atomUi';
import { buttonImage, rowImage } from '../ui/skin';

const { width: W, height: H } = CONFIG.screen;

/** Область списка: слева направо на всю ширину, сверху вниз от полосы вкладок до низа экрана, пикселей. */
const LIST = { x: 40, y: 138, w: W - 80, h: H - 138 - 16 };
const ROW_H = 100;
const ICON_X = 62;
/** Медальон под рисунком записи: радиус и радиус бактерии в нём. */
const MEDAL_R = 30;
const MEDAL_ICON_R = 19;
const NAME_X = 124;
const LINE_X = 330;
const LINE_W = 470;
/** Ширина строки босса: справа у него нет значков, поэтому строка идёт до края ряда. */
const BOSS_LINE_W = 820;
const MARKS_X = 830;
/** Место значка в ряду «Сильна против», «Боится», пикселей; две строки значков — на столько выше и ниже середины ряда (вниз меньше: у значков есть свисающие части). */
const MARK = 40;
const MARK_LINES = [-23, 19];
/** Высота строки о сером кольце над списком бактерий. */
const HINT_H = 40;

type Tab = 'towers' | 'bacteria' | 'bosses';

const TOWERS = Object.keys(CONFIG.towers) as TowerId[];
const KINDS = Object.keys(CONFIG.types) as BacteriumKind[];
const BOSSES = Object.keys(CONFIG.bosses) as BossId[];

/** Стекло медальона под бактерией — цвет ночного неба: тело любого цвета на нём видно. */
const NIGHT_GLASS: Hue = ['#cfe0ff', '#33497a', '#0a1128'];
/** Стекло медальона босса — оттенки его цвета. */
const glassOf = (color: number): Hue => {
  const mix = (to: number, k: number): string => {
    const { r, g, b } = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.IntegerToColor(color), Phaser.Display.Color.IntegerToColor(to), 1, k);
    return Phaser.Display.Color.RGBToString(Math.round(r), Math.round(g), Math.round(b));
  };
  return [mix(0xffffff, 0.6), mix(0xffffff, 0.1), mix(0x04060c, 0.4)];
};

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
  slick: [['syrup', 'almSlickSyrup']],
  stealth: [['lamp', 'almStealthLamp']],
};

/** Башни, которые на вид не действуют: купленные называются одной фразой, «Холод и Пластырь его не берут». */
const KIND_IMMUNE: Partial<Record<BacteriumKind, TowerId[]>> = {
  slick: ['frost', 'patch'],
  giant: ['frost'],
  leaper: ['syrup', 'patch'],
};

/** Перечень имён для фразы: «А», «А и Б», «А, Б и В». */
const joinNames = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${t('listAnd')} ${names[names.length - 1]}`);

function immuneLine(kind: BacteriumKind): string {
  const names = (KIND_IMMUNE[kind] ?? []).filter((tower) => isTowerOpen(tower)).map((tower) => t(`tower${cap(tower)}` as TextKey));
  return names.length === 0 ? '' : t(names.length === 1 ? 'almImmOne' : 'almImmMany', { list: joinNames(names) });
}

/** Описание вида: что он делает и шутка (решение владельца 24 декабря 2026), затем предложения о купленных башнях. */
function kindLine(kind: BacteriumKind): string {
  const parts = [t(`almBac${cap(kind)}` as TextKey), ...(KIND_TOWER_PARTS[kind] ?? []).filter(([tower]) => isTowerOpen(tower)).map(([, key]) => t(key)), immuneLine(kind)];
  return parts.filter((part) => part.length > 0).join(' ');
}

/**
 * Башня, которую жёсткое свойство вида делает бесполезной против него (решение владельца 22 октября 2026, сообщение 4, п. 2.1): луч Шприца проходит слизня насквозь.
 * Пока на открытых уровнях этот вид выходит только со свойством, башни нет в «Боится» у вида, а вид стоит у башни в «Слаба против»; открыт уровень, где вид выходит без свойства, — как в `almanac.ts`.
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

/** Ряд «Боится» у бактерии: таблица `almanac.ts` без башен, которые жёсткое свойство вида на открытых уровнях делает бесполезными. */
const beatenBy = (kind: BacteriumKind): TowerId[] =>
  ALMANAC_BEATEN_BY[kind].filter((tower) => isTowerOpen(tower) && !WARD_TOWERS.some(([ward, k, tw]) => k === kind && tw === tower && wardedOnOpenLevels(ward, kind)));

/** Ряд «Не боится» у бактерии: купленные башни, у которых этот вид стоит в «Слаба против» (решение владельца 22 декабря 2026, сообщение N, п. 2.3). */
const resistedBy = (kind: BacteriumKind): TowerId[] => TOWERS.filter((tower) => isTowerOpen(tower) && weakAgainst(tower).includes(kind));

/** «Слаба против» башни: таблица `almanac.ts` и виды, которых она на открытых уровнях не ранит из-за жёсткого свойства. */
const weakAgainst = (tower: TowerId): BacteriumKind[] => {
  const extra = WARD_TOWERS.filter(([ward, kind, tw]) => tw === tower && wardedOnOpenLevels(ward, kind)).map(([, kind]) => kind);
  return [...ALMANAC_TOWERS[tower].weak, ...extra.filter((kind) => !ALMANAC_TOWERS[tower].weak.includes(kind))].filter(met);
};

/** «Сильна против» башни: таблица `almanac.ts` без видов, которых она на открытых уровнях не ранит из-за жёсткого свойства. */
const strongAgainst = (tower: TowerId): BacteriumKind[] =>
  ALMANAC_TOWERS[tower].strong.filter((kind) => !WARD_TOWERS.some(([ward, k, tw]) => k === kind && tw === tower && wardedOnOpenLevels(ward, kind))).filter(met);

/** Значки «Боится», «Сильна против», «Слаба против» — только купленные башни и встреченные бактерии (решение владельца 25 октября 2026, сообщение 5, п. 2.3). */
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

/** Боссы последних волн, у которых последнюю фазу ранят только взрыв Шипучки и луч Шприца (`hardWalls.bossArea`, ward.ts). */
const AREA_BOSSES: ReadonlySet<BossId> = new Set(CONFIG.levels.specs.flatMap(({ plan }) => {
  const boss = plan?.waves[plan.waves.length - 1]?.boss;
  return boss && plan?.hardWalls?.bossArea ? [boss] : [];
}));

/** Примечание под строкой босса: показывается, только когда обе башни куплены (правило 26 октября 2026, сообщение 1, п. 2.1), без чисел. */
const bossNote = (id: BossId): string => (AREA_BOSSES.has(id) && isTowerOpen('fizz') && isTowerOpen('syringe') ? t('almBossAreaNote') : '');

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
  return names.length === 0 ? t('almTowerVitamin') : t('almTowerVitaminExcept', { list: joinNames(names) });
}

export class AlmanacScene extends Phaser.Scene {
  private from: 'menu' | 'game' = 'menu';
  private sky!: Sky;
  private tab: Tab = 'towers';
  private list!: Phaser.GameObjects.Container;
  private scrollY = 0;
  private maxScroll = 0;
  /** Вкладка: картинка выбранной и остальных. */
  private tabArt: Partial<Record<Tab, { on: Phaser.GameObjects.Image; off: Phaser.GameObjects.Image }>> = {};
  private tabRects: Record<Tab, Rect> = { towers: { x: 0, y: 0, w: 0, h: 0 }, bacteria: { x: 0, y: 0, w: 0, h: 0 }, bosses: { x: 0, y: 0, w: 0, h: 0 } };
  private backRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private rowTexts: string[] = [];
  /** Строка над списком и ряды «Боится» и «Не боится» по видам — для проверок. */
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
    this.cameras.main.setBackgroundColor(COLOR.night);
    // Небо закрывает весь экран: под ним может стоять приостановленная партия
    this.sky = new Sky(this);
    pageTitle(this, W / 2, 38, t('almanacTitle'), 42);
    this.backRect = addButton(this, { x: 122, y: 40, w: 164, h: 58, label: t('almBack'), fontSize: 28, tone: 'calm', onTap: () => this.leave() });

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
    setScreenInfo(() =>
      this.scene.isActive()
        ? { scene: 'almanac', buttons: { back: this.backRect, towers: this.tabRects.towers, bacteria: this.tabRects.bacteria, bosses: this.tabRects.bosses }, texts: this.rowTexts, hint: this.hint, marks: this.marks }
        : null,
    );
  }

  update(): void {
    this.sky.move({ x: 0, y: 0 }, 1);
  }

  private addTab(x: number, y: number, tab: Tab, label: string): Rect {
    const w = 260;
    const h = 56;
    this.tabArt[tab] = { on: buttonImage(this, { x, y, w, h }, 'main'), off: buttonImage(this, { x, y, w, h }, 'calm') };
    const text = this.add.text(x, y, label, textStyle(28)).setOrigin(0.5);
    fitText(text, w - 28);
    this.add
      .zone(x, y, w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.showTab(tab));
    return { x, y, w, h };
  }

  private drawTabs(): void {
    for (const [tab, art] of Object.entries(this.tabArt)) {
      art.on.setVisible(tab === this.tab);
      art.off.setVisible(tab !== this.tab);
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
      this.addPlate(y, ROW_H, false);
      const closed = t('almBacClosed');
      this.list.add(this.emptyMedal(y + ROW_H / 2));
      this.rowTexts.push(closed);
      this.list.add(this.add.text(NAME_X, y + ROW_H / 2, closed, { ...textStyle(24, TEXT_COLORS.soft, false), fontStyle: 'normal' }).setOrigin(0, 0.5));
      return ROW_H;
    }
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
    const lineW = tab === 'bosses' ? BOSS_LINE_W : LINE_W;
    const lineText = line ? this.addLines(line, 22, TEXT_COLORS.main, lineW) : null;
    const noteText = note ? this.addLines(note, SMALL_FONT, TEXT_COLORS.soft, lineW) : null;
    const content = (lineText?.height ?? 0) + (noteText ? 4 + noteText.height : 0);
    const rowH = Math.max(ROW_H, Math.ceil(content) + 24);
    this.addPlate(y, rowH, true);
    const cy = y + rowH / 2;
    const top = cy - content / 2;
    lineText?.setY(top);
    noteText?.setY(top + (lineText?.height ?? 0) + 4);
    // Длинное название («Бронированная», «Гигантская колония») сжимается по ширине, чтобы не заходить на описание (оно начинается с LINE_X); мельче 21 px — переносится на вторую строку
    const nameText = this.add.text(NAME_X, cy, name, textStyle(28)).setOrigin(0, 0.5);
    fitText(nameText, LINE_X - NAME_X - 12, false);
    this.list.add(nameText);

    if (tab === 'bosses') {
      // Значок босса — вид-основа под стеклом своего цвета
      const boss = CONFIG.bosses[id as BossId];
      this.list.add([this.medal(cy, id, glassOf(boss.color)), this.bacteriumIcon(boss.base as BacteriumKind, ICON_X, cy, MEDAL_ICON_R)]);
      return rowH;
    }
    if (tab === 'towers') {
      this.list.add(this.towerMedal(cy, id as TowerId));
      this.addMarks(cy, [
        { label: t('almStrong'), color: COLORS.merge, icons: strongAgainst(id as TowerId).map((k) => this.bacteriumIcon(k)) },
        { label: t('almWeak'), color: COLORS.loseLine, icons: weakAgainst(id as TowerId).map((k) => this.bacteriumIcon(k)) },
      ]);
    } else {
      this.list.add([this.medal(cy, 'bacteria', NIGHT_GLASS), this.bacteriumIcon(id as BacteriumKind, ICON_X, cy, MEDAL_ICON_R)]);
      const kind = id as BacteriumKind;
      // Бронированную ранит только бронебойный удар: вместо значков — слова «всех остальных»
      const allOthers = kind === 'armored' && wardedOnOpenLevels('armoredPierce', kind);
      const good = beatenBy(kind);
      const bad = allOthers ? [] : resistedBy(kind);
      const icons = (towers: TowerId[]): Phaser.GameObjects.Container[] => towers.map((tower) => this.towerIcon(0, 0, tower, 0.5));
      this.addMarks(cy, [
        { label: t('almBeatenBy'), color: COLORS.merge, icons: icons(good) },
        { label: t('almResists'), color: COLORS.loseLine, icons: icons(bad), ...(allOthers ? { text: t('almAllOthers') } : {}) },
      ]);
      this.marks[kind] = { good, bad: allOthers ? 'all' : bad };
    }
    return rowH;
  }

  /** Текст записи не шире `width`. Переносится по наименьшей ширине, при которой строк столько же: последняя строка не остаётся из одного слова. */
  private addLines(line: string, size: number, color: string, width: number): Phaser.GameObjects.Text {
    const text = this.add.text(LINE_X, 0, line, { ...textStyle(size, color, false), fontStyle: 'normal' });
    const count = (w: number): number => text.basicWordWrap(line, text.context, w).split('\n').length;
    const lines = count(width);
    let w = width;
    while (lines > 1 && w > width / 2 && count(w - 10) === lines) w -= 10;
    text.setWordWrapWidth(w);
    this.list.add(text);
    return text;
  }

  /** Пластина ряда — под всем его содержимым; закрытая запись — тусклая. */
  private addPlate(y: number, h: number, open: boolean): void {
    this.list.addAt(rowImage(this, LIST.w - 14, h - 8, open).setPosition(LIST.w / 2, y + h / 2), 0);
  }

  /** Медальон башни — тот же, что в древе. */
  private towerMedal(cy: number, id: TowerId): Phaser.GameObjects.Image {
    const box = squareBox(MEDAL_R * 1.5);
    return artImage(this, bakeCanvasArt(this, `alm-medal-${id}`, box, (c) => putTower(c, 0, 0, MEDAL_R, 1, 'bought', id, medicineArt(this, id)), 1), box).setPosition(ICON_X, cy);
  }

  /** Тусклый медальон без рисунка — у закрытой записи. */
  private emptyMedal(cy: number): Phaser.GameObjects.Image {
    const box = squareBox(MEDAL_R * 1.5);
    return artImage(this, bakeCanvasArt(this, 'alm-medal-closed', box, (c) => putMedallion(c, 0, 0, MEDAL_R, 1, 'idle', NIGHT_GLASS, 'alm-closed', () => undefined), 1), box).setPosition(ICON_X, cy).setAlpha(0.5);
  }

  /** Медальон в свете своего цвета: бактерия ставится поверх стекла. */
  private medal(cy: number, id: string, glass: Hue): Phaser.GameObjects.Image {
    const box = squareBox(MEDAL_R * 1.5);
    const key = bakeCanvasArt(this, `alm-medal-${id}`, box, (c) => {
      putGlow(c, 0, 0, MEDAL_R, 1, glass[1], 1.5, 0.9);
      putMedallion(c, 0, 0, MEDAL_R, 1, 'bought', glass, `alm-${id}`, () => undefined);
    }, 1);
    return artImage(this, key, box).setPosition(ICON_X, cy);
  }

  /**
   * Строки «подпись и значки» справа в ряду: две — одна под другой, единственная — по середине; пустая (у Витамина) не выводится.
   * Значки обеих строк начинаются с одной вертикали. Они создаются без позиции и расставляются здесь.
   */
  private addMarks(cy: number, rows: { label: string; color: number; icons: Phaser.GameObjects.Container[]; text?: string }[]): void {
    const shown = rows.filter((row) => row.icons.length > 0 || row.text);
    const lineY = (i: number): number => cy + (shown.length > 1 ? MARK_LINES[i]! : 0);
    const labels = shown.map((row, i) => this.add.text(MARKS_X, lineY(i), row.label, textStyle(fs(18, 22), '#' + row.color.toString(16).padStart(6, '0'), false)).setOrigin(0, 0.5));
    this.list.add(labels);
    const from = MARKS_X + Math.max(0, ...labels.map((label) => label.width)) + 14;
    for (const [i, { icons, text }] of shown.entries()) {
      if (text) this.list.add(this.add.text(from, lineY(i), text, textStyle(22, TEXT_COLORS.main, false)).setOrigin(0, 0.5));
      // много значков — ставятся теснее, чтобы ряд не выходил за край строки
      const x0 = from + MARK / 2;
      const step = Math.min(MARK + 6, (LIST.w - 30 - MARK / 2 - x0) / Math.max(1, icons.length - 1));
      // шесть значков у Пластыря налезали бы друг на друга: тесный ряд рисуется чуть мельче
      const shrink = Phaser.Math.Clamp(step / (MARK - 4), 0.8, 1);
      for (const [k, icon] of icons.entries()) this.list.add(icon.setScale(icon.scale * shrink).setPosition(x0 + k * step, lineY(i)));
    }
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
