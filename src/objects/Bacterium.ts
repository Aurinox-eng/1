import Phaser from 'phaser';
import { conditionArmoredHpMul, conditionHpMul, conditionMiniBossHpMul, conditionSpeedMul } from '../conditions';
import { CONFIG, type BossId, type BossSpec, type Ward } from '../config';
import { ACID_EDGES, EDGES_FROM, EDGES_TO, FLOW_EDGES } from '../level';
import { pointAt, type Edge } from '../pathing';
import { NO_BREATH, NO_FACE } from '../debug';
import { COLORS, TOWER_MARK } from '../theme';
import { artDensity, artImage, bakeArt, bakeCanvasArt, discImage, ringImage, setArt, squareBox, type ArtBox } from '../art';
import type { FxFrame } from '../effects';
import { hasLook } from '../look/battleArt';
import { type BugBar, BugView } from '../look/bugs';
import { BugSigns } from '../look/signs';
import type { TowerKey } from '../towerStats';
import { paintIce } from '../look/propArt';
import type { Tower } from './Tower';
import { bodyHalfSize, crackCount, drawCracks, drawShape, hasRadialCracks, shellWidth, SPLITTER_LOBE_OFFSET } from './bacteriumArt';
import { eggImage } from './chapter14Art';
import { fedRingImage } from './chapter15Art';
import { BLINK_EVERY_SEC, BLINK_SEC, BREATH_AMP, EYES_DRAWN, BREATH_SEC, BREATH_STEP, type Eyes, styleBodyBox, styleBodyKey, styleCh2BossKey, styleCh3BossKey, styleCh4BossKey, styleCh5BossKey, styleCh6BossKey, styleCh7BossKey, styleCh8BossKey, styleCh9BossKey, styleCh10Key, styleCh11Key, styleCh12Key, styleCh13Key, styleCh14Key, styleCh15Key, styleMergedKey } from './styleArt';
import { BOSS_TINT, CH2_BOSS_ART, CH3_BOSS_ART, CH4_BOSS_ART, CH5_BOSS_ART, CH6_BOSS_ART, CH7_BOSS_ART, CH8_BOSS_ART, CH9_BOSS_ART, CH10_BOSS_ART, CH11_BOSS_ART, CH12_BOSS_ART, CH13_BOSS_ART, CH14_BOSS_ART, CH15_BOSS_ART, bossDecorImage } from './bossDecor';
import { mergedScale } from './chapter7Art';
import { armorAuraImage } from './chapter12Art';
import { shadowHaloImage } from './chapter2Art';

export type BacteriumKind = keyof typeof CONFIG.types;

/** Необязательные свойства бактерии при выходе: множитель брони (рост с волной или уровнем), босс (таблица `bosses`), награда в монетах (уровень нового формата: доля дохода волны; иначе — из таблицы видов). */
export interface BacteriumExtra {
  armorMul?: number;
  boss?: BossId;
  /** Числа босса поверх строки таблицы `bosses` (поле волны `bossTune`). */
  bossTune?: Partial<BossSpec>;
  reward?: number;
}

/** Рамка рисунка тела типа: новая (с запасом под мягкую тень) или прежняя (`legacy`; по ней же рисуются трещины некруглых типов). */
function bodyBox(kind: BacteriumKind, legacy = false): ArtBox {
  if (!legacy) return styleBodyBox(kind);
  const { hx, hy } = bodyHalfSize(kind);
  return { x: -hx, y: -hy, w: hx * 2, h: hy * 2 };
}

/** Прозрачность тела скрытной бактерии (вид, не баланс). */
const STEALTH_ALPHA = 0.62;
/** Тело невидимой Тени: почти прозрачное (видно игроку, что она здесь, но башни её не берут). */
const HIDDEN_ALPHA = 0.18;
/** Ныряльщица в ткани (глава 11): полупрозрачная — видно, где вынырнет. */
const DIVE_ALPHA = 0.35;
/** Лёд на замороженной бактерии: полупрозрачный неровный кристалл вокруг тела, с гранями и бликом (одна картинка на радиус). */
function iceImage(scene: Phaser.Scene, radius: number): Phaser.GameObjects.Image {
  const r = Math.round(radius * 2) / 2 + 7;
  const box = squareBox(r + 4);
  if (hasLook(scene)) return artImage(scene, bakeCanvasArt(scene, `flat-ice-${r}`, box, (c) => paintIce(c, r)), box);
  const key = bakeArt(scene, `ice-${r}`, box, (g) => {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      const rr = i % 2 === 0 ? r : r * 0.8;
      pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
    }
    g.fillStyle(COLORS.ice, 0.5).fillPoints(pts, true);
    g.lineStyle(3, COLORS.iceEdge, 0.95).strokePoints(pts, true);
    g.lineStyle(2, COLORS.iceEdge, 0.5);
    for (let i = 0; i < 12; i += 2) g.lineBetween(0, 0, pts[i].x * 0.9, pts[i].y * 0.9);
    g.fillStyle(0xffffff, 0.7).fillCircle(-r * 0.4, -r * 0.45, r * 0.12);
  });
  return artImage(scene, key, box);
}

/** Сколько секунд видна вспышка «поглощено» у поглотителя. */
const ABSORB_SEC = 0.3;

/** Полоска прочности: белая картинка 32×6, левый край в (0, 0); цвет задаётся оттенком, длина — масштабом. */
const BAR_BOX: ArtBox = { x: 0, y: -3, w: 32, h: 6 };
const BAR_KEY = (scene: Phaser.Scene): string => bakeArt(scene, 'hp-bar', BAR_BOX, (g) => g.fillStyle(0xffffff, 1).fillRect(0, -3, 32, 6));

/** Толщина оболочки округляется до целого пикселя: столько разных картинок тела у типа (разница в долю пикселя не видна). */
const SHELL_STEP_PX = 1;
/** Полное HP в ключе картинки трещин округляется до четверти (от него зависит, где идут трещины у палочки и шаг между трещинами у круглых). */
const MAXHP_STEP = 0.25;

/** Картинка тела типа с оболочкой толщины sw и лицом (рисуется один раз на тип, толщину и состояние глаз). */
function bodyTexture(scene: Phaser.Scene, kind: BacteriumKind, sw: number, legacy = false, eyes: Eyes = 'open', smallFace = false): string {
  if (!legacy) return styleBodyKey(scene, kind, sw, eyes, smallFace);
  // прежний рисунок (лист образцов): свой ключ, чтобы не смешиваться с новым
  const q = Math.round(sw / SHELL_STEP_PX) * SHELL_STEP_PX;
  return bakeArt(scene, `bact-${kind}-${q}`, bodyBox(kind, true), (g) => drawShape(g, kind, q));
}

/** Картинка трещин: у круглых типов — от угла 0 (картинка поворачивается на свой угол у каждой бактерии), у остальных — на месте. */
function cracksTexture(scene: Phaser.Scene, kind: BacteriumKind, damage: number, maxHp: number): { key: string; box: ArtBox } {
  const radial = hasRadialCracks(kind);
  const hp = radial ? Math.max(3, Math.min(9, maxHp)) : kind === 'rod' ? Math.min(9, maxHp) : 0; // у палочки больше девяти мест не нужно: трещин не больше девяти
  const q = Math.round(hp / MAXHP_STEP) * MAXHP_STEP;
  const box = radial ? squareBox(CONFIG.types[kind].radius + 4) : bodyBox(kind, true);
  return { key: bakeArt(scene, `crack-${kind}-${damage}-${q}`, box, (g) => drawCracks(g, kind, damage, q, 0, true)), box };
}

/**
 * Образец бактерии для листа образцов режима проверки (`?qa&artsheet`): тело при заданном HP, трещины и лицо; legacy — прежний рисунок (до переноса стиля).
 * Центр образца — (0, 0); в игре не используется.
 */
export function bacteriumSample(scene: Phaser.Scene, kind: BacteriumKind, hp: number, maxHp: number, legacy = false, smallFace = false, face: Eyes = 'open'): Phaser.GameObjects.Container {
  const parts: Phaser.GameObjects.Image[] = [artImage(scene, bodyTexture(scene, kind, shellWidth(kind, hp, maxHp), legacy, face, smallFace), bodyBox(kind, legacy))];
  const damage = crackCount(hp, maxHp);
  if (damage > 0) {
    const { key, box } = cracksTexture(scene, kind, damage, maxHp);
    const cracks = artImage(scene, key, box);
    if (hasRadialCracks(kind)) cracks.setRotation(1);
    parts.push(cracks);
  }
  return scene.add.container(0, 0, parts);
}

/** Радиус описанного круга типа (от центра до самой дальней точки). */
export function extentOf(kind: BacteriumKind): number {
  const { radius, length } = CONFIG.types[kind];
  if (kind === 'rod' || kind === 'runner') return length / 2;
  if (kind === 'splitter') return radius * (1 + SPLITTER_LOBE_OFFSET);
  return radius;
}

/** Выбор ветки на развилке (глава 9): сцена ставит функцию; null от функции или без функции — ветка случайная. */
export type BranchPicker = (b: Bacterium, node: string, options: ReadonlyArray<Edge>) => Edge | null;
let branchPicker: BranchPicker | null = null;
export function setBranchPicker(picker: BranchPicker | null): void {
  branchPicker = picker;
}

/** Ход Бурильщика (глава 13): сцена выбирает выход хода от развилки `node` (и рисует ход); null — рыть некуда, идёт по ветке. */
export type TunnelPicker = (b: Bacterium, node: string) => { edge: Edge; s: number } | null;
let tunnelPicker: TunnelPicker | null = null;
export function setTunnelPicker(picker: TunnelPicker | null): void {
  tunnelPicker = picker;
}

/** Запас окна после льда, секунд: следующий удар приходит ровно к концу окна, а удар, оттаивание и конец окна опаздывают каждый на шаг расчёта (до 1/30 с). */
const REFREEZE_SLACK_SEC = 0.1;
/** Рядом с Вожаком палочек отдых между рывками не короче этого, секунд. */
const MIN_REST_SEC = 0.1;

/**
 * Бактерия: идёт по дорожкам от входа к организму; на каждой развилке выбирает путь случайно. Тип задаётся таблицей `types`
 * в config.ts: кокк — без особенностей; палочка делает рывки; делящаяся при гибели распадается на кокков (это делает сцена);
 * бронированная толстая и медленная; спора быстрая и глушит башни (тоже сцена). HP видно на самой бактерии: оболочка
 * истончается и появляются трещины.
 */
/** Действия лекарств, которые держатся на бактерии какое-то время. */
type SignOf = 'slow' | 'acid' | 'poison' | 'trap' | 'hold' | 'mark';

export class Bacterium {
  private static nextId = 1;
  /** Уникальный номер (нужен проверкам: отличать одну бактерию от другой). */
  readonly id = Bacterium.nextId++;
  readonly kind: BacteriumKind;
  /** Полная прочность: у слитой Сливающейся и у вобравшего босса (глава 7) растёт. */
  maxHp: number;
  /** Множитель прочности, с которым бактерия вышла (волны, в которой она родилась): дети делящейся и матки берут его, а не множитель текущей волны. */
  readonly hpMul: number;
  hp: number;
  x = 0;
  y = 0;
  /** Ребро, по которому идёт бактерия, и сколько пикселей она на нём прошла. */
  edge: Edge;
  s: number;
  /** Сколько пикселей прошла за всё время. */
  travel = 0;
  /** Идёт ли рывок (только у палочки). */
  dashing = false;
  /** Башни, которые эта бактерия уже заглушила (спора глушит каждую башню один раз). */
  readonly disabledTowers = new Set<unknown>();
  /** Радиус описанного круга, пикселей (слитая Сливающаяся крупнее, глава 7). */
  radius: number;
  /** Сколько HP снял последний удар (после брони и кислоты): по нему сцена показывает число урона. */
  lastDealt = 0;
  /** Ускорение от командира рядом (1 — нет); сцена выставляет его каждый кадр. */
  haste = 1;
  /** Сколько секунд прошло с последнего рождения (у матки). */
  brewClock = 0;
  /** Сколько секунд прошло с последней оставленной плёнки (вид «Плёнка», глава 2). */
  filmClock = 0;
  /** Яд башни «Антибиотик»: сколько секунд ещё идёт и сколько HP в секунду снимает (0 — не отравлена). Пока бактерия отравлена, она не лечится. */
  poisonLeft = 0;
  poisonDps = 0;
  /** Яд с ключом «Эпидемия»: после гибели бактерии переходит на ближайшую. */
  epidemic = false;
  /** Поглотитель: сколько ударов по бактерии было (яд не считается), сколько из них поглощено; последний удар поглощён ли. */
  hits = 0;
  absorbed = 0;
  justAbsorbed = false;
  /** Прыгун: сколько прыжков сделано. */
  leaps = 0;
  /** Конус Лампы: накопленный, ещё не показанный урон и когда (игровое время) показывалось число в прошлый раз. */
  numAcc = 0;
  numAt = -1;
  /** Мутант: вид (id) башни, ударившей по бактерии последней; null — ещё не били. Удар башни того же вида слабее (`types.mutant.memoryMul`), смена вида штрафа не даёт. */
  memory: string | null = null;
  /** Глава 10, Перевёртыш: вид башни, ударившей перед последней (другой, чем `memory`); null — не было. */
  memory2: string | null = null;
  /** Глава 10, Резистентная: сколько слоёв оболочки на рисунке (сколько раз её вид привык к башне к её выходу, 0…`resistRules.maxSteps`); выставляет сцена. */
  private resistLayers = 0;
  /** Жёсткое свойство на этом уровне (`HardWalls`, выставляет сцена при выходе): чем бактерию не ранить; null — нет. Пока свойство действует, на теле щит (`look/signs.ts`), в прежнем виде боя (`?look=0`) серое кольцо. */
  ward: Ward | null = null;
  private wardRing: Phaser.GameObjects.Image | null = null;
  /** Знаки над телом вместо колец (null — прежний рисунок): щит и лекарства, которые сейчас действуют. */
  private readonly signs: BugSigns | null;
  private readonly signBy = new Map<SignOf, TowerKey>();
  /** Ловушка Пластыря: сколько секунд бактерия ещё приклеена (0 — свободна) и сколько HP в секунду теряет. Пока приклеена, не идёт. */
  trapLeft = 0;
  trapDps = 0;
  /** Удержание антителом Сыворотки или оглушение Спрея: сколько секунд ещё стоит на месте и во сколько раз сильнее удары по ней, пока стоит («Иммунный ответ», 1 — нет). */
  holdLeft = 0;
  private holdMul = 1;
  private holdRing: Phaser.GameObjects.Image | null = null;
  /** Метка Вакцины и «Поглощение» Сорбента: сколько секунд ещё держится и во сколько раз сильнее по бактерии удары всех башен. */
  markLeft = 0;
  private markMul = 1;
  private markRing: Phaser.GameObjects.Image | null = null;
  /** Паразит: башня, к которой присосался (null — пока ни к какой или башня исчезла); выставляет сцена. */
  latchedTo: Tower | null = null;
  /** Присоски сверх первой (глава 8, Пиявка и Присосок): ещё башни, к которым присосался босс. */
  latchedMore: Tower[] = [];
  /** Глава 9: ветка, выбранная (или заранее назначенная) на развилке `node`, — по ней же идут ведомые; null — ещё не выбирал. */
  forkChoice: { node: string; edge: Edge } | null = null;
  /** Глава 9, Лабиринт (`pickBranch: 'spawn'`): башни на поле в момент выхода босса — по ним он выбирает ветки (x, y, дальность, пикселей); null — по башням в момент развилки. */
  routeTowers: ReadonlyArray<{ x: number; y: number; reach: number }> | null = null;
  /** Босс (строка таблицы `bosses`) и его id; у обычной бактерии — null. */
  readonly boss: BossSpec | null;
  readonly bossId: BossId | null;
  /** Босс-двойник: тело своего цвета и свой отличительный элемент (режим проверки читает в снимке). */
  decorated = false;
  /** Монет за уничтожение (у слитой Сливающейся — сумма наград слившихся). */
  reward: number;
  /** Во сколько раз чаще идут рывки (палочка рядом с Вожаком палочек); сцена выставляет каждый кадр. */
  dashRate = 1;
  /** Босс: часы выпуска бактерий, выпустил ли уже бактерий на доле прочности `burstAt`. */
  spawnClock = 0;
  burstDone = false;
  /** Ключ «Хрупкость» Холода: во сколько раз сильнее удары по замёрзшей (1 — нет). */
  private brittleMul = 1;
  /** Ключ «Прожектор» Лампы: сколько секунд ещё и во сколько раз сильнее удары по бактерии в круге Лампы. */
  private spotLeft = 0;
  private spotMul = 1;
  /** Ключ «Сквозной разряд» Шприца: сколько секунд бактерия ещё без брони. */
  private armorBreakLeft = 0;
  /** Сколько секунд прошло с оттаивания: повторная заморозка — не раньше чем через `thawGap`. */
  private sinceThaw = Infinity;
  /** Окно после льда: сколько секунд бактерия не замерзает снова (задаёт заморозившая башня). */
  private thawGap = 0;
  /** Множитель брони вида (рост с волной или уровнем); дети делящейся и босса берут его у родителя. */
  readonly armorMul: number;
  /** Капсула Матки роя: сколько секунд ещё неуязвима, часы до следующей капсулы, картинка пузыря. */
  private capsuleLeft = 0;
  private capsuleClock = 0;
  private bubble: Phaser.GameObjects.Image | null = null;
  /** Во сколько раз рисунок тела крупнее вида-основы (босс — `bossRules.scale`). */
  private readonly visual: number;
  /** Тело и трещины лежат в своём контейнере: его масштаб — размер босса и сплющивание при рывке; кольца и полоска — в общем, без масштаба. */
  private readonly shape: Phaser.GameObjects.Container;

  private baseSpeed: number;
  /** Скорость в последнем шаге со всеми множителями, пикселей в секунду; 0 — стоит. */
  pace = 0;
  /** Замедление от «Сиропа»: сколько секунд ещё действует и во сколько раз медленнее идёт (1 — не замедлена). */
  private slowLeft = 0;
  private slowBy = 1;
  /** Сколько ещё секунд действует замедление лужей Сиропа: только оно снимает жёсткое свойство бегуна (решение владельца 28 октября 2026, сообщение 3, п. 4). */
  private puddleSlowLeft = 0;
  /** Заморожена Холодом с умением ★8 «не лечится» (ранг опыта): лечение не действует, пока лёд не растает. */
  private noHealFrozen = false;
  /** Замедление после оттаивания («Долгий мороз»): секунд и во сколько раз медленнее. */
  private thawSlowSec = 0;
  private thawSlowFactor = 1;
  private slowRing: Phaser.GameObjects.Image | null = null;
  /** «Кислота» Шипучки: сколько секунд ещё действует и во сколько раз сильнее удары по этой бактерии. */
  private acidLeft = 0;
  /** Сколько секунд ещё подсвечена Лампой (только скрытные); пока > 0, башни видят её на полном радиусе. */
  private litLeft = 0;
  private acidBy = 1;
  private acidRing: Phaser.GameObjects.Image | null = null;
  /** Зелёное кольцо яда и светло-розовое кольцо «поглощено» (держится absorbLeft секунд). */
  private poisonRing: Phaser.GameObjects.Image | null = null;
  private absorbRing: Phaser.GameObjects.Image | null = null;
  private absorbLeft = 0;
  /** Заморозка Холода: сколько секунд ещё стоит на месте и картинка льда. */
  private freezeLeft = 0;
  private ice: Phaser.GameObjects.Image | null = null;
  /** Кольцо липучки на приклеенной бактерии; метка вида башни мутанта (подложка и точка). */
  private trapRing: Phaser.GameObjects.Image | null = null;
  private markBack: Phaser.GameObjects.Image | null = null;
  private markDot: Phaser.GameObjects.Image | null = null;
  /** Часы прыжков (у прыгуна свой сдвиг, чтобы прыжки не шли в ногу). */
  private leapClock: number;
  /** Какое HP показано на теле (перерисовываем при заметном изменении: лечение идёт каждый кадр). */
  private drawnHp: number;
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  /** Тело и трещины — готовые картинки (см. art.ts); показанные ключи, чтобы не менять картинку без нужды. */
  private readonly body: Phaser.GameObjects.Image;
  private readonly cracks: Phaser.GameObjects.Image;
  /** Бактерия нового вида (null — прежний рисунок тела с трещинами). */
  private readonly look: BugView | null;
  /** Дыхание: масштаб картинок тела и трещин пульсирует на ±BREATH_AMP (внешний контейнер не трогаем: его масштаб использует рывок и прыжок); показатель округлён до шага BREATH_STEP,
   *  чтобы масштаб менялся не каждый кадр, а лишь когда изменение заметно (вложенной группы нет: лишний объект и пересчёт трёх преобразований на каждую бактерию стоили заметной доли кадра). */
  private breathK = 1;
  private breathClock = 0;
  private readonly breathSec: number;
  private readonly breathPhase = Math.random() * Math.PI * 2;
  /** Моргание: через сколько секунд следующее и сколько ещё глаза закрыты (0 — открыты). */
  private blinkIn = 0;
  private blinkLeft = 0;
  private eyesShut = false;
  /** Полоска прочности под телом: появляется, когда бактерию задели (две картинки: подложка и заливка). */
  private barBack: Phaser.GameObjects.Image | null = null;
  private barFill: Phaser.GameObjects.Image | null = null;
  /** Полоска прочности плоского боя. */
  private lookBar: BugBar | null = null;
  private bodyKey = '';
  private cracksKey = '';
  private readonly seed = Math.random() * Math.PI * 2;
  /** Часы рывков: у каждой палочки свой сдвиг, чтобы рывки не шли в ногу. */
  private dashClock: number;

  /**
   * @param layer контейнер мира, в который кладётся бактерия
   * @param edge ребро, на котором бактерия появляется, и s — расстояние от его начала
   */
  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    kind: BacteriumKind,
    edge: Edge,
    s = 0,
    /** Множитель прочности (рост от волны к волне). */
    hpMul = 1,
    extra: BacteriumExtra = {},
  ) {
    this.scene = scene;
    this.kind = kind;
    this.hpMul = hpMul;
    const cfg = CONFIG.types[kind];
    this.bossId = extra.boss ?? null;
    this.boss = this.bossId ? (extra.bossTune ? { ...CONFIG.bosses[this.bossId], ...extra.bossTune } : CONFIG.bosses[this.bossId]) : null;
    this.stopLeft = this.boss ? CONFIG.bossRules.stopMaxSec : CONFIG.combat.stopTotalSec;
    this.armorMul = extra.armorMul ?? 1;
    this.reward = extra.reward ?? cfg.reward;
    this.visual = this.boss ? CONFIG.bossRules.scale * (this.boss.sizeMul ?? 1) : 1;
    // «Флора» (уровень 13): прочность бактерий и боссов больше; «Лимфоузлы» (уровень 23) — мини-боссов; «Корка» (уровень 8) — Бронированных
    const own = this.boss ? this.boss.hp * (this.boss.lifeDamage >= 0 ? conditionMiniBossHpMul() : 1) : cfg.hp * hpMul * (kind === 'armored' ? conditionArmoredHpMul() : 1);
    this.maxHp = own * conditionHpMul();
    this.hp = this.maxHp;
    this.radius = extentOf(kind) * this.visual;
    const spread = this.boss ? 1 : 1 + (Math.random() * 2 - 1) * CONFIG.bacteria.speedSpread;
    this.baseSpeed = CONFIG.bacteria.baseSpeed * (this.boss ? this.boss.speedFactor : cfg.speedFactor) * spread * conditionSpeedMul();
    this.dashClock = Math.random() * Math.max(1, this.dashEvery);
    this.leapClock = Math.random() * Math.max(0, cfg.leapEverySec);
    this.edge = edge;
    this.s = Math.max(0, Math.min(edge.length, s));

    const box = bodyBox(kind);
    this.look = BugView.of(scene, kind, this.bossId, cfg.radius);
    this.body = this.look?.body ?? artImage(scene, this.bodyArtKey(), box);
    this.cracks = artImage(scene, this.look ? '__WHITE' : this.bodyArtKey(), box).setVisible(false);
    // Круглые типы: трещины повёрнуты на свой угол у каждой бактерии (как раньше: от угла seed)
    if (hasRadialCracks(kind)) this.cracks.setRotation(this.seed);
    this.breathSec = BREATH_SEC[kind][0] + Math.random() * (BREATH_SEC[kind][1] - BREATH_SEC[kind][0]);
    this.blinkIn = BLINK_EVERY_SEC[0] + Math.random() * (BLINK_EVERY_SEC[1] - BLINK_EVERY_SEC[0]);
    this.shape = scene.add.container(0, 0, [...(this.look?.parts ?? [this.body]), this.cracks]).setScale(this.visual);
    // Боссы-двойники (одно тело с другим боссом): свой цвет тела и свой отличительный элемент (решение владельца 28 октября 2026, сообщение 1, п. 2)
    const tint = this.bossId ? BOSS_TINT[this.bossId] : undefined;
    if (this.bossId && tint !== undefined) {
      this.decorated = true; // в новом виде рисунок свой у каждого босса (src/look/bugBosses.ts): красить общее тело не нужно
      if (!this.look) {
        this.body.setTint(tint);
        this.cracks.setTint(tint);
        const decor = bossDecorImage(scene, this.bossId, cfg.radius);
        if (decor) this.shape.add(decor);
      }
    }
    // Тень (мини-босс главы 2): рваный дымный ореол под телом
    if (this.bossId === 'shadow' && !this.look) this.shape.addAt(shadowHaloImage(scene, cfg.radius), 0);
    this.container = scene.add.container(0, 0, [this.shape]);
    this.signs = this.look ? new BugSigns(scene, this.container, this.boss ? 1.5 : 1, Math.max(0.8, Math.min(1.9, this.radius / 32))) : null;
    // Босс: кольцо своего цвета вокруг тела
    if (this.boss && !this.look) this.container.add(ringImage(scene, 0, 0, this.radius + 10, 6, this.boss.color, 0.95));
    // Лекарь: кольцо-аура радиуса лечения, командир — радиуса ускорения (под телом); Знахарь (босс на теле Лекаря) сам не лечит, круга у него нет
    if (cfg.healRadius > 0 && !this.boss) {
      const aura = discImage(scene, cfg.healRadius, COLORS.aura, 0.07, COLORS.aura, 3, 0.38);
      this.container.addAt(aura, 0);
    }
    if (this.hasteAura().radius > 0) {
      this.hasteRing = discImage(scene, this.hasteAura().radius, COLORS.haste, 0.06, COLORS.haste, 3, 0.42);
      this.container.addAt(this.hasteRing, 0);
    }
    // Щитоносец, Бастион, Цитадель: кольцо, внутри которого соседи в броне
    if (kind === 'shielder') {
      const reach = CONFIG.shieldRules.radiusPx;
      this.shieldAura = (this.look ? discImage(scene, reach, this.look.color, 0.06, this.look.color, 3, 0.42) : armorAuraImage(scene, reach)).setVisible(this.shieldGives > 0);
      this.container.addAt(this.shieldAura, 0);
    }
    // Скрытная: тело полупрозрачное
    if (cfg.stealth > 0) {
      this.body.setAlpha(STEALTH_ALPHA);
      this.cracks.setAlpha(STEALTH_ALPHA);
    }
    layer.add(this.container);
    this.drawnHp = this.hp;
    this.place();
    this.redraw();
  }

  /** Тело нового образа, как оно стоит сейчас (для вспышки гибели); null — прежний рисунок. */
  get lastFrame(): FxFrame | null {
    if (!this.look) return null;
    const { texture, frame, originX, originY, scaleX } = this.look.body;
    return { key: texture.key, frame: frame.name, originX, originY, scale: scaleX * this.shape.scaleX, rotation: this.shape.rotation };
  }

  /** Сколько пикселей осталось до организма по самому короткому пути (чем меньше, тем бактерия опаснее). */
  get remaining(): number {
    return this.edge.length - this.s + this.edge.remainingAtEnd + (this.tunnel ? this.tunnel.length - this.tunnel.done : 0);
  }

  /** Идёт ли бактерия замедленной (попала под «Сироп»). */
  get slowed(): boolean {
    return this.slowLeft > 0;
  }

  /** Замедлена лужей Сиропа (с окном после выхода из неё): только это снимает жёсткое свойство бегуна; замедление после льда — нет. */
  get puddleSlowed(): boolean {
    return this.puddleSlowLeft > 0;
  }

  /**
   * Замедлить: идёт в `factor` раз медленнее `seconds` секунд. Повторное попадание не усиливает замедление (берётся сильнейшее)
   * и продлевает время до `seconds`, но не суммируется.
   */
  slow(factor: number, seconds: number, puddle = false, by: TowerKey = 'syrup'): void {
    if (factor >= 1 || seconds <= 0 || this.hp <= 0 || CONFIG.types[this.kind].slowImmune > 0) return;
    // Вожак палочек замедляется не сильнее своего предела
    if (this.boss?.slowFloor) factor = Math.max(factor, this.boss.slowFloor);
    if (factor >= 1) return;
    if (puddle) this.puddleSlowLeft = Math.max(this.puddleSlowLeft, seconds);
    this.slowBy = this.slowLeft > 0 ? Math.min(this.slowBy, factor) : factor;
    this.slowLeft = Math.max(this.slowLeft, seconds);
    if (this.signs) return this.sign('slow', by);
    if (!this.slowRing) {
      this.slowRing = ringImage(this.scene, 0, 0, this.radius + 8, 4, COLORS.slowRing, 0.9);
      this.container.add(this.slowRing);
    }
    this.slowRing.setVisible(true);
  }

  /** Кислота (Шипучка, «Жгучая капля» Капельницы; `by` — чей значок над телом): следующие `seconds` секунд любой урон по бактерии в `mul` раз сильнее (берётся сильнейшая, время продлевается). */
  expose(mul: number, seconds: number, by: TowerKey = 'fizz'): void {
    if (mul <= 1 || seconds <= 0 || this.hp <= 0) return;
    this.acidBy = this.acidLeft > 0 ? Math.max(this.acidBy, mul) : mul;
    this.acidLeft = Math.max(this.acidLeft, seconds);
    if (this.signs) return this.sign('acid', by);
    if (!this.acidRing) {
      this.acidRing = ringImage(this.scene, 0, 0, this.radius + 4, 3, COLORS.acid, 0.9);
      this.container.add(this.acidRing);
    }
    this.acidRing.setVisible(true);
  }

  /**
   * Яд: следующие `seconds` секунд бактерия теряет `dps` HP в секунду (броню не учитывает) и не лечится. Повторный укол продлевает время до `seconds`
   * (не суммируя) и берёт большую силу. `epidemic` — яд наложил Антибиотик с ключом «Эпидемия»: после гибели он перейдёт на соседа.
   */
  poison(dps: number, seconds: number, epidemic = false): void {
    if (dps <= 0 || seconds <= 0 || this.hp <= 0) return;
    this.epidemic = this.poisonLeft > 0 ? this.epidemic || epidemic : epidemic;
    this.poisonDps = this.poisonLeft > 0 ? Math.max(this.poisonDps, dps) : dps;
    this.poisonLeft = Math.max(this.poisonLeft, seconds);
    if (this.signs) return this.sign('poison', 'antibiotic');
    if (!this.poisonRing) {
      this.poisonRing = ringImage(this.scene, 0, 0, this.radius + 11, 3, COLORS.poison, 0.9);
      this.container.add(this.poisonRing);
    }
    this.poisonRing.setVisible(true);
  }

  /** Идёт ли яд. */
  get poisoned(): boolean {
    return this.poisonLeft > 0;
  }

  /**
   * Во сколько раз сильнее любой урон по бактерии сейчас: кислота (Шипучка, «Жгучая капля» Капельницы), «Прожектор» Лампы, метка (Вакцина, «Поглощение» Сорбента),
   * «Хрупкость» Холода, пока бактерия во льду, и умения восьмой звезды Сыворотки и Сорбента, пока они её держат.
   * Действует на удары, на яд Антибиотика и на урон Пластыря (решения владельца 28 декабря 2026; прежде — только на удары).
   */
  private get weakness(): number {
    const marks = (this.acidLeft > 0 ? this.acidBy : 1) * this.spotMul * (this.markLeft > 0 ? this.markMul : 1);
    return marks * (this.freezeLeft > 0 ? this.brittleMul : 1) * (this.holdLeft > 0 ? this.holdMul : 1);
  }

  /** Один кадр яда: снимает HP за прошедшее время (не больше оставшегося времени яда); `mul` — память Вакцины о виде. Возвращает true, если бактерия погибла от яда. */
  tickPoison(dt: number, mul = 1): boolean {
    if (this.poisonLeft <= 0) return false;
    const step = Math.min(dt, this.poisonLeft);
    this.poisonLeft -= dt;
    const died = this.drain(this.poisonDps * step * this.weakness * mul);
    if (this.poisonLeft <= 0) {
      this.poisonLeft = 0;
      this.poisonDps = 0;
      this.poisonRing?.setVisible(false);
      this.sign('poison', null);
    }
    return died;
  }

  /** Можно ли заморозить сейчас: вид замерзает, бактерия не заморожена и окно после прошлого льда (`thawGap`) прошло. */
  get freezable(): boolean {
    return this.hp > 0 && !this.tunnel && this.freezeLeft <= 0 && CONFIG.types[this.kind].freezeImmune === 0 && this.sinceThaw >= this.thawGap - REFREEZE_SLACK_SEC;
  }

  /** Заморозка: бактерия стоит на месте `seconds` секунд (только если `freezable`), потом `gapSec` секунд не замерзает; `brittle` — во сколько раз сильнее удары по ней, пока заморожена (ключ «Хрупкость»). */
  freeze(seconds: number, gapSec: number, brittle = 1, thawSlowSec = 0, thawSlowFactor = 1, noHeal = false): void {
    if (seconds <= 0 || !this.freezable) return;
    this.freezeLeft = seconds;
    this.thawGap = gapSec;
    this.noHealFrozen = noHeal;
    this.brittleMul = brittle;
    this.thawSlowSec = thawSlowSec;
    this.thawSlowFactor = thawSlowFactor;
    if (!this.ice) {
      this.ice = iceImage(this.scene, this.radius);
      this.container.add(this.ice);
    }
    this.ice.setVisible(true);
  }

  /** Заморожена ли бактерия. */
  get frozen(): boolean {
    return this.freezeLeft > 0;
  }

  /** Сколько секунд ещё заморожена (0 — нет); для проверок. */
  get frozenFor(): number {
    return this.freezeLeft;
  }

  /** Сколько секунд бактерию ещё можно продержать на месте: пока приклеена или под антителом, запас тратится. У босса он на ходу растёт (`bossRules.stopPerWalk`), у обычной один на всю дорогу (`combat.stopTotalSec`). */
  private stopLeft: number;

  /** Можно ли сейчас остановить бактерию на `seconds` секунд: босса, которого только что держали, — нет, он сначала идёт; обычную — пока её запас не кончился. Пластырь ждёт или клеит другую, антитело летит дальше. */
  canStop(seconds: number): boolean {
    return this.boss ? this.stopLeft >= Math.min(seconds, CONFIG.bossRules.stopMaxSec) : this.stopLeft > 0;
  }

  /** Сколько из `seconds` секунд простоит эта бактерия (ловушка Пластыря, антитело Сыворотки, оглушение Спрея, стоянка у Сорбента): не больше своего запаса. */
  private stopFor(seconds: number): number {
    return Math.min(seconds, this.stopLeft);
  }

  /** Ловушка: бактерия приклеена на `seconds` секунд (не дольше запаса, `stopFor`) и теряет `dps` HP в секунду (броню не учитывает). Не действует на тех, кто не липнет (`trapImmune`). */
  trap(seconds: number, dps: number): void {
    seconds = this.stopFor(seconds);
    if (seconds <= 0 || this.hp <= 0 || this.tunnel || CONFIG.types[this.kind].trapImmune > 0) return;
    this.trapLeft = Math.max(this.trapLeft, seconds);
    this.trapDps = Math.max(this.trapDps, dps);
    if (this.signs) return this.sign('trap', 'patch');
    if (!this.trapRing) {
      this.trapRing = ringImage(this.scene, 0, 0, this.radius + 6, 3, COLORS.patch, 0.95);
      this.container.add(this.trapRing);
    }
    this.trapRing.setVisible(true);
  }

  /** Отклеить от Пластыря (Бульдозер, глава 6): ловушка снята сразу. */
  unstick(): void {
    if (this.trapLeft <= 0) return;
    this.trapLeft = 0;
    this.trapDps = 0;
    this.trapRing?.setVisible(false);
    this.sign('trap', null);
  }

  /** Часы облака на ходу (Ядовитое облако) и облака под башней (Кислотник): сцена прибавляет время и ставит облако, когда набралось. */
  cloudClock = 0;
  towerCloudClock = 0;

  /** Облако на ходу (мини-босс Ядовитое облако, глава 6): раз в everySec секунд; null — не оставляет. */
  get cloudPlan(): { everySec: number; radiusMul: number } | null {
    const every = this.boss?.cloudEverySec ?? 0;
    return every > 0 && this.hp > 0 ? { everySec: every, radiusMul: this.boss?.cloudRadiusMul ?? 1 } : null;
  }

  /** Облако под ближайшей башней (Кислотник в первой фазе, глава 6): раз в everySec секунд; null — нет. */
  get towerCloudPlan(): { everySec: number; radiusMul: number } | null {
    if (!this.boss || this.hp <= 0) return null;
    const p = this.phase();
    const every = p?.towerCloudEverySec ?? this.boss.towerCloudEverySec ?? 0;
    return every > 0 ? { everySec: every, radiusMul: this.boss.cloudRadiusMul ?? 1 } : null;
  }

  /** Круг стирания луж (Таран — своим телом, Бульдозер и Кислотник — `eraseRadius`, глава 6): радиус, пикселей; 0 — не стирает. freeTraps — отклеивает соседей. */
  get erasePlan(): { radius: number; freeTraps: boolean } | null {
    if (this.hp <= 0) return null;
    if (this.boss?.eraseRadius) return { radius: this.boss.eraseRadius, freeTraps: this.boss.freeTraps ?? false };
    return this.kind === 'ram' ? { radius: this.radius * 0.35 + CONFIG.ramRules.eraseExtraPx, freeTraps: false } : null;
  }

  /** Сливающаяся (глава 7): сколько Сливающихся в этой (1 — одна); сколько бактерий вобрал босс (Ком, Слиток). */
  merges = 1;
  engulfed = 0;
  /** Сколько прочности босс вобрал. */
  private swallowed = 0;
  /** Сливающаяся догоняет другую впереди (`mergerRules.seekMul`; 1 — нет): сцена выставляет каждый кадр. */
  mergeSeek = 1;

  /** Может ли слиться с другой Сливающейся (не босс, жива, в ней меньше `mergerRules.maxCount`). */
  get canMerge(): boolean {
    return this.kind === 'merger' && !this.boss && this.hp > 0 && this.merges < CONFIG.mergerRules.maxCount;
  }

  /**
   * Слияние (глава 7): эта Сливающаяся забирает другую — прочность (полная и оставшаяся), награда и жизни (`lifeDamage`) складываются, скорость — медленной из двух,
   *  тело крупнее (`mergedScale`). Другую сцена убирает с поля без награды.
   */
  mergeWith(other: Bacterium): void {
    this.merges += other.merges;
    this.maxHp += other.maxHp;
    this.hp += other.hp;
    this.reward += other.reward;
    this.baseSpeed = Math.min(this.baseSpeed, other.baseSpeed);
    const k = mergedScale(this.merges);
    this.radius = extentOf(this.kind) * this.visual * k;
    this.shape.setScale(this.visual * k);
    this.drawnHp = this.hp;
    this.redraw();
    this.updateBar();
  }

  /** Вбирание (глава 7, Ком и Слиток в первой фазе): null — не вбирает; miniBosses — вбирает и мини-боссов (усиленный Слиток). */
  /** Присоска (Паразит; глава 8 — Пиявка и Присосок с учётом фазы): к скольким башням ближе radius присасывается, пауза каждой ×mul; null — не присасывается. */
  get latchPlan(): { targets: number; radius: number; mul: number } | null {
    if (this.hp <= 0) return null;
    const type = CONFIG.types[this.kind];
    if (!this.boss) return type.latchRadius > 0 ? { targets: 1, radius: type.latchRadius, mul: type.latchMul } : null;
    const targets = this.phase()?.latchTargets ?? this.boss.latchTargets ?? (type.latchRadius > 0 ? 1 : 0);
    if (targets <= 0) return null;
    return { targets, radius: this.boss.latchRadius ?? type.latchRadius, mul: this.boss.latchMul ?? type.latchMul };
  }

  /** Толчок при гибели (Подрывник; глава 8 — Фугас): радиус и сдвиг вперёд по дорожке, пикселей; null — не толкает. */
  /** Выбор ветки по башням (глава 9: Следопыт, Проводник, Лабиринт): 'live' — по башням в момент развилки, 'spawn' — по башням в момент выхода; null — ветку выбирает случай или ведущий. */
  get pickMode(): 'spawn' | 'live' | null {
    if (this.kind !== 'tracker') return null;
    return this.boss ? (this.boss.pickBranch ?? 'live') : 'live';
  }

  /** Ведение (глава 9: Следопыт, Проводник, Лабиринт с учётом фазы): радиус, пикселей, и ведёт ли мини-боссов; null — не ведёт. */
  get leadPlan(): { radius: number; miniBosses: boolean } | null {
    if (this.hp <= 0) return null;
    if (this.boss) {
      const radius = this.phase()?.leadRadius ?? this.boss.leadRadius ?? 0;
      return radius > 0 ? { radius, miniBosses: this.boss.leadMiniBosses ?? false } : null;
    }
    return this.kind === 'tracker' ? { radius: CONFIG.trackerRules.followRadiusPx, miniBosses: false } : null;
  }

  get pushPlan(): { radius: number; px: number } | null {
    if (this.boss) return this.boss.pushPx ? { radius: this.boss.pushRadius ?? CONFIG.popperRules.radiusPx, px: this.boss.pushPx } : null;
    return this.kind === 'popper' ? { radius: CONFIG.popperRules.radiusPx, px: CONFIG.popperRules.pushPx } : null;
  }

  get engulfPlan(): { miniBosses: boolean } | null {
    if (!this.boss || this.hp <= 0) return null;
    const on = this.phase()?.engulf ?? this.boss.engulf ?? false;
    return on && this.engulfRoom > 0 ? { miniBosses: this.boss.engulfMiniBosses ?? false } : null;
  }

  /** Сколько прочности босс ещё может вобрать, HP: до `engulfMaxMul` начальных (у строки босса нет предела — без него). */
  private get engulfRoom(): number {
    return (this.maxHp - this.swallowed) * ((this.boss?.engulfMaxMul ?? Infinity) - 1) - this.swallowed;
  }

  /** Вобрать бактерию (глава 7): её оставшаяся прочность прибавляется к прочности босса (и к полной тоже). Другую сцена убирает с поля без награды. */
  engulf(other: Bacterium): void {
    const add = Math.min(this.engulfRoom, Math.max(0, other.hp));
    this.swallowed += add;
    this.maxHp += add;
    this.hp += add;
    this.engulfed++;
    this.drawnHp = this.hp;
    this.redraw();
    this.updateBar();
  }

  /** Приклеена ли бактерия. */
  get trapped(): boolean {
    return this.trapLeft > 0;
  }

  /** Один кадр ловушки: снимает HP за прошедшее время (не больше оставшегося); `mul` — память Вакцины о виде. Возвращает true, если бактерия погибла. */
  tickTrap(dt: number, mul = 1): boolean {
    if (this.trapLeft <= 0) return false;
    const step = Math.min(dt, this.trapLeft);
    this.trapLeft -= dt;
    const died = this.drain(this.trapDps * step * this.weakness * mul);
    if (this.trapLeft <= 0) {
      this.trapLeft = 0;
      this.trapDps = 0;
      this.trapRing?.setVisible(false);
      this.sign('trap', null);
    }
    return died;
  }

  /** Стоит ли бактерия на месте (заморожена, приклеена, удержана антителом или оглушена Спреем): у неё не идут рывки, прыжки и рождение. */
  get held(): boolean {
    return this.freezeLeft > 0 || this.trapLeft > 0 || this.holdLeft > 0;
  }

  /** Удержание: бактерия стоит на месте `seconds` секунд (антитело Сыворотки, оглушение Спрея); `damageMul` — во сколько раз сильнее удары по ней, пока стоит. */
  hold(seconds: number, damageMul = 1, by: TowerKey = 'serum'): void {
    seconds = this.stopFor(seconds);
    if (seconds <= 0 || this.hp <= 0) return;
    this.holdLeft = Math.max(this.holdLeft, seconds);
    this.holdMul = Math.max(this.holdMul, damageMul);
    if (this.signs) return this.sign('hold', by);
    if (!this.holdRing) {
      this.holdRing = ringImage(this.scene, 0, 0, this.radius + 7, 3, COLORS.serum, 0.95);
      this.container.add(this.holdRing);
    }
    this.holdRing.setVisible(true);
  }

  /** Метка: `seconds` секунд удары всех башен по бактерии сильнее в `mul` раз (Вакцина, «Поглощение» Сорбента); метки не складываются — берётся сильнейшая и дольшая. */
  mark(seconds: number, mul: number, by: TowerKey = 'vaccine'): void {
    if (seconds <= 0 || mul <= 1 || this.hp <= 0) return;
    this.markMul = this.markLeft > 0 ? Math.max(this.markMul, mul) : mul;
    this.markLeft = Math.max(this.markLeft, seconds);
    if (this.signs) return this.sign('mark', by);
    if (!this.markRing) {
      this.markRing = ringImage(this.scene, 0, 0, this.radius + 4, 2.5, COLORS.vaccine, 0.9);
      this.container.add(this.markRing);
    }
    this.markRing.setVisible(true);
  }

  /** Встаёт в ту же точку дорожки, что и бактерия `to` (ребро, место на нём и пройденный путь). */
  moveTo(to: Bacterium): void {
    if (this.hp <= 0 || to === this || this.tunnel || to.tunnel) return;
    this.edge = to.edge;
    this.s = to.s;
    this.travel = to.travel;
    this.place();
  }

  /** Сколько раз бактерию уже стягивал Сорбент и тянул ли он её назад, от организма. */
  private pulls = 0;
  private pulledBack = false;

  /**
   * Стягивание Сорбентом: бактерия встаёт в точку `to`. Возвращает, сколько секунд ей стоять: каждая следующая стоянка той же бактерии короче прошлой в `sorbent.repeatMul` раз.
   * Назад, от организма, её тянет только один раз, дальше она стоит там, где её застали: иначе прокачанный Сорбент держал бы бактерий на дорожке вечно.
   */
  pullTo(to: Bacterium, seconds: number): number {
    const back = this.remaining < to.remaining;
    if (!back || !this.pulledBack) this.moveTo(to);
    this.pulledBack ||= back;
    return seconds * CONFIG.sorbent.repeatMul ** this.pulls++;
  }

  /** Сколько раз бактерию уже отбросил Спрей. */
  pushes = 0;

  /**
   * Отброс назад по дорожке на `distance` пикселей (Спрей): через начала рёбер и слияния — на случайное входящее ребро; у входа карты — не дальше начала.
   * Каждый следующий отброс той же бактерии слабее прошлого в `spray.repeatMul` раз, каким бы Спреем она ни отброшена.
   */
  pushBack(distance: number): void {
    if (distance <= 0 || this.hp <= 0 || this.tunnel) return;
    distance *= CONFIG.spray.repeatMul ** this.pushes++;
    this.s -= distance;
    this.travel = Math.max(0, this.travel - distance);
    while (this.s < 0) {
      const prev = EDGES_TO[this.edge.from];
      if (!prev || prev.length === 0) {
        this.s = 0;
        break;
      }
      this.edge = prev[Math.floor(Math.random() * prev.length)];
      this.s += this.edge.length;
    }
    this.place();
  }

  /** Мутант запомнил, что по нему ударила башня вида `towerId`: рядом с полоской прочности загорается цветная метка этого вида. */
  remember(towerId: string): void {
    if (towerId !== this.memory) this.memory2 = this.memory;
    this.memory = towerId;
    if (!this.markBack || !this.markDot) {
      const dotKey = bakeArt(this.scene, 'mark-dot', squareBox(9), (g) => g.fillStyle(0xffffff, 1).fillCircle(0, 0, 9));
      this.markBack = artImage(this.scene, dotKey, squareBox(9)).setTint(0x0b1020).setAlpha(0.85);
      this.markDot = artImage(this.scene, dotKey, squareBox(9)).setScale(0.7 / artDensity(dotKey));
      const x = -Math.max(30, this.radius * 1.6) / 2 - 11;
      const y = this.radius + 9;
      this.markBack.setPosition(x, y);
      this.markDot.setPosition(x, y);
      this.container.add([this.markBack, this.markDot]);
    }
    this.markDot.setTint(TOWER_MARK[towerId] ?? 0xffffff);
  }

  /** Память вида (Мутант; глава 10 — Хамелеон, Перевёртыш): множитель удара башни запомненного вида (0 — памяти нет). */
  get memoryMul(): number {
    return this.boss?.memoryMul ?? CONFIG.types[this.kind].memoryMul;
  }

  /** Ослаблен ли удар башни вида `towerId` памятью вида: последний вид, у Перевёртыша во второй фазе — два последних. */
  memoryResists(towerId: string): boolean {
    if (this.memoryMul <= 0) return false;
    if (this.memory === towerId) return true;
    const kinds = this.boss ? (this.phase()?.memoryKinds ?? this.boss.memoryKinds ?? 1) : 1;
    return kinds >= 2 && this.memory2 === towerId;
  }

  /** Что нарисовано сейчас (режим проверки читает в снимке): доля прочности на полоске под телом (null — полоски нет) и слои привыкания на Резистентной. */
  get barShare(): number | null {
    return this.lookBar?.shown ?? null;
  }
  get crustLayers(): number {
    return this.look?.layers ?? 0;
  }

  /** Глава 10: слои оболочки Резистентной (рисунок меняется сразу). */
  setResistLayers(n: number): void {
    if (n === this.resistLayers) return;
    this.resistLayers = n;
    if (this.look) this.look.setCrust(n, this.shape);
    else this.applyBody();
  }

  /** Числа текущей фазы босса (последняя фаза, до доли прочности которой он опустился); у обычной бактерии и босса без фаз — null. */
  private phase(): NonNullable<BossSpec['phases']>[number] | null {
    const phases = this.boss?.phases;
    if (!phases) return null;
    const i = this.phaseIndex;
    return i > 0 ? phases[i - 1] : null;
  }

  /** Достигнутая фаза босса: самолечение её не откатывает (находка аудита MASTER-0018, решение владельца 28 октября 2026, сообщение 2, п. 5). */
  private phaseReached = 0;

  /** Босс в последней фазе (у босса без фаз — нет). */
  get inFinalPhase(): boolean {
    const count = this.boss?.phases?.length ?? 0;
    return count > 0 && this.phaseIndex >= count;
  }

  /** Действует ли сейчас жёсткое свойство (для щита): бегун вне лужи, бронированный с бронёй, слизень, босс в последней фазе. */
  get guarded(): boolean {
    switch (this.ward) {
      case 'slow': return !this.puddleSlowed;
      case 'pierce': return this.armor > 0;
      case 'beam': case 'memory': return true;
      case 'area': return this.inFinalPhase;
      default: return false;
    }
  }

  /** Номер фазы босса (0 — первая). */
  get phaseIndex(): number {
    const phases = this.boss?.phases;
    if (!phases) return 0;
    const share = this.hp / this.maxHp;
    this.phaseReached = Math.max(this.phaseReached, phases.filter((p) => share <= p.below).length);
    return this.phaseReached;
  }

  /** Броня сейчас: у босса — из таблицы или фазы; у вида — из таблицы, с ростом по волне или уровню; под «Сквозным разрядом» — 0. */
  get armor(): number {
    if (this.armorBreakLeft > 0) return 0;
    if (this.boss) return (this.phase()?.armor ?? this.boss.armor) + this.armorGift;
    return CONFIG.types[this.kind].armor * this.armorMul + this.armorGift;
  }

  /** Прибавка к броне от Щитоносца, Бастиона или Цитадели рядом (глава 12): сцена выставляет каждый кадр (сильнейшая). */
  armorGift = 0;
  /** Щит погашен отбросом Спрея («Смыв»): осталось секунд. */
  shieldOffLeft = 0;

  /** Сколько брони даёт соседям сейчас (глава 12): у Щитоносца растёт с волной, у боссов — из таблицы или фазы; 0 — не даёт. */
  get shieldGives(): number {
    if (this.hp <= 0 || this.shieldOffLeft > 0) return 0;
    if (this.boss) return this.phase()?.shieldAdd ?? this.boss.shieldAdd ?? 0;
    return this.kind === 'shielder' ? CONFIG.shieldRules.armorAdd * this.armorMul : 0;
  }

  /** Часы погашенного щита и вид кольца: видно, только пока щит действует. */
  stepShield(dt: number): void {
    if (this.shieldOffLeft > 0) this.shieldOffLeft = Math.max(0, this.shieldOffLeft - dt);
    this.shieldAura?.setVisible(this.shieldGives > 0);
  }

  private shieldAura: Phaser.GameObjects.Image | null = null;

  /** Круг ауры скорости: гаснет вместе с ней (Нарыв ускоряет соседей только в первой фазе). */
  private hasteRing: Phaser.GameObjects.Image | null = null;

  /** Аура скорости (Командир; у босса — из таблицы или фазы: Генерал, Нарыв в первой фазе): радиус, пикселей, и множитель скорости соседей. */
  hasteAura(): { radius: number; factor: number } {
    const cfg = CONFIG.types[this.kind];
    if (!this.boss) return { radius: cfg.hasteRadius, factor: cfg.hasteFactor };
    const p = this.phase();
    return { radius: p?.hasteRadius ?? this.boss.hasteRadius ?? cfg.hasteRadius, factor: p?.hasteFactor ?? this.boss.hasteFactor ?? cfg.hasteFactor };
  }

  /** Кража боссом главы 4: сделана ли кража на половине прочности (Казначей) и на скольких фазах уже крал (усиленный Нарыв). */
  stoleAtHalf = false;
  stolePhases = 0;
  /** Множитель скорости после кражи (Казначей: `stealSpeedMul`), 1 — без ускорения. */
  stealHaste = 1;

  /** Сколько бактерий и какого вида выпускает босс и как часто (с учётом фазы); null — не выпускает. */
  get spawnPlan(): { kind: BacteriumKind; everySec: number; count: number } | null {
    if (!this.boss) return null;
    const p = this.phase();
    const kind = p?.spawnKind ?? this.boss.spawnKind;
    const everySec = p?.spawnEverySec ?? this.boss.spawnEverySec ?? 0;
    const count = p?.spawnCount ?? this.boss.spawnCount ?? 0;
    return kind && everySec > 0 && count > 0 ? { kind, everySec, count } : null;
  }

  /** Ключ «Сквозной разряд»: следующие `seconds` секунд бактерия без брони. */
  breakArmor(seconds: number): void {
    if (seconds > 0 && this.hp > 0) this.armorBreakLeft = Math.max(this.armorBreakLeft, seconds);
  }

  /** Ключ «Прожектор»: следующие `seconds` секунд удары по бактерии в `mul` раз сильнее (берётся сильнейший). */
  spotlight(mul: number, seconds: number): void {
    if (mul <= 1 || seconds <= 0 || this.hp <= 0) return;
    this.spotMul = this.spotLeft > 0 ? Math.max(this.spotMul, mul) : mul;
    this.spotLeft = Math.max(this.spotLeft, seconds);
  }

  /** Капсула Матки роя: пока она есть, бактерия неуязвима. */
  get shielded(): boolean {
    return this.capsuleLeft > 0;
  }

  /** Сколько секунд ещё держится капсула Матки роя (0 — капсулы нет). */
  get capsuleSec(): number {
    return this.capsuleLeft;
  }

  /** Неуязвима сейчас: капсула, ныряние (глава 11) или ход (глава 13) — не проходят ни удар, ни постепенный урон. Невидимая Тень не ныряет, её ранить можно. */
  get invulnerable(): boolean {
    return this.capsuleLeft > 0 || (this.hidden && this.dives) || this.tunnel !== null;
  }

  /** Капсула босса сейчас (с учётом фазы: у Каверны — только во второй фазе): как часто и на сколько секунд; null — капсулы нет. */
  private capsulePlan(): { everySec: number; sec: number } | null {
    if (!this.boss) return null;
    const p = this.phase();
    const everySec = p?.capsuleEverySec ?? this.boss.capsuleEverySec ?? 0;
    if (everySec <= 0) return null;
    return { everySec, sec: p?.capsuleSec ?? this.boss.capsuleSec ?? 0 };
  }

  /** Сколько капсул цепочки уже было подряд (усиленная Каверна). */
  private capsuleRun = 0;

  /** Как часто идут рывки, секунд (у босса — своё число, у вида — из таблицы). */
  private get dashEvery(): number {
    return this.boss?.dashEverySec ?? CONFIG.types[this.kind].dashEverySec;
  }

  /**
   * Рядом с Вожаком палочек период рывков короче в `dashRate` раз, и весь за счёт отдыха: сам рывок длится полные `dashSec` секунд (решение владельца 28 декабря 2026;
   * прежде короче становился и рывок, средняя скорость не менялась). Возвращает, сколько прибавить к часам рывков за `dt`.
   */
  private ralliedStep(dt: number, every: number, dashSec: number): number {
    const rest = every - dashSec;
    const left = rest - (this.dashClock % every);
    if (left <= 0) return dt;
    const pace = rest / Math.max(MIN_REST_SEC, every / this.dashRate - dashSec);
    return dt * pace <= left ? dt * pace : left + dt - left / pace;
  }

  update(dt: number): void {
    const cfg = CONFIG.types[this.kind];
    let factor = 1;
    if (this.armorBreakLeft > 0) this.armorBreakLeft = Math.max(0, this.armorBreakLeft - dt);
    if (this.spotLeft > 0) {
      this.spotLeft -= dt;
      if (this.spotLeft <= 0) {
        this.spotLeft = 0;
        this.spotMul = 1;
      }
    }
    const capsule = this.capsulePlan();
    if (capsule) {
      // Капсула: раз в everySec — неуязвимость на sec (пузырь вокруг тела); у Каверны — только в своей фазе, у усиленной — несколько подряд (`capsuleChain`, пауза `capsuleGapSec`)
      if (this.capsuleLeft > 0) {
        this.capsuleLeft -= dt;
        if (this.capsuleLeft <= 0) {
          this.capsuleLeft = 0;
          this.bubble?.setVisible(false);
          this.capsuleRun++;
          // следующая капсула цепочки — через паузу: часы ставятся так, чтобы до неё оставалось capsuleGapSec
          if (this.capsuleRun < (this.boss?.capsuleChain ?? 1)) this.capsuleClock = Math.max(0, capsule.everySec - (this.boss?.capsuleGapSec ?? 1));
          else this.capsuleRun = 0;
        }
      } else {
        this.capsuleClock += dt;
        if (this.capsuleClock >= capsule.everySec) {
          this.capsuleClock -= capsule.everySec;
          this.capsuleLeft = capsule.sec;
          if (!this.bubble) {
            this.bubble = discImage(this.scene, this.radius + 16, COLORS.ice, 0.22, COLORS.iceEdge, 4, 0.9);
            this.container.add(this.bubble);
          }
          this.bubble.setVisible(true);
        }
      }
    } else if (this.capsuleLeft > 0) {
      // фаза с капсулой кончилась, пока капсула держалась: капсула снимается
      this.capsuleLeft = 0;
      this.capsuleRun = 0;
      this.bubble?.setVisible(false);
    }
    if (this.freezeLeft <= 0 && this.sinceThaw < Infinity) this.sinceThaw += dt;
    // Заморожена или приклеена: стоит на месте, часы рывков и прыжков не идут
    const held = this.freezeLeft > 0 || this.trapLeft > 0 || this.holdLeft > 0;
    // запас простоя; лёд Холода его не тратит и не копит: у него свой предел (`thawGap`)
    if (this.trapLeft > 0 || this.holdLeft > 0) this.stopLeft = Math.max(0, this.stopLeft - dt);
    else if (this.boss && !held) this.stopLeft = Math.min(CONFIG.bossRules.stopMaxSec, this.stopLeft + dt * CONFIG.bossRules.stopPerWalk);
    if (this.markLeft > 0) {
      this.markLeft -= dt;
      if (this.markLeft <= 0) {
        this.markLeft = 0;
        this.markMul = 1;
        this.markRing?.setVisible(false);
        this.sign('mark', null);
      }
    }
    if (this.holdLeft > 0) {
      this.holdLeft -= dt;
      if (this.holdLeft <= 0) {
        this.holdLeft = 0;
        this.holdMul = 1;
        this.holdRing?.setVisible(false);
        this.sign('hold', null);
      }
    }
    if (this.freezeLeft > 0) {
      this.freezeLeft -= dt;
      if (this.freezeLeft <= 0) {
        this.freezeLeft = 0;
        this.brittleMul = 1;
        this.sinceThaw = 0;
        this.ice?.setVisible(false);
        // «Долгий мороз»: после льда — замедление (не лужей: жёсткое свойство бегуна не снимает)
        if (this.thawSlowSec > 0) this.slow(this.thawSlowFactor, this.thawSlowSec, false, 'frost');
        this.thawSlowSec = 0;
      }
    }
    if (this.absorbLeft > 0) {
      this.absorbLeft -= dt;
      if (this.absorbLeft <= 0) this.absorbRing?.setVisible(false);
      else this.absorbRing?.setAlpha(Math.min(1, this.absorbLeft / ABSORB_SEC));
    }
    if (!held && cfg.leapEverySec > 0) {
      // Прыжок: мгновенный сдвиг вперёд по дорожке (через концы рёбер и развилки), короткая «пружина» — сжатие и рывок
      this.leapClock += dt;
      if (this.leapClock >= cfg.leapEverySec) {
        this.leapClock -= cfg.leapEverySec;
        this.leaps++;
        this.advance(cfg.leapPx);
        this.scene.tweens.killTweensOf(this.container);
        this.container.setScale(1.3, 0.75);
        this.scene.tweens.add({ targets: this.container, scaleX: 1, scaleY: 1, duration: 200, ease: 'Quad.easeOut' });
      }
    }
    if (this.litLeft > 0) {
      this.litLeft -= dt;
      if (this.litLeft <= 0) {
        this.litLeft = 0;
        this.body.setAlpha(STEALTH_ALPHA);
        this.cracks.setAlpha(STEALTH_ALPHA);
      }
    }
    if (this.acidLeft > 0) {
      this.acidLeft -= dt;
      if (this.acidLeft <= 0) {
        this.acidLeft = 0;
        this.acidBy = 1;
        this.acidRing?.setVisible(false);
        this.sign('acid', null);
      }
    }
    if (this.signs) {
      // постоянный щит у трёх свойств; «луч» и «память» действуют всегда, у них щит только вспыхивает от отбитого удара
      const guarded = this.guarded && (this.ward === 'slow' || this.ward === 'pierce' || this.ward === 'area');
      if (guarded || this.signs.busy) this.signs.step(dt, guarded, this.signs.badged ? this.look!.below(this.shape.rotation) * this.shape.scaleY : 0);
    }
    if (this.ward && !this.signs) {
      const on = this.guarded;
      if (on && !this.wardRing) {
        this.wardRing = ringImage(this.scene, 0, 0, this.radius + 12, 5, COLORS.wardRing, 0.85);
        this.container.add(this.wardRing);
      }
      this.wardRing?.setVisible(on);
    }
    if (this.puddleSlowLeft > 0) this.puddleSlowLeft = Math.max(0, this.puddleSlowLeft - dt);
    if (this.slowLeft > 0) {
      // замедление действует на ту долю шага, что от него осталась (большой шаг не теряет его конец; находка аудита MASTER-0059)
      const p = dt > 0 ? Math.min(dt, this.slowLeft) / dt : 0;
      factor *= 1 - p + p * this.slowBy;
      this.slowLeft -= dt;
      if (this.slowLeft <= 0) {
        this.slowLeft = 0;
        this.slowBy = 1;
        this.slowRing?.setVisible(false);
        this.sign('slow', null);
      }
    }
    const dashEvery = this.dashEvery;
    if (!held && dashEvery > 0) {
      // Рывок — последние dashSec секунд каждого периода; рядом с Вожаком палочек рывки идут чаще (dashRate)
      const dashSec = this.boss?.dashSec ?? cfg.dashSec;
      this.dashClock += this.dashRate > 1 ? this.ralliedStep(dt, dashEvery, dashSec) : dt;
      const dashing = this.dashClock % dashEvery >= dashEvery - dashSec;
      if (dashing !== this.dashing) {
        this.dashing = dashing;
        this.shape.setScale(this.visual, this.visual * (dashing ? 1.22 : 1));
      }
      if (dashing) factor *= this.boss?.dashFactor ?? cfg.dashFactor;
    }
    const phase = this.phase();
    this.hasteRing?.setVisible(this.hasteAura().radius > 0);
    if (phase?.speedMul) factor *= phase.speedMul;
    factor *= this.stealHaste;
    // Сливающаяся догоняет другую впереди (глава 7)
    factor *= this.mergeSeek;
    // Зона «течение» (глава 5): на клетке зоны бактерия идёт быстрее
    if (FLOW_EDGES.size > 0 && FLOW_EDGES.has(this.edge.id)) factor *= CONFIG.flow.speedMul;
    // Зона «кислота» (глава 6): на ребре зоны бактерия идёт медленнее
    if (ACID_EDGES.size > 0 && ACID_EDGES.has(this.edge.id)) factor *= CONFIG.acid.speedMul;
    const regen = this.boss ? (phase?.regenShare ?? this.boss.regenShare ?? 0) : cfg.regenShare;
    if (regen > 0) {
      // босс лечится не выше порога достигнутой фазы: фаза не мигает туда-обратно (MASTER-0018)
      const reached = phase ? phase.below * this.maxHp : this.maxHp;
      this.heal(Math.max(0, Math.min(regen * this.maxHp * dt, reached - this.hp)));
    }
    // Живучий: лечится, только если calmSec секунд без ударов
    this.sinceHit += dt;
    const calm = this.boss?.calmRegenShare ?? 0;
    if (calm > 0 && this.sinceHit >= (this.boss?.calmSec ?? 0)) this.heal(calm * this.maxHp * dt);
    this.pace = held ? 0 : this.baseSpeed * factor * this.haste;
    if (!held) this.advance(this.pace * dt);
    this.idle(dt, held);
  }

  /**
   * Движение на месте у всех видов (только поворот, масштаб и смена картинки по таймеру, без анимаций Phaser): дыхание — пульсация масштаба картинок тела и трещин,
   * моргание — смена картинки тела на такую же с закрытыми глазами. Ауры, кольца, лёд и полоска прочности не пульсируют. Замороженная и приклеенная бактерия не дышит и не моргает.
   */
  private idle(dt: number, held: boolean): void {
    if (this.look) {
      this.look.step(dt, held);
      // обод: Разум, пока глушит башни, — в молниях, босс в броне — в кольце пластин
      if (this.boss) this.look.wear(this.bossId === 'mind' && this.quakeEvery > 0 ? 'charge' : this.armor > 0 ? 'armor' : null, this.shape);
      return;
    }
    if (held || this.hp <= 0) {
      this.setBreath(1);
      this.shutEyes(false);
      return;
    }
    this.breathClock += dt;
    if (!NO_BREATH) this.setBreath(1 + BREATH_AMP * Math.sin((this.breathClock / this.breathSec) * Math.PI * 2 + this.breathPhase));
    if (!EYES_DRAWN) return; // без глаз моргать нечем: смена картинки тела не нужна
    if (this.blinkLeft > 0) {
      this.blinkLeft -= dt;
      if (this.blinkLeft <= 0) this.shutEyes(false);
    } else {
      this.blinkIn -= dt;
      if (this.blinkIn <= 0) {
        this.shutEyes(true);
        this.blinkLeft = BLINK_SEC;
        this.blinkIn = BLINK_EVERY_SEC[0] + Math.random() * (BLINK_EVERY_SEC[1] - BLINK_EVERY_SEC[0]);
      }
    }
  }

  /** Масштаб дыхания (1 — спокойно): меняет размер картинок, только если показатель, округлённый до BREATH_STEP, изменился. */
  private setBreath(k: number): void {
    const q = Math.round(k / BREATH_STEP) * BREATH_STEP;
    if (q === this.breathK) return;
    this.breathK = q;
    this.body.setScale(q / artDensity(this.bodyKey));
    if (this.cracksKey && this.cracks.visible) this.cracks.setScale(q / artDensity(this.cracksKey));
  }

  /** Лицо на картинке тела: лиц нет ни у кого — только знаки вида (решение владельца 26 октября 2026, сообщения 4 и 6); `?qa&noface` — без знаков (замер скорости). */
  private eyes(): Eyes {
    return NO_FACE ? 'none' : 'signs';
  }

  /** Глаза закрываются (моргание) или открываются: меняется картинка тела. */
  private shutEyes(shut: boolean): void {
    if (!EYES_DRAWN || NO_FACE || shut === this.eyesShut) return;
    this.eyesShut = shut;
    this.applyBody();
  }

  /** Ключ картинки тела: у боссов главы 2 — свой рисунок по листу главы, у остальных — тело вида. */
  private bodyArtKey(): string {
    const sw = shellWidth(this.kind, this.hp, this.maxHp);
    const ch2 = this.bossId ? CH2_BOSS_ART[this.bossId] : undefined;
    if (ch2) return styleCh2BossKey(this.scene, this.kind, ch2, sw);
    const ch3 = this.bossId ? CH3_BOSS_ART[this.bossId] : undefined;
    if (ch3) return styleCh3BossKey(this.scene, this.kind, ch3, sw);
    const ch4 = this.bossId ? CH4_BOSS_ART[this.bossId] : undefined;
    if (ch4) return styleCh4BossKey(this.scene, this.kind, ch4, sw);
    const ch5 = this.bossId ? CH5_BOSS_ART[this.bossId] : undefined;
    if (ch5) return styleCh5BossKey(this.scene, this.kind, ch5, sw);
    const ch6 = this.bossId ? CH6_BOSS_ART[this.bossId] : undefined;
    if (ch6) return styleCh6BossKey(this.scene, this.kind, ch6, sw);
    const ch7 = this.bossId ? CH7_BOSS_ART[this.bossId] : undefined;
    if (ch7) return styleCh7BossKey(this.scene, this.kind, ch7, sw);
    const ch8 = this.bossId ? CH8_BOSS_ART[this.bossId] : undefined;
    if (ch8) return styleCh8BossKey(this.scene, this.kind, ch8, sw);
    const ch9 = this.bossId ? CH9_BOSS_ART[this.bossId] : undefined;
    if (ch9) return styleCh9BossKey(this.scene, this.kind, ch9, sw);
    const ch10 = this.bossId ? CH10_BOSS_ART[this.bossId] : undefined;
    if (ch10) return styleCh10Key(this.scene, this.kind, ch10, sw, ch10 === 'shell' ? 1 : 0);
    const ch11 = this.bossId ? CH11_BOSS_ART[this.bossId] : undefined;
    if (ch11) return styleCh11Key(this.scene, this.kind, ch11, sw);
    // Цитадель в последней фазе — без стены
    const ch12 = this.bossId ? CH12_BOSS_ART[this.bossId] : undefined;
    if (ch12) return styleCh12Key(this.scene, this.kind, ch12 === 'citadel' && this.inFinalPhase ? 'citadelBare' : ch12, sw);
    // Костолом в фазе брони — в костном панцире
    const ch13 = this.bossId ? CH13_BOSS_ART[this.bossId] : undefined;
    const ch15 = this.bossId ? CH15_BOSS_ART[this.bossId] : undefined;
    // Разум, пока глушит башни, — в разрядах
    if (ch15) return styleCh15Key(this.scene, this.kind, ch15 === 'mind' && this.quakeEvery > 0 ? 'mindCharged' : ch15, sw);
    const ch14 = this.bossId ? CH14_BOSS_ART[this.bossId] : undefined;
    // Мотор в фазе брони — стянут обручами
    if (ch14) return styleCh14Key(this.scene, this.kind, ch14 === 'motor' && (this.phase()?.armor ?? 0) > 0 ? 'motorArmored' : ch14, sw);
    if (ch13) return styleCh13Key(this.scene, this.kind, ch13 === 'bonebreaker' && (this.phase()?.armor ?? 0) > 0 ? 'bonebreakerArmored' : ch13, sw);
    if (this.kind === 'resistant' && this.resistLayers > 0) return styleCh10Key(this.scene, this.kind, 'resistant', sw, this.resistLayers);
    if (this.merges > 1) return styleMergedKey(this.scene, this.merges, sw);
    return bodyTexture(this.scene, this.kind, sw, false, this.eyes());
  }

  /** Ставит на тело картинку по текущей толщине оболочки и состоянию глаз (если она изменилась). */
  private applyBody(): void {
    const bodyKey = this.bodyArtKey();
    if (bodyKey === this.bodyKey) return;
    this.bodyKey = bodyKey;
    setArt(this.body, bodyKey, bodyBox(this.kind));
    if (this.breathK !== 1) this.body.setScale(this.breathK / artDensity(bodyKey));
  }

  /**
   * Попадание. Броня вычитается из удара (но не меньше доли `combat.armorMinShare`); `pierce` — удар игнорирует броню (мутации).
   * Под кислотой удар сильнее. Возвращает true, если бактерия уничтожена.
   */
  hit(damage: number, pierce = false): boolean {
    // Обжора и Слиток (глава 7): своё поглощение ударов (у Слитка — по фазе); у остальных — как у вида
    const kindEvery = CONFIG.types[this.kind].absorbEvery;
    const absorbEvery = this.boss ? (this.phase()?.absorbEvery ?? this.boss.absorbEvery ?? kindEvery) : kindEvery;
    const armor = this.armor;
    this.sinceHit = 0;
    this.justAbsorbed = false;
    if (this.invulnerable) {
      this.lastDealt = 0;
      return false;
    }
    if (absorbEvery > 0) {
      // Поглотитель: каждый absorbEvery-й удар (3, 6, 9…) ничего не снимает
      this.hits++;
      if (this.hits % absorbEvery === 0) {
        this.absorbed++;
        this.justAbsorbed = true;
        this.lastDealt = 0;
        this.showAbsorb();
        return false;
      }
    }
    const raw = damage * this.weakness;
    const dealt = armor > 0 && !pierce ? Math.max(raw * CONFIG.combat.armorMinShare, raw - armor) : raw;
    this.lastDealt = Math.min(dealt, this.hp);
    this.hp = Math.max(0, this.hp - dealt);
    this.look?.hit();
    if (this.guarded && this.ward !== 'beam' && this.ward !== 'memory') this.signs?.pierced();
    this.redraw();
    this.updateBar();
    return this.hp <= 0;
  }

  /** Удар не прошёл: на бактерии вспыхивает щит. `angle` — с какой стороны он пришёлся; null — луч, взрыв, свет. false — рисунок прежний. */
  blocked(angle: number | null = null): boolean {
    this.signs?.block(angle, angle === null ? 0 : this.edgeAt(angle));
    return this.signs !== null;
  }

  /** Сколько от середины до края тела в сторону `angle`; у боссов ворс длинный, край считается по оболочке. */
  edgeAt(angle: number): number {
    return this.look ? this.look.edge(angle, this.shape.rotation) * this.shape.scaleX * (this.boss ? 0.74 : 1) : this.radius;
  }

  /** Виден ли на бактерии щит «сейчас не ранить». */
  get wardShown(): boolean {
    return this.signs?.shielded ?? false;
  }

  /** Чьё лекарство сейчас действует: значок стоит над телом, пока держится хотя бы одно действие этой башни. */
  private sign(of: SignOf, by: TowerKey | null): void {
    if (!this.signs) return;
    const was = this.signBy.get(of);
    if (was === (by ?? undefined)) return;
    if (by) this.signBy.set(of, by);
    else this.signBy.delete(of);
    if (was && ![...this.signBy.values()].includes(was)) this.signs.set(was, false);
    if (by) this.signs.set(by, true);
  }

  /** Постепенный урон (яд, «Едкая» лужа, ловушка, «Лизис»): броню не учитывает, прибавки к урону (`weakness`) уже внесены для яда и ловушки; тело перерисовывается, когда HP изменилось заметно. Возвращает true, если бактерия погибла. */
  drain(amount: number): boolean {
    if (this.hp <= 0) return true;
    // под дорожкой яд и лужа не ранят, как и под капсулой; время яда при этом идёт
    if (this.invulnerable) return false;
    // жёсткое свойство: бронированного яд не берёт (пока есть броня), босса в последней фазе — тоже, бегуна — вне лужи и окна после неё
    // бегуна яд и ловушка ранят только в луже и в окне после неё (как прямой удар, `ward` 'slow'); тот же смысл — `guarded`
    if ((this.ward === 'pierce' && this.armor > 0) || (this.ward === 'area' && this.inFinalPhase) || (this.ward === 'slow' && !this.puddleSlowed)) return false;
    this.hp = Math.max(0, this.hp - amount);
    if (Math.abs(this.hp - this.drawnHp) >= 0.5 || this.hp <= 0) {
      this.redraw();
      this.updateBar();
    }
    return this.hp <= 0;
  }

  /** Вспышка «поглощено» на теле поглотителя: светло-розовое кольцо, гаснет за ABSORB_SEC. */
  private showAbsorb(): void {
    if (!this.absorbRing) {
      this.absorbRing = ringImage(this.scene, 0, 0, this.radius + 2, 6, COLORS.absorb, 1);
      this.container.add(this.absorbRing);
    }
    this.absorbLeft = ABSORB_SEC;
    this.absorbRing.setVisible(true).setAlpha(1);
  }

  /** Лечение (от лекаря рядом, самолечение): не выше полного HP; отравленная бактерия не лечится; тело перерисовывается, когда HP изменилось заметно. */
  heal(amount: number): void {
    if (this.hp <= 0 || this.hp >= this.maxHp) return;
    if (this.poisonLeft > 0) {
      // яд лечение запрещает; усиленный Отит лечится и под ядом, медленнее (`poisonHealMul`)
      const mul = this.boss?.poisonHealMul ?? 0;
      if (mul <= 0) return;
      amount *= mul;
    }
    // умение ★8 Холода: замороженная им бактерия не лечится, пока не оттает
    if (this.noHealFrozen && this.freezeLeft > 0) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    if (Math.abs(this.hp - this.drawnHp) >= 0.5 || this.hp >= this.maxHp) {
      this.redraw();
      this.updateBar();
    }
  }

  /** Точка дорожки впереди на distance пикселей (меньше нуля — позади), но в пределах текущего ребра: за развилкой путь случаен. */
  pointAhead(distance: number): { x: number; y: number } {
    const p = pointAt(this.edge, this.s + distance);
    return { x: p.x, y: p.y };
  }

  /** Лампа подсвечивает скрытную бактерию на `seconds` секунд (время продлевается; на нескрытных не действует): тело становится непрозрачным. */
  light(seconds: number): void {
    if (this.stealth <= 0 || seconds <= 0 || this.hp <= 0) return;
    if (this.litLeft <= 0) {
      this.body.setAlpha(1);
      this.cracks.setAlpha(1);
    }
    this.litLeft = Math.max(this.litLeft, seconds);
  }

  /** Подсвечена ли скрытная бактерия Лампой сейчас. */
  get lit(): boolean {
    return this.litLeft > 0;
  }

  /** Скрытность: доля радиуса башни, на которой её видят (0 — не скрытная). */
  get stealth(): number {
    if (this.boss) return this.phase()?.stealth ?? this.boss.stealth ?? CONFIG.types[this.kind].stealth;
    return CONFIG.types[this.kind].stealth;
  }

  /** Плёнка под бактерией (вид «Плёнка», мини-босс Зубной камень, босс Кариес — с учётом фазы); null — плёнки не оставляет. */
  get filmPlan(): { everySec: number; sec: number; radius: number; wide: boolean } | null {
    const cfg = CONFIG.types[this.kind];
    const p = this.boss ? this.phase() : null;
    const everySec = this.boss ? (p?.filmEverySec ?? this.boss.filmEverySec ?? cfg.filmEverySec) : cfg.filmEverySec;
    const sec = this.boss ? (p?.filmSec ?? this.boss.filmSec ?? cfg.filmSec) : cfg.filmSec;
    const radius = this.boss ? (p?.filmRadius ?? this.boss.filmRadius ?? cfg.filmRadius) : cfg.filmRadius;
    return everySec > 0 && sec > 0 && radius > 0 ? { everySec, sec, radius, wide: this.boss?.filmWide ?? false } : null;
  }

  /** Секунд с последнего удара (Живучий лечится, только когда их не меньше `calmSec`). */
  sinceHit = 0;
  /** Часы плевков (сцена прибавляет время и плюёт, когда набралось `spitPlan.everySec`). */
  spitClock = 0;

  /** Плевки (вид «Плевун», Мортира, Отит во второй фазе): раз в everySec секунд в targets ближайших башен; null — не плюёт. */
  get spitPlan(): { everySec: number; targets: number } | null {
    if (this.boss) {
      const p = this.phase();
      const targets = p?.spitTargets ?? this.boss.spitTargets ?? 0;
      const everySec = p?.spitEverySec ?? this.boss.spitEverySec ?? (targets > 0 ? CONFIG.spit.everySec : 0);
      return everySec > 0 && targets > 0 ? { everySec, targets } : null;
    }
    return this.kind === 'spitter' ? { everySec: CONFIG.spit.everySec, targets: 1 } : null;
  }

  /** Тень: часы невидимости (раз в hideEverySec на hideSec секунд). */
  private hideClock = 0;
  /** Невидим сейчас (мини-босс Тень): башни не выбирают целью. */
  hidden = false;

  /** Ныряет ли (глава 11: Ныряльщица, Глубинная, Сгусток): пока невидима — ещё и неуязвима; замёрзшая и прилипшая не ныряет. */
  get dives(): boolean {
    return this.boss ? this.boss.dive === true : this.kind === 'diver';
  }

  /**
   * Шаг невидимости Тени и ныряния (глава 11): hideEverySec секунд видна, затем hideSec секунд невидима (тело почти прозрачно; ныряющая — полупрозрачна и неуязвима).
   * Ныряльщица — по `dive`; замёрзшая (Холод) и прилипшая (Пластырь) ныряющая остаётся на виду, часы ныряния стоят.
   */
  stepHide(dt: number): void {
    const dives = this.dives;
    // у Разума (глава 15) ныряние — только в своей фазе: у босса с фазами, где оно задано, числа берутся из фазы
    const phased = this.boss?.phases?.some((p) => p.hideEverySec !== undefined) ? this.phase() : undefined;
    const own = this.boss?.phases?.some((p) => p.hideEverySec !== undefined) ? { every: phased?.hideEverySec ?? 0, sec: phased?.hideSec ?? 0 } : null;
    const every = own ? own.every : (this.boss?.hideEverySec ?? (dives ? CONFIG.dive.everySec : 0));
    const sec = own ? own.sec : (this.boss?.hideSec ?? (dives ? CONFIG.dive.sec : 0));
    if (every <= 0 || sec <= 0 || this.hp <= 0) return;
    const held = dives && (this.frozen || this.trapLeft > 0);
    if (!held) this.hideClock = (this.hideClock + dt) % (every + sec);
    const hidden = !held && this.hideClock >= every;
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    if (hidden) this.diveCount++;
    this.shape.setAlpha(hidden ? (dives ? DIVE_ALPHA : HIDDEN_ALPHA) : 1);
  }

  /** Сколько раз нырнула (для проверок). */
  diveCount = 0;

  /** Сколько жизней отнимает, дойдя до организма; у босса уровня −1 — поражение сразу; слитая Сливающаяся — за всех слившихся. */
  get lifeDamage(): number {
    return this.boss ? this.boss.lifeDamage : CONFIG.types[this.kind].lifeDamage * this.merges;
  }

  /** Передний край бактерии дошёл до красной линии организма. */
  get reachedOrganism(): boolean {
    return this.x - this.radius <= CONFIG.map.orgW;
  }

  destroy(): void {
    if (CONFIG.types[this.kind].leapEverySec > 0) this.scene.tweens.killTweensOf(this.container);
    if (this.fedRing) this.scene.tweens.killTweensOf(this.fedRing);
    this.container.destroy();
  }

  /** Сдвигает бактерию вперёд по дорожке на distance пикселей (через конец ребра и развилки тоже). */
  moveForward(distance: number): void {
    this.advance(distance);
  }

  /** Двигает вперёд на distance пикселей; в конце ребра на развилке ветку выбирает сцена (Следопыт и идущие за ним, глава 9), иначе — случайно. */
  private advance(distance: number): void {
    if (this.tunnel) {
      const step = distance * CONFIG.drillRules.speedMul;
      const left = this.tunnel.length - this.tunnel.done;
      this.travel += Math.min(step, left);
      if (step < left) {
        this.tunnel.done += step;
        this.place();
        return;
      }
      distance = (step - left) / CONFIG.drillRules.speedMul;
      this.tunnel = null;
      this.hidden = false;
      this.shape.setAlpha(1);
      // в ходе всё тело вместе с полоской смотрело на выход: снова прямо
      this.container.setRotation(0);
    }
    this.s += distance;
    this.travel += distance;
    while (this.s >= this.edge.length) {
      const next = EDGES_FROM[this.edge.to];
      if (!next || next.length === 0) {
        this.s = this.edge.length;
        break;
      }
      if (next.length > 1 && this.canDrill && tunnelPicker) {
        const exit = tunnelPicker(this, this.edge.to);
        if (exit) {
          this.startTunnel(exit);
          return;
        }
      }
      this.s -= this.edge.length;
      const picked = next.length > 1 && branchPicker ? branchPicker(this, this.edge.to, next) : null;
      this.edge = picked ?? next[Math.floor(Math.random() * next.length)];
    }
    this.place();
  }

  /** Ход, которым бактерия идёт сейчас (глава 13): прямая от развилки до точки выхода, пикселей. */
  tunnel: { x: number; y: number; toX: number; toY: number; length: number; done: number } | null = null;
  /** Сколько ходов прорыла (Бурильщик роет один раз; для проверок). */
  tunnelsDug = 0;

  /** Глава 14. Часы кладки яиц (Наседка, Кладка), сотрясения (Колосс) и удара сердца (Мотор), секунд. */
  layClock = 0;
  quakeClock = 0;
  pulseClock = 0;
  /** Сколько секунд бактерия ещё ускорена ударом сердца Мотора. */
  pulseLeft = 0;
  /** Яйцо: сколько секунд до вылупления (у остальных — 0). */
  hatchLeft = 0;
  private hatchCrack: Phaser.GameObjects.Image | null = null;

  /** Сколько яиц кладёт за раз: Наседка — одно, Кладка — из таблицы боссов, остальные — нисколько. */
  get eggsAtOnce(): number {
    return this.boss ? (this.boss.eggCount ?? 0) : this.kind === 'nester' ? 1 : 0;
  }

  /** Как часто бьётся Мотор (с учётом фазы), секунд; 0 — не бьётся. */
  get pulseEvery(): number {
    if (!this.boss) return 0;
    // в фазе берётся чаще из двух: усиленный Мотор (уровень 28) бьётся часто с самого начала
    const own = this.boss.pulseEverySec ?? 0;
    const inPhase = this.phase()?.pulseEverySec ?? 0;
    return own > 0 && inPhase > 0 ? Math.min(own, inPhase) : own || inPhase;
  }

  /** Как часто глушит башни рядом (Колосс — всегда, Разум — в своих фазах), секунд; 0 — не глушит. */
  get quakeEvery(): number {
    return this.boss ? (this.phase()?.quakeEverySec ?? this.boss.quakeEverySec ?? 0) : 0;
  }

  /** Глава 15: во сколько раз прочность уже выросла от гибелей (1 — не росла). */
  fedMul = 1;
  private fedRing: Phaser.GameObjects.Image | null = null;

  /** Крепнет ли от гибелей и как: доля за одну, предел, на каком расстоянии (0 — на всём поле); null — не крепнет. Разум — только до своей второй фазы. */
  get feastPlan(): { share: number; maxMul: number; radiusPx: number } | null {
    if (this.boss) {
      const share = this.boss.feedShare ?? 0;
      return share > 0 && this.phaseIndex === 0 ? { share, maxMul: this.boss.feedMaxMul ?? 1, radiusPx: this.boss.feedRadius ?? 0 } : null;
    }
    return this.kind === 'scavenger' ? CONFIG.feastRules : null;
  }

  /** Рядом погибла бактерия: прочность (полная и оставшаяся) больше на долю начальной, не выше предела; тело чуть растёт, вокруг — короткая вспышка-кольцо. Вернёт, выросла ли. */
  feast(share: number, maxMul: number): boolean {
    const next = Math.min(maxMul, this.fedMul + share);
    if (next <= this.fedMul + 1e-9 || this.hp <= 0) return false;
    const base = this.maxHp / this.fedMul;
    const add = base * (next - this.fedMul);
    this.fedMul = next;
    this.maxHp += add;
    this.hp += add;
    const k = 1 + (CONFIG.feastRules.growMax * (next - 1)) / Math.max(0.01, maxMul - 1);
    this.radius = extentOf(this.kind) * this.visual * k;
    this.shape.setScale(this.visual * k);
    if (!this.fedRing) {
      const r = CONFIG.types[this.kind].radius;
      this.fedRing = this.look ? ringImage(this.scene, 0, 0, r * 1.25, 4, this.look.color) : fedRingImage(this.scene, r);
      this.shape.add(this.fedRing);
    }
    this.scene.tweens.killTweensOf(this.fedRing);
    this.fedRing.setAlpha(1);
    this.scene.tweens.add({ targets: this.fedRing, alpha: 0, duration: 500 });
    this.drawnHp = this.hp;
    this.redraw();
    this.updateBar();
    return true;
  }

  /** Яйцо треснуло: вот-вот вылупится (рисунок поверх целого). */
  showCrack(): void {
    if (this.hatchCrack) return;
    this.hatchCrack = this.look ? this.look.crack() : eggImage(this.scene, this.radius, true);
    this.shape.add(this.hatchCrack);
  }

  /** Роет ли ход на развилке: Бурильщик — один раз; Крот — на каждой; Костолом — пока не началась вторая фаза; замёрзшие и прилипшие — нет. */
  get canDrill(): boolean {
    if (this.kind !== 'driller' || this.hp <= 0 || this.frozen || this.trapLeft > 0) return false;
    return this.boss ? this.boss.drills === true && !this.phase() : this.tunnelsDug === 0;
  }

  /** Ушла в ход: место на дорожке — уже точка выхода, на поле — под землёй между развилкой и выходом; не видна башням и неуязвима. */
  private startTunnel(exit: { edge: Edge; s: number }): void {
    const from = pointAt(this.edge, this.edge.length);
    const to = pointAt(exit.edge, exit.s);
    this.edge = exit.edge;
    this.s = exit.s;
    this.tunnel = { x: from.x, y: from.y, toX: to.x, toY: to.y, length: Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), done: 0 };
    this.tunnelsDug++;
    this.hidden = true;
    this.shape.setAlpha(DIVE_ALPHA);
    this.place();
  }

  private place(): void {
    if (this.tunnel) {
      const t = this.tunnel;
      const k = t.done / t.length;
      this.x = t.x + (t.toX - t.x) * k;
      this.y = t.y + (t.toY - t.y) * k;
      this.container.setPosition(this.x, this.y);
      this.container.setRotation(Math.atan2(t.toY - t.y, t.toX - t.x) - Math.PI);
      return;
    }
    const p = pointAt(this.edge, this.s);
    this.x = p.x;
    this.y = p.y;
    this.container.setPosition(p.x, p.y);
    if (this.look) {
      // поворачивается только тело: полоска прочности остаётся ровной, сразу под ним
      if (this.look.along) this.shape.setRotation(p.angle + Math.PI / 2);
      this.lookBar?.place(this.look.below(this.shape.rotation) * this.shape.scaleY);
      return;
    }
    // Палочка вытянута вдоль движения
    if (this.kind === 'rod' || this.kind === 'runner') this.container.setRotation(p.angle + Math.PI / 2);
    // Бур смотрит по ходу (рисунок — влево)
    if (this.kind === 'driller') this.container.setRotation(p.angle - Math.PI);
  }

  /** Полоска прочности: видна, пока HP меньше полного; цвет от зелёного к красному, ширина — по размеру бактерии. */
  private updateBar(): void {
    // У босса — полоса прочности вверху экрана (рисует сцена)
    if (this.hp >= this.maxHp || this.hp <= 0 || this.boss) {
      this.barBack?.setVisible(false);
      this.barFill?.setVisible(false);
      this.lookBar?.show(null);
      return;
    }
    if (this.look) {
      if (!this.lookBar) {
        this.lookBar = this.look.bar(Phaser.Math.Clamp(this.radius * 1.25, 26, 60));
        this.lookBar.place(this.look.below(this.shape.rotation) * this.shape.scaleY);
        this.container.add(this.lookBar.parts);
      }
      this.lookBar.show(this.hp / this.maxHp);
      return;
    }
    if (!this.barBack || !this.barFill) {
      this.barBack = artImage(this.scene, BAR_KEY(this.scene), BAR_BOX).setTint(0x000000).setAlpha(0.6);
      this.barFill = artImage(this.scene, BAR_KEY(this.scene), BAR_BOX);
      this.container.add([this.barBack, this.barFill]);
    }
    const width = Math.max(30, this.radius * 1.6);
    const share = this.hp / this.maxHp;
    const density = artDensity(BAR_KEY(this.scene));
    const y = this.radius + 9;
    this.barBack.setVisible(true).setPosition(-width / 2 - 1, y).setScale(((width + 2) / BAR_BOX.w) / density, 1.5 / density);
    this.barFill
      .setVisible(true)
      .setPosition(-width / 2, y)
      .setScale((width * share) / BAR_BOX.w / density, 1 / density)
      .setTint(share > 0.5 ? 0x7be07b : share > 0.25 ? 0xffd84d : 0xff5a4a);
  }

  private redraw(): void {
    this.drawnHp = this.hp;
    if (this.look) return;
    this.applyBody();
    const damage = crackCount(this.hp, this.maxHp);
    if (damage === 0) {
      this.cracks.setVisible(false);
      return;
    }
    const { key, box } = cracksTexture(this.scene, this.kind, damage, this.maxHp);
    if (key !== this.cracksKey) {
      this.cracksKey = key;
      setArt(this.cracks, key, box);
    }
    this.cracks.setVisible(true);
    this.cracks.setScale(this.breathK / artDensity(key));
  }
}
