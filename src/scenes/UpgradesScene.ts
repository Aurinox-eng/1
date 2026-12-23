import Phaser from 'phaser';
import { artImage, bakeCanvasArt, squareBox } from '../art';
import { ellipseReach, LABEL, nodeRadius, paintAtom, paintEmblem, type AtomLabel } from '../atomArt';
import { placeLabels, type LabelWish } from '../atomLabels';
import { ATOM, ATOM_TOWERS, atomLayout, atomNodes, atomRim, mixLayout, towerNodeKey, type AtomLayout, type AtomNode, type AtomTower } from '../atomLayout';
import { ELLIPSE, paintSpace, paintSpark, TILTS, type NodeState } from '../atomParts';
import { CONFIG, type UpgradeEffect } from '../config';
import { QA_MODE } from '../debug';
import { exposeMetaDebug, buyNode, canBuy, dnaAtCap, isBranchOpen, isLevelBeaten, isLevelOpen, isNodeOpen, isRingOpen, markSeen, towerGateOpen, metaDna, metaLevel, networkRefund, nextNodeOf, nextPrice, nodeAvailable, nodeBought, nodeVisible, requirementMet, requirementOf, resetNetwork, towerNodeId, towerOwned, wasMet, type MetaScreenInfo } from '../meta';
import { medicineArt } from '../objects/Tower';
import { NET, nodeKey } from '../treeNet';
import { num, t, type TextKey } from '../i18n';
import { purchaseResult } from '../purchaseEffect';
import { maxLevel, UPGRADE_IDS, type UpgradeId } from '../save';
import { sfx } from '../sound';
import { music } from '../music';
import { currentLevel, favoriteBranch } from '../progress';
import { setScreenInfo } from '../screens';
import { settings } from '../settings';
import { COLORS, FONT, TEXT_COLORS } from '../theme';
import { buttonImage, panelImage } from '../ui/skin';

const { width: W } = CONFIG.screen;

/**
 * Раскладка (экран игры 1280×720): слева почти на всю высоту — окно древа (двигается пальцем и мышью, масштаб — щипком и колесом), над ним сброс и заголовок;
 * справа очки ДНК, карточка выбранного узла, «В меню» и «Играть».
 */
const VIEW = { x: 20, y: 72, w: 850, h: 632 };
const MID = { x: VIEW.x + VIEW.w / 2, y: VIEW.y + VIEW.h / 2 };
const DETAIL = { x: 890, y: 72, w: 370, h: 538 };
const DETAIL_MID = DETAIL.x + DETAIL.w / 2;
const BUY = { w: 334, h: 64 };
const BUY_CENTER = { x: DETAIL_MID, y: DETAIL.y + DETAIL.h - 18 - BUY.h / 2 };
const MENU = { x: 965, y: 665, w: 150, h: 78 };
const PLAY = { x: 1156, y: 665, w: 208, h: 78 };
/** Кнопка сброса сети (бесплатный сброс между попытками; решение владельца 26 октября 2026, сообщение 3, п. 4.2; с надписью — сообщение 6, п. 3): вне окна сети — узлы под ней не закрываются (сообщение 1 от 28 октября 2026, п. 5). */
const RESPEC = { x: 104, y: 36, w: 168, h: 48 };
/** «Весь атом»: возвращает общий вид, когда древо приближено. */
const WHOLE = { x: VIEW.x + 46, y: VIEW.y + VIEW.h - 46, r: 32 };
/** Картинка древа больше окна на этот запас с каждой стороны: небольшой сдвиг обходится без перерисовки. */
const SPARE = 90;
const FIELD = { key: 'atom-field', w: VIEW.w + SPARE * 2, h: VIEW.h + SPARE * 2 };
/** Эмблема выбранного улучшения вверху карточки: высота, центр и радиус орбиты. */
const EMBLEM = { key: 'atom-emblem', h: 168, y: 86, r: 56 };
/** Касание, сдвинувшееся не дальше этого, — тап (выбор узла), иначе — перетаскивание сети, пикселей экрана. */
const TAP_MAX_MOVE = CONFIG.camera.tapMaxMovePx; // как у карты: порог в пикселях игры, на маленьком экране не сжимается до 6 px (находка аудита MASTER-0088)
/** Самый крупный масштаб; самый мелкий — весь атом в окне. Крупнее `START_MAX` весь атом не показывается: в начале игры он небольшой. */
const ZOOM_MAX = 2.2;
const START_MAX = 1.3;
/** Не мельче этого масштаба подписаны узлы, которые можно взять, и башни без узлов (решение владельца 26 октября 2026, сообщение 1, п. 6.2–6.3); мельче подписям тесно, имя — в карточке и под мышью. */
const LABEL_MIN_ZOOM = 1;
const TOWER_LABEL_MIN_ZOOM = 0.4;
/** Половина ширины пальца, пикселей страницы: два узла под пальцем — сначала приблизить атом, потом выбирать. */
const FINGER = 21;
/** Мышь попадает по узлу с запасом, пикселей экрана игры. */
const MOUSE = 12;
/** Длительности, мс: перелёт камеры, перестройка атома после покупки башни, появление узла, вспышка покупки. */
const FLY_MS = 360;
const MOVE_MS = 700;
const GROW_MS = 380;
const FLASH_MS = 520;
/** Перерисовка во время щипка и перелёта — не чаще, мс: между ними картинка растягивается. */
const REPAINT_MS = 70;
/** Электроны на наклонных орбитах: по два на каждой, оборот за столько секунд. */
const SPARKS = 6;
const SPARK_TURN_SEC = 26;
/** Появление нового кольца после победы, мс (не дольше 1,5 с — решение владельца 22 декабря 2026, сообщение N, п. 5.2). */
const RING_APPEAR_MS = 1200;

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

/** Башня узла; null — узел ядра. */
const towerOf = (key: string): AtomTower | null => {
  const node = NET.nodes.get(key)!;
  const id = node.ring === 0 ? node.upgrade.charAt(5).toLowerCase() + node.upgrade.slice(6) : node.sector;
  return (ATOM_TOWERS as readonly string[]).includes(id) ? (id as AtomTower) : null;
};

interface Point {
  x: number;
  y: number;
}

/**
 * Экран «Улучшения» — древо «Атом» (решения владельца 26 октября 2026, сообщения 2–4, и 23 декабря 2026): в середине ядро «Сильное вещество» с общими улучшениями на орбитах,
 * вокруг на оболочках — башни, каждая сама атом со своими узлами (`src/atomLayout.ts`, рисунок — `src/atomArt.ts`). Башни всегда стоят через равные углы, поэтому атом симметричен
 * и с двумя башнями, и с шестнадцатью; в начале экрана он виден целиком. Узел можно взять, только если он соседний со взятым и его кольцо открыто (зелёный), купленные — золотые.
 * Древо открывается постепенно (решение владельца 22 декабря 2026, сообщение N, п. 5): нарисованы и отвечают на тап только видимые узлы (`nodeVisible`). Тап по узлу выбирает его,
 * справа — название, что даст, условие и кнопка покупки; пальцем по мелкому атому — сначала приблизить его. Кнопка со стрелкой — бесплатный сброс сети между попытками.
 */
export class UpgradesScene extends Phaser.Scene {
  private selected: UpgradeId = UPGRADE_IDS[0];
  /** Выбранный узел сети (`id#L`). */
  private selectedKey = '';
  /** Видимые узлы, которые есть на рисунке; пересчитываются после покупки и сброса. */
  private visible = new Set<string>();
  /** Узлы с меткой «★ рекомендуем». */
  private starKeys: string[] = [];
  /** Раскладка на экране и та, к которой атом перестраивается; места узлов. */
  private layout!: AtomLayout;
  private goal!: AtomLayout;
  private nodes = new Map<string, AtomNode>();
  private shift: Phaser.Tweens.Tween | null = null;
  /** Картинка древа и вид, при котором она нарисована. */
  private field!: Phaser.GameObjects.Image;
  private canvas!: Phaser.Textures.CanvasTexture;
  private painted = { zoom: 1, x: 0, y: 0, at: 0 };
  private dirty = true;
  private labels: AtomLabel[] = [];
  /** Для какого масштаба и древа расставлены подписи. */
  private labelsFor = '';
  /** Поверх картинки: электроны, волна нового кольца, вспышка покупки, обод узла под мышью. */
  private world!: Phaser.GameObjects.Container;
  private sparks: Phaser.GameObjects.Image[] = [];
  private hoverRing!: Phaser.GameObjects.Graphics;
  private hoverKey: string | null = null;
  private tip!: { box: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text };
  /** Когда появился каждый новый узел (часы сцены): растёт за `GROW_MS`. */
  private born = new Map<string, number>();
  /** Кольца, открытые победой и ещё не показанные на этом экране: их узлы появляются вместе; доля появления 0–1. */
  private fresh = new Set<number>();
  private appear = { k: 1 };
  private zoom = 1;
  /** Сдвиг ядра от середины окна, пикселей экрана; `whole` — показан весь атом: при перестройке он снова вписывается в окно. */
  private pan: Point = { x: 0, y: 0 };
  private whole = true;
  private flight: Phaser.Tweens.Tween | null = null;
  private wholeButton!: Phaser.GameObjects.Container;
  private balance!: Phaser.GameObjects.Text;
  private emblem!: Phaser.Textures.CanvasTexture;
  private detailName!: Phaser.GameObjects.Text;
  private detailLevel!: Phaser.GameObjects.Text;
  private detailEffect!: Phaser.GameObjects.Text;
  /** Итог башни до и после покупки (решение владельца 22 декабря 2026, п. 2, вариант А). */
  private detailResult!: Phaser.GameObjects.Text;
  private detailNeed!: Phaser.GameObjects.Text;
  /** «★ рекомендуем» над кнопкой покупки (у узла с меткой). */
  private detailHint!: Phaser.GameObjects.Text;
  private buyOn!: Phaser.GameObjects.Image;
  private buyOff!: Phaser.GameObjects.Image;
  private buyLabel!: Phaser.GameObjects.Text;
  private respecOn!: Phaser.GameObjects.Image;
  private respecOff!: Phaser.GameObjects.Image;
  private respecIcon!: Phaser.GameObjects.Graphics;
  private respecLabel!: Phaser.GameObjects.Text;
  /** Откуда пришли: 'menu' — из главного меню («Играть» ведёт на выбор уровня); иначе с экрана конца уровня («Играть» начинает новую партию того же уровня). */
  private from: 'menu' | 'game' = 'game';
  private dragFrom: { x: number; y: number; pan: Point; moved: boolean } | null = null;
  private pinchFrom: { dist: number; zoom: number } | null = null;
  /** Уведомление «Открыта башня» (или null). */
  private toast: Phaser.GameObjects.Container | null = null;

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
    this.shift = null;
    this.flight = null;
    this.visible = new Set();
    this.starKeys = [];
    this.born = new Map();
    this.sparks = [];
    this.hoverKey = null;
    this.dragFrom = null;
    this.pinchFrom = null;
    this.whole = true;
    this.labelsFor = '';
    // кольцо 1 открыто с начала — без анимации
    this.fresh = new Set();
    for (let k = 2; k <= CONFIG.meta.network.ringOpenAfter.length && isRingOpen(k); k++) if (!wasMet(`ring:${k}`)) this.fresh.add(k);
    this.appear = { k: 1 };
    this.selected = 'damage';
    this.selectedKey = representative('damage');
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.add.text(MID.x, 36, t('upgradesTitle'), this.style(42, TEXT_COLORS.accent)).setOrigin(0.5);
    this.balance = this.add.text(DETAIL_MID, 36, '', this.style(30)).setOrigin(0.5);

    this.buildField();
    this.listen();
    this.buildRespec();
    this.buildDetail();
    this.addButton(PLAY, t('upgPlay'), 'go', 36, () => (this.from === 'menu' ? this.scene.start('Levels') : this.scene.start('Game', { level: this.nextLevelToPlay() })));
    this.addButton(MENU, t('toMenu'), 'calm', 28, () => this.scene.start('Menu'));
    this.refresh();
    this.showFreshRings();
    this.paint();

    exposeMetaDebug(() => this.describe());
    if (QA_MODE) window.__pvbUpgrades = { focus: (id: string) => this.focus(id) };
    setScreenInfo(() => (this.scene.isActive() ? { scene: 'upgrades', buttons: { play: PLAY, menu: MENU, respec: { ...RESPEC } }, texts: [this.balance.text, this.respecLabel.text] } : null));
  }

  // ───────────── окно древа ─────────────

  private buildField(): void {
    const canvas = (key: string, w: number, h: number): Phaser.Textures.CanvasTexture => {
      if (this.textures.exists(key)) this.textures.remove(key);
      return this.textures.createCanvas(key, w, h)!;
    };
    this.canvas = canvas(FIELD.key, FIELD.w, FIELD.h);
    this.emblem = canvas(EMBLEM.key, DETAIL.w, EMBLEM.h);
    // картинка древа большая и нужна только здесь
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const key of [FIELD.key, EMBLEM.key]) this.textures.remove(key);
    });
    const mask = this.make.graphics({ x: 0, y: 0 }, false).fillStyle(0xffffff, 1).fillRoundedRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 18).createGeometryMask();
    this.field = this.add.image(MID.x, MID.y, FIELD.key).setMask(mask);
    this.world = this.add.container(MID.x, MID.y).setMask(mask);
    const spark = bakeCanvasArt(this, 'atom-spark', squareBox(14), (ctx) => paintSpark(ctx, 14), 1);
    for (let i = 0; i < SPARKS; i++) this.sparks.push(artImage(this, spark, squareBox(14)));
    this.hoverRing = this.add.graphics();
    this.world.add([...this.sparks, this.hoverRing]);
    this.add.graphics().lineStyle(3, 0x4f80d4, 1).strokeRoundedRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 18);

    this.wholeButton = this.add.container(WHOLE.x, WHOLE.y).setVisible(false);
    const icon = this.add.graphics();
    icon.fillStyle(0x14264f, 0.92).fillCircle(0, 0, WHOLE.r).lineStyle(3, 0x6f9de6, 1).strokeCircle(0, 0, WHOLE.r);
    icon.lineStyle(2.5, 0xdfeaff, 1);
    for (const tilt of TILTS) icon.strokePoints(this.ellipse(20, tilt), true);
    icon.fillStyle(COLORS.gold, 1).fillCircle(0, 0, 5);
    this.wholeButton.add(icon);

    const text = this.add.text(0, 0, '', this.style(22, TEXT_COLORS.main, false)).setOrigin(0.5).setVisible(false);
    const box = this.add.graphics().setVisible(false);
    this.tip = { box, text };
    this.children.moveBelow(box as Phaser.GameObjects.GameObject, text as Phaser.GameObjects.GameObject);
  }

  /** Точки наклонной орбиты с большой полуосью `r`. */
  private ellipse(r: number, tilt: number): Phaser.Math.Vector2[] {
    const a = (tilt * Math.PI) / 180;
    return Array.from({ length: 40 }, (_, i) => {
      const p = (i * Math.PI) / 20;
      const [x, y] = [Math.cos(p) * r, Math.sin(p) * r * ELLIPSE * 1.3];
      return new Phaser.Math.Vector2(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
    });
  }

  /** Касание: короткое — выбор узла, движение — перетаскивание; два пальца — масштаб; колесо — масштаб вокруг курсора; мышь над узлом — его имя. */
  private listen(): void {
    const area = this.add.zone(MID.x, MID.y, VIEW.w, VIEW.h).setInteractive();
    area.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.flight?.stop();
      this.hover(null);
      this.dragFrom = { x: p.x, y: p.y, pan: { ...this.pan }, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const a = this.input.pointer1;
      const b = this.input.pointer2;
      if (a.isDown && b.isDown) {
        const dist = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (!this.pinchFrom) this.pinchFrom = { dist, zoom: this.zoom };
        else if (this.pinchFrom.dist > 0) this.zoomAt(this.pinchFrom.zoom * (dist / this.pinchFrom.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
        if (this.dragFrom) this.dragFrom.moved = true;
        return;
      }
      this.pinchFrom = null;
      const d = this.dragFrom;
      if (!d || !p.isDown) {
        if (!p.wasTouch) this.hover(p.x >= VIEW.x && p.x <= VIEW.x + VIEW.w && p.y >= VIEW.y && p.y <= VIEW.y + VIEW.h ? (this.nodesNear(p.x, p.y, MOUSE)[0] ?? null) : null);
        return;
      }
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) <= TAP_MAX_MOVE) return;
      d.moved = true;
      this.whole = false;
      this.setView(this.zoom, { x: d.pan.x + (p.x - d.x), y: d.pan.y + (p.y - d.y) });
    });
    const release = (p: Phaser.Input.Pointer): void => {
      const d = this.dragFrom;
      this.dragFrom = null;
      this.pinchFrom = null;
      this.dirty = true;
      if (d && !d.moved) this.tapAt(p.x, p.y, p.wasTouch);
    };
    area.on('pointerup', release);
    area.on('pointerupoutside', () => {
      this.dragFrom = null;
      this.pinchFrom = null;
    });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      this.flight?.stop();
      this.hover(null);
      this.zoomAt(this.zoom * (dy > 0 ? 0.87 : 1.15), p.x, p.y);
    });
    this.add.zone(WHOLE.x, WHOLE.y, WHOLE.r * 2 + 8, WHOLE.r * 2 + 8).setInteractive({ useHandCursor: true }).on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.wholeButton.visible) this.fly(this.fit(), { x: 0, y: 0 }, true);
      else this.dragFrom = { x: p.x, y: p.y, pan: { ...this.pan }, moved: false };
    });
  }

  /** Масштаб, при котором весь атом помещается в окно. */
  private fit(): number {
    return Math.min(START_MAX, VIEW.h / (2 * (atomRim(this.layout) + 12)));
  }

  /** Масштаб и сдвиг; сдвиг ограничен так, чтобы атом не уходил из окна целиком. */
  private setView(zoom: number, pan: Point): void {
    this.zoom = Phaser.Math.Clamp(zoom, Math.min(this.fit(), ZOOM_MAX), ZOOM_MAX);
    const reach = atomRim(this.layout) * this.zoom;
    this.pan = { x: Phaser.Math.Clamp(pan.x, -reach, reach), y: Phaser.Math.Clamp(pan.y, -reach, reach) };
    this.world.setScale(this.zoom).setPosition(MID.x + this.pan.x, MID.y + this.pan.y);
    this.wholeButton.setVisible(!this.whole && this.zoom > this.fit() * 1.12);
    this.dirty = true;
    this.placeField();
  }

  /** Масштаб вокруг точки экрана: то, что под пальцем или курсором, остаётся на месте. На самом мелком — снова весь атом. */
  private zoomAt(zoom: number, x: number, y: number): void {
    if (zoom <= this.fit() * 1.01) {
      this.whole = true;
      this.setView(this.fit(), { x: 0, y: 0 });
      return;
    }
    this.whole = false;
    const next = Math.min(zoom, ZOOM_MAX);
    const k = next / this.zoom;
    const at = { x: x - MID.x, y: y - MID.y };
    this.setView(next, { x: at.x - (at.x - this.pan.x) * k, y: at.y - (at.y - this.pan.y) * k });
  }

  /** Перелёт камеры к виду; в режиме «Без вспышек и тряски» — сразу. */
  private fly(zoom: number, pan: Point, whole = false): void {
    this.flight?.stop();
    this.hover(null);
    this.whole = whole;
    const from = { zoom: this.zoom, x: -this.pan.x / this.zoom, y: -this.pan.y / this.zoom };
    const to = { x: -pan.x / zoom, y: -pan.y / zoom };
    const step = (k: number): void => {
      const z = from.zoom * (zoom / from.zoom) ** k;
      // точка посередине окна едет так, что одна точка экрана стоит на месте
      const s = Math.abs(zoom / from.zoom - 1) < 0.01 ? k : (1 - from.zoom / z) / (1 - from.zoom / zoom);
      this.setView(z, { x: -(from.x + (to.x - from.x) * s) * z, y: -(from.y + (to.y - from.y) * s) * z });
    };
    if (settings.calm) {
      step(1);
      return;
    }
    const p = { k: 0 };
    this.flight = this.tweens.add({ targets: p, k: 1, duration: FLY_MS, ease: 'Cubic.easeInOut', onUpdate: () => step(p.k), onComplete: () => step(1), onStop: () => (this.flight = null) });
    this.flight.once('complete', () => (this.flight = null));
  }

  /** Показывает атом башни (null — ядра) во весь размер окна. */
  private flyTo(tower: AtomTower | null): void {
    const at = this.layout.towers.find((a) => a.id === tower);
    const r = at ? Math.max(at.radius, 110) : this.layout.coreRadius;
    const zoom = Math.min(ZOOM_MAX * 0.95, VIEW.h / (2 * (r + 12)));
    this.fly(zoom, at ? { x: -Math.cos(at.angle) * at.dist * zoom, y: -Math.sin(at.angle) * at.dist * zoom } : { x: 0, y: 0 });
  }

  /** Ставит готовую картинку под нынешний вид: сдвиг и масштаб двигают её целиком, пока не нарисована новая. */
  private placeField(): void {
    const k = this.zoom / this.painted.zoom;
    this.field.setScale(k).setPosition(MID.x + this.pan.x - this.painted.x * k, MID.y + this.pan.y - this.painted.y * k);
  }

  private nodeState(key: string): NodeState | null {
    if (!this.visible.has(key)) return null;
    if (nodeBought(key)) return 'bought';
    return nodeAvailable(key) && isBranchOpen(CONFIG.meta.upgrades[NET.nodes.get(key)!.upgrade].branch) ? 'ready' : 'idle';
  }

  private towerState(tower: string): NodeState {
    return towerOwned(tower) ? 'bought' : (this.nodeState(towerNodeKey(tower)) ?? 'idle');
  }

  /** Насколько появился узел: новый после покупки вырастает, узлы нового кольца — все вместе. */
  private shownPart(key: string): number {
    if (this.fresh.has(NET.nodes.get(key)!.ring)) return this.appear.k;
    const born = this.born.get(key);
    return born === undefined ? 1 : Phaser.Math.Clamp((this.time.now - born) / GROW_MS, 0.02, 1);
  }

  private paint(): void {
    this.dirty = false;
    const c = this.canvas.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0);
    paintSpace(c, FIELD.w, FIELD.h);
    const { zoom, pan } = this;
    c.font = `800 ${LABEL.px}px ${FONT}`;
    const words = t('upgDamage').split(' ');
    const fits = Math.max(...words.map((w) => c.measureText(w).width)) <= ATOM.core * 1.86 * zoom && words.length * LABEL.px * 1.12 <= ATOM.core * 1.5 * zoom;
    this.placeNames(c);
    c.setTransform(zoom, 0, 0, zoom, FIELD.w / 2 + pan.x, FIELD.h / 2 + pan.y);
    paintAtom(c, {
      layout: this.layout,
      nodes: this.nodes,
      state: (key) => this.nodeState(key),
      towerState: (tower) => this.towerState(tower),
      selected: this.selectedKey,
      shown: (key) => this.shownPart(key),
      zoom,
      coreLabel: fits ? words : [],
      labels: this.labels,
      stars: this.starKeys,
      medicine: (tower) => medicineArt(this, tower),
      font: FONT,
    });
    this.canvas.refresh();
    this.painted = { zoom, x: pan.x, y: pan.y, at: this.time.now };
    this.placeField();
  }

  update(): void {
    for (const [key, at] of this.born) {
      this.dirty = true;
      if (this.time.now - at >= GROW_MS) this.born.delete(key);
    }
    this.moveSparks();
    if (!this.dirty) return;
    // палец ведёт или камера летит: картинка едет сама, перерисовка — когда она отстала
    const moving = this.flight !== null || this.pinchFrom !== null || (this.dragFrom?.moved ?? false);
    if (moving && this.shift === null) {
      const k = this.zoom / this.painted.zoom;
      const off = { x: Math.abs(this.pan.x - this.painted.x * k), y: Math.abs(this.pan.y - this.painted.y * k) };
      const covers = (FIELD.w / 2) * k - off.x >= VIEW.w / 2 && (FIELD.h / 2) * k - off.y >= VIEW.h / 2;
      if (covers && (k === 1 || this.time.now - this.painted.at < REPAINT_MS)) return;
    }
    this.paint();
  }

  /** Электроны бегут по наклонным орбитам и проходят за атомами; в режиме «Без вспышек и тряски» стоят на концах орбит. */
  private moveSparks(): void {
    const reach = ellipseReach(this.layout, this.zoom);
    const turn = settings.calm ? 0 : (this.time.now / 1000 / SPARK_TURN_SEC) * Math.PI * 2;
    this.sparks.forEach((spark, i) => {
      const a = turn + (i % 2) * Math.PI;
      const tilt = (TILTS[i >> 1] * Math.PI) / 180;
      const [ex, ey] = [Math.cos(a) * reach, Math.sin(a) * reach * ELLIPSE];
      const x = ex * Math.cos(tilt) - ey * Math.sin(tilt);
      const y = ex * Math.sin(tilt) + ey * Math.cos(tilt);
      let room = Math.hypot(x, y) - this.layout.coreRadius;
      for (const at of this.layout.towers) room = Math.min(room, Math.hypot(x - Math.cos(at.angle) * at.dist, y - Math.sin(at.angle) * at.dist) - at.radius * 0.94);
      spark.setPosition(x, y).setScale(1 / this.zoom).setAlpha(Phaser.Math.Clamp((room * this.zoom) / 12, 0, 1));
    });
  }

  // ───────────── подписи и узел под мышью ─────────────

  /** Имена башен и улучшений, которые можно взять: расставляются заново, когда изменились масштаб или древо. */
  private placeNames(c: CanvasRenderingContext2D): void {
    const sign = `${this.whole}|${this.zoom.toFixed(3)}|${this.visible.size}|${metaDna()}|${this.layout.towers.length}|${this.layout.shells.map(Math.round).join()}`;
    if (this.layout !== this.goal || this.zoom < TOWER_LABEL_MIN_ZOOM) {
      this.labels = [];
      this.labelsFor = '';
      return;
    }
    if (sign === this.labelsFor) return;
    this.labelsFor = sign;
    c.font = `700 ${LABEL.px}px ${FONT}`;
    const wishes: LabelWish[] = [];
    for (const at of this.layout.towers) {
      // вокруг башни с узлами места для имени нет
      if (at.orbits.length > 0) continue;
      const [x, y] = [Math.cos(at.angle) * at.dist, Math.sin(at.angle) * at.dist];
      wishes.push({ node: { key: at.id, x, y, r: ATOM.tower, cx: x, cy: y, orbit: 0, a: at.angle }, text: t(`tower${at.id[0].toUpperCase()}${at.id.slice(1)}` as TextKey), tower: true });
    }
    const named = new Set<string>();
    for (const key of this.zoom < LABEL_MIN_ZOOM ? [] : this.visible) {
      const node = NET.nodes.get(key)!;
      if (node.ring === 0 || node.upgrade === 'damage' || named.has(node.upgrade) || this.nodeState(key) !== 'ready') continue;
      named.add(node.upgrade);
      wishes.push({ node: this.nodes.get(key)!, text: t(nameKey(node.upgrade)), tower: false });
    }
    const seen = [...this.visible].map((key) => this.nodes.get(key)!);
    this.labels = placeLabels(wishes, this.layout, seen, this.starKeys.map((key) => this.nodes.get(key)!), this.zoom, this.whole ? { w: VIEW.w / 2 - 6, h: VIEW.h / 2 - 6 } : null, (s) => c.measureText(s).width);
  }

  /** Обод и имя узла под мышью; null — убрать. */
  private hover(key: string | null): void {
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    this.input.setDefaultCursor(key ? 'pointer' : 'default');
    this.hoverRing.clear();
    // имя уже подписано рядом с узлом — хватит обода
    const named = key !== null && this.labels.some((l) => l.key === key || towerNodeKey(l.key) === key);
    this.tip.box.clear().setVisible(key !== null && !named);
    this.tip.text.setVisible(key !== null && !named);
    if (key === null) return;
    const n = this.nodes.get(key)!;
    const r = this.radiusOf(n);
    this.hoverRing.lineStyle(2.5 / this.zoom, 0xffffff, 0.9).strokeCircle(n.x, n.y, (r + 5) / this.zoom);
    if (named) return;
    const at = this.toScreen(n.x, n.y);
    const tower = towerOf(key);
    const node = NET.nodes.get(key)!;
    const name = t(nameKey(node.upgrade));
    const { box, text } = this.tip;
    text.setText(tower && node.ring !== 0 ? `${t(`tower${tower[0].toUpperCase()}${tower.slice(1)}` as TextKey)}: ${name}` : name);
    const w = text.width + 24;
    const h = 34;
    const x = Phaser.Math.Clamp(at.x, VIEW.x + w / 2 + 6, VIEW.x + VIEW.w - w / 2 - 6);
    const y = at.y - r - 14 - h / 2 < VIEW.y + 4 ? at.y + r + 14 + h / 2 : at.y - r - 14 - h / 2;
    text.setPosition(x, y);
    box.fillStyle(0x0b1638, 0.96).fillRoundedRect(x - w / 2, y - h / 2, w, h, 10).lineStyle(2, 0x6f9de6, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 10);
  }

  /** Радиус узла на экране, пикселей. */
  private radiusOf(n: AtomNode): number {
    return n.r === ATOM.tower ? n.r * this.zoom : nodeRadius(n.r, this.zoom);
  }

  /** Видимые узлы не дальше `reach` пикселей экрана от точки (от края узла), ближний — первый. */
  private nodesNear(sx: number, sy: number, reach: number): string[] {
    const at = { x: (sx - this.world.x) / this.zoom, y: (sy - this.world.y) / this.zoom };
    const found: [string, number][] = [];
    for (const key of this.visible) {
      const n = this.nodes.get(key)!;
      const d = Math.hypot(n.x - at.x, n.y - at.y) * this.zoom;
      if (d <= this.radiusOf(n) + reach) found.push([key, d / (n.r === ATOM.tower ? 2 : 1)]);
    }
    return found.sort((a, b) => a[1] - b[1]).map(([key]) => key);
  }

  /** Половина ширины пальца в пикселях экрана игры. */
  private finger(): number {
    return (FINGER * W) / Math.max(1, this.scale.displaySize.width);
  }

  /** Палец попадёт именно в этот узел: других рядом нет или атом уже крупный. */
  private tappable(n: AtomNode): boolean {
    const at = this.toScreen(n.x, n.y);
    return this.zoom >= 1.4 || this.nodesNear(at.x, at.y, this.finger() * 0.5).length <= 1;
  }

  /** Тап по окну: выбирает узел; пальцем по мелкому атому, где узлов под пальцем несколько, — сначала приближает его. */
  private tapAt(sx: number, sy: number, touch: boolean): void {
    const near = this.nodesNear(sx, sy, touch ? this.finger() * 0.6 : MOUSE);
    if (touch && this.zoom < 1.4 && (near.length > 1 || near.length === 0)) {
      const at = { x: (sx - this.world.x) / this.zoom, y: (sy - this.world.y) / this.zoom };
      const home = this.layout.towers.find((a) => a.orbits.length > 0 && Math.hypot(at.x - Math.cos(a.angle) * a.dist, at.y - Math.sin(a.angle) * a.dist) <= a.radius);
      if (home) return this.flyTo(home.id);
      if (near.length > 1 && towerOf(near[0]) === null) return this.flyTo(null);
    }
    if (near.length === 0 || near[0] === this.selectedKey) return;
    this.selectedKey = near[0];
    this.selected = NET.nodes.get(near[0])!.upgrade;
    sfx.select();
    this.refresh();
  }

  /** Точка мира на экране. */
  private toScreen(x: number, y: number): Point {
    return { x: this.world.x + x * this.zoom, y: this.world.y + y * this.zoom };
  }

  /** Сдвигает сеть так, чтобы узел улучшения оказался в середине окна и его можно было нажать (для проверок): без анимации. */
  private focus(id: string): void {
    this.flight?.stop();
    this.settle();
    const n = this.nodes.get(representative(id));
    if (!n) return;
    this.whole = false;
    const zoom = Math.max(this.zoom, 1.5);
    this.setView(zoom, { x: -n.x * zoom, y: -n.y * zoom });
    this.paint();
  }

  // ───────────── перестройка атома ─────────────

  /** Заканчивает перестройку сразу. */
  private settle(): void {
    if (!this.shift) return;
    this.shift.stop();
    this.shift = null;
    this.setLayout(this.goal);
  }

  /** Новая башня или орбита: атомы плавно переезжают на новые места, новый вылетает из ядра. */
  private moveTo(next: AtomLayout): void {
    this.shift?.stop();
    this.shift = null;
    const from = this.layout;
    this.goal = next;
    if (settings.calm) {
      this.setLayout(next);
      return;
    }
    const p = { k: 0 };
    this.shift = this.tweens.add({
      targets: p,
      k: 1,
      duration: MOVE_MS,
      ease: 'Cubic.easeInOut',
      onUpdate: () => this.setLayout(mixLayout(from, next, Math.min(p.k, 0.999))),
      onComplete: () => {
        this.shift = null;
        this.setLayout(next);
      },
    });
  }

  /** Ставит раскладку на экран. Виден весь атом — он снова вписан в окно; приближен — башня у середины окна остаётся на месте. */
  private setLayout(l: AtomLayout): void {
    const place = (from: AtomLayout, id: AtomTower): Point | null => {
      const at = from.towers.find((a) => a.id === id);
      return at ? { x: Math.cos(at.angle) * at.dist, y: Math.sin(at.angle) * at.dist } : null;
    };
    const eye = { x: -this.pan.x / this.zoom, y: -this.pan.y / this.zoom };
    const near = this.layout.towers.map((a) => ({ id: a.id, d: Math.hypot(Math.cos(a.angle) * a.dist - eye.x, Math.sin(a.angle) * a.dist - eye.y) })).sort((a, b) => a.d - b.d)[0];
    const was = near && near.d < Math.hypot(eye.x, eye.y) ? place(this.layout, near.id) : null;
    const now = was ? place(l, near.id) : null;
    this.layout = l;
    this.nodes = atomNodes(l);
    if (this.whole) this.setView(this.fit(), { x: 0, y: 0 });
    else if (was && now) this.setView(this.zoom, { x: this.pan.x - (now.x - was.x) * this.zoom, y: this.pan.y - (now.y - was.y) * this.zoom });
    else this.setView(this.zoom, this.pan);
  }

  /** Новые кольца проявляются вместе с волной от ядра; в режиме «Без вспышек и тряски» стоят сразу. Показанное кольцо запоминается в сохранении (`ring:N`), второй раз анимации нет. */
  private showFreshRings(): void {
    if (this.fresh.size === 0) return;
    for (const k of this.fresh) markSeen(`ring:${k}`);
    if (settings.calm) return;
    this.appear.k = 0;
    const wave = this.add.graphics();
    this.world.addAt(wave, 0);
    const step = (): void => {
      const k = this.appear.k;
      this.dirty = true;
      wave.clear().lineStyle(10 * (1 - k) + 2, 0xffe39a, 0.8 * (1 - k)).strokeCircle(0, 0, ATOM.core + (atomRim(this.layout) - ATOM.core) * k);
    };
    this.tweens.add({ targets: this.appear, k: 1, duration: RING_APPEAR_MS, ease: 'Cubic.easeOut', onUpdate: step, onComplete: () => { step(); wave.destroy(); } });
  }

  /** Вспышка покупки: расходящееся кольцо на месте купленного узла. */
  private flash(key: string): void {
    const n = this.nodes.get(key);
    if (!n || settings.calm) return;
    const ring = this.add.graphics();
    this.world.add(ring);
    const r = this.radiusOf(n) / this.zoom;
    const p = { k: 0 };
    const step = (): void => void ring.clear().lineStyle((7 * (1 - p.k) + 1.5) / this.zoom, 0xffe39a, 1 - p.k).strokeCircle(this.nodes.get(key)!.x, this.nodes.get(key)!.y, r * (1 + 2.6 * p.k) + 4 / this.zoom);
    this.tweens.add({ targets: p, k: 1, duration: FLASH_MS, ease: 'Cubic.easeOut', onUpdate: step, onComplete: () => ring.destroy() });
  }

  // ───────────── карточка и кнопки ─────────────

  private buildRespec(): void {
    this.respecOn = buttonImage(this, RESPEC, 'calm');
    this.respecOff = buttonImage(this, RESPEC, 'off');
    this.respecIcon = this.add.graphics();
    this.respecLabel = this.add.text(RESPEC.x + 14, RESPEC.y, t('upgReset'), this.style(22)).setOrigin(0.5);
    // надпись не шире кнопки
    this.respecLabel.setScale(Math.min(1, (RESPEC.w - 56) / Math.max(1, this.respecLabel.width)));
    this.add.zone(RESPEC.x, RESPEC.y, RESPEC.w, RESPEC.h).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onRespec());
  }

  private buildDetail(): void {
    panelImage(this, DETAIL.x, DETAIL.y, DETAIL.w, DETAIL.h);
    this.add.image(DETAIL_MID, DETAIL.y + EMBLEM.h / 2, EMBLEM.key);
    const wrap = { align: 'center', wordWrap: { width: DETAIL.w - 32 } };
    const line = (size: number, color: string): Phaser.GameObjects.Text => this.add.text(DETAIL_MID, 0, '', { ...this.style(size, color, false), ...wrap }).setOrigin(0.5, 0);
    this.detailName = this.add.text(DETAIL_MID, 0, '', { ...this.style(28, TEXT_COLORS.accent), ...wrap, lineSpacing: -2 }).setOrigin(0.5, 0);
    this.detailLevel = line(22, TEXT_COLORS.soft);
    this.detailEffect = line(22, TEXT_COLORS.main);
    this.detailResult = line(22, TEXT_COLORS.accent);
    this.detailNeed = line(22, TEXT_COLORS.bad);
    this.detailHint = line(22, TEXT_COLORS.accent);
    this.buyOn = buttonImage(this, { ...BUY_CENTER, ...BUY }, 'go');
    this.buyOff = buttonImage(this, { ...BUY_CENTER, ...BUY }, 'off');
    this.buyLabel = this.add.text(BUY_CENTER.x, BUY_CENTER.y, '', this.style(28)).setOrigin(0.5);
    this.add.zone(BUY_CENTER.x, BUY_CENTER.y, BUY.w, BUY.h).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onBuy());
  }

  private addButton(r: { x: number; y: number; w: number; h: number }, label: string, tone: 'go' | 'calm', size: number, onTap: () => void): void {
    buttonImage(this, r, tone);
    this.add.text(r.x, r.y, label, this.style(size)).setOrigin(0.5);
    this.add.zone(r.x, r.y, r.w, r.h).setInteractive({ useHandCursor: true }).on('pointerdown', onTap);
  }

  private onBuy(): void {
    const id = this.selected;
    // выбран купленный узел — покупается следующий узел того же улучшения, который можно взять
    const key = nodeBought(this.selectedKey) ? nextNodeOf(id) : this.selectedKey;
    if (key && buyNode(key)) {
      sfx.nodeBuy(CONFIG.meta.upgrades[id].effect === 'tower');
      this.selectedKey = representative(id);
      this.flash(key);
      this.refresh();
      // Узел башни: уведомление «Открыта башня» (конфликт 3 документа дизайна, принят владельцем 19 октября 2026)
      if (CONFIG.meta.upgrades[id].effect === 'tower') this.showToast(t('upgTowerBought', { name: t(nameKey(id)) }));
      return;
    }
    // не хватает очков, узел закрыт или куплен наибольший уровень: красная вспышка числа очков
    sfx.denied();
    this.balance.setColor(TEXT_COLORS.bad);
    this.time.delayedCall(350, () => this.balance.setColor(dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main));
  }

  /** Сброс сети: все малые и ключевые узлы возвращают ДНК (узлы башен остаются). */
  private onRespec(): void {
    if (resetNetwork() > 0) {
      sfx.treeReset();
      this.selectedKey = representative(this.selected);
      this.refresh();
      return;
    }
    sfx.denied();
  }

  /** Короткое уведомление над окном дерева (гаснет само). */
  private showToast(message: string): void {
    this.toast?.destroy();
    const text = this.add.text(0, 0, message, this.style(28, TEXT_COLORS.accent)).setOrigin(0.5);
    const w = text.width + 44;
    const box = this.add.graphics().fillStyle(0x0b1638, 0.94).fillRoundedRect(-w / 2, -24, w, 48, 14).lineStyle(2.5, COLORS.gold, 1).strokeRoundedRect(-w / 2, -24, w, 48, 14);
    const toast = this.add.container(MID.x, VIEW.y + 38, [box, text]).setDepth(10);
    this.toast = toast;
    this.tweens.add({ targets: toast, alpha: 0, delay: 1800, duration: 500, onComplete: () => toast.destroy() });
  }

  /** Пересчитывает видимые узлы и раскладку, обновляет очки, кнопку сброса и карточку; древо перерисует ближайший кадр. */
  private refresh(): void {
    // на пределе счёта (вариант Г, сообщение 2 от 28 октября 2026, п. 3) — серый, без текста
    this.balance.setText(t('dnaBalance', { n: metaDna() })).setColor(dnaAtCap() ? TEXT_COLORS.dim : TEXT_COLORS.main);
    const open = new Set([...NET.nodes.keys()].filter(nodeVisible));
    // узел башни, самой которой ещё нет на экране (виден через «Связку» соседки), не рисуется: купить его всё равно нельзя
    const shown = (tower: AtomTower): boolean => towerOwned(tower) || open.has(towerNodeKey(tower));
    const before = this.visible;
    this.visible = new Set([...open].filter((key) => { const tower = towerOf(key); return tower === null || shown(tower); }));
    this.starKeys = recommendedIds().map(representative);
    const next = atomLayout(this.visible, shown);
    if (before.size === 0) {
      this.goal = next;
      this.layout = next;
      this.setLayout(next);
    } else {
      if (!settings.calm) for (const key of this.visible) if (!before.has(key)) this.born.set(key, this.time.now);
      if (JSON.stringify(next) !== JSON.stringify(this.goal)) this.moveTo(next);
    }
    this.hover(null);
    this.dirty = true;
    const on = networkRefund() > 0;
    this.respecOn.setVisible(on);
    this.respecOff.setVisible(!on);
    this.respecLabel.setColor(on ? TEXT_COLORS.main : TEXT_COLORS.dim);
    // стрелка-кольцо «вернуть» слева от надписи
    const color = on ? 0xe8f0ff : 0x5a6680;
    const ax = RESPEC.x - RESPEC.w / 2 + 26;
    const ar = 9;
    this.respecIcon.clear().lineStyle(4, color, 1).beginPath().arc(ax, RESPEC.y, ar, -0.3, Math.PI * 1.45).strokePath();
    const tx = ax + Math.cos(-0.3) * ar;
    const ty = RESPEC.y + Math.sin(-0.3) * ar;
    this.respecIcon.fillStyle(color, 1).fillTriangle(tx - 6, ty - 3, tx + 6, ty - 3, tx, ty + 6);
    this.refreshDetail();
  }

  private refreshDetail(): void {
    const id = this.selected;
    const spec = CONFIG.meta.upgrades[id];
    const level = metaLevel(id);
    const node = NET.nodes.get(this.selectedKey);
    const buyKey = node && !nodeBought(this.selectedKey) ? this.selectedKey : nextNodeOf(id);
    const price = buyKey ? NET.nodes.get(buyKey)!.price : nextPrice(id);
    this.detailName.setText(t(nameKey(id)));
    this.detailLevel.setText(t('upgLevel', { n: level, max: maxLevel(id) }));
    this.detailHint.setText(recommendedIds().includes(id) ? t('upgRecommended') : '');
    // Не максимум: подпись и строка «Сейчас +80 % → станет +90 %»; максимум — итог одной строкой
    const now = effectParts(id, level);
    const next = effectParts(id, level + 1);
    const info = INFO_EFFECTS.has(spec.effect);
    const maxed = level >= maxLevel(id);
    this.detailEffect.setText(maxed || info ? effectText(id, level) : `${now.label ? `${now.label}\n` : ''}${t('upgNowNext', { now: now.value, next: next.value })}`);
    // длинная строка переносится у стрелки: «Сейчас в 1,09 раза →» и «станет в 1,14 раза»
    if (!maxed && !info && this.detailEffect.getWrappedText(this.detailEffect.text.slice(now.label ? now.label.length + 1 : 0)).length > 1) this.detailEffect.setText(this.detailEffect.text.replace(' → ', ' →\n'));
    // итог башни до и после покупки — сразу под процентами
    this.detailResult.setText(maxed ? '' : purchaseResult(id, level).join('\n'));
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
    // строки — одна под другой
    let y = DETAIL.y + EMBLEM.h;
    for (const [text, gap] of [[this.detailName, 4], [this.detailLevel, 8], [this.detailEffect, 8], [this.detailResult, 8], [this.detailNeed, 0]] as const) {
      text.setY(y);
      if (text.text !== '') y += text.height + gap;
    }
    this.detailHint.setY(BUY_CENTER.y - BUY.h / 2 - 34);
    const open = buyKey !== null && nodeAvailable(buyKey) && isBranchOpen(spec.branch);
    const can = open && metaDna() >= (price ?? Infinity);
    this.buyOn.setVisible(can);
    this.buyOff.setVisible(!can);
    const label = maxed ? t('upgMax') : ringClosed ? '' : !open ? t('upgClosed') : t('upgBuy', { n: price ?? 0 });
    this.buyLabel.setText(label).setColor(can ? TEXT_COLORS.main : TEXT_COLORS.soft);
    this.buyLabel.setScale(Math.min(1, (BUY.w - 24) / Math.max(1, this.buyLabel.width)));
    this.drawEmblem(id);
  }

  /** Эмблема карточки: маленький атом выбранного улучшения, на орбите — его уровни. */
  private drawEmblem(id: UpgradeId): void {
    const c = this.emblem.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, DETAIL.w, EMBLEM.h);
    c.translate(DETAIL.w / 2, EMBLEM.y);
    const levels = Array.from({ length: maxLevel(id) }, (_, i): NodeState => this.nodeState(nodeKey(id, i + 1)) ?? 'idle');
    const tower = towerOf(nodeKey(id, 1));
    paintEmblem(c, EMBLEM.r, levels, INFO_EFFECTS.has(CONFIG.meta.upgrades[id].effect), tower ? { tower, source: medicineArt(this, tower) } : null);
    this.emblem.refresh();
  }

  /** Описание экрана для проверок (`window.__pvbMeta`): улучшения с узлом, которым каждое представлено на экране, выбранное улучшение и его карточка. */
  private describe(): MetaScreenInfo {
    const still = this.shift === null && this.flight === null;
    const touch = this.sys.game.device.input.touch && this.input.pointer1.wasTouch;
    const inside = (x: number, y: number, r: number): boolean => x - r >= VIEW.x && x + r <= VIEW.x + VIEW.w && y - r >= VIEW.y && y + r <= VIEW.y + VIEW.h;
    return {
      visible: this.scene.isActive(),
      sound: { ...sfx.calls },
      balance: this.balance.text,
      selected: this.selected,
      scroll: Math.round(this.pan.x * 1000 + this.pan.y),
      view: { ...VIEW },
      zoom: this.zoom,
      selectedKey: this.selectedKey,
      labels: this.labels.map((l) => ({ x: MID.x + this.pan.x + l.x, y: MID.y + this.pan.y + l.y, w: l.w, h: l.h })).filter((l) => l.x > VIEW.x && l.x < VIEW.x + VIEW.w && l.y > VIEW.y && l.y < VIEW.y + VIEW.h),
      respec: { ...RESPEC },
      refund: networkRefund(),
      appear: this.appear.k,
      nodes: UPGRADE_IDS.map((nid) => {
        const n = this.nodes.get(representative(nid));
        const visible = this.visible.has(representative(nid));
        const c = n ? this.toScreen(n.x, n.y) : { x: 0, y: 0 };
        const r = n ? this.radiusOf(n) : 0;
        return {
          id: nid,
          level: metaLevel(nid),
          max: maxLevel(nid),
          price: nextPrice(nid),
          canBuy: canBuy(nid),
          open: isNodeOpen(nid),
          visible,
          // в окне сети, стоит на месте и достаточно крупный, чтобы попасть именно в него
          onScreen: n !== undefined && still && inside(c.x, c.y, r) && (!touch || !visible || this.tappable(n)),
          rect: { x: c.x, y: c.y, w: r * 2, h: r * 2 },
          label: { x: c.x, y: c.y, w: 0, h: 0 },
          recommended: recommendedIds().includes(nid),
        };
      }),
      detail: {
        texts: [this.detailName.text, this.detailLevel.text, this.detailEffect.text, this.detailNeed.text, this.buyLabel.text],
        result: this.detailResult.text,
        hint: this.detailHint.text,
        buy: { x: BUY_CENTER.x, y: BUY_CENTER.y, w: BUY.w, h: BUY.h },
        fits: this.detailFits(),
      },
      play: { x: PLAY.x, y: PLAY.y, w: PLAY.w, h: PLAY.h },
    };
  }

  /** Тексты карточки помещаются: последняя строка — выше метки «рекомендуем» и кнопки покупки, надпись кнопки — по её ширине. */
  private detailFits(): boolean {
    const last = [this.detailNeed, this.detailResult, this.detailEffect].find((text) => text.text !== '') ?? this.detailLevel;
    return last.y + last.height <= (this.detailHint.text === '' ? BUY_CENTER.y - BUY.h / 2 - 2 : this.detailHint.y) && this.buyLabel.displayWidth <= BUY.w - 12;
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
