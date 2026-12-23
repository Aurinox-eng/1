import Phaser from 'phaser';
import { CONFIG, type UpgradeEffect } from '../config';
import { QA_MODE } from '../debug';
import { exposeMetaDebug, buyNode, canBuy, dnaAtCap, isBranchOpen, isLevelBeaten, isLevelOpen, isNodeOpen, isRingOpen, markSeen, towerGateOpen, metaDna, metaLevel, networkRefund, nextNodeOf, nextPrice, nodeAvailable, nodeBought, nodeVisible, requirementMet, requirementOf, resetNetwork, towerNodeId, wasMet, type MetaScreenInfo } from '../meta';
import { artDensity, artImage, bakeCanvasArt, setArt, squareBox, type ArtBox } from '../art';
import { createTowerArt, type TowerId } from '../objects/Tower';
import { dyeCss } from '../dyes';
import { CARD_DISH, cellBox, GLOW_BOX, GLOW_R, ORBIT, paintBloodCells, paintBurst, paintCardHead, paintCell, paintCore, paintGlow, paintOrbit, paintPick, paintPlasma, paintSide, paintVessels, PICK_BOX, PICK_R, signImage, type CellDot, type CellLink, type CellView, type NodeLook, type NodeSign, type Vessel } from '../treeArt';
import { COLONY, layoutColony, type ColonyCell } from '../treeColony';
import { CORE, NET, nodeKey, type Placed } from '../treeNet';
import { num, t, type TextKey } from '../i18n';
import { purchaseResult } from '../purchaseEffect';
import { maxLevel, UPGRADE_IDS, type UpgradeId } from '../save';
import { sfx } from '../sound';
import { music } from '../music';
import { currentLevel, favoriteBranch } from '../progress';
import { FPS_ENABLED, FpsMeter } from '../perf';
import { setScreenInfo } from '../screens';
import { settings } from '../settings';
import { COLORS, FONT, MIN_FONT, TEXT_COLORS, fs } from '../theme';
import { BUTTON, capsuleImage, plateImage } from '../ui/skin';

const { width: W } = CONFIG.screen;

/**
 * Раскладка (экран игры 1280×720): слева на всю высоту — окно древа (двигается пальцем и мышью, масштаб — щипком и колесом), справа — колонка: заголовок, очки ДНК, карточка выбранного узла,
 * «Играть», «В меню» и сброс. Окно на всю высоту: на телефоне высоты экрана не хватает больше всего.
 */
const VIEW = { x: 0, y: 0, w: 890, h: 720 };
const SIDE = { x: 890, w: W - 890 };
const MID = SIDE.x + SIDE.w / 2;
const DETAIL = { x: 906, y: 94, w: 358, h: 436 };
const BUY = { w: 326, h: 66 };
const BUY_CENTER = { x: MID, y: DETAIL.y + DETAIL.h - 18 - BUY.h / 2 };
const BUY_TOP = BUY_CENTER.y - BUY.h / 2;
/** Условие узла в карточке: не выше этого; ниже — если над ним стоит строка итога башни. */
const NEED_Y = DETAIL.y + 262;
/** Зазор между строками карточки. */
const ROW_GAP = 8;
/** Плашки «сейчас → станет»: высота и шрифт чисел, пикселей. */
const CHANGE_H = 58;
const NOW_PX = 28;
const NEXT_PX = 32;
const PLAY = { x: MID, y: 580, w: 358, h: 78 };
const MENU = { x: 990, y: 665, w: 168, h: 66 };
/** Кнопка сброса сети (бесплатный сброс между попытками; решение владельца 26 октября 2026, сообщение 3, п. 4.2; с надписью — сообщение 6, п. 3): вне окна сети — узлы под ней не закрываются (сообщение 1 от 28 октября 2026, п. 5). */
const RESPEC = { x: 1175, y: 665, w: 178, h: 66 };
/** Касание, сдвинувшееся не дальше этого, — тап (выбор узла), иначе — перетаскивание сети, пикселей экрана. */
const TAP_MAX_MOVE = CONFIG.camera.tapMaxMovePx; // как у карты: порог в пикселях игры, на маленьком экране не сжимается до 6 px (находка аудита MASTER-0088)
/** Масштаб сети: пределы и подписи — не мельче этого (решение владельца 26 октября 2026, сообщение 1, п. 6.2–6.3). */
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2.2;
const LABEL_MIN_ZOOM = 0.62;
/** Самый мелкий начальный масштаб, при котором показывается всё видимое древо: дальше отдаляет сам игрок. */
const START_ZOOM_LEAST = 0.82;
/** Размер подписи узла, названий клеток и ядра, «★» рекомендации, пикселей мира (на экране — не мельче 21 px: при отдалении они увеличиваются, `layoutLabels`). */
const LABEL_PX = 21;
const TITLE_PX = 27;
const STAR_PX = 30;
/** Границы в пикселях от ядра: слева, сверху, справа, снизу. */
interface Edges {
  l: number;
  t: number;
  r: number;
  b: number;
}
const LAYOUT = layoutColony();
const RINGS = Math.max(...NET.chains.map((c) => c.ring));
/** Появление нового кольца после победы, мс (не дольше 1,5 с — решение владельца 22 декабря 2026, сообщение N, п. 5.2), и с какой доли размера оно вырастает. */
const RING_APPEAR_MS = 1200;
const RING_APPEAR_FROM = 0.8;
/** Рамка сосудов между клетками (весь мир древа) и плотность их картинки. */
const VESSEL_BOX: ArtBox = { x: -850, y: -690, w: 1660, h: 1430 };
const VESSEL_DENSITY = 0.7;
/** Плотность картинок клеток: при начальном масштабе чёткие, памяти вдвое меньше, чем при плотности башен. */
const CELL_DENSITY = 1.3;
/** Слои кровяных телец: размер, число и радиусы, доля сдвига и прозрачность. */
const DEPTHS = [
  { key: 'tree-blood-far', w: 1500, h: 1200, seed: 11, n: 34, r: [26, 60], tone: '#7c2036', k: 0.25, alpha: 0.55 },
  { key: 'tree-blood-near', w: 1900, h: 1500, seed: 29, n: 13, r: [70, 130], tone: '#a02c42', k: 0.55, alpha: 0.34 },
] as const;
/** Цвета трёх орбит ядра. */
const ORBIT_TINTS = ['#ffd84d', '#ff9f6b', '#8fe6ff'];
/** Масштаб рисунка башни в медальоне клетки и в карточке. */
const HUB_ART = 0.62;
const CARD_ART = 0.74;

/** Строка итога башни шире карточки: числа уходят на свою строку целиком («ширина луча Шприца» и «28 → 32 px»). */
const RESULT_W = DETAIL.w - 30;
const breakResult = (text: string, label: Phaser.GameObjects.Text): string =>
  text
    .split('\n')
    .map((line) => (label.context.measureText(line).width > RESULT_W ? line.replace(/ (\S+ → .*)$/, '\n$1') : line))
    .join('\n');

/** Ключ названия улучшения: `upg` + id с заглавной буквы (`lives` → `upgLives`). */
const nameKey = (id: UpgradeId): TextKey => `upg${id[0].toUpperCase()}${id.slice(1)}` as TextKey;
/** Ключ описания по действию улучшения (`UpgradeEffect`): у 6а — `upgLivesDesc` и т. д., у остальных — `upgDesc` + действие с заглавной буквы. */
const DESC_KEY: Partial<Record<UpgradeEffect, TextKey>> = { lives: 'upgLivesDesc', coins: 'upgCoinsDesc', damage: 'upgDamageDesc', reward: 'upgRewardDesc' };
const descKey = (effect: UpgradeEffect): TextKey => DESC_KEY[effect] ?? (`upgDesc${effect[0].toUpperCase()}${effect.slice(1)}` as TextKey);

/** Узлы, которые не прибавляют число, а открывают башню или меняют поведение: у них в карточке — одна строка описания (`upgInfo…`). */
const INFO_EFFECTS: ReadonlySet<UpgradeEffect> = new Set(['tower', 'key', 'fever', 'autoWave']);

/** Строка описания узла-«включателя»: башня — «Открывает башню …», остальные — своя строка (`upgInfo` + id с заглавной буквы). */
function infoText(id: UpgradeId): string {
  const spec = CONFIG.meta.upgrades[id];
  if (spec.effect === 'tower') return t('upgInfoTower', { name: t(nameKey(id)) });
  return t(`upgInfo${id[0].toUpperCase()}${id.slice(1)}` as TextKey);
}

/** Что даёт улучшение на уровне level (суммарно): числом (жизни, монеты, щит, пиксели), процентами (урон, награда, цена, пауза, радиус, время лужи, возврат); у узлов-«включателей» — строка описания. */
function effectText(id: UpgradeId, level: number): string {
  const spec = CONFIG.meta.upgrades[id];
  if (INFO_EFFECTS.has(spec.effect)) return infoText(id);
  const total = spec.perLevel * level;
  let value: number;
  switch (spec.effect) {
    case 'sellRefund':
      value = Math.round((CONFIG.economy.sellRefund + total) * 100);
      break;
    case 'cooldown':
      // «стреляет чаще: в k раза» (таблица п. 3.3, принята владельцем 26 октября 2026): пауза ×(1 + total) — стрельба чаще в 1 / (1 + total) раза, с двумя знаками
      value = Math.round(100 / (1 + total)) / 100;
      break;
    case 'damage': case 'towerDamage': case 'reward': case 'price': case 'range': case 'puddleSec': case 'auraBoost': case 'freezeTime': case 'link':
      value = Math.round(Math.abs(total) * 100);
      break;
    default:
      value = total;
  }
  // нестреляющие башни: «действует дальше» (Витамин, Холод, Пластырь) и «срабатывает чаще» (Холод, Пластырь) — находки аудита MASTER-0104, 0105, решение владельца 28 октября 2026, сообщение 2, п. 5
  // Пробиотик: Сила — монеты за волну, Дальность — радиус соседства; Капельница: Дальность — радиус капли (docs/stage-7-plan.md, п. 9.3)
  if (spec.branch === 'probiotic' && spec.effect === 'towerDamage') return t('upgDescIncome', { n: num(value) });
  if (spec.branch === 'probiotic' && spec.effect === 'range') return t('upgDescNeighbor', { n: num(value) });
  if (spec.branch === 'drip' && spec.effect === 'range') return t('upgDescDripRange', { n: num(value) });
  // Вакцина: Сила — урон по меченым, Дальность — радиус метки; Сорбент: Сила — сколько стоят стянутые, Дальность — радиус тяги
  if (spec.branch === 'vaccine' && spec.effect === 'towerDamage') return t('upgDescMark', { n: num(value) });
  if (spec.branch === 'vaccine' && spec.effect === 'range') return t('upgDescMarkRange', { n: num(value) });
  if (spec.branch === 'sorbent' && spec.effect === 'towerDamage') return t('upgDescPull', { n: num(value) });
  if (spec.branch === 'sorbent' && spec.effect === 'range') return t('upgDescPullRange', { n: num(value) });
  if (spec.effect === 'range' && NON_SHOOTING.has(spec.branch)) return t('upgDescRangeReach', { n: num(value) });
  if (spec.effect === 'cooldown' && (spec.branch === 'frost' || spec.branch === 'patch' || spec.branch === 'serum' || spec.branch === 'spray' || spec.branch === 'vaccine' || spec.branch === 'sorbent')) return t('upgDescCooldownActs', { n: num(value) });
  // Сила Сыворотки — удержание антителами, Сила Спрея — отброс (docs/stage-7-plan.md, п. 9.3)
  if (spec.effect === 'towerDamage' && spec.branch === 'serum') return t('upgDescHold', { n: num(value) });
  if (spec.effect === 'towerDamage' && spec.branch === 'spray') return t('upgDescKnock', { n: num(value) });
  return t(descKey(spec.effect), { n: num(value) });
}

/** Ветки башен, которые не стреляют. */
const NON_SHOOTING: ReadonlySet<string> = new Set(['vitamin', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'vaccine', 'sorbent']);

/** Описание улучшения на уровне level, разобранное на подпись («урон всех башен») и значение («+80 %»): все описания записаны как «подпись: значение», делим по первому «: ». */
function effectParts(id: UpgradeId, level: number): { label: string; value: string } {
  const text = effectText(id, level);
  const i = text.indexOf(': ');
  return i < 0 ? { label: '', value: text } : { label: text.slice(0, i), value: text.slice(i + 2) };
}

/** Первый не купленный уровень улучшения, который подходит под условие; null — такого нет. */
function firstUnbought(id: UpgradeId, fits: (key: string) => boolean = () => true): string | null {
  for (let L = 1; L <= maxLevel(id); L++) {
    const key = nodeKey(id, L);
    if (!nodeBought(key) && fits(key)) return key;
  }
  return null;
}

/**
 * Узел сети, которым на экране представлено улучшение: следующий, который можно взять, иначе первый видимый не купленный, иначе последний купленный
 * (дальше узлы ещё скрыты); у улучшения без видимых узлов — первый (только для выбора по id в проверках, на экране его нет).
 */
function representative(id: UpgradeId): string {
  const next = nextNodeOf(id);
  if (next && nodeVisible(next)) return next;
  const seen = firstUnbought(id, nodeVisible);
  if (seen) return seen;
  for (let L = maxLevel(id); L >= 1; L--) if (nodeBought(nodeKey(id, L))) return nodeKey(id, L);
  return nodeKey(id, 1);
}

/**
 * Узлы с меткой «★ рекомендуем» (решение владельца 15 октября 2026, docs/tester-feedback-plan-2026-10-15.md, пункт 8): «Сильное вещество», пока оно ниже 3-го уровня,
 * и «Сила» той башни, которую игрок больше всего ставил в последней партии, пока она не куплена до наибольшего уровня. Метка стоит только на видимом узле, который ещё не куплен.
 */
function recommendedIds(): UpgradeId[] {
  const ids: UpgradeId[] = [];
  if (metaLevel('damage') < 3) ids.push('damage');
  const branch = favoriteBranch();
  const root = branch === null ? undefined : UPGRADE_IDS.find((id) => id === `${branch}Power`);
  if (root !== undefined && metaLevel(root) < maxLevel(root)) ids.push(root);
  return ids.filter((id) => {
    const key = representative(id);
    return nodeVisible(key) && !nodeBought(key);
  });
}

/** Значок узла по действию улучшения. */
const SIGNS: Partial<Record<UpgradeEffect, NodeSign>> = {
  lives: 'heart', coins: 'coin', reward: 'bug', shield: 'shield', sellRefund: 'recycle', waveCoins: 'wave', harvest: 'wave',
  cooldown: 'rate', range: 'range', beamWidth: 'range', price: 'cheap', link: 'link', key: 'gem', fever: 'fever', autoWave: 'auto',
};
const signOf = (id: string): NodeSign => SIGNS[CONFIG.meta.upgrades[id].effect] ?? 'power';

/** Клетка улучшения: ветка башни, организм или защита (с умениями); узел башни — в клетке своей башни. */
const cellOfUpgrade = (id: UpgradeId): string => LAYOUT.cellOf.get(nodeKey(id, 1)) ?? 'body';
/** Название башни клетки (у Таблетки своего узла нет: она открыта с начала). */
const towerTitle = (cell: ColonyCell): string => (cell.hub ? t(nameKey(NET.nodes.get(cell.hub)!.upgrade)) : t('towerPill'));

/** Рёбра сети «по орбите» — тонкие перемычки между соседними клетками, остальные связи между клетками — ветки. */
const pairOf = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
const ORBIT_PAIRS: ReadonlySet<string> = new Set(NET.orbit.map(([a, b]) => pairOf(a, b)));

/** Нарисованная клетка. */
interface CellArt {
  /** Картинка; null — клетка ещё не нарисована. */
  image: Phaser.GameObjects.Image | null;
  /** Прежний вид под появляющимся кольцом — только на время появления. */
  old: Phaser.GameObjects.Image | null;
  /** Рисунок башни в медальоне. */
  hub: Phaser.GameObjects.Container | null;
  /** Что должно быть на картинке; `sign` — то же строкой (узлы и их состояния), `drawn` — что нарисовано: совпало — не перерисовывается. */
  view: CellView;
  sign: string;
  drawn: string;
  box: ArtBox;
}

/** Подпись на экране древа: название клетки или узла. */
interface MapLabel {
  text: Phaser.GameObjects.Text;
  ring: number;
  px: number;
  /** Клетка подписи (у ядра нет). */
  sector: string | null;
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Куда отодвигать увеличенную подпись (от своего узла). */
  dx: number;
  dy: number;
  /** Нашлось ли подписи место при нынешнем масштабе. */
  placed: boolean;
}

/**
 * Экран «Улучшения» — древо «Колония»: в центре ядро «Сильное вещество» с орбитами, вокруг — клетки организма, защиты и башен, у каждой своя фигура (`src/treeColony.ts`, рисунки — `src/treeArt.ts`).
 * Устройство сети прежнее (решения владельца 26 октября 2026, сообщения 2–4): узел можно взять, только если он соседний со взятым и его кольцо открыто. Древо открывается постепенно
 * (решение владельца 22 декабря 2026, сообщение N, п. 5): нарисованы и отвечают на тап только видимые узлы (`nodeVisible`), клетка растёт вместе с ними. Купленные узлы — в цвете клетки
 * с золотым ободом, те, на которые хватает ДНК, — с зелёным свечением. Тап по узлу выбирает его, справа — карточка и покупка. Древо двигается пальцем и мышью, масштаб — колесом и щипком.
 */
export class UpgradesScene extends Phaser.Scene {
  private selected: UpgradeId = UPGRADE_IDS[0];
  /** Выбранный узел сети (`id#L`). */
  private selectedKey = '';
  private world!: Phaser.GameObjects.Container;
  /** Слои кровяных телец: сдвигаются медленнее колонии, `k` — доля её сдвига. */
  private depths: { layer: Phaser.GameObjects.Container; k: number }[] = [];
  private vessels!: Phaser.GameObjects.Image;
  private vesselSign = '';
  private cellLayer!: Phaser.GameObjects.Container;
  private hubLayer!: Phaser.GameObjects.Container;
  private cells = new Map<string, CellArt>();
  /** Зелёное свечение узлов, на которые хватает ДНК (картинки переиспользуются), и кольцо выбранного узла. */
  private glowLayer!: Phaser.GameObjects.Container;
  private glows: Phaser.GameObjects.Image[] = [];
  private pick!: Phaser.GameObjects.Image;
  private labelLayer!: Phaser.GameObjects.Container;
  private stars: Phaser.GameObjects.Text[] = [];
  /** Видимые узлы сети; пересчитываются после покупки и сброса. */
  private visible = new Set<string>();
  /** Узлы с меткой «★ рекомендуем». */
  private starKeys: string[] = [];
  /** Кольца, открытые победой и ещё не показанные на этом экране: их узлы появляются анимацией; доля появления 0–1. */
  private fresh = new Set<number>();
  private appear = { k: 1 };
  /** Подписи (создаются один раз) и те, что стоят на экране: центр в мире сети и размер при масштабе 1 (пикселей мира). */
  private labelTexts = new Map<string, Phaser.GameObjects.Text>();
  private labels: MapLabel[] = [];
  /** Узлы, медальоны и ядро (прямоугольники в мире сети): подпись, увеличенная до 21 px на экране, на них не налезает. */
  private nodeBoxes: Phaser.Geom.Rectangle[] = [];
  /** Масштаб, при котором подписи разложены последний раз (раскладка — только при смене масштаба, не при сдвиге). */
  private labelsZoom = -1;
  private zoom = 1;
  private pan = { x: 0, y: 0 };
  private balance!: Phaser.GameObjects.Text;
  private balanceIcon!: Phaser.GameObjects.Image;
  private cardHead: Phaser.GameObjects.Image | null = null;
  private cardArt: Phaser.GameObjects.Container | null = null;
  /** Чья голова у карточки сейчас: клетка и значок. */
  private cardSign = '';
  private pips!: Phaser.GameObjects.Graphics;
  private detailName!: Phaser.GameObjects.Text;
  private detailLevel!: Phaser.GameObjects.Text;
  private detailEffect!: Phaser.GameObjects.Text;
  /** «Сейчас → станет»: две плашки с числами; `effectLine` — то же строкой, для проверок. */
  private change!: { back: Phaser.GameObjects.Graphics; now: Phaser.GameObjects.Text; next: Phaser.GameObjects.Text };
  private effectLine = '';
  /** Нижний край описания, плашек и строки итога в карточке. */
  private cardBottom = 0;
  /** Итог башни до и после покупки (решение владельца 22 декабря 2026, п. 2, вариант А). */
  private detailResult!: Phaser.GameObjects.Text;
  /** «Сейчас → станет» справа в строке уровня: когда плашкам не хватает места. */
  private detailRow!: Phaser.GameObjects.Text;
  private detailNeed!: Phaser.GameObjects.Text;
  /** «★ рекомендуем» над кнопкой покупки (у узла с меткой). */
  private detailHint!: Phaser.GameObjects.Text;
  private buyOn!: Phaser.GameObjects.Image;
  private buyOff!: Phaser.GameObjects.Image;
  private buyLabel!: Phaser.GameObjects.Text;
  private buyIcon!: Phaser.GameObjects.Image;
  private respecOn!: Phaser.GameObjects.Image;
  private respecOff!: Phaser.GameObjects.Image;
  private respecIcon!: Phaser.GameObjects.Image;
  private respecLabel!: Phaser.GameObjects.Text;
  /** Откуда пришли: 'menu' — из главного меню («Играть» ведёт на выбор уровня); иначе с экрана конца уровня («Играть» начинает новую партию того же уровня). */
  private from: 'menu' | 'game' = 'game';
  private dragFrom: { x: number; y: number; pan: { x: number; y: number }; moved: boolean } | null = null;
  private pinchFrom: { dist: number; zoom: number } | null = null;
  /** Уведомление «Открыта башня» (или null). */
  private toast: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('Upgrades');
  }

  init(data?: { from?: 'menu' | 'game' }): void {
    this.from = data?.from === 'menu' ? 'menu' : 'game';
  }

  create(): void {
    // музыка меню (план звука 4 декабря 2026, п. 2); в «Улучшениях» — тише
    music.play('menu');
    music.duck(true);
    this.toast = null;
    this.stars = [];
    this.labels = [];
    this.labelTexts = new Map();
    this.cells = new Map();
    this.glows = [];
    this.depths = [];
    this.vesselSign = '';
    this.visible = new Set();
    this.starKeys = [];
    this.nodeBoxes = [];
    this.cardHead = null;
    this.cardArt = null;
    this.cardSign = '';
    // кольцо 1 открыто с начала — без анимации
    this.fresh = new Set();
    for (let k = 2; k <= this.openRings(); k++) if (!wasMet(`ring:${k}`)) this.fresh.add(k);
    this.appear = { k: this.fresh.size > 0 && !settings.calm ? 0 : 1 };
    this.labelsZoom = -1;
    this.selected = 'damage';
    this.selectedKey = representative('damage');
    this.cameras.main.setBackgroundColor(COLORS.background);

    this.buildDepths();
    this.world = this.add.container(0, 0);
    // окно, вне которого сеть не видна (её закрывает колонка справа), — для перечня надписей режима проверки (`src/qaFonts.ts`)
    this.world.setData('clip', { ...VIEW });
    this.vessels = this.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.cellLayer = this.add.container(0, 0);
    this.hubLayer = this.add.container(0, 0);
    this.glowLayer = this.add.container(0, 0);
    this.labelLayer = this.add.container(0, 0);
    this.pick = artImage(this, bakeCanvasArt(this, 'tree-pick', PICK_BOX, paintPick), PICK_BOX);
    this.world.add([this.vessels, this.cellLayer, this.hubLayer]);
    this.addCore();
    this.world.add([this.glowLayer, this.pick, this.labelLayer]);
    if (!settings.calm) {
      this.tweens.add({ targets: this.pick, angle: 360, duration: 14000, repeat: -1 });
      this.tweens.add({ targets: this.glowLayer, alpha: { from: 0.45, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // картинки клеток и сосудов большие и нужны только здесь
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const key of this.textures.getTextureKeys()) if (key.startsWith('tree-cell-') || key === 'tree-vessels') this.textures.remove(key);
    });

    // Касание: короткое — выбор узла, движение — перетаскивание; два пальца — масштаб; колесо — масштаб
    const area = this.add.zone(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2, VIEW.w, VIEW.h).setInteractive();
    area.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragFrom = { x: p.x, y: p.y, pan: { ...this.pan }, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const a = this.input.pointer1;
      const b = this.input.pointer2;
      if (a.isDown && b.isDown) {
        const dist = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (!this.pinchFrom) this.pinchFrom = { dist, zoom: this.zoom };
        else if (this.pinchFrom.dist > 0) this.setView(this.pinchFrom.zoom * (dist / this.pinchFrom.dist), this.pan);
        if (this.dragFrom) this.dragFrom.moved = true;
        return;
      }
      this.pinchFrom = null;
      const d = this.dragFrom;
      if (!d || !p.isDown) return;
      if (Math.hypot(p.x - d.x, p.y - d.y) > TAP_MAX_MOVE) d.moved = true;
      if (d.moved) this.setView(this.zoom, { x: d.pan.x + (p.x - d.x), y: d.pan.y + (p.y - d.y) });
    });
    const release = (p: Phaser.Input.Pointer): void => {
      const d = this.dragFrom;
      this.dragFrom = null;
      this.pinchFrom = null;
      if (d && !d.moved) this.tapAt(p.x, p.y);
    };
    area.on('pointerup', release);
    area.on('pointerupoutside', () => {
      this.dragFrom = null;
      this.pinchFrom = null;
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.setView(this.zoom * (dy > 0 ? 0.9 : 1.1), this.pan));

    this.buildSide();
    this.refresh();
    this.startView();
    this.paintCells();
    this.showFreshRings();

    exposeMetaDebug(() => this.describe());
    if (QA_MODE) window.__pvbUpgrades = { focus: (id: string) => this.focus(id) };
    if (FPS_ENABLED) new FpsMeter(this, 'bottom');
    setScreenInfo(() => (this.scene.isActive() ? { scene: 'upgrades', buttons: { play: PLAY, menu: MENU, respec: { ...RESPEC } }, texts: [this.balance.text, this.respecLabel.text] } : null));
  }

  /** Число открытых колец (подряд от первого). */
  private openRings(): number {
    let k = 0;
    while (k < RINGS && isRingOpen(k + 1)) k++;
    return k;
  }

  /** Границы всех нарисованных клеток вместе с ядром, пикселей экрана от ядра при масштабе `zoom`. */
  private bounds(zoom: number): Edges {
    return this.extent(zoom, () => true, false);
  }

  /** Границы клеток, подходящих под `take`, и, если нужно, их подписей: при отдалении подпись остаётся не мельче 21 px (`layoutLabels`). */
  private extent(zoom: number, take: (sector: string) => boolean, labels: boolean): Edges {
    const core = 130 * zoom;
    const out: Edges = { l: -core, t: -core, r: core, b: core };
    const add = (x: number, y: number, w: number, h: number): void => {
      out.l = Math.min(out.l, x);
      out.t = Math.min(out.t, y);
      out.r = Math.max(out.r, x + w);
      out.b = Math.max(out.b, y + h);
    };
    for (const [sector, { box }] of this.cells) if (take(sector)) add(box.x * zoom, box.y * zoom, box.w * zoom, box.h * zoom);
    if (!labels) return out;
    for (const l of this.labels) {
      if (l.sector && !take(l.sector)) continue;
      const k = Math.max(zoom, MIN_FONT / l.px);
      add(l.cx * zoom - (l.w * k) / 2, l.cy * zoom - (l.h * k) / 2, l.w * k, l.h * k);
    }
    return out;
  }

  /**
   * Начальный вид: всё видимое древо с подписями, а когда оно не помещается — клетки купленных башен, организма и защиты; не помещаются и они — ядро и соседние клетки.
   * На телефоне крупнее (подписи и узлы — под палец, сообщение 1 от 26 октября, п. 6.3).
   */
  private startView(): void {
    const phone = window.innerWidth < 1000;
    const owned = (sector: string): boolean => {
      const hub = LAYOUT.cells.get(sector)?.hub;
      return hub == null || nodeBought(hub);
    };
    for (const take of [() => true, owned]) {
      for (let zoom = phone ? 1.25 : 1.1; zoom >= START_ZOOM_LEAST; zoom -= 0.02) {
        const b = this.extent(zoom, take, true);
        if (b.r - b.l > VIEW.w - 16 || b.b - b.t > VIEW.h - 16) continue;
        this.setView(zoom, { x: -(b.l + b.r) / 2, y: -(b.t + b.b) / 2 });
        return;
      }
    }
    // не помещается — середина этих клеток, но ядро остаётся на экране
    const zoom = phone ? 1 : 0.9;
    const b = this.extent(zoom, owned, true);
    const mid = (from: number, to: number, size: number): number => {
      const room = Math.max(0, size / 2 - 110 * zoom);
      return Phaser.Math.Clamp((from + to) / 2, -room, room);
    };
    this.setView(zoom, { x: -mid(b.l, b.r, VIEW.w), y: -mid(b.t, b.b, VIEW.h) });
  }

  /** Масштаб и сдвиг сети (ядро — в середине окна плюс сдвиг); сдвиг ограничен так, чтобы сеть не уходила из окна целиком. */
  private setView(zoom: number, pan: { x: number; y: number }): void {
    this.zoom = Phaser.Math.Clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    const b = this.bounds(this.zoom);
    this.pan = { x: Phaser.Math.Clamp(pan.x, -b.r, -b.l), y: Phaser.Math.Clamp(pan.y, -b.b, -b.t) };
    const cx = VIEW.x + VIEW.w / 2;
    const cy = VIEW.y + VIEW.h / 2;
    this.world.setScale(this.zoom).setPosition(cx + this.pan.x, cy + this.pan.y);
    for (const { layer, k } of this.depths) layer.setScale(1 + (this.zoom - 1) * k).setPosition(cx + this.pan.x * k, cy + this.pan.y * k);
    if (this.zoom !== this.labelsZoom) this.layoutLabels();
    else this.trimLabels();
  }

  /** Подпись, которую режет край окна древа, не выводится, пока не войдёт в окно целиком. */
  private trimLabels(): void {
    for (const { text, placed } of this.labels) {
      const w = (text.width * text.scaleX * this.zoom) / 2;
      const h = (text.height * text.scaleY * this.zoom) / 2;
      const at = this.toScreen(text.x, text.y);
      text.setVisible(placed && at.x - w >= VIEW.x && at.x + w <= VIEW.x + VIEW.w && at.y - h >= VIEW.y && at.y + h <= VIEW.y + VIEW.h);
    }
  }

  /**
   * Надписи мира сети не мельче 21 px на экране (этап 8, п. 1): при отдалении сети подписи и «★» увеличиваются обратно масштабу.
   * Подпись, которая при этом налезла бы на узел или на уже показанную подпись, скрыта (при приближении появляется); мельче LABEL_MIN_ZOOM подписи скрыты, как раньше.
   */
  private layoutLabels(): void {
    this.labelsZoom = this.zoom;
    const grow = (size: number): number => Math.max(1, MIN_FONT / (size * this.zoom));
    const shown: Phaser.Geom.Rectangle[] = [];
    for (const l of this.labels) {
      const k = grow(l.px);
      // увеличенная подпись может задеть свой узел — тогда её место дальше от узла на величину роста
      const places = [0, 1].map((m) => ({ x: l.cx + (m * l.dx * l.w * (k - 1)) / 2, y: l.cy + (m * l.dy * l.h * (k - 1)) / 2 }));
      const boxAt = (c: { x: number; y: number }): Phaser.Geom.Rectangle => new Phaser.Geom.Rectangle(c.x - (l.w * k) / 2, c.y - (l.h * k) / 2, l.w * k, l.h * k);
      const place = this.zoom < LABEL_MIN_ZOOM ? undefined : places.find((c) => ![...this.nodeBoxes, ...shown].some((b) => Phaser.Geom.Intersects.RectangleToRectangle(boxAt(c), b)));
      l.placed = place !== undefined;
      l.text.setScale(k);
      if (place) {
        l.text.setPosition(place.x, place.y);
        shown.push(boxAt(place));
      }
    }
    for (const s of this.stars) s.setScale(grow(STAR_PX));
    this.trimLabels();
  }

  /** Сдвигает сеть так, чтобы узел улучшения оказался в середине окна (для проверок и выбора). */
  private focus(id: string): void {
    const placed = LAYOUT.nodes.get(representative(id));
    if (!placed) return;
    this.setView(this.zoom, { x: -placed.x * this.zoom, y: -placed.y * this.zoom });
  }

  /** Точка экрана в мире сети. */
  private toWorld(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.world.x) / this.zoom, y: (y - this.world.y) / this.zoom };
  }

  /** Точка мира на экране. */
  private toScreen(x: number, y: number): { x: number; y: number } {
    return { x: this.world.x + x * this.zoom, y: this.world.y + y * this.zoom };
  }

  // ───────────── глубина и ядро ─────────────

  /** Плазма и два слоя кровяных телец вне фокуса: дальний и ближний сдвигаются медленнее колонии и чуть плывут сами. */
  private buildDepths(): void {
    const box: ArtBox = { x: VIEW.x, y: VIEW.y, w: VIEW.w + 20, h: VIEW.h };
    this.add.existing(artImage(this, bakeCanvasArt(this, 'tree-plasma', box, (ctx) => paintPlasma(ctx, box.w, box.h), 0.6), box));
    for (const { key, w, h, seed, n, r, tone, k, alpha } of DEPTHS) {
      const area: ArtBox = { x: -w / 2, y: -h / 2, w, h };
      const image = artImage(this, bakeCanvasArt(this, key, area, (ctx) => {
        ctx.translate(-w / 2, -h / 2);
        paintBloodCells(ctx, w, h, seed, n, r[0], r[1], tone);
      }, 0.22), area).setAlpha(alpha);
      this.depths.push({ layer: this.add.container(0, 0, [image]), k });
      if (!settings.calm) this.tweens.add({ targets: image, x: 46, y: -30, angle: 3, duration: 17000 + 9000 * k, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private addCore(): void {
    const orbits = this.add.container(0, 0);
    const oBox = squareBox(ORBIT.rx + 12);
    ORBIT_TINTS.forEach((tint, i) => orbits.add(artImage(this, bakeCanvasArt(this, `tree-orbit-${i}`, oBox, (ctx) => paintOrbit(ctx, tint)), oBox).setAngle(60 * i)));
    if (!settings.calm) this.tweens.add({ targets: orbits, angle: 360, duration: 80000, repeat: -1 });
    const box = squareBox(COLONY.coreR * 2.2);
    const core = artImage(this, bakeCanvasArt(this, 'tree-core', box, paintCore), box);
    this.world.add([orbits, core]);
  }

  // ───────────── клетки ─────────────

  /** Состояние узла на рисунке. Хватает ли ДНК, показывает свечение: картинка клетки от счёта не зависит. */
  private look(key: string): NodeLook {
    if (nodeBought(key)) return 'bought';
    return nodeAvailable(key) && isBranchOpen(CONFIG.meta.upgrades[NET.nodes.get(key)!.upgrade].branch) ? 'open' : 'idle';
  }

  /** Видимая часть клетки: узлы `shown`, медальон башни и связи между ними; null — рисовать нечего. */
  private viewOf(cell: ColonyCell, shown: ReadonlySet<string>): CellView | null {
    const dots = new Map<string, CellDot>();
    const awake = cell.hub === null || nodeBought(cell.hub);
    const medal: CellDot = { x: cell.x, y: cell.y, r: COLONY.hubR, look: awake ? 'bought' : cell.hub ? this.look(cell.hub) : 'idle', sign: null };
    if (cell.medal && (cell.hub === null || shown.has(cell.hub))) dots.set(cell.hub ?? CORE, medal);
    for (const key of cell.keys) {
      if (!shown.has(key)) continue;
      const p = LAYOUT.nodes.get(key)!;
      dots.set(key, { x: p.x, y: p.y, r: p.r, look: this.look(key), sign: signOf(NET.nodes.get(key)!.upgrade) });
    }
    if (dots.size === 0) return null;
    const links: CellLink[] = [];
    const join = (a: CellDot, b: CellDot): void => {
      const both = a.look === 'bought' && b.look === 'bought';
      const next = (a.look === 'bought' && b.look === 'open') || (b.look === 'bought' && a.look === 'open');
      links.push({ a, b, look: both ? 'bought' : next ? 'open' : 'idle' });
    };
    for (const [key, dot] of dots) for (const other of NET.adj.get(key) ?? []) if (key < other && other !== CORE && key !== CORE && dots.has(other)) join(dot, dots.get(other)!);
    // у Таблетки узла башни нет: цепочка начинается от медальона
    const root = dots.get(nodeKey(`${cell.sector}Power`, 1));
    if (cell.medal && cell.hub === null && root) join(medal, root);
    return { cell, dots: [...dots.values()], links, awake };
  }

  /** Что должно быть нарисовано: видимая часть каждой клетки и её рамка. Сами картинки — `paintCells`. */
  private planCells(): void {
    for (const cell of LAYOUT.cells.values()) {
      const view = this.viewOf(cell, this.visible);
      const art = this.cells.get(cell.sector);
      if (!view) {
        // клетка скрыта (узлов в ней не видно)
        art?.image?.destroy();
        art?.hub?.destroy();
        this.cells.delete(cell.sector);
        continue;
      }
      const sign = `${view.awake}|${view.dots.map((p) => `${p.x | 0},${p.y | 0},${p.look}`).join(';')}`;
      const hub = art?.hub ?? this.addHub(cell, view);
      hub?.setAlpha(view.awake ? 1 : 0.6);
      this.cells.set(cell.sector, { image: art?.image ?? null, old: art?.old ?? null, hub, view, sign, drawn: art?.drawn ?? '', box: cellBox(view.dots) });
    }
  }

  /** Рисует клетки, в которых что-то изменилось: все на экране сразу, остальные — по одной за кадр (`update`), чтобы экран открывался быстро и на слабом телефоне. */
  private paintCells(onlyOne = false): void {
    const a = this.toWorld(VIEW.x, VIEW.y);
    const b = this.toWorld(VIEW.x + VIEW.w, VIEW.y + VIEW.h);
    for (const [sector, art] of this.cells) {
      if (art.drawn === art.sign) continue;
      const { box } = art;
      if (!onlyOne && (box.x > b.x || box.y > b.y || box.x + box.w < a.x || box.y + box.h < a.y)) continue;
      this.paintOne(sector, art);
      if (onlyOne) return;
    }
  }

  private paintOne(sector: string, art: CellArt): void {
    const { view } = art;
    const image = this.bakeCell(`tree-cell-${sector}`, view, art.box);
    this.cellLayer.add(image);
    art.image?.destroy();
    art.image = image;
    art.drawn = art.sign;
    // кольцо появляется: под новым видом клетки — прежний, без узлов этого кольца
    if (this.fresh.size === 0 || this.appear.k >= 1) return;
    const before = this.viewOf(view.cell, new Set([...this.visible].filter((key) => !this.fresh.has(NET.nodes.get(key)!.ring))));
    if (!before || before.dots.length >= view.dots.length) return;
    art.old?.destroy();
    art.old = this.bakeCell(`tree-cell-${sector}-old`, before, cellBox(before.dots));
    this.cellLayer.addAt(art.old, 0);
  }

  private bakeCell(key: string, view: CellView, box: ArtBox): Phaser.GameObjects.Image {
    if (this.textures.exists(key)) this.textures.remove(key);
    bakeCanvasArt(this, key, box, (ctx) => paintCell(ctx, view, box), CELL_DENSITY);
    // точка вращения и роста — центр клетки
    return artImage(this, key, box).setOrigin((view.cell.x - box.x) / box.w, (view.cell.y - box.y) / box.h).setPosition(view.cell.x, view.cell.y);
  }

  update(): void {
    this.paintCells(true);
  }

  private addHub(cell: ColonyCell, view: CellView): Phaser.GameObjects.Container | null {
    if (!cell.medal || !view.dots.some((p) => p.sign === null)) return null;
    const hub = this.add.container(cell.x, cell.y).setScale(HUB_ART);
    createTowerArt(this, hub, cell.sector as TowerId);
    this.hubLayer.add(hub);
    return hub;
  }

  /** Сосуды между видимыми клетками: от ядра и от башни к башне — толстые, начала веток — средние, перемычки по орбите — тонкие. */
  private drawVessels(): void {
    const seen = (key: string): boolean => key === CORE || this.visible.has(key);
    const list: Vessel[] = [];
    const look = (key: string): NodeLook => (key === CORE ? 'bought' : this.look(key));
    for (const [a, set] of NET.adj) {
      if (!seen(a)) continue;
      for (const b of set) {
        if (a > b || !seen(b)) continue;
        const cellA = LAYOUT.cellOf.get(a);
        if (cellA !== undefined && cellA === LAYOUT.cellOf.get(b)) continue;
        const pa = LAYOUT.nodes.get(a) ?? { x: 0, y: 0 };
        const pb = LAYOUT.nodes.get(b) ?? { x: 0, y: 0 };
        const la = look(a);
        const lb = look(b);
        const both = la === 'bought' && lb === 'bought';
        const next = (la === 'bought' && lb === 'open') || (lb === 'bought' && la === 'open');
        const root = (key: string): boolean => key === CORE || NET.nodes.get(key)!.ring === 0;
        const trunk = a === CORE || b === CORE || (root(a) && root(b));
        list.push({ a: [pa.x, pa.y], b: [pb.x, pb.y], look: both ? 'bought' : next ? 'open' : 'idle', kind: trunk ? 'trunk' : ORBIT_PAIRS.has(pairOf(a, b)) ? 'orbit' : 'branch' });
      }
    }
    // Таблетка открыта с начала: её клетка — сразу от ядра
    const pill = LAYOUT.cells.get('pill')!;
    list.push({ a: [0, 0], b: [pill.x, pill.y], look: 'bought', kind: 'trunk' });
    const sign = list.map((v) => `${v.a.map(Math.round)}-${v.b.map(Math.round)}-${v.look}`).join(';');
    if (sign === this.vesselSign) return;
    this.vesselSign = sign;
    if (this.textures.exists('tree-vessels')) this.textures.remove('tree-vessels');
    bakeCanvasArt(this, 'tree-vessels', VESSEL_BOX, (ctx) => paintVessels(ctx, list), VESSEL_DENSITY);
    setArt(this.vessels, 'tree-vessels', VESSEL_BOX);
    this.vessels.setVisible(true);
  }

  /** Зелёное свечение вокруг узлов, на которые сейчас хватает ДНК. */
  private drawGlow(): void {
    const dna = metaDna();
    const keys = [...this.visible].filter((key) => this.look(key) === 'open' && NET.nodes.get(key)!.price <= dna);
    keys.forEach((key, i) => {
      let glow = this.glows[i];
      if (!glow) {
        glow = artImage(this, bakeCanvasArt(this, 'tree-glow', GLOW_BOX, paintGlow), GLOW_BOX);
        this.glowLayer.add(glow);
        this.glows.push(glow);
      }
      const p = LAYOUT.nodes.get(key)!;
      glow.setPosition(p.x, p.y).setScale(p.r / GLOW_R / artDensity('tree-glow')).setVisible(true);
    });
    for (let i = keys.length; i < this.glows.length; i++) this.glows[i].setVisible(false);
  }

  /** Кольцо вокруг выбранного узла. */
  private drawPick(): void {
    const p = LAYOUT.nodes.get(this.selectedKey);
    this.pick.setVisible(p !== undefined && this.visible.has(this.selectedKey));
    if (p) this.pick.setPosition(p.x, p.y).setScale((p.r + 6) / PICK_R / artDensity('tree-pick'));
  }

  /** Новые узлы колец вырастают вместе с клетками и проявляются; в режиме «Без вспышек и тряски» стоят сразу. Показанное кольцо запоминается в сохранении (`ring:N`), второй раз анимации нет. */
  private showFreshRings(): void {
    for (const k of this.fresh) markSeen(`ring:${k}`);
    if (this.appear.k >= 1) return;
    this.applyAppear();
    const done = (): void => {
      this.applyAppear();
      for (const art of this.cells.values()) {
        art.old?.destroy();
        art.old = null;
      }
    };
    this.tweens.add({ targets: this.appear, k: 1, duration: RING_APPEAR_MS, ease: 'Cubic.easeOut', onUpdate: () => this.applyAppear(), onComplete: done });
  }

  /** Доля появления: растут клетки с новыми узлами (под ними — прежний вид), их подписи проявляются. */
  private applyAppear(): void {
    const k = this.appear.k;
    for (const { image, view } of this.cells.values()) {
      if (!image) continue;
      const grows = k < 1 && view.cell.keys.some((key) => this.visible.has(key) && this.fresh.has(NET.nodes.get(key)!.ring));
      image.setAlpha(grows ? k : 1).setScale((grows ? RING_APPEAR_FROM + (1 - RING_APPEAR_FROM) * k : 1) / CELL_DENSITY);
    }
    for (const l of this.labels) l.text.setAlpha(this.fresh.has(l.ring) ? k : 1);
  }

  // ───────────── подписи ─────────────

  /**
   * Подписи: название башни у её клетки и названия улучшений у узлов, которые можно взять. Место, которое задевает узел, ядро или уже поставленную подпись, пропускается; подпись,
   * которой негде встать, не выводится (сообщение 1 от 26 октября, п. 6.2). Мельче LABEL_MIN_ZOOM подписи скрыты.
   */
  private placeLabels(): void {
    const R = Phaser.Geom.Rectangle;
    const boxes: Phaser.Geom.Rectangle[] = [new R(-COLONY.coreR - 10, -COLONY.coreR - 10, (COLONY.coreR + 10) * 2, (COLONY.coreR + 10) * 2)];
    const around = (x: number, y: number, r: number): void => void boxes.push(new R(x - r - 3, y - r - 3, r * 2 + 6, r * 2 + 6));
    for (const key of this.visible) {
      const p = LAYOUT.nodes.get(key)!;
      around(p.x, p.y, p.r);
    }
    const pill = LAYOUT.cells.get('pill')!;
    around(pill.x, pill.y, COLONY.hubR);
    // место метки «★» над узлом
    for (const key of this.starKeys) {
      const n = LAYOUT.nodes.get(key)!;
      boxes.push(new R(n.x - STAR_PX / 2, n.y - n.r - STAR_PX, STAR_PX, STAR_PX));
    }
    const nodeCount = boxes.length;
    for (const text of this.labelTexts.values()) text.setVisible(false);
    this.labels = [];
    const put = (name: string, title: string, px: number, ring: number, sector: string | null, from: { x: number; y: number }, spots: (w: number, h: number) => { x: number; y: number }[]): void => {
      const text = this.labelText(name, title, px);
      const w = text.width;
      const h = text.height;
      const c = spots(w, h).find((s) => !boxes.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(new R(s.x - w / 2, s.y - h / 2, w, h), b)));
      if (!c) return;
      text.setPosition(c.x, c.y);
      boxes.push(new R(c.x - w / 2, c.y - h / 2, w, h));
      const d = Math.hypot(c.x - from.x, c.y - from.y) || 1;
      this.labels.push({ text, ring, px, sector, cx: c.x, cy: c.y, w, h, dx: (c.x - from.x) / d, dy: (c.y - from.y) / d, placed: true });
    };
    const under = COLONY.coreR + 12;
    put('core', t('upgDamage'), TITLE_PX, 0, null, { x: 0, y: 0 }, (w, h) => [{ x: 0, y: under + h / 2 }, { x: 0, y: -under - h / 2 }, { x: -under - w / 2, y: 0 }, { x: under + w / 2, y: 0 }]);
    for (const [sector, art] of this.cells) {
      const cell = LAYOUT.cells.get(sector)!;
      if (!cell.medal) continue;
      const { x, y, w: bw, h: bh } = art.box;
      const mx = x + bw / 2;
      put(`cell:${sector}`, towerTitle(cell), TITLE_PX, 0, sector, cell, (w, h) => [
        { x: mx, y: y + 16 - h / 2 }, { x: mx, y: y + bh - 22 + h / 2 }, { x: cell.x, y: y + 16 - h / 2 }, { x: cell.x, y: y + bh - 22 + h / 2 },
        { x: x + 16 - w / 2, y: cell.y }, { x: x + bw - 16 + w / 2, y: cell.y }, { x: x + w / 2, y: y + 20 - h / 2 }, { x: x + bw - w / 2, y: y + 20 - h / 2 },
      ]);
    }
    const seen = new Set<string>();
    for (const key of this.visible) {
      const node = NET.nodes.get(key)!;
      // «Связка» одинакова у всех башен: её узел узнаётся по значку
      if (node.ring === 0 || seen.has(node.upgrade) || CONFIG.meta.upgrades[node.upgrade].effect === 'link' || this.look(key) !== 'open') continue;
      seen.add(node.upgrade);
      const p = LAYOUT.nodes.get(key)!;
      put(`node:${node.upgrade}`, t(nameKey(node.upgrade)), LABEL_PX, node.ring, LAYOUT.cellOf.get(key)!, p, (w, h) => [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI].map((turn) => {
        const ux = Math.cos(p.angle + turn);
        const uy = Math.sin(p.angle + turn);
        return { x: p.x + ux * (p.r + 8 + w / 2), y: p.y + uy * (p.r + 6 + h / 2) };
      }));
    }
    this.nodeBoxes = boxes.slice(0, nodeCount);
    this.layoutLabels();
    this.applyAppear();
  }

  private labelText(name: string, title: string, px: number): Phaser.GameObjects.Text {
    let text = this.labelTexts.get(name);
    if (!text) {
      const color = name === 'core' ? TEXT_COLORS.accent : name.startsWith('cell:') ? dyeCss(name.slice(5), 0.55) : TEXT_COLORS.main;
      text = this.add.text(0, 0, title, { ...this.style(px, color), strokeThickness: px === TITLE_PX ? 6 : 5, align: 'center', lineSpacing: -6, wordWrap: { width: 170 } }).setOrigin(0.5).setVisible(false);
      this.labelTexts.set(name, text);
      this.labelLayer.add(text);
    }
    return text;
  }

  // ───────────── колонка справа ─────────────

  private buildSide(): void {
    const side: ArtBox = { x: -18, y: 0, w: SIDE.w + 18, h: VIEW.h };
    artImage(this, bakeCanvasArt(this, 'tree-side', side, (ctx) => paintSide(ctx, SIDE.w, VIEW.h)), side).setPosition(SIDE.x, 0);
    this.add.text(MID, 27, t('upgradesTitle'), this.style(34, TEXT_COLORS.accent)).setOrigin(0.5);
    this.add.graphics().fillStyle(0x0f0820, 0.85).fillRoundedRect(MID - 160, 50, 320, 38, 19).lineStyle(2, 0x6a5296, 1).strokeRoundedRect(MID - 160, 50, 320, 38, 19);
    this.balance = this.add.text(MID + 16, 69, '', this.style(26)).setOrigin(0.5);
    this.balanceIcon = signImage(this, 'helix', 15, '#8fe6ff').setPosition(MID, 69);

    plateImage(this, DETAIL.x, DETAIL.y, DETAIL.w, DETAIL.h, 22, 0x1f1438);
    this.pips = this.add.graphics();
    const x = DETAIL.x + 18;
    const ww = DETAIL.w - 34;
    this.detailName = this.add.text(DETAIL.x + 112, DETAIL.y + 58, '', { ...this.style(27, TEXT_COLORS.accent), wordWrap: { width: DETAIL.w - 126 }, lineSpacing: -3 }).setOrigin(0, 0.5);
    this.detailLevel = this.add.text(x, DETAIL.y + 136, '', this.style(22, TEXT_COLORS.soft, false)).setOrigin(0, 0);
    this.detailRow = this.add.text(DETAIL.x + DETAIL.w - 18, DETAIL.y + 136, '', this.style(22, TEXT_COLORS.main, false)).setOrigin(1, 0);
    this.detailEffect = this.add.text(x, DETAIL.y + 164, '', { ...this.style(22, TEXT_COLORS.main, false), wordWrap: { width: ww }, lineSpacing: 1 }).setOrigin(0, 0);
    this.change = { back: this.add.graphics(), now: this.add.text(0, 0, '', this.style(NOW_PX, TEXT_COLORS.soft)).setOrigin(0.5), next: this.add.text(0, 0, '', this.style(NEXT_PX)).setOrigin(0.5) };
    this.detailResult = this.add.text(MID, 0, '', { ...this.style(22, TEXT_COLORS.accent), align: 'center', wordWrap: { callback: breakResult } }).setOrigin(0.5, 0);
    this.detailNeed = this.add.text(x, NEED_Y, '', { ...this.style(fs(21, 22), TEXT_COLORS.bad, false), wordWrap: { width: ww } }).setOrigin(0, 0);
    this.detailHint = this.add.text(MID, BUY_TOP - 16, '', this.style(22, TEXT_COLORS.accent, false)).setOrigin(0.5);
    this.buyOn = capsuleImage(this, BUY_CENTER.x, BUY_CENTER.y, BUY.w, BUY.h, BUTTON.go);
    this.buyOff = capsuleImage(this, BUY_CENTER.x, BUY_CENTER.y, BUY.w, BUY.h, BUTTON.off);
    this.buyLabel = this.add.text(BUY_CENTER.x, BUY_CENTER.y, '', this.style(28)).setOrigin(0.5);
    this.buyIcon = signImage(this, 'helix', 15, '#c8f7ff').setPosition(BUY_CENTER.x, BUY_CENTER.y);
    this.add.zone(BUY_CENTER.x, BUY_CENTER.y, BUY.w, BUY.h).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onBuy());

    this.addSideButton(PLAY, t('upgPlay'), BUTTON.go, 36, () => (this.from === 'menu' ? this.scene.start('Levels') : this.scene.start('Game', { level: this.nextLevelToPlay() })));
    this.addSideButton(MENU, t('toMenu'), BUTTON.calm, 26, () => this.scene.start('Menu'));
    this.respecOn = capsuleImage(this, RESPEC.x, RESPEC.y, RESPEC.w, RESPEC.h, BUTTON.calm);
    this.respecOff = capsuleImage(this, RESPEC.x, RESPEC.y, RESPEC.w, RESPEC.h, BUTTON.off);
    this.respecIcon = signImage(this, 'recycle', 14, '#ffffff').setPosition(RESPEC.x - RESPEC.w / 2 + 30, RESPEC.y - 2);
    this.respecLabel = this.add.text(RESPEC.x + 14, RESPEC.y - 2, t('upgReset'), this.style(23)).setOrigin(0.5);
    // надпись не шире кнопки
    this.respecLabel.setScale(Math.min(1, (RESPEC.w - 62) / Math.max(1, this.respecLabel.width)));
    this.add.zone(RESPEC.x, RESPEC.y, RESPEC.w, RESPEC.h).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onRespec());
  }

  private addSideButton(r: { x: number; y: number; w: number; h: number }, label: string, fill: number, size: number, onTap: () => void): void {
    capsuleImage(this, r.x, r.y, r.w, r.h, fill);
    this.add.text(r.x, r.y - 2, label, this.style(size)).setOrigin(0.5);
    this.add.zone(r.x, r.y, r.w, r.h).setInteractive({ useHandCursor: true }).on('pointerdown', onTap);
  }

  /** Голова карточки: узор и цвет клетки, рисунок башни (у организма и защиты — значок улучшения). */
  private drawCardHead(id: UpgradeId): void {
    const sector = cellOfUpgrade(id);
    const cell = LAYOUT.cells.get(sector)!;
    const sign = cell.medal ? sector : `${sector}:${signOf(id)}`;
    if (sign === this.cardSign) return;
    this.cardSign = sign;
    this.cardHead?.destroy();
    this.cardArt?.destroy();
    const box: ArtBox = { x: 0, y: 0, w: DETAIL.w - 12, h: 104 };
    this.cardHead = artImage(this, bakeCanvasArt(this, `tree-head-${sector}`, box, (ctx) => paintCardHead(ctx, sector, box.w, box.h)), box).setPosition(DETAIL.x + 6, DETAIL.y + 6);
    this.cardArt = this.add.container(DETAIL.x + 6 + CARD_DISH.x, DETAIL.y + 6 + CARD_DISH.y);
    if (cell.medal) {
      this.cardArt.setScale(CARD_ART);
      createTowerArt(this, this.cardArt, sector as TowerId);
    } else this.cardArt.add(signImage(this, signOf(id), 30, '#ffffff'));
    this.children.moveBelow(this.cardHead as Phaser.GameObjects.GameObject, this.detailName as Phaser.GameObjects.GameObject);
    this.children.moveBelow(this.cardArt as Phaser.GameObjects.GameObject, this.detailName as Phaser.GameObjects.GameObject);
  }

  /** Две плашки «сейчас → станет» под описанием, `top` — верхний край; null — плашек нет. */
  private drawChange(now: string | null, next: string, top: number): void {
    const { back, now: a, next: b } = this.change;
    back.clear();
    a.setVisible(now !== null);
    b.setVisible(now !== null);
    if (now === null) return;
    const y = top + CHANGE_H / 2;
    const left = { x: DETAIL.x + 18, w: 134 };
    const right = { x: DETAIL.x + DETAIL.w - 18 - 146, w: 146 };
    back.fillStyle(0x0f0820, 1).fillRoundedRect(left.x, y - 26, left.w, 52, 14);
    back.lineStyle(2, 0x5d4a86, 1).strokeRoundedRect(left.x, y - 26, left.w, 52, 14);
    back.fillStyle(0x17452f, 1).fillRoundedRect(right.x, y - 29, right.w, CHANGE_H, 16);
    back.lineStyle(3, COLORS.merge, 1).strokeRoundedRect(right.x, y - 29, right.w, CHANGE_H, 16);
    const mid = (left.x + left.w + right.x) / 2;
    back.fillStyle(COLORS.merge, 1).fillTriangle(mid - 7, y - 11, mid - 7, y + 11, mid + 9, y);
    a.setText(now).setPosition(left.x + left.w / 2, y).setScale(Math.min(1, (left.w - 14) / a.width));
    b.setText(next).setPosition(right.x + right.w / 2, y).setScale(Math.min(1, (right.w - 14) / b.width));
  }

  /** Полоска уровней улучшения: взятые — золотые, следующий — с зелёным ободом. */
  private drawPips(level: number, max: number): void {
    const g = this.pips.clear();
    const x0 = DETAIL.x + 20;
    const full = DETAIL.w - 40;
    const gap = 6;
    const w = Math.min(64, (full - gap * (max - 1)) / max);
    for (let i = 0; i < max; i++) {
      const x = x0 + i * (w + gap);
      const y = DETAIL.y + 122;
      g.fillStyle(0x0b0716, 1).fillRoundedRect(x - 1, y - 1, w + 2, 14, 7);
      g.fillStyle(i < level ? COLORS.gold : 0x4a3a6c, 1).fillRoundedRect(x + 1, y + 1, w - 2, 10, 5);
      if (i < level) g.fillStyle(0xfff6c8, 0.8).fillRoundedRect(x + 4, y + 2.5, w - 8, 3, 1.5);
      if (i === level) g.lineStyle(2, COLORS.merge, 1).strokeRoundedRect(x, y, w, 12, 6);
    }
  }

  // ───────────── действия ─────────────

  /** Тап по окну сети: ближайший видимый узел в пределах круга (с запасом под палец) становится выбранным. */
  private tapAt(sx: number, sy: number): void {
    const wx = (sx - this.world.x) / this.zoom;
    const wy = (sy - this.world.y) / this.zoom;
    let best: Placed | null = null;
    let bestD = Infinity;
    for (const key of this.visible) {
      const placed = LAYOUT.nodes.get(key)!;
      const d = Math.hypot(placed.x - wx, placed.y - wy) - placed.r;
      if (d < bestD && d <= 14 / this.zoom) {
        bestD = d;
        best = placed;
      }
    }
    if (!best || best.key === this.selectedKey) return;
    this.selectedKey = best.key;
    this.selected = NET.nodes.get(best.key)!.upgrade;
    sfx.select();
    this.drawPick();
    this.refreshDetail();
  }

  private onBuy(): void {
    const id = this.selected;
    // выбран купленный узел — покупается следующий узел того же улучшения, который можно взять
    const key = nodeBought(this.selectedKey) ? nextNodeOf(id) : this.selectedKey;
    if (key && buyNode(key)) {
      sfx.nodeBuy(CONFIG.meta.upgrades[id].effect === 'tower');
      const before = this.visible;
      this.selectedKey = representative(id);
      this.refresh();
      this.paintCells();
      this.celebrate(key, [...this.visible].filter((k) => !before.has(k)));
      // Узел башни: уведомление «Открыта башня» (конфликт 3 документа дизайна, принят владельцем 19 октября 2026)
      if (CONFIG.meta.upgrades[id].effect === 'tower') this.showToast(t('upgTowerBought', { name: t(nameKey(id)) }));
      return;
    }
    // не хватает очков, узел закрыт или куплен наибольший уровень: красная вспышка числа очков
    sfx.denied();
    this.balance.setColor(TEXT_COLORS.bad);
    this.time.delayedCall(350, () => this.balance.setColor(dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main));
  }

  /** Покупка: от узла расходится золотое кольцо, у открывшихся узлов — зелёные. В режиме «Без вспышек и тряски» колец нет. */
  private celebrate(key: string, opened: string[]): void {
    if (settings.calm) return;
    const ring = bakeCanvasArt(this, 'tree-burst', PICK_BOX, paintBurst);
    [key, ...opened].forEach((k, i) => {
      const p = LAYOUT.nodes.get(k);
      if (!p) return;
      const image = artImage(this, ring, PICK_BOX).setPosition(p.x, p.y).setTint(i === 0 ? COLORS.gold : COLORS.merge);
      const s = (p.r / PICK_R) * image.scale;
      image.setScale(s).setAlpha(i === 0 ? 1 : 0);
      this.world.add(image);
      this.tweens.add({ targets: image, scale: s * (i === 0 ? 3.4 : 2.1), alpha: { from: 1, to: 0 }, delay: i === 0 ? 0 : 140 + 60 * i, duration: i === 0 ? 520 : 420, ease: 'Cubic.easeOut', onComplete: () => image.destroy() });
    });
  }

  /** Сброс сети: все малые и ключевые узлы возвращают ДНК (узлы башен остаются). */
  private onRespec(): void {
    if (resetNetwork() > 0) {
      sfx.treeReset();
      this.selectedKey = representative(this.selected);
      this.refresh();
      this.paintCells();
      return;
    }
    sfx.denied();
  }

  /** Короткое уведомление над древом (гаснет само). */
  private showToast(message: string): void {
    this.toast?.destroy();
    const text = this.add.text(VIEW.x + VIEW.w / 2, VIEW.y + 40, message, { ...this.style(30, TEXT_COLORS.accent), strokeThickness: 7 }).setOrigin(0.5).setDepth(10);
    this.toast = text;
    this.tweens.add({ targets: text, alpha: 0, delay: 1800, duration: 500, onComplete: () => text.destroy() });
  }

  /** Перерисовывает очки, клетки, сосуды, подписи, кнопку сброса и карточку выбранного узла. */
  private refresh(): void {
    // на пределе счёта (вариант Г, сообщение 2 от 28 октября 2026, п. 3) — серый, без текста
    this.balance.setText(t('dnaBalance', { n: metaDna() })).setColor(dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main);
    this.balanceIcon.setPosition(this.balance.x - this.balance.width / 2 - 18, this.balance.y);
    this.visible = new Set([...LAYOUT.nodes.keys()].filter(nodeVisible));
    this.starKeys = recommendedIds().map(representative);
    this.planCells();
    this.drawVessels();
    this.drawGlow();
    this.drawPick();
    this.placeLabels();
    // «★ рекомендуем» — над узлом, которым представлено улучшение
    for (const s of this.stars) s.destroy();
    this.stars = this.starKeys.map((key) => {
      const placed = LAYOUT.nodes.get(key)!;
      const star = this.add.text(placed.x, placed.y - placed.r + 4, '★', { ...this.style(STAR_PX, TEXT_COLORS.accent), strokeThickness: 6 }).setOrigin(0.5, 1);
      star.setScale(Math.max(1, MIN_FONT / (STAR_PX * this.zoom)));
      this.labelLayer.add(star);
      return star;
    });
    const on = networkRefund() > 0;
    this.respecOn.setVisible(on);
    this.respecOff.setVisible(!on);
    this.respecIcon.setAlpha(on ? 1 : 0.4);
    this.respecLabel.setColor(on ? TEXT_COLORS.main : TEXT_COLORS.dim);
    this.refreshDetail();
  }

  private refreshDetail(): void {
    const id = this.selected;
    const spec = CONFIG.meta.upgrades[id];
    const level = metaLevel(id);
    const node = NET.nodes.get(this.selectedKey);
    const buyKey = node && !nodeBought(this.selectedKey) ? this.selectedKey : nextNodeOf(id);
    const price = buyKey ? NET.nodes.get(buyKey)!.price : nextPrice(id);
    this.drawCardHead(id);
    this.drawPips(level, maxLevel(id));
    this.detailName.setText(t(nameKey(id)));
    this.detailLevel.setText(t('upgLevel', { n: level, max: maxLevel(id) }));
    this.detailHint.setText(recommendedIds().includes(id) ? t('upgRecommended') : '');
    // Не максимум: подпись и строка «Сейчас +80 % → станет +90 %»; максимум — итог одной строкой
    const now = effectParts(id, level);
    const next = effectParts(id, level + 1);
    const info = INFO_EFFECTS.has(spec.effect);
    const maxed = level >= maxLevel(id);
    this.effectLine = maxed || info ? effectText(id, level) : `${now.label ? `${now.label}\n` : ''}${t('upgNowNext', { now: now.value, next: next.value })}`;
    // условие: ветка башни — купленным узлом башни; путь по сети — родителем (кольцо закрыто — без текста, как и само кольцо)
    const lines: string[] = [];
    const towerNode = towerNodeId(spec.branch);
    // узел, который купит кнопка (выбранный, если не куплен, иначе следующий): его кольцо закрыто — ни условия, ни подписи кнопки
    const target = NET.nodes.get(buyKey ?? firstUnbought(id) ?? '');
    // узлы сектора башни до её уровня (`fromLevel`) закрыты так же, как кольцо: без текста
    const ringClosed = !maxed && target !== undefined && (!isRingOpen(target.ring) || !towerGateOpen(target.upgrade, 0, true));
    if (!ringClosed && !isBranchOpen(spec.branch) && requirementOf(id)?.id !== towerNode) lines.push(t('upgLockedTower', { name: t(nameKey(towerNode)) }));
    const req = requirementOf(id);
    if (!ringClosed && req && !requirementMet(id)) lines.push(t('upgRequires', { name: t(nameKey(req.id)), n: req.level }));
    this.detailNeed.setText(lines.join('\n'));
    this.layCard({ label: now.label, now: now.value, next: next.value, plates: !maxed && !info && now.label !== '' && lines.length === 0, result: maxed ? '' : purchaseResult(id, level).join('\n') });
    const open = buyKey !== null && nodeAvailable(buyKey) && isBranchOpen(spec.branch);
    const can = open && metaDna() >= (price ?? Infinity);
    this.buyOn.setVisible(can);
    this.buyOff.setVisible(!can);
    const priced = !maxed && !ringClosed && open;
    const label = maxed ? t('upgMax') : ringClosed ? '' : !open ? t('upgClosed') : t('upgBuy', { n: price ?? 0 });
    this.buyLabel.setText(label).setColor(can ? TEXT_COLORS.main : TEXT_COLORS.dim);
    let size = 28;
    this.buyLabel.setFontSize(size);
    while (this.buyLabel.width > BUY.w - (priced ? 76 : 36) && size > 14) this.buyLabel.setFontSize((size -= 2));
    this.buyLabel.setPosition(BUY_CENTER.x - (priced ? 16 : 0), BUY_CENTER.y - 2);
    this.buyIcon.setVisible(priced).setAlpha(can ? 1 : 0.5).setPosition(this.buyLabel.x + this.buyLabel.width / 2 + 20, BUY_CENTER.y - 2);
  }

  /**
   * Раскладка карточки под полоской уровней: описание, «сейчас → станет», итог башни до и после покупки («урон Шприца 4,5 → 4,8»), условие.
   * «Сейчас → станет» — двумя плашками; когда им не хватает места (две башни у «Связки») — справа в строке уровня; длинные значения («+4 px с каждой стороны») и карточки с условием — строкой в описании.
   */
  private layCard(card: { label: string; now: string; next: string; plates: boolean; result: string }): void {
    const floor = this.detailFloor();
    const lay = (way: 'plates' | 'row' | 'text', shift = 0): void => {
      this.detailEffect.setText(way === 'text' ? this.effectLine : card.label);
      this.detailRow.setText(way === 'row' ? `${card.now} → ${card.next}` : '');
      let y = this.detailEffect.y + this.detailEffect.height + ROW_GAP + shift;
      this.drawChange(way === 'plates' ? card.now : null, card.next, y);
      if (way === 'plates') y += CHANGE_H + ROW_GAP;
      this.detailResult.setText(card.result).setY(y);
      this.cardBottom = card.result === '' ? y - ROW_GAP : y + this.detailResult.height;
    };
    if (!card.plates) lay('text');
    else {
      lay('plates');
      // числа в плашке вышли бы мельче наименьшего шрифта
      const small = NOW_PX * this.change.now.scaleX < MIN_FONT || NEXT_PX * this.change.next.scaleX < MIN_FONT;
      // свободное место делится поровну над плашками и под ними
      if (!small && this.cardBottom <= floor) lay('plates', (floor - this.cardBottom) / 2);
      else {
        lay('row');
        if (this.detailLevel.width + this.detailRow.width > DETAIL.w - 50) lay('text');
      }
    }
    this.detailNeed.setY(Math.max(NEED_Y, this.cardBottom + ROW_GAP));
  }

  /** Нижняя граница текста карточки: над «★ рекомендуем» или над кнопкой покупки. */
  private detailFloor(): number {
    return this.detailHint.text === '' ? BUY_TOP - 4 : this.detailHint.y - this.detailHint.height / 2;
  }

  /** Описание экрана для проверок (`window.__pvbMeta`): улучшения с узлом, которым каждое представлено на экране, выбранное улучшение и его карточка. */
  private describe(): MetaScreenInfo {
    const id = this.selected;
    return {
      visible: this.scene.isActive(),
      sound: { ...sfx.calls },
      balance: this.balance.text,
      selected: id,
      scroll: Math.round(this.pan.x * 1000 + this.pan.y),
      view: { ...VIEW },
      zoom: this.zoom,
      selectedKey: this.selectedKey,
      labels: this.labels.filter((l) => l.text.visible).map((l) => {
        const c = this.toScreen(l.text.x, l.text.y);
        return { x: c.x, y: c.y, w: l.text.displayWidth * this.zoom, h: l.text.displayHeight * this.zoom };
      }),
      respec: { ...RESPEC },
      refund: networkRefund(),
      appear: this.appear.k,
      nodes: UPGRADE_IDS.map((nid) => {
        const placed = LAYOUT.nodes.get(representative(nid))!;
        const c = this.toScreen(placed.x, placed.y);
        const r = placed.r * this.zoom;
        return {
          id: nid,
          level: metaLevel(nid),
          max: maxLevel(nid),
          price: nextPrice(nid),
          canBuy: canBuy(nid),
          open: isNodeOpen(nid),
          visible: this.visible.has(representative(nid)),
          // в окне сети
          onScreen: c.x - r >= VIEW.x && c.x + r <= VIEW.x + VIEW.w && c.y - r >= VIEW.y && c.y + r <= VIEW.y + VIEW.h,
          rect: { x: c.x, y: c.y, w: r * 2, h: r * 2 },
          label: { x: c.x, y: c.y, w: 0, h: 0 },
          recommended: recommendedIds().includes(nid),
        };
      }),
      detail: {
        texts: [this.detailName.text, this.detailLevel.text, this.effectLine, this.detailNeed.text, this.buyLabel.text],
        result: this.detailResult.text,
        hint: this.detailHint.text,
        buy: { x: BUY_CENTER.x, y: BUY_CENTER.y, w: BUY.w, h: BUY.h },
        fits: this.detailFits(),
      },
      play: { x: PLAY.x, y: PLAY.y, w: PLAY.w, h: PLAY.h },
    };
  }

  /** Тексты карточки помещаются: название — не выше уровня, описание и условие — выше кнопки покупки, надпись кнопки — по её ширине. */
  private detailFits(): boolean {
    const floor = this.detailFloor();
    return (
      this.detailName.height <= 100 &&
      this.cardBottom <= floor &&
      this.detailResult.width <= DETAIL.w - 20 &&
      (this.detailNeed.text === '' || (this.detailNeed.y >= this.cardBottom && this.detailNeed.y + this.detailNeed.height <= floor)) &&
      this.buyLabel.width <= BUY.w - 12
    );
  }

  private style(size: number, color: string = TEXT_COLORS.main, stroke = true): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: TEXT_COLORS.stroke,
      strokeThickness: stroke && size > 20 ? 4 : 0,
      resolution: 2,
    };
  }

  /** Куда ведёт «Играть» с экрана конца уровня: пройденный уровень — на следующий открытый (повтор пройденного даёт лишь 10 % очков), иначе — тот же уровень заново. */
  private nextLevelToPlay(): number {
    const level = currentLevel();
    return isLevelBeaten(level) && level < CONFIG.levels.count && isLevelOpen(level + 1) ? level + 1 : level;
  }
}

declare global {
  interface Window {
    /** Только режим проверки: сдвинуть сеть к узлу улучшения (проверки выбирают узлы касанием). */
    __pvbUpgrades?: { focus: (id: string) => void };
  }
}
