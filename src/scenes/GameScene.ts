import Phaser from 'phaser';
import { CH4_COLORS, darknessTileImage, scarImage } from '../objects/chapter4Art';
import { CH5_COLORS, flowTileImage } from '../objects/chapter5Art';
import { acidTileImage, bolusImage, CH6_COLORS } from '../objects/chapter6Art';
import { bileTileImage } from '../objects/chapter10Art';
import { bloodCurrentTileImage, rbcSchoolImage } from '../objects/chapter11Art';
import { CH7_COLORS, villiImage } from '../objects/chapter7Art';
import { CH8_COLORS } from '../objects/chapter8Art';
import { CameraRig, type Shot } from '../cameraRig';
import { CONFIG, type BossId, type BossSpec, type Ward } from '../config';
import { COPY_ENABLED, exposeDebug, QA_ENABLED, QA_ENTRANCE, QA_FLIGHT, QA_MODE, QA_NORENDER, QA_START_WAVE, STRESS, STRESS_FIZZ, STRESS_HIGH, TIME_SCALE, type QaEvent } from '../debug';
import { labHandle, placeTowerQa, qaLog, qaSnapshot, setupStress, stressFrame } from '../qaTools';
import { Effects } from '../effects';
import { COLOR } from '../atomParts';
import { paintCrest } from '../levelsArt';
import { leaveOnce, setScreenInfo } from '../screens';
import { attemptNumber, autoWaveOwned, awardDna, boughtSinceLast, dnaParts, coinsBonus, exposeMetaDebug, feverOwned, finishAttempt, HIDDEN_SCREEN, isLevelBeaten, isLevelOpen, livesBonus, markSeen, wasMet, metaDna, metaLevels, nextBigNode, recordResult, refundBonus, replaceAttempt, towersBoughtSinceLast, rewardMul, shieldCharges, starsForLoss, totalAttempts, waveCoinsBonus, type DnaInput, type DnaParts } from '../meta';
import { attemptLine, copyText, type AttemptRecord } from '../attempt';
import { num, t, type TextKey } from '../i18n';
import { ACID_TILES, aimAngle, BLOCKED_TILES, CARTILAGE_TILES, DARK_TILES, SEPTUM_TILES, BONE_TILES, tunnelExit, setValve, VALVE_CLOSED, VALVE_EDGES, FLOW_TILES, SCAR_TILES, CLOSED_EDGES, closePlugs, EDGES, ENTRANCE_EDGES, LEVEL, MAP_ID, openPlug, PATH_TILES, PLAQUES, PLUG_LOCKED, TOOTH_TILES, WORLD, cellKey, toothCut, useLevelMap, worldToCell } from '../level';
import { isPortraitPhone } from '../orientation';
import { organOf } from '../organSigns';
import { currentLevel, isTowerOpen, levelParams, setCurrentLevel, setLastBuilt, type LevelParams } from '../progress';
import { BattleStage, type SpotMode } from '../look/battleStage';
import { addBlocks, blockImage } from '../look/blockArt';
import { hasLook } from '../look/battleArt';
import { bugGlow, castOf } from '../look/bugs';
import { LookEffects } from '../look/effects';
import { drawBossBar } from '../look/glassUi';
import { fontOf, TITLE_FONT } from '../look/fonts';
import { DRUG } from '../look/towerSigns';
import { addMap } from '../mapArt';
import { skipOffScreen } from '../offScreen';
import { MapGestures } from '../mapGestures';
import { Bacterium, setBranchPicker, setTunnelPicker, type BacteriumExtra, type BacteriumKind } from '../objects/Bacterium';
import { GroundShot } from '../objects/GroundShot';
import { Projectile } from '../objects/Projectile';
import { BlankShot } from '../look/blank';
import { Cloud } from '../objects/Cloud';
import { FilmPatch } from '../objects/FilmPatch';
import { Plaque } from '../objects/Plaque';
import { Plug } from '../objects/Plug';
import { cartilageImage, spitBlobImage } from '../objects/chapter3Art';
import { septumImage } from '../objects/chapter9Art';
import { boneImage, tunnelMoundImage, tunnelMouthImage } from '../objects/chapter13Art';
import { CH15_COLORS, gyrusImage } from '../objects/chapter15Art';
import { CH14_COLORS, pulseRingImage, valveImage } from '../objects/chapter14Art';
import { activeCondition, canSell, conditionFlush, conditionIncomeMul, conditionHealShare, conditionLifeDamage, conditionLives, conditionFreezeMul, conditionStartCoinsMul, conditionPauseMul, conditionRandomPause, conditionPoisonMul, conditionTowerDamageMul, conditionBarrierMul, conditionMigraine, setConditionWave, conditionRangeMul, conditionPuddleSecMul, conditionRewardMul, conditionSneeze, conditionSpawnGapMul, conditionStartCoins, conditionText, conditionThrombusUntil, conditionTowerSpeedMul, conditionWaveMul, levelCondition, setActiveCondition, towerLimit } from '../conditions';
import { conditionIconImage, toothImage } from '../objects/chapter2Art';
import { Trap } from '../objects/Trap';
import { Antibody } from '../objects/Antibody';
import { Puddle } from '../objects/Puddle';
import { beamReach, createTowerArt, defaultAim, drawAimLine, Tower, type TowerId } from '../objects/Tower';
import { artStats, ringImage } from '../art';
import { hasOrganArt, hasOwnBlocks } from '../organs';
import { pointAt, tileCenter, unitCenter, type Edge } from '../pathing';
import { adsAvailable, gameHeld, gameplay, showFullscreenAd, showRewardedAd, type RewardedResult } from '../sdk';
import { grantAdCoins, pendingAdCoins, spendAdCoins } from '../adReward';
import { beginUnfinished, endUnfinished, keepUnfinishedAlive, takeSettled, writeUnfinished, type SettledPart } from '../unfinished';
import { settings } from '../settings';
import { sfx } from '../sound';
import { chapterOfLevel, music } from '../music';
import { wardBlocks } from '../ward';
import { computeStats, MAX_TOWER_LEVEL, mergeCap, rankCap, mutationById, mutationOptions, towerPrice, workingCopies, type TowerStats } from '../towerStats';
import { COLORS, TEXT_COLORS, evenWrap, fitText, fs } from '../theme';
import { FPS_ENABLED, FpsMeter, frameReport, installFrameStats } from '../perf';
import { CONDITION_ICON, Panel, TOP_H, VIEW } from '../ui/Panel';
import { sceneCanvas } from '../ui/atomUi';
import { GLASS } from '../ui/panelArt';
import { SettingsWindow } from '../ui/SettingsWindow';
import { buttonImage, flourish, panelImage, SHADE, type Tone } from '../ui/skin';

const NO_TOWERS: ReadonlySet<string> = new Set();
/** Шутка на экране конца попытки, после числа убитых: идут по очереди, от попытки к попытке. */
const LOSE_JOKES: TextKey[] = ['loseJoke1', 'loseJoke2', 'loseJoke3', 'loseJoke4', 'loseJoke5', 'loseJoke6', 'loseJoke7', 'loseJoke8'];
const WIN_JOKES: TextKey[] = ['winJoke1', 'winJoke2', 'winJoke3', 'winJoke4', 'winJoke5', 'winJoke6'];
const { width: W, height: H } = CONFIG.screen;
/**
 * Окно паузы и конца попытки, пикселей экрана: верхний край (над ним угловые кнопки конца попытки), радиус круга волн эмблемы и половина её картинки, ширина и низ окна,
 * высоты строк — заголовок, вторая строка, четыре строки ДНК — без звёзд и со звёздами; пауза на уровне с особым условием: высоты строк (третья — условие) и насколько ниже кнопки и низ окна.
 */
const WINDOW = {
  top: 106,
  seal: 56,
  crest: 140,
  pause: { w: 800, bottom: 634 },
  end: { w: 1040, bottom: 708 },
  lines: [226, 286, 338, 384, 420, 456],
  starLines: [274, 326, 367, 406, 439, 471],
  pauseLines: [222, 268, 322],
  pauseShift: 28,
};
/** Самое сильное отдаление камеры: карта помещается целиком и по ширине, и по высоте (≈ 0,499). */
const ZOOM_MIN = Math.min(VIEW.w / WORLD.w, VIEW.h / WORLD.h);
/** Пролёт камеры в начале боя, мс: сколько видна вся карта и сколько летим к рабочему виду. Только при первом входе на карту после запуска игры: перед повторной попыткой он не нужен. */
const FLIGHT = { waitMs: 1300, ms: 2200, hurryMs: 350 };
const shownMaps = new Set<typeof MAP_ID>();
/** Цвет числа урона по способу стрельбы башни: Таблетка — белый, Шипучка — розовый, Шприц — бирюзовый, лужа (ядовитая мутация Сиропа) — оранжевый, Ампула — светло-голубой;
 *  яд Антибиотика чисел не показывает (цвет нужен для полноты таблицы); Лампа — жёлтый, Витамин не бьёт (цвет для полноты); Холод и Пластырь прямым ударом не бьют (цвета для полноты). */
const DAMAGE_COLORS: Record<TowerStats['targeting'], number> = { radius: 0xffffff, area: COLORS.fizz, beam: COLORS.needle, puddle: COLORS.puddle, snipe: 0x9fe4ff, poison: COLORS.poison, cone: COLORS.lamp, aura: 0xffffff, antibody: COLORS.serum, knockback: COLORS.spray, income: COLORS.probiotic, drip: COLORS.drip, mark: COLORS.vaccine, pull: COLORS.sorbent, freeze: COLORS.frost, trap: COLORS.patch };
/** Урон одного выстрела в карточке: до 1 — с двумя знаками после запятой (тик Лампы), дальше — с одним. */
const hitNum = (x: number): string => num(x < 1 ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10);
/** Цвет числа урона, когда удар ослаблен памятью мутанта (башня того же вида, что и прошлая). */
const RESIST_COLOR = 0x9aa6bd;
/** Сколько холостых выстрелов летит разом. */
const BLANK_MAX = 40;
/** Плёнок на поле не больше (старые исчезают раньше): защита кадра при толпе Плёнок, на баланс не влияет — плёнки лежат на пути толпы с перекрытием. */
const FILM_MAX = 40;
/** Какие башни бьют налёт (глава 2): снаряд, снайпер, яд, взрыв, луч и свет; лужа, аура, Холод и Пластырь — нет. */
const PLAQUE_HITTERS = new Set(['radius', 'snipe', 'poison', 'area', 'beam', 'cone']);
/** Цвет облачка у дула по башне (вид, не баланс). */
const MUZZLE_PUFF: Partial<Record<string, number>> = { pill: 0xffffff, syrup: COLORS.syrup, fizz: COLORS.acid, syringe: COLORS.needle, ampule: 0x9fdcff, antibiotic: COLORS.antibiotic };
/** Защита от «прыжков» после сворачивания вкладки: один кадр не длиннее 50 мс. */
const MAX_FRAME_MS = 50;
/** Наибольший шаг расчёта игры, секунды игрового времени: кадр на высокой скорости (×3, ×5) или на медленном устройстве делится на несколько шагов не длиннее этого, поэтому ход боя
 *  (выстрелы, полёт снарядов, рывки, выход бактерий) не зависит от скорости игры и кадров в секунду. Это свойство движка, не число баланса. */
const SIM_STEP_SEC = 1 / 30;
/** Если кадр очень длинный, за него выйдет не больше стольких бактерий (защита от лавины). */
const MAX_SPAWNS_PER_FRAME = 10;
/** Все типы бактерий в порядке появления в игре. */
const KINDS = Object.keys(CONFIG.types) as BacteriumKind[];
/** За сколько секунд до вылупления на яйце видна трещина (глава 14). */
const EGG_CRACK_SEC = 1.5;
/** Цепной взрыв: пауза до второго взрыва, секунд; радиус поиска бактерии для него, пикселей. */
const CHAIN_DELAY_SEC = 0.3;
const CHAIN_REACH_PX = 160;
/** Как часто показывается число урона над бактерией, которую жжёт конус Лампы (тики идут 10 раз в секунду — число накапливает урон), секунд игрового времени. */
const LIGHT_NUMBER_SEC = 0.5;
/** Откуда на экране начинается вспышка луча «Шприца» (от центра башни), пикселей: чуть дальше кончика ствола. */
const BEAM_START_PX = 50;
/** Во что распадается делящаяся (правило игры, не число баланса). */
const SPLITS_INTO: BacteriumKind = 'coccus';
/** Кого рожает матка (правило игры; сколько и как часто — в таблице типов). */
const BREWS_INTO: BacteriumKind = 'swarm';
/** Кто выходит следующим в волне: тип, вход (null — случайный) и сколько секунд ждать до следующего (в пачке — короткая пауза); босс и награда (уровень нового формата: доля дохода волны). */
interface SpawnItem {
  kind: BacteriumKind;
  edge: Edge | null;
  gapSec: number;
  boss?: BossId;
  bossTune?: Partial<BossSpec>;
  reward?: number;
}
/** Номер бита босса в записи побед (`DnaInput.bossBits`): мини-боссы 10, 20, 30, 40-й волн — биты 0–3, босс уровня — бит 4. */
const BOSS_BIT = 4;
/** Кнопка «Лихорадки»: круг в правом верхнем углу окна карты, под верхней полосой (пикселей экрана игры). */
const FEVER_BTN = { x: W - 52, y: TOP_H + 50, r: 38 };
/** Полоса прочности босса вверху окна карты: центр, ширина и высота, пикселей экрана игры. */
const BOSS_BAR = { x: W / 2, y: TOP_H + 34, w: 520, h: 16 };
/** Очередь луча «Шприца»: сколько ударов ещё осталось и сколько секунд до следующего. */
interface BeamBurst {
  tower: Tower;
  left: number;
  timer: number;
  /** Номер удара в очереди (с нуля): «Спираль» усиливает каждый следующий. */
  index: number;
}
/** Второй взрыв «Цепной» Шипучки: через сколько секунд, где и с какими числами. */
interface ChainBlast {
  left: number;
  x: number;
  y: number;
  stats: TowerStats;
}

type State = 'playing' | 'paused' | 'won' | 'lost';
type WavePhase = 'countdown' | 'spawning' | 'pause' | 'done';

export class GameScene extends Phaser.Scene {
  private state: State = 'playing';
  private elapsed = 0;
  /** Только режим проверки: сколько кадров посчитано, сумма базовых шагов времени (без кнопки скорости) и журнал событий игры (см. QaEvent в debug.ts). */
  private qaFrames = 0;
  private qaBaseSec = 0;
  private qaEvents: QaEvent[] = [];
  private qaChip = '';
  private coins = 0;
  private lives = 0;
  private kills = 0;
  private splits = 0;
  private disables = 0;
  private leaked = 0;
  private shots = 0;
  private slows = 0;
  /** Сколько раз Антибиотик отравил бактерию, сколько ударов поглотил поглотитель и сколько прыжков сделали прыгуны (за партию). */
  private poisons = 0;
  private absorbs = 0;
  private leaps = 0;
  /** Сколько облаков оставили токсины за партию. */
  private cloudsMade = 0;
  /** Сколько раз Холод замораживал, сколько ловушек положил Пластырь и сколько раз паразит присосался к башне (за партию). */
  private freezes = 0;
  private trapsMade = 0;
  private latches = 0;
  /** Сыворотка и Спрей (этап 7): антитела на поле; сколько выпущено, сколько мелких поглощено, сколько крупных удержано; сколько раз Спрей отбросил бактерий и сколько бактерий отлетело. */
  private antibodies: Antibody[] = [];
  private antibodiesMade = 0;
  private antibodyAbsorbs = 0;
  private antibodyHolds = 0;
  private knocks = 0;
  private knocked = 0;
  /** Пробиотик и Капельница (этап 7, пачка 2): сколько монет принесли Пробиотики и сколько раз (выплат по башням), сколько жизней вернула «Микрофлора»;
   *  капли Капельниц в полёте (до удара осталось `left` секунд), сколько выпущено и сколько ударов было. */
  private incomePaid = 0;
  private incomePayouts = 0;
  private incomeLives = 0;
  private incomePool = 0;
  private drips: { x: number; y: number; st: TowerStats; left: number }[] = [];
  private dripsMade = 0;
  private dripHits = 0;
  /** Вакцина и Сорбент (этап 7, пачка 3): сколько раз метили и сколько бактерий помечено; убитые по видам за попытку, пока стоит Вакцина («сильнее против вида»), и порог
   *  (наименьший у стоящих Вакцин); сколько раз Сорбент стягивал, сколько бактерий стянуто, сколько облаков и плёнок убрано. */
  private markPulses = 0;
  private marked = 0;
  private vaccineKills: Record<string, number> = {};
  private pullsMade = 0;
  private pulled = 0;
  private cloudsCleared = 0;
  private filmsCleared = 0;
  private spawned = 0;
  /** Накопленный урон по жизням от «дробных» бактерий (рой): целые жизни списываются, остаток ждёт следующих. */
  private lifePool = 0;
  /** Сколько бактерий ещё погасит щит у линии (улучшение «Щит у линии») и сколько жизней они отняли бы: для звёзд считаются потерянными. */
  private shieldLeft = 0;
  private shieldAbsorbed = 0;
  /** Скорость игры, выбранная игроком кнопкой (1, 2, 3 …): множитель времени сверх тестового `?speed`. */
  private userSpeed = 1;
  /** Сколько монет за партию унесли Воришка, Казначей и Нарыв (глава 4), монет: для проверок. */
  coinsStolen = 0;
  /** «Чих» (уровень 9): секунд с прошлого чиха и сколько чихов было за партию (для проверок). */
  private sneezeClock = 0;
  private migraineClock = 0;
  /** Пищевой комок (глава 6): часы до следующего, сам комок (картинка, центр, сдвиг за всё время, сколько секунд висит) и счётчики для проверок. */
  private bolusClock = 0;
  private bolus: { img: Phaser.GameObjects.Image; x: number; y: number; x0: number; dx: number; left: number } | null = null;
  bolusesMade = 0;
  /** Лужи, стёртые Тараном, Бульдозером и Кислотником; отклеенные Бульдозером; облака Ядовитого облака и Кислотника (глава 6, для проверок). */
  puddlesErased = 0;
  trapsFreed = 0;
  bossClouds = 0;
  towerClouds = 0;
  /** Глава 7: слияния Сливающихся и вобранные боссами бактерии за партию (для проверок). */
  mergesMade = 0;
  engulfsMade = 0;
  /** Глава 8: сколько раз лопнул Подрывник (или Фугас) и скольких бактерий толкнуло; сколько камней разбито и монет из них. */
  pushesMade = 0;
  pushedTotal = 0;
  stonesBroken = 0;
  stoneCoins = 0;
  /** Глава 9: сколько развилок выбрали Следопыты и боссы по башням (branchPicks) и сколько раз бактерия пошла за ведущим (branchFollows). */
  branchPicks = 0;
  /** Глава 10, Резистентная: шаги привыкания по видам башен (id башни → шагов, 0…`resistRules.maxSteps`), убитые Резистентные по видам башен с прошлого привыкания,
   *  волна, в которой привыкание уже было (−1 — не было). Режим проверки читает в снимке. */
  resistSteps = new Map<string, number>();
  private resistKills = new Map<string, number>();
  private resistWave = -1;
  branchFollows = 0;
  sneezes = 0;
  /** Сколько капсул ДНК Носителя и Сундука собрано за партию (глава 5), штук: для проверок. */
  carrierCapsules = 0;
  /** Накопленная дробная часть наград (`economy.rewardMul`): целые монеты зачисляются, остаток ждёт следующих бактерий. */
  private rewardPool = 0;
  /** Каких боссов уровня игрок победил в этой партии (биты, см. `BOSS_BIT`). */
  private bossBits = 0;
  /** «Лихорадка»: сколько секунд ещё действует и сколько до готовности (отсчёт перезарядки — с начала действия); кнопка и её надпись. */
  private feverLeft = 0;
  private feverWait = 0;
  private feverGfx: Phaser.GameObjects.Graphics | null = null;
  private feverText: Phaser.GameObjects.Text | null = null;
  private feverKey = '';
  /** Каким башням светиться в первой волне (`towersBoughtSinceLast`); null — первая волна ещё не началась, пустой набор — она прошла. */
  private glowFor: ReadonlySet<string> | null = null;
  /** (читает снимок режима проверки, qaTools) */ feverUses = 0;
  /** Полоса прочности босса (вверху окна карты): графика, имя; ключ нарисованного состояния. */
  private bossBarGfx!: Phaser.GameObjects.Graphics;
  private bossBarText!: Phaser.GameObjects.Text;
  private bossBarKey = '';

  private bacteria: Bacterium[] = [];
  private towers: Tower[] = [];
  private projectiles: Projectile[] = [];
  /** Холостые выстрелы по неуязвимым: только рисунок. */
  private blanks: BlankShot[] = [];
  private blanksMade = 0;
  /** Капли сиропа в полёте к дорожке, лужи на дорожках и очереди луча «Шприца». */
  private groundShots: GroundShot[] = [];
  private puddles: Puddle[] = [];
  /** Облака токсина на поле. */
  private clouds: Cloud[] = [];
  /** Плёнка на дорожке (вид «Плёнка», глава 2): ослабляет урон снарядов по бактериям на ней. */
  private films: FilmPatch[] = [];
  private filmsMade = 0;
  /** Налёт на карте (глава 2) и клетки, которые он ещё закрывает; часы ударов башен по налёту (секунды с прошлого удара); счётчики для проверок. */
  private plaques: Plaque[] = [];
  private plaqueTiles = new Set<string>();
  private plaqueClock = new Map<Tower, number>();
  private plaqueStrikes = 0;
  private plaquesBroken = 0;
  /** Пробки на карте (глава 3) и клетки, которые они ещё закрывают; очки ДНК из капсул разбитых пробок этой партии; счётчики для проверок. */
  private plugs: Plug[] = [];
  private plugTiles = new Set<string>();
  /** (читает снимок режима проверки, qaTools) */ capsuleDna = 0;
  /** Где лежали капсулы пробок, разбитых раньше срока (`obstacles.plugWaves`): их ДНК придёт, когда столько волн пройдено. */
  private earlyCapsules: { x: number; y: number }[] = [];
  private plugsBroken = 0;
  /** Комки слизи в полёте (плевки Плевуна, Мортиры, Отита) и счётчики плевков и попаданий для проверок. */
  private spits: { img: Phaser.GameObjects.Image; tower: Tower; x: number; y: number }[] = [];
  private spitsMade = 0;
  private slimeHits = 0;
  /** Ловушки Пластыря на дорожках и нити паразитов к башням (одна картинка-линия на всех). */
  private traps: Trap[] = [];
  private threads!: Phaser.GameObjects.Graphics;
  /** Какой множитель паузы от паразита показан в карточке выбранной башни (если изменился — карточка перерисовывается). */
  private cardLatch = 1;
  /** Множитель паузы от ауры Витамина, с которым нарисована карточка (чтобы перерисовать её, когда он изменился). */
  private cardAura = 1;
  /** Прибавка к урону от соседей, показанная в карточке. */
  private cardDamage = 1;
  /** На какой волне нарисована карточка: доход Пробиотика меняется от волны к волне. */
  private cardWave = 0;
  private bursts: BeamBurst[] = [];
  private chains: ChainBlast[] = [];
  /** Занятые клетки (ключ «колонка,ряд»). */
  private occupied = new Set<string>();
  /** Какая башня выбрана на панели (тап по клетке поставит её). */
  private selected: TowerId | null = null;
  /** Поставленная башня, выбранная на карте (её карточка — в правой панели), и идёт ли выбор пары для слияния. */
  private selectedTower: Tower | null = null;
  private mergeMode = false;
  /** Сколько жизней отняла каждая порода бактерий за партию (то, что реально списано; поглощённое щитом не считается): для строки на экране проигрыша. */
  private livesLostByKind: Partial<Record<BacteriumKind, number>> = {};
  /** То же у боссов и мини-боссов: у них своё имя, вид-основа к ним не относится. */
  private livesLostByBoss: Partial<Record<BossId, number>> = {};
  /** Следующая волна — с боссом: таймер волны красный (п. 3.1 сообщения владельца 1 от 26 октября 2026). */
  private bossNext = false;
  private merges = 0;
  private sells = 0;
  private mutationsPicked = 0;
  /** Для строки итога попытки (src/attempt.ts): сколько башен построено, игровые секунды на каждой скорости, монеты на старте волн 10, 20, …, улучшения на старте партии. */
  private builds = 0;
  private speedSec: Record<number, number> = {};
  private coinsAtWave = new Map<number, number>();
  private entryLevels: [string, number][] = [];
  /** (читает снимок режима проверки, qaTools) */ attemptText = '';
  /** Кнопка «Скопировать итог» на экране конца уровня (или null). */
  /** (читает снимок режима проверки, qaTools) */ copyButton: { x: number; y: number; w: number; h: number } | null = null;
  /** Реклама с вознаграждением на экране конца попытки (этап 9, раздел 2.1 плана): кнопка (null — кнопки нет: нет SDK или попытка идёт) и что с показом в этой попытке:
   *  `idle` — можно смотреть, `busy` — реклама открыта, `rewarded` — награда получена, `closed` — закрыта без награды, `error` — не показана. Показ — не больше одного за попытку. */
  /** (читает снимок режима проверки, qaTools) */ rewardButton: { x: number; y: number; w: number; h: number } | null = null;
  /** (читает снимок режима проверки, qaTools) */ adReward: 'idle' | 'busy' | 'rewarded' | 'closed' | 'error' = 'idle';
  /** (читает снимок режима проверки, qaTools) */ adStartCoins = 0;
  /** Идёт ли переход с экрана конца попытки через полноэкранную рекламу («Заново», «В меню»): повторные нажатия не считаются. */
  private adLeaving = false;
  /** Награда за рекламу, с которой началась попытка, уже потрачена (`spendAdStart`). */
  private adCoinsSpent = false;
  /** Метка партии, у каждой своя: ответ рекламы, запрошенной на экране конца прошлой партии, новую не трогает. */
  private run = {};
  /** Сколько пройденных волн записано в запись прерванной попытки (src/unfinished.ts). */
  private unfinishedWaves = 0;

  // Волны
  private phase: WavePhase = 'countdown';
  private phaseTimer = 0;
  /** Сколько волн уже началось. */
  private waveIdx = 0;
  private waveSpawned = 0;
  private waveCount = 0;
  /** Кто выйдет в текущей волне, по порядку выхода. */
  private waveQueue: SpawnItem[] = [];
  /** Какие типы бактерий уже появлялись (в порядке появления). */
  private introduced: BacteriumKind[] = [];
  /** Плашки, ждущие показа (по одной за тап), и когда можно закрыть текущую (реальные часы, мс). */
  /** Кнопка «Заново» на экране конца уровня (центр и размер на экране игры), пока экран не показан — null. */
  /** (читает снимок режима проверки, qaTools) */ endButton: { x: number; y: number; w: number; h: number } | null = null;
  /** Кнопка «Улучшения» на экране конца уровня и сколько очков ДНК начислено за эту партию (0, пока партия идёт). */
  /** (читает снимок режима проверки, qaTools) */ upgradesButton: { x: number; y: number; w: number; h: number } | null = null;
  /** Кнопки «Следующий уровень» и «В меню» на экране конца уровня и «В меню» на паузе (или null). */
  /** (читает снимок режима проверки, qaTools) */ nextButton: { x: number; y: number; w: number; h: number } | null = null;
  /** (читает снимок режима проверки, qaTools) */ menuButton: { x: number; y: number; w: number; h: number } | null = null;
  private pauseResumeButton: { x: number; y: number; w: number; h: number } | null = null;
  private pauseMenuButton: { x: number; y: number; w: number; h: number } | null = null;
  private pauseAlmanacButton: { x: number; y: number; w: number; h: number } | null = null;
  private pauseSettingsButton: { x: number; y: number; w: number; h: number } | null = null;
  /** Окно «Настройки», открытое с паузы (null — закрыто). */
  private settingsWindow: SettingsWindow | null = null;
  private pauseRestartButton: { x: number; y: number; w: number; h: number } | null = null;
  /** (читает снимок режима проверки, qaTools) */ dnaGained = 0;
  private dnaAwarded = false;
  /** Уровень уже был пройден до этой партии: очки за волны — доля `meta.dna.replayFactor`. */
  private dnaReplay = false;
  /** Звёзды, заработанные в этой партии (0 при проигрыше), и очки ДНК за впервые полученные звёзды. */
  private stars = 0;
  private starDna = 0;
  /** Разбивка очков ДНК за партию на экране конца уровня (волны, победа, звёзды) и сама строка. */
  private dnaParts: DnaParts & { stars: number } = { waves: 0, win: 0, coins: 0, bosses: 0, flawless: 0, capsule: 0, floor: 0, stars: 0 };
  /** Строка «До «узел» не хватает N ДНК» на экране конца уровня (или пусто). */
  /** (читает снимок режима проверки, qaTools) */ needLine = '';
  /** (читает снимок режима проверки, qaTools) */ endDnaLines: string[] = [];
  /** Нижний край и наибольшая ширина текстов на затемнении (конец уровня, пауза), пикселей экрана игры: проверка «текст не налезает на кнопки». */
  /** (читает снимок режима проверки, qaTools) */ overlayBox = { bottom: 0, maxWidth: 0 };
  private coinsLeft = 0;
  private waveInterval = 1;
  private spawnTimer = 0;
  private plannedTotal = 0;
  /** Суммарная прочность всех запланированных бактерий уровня (HP из таблицы типов, без роста прочности по волнам); для проверок. */
  private plannedHp = 0;
  private firstWaves: Record<string, number> = {};
  private panelKey = '';

  /** Тап по экрану паузы не закрывает её раньше этого момента (реальные часы, мс) — иначе тап по кнопке «пауза» сразу её снимет. */
  private resumeAllowedAt = 0;
  /** Паузу поставила площадка (`game_api_pause`), а не игрок: по `game_api_resume` игра продолжается сама. */
  private pausedByPlatform = false;
  /** Кадр, в котором пауза снята (кнопкой «Продолжить», кнопкой паузы или тапом по экрану): касание, начатое в этом кадре, принадлежит интерфейсу паузы, а не карте. */
  private resumeFrame = -1;
  /** Кнопки экрана конца не срабатывают раньше этого момента (реальные часы, мс) — чтобы не нажать случайно, продолжая тапать. Infinity — экран ещё не показан: отсчёт начнётся в `update`. */
  private restartAllowedAt = 0;
  /** Карточки свойств не срабатывают раньше этого момента (реальные часы, мс): они появляются прямо под пальцем, а отменить выбор нельзя. */
  private pickAllowedAt = 0;
  /** Карта поднята над карточкой башни: вид до этого и вид после; null — не поднята. */
  private lifted: { before: Shot; after: Shot } | null = null;

  private world!: Phaser.GameObjects.Container;
  private puddleLayer!: Phaser.GameObjects.Container;
  private towerLayer!: Phaser.GameObjects.Container;
  private bacteriaLayer!: Phaser.GameObjects.Container;
  /** Слой боссов: в новом виде — над остальными бактериями, иначе тот же, что у них. */
  private bossLayer!: Phaser.GameObjects.Container;
  /** Поле нового вида (null — прежний рисунок карты). */
  private stage: BattleStage | null = null;
  private projectileLayer!: Phaser.GameObjects.Container;
  private ghostLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;
  private ghost!: Phaser.GameObjects.Container;
  private ghostArt!: Phaser.GameObjects.Container;
  private ghostRange!: Phaser.GameObjects.Graphics;
  private ghostAim!: Phaser.GameObjects.Graphics;
  private ghostBarrel!: Phaser.GameObjects.Container;
  private ghostCell!: Phaser.GameObjects.Graphics;
  private overlay: Phaser.GameObjects.Container | null = null;
  private rig!: CameraRig;
  private effects!: Effects;
  private panel!: Panel;

  constructor() {
    super('Game');
  }

  /** Правила текущего уровня: состав волн, рост прочности, кривая наград (`levelParams`). */
  private params!: LevelParams;

  /** Уровень приходит от экрана выбора (`scene.start('Game', { level })`); без него остаётся прежний (из адреса `?level=N` или последний сыгранный). */
  init(data?: { level?: number }): void {
    // закрытый уровень не запускается (в режиме проверки — любой; находка аудита MASTER-0065)
    if (data?.level && (QA_ENABLED || isLevelOpen(data.level))) setCurrentLevel(data.level);
    this.params = levelParams(currentLevel());
    useLevelMap(currentLevel());
    setActiveCondition(levelCondition(currentLevel()));
  }

  create(): void {
    if (QA_NORENDER) this.sys.setVisible(false); // боты без рисования: менеджер сцен не рисует эту сцену, игровая логика идёт как обычно
    // Сцена при перезапуске не создаётся заново, поэтому всё обнуляем вручную.
    this.state = 'playing';
    // Разметка игрового процесса для площадки (GameplayAPI): партия идёт, пока сцена играет; уход со сцены её останавливает
    gameplay(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => gameplay(false));
    // музыка главы уровня (план звука 4 декабря 2026, п. 2); на паузе и на экране конца — тише
    music.play(chapterOfLevel(currentLevel()));
    music.setBoss(false);
    music.duck(false);
    this.elapsed = 0;
    this.qaFrames = 0;
    this.qaBaseSec = 0;
    this.qaEvents = [];
    this.qaChip = '';
    // награда за рекламу с прошлого экрана конца попытки (раздел 2.1 плана этапа 9) — прибавка к стартовым монетам этой попытки
    this.adStartCoins = pendingAdCoins();
    this.adCoinsSpent = false;
    // она приходит целиком: условие уровня 26 «вдвое меньше монет» её не режет
    this.coins = Math.floor(((this.params.plan ? this.params.plan.startCoins : CONFIG.economy.startCoins) + coinsBonus() + conditionStartCoins(activeCondition())) * conditionStartCoinsMul(activeCondition())) + this.adStartCoins;
    this.rewardButton = null;
    this.adReward = 'idle';
    this.adLeaving = false;
    this.run = {};
    // запись прерванной попытки (раздел 2.2 плана этапа 9): новая попытка этой вкладки
    beginUnfinished();
    this.unfinishedWaves = 0;
    this.lives = this.maxLives();
    this.kills = 0;
    this.splits = 0;
    this.disables = 0;
    this.leaked = 0;
    this.livesLostByKind = {};
    this.livesLostByBoss = {};
    this.shots = 0;
    this.slows = 0;
    this.poisons = 0;
    this.absorbs = 0;
    this.leaps = 0;
    this.cloudsMade = 0;
    this.filmsMade = 0;
    this.freezes = 0;
    this.trapsMade = 0;
    this.latches = 0;
    this.antibodiesMade = 0;
    this.antibodyAbsorbs = 0;
    this.antibodyHolds = 0;
    this.knocks = 0;
    this.knocked = 0;
    this.incomePaid = 0;
    this.incomePayouts = 0;
    this.incomeLives = 0;
    this.incomePool = 0;
    this.dripsMade = 0;
    this.dripHits = 0;
    this.markPulses = 0;
    this.marked = 0;
    this.vaccineKills = {};
    this.pullsMade = 0;
    this.pulled = 0;
    this.cloudsCleared = 0;
    this.filmsCleared = 0;
    this.cardLatch = 1;
    this.cardAura = 1;
    this.cardDamage = 1;
    this.cardWave = 0;
    this.spawned = 0;
    this.lifePool = 0;
    this.shieldLeft = shieldCharges();
    this.shieldAbsorbed = 0;
    this.rewardPool = 0;
    this.coinsStolen = 0;
    this.sneezeClock = 0;
    this.migraineClock = 0;
    this.sneezes = 0;
    this.bolusClock = 0;
    this.bolus = null;
    this.bolusesMade = 0;
    this.puddlesErased = 0;
    this.trapsFreed = 0;
    this.bossClouds = 0;
    this.towerClouds = 0;
    this.mergesMade = 0;
    this.engulfsMade = 0;
    this.pushesMade = 0;
    this.pushedTotal = 0;
    this.branchPicks = 0;
    this.branchFollows = 0;
    this.resistSteps = new Map();
    this.resistKills = new Map();
    this.resistWave = -1;
    setBranchPicker((b, node, options) => this.pickBranch(b, node, options));
    this.tunnels = [];
    setTunnelPicker((b, node) => this.digTunnel(b, node));
    this.stonesBroken = 0;
    this.stoneCoins = 0;
    this.carrierCapsules = 0;
    this.endButton = null;
    this.upgradesButton = null;
    this.copyButton = null;
    this.nextButton = null;
    this.menuButton = null;
    this.pauseResumeButton = null;
    this.pauseMenuButton = null;
    this.pauseAlmanacButton = null;
    this.pauseSettingsButton = null;
    this.settingsWindow = null;
    this.pauseRestartButton = null;
    setScreenInfo(null);
    this.dnaGained = 0;
    this.stars = 0;
    this.starDna = 0;
    this.dnaParts = { waves: 0, win: 0, coins: 0, bosses: 0, flawless: 0, capsule: 0, floor: 0, stars: 0 };
    this.needLine = '';
    this.bossBits = 0;
    this.feverLeft = 0;
    this.feverWait = 0;
    this.feverGfx = null;
    this.feverText = null;
    this.feverKey = '';
    this.feverUses = 0;
    this.bossBarKey = '';
    this.endDnaLines = [];
    this.overlayBox = { bottom: 0, maxWidth: 0 };
    this.coinsLeft = 0;
    this.dnaAwarded = false;
    this.dnaReplay = false;
    this.bacteria = [];
    this.towers = [];
    this.projectiles = [];
    this.blanks = [];
    this.blanksMade = 0;
    this.groundShots = [];
    this.puddles = [];
    this.clouds = [];
    this.films = [];
    this.plaques = [];
    this.plaqueTiles = new Set();
    this.plaqueClock = new Map();
    this.plaqueStrikes = 0;
    this.plaquesBroken = 0;
    this.plugs = [];
    this.plugTiles = new Set();
    this.capsuleDna = 0;
    this.earlyCapsules = [];
    this.plugsBroken = 0;
    this.spits = [];
    this.spitsMade = 0;
    this.slimeHits = 0;
    // перезапуск на той же карте: пробки снова целы, ветки закрыты
    closePlugs();
    setValve(0);
    setConditionWave(1);
    this.traps = [];
    this.antibodies = [];
    this.drips = [];
    this.bursts = [];
    this.chains = [];
    this.occupied = new Set();
    this.selected = null;
    this.selectedTower = null;
    this.mergeMode = false;
    this.merges = 0;
    this.sells = 0;
    this.mutationsPicked = 0;
    this.builds = 0;
    this.speedSec = {};
    this.coinsAtWave = new Map();
    this.entryLevels = Object.entries(metaLevels()).filter(([, n]) => n > 0);
    this.attemptText = '';
    this.copyButton = null;
    this.phase = 'countdown';
    this.phaseTimer = CONFIG.waves.firstDelaySec;
    this.waveIdx = Math.min(QA_START_WAVE, this.waveTotal()) - 1;
    this.glowFor = null;
    this.waveSpawned = 0;
    this.waveCount = 0;
    this.waveQueue = [];
    this.introduced = [];
    this.spawnTimer = 0;
    this.plannedTotal = 0;
    this.plannedHp = 0;
    this.firstWaves = {};
    for (let i = 0; i < this.waveTotal(); i++) {
      const kinds = this.waveKinds(i);
      for (const kind of kinds) if (this.firstWaves[kind] === undefined) this.firstWaves[kind] = i + 1;
      this.plannedTotal += kinds.length;
      for (const kind of kinds) this.plannedHp += CONFIG.types[kind].hp;
      if (this.params.plan?.waves[i]?.boss) this.plannedTotal++;
    }
    this.panelKey = '';
    this.resumeAllowedAt = 0;
    this.pausedByPlatform = false;
    this.resumeFrame = -1;
    this.restartAllowedAt = 0;
    this.pickAllowedAt = 0;
    this.lifted = null;
    this.overlay = null;

    this.input.mouse?.disableContextMenu();

    // Мир: карта и всё, что на ней. Камера двигает и масштабирует этот контейнер; панель лежит поверх и не двигается.
    // имя — для перечня надписей режима проверки (`src/qaFonts.ts`: надписи мира карты масштабируются вместе с камерой карты)
    this.world = this.add.container(0, 0).setName('world');
    const mapLayer = this.add.container(0, 0);
    this.puddleLayer = this.add.container(0, 0);
    this.ghostLayer = this.add.container(0, 0);
    this.towerLayer = this.add.container(0, 0);
    this.bacteriaLayer = this.add.container(0, 0);
    this.projectileLayer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);
    this.bossLayer = this.bacteriaLayer;
    this.stage = null;
    if (hasLook(this)) {
      // новый вид: боссы — над обычными бактериями, башни — поверх всех
      this.bossLayer = this.add.container(0, 0);
      this.world.add([mapLayer, this.puddleLayer, this.ghostLayer, this.bacteriaLayer, this.bossLayer, this.towerLayer, this.projectileLayer, this.fxLayer]);
      this.stage = new BattleStage(this, mapLayer, (key) => this.cellFree(key));
      this.prepareBugs();
    } else {
      this.world.add([mapLayer, this.puddleLayer, this.ghostLayer, this.towerLayer, this.bacteriaLayer, this.projectileLayer, this.fxLayer]);
      addMap(this, mapLayer);
    }
    if (this.stage) addBlocks(this, mapLayer);
    const own = this.stage !== null || hasOrganArt(); // карта со своим рисунком: зоны (темнота, течение, кислота) уже на ней
    // Препятствия главы 2: зубы (рисунок один на размер) и налёт; на карте главы 7 те же клетки — ворсинки
    for (const key of TOOTH_TILES) {
      if (this.stage || BONE_TILES.has(key) || hasOwnBlocks()) continue;
      const [c, r] = key.split(',').map(Number);
      const at = tileCenter(c, r);
      mapLayer.add((LEVEL.villi ? villiImage(this, CONFIG.map.tile) : toothImage(this, CONFIG.map.tile - 6)).setPosition(at.x, at.y));
    }
    for (const spec of PLAQUES) {
      const plaque = new Plaque(this, mapLayer, spec.cells, LEVEL.stones ?? false);
      this.plaques.push(plaque);
      for (const key of plaque.keys) this.plaqueTiles.add(key);
    }
    // Препятствия главы 3: хрящ и пробки на коротких ветках (клетки у закрытой ветки — под постройку после того, как пробка разбита)
    for (const key of CARTILAGE_TILES) {
      if (this.stage || SEPTUM_TILES.has(key)) continue;
      const [c, r] = key.split(',').map(Number);
      const at = tileCenter(c, r);
      // рубец (глава 4) — тоже непроходимая клетка, но свой рисунок
      mapLayer.add((SCAR_TILES.has(key) ? scarImage : cartilageImage)(this, CONFIG.map.tile - 6, !own).setPosition(at.x, at.y));
    }
    // Кости (глава 13): одна кость — на все свои клетки
    for (const bone of (this.stage ? null : LEVEL.bones) ?? []) {
      const first = tileCenter(bone.cells[0][0], bone.cells[0][1]);
      const last = tileCenter(bone.cells[bone.cells.length - 1][0], bone.cells[bone.cells.length - 1][1]);
      const vertical = bone.cells.length > 1 && bone.cells[0][0] === bone.cells[1][0];
      mapLayer.add(boneImage(this, bone.cells.length, CONFIG.map.tile - 8, CONFIG.map.tile, vertical).setPosition((first.x + last.x) / 2, (first.y + last.y) / 2));
    }
    // Извилины (глава 15): одна складка — на все свои клетки
    for (const gyrus of (this.stage ? null : LEVEL.gyri) ?? []) {
      const first = tileCenter(gyrus.cells[0][0], gyrus.cells[0][1]);
      const last = tileCenter(gyrus.cells[gyrus.cells.length - 1][0], gyrus.cells[gyrus.cells.length - 1][1]);
      const vertical = gyrus.cells.length > 1 && gyrus.cells[0][0] === gyrus.cells[1][0];
      mapLayer.add(gyrusImage(this, gyrus.cells.length, CONFIG.map.tile - 6, CONFIG.map.tile, vertical).setPosition((first.x + last.x) / 2, (first.y + last.y) / 2));
    }
    // Перегородки (глава 9): одна перегородка — полоса через свои клетки (в ряд или в столбец)
    for (const septum of (this.stage ? null : LEVEL.septa) ?? []) {
      const first = tileCenter(septum.cells[0][0], septum.cells[0][1]);
      const last = tileCenter(septum.cells[septum.cells.length - 1][0], septum.cells[septum.cells.length - 1][1]);
      const vertical = septum.cells[0][0] === septum.cells[septum.cells.length - 1][0] && septum.cells.length > 1;
      mapLayer.add(septumImage(this, septum.cells.length, CONFIG.map.tile - 8, CONFIG.map.tile, vertical).setPosition((first.x + last.x) / 2, (first.y + last.y) / 2));
    }
    // Зона «темнота» (глава 4): затенение клеток поверх карты, под башнями
    if (!own) for (const key of DARK_TILES) {
      const [c, r] = key.split(',').map(Number);
      const at = tileCenter(c, r);
      mapLayer.add(darknessTileImage(this, CONFIG.map.tile).setPosition(at.x, at.y));
    }
    // Зона «течение» (глава 5): струи и стрелки на клетках дорожки у рёбер течения, поверх дорожки, под бактериями
    if (!own) for (const key of FLOW_TILES) {
      const [c, r] = key.split(',').map(Number);
      const at = tileCenter(c, r);
      mapLayer.add((LEVEL.blood ? bloodCurrentTileImage : flowTileImage)(this, CONFIG.map.tile).setPosition(at.x, at.y));
    }
    // Зона «кислота» (глава 6): жёлто-зелёные пятна с пузырьками на клетках дорожки у рёбер кислоты
    if (!own) for (const key of ACID_TILES) {
      const [c, r] = key.split(',').map(Number);
      const at = tileCenter(c, r);
      mapLayer.add((LEVEL.bile ? bileTileImage : acidTileImage)(this, CONFIG.map.tile).setPosition(at.x, at.y));
    }
    // Клапан (глава 14): створки в начале обеих веток, поперёк дорожки
    this.valveArt = [];
    VALVE_EDGES.forEach((id, i) => {
      const p = pointAt(EDGES[id], Math.min(EDGES[id].length * 0.3, CONFIG.map.tile * 1.4));
      const pair = [false, true].map((closed) => (this.stage ? blockImage(this, 'valve', CONFIG.map.pathWidth, Number(closed)) : valveImage(this, CONFIG.map.pathWidth, closed)).setPosition(p.x, p.y).setRotation(p.angle - Math.PI));
      for (const art of pair) mapLayer.add(art);
      this.valveArt.push(pair);
      this.showValve(i);
    });
    (LEVEL.plugs ?? []).forEach((spec, i) => {
      if (!PLUG_LOCKED[i]) return;
      // тромб (глава 11): только при условии «Тромб»; без него ветка открыта с начала
      if (spec.thrombus && conditionThrombusUntil() <= 0) {
        openPlug(i);
        return;
      }
      const plug = new Plug(this, mapLayer, i, spec.dna === true, spec.thrombus === true, spec.lymph === true);
      this.plugs.push(plug);
      for (const key of plug.keys) this.plugTiles.add(key);
    });

    this.rig = new CameraRig(this.world, VIEW, WORLD, { min: ZOOM_MIN, max: CONFIG.camera.zoomMax });
    const start = unitCenter(LEVEL.startCenter[0], LEVEL.startCenter[1]);
    this.rig.set(CONFIG.camera.zoomStart, start.x, start.y);
    // первый вход на карту: сначала видно её всю, затем камера подлетает к рабочему виду
    if (this.stage && (!QA_MODE || QA_FLIGHT) && !settings.calm && !shownMaps.has(MAP_ID)) {
      this.rig.set(ZOOM_MIN, WORLD.w / 2, WORLD.h / 2);
      this.rig.flyTo(CONFIG.camera.zoomStart, start.x, start.y, FLIGHT.waitMs, FLIGHT.ms);
    }
    shownMaps.add(MAP_ID);

    this.threads = this.add.graphics();
    this.projectileLayer.add(this.threads);
    skipOffScreen(this, this.world);
    this.effects = new (this.stage ? LookEffects : Effects)(this, this.fxLayer, (ms, intensity) => this.rig.shake(ms, intensity));
    this.bossBarGfx = this.add.graphics().setDepth(99).setVisible(false);
    this.bossBarText = this.add.text(BOSS_BAR.x, BOSS_BAR.y - BOSS_BAR.h / 2 - 2, '', this.textStyle(fs(18, 22))).setOrigin(0.5, 1).setDepth(99).setVisible(false);
    if (this.stage) {
      // затемнение верхней полосы нового вида спускается ниже её края: полоса босса и имя рисуются поверх него
      this.bossBarText.setFontFamily(TITLE_FONT).setY(BOSS_BAR.y - BOSS_BAR.h / 2 - 5).setDepth(100.3);
      this.bossBarGfx.setDepth(100.2);
    }
    if (feverOwned()) this.buildFeverButton();
    // Особое условие уровня: в бою — только значок, без текста (план docs/content-plan-2026-10-26.md, раздел 5), в верхней полосе — не над картой
    const cond = activeCondition();
    if (cond) conditionIconImage(this, cond, CONDITION_ICON.r).setPosition(CONDITION_ICON.x, CONDITION_ICON.y).setDepth(CONDITION_ICON.depth);
    this.buildGhost();
    this.userSpeed = this.loadSpeed();
    this.panel = new Panel(this, {
      onTower: (id) => this.toggleTower(id),
      onPause: () => this.togglePause(),
      onSpeed: () => this.cycleSpeed(),
      onWave: () => this.startWaveNow(),
      onMerge: () => this.toggleMerge(),
      onSell: () => this.sellSelected(),
      onPick: (index) => this.pickMutation(index),
      onRotate: (dir) => this.rotateSelected(dir),
      onCardClose: () => this.deselectTower(),
    });
    this.bindKeys();
    this.panel.init(this.maxLives());
    this.panel.setSpeed(this.userSpeed);
    this.panel.setCoins(this.coins);
    this.updateHint();
    this.refreshPanel();

    new MapGestures(this, this.rig, VIEW, {
      isActive: () => this.state === 'playing' && !isPortraitPhone(),
      // Нажатие, которое сняло паузу, — не жест карты: иначе отпускание после «Продолжить» становилось тапом по карте и ставило башню под кнопкой (решение владельца 20 октября 2026, сообщение 2, п. 1.3)
      // Нажатие во время пролёта камеры только ускоряет его: клетка под пальцем ещё едет, башня встала бы не туда
      startBlocked: () => this.game.loop.frame === this.resumeFrame || this.rig.landSoon(FLIGHT.hurryMs),
      onTap: (sx, sy) => this.onTap(sx, sy),
      onHover: (sx, sy) => this.onHover(sx, sy),
      onHoverEnd: () => this.ghost.setVisible(false),
      isCovered: (sx, sy) => this.panel.coversPoint(sx, sy) || (this.feverGfx !== null && Math.hypot(sx - FEVER_BTN.x, sy - FEVER_BTN.y) <= FEVER_BTN.r + 6),
    });
    this.input.on('pointerdown', this.onScreenTap, this);
    if (STRESS) setupStress(this);
    else this.announceStart();
    if (FPS_ENABLED || QA_MODE) installFrameStats(this.game);
    if (FPS_ENABLED) new FpsMeter(this);

    exposeMetaDebug(() => HIDDEN_SCREEN);
    exposeDebug({
      getState: () => qaSnapshot(this),
      lab: () => labHandle(this),
      getEvents: (from = 0) => this.qaEvents.slice(from),
      getGraph: () => ({
        // рёбра, по которым бактерии ходят сейчас; закрытые целой пробкой (глава 3) — отдельно (`closedEdges`): бот их не считает, проверка карт — считает
        edges: EDGES.filter((e) => !CLOSED_EDGES.has(e.id) || VALVE_EDGES.includes(e.id)).map((e) => ({ id: e.id, from: e.from, to: e.to, length: e.length, pts: e.pts.map((p): [number, number] => [p.x, p.y]) })),
        closedEdges: EDGES.filter((e) => CLOSED_EDGES.has(e.id) && !VALVE_EDGES.includes(e.id)).map((e) => ({ id: e.id, from: e.from, to: e.to, length: e.length, pts: e.pts.map((p): [number, number] => [p.x, p.y]) })),
        entrances: ENTRANCE_EDGES.map((e) => e.id),
        exits: Object.keys(LEVEL.nodes).filter((n) => !EDGES.some((e) => e.from === n)),
        // закрытые клетки, зубы, хрящ, налёт (глава 2; разбитый налёт бот не занимает — проще и надёжнее) и клетки у веток целых пробок (глава 3)
        blockedCells: [...BLOCKED_TILES, ...TOOTH_TILES, ...CARTILAGE_TILES, ...PLAQUES.flatMap((p) => p.cells.map(([c, r]) => cellKey(c, r))), ...this.plugTiles].map((key): [number, number] => {
          const [col, row] = key.split(',').map(Number);
          return [col, row];
        }),
        pathCells: [...PATH_TILES].map((key): [number, number] => {
          const [col, row] = key.split(',').map(Number);
          return [col, row];
        }),
        teethCells: [...TOOTH_TILES].map((key): [number, number] => {
          const [col, row] = key.split(',').map(Number);
          return [col, row];
        }),
      }),
      gameToClient: (gx, gy) => this.gameToClient(gx, gy),
      placeTower: (id, col, row, level) => placeTowerQa(this, id as TowerId, col, row, level),
      getArtStats: (prefix) => artStats(prefix),
      getPerf: (reset) => {
        let objects = 0;
        const count = (list: Phaser.GameObjects.GameObject[]): void => {
          for (const obj of list) {
            if ((obj as unknown as { visible?: boolean }).visible === false) continue;
            objects++;
            if (obj instanceof Phaser.GameObjects.Container) count(obj.list);
          }
        };
        count(this.children.list);
        return {
          ...frameReport(reset),
          objects,
          bacteria: this.bacteria.length,
          towers: this.towers.length,
          renderer: this.game.renderer.type === Phaser.WEBGL ? 'webgl' : 'canvas',
          scenario: STRESS ? (STRESS_FIZZ ? 'fizz' : STRESS_HIGH ? 'high' : 'stress') : undefined,
        };
      },
      worldToClient: (wx, wy) => {
        const s = this.rig.worldToScreen(wx, wy);
        return this.gameToClient(s.x, s.y);
      },
      cellToClient: (col, row) => {
        const p = tileCenter(col, row);
        const s = this.rig.worldToScreen(p.x, p.y);
        return this.gameToClient(s.x, s.y);
      },
      revealTower: (id) => this.panel.revealTower(id as TowerId),
      pickTower: (id) => {
        if (this.selected !== id) this.toggleTower(id as TowerId);
      },
      spawnBoss: (id, tune) => {
        // режим проверки: выпускает босса таблицы `bosses` сейчас (боссы глав, чьих уровней ещё нет в игре); ход волн не меняется
        if (!(id in CONFIG.bosses)) return false;
        const bossId = id as BossId;
        this.spawnBacterium({ kind: CONFIG.bosses[bossId].base, edge: null, gapSec: 0, boss: bossId, bossTune: tune });
        return true;
      },
      toothCut: (x, y, angle, length) => toothCut(x, y, angle, length),
      setTowerXp: (col, row, xp) => {
        const tower = this.towers.find((tw) => tw.col === col && tw.row === row);
        if (!tower) return false;
        tower.xp = xp;
        // тот же путь, что после гибели бактерии: новый ранг пересчитывает числа и играет звук ранга
        this.updateRanks();
        return true;
      },
      upgradeTower: (col, row, picks) => {
        const tower = this.towers.find((tw) => tw.col === col && tw.row === row);
        if (!tower) return false;
        tower.upgrade(picks);
        if (this.selectedTower === tower) this.refreshCard();
        return true;
      },
    });
    // реклама открылась в тот же миг, что и бой: он ждёт её закрытия
    if (gameHeld()) this.pauseByPlatform();
  }

  update(time: number, deltaMs: number): void {
    this.rig.tickFlight(deltaMs); // по настоящему времени: на медленном устройстве пролёт не затягивается
    this.rig.tickShake(Math.min(deltaMs, MAX_FRAME_MS));
    this.stage?.update(Math.min(deltaMs, MAX_FRAME_MS) / 1000, this.spotMode());
    this.updateChip(time / 1000);
    if (this.state === 'playing' || this.state === 'paused') this.trackUnfinished();
    if (this.restartAllowedAt === Infinity) this.restartAllowedAt = performance.now() + CONFIG.gameOver.restartLockMs;
    if (this.state !== 'playing' || isPortraitPhone()) return;

    const frameDt = (Math.min(deltaMs, MAX_FRAME_MS) / 1000) * TIME_SCALE * this.userSpeed;
    if (QA_MODE) {
      this.qaFrames++;
      this.qaBaseSec += frameDt / this.userSpeed;
    }
    // Кадр делится на равные шаги не длиннее SIM_STEP_SEC (запас 1e-6 — чтобы кадр ровно в один шаг не делился на два из-за дробной погрешности)
    const steps = Math.max(1, Math.ceil(frameDt / SIM_STEP_SEC - 1e-6));
    const dt = frameDt / steps;
    for (let i = 0; i < steps; i++) {
      this.elapsed += dt;
      this.speedSec[this.userSpeed] = (this.speedSec[this.userSpeed] ?? 0) + dt;
      if (!this.step(dt)) return;
      if (this.state !== 'playing') break;
    }
    this.refreshPanel();
    this.refreshFeverButton();
    this.refreshBossBar();
  }

  /** Один шаг расчёта боя длиной dt секунд игрового времени; false — шаг прерван концом партии (проигрыш), панель в этом кадре не обновляется. */
  private step(dt: number): boolean {
    this.updateFever(dt);
    this.updateWaves(dt);
    if (this.state !== 'playing') return false;

    this.updatePuddles(dt);
    this.applyErase();
    this.applyHealing(dt);
    this.applyDetoxHealing(dt);
    this.updateTunnels(dt);
    this.applyHaste(dt);
    this.applyShields(dt);
    this.applySteals();
    this.applySneeze(dt);
    this.applyMigraine(dt);
    this.applyMerges();
    for (const bacterium of this.bacteria) {
      const leaps = bacterium.leaps;
      bacterium.update(dt);
      if (bacterium.leaps !== leaps) this.leaps++;
    }
    this.updateBosses(dt);
    this.applyEngulf();
    this.applyPoison(dt);
    this.applyTraps(dt);
    this.updateBrood(dt);
    this.updateEggs(dt);
    this.updateFilms(dt);
    // защита от глушения спорами — по Витаминам, стоящим сейчас (а не по прошлому шагу): находки аудита MASTER-0061, 0062
    this.refreshImmunity();
    this.applySpores();
    this.updateBossClouds(dt);
    this.updateBolus(dt);
    this.updateClouds(dt);
    this.updateParasites();
    this.applyAuras();
    this.applyLamps();
    // «Жар» (уровень 21): часы башен идут быстрее
    const towerDt = dt * conditionTowerSpeedMul();
    for (const tower of this.towers) tower.update(towerDt, this.bacteria, (target, x, y) => this.fire(tower, target, x, y), this.stage ? (target, x, y) => this.fireBlank(tower, target, x, y) : undefined);
    this.hitPlaques(dt);
    this.updateSpits(dt);
    this.updateAntibodies(dt);
    this.updateDrips(dt);
    this.updateProjectiles(dt);
    this.updateBlanks(dt);
    this.updateGroundShots(dt);
    this.updateBursts(dt);
    this.updateChains(dt);
    this.resolveArrivals();
    if (this.state !== 'playing') return false;

    if (this.phase === 'done' && this.bacteria.length === 0) this.endGame(true);
    return true;
  }


  /** Вход, по которому выходит бактерия: случайный, а в режиме проверки с `&entrance=N` — всегда ребро N. */
  private pickEntrance(): Edge {
    const forced = QA_ENTRANCE === null ? undefined : ENTRANCE_EDGES.find((e) => e.id === QA_ENTRANCE);
    return forced ?? ENTRANCE_EDGES[Math.floor(Math.random() * ENTRANCE_EDGES.length)];
  }

  // ---------------------------------------------------------------- волны

  private updateWaves(dt: number): void {
    if (STRESS) {
      stressFrame(this);
      return;
    }
    if (this.phase === 'done') return;
    if (this.phase === 'countdown' || this.phase === 'pause') {
      this.phaseTimer -= dt;
      // «Автостарт волны» (узел древа): поле пусто — следующая волна выходит сразу, не дожидаясь конца паузы
      // премия за пропущенные секунды — как у кнопки «Начать волну» (находка аудита MASTER-0054, решение владельца 28 октября 2026, сообщение 2, п. 5)
      if (this.phase === 'pause' && this.bacteria.length === 0 && autoWaveOwned() && this.phaseTimer > 0) {
        this.coins += this.skipBonus();
        this.panel.setCoins(this.coins);
        this.phaseTimer = 0;
      }
      if (this.phaseTimer <= 0) this.startWave();
      return;
    }
    // Бактерии волны выходят по одной; если кадр длинный, за него выйдет сразу несколько
    this.spawnTimer -= dt;
    let count = 0;
    while (this.spawnTimer <= 0 && this.waveSpawned < this.waveCount && count < MAX_SPAWNS_PER_FRAME) {
      const item = this.waveQueue[this.waveSpawned];
      this.spawnBacterium(item);
      this.waveSpawned++;
      // «Обезвоживание», «Аритмия» и «Обострение» (уровни 18, 27 и 20): бактерии волны выходят чаще
      this.spawnTimer += item.gapSec * conditionSpawnGapMul(this.waveIdx);
      count++;
    }
    if (this.waveSpawned >= this.waveCount) {
      if (this.waveIdx >= this.waveTotal()) {
        this.phase = 'done';
      } else {
        this.phase = 'pause';
        // «Аритмия» (уровень 27): пауза случайная
        this.phaseTimer = conditionRandomPause() ?? (this.params.plan ? this.params.plan.pauseSec : CONFIG.waves.pauseSec) * conditionPauseMul(this.waveIdx + 1);
        this.extendPauseForNewKinds(this.waveIdx);
        this.announceBoss(this.waveIdx);
      }
    }
  }

  /** Начало волны: в первой волне попытки башни, ветку которых усилили в древе после прошлой попытки, подсвечиваются; со второй волны подсветки нет. */
  private glowBought(): void {
    if (this.glowFor !== null) {
      this.glowFor = NO_TOWERS;
      return;
    }
    this.glowFor = towersBoughtSinceLast();
    for (const tower of this.towers) if (this.glowFor.has(tower.id)) tower.glowBought();
  }

  /**
   * Готовит рисунки бактерий и боссов волны, которая начинается, и следующей; виды уровня остаются в памяти до другого уровня, боссы — пока они на поле.
   * `flashing` — видна ли ещё вспышка гибели с такой картинкой (при сборке поля вспышек нет).
   */
  private prepareBugs(flashing: (key: string) => boolean = () => false): void {
    const kinds = Object.keys(this.firstWaves) as BacteriumKind[];
    const next = this.waveIdx + 2;
    const bosses = (this.params.plan?.waves ?? []).slice(this.waveIdx, next).flatMap(({ boss }) => boss ?? []);
    this.stage?.prepare(castOf(kinds.filter((kind) => this.firstWaves[kind] <= next), bosses), castOf(kinds, []), flashing);
  }

  private startWave(): void {
    this.glowBought();
    this.prepareBugs((key) => this.effects.shows(key));
    const w = CONFIG.waves;
    this.dissolveThrombus(this.waveIdx + 1);
    this.turnValve(this.waveIdx + 1);
    setConditionWave(this.waveIdx + 1);
    this.payProbiotics();
    // Улучшение «Подкрепление»: монеты в начале каждой волны (число бактерий на сумму не влияет)
    const reinforcement = waveCoinsBonus();
    if (reinforcement > 0) {
      this.coins += reinforcement;
      this.panel.setCoins(this.coins);
    }
    if (this.params.plan) {
      this.startPlanWave();
      return;
    }
    const i = this.waveIdx;
    const k = w.intervalRampWaves > 1 ? Math.min(1, i / (w.intervalRampWaves - 1)) : 1;
    this.waveInterval = w.intervalStartSec + (w.intervalEndSec - w.intervalStartSec) * k;
    // Новый тип выходит первым и в одном экземпляре (остальные такого же типа — потом, вперемешку с прочими)
    const all = this.waveKinds(i);
    const fresh = KINDS.filter((kind) => !this.introduced.includes(kind) && all.includes(kind));
    const queue: SpawnItem[] = [];
    const rest = [...all];
    for (const kind of fresh) {
      queue.push({ kind, edge: null, gapSec: this.waveInterval });
      rest.splice(rest.indexOf(kind), 1);
    }
    // Остальные собираем в «блоки»: одиночные бактерии и пачки (рой выходит плотно, все по одному входу) — и перемешиваем блоки
    const blocks: SpawnItem[][] = [];
    for (const kind of KINDS) {
      let n = rest.filter((kindOfRest) => kindOfRest === kind).length;
      const gap = CONFIG.types[kind].spawnGapSec;
      if (gap > 0 && n > 0) {
        const packs = Math.ceil(n / w.packMax);
        for (let p = 0; p < packs; p++) {
          const size = Math.ceil(n / (packs - p));
          n -= size;
          const edge = this.pickEntrance();
          const pack: SpawnItem[] = [];
          for (let m = 0; m < size; m++) pack.push({ kind, edge, gapSec: m < size - 1 ? gap : this.waveInterval });
          blocks.push(pack);
        }
      } else {
        for (let m = 0; m < n; m++) blocks.push([{ kind, edge: null, gapSec: this.waveInterval }]);
      }
    }
    for (let a = blocks.length - 1; a > 0; a--) {
      const b = Math.floor(Math.random() * (a + 1));
      [blocks[a], blocks[b]] = [blocks[b], blocks[a]];
    }
    this.waveQueue = [...queue, ...blocks.flat()];
    this.waveCount = this.waveQueue.length;
    this.waveIdx++;
    if (this.waveIdx % 10 === 0) this.coinsAtWave.set(this.waveIdx, this.coins);
    this.waveSpawned = 0;
    this.spawnTimer = 0;
    this.phase = 'spawning';
    this.bossNext = false;
    sfx.wave();
    music.setBoss(false);
  }

  /**
   * Волна уровня нового формата (документ дизайна docs/redesign-2026-10-19.md, разделы 2 и 9): длительность выхода задана (8 + 0,6·n с, не больше 30; +15 у мини-босса; 75 у босса),
   * блоки (одиночная бактерия, пачка роя, стена) выходят вперемешку через равные промежутки; стена — одним блоком по одному входу; босс — когда вышла доля `bossEnterShare` блоков.
   * Доход волны делится поровну между её бактериями (мини-босс несёт ещё `incomeMiniBoss`).
   */
  private startPlanWave(): void {
    const plan = this.params.plan!;
    const n = this.waveIdx + 1;
    const wave = plan.waves[n - 1] ?? { mix: {} };
    const last = n >= plan.waves.length;
    const duration = wave.boss && last ? plan.bossSec : Math.min(plan.spawnMaxSec, plan.spawnBaseSec + plan.spawnPerWaveSec * n) + (wave.boss ? plan.miniBossSec : 0);
    // «Глубокий вдох» (уровень 10): каждая `breath.every`-я волна — бактерий (и стены) в `countMul` раз больше, монет в `coinsMul` раз больше; босс один.
    // Финальная волна уровня не удваивается (решение владельца 14 декабря 2026)
    const breath = last ? { count: 1, coins: 1 } : conditionWaveMul(n);
    const one = this.waveKinds(n - 1);
    const all = breath.count > 1 ? Array.from({ length: breath.count }, () => one).flat() : one;
    const wallKind = wave.wall?.[0];
    let wallLeft = (wave.wall?.[1] ?? 0) * breath.count;
    const regular = [...all];
    // стена — отдельный блок (сколько штук — из `wall`, они уже есть в строке волны)
    for (let k = 0; k < wallLeft; k++) regular.splice(regular.indexOf(wallKind as BacteriumKind), 1);
    const fresh = KINDS.filter((kind) => !this.introduced.includes(kind) && all.includes(kind) && kind !== wallKind);
    const blocks: SpawnItem[][] = [];
    for (const kind of fresh) {
      blocks.push([{ kind, edge: null, gapSec: 0 }]);
      regular.splice(regular.indexOf(kind), 1);
    }
    const head = blocks.length;
    const rest: SpawnItem[][] = [];
    for (const kind of KINDS) {
      let count = regular.filter((x) => x === kind).length;
      const gap = CONFIG.types[kind].spawnGapSec;
      if (gap > 0 && count > 0) {
        const packs = Math.ceil(count / CONFIG.waves.packMax);
        for (let p = 0; p < packs; p++) {
          const size = Math.ceil(count / (packs - p));
          count -= size;
          const edge = this.pickEntrance();
          rest.push(Array.from({ length: size }, (_, m) => ({ kind, edge, gapSec: m < size - 1 ? gap : 0 })));
        }
      } else {
        for (let m = 0; m < count; m++) rest.push([{ kind, edge: null, gapSec: 0 }]);
      }
    }
    if (wallKind && wallLeft > 0) {
      const edge = this.pickEntrance();
      const pack: SpawnItem[] = [];
      while (wallLeft-- > 0) pack.push({ kind: wallKind, edge, gapSec: plan.wallGapSec });
      pack[pack.length - 1].gapSec = 0;
      rest.push(pack);
    }
    for (let a = rest.length - 1; a > 0; a--) {
      const b = Math.floor(Math.random() * (a + 1));
      [rest[a], rest[b]] = [rest[b], rest[a]];
    }
    blocks.push(...rest);
    if (wave.boss) blocks.splice(Math.min(blocks.length, Math.max(head, Math.round(blocks.length * plan.bossEnterShare))), 0, [{ kind: CONFIG.bosses[wave.boss].base, edge: null, gapSec: 0, boss: wave.boss, bossTune: wave.bossTune }]);
    // Длительность волны — по разделу 9 документа дизайна (решение владельца 20 октября 2026, сообщение 2, п. 2.2): промежутки внутри пачек (рой, стена) входят в неё, а не идут сверх;
    // остаток — поровну после каждого блока. Если промежутки пачек длиннее волны, они сжимаются пропорционально.
    const inner = blocks.reduce((sum, block) => sum + block.slice(0, -1).reduce((s, item) => s + item.gapSec, 0), 0);
    const squeeze = inner > duration ? duration / inner : 1;
    if (squeeze < 1) for (const block of blocks) for (const item of block.slice(0, -1)) item.gapSec *= squeeze;
    const gapAfter = Math.max(0, duration - inner * squeeze) / Math.max(1, blocks.length);
    for (const block of blocks) block[block.length - 1].gapSec = gapAfter;
    // «Промывание» (уровень 15): блоки выходят пачками по `packSize` с промежутком ×`gapMul`; сбережённое время — после пачки (длительность волны та же)
    const flush = conditionFlush();
    if (flush && blocks.length > 1) {
      for (let i = 0; i < blocks.length; i += flush.packSize) {
        const pack = blocks.slice(i, i + flush.packSize);
        for (const block of pack.slice(0, -1)) block[block.length - 1].gapSec = gapAfter * flush.gapMul;
        const last = pack[pack.length - 1];
        last[last.length - 1].gapSec = gapAfter * (pack.length - (pack.length - 1) * flush.gapMul);
      }
    }
    const queue = blocks.flat();
    const income = (plan.incomeBase + plan.incomePerWave * n) * breath.coins;
    const share = income / Math.max(1, queue.length);
    // Воришка (глава 4): убитая даёт в `thiefRules.rewardMul` раз больше своей доли дохода волны
    for (const item of queue) item.reward = share * (item.kind === 'thief' && !item.boss ? CONFIG.thiefRules.rewardMul : 1) + (item.boss && !last ? plan.incomeMiniBoss : 0);
    this.waveQueue = queue;
    this.waveCount = queue.length;
    this.waveIdx = n;
    if (this.waveIdx % 10 === 0) this.coinsAtWave.set(this.waveIdx, this.coins);
    this.waveSpawned = 0;
    this.spawnTimer = 0;
    this.phase = 'spawning';
    this.bossNext = false;
    sfx.wave();
    music.setBoss(Boolean(wave.boss));
  }

  /**
   * Перед волной с боссом (индекс `index` с нуля) — знак без текста: таймер волны красный и отдельный звук (решение владельца 26 октября 2026, сообщение 1, п. 3.1;
   * строка «Следующая волна: <имя>» убрана — конфликт 4 документа дизайна отменён в этой части). Таймер гаснет с началом волны.
   */
  private announceBoss(index: number): void {
    this.bossNext = Boolean(this.params.plan?.waves[index]?.boss);
    if (this.bossNext) sfx.bossWarn();
  }

  /** Жизней в начале партии: из таблицы плюс купленные улучшения (docs/upgrades.md). */
  private maxLives(): number {
    return CONFIG.lives.start + livesBonus() + conditionLives();
  }

  /** Множитель наград волны `wave` (без неё — текущей) по кривой `economy.rewardCurve` (точки [волна, множитель], между ними — по прямой). */
  private rewardFactor(wave = this.waveIdx): number {
    const pts = this.params.rewardCurve;
    const w = Math.max(1, wave);
    if (w <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [wb, fb] = pts[i];
      if (w <= wb) {
        const [wa, fa] = pts[i - 1];
        return fa + ((fb - fa) * (w - wa)) / (wb - wa);
      }
    }
    return pts[pts.length - 1][1];
  }

  /** Во сколько раз прочнее бактерии текущей волны (рост `waves.hpGrowthPerWave` после волны `hpGrowthFromWave` и добавка `hpGrowthLatePerWave` после волны `hpGrowthLateFromWave`; у уровней со своим ростом — `growth` из таблицы уровней); всё умножается на `waves.hpScale` и на множитель уровня (`hpFactor`: у уровня 1 — `waves.level1HpFactor`); 1 — как в таблице типов. */
  private waveHpMul(): number {
    const plan = this.params.plan;
    if (plan) {
      const n = this.waveIdx;
      const grow = (w: number) => (w <= plan.hpFlatUntil ? 1 : Math.pow(w / plan.hpFlatUntil, plan.hpExp));
      const late = plan.hpLateFrom;
      const final = plan.hpFinalFrom !== undefined && n > plan.hpFinalFrom ? Math.pow(n / plan.hpFinalFrom, plan.hpFinalExp ?? 0) : 1;
      return plan.hpScale * final * (late !== undefined && plan.hpLateExp !== undefined && n > late ? grow(late) * Math.pow(n / late, plan.hpLateExp) : grow(n));
    }
    const { perWave, fromWave, latePerWave, lateFromWave } = this.params.growth;
    return CONFIG.waves.hpScale * this.params.hpFactor * (1 + perWave * Math.max(0, this.waveIdx - fromWave) + latePerWave * Math.max(0, this.waveIdx - lateFromWave));
  }

  /** Множитель брони видов на текущей волне: уровень нового формата — 1 + armorPerWave · (волна − 1), прежнего — по номеру уровня. */
  private waveArmorMul(): number {
    const plan = this.params.plan;
    return plan ? 1 + plan.armorPerWave * Math.max(0, this.waveIdx - 1) : this.params.armorMul;
  }

  /** Свойства ребёнка (дети делящейся, матки и босса): броня — как у родителя; на уровне нового формата монет не дают (доход волны уже поделён). */
  private childExtra(parent: Bacterium): BacteriumExtra {
    return this.params.plan ? { armorMul: parent.armorMul, reward: 0 } : { armorMul: parent.armorMul };
  }

  /** Сколько волн идёт на уровне. */
  private waveTotal(): number {
    return this.params.total;
  }

  /** Кто выйдет в волне i (по одному элементу на бактерию, в порядке таблицы типов). */
  private waveKinds(i: number): BacteriumKind[] {
    const row = this.params.rows[i] ?? {};
    const kinds: BacteriumKind[] = [];
    for (const kind of KINDS) for (let n = 0; n < (row[kind] ?? 0); n++) kinds.push(kind);
    return kinds;
  }

  /** Бактерия выходит справа; на какой из входов — случайно. Дальше на каждой развилке она сама выберет путь. */
  /** Глава 9: башни, которые бьют по дорожке (без Пробиотика и ауры), — центр и дальность (у луча — длина луча), пикселей. */
  private towerReach(): Array<{ x: number; y: number; reach: number }> {
    const out: Array<{ x: number; y: number; reach: number }> = [];
    for (const tower of this.towers) {
      if (tower.isIncome || tower.isAura) continue;
      out.push({ x: tower.x, y: tower.y, reach: tower.isBeam ? tower.stats.beamLengthPx : tower.stats.range });
    }
    return out;
  }

  /** Глава 9: ветка, до которой достаёт меньше башен (башня достаёт, если хоть одна точка ветки до следующего узла — в её дальности); поровну — случайная из них. */
  private leastGuarded(options: ReadonlyArray<Edge>, towers: ReadonlyArray<{ x: number; y: number; reach: number }>): Edge {
    let best: Edge[] = [];
    let bestCount = Infinity;
    for (const edge of options) {
      let count = 0;
      for (const t of towers) if (edge.pts.some((p) => Math.hypot(p.x - t.x, p.y - t.y) <= t.reach)) count++;
      if (count < bestCount) [best, bestCount] = [[edge], count];
      else if (count === bestCount) best.push(edge);
    }
    return best[Math.floor(Math.random() * best.length)];
  }

  /**
   * Развилка (глава 9): Следопыт, Проводник и Лабиринт выбирают ветку, где меньше башен; бактерия ближе радиуса ведения от такого ведущего, который подходит к той же развилке
   * или только что прошёл её, идёт туда же (Следопыт ведёт обычных, Проводник и Лабиринт — и мини-боссов; финального босса не ведёт никто). null — ветка случайная.
   */
  private pickBranch(b: Bacterium, node: string, options: ReadonlyArray<Edge>): Edge | null {
    if (b.pickMode) {
      const edge = b.forkChoice?.node === node && options.includes(b.forkChoice.edge) ? b.forkChoice.edge : this.leastGuarded(options, b.routeTowers ?? this.towerReach());
      b.forkChoice = { node, edge };
      this.branchPicks++;
      if (QA_MODE) qaLog(this, 'branch', { id: b.id, kind: b.kind, boss: b.bossId ?? null, node, edge: edge.id });
      return edge;
    }
    if (b.boss && b.lifeDamage < 0) return null;
    let leader: Bacterium | null = null;
    let nearest = Infinity;
    for (const other of this.bacteria) {
      if (other === b) continue;
      const lead = other.leadPlan;
      if (!lead || (b.boss && !lead.miniBosses)) continue;
      const d = Math.hypot(other.x - b.x, other.y - b.y);
      if (d > lead.radius || d >= nearest) continue;
      const approaching = other.edge.to === node;
      const passed = other.forkChoice?.node === node && other.edge === other.forkChoice.edge;
      if (!approaching && !passed) continue;
      leader = other;
      nearest = d;
    }
    if (!leader) return null;
    if (leader.forkChoice?.node !== node || !options.includes(leader.forkChoice.edge)) {
      // ведущий ещё не дошёл до развилки: выбирает ветку сейчас, сам пойдёт туда же
      leader.forkChoice = { node, edge: this.leastGuarded(options, leader.routeTowers ?? this.towerReach()) };
    }
    this.branchFollows++;
    if (QA_MODE) qaLog(this, 'branch', { id: b.id, kind: b.kind, boss: b.bossId ?? null, node, edge: leader.forkChoice.edge.id, leader: leader.id });
    return leader.forkChoice.edge;
  }

  private spawnBacterium(item: SpawnItem): void {
    const { kind } = item;
    const edge = item.edge ?? this.pickEntrance();
    const born = new Bacterium(this, item.boss ? this.bossLayer : this.bacteriaLayer, kind, edge, 0, this.waveHpMul(), { armorMul: this.waveArmorMul(), boss: item.boss, bossTune: item.bossTune, reward: item.reward });
    born.ward = this.wardFor(kind, item.boss);
    // Резистентная (глава 10): первая в волне — привыкание к виду башни, убившему их больше всего; слоёв на рисунке — сколько шагов набрано
    if (kind === 'resistant') {
      if (this.resistWave !== this.waveIdx) this.adaptResistance();
      born.setResistLayers(Math.max(0, ...this.resistSteps.values()));
    }
    // Лабиринт (глава 9): путь выбирает по башням на поле в момент выхода
    if (born.pickMode === 'spawn') born.routeTowers = this.towerReach();
    this.bacteria.push(born);
    this.spawned++;
    if (QA_MODE) qaLog(this, 'spawn', { id: born.id, kind, edge: edge.id, boss: item.boss ?? null });
    if (item.boss) {
      // босс — не новый вид: в Альманахе открывается его запись (строка о нём — перед волной)
      markSeen(`boss:${item.boss}`);
      sfx.bossEnter();
      return;
    }
    if (!this.introduced.includes(kind)) this.introduced.push(kind);
    this.meet(kind);
  }

  /** Привыкание Резистентных (глава 10, `resistRules`): вид башни, убивший больше всего Резистентных с прошлого привыкания, получает шаг (не больше maxSteps); счёт убитых — заново. */
  private adaptResistance(): void {
    this.resistWave = this.waveIdx;
    let top: string | null = null;
    let most = 0;
    for (const [id, n] of this.resistKills) if (n > most) [top, most] = [id, n];
    this.resistKills.clear();
    if (!top) return;
    this.resistSteps.set(top, Math.min(CONFIG.resistRules.maxSteps, (this.resistSteps.get(top) ?? 0) + 1));
    if (QA_MODE) qaLog(this, 'resist', { wave: this.waveIdx, tower: top, kills: most, steps: this.resistSteps.get(top) });
  }

  /** Множитель удара и яда башни вида `towerId` по бактерии (Резистентная и Панцирь — по привыканию; Панцирь — в степени `resistPow`); остальным — 1. */
  private resistMul(bacterium: Bacterium, towerId: string): number {
    if (bacterium.kind !== 'resistant') return 1;
    const steps = this.resistSteps.get(towerId) ?? 0;
    if (steps <= 0) return 1;
    const { stepMul, floor } = CONFIG.resistRules;
    return Math.max(floor, Math.pow(stepMul, steps * (bacterium.boss?.resistPow ?? 1)));
  }

  /**
   * Бактерия вышла на поле: её запись в Альманахе открыта (решение владельца 25 октября 2026, сообщение 5, п. 2.1). Уведомления «Новая бактерия» в бою нет (там же, п. 3.1);
   * при первой встрече вида остаётся только звук.
   */
  private meet(kind: BacteriumKind): void {
    if (wasMet(`b:${kind}`)) return;
    markSeen(`b:${kind}`);
    sfx.newType();
  }

  /** Жёсткое свойство бактерии на этом уровне (`plan.hardWalls`): бегун, бронированный, слизень — по виду; босс последней волны — фаза «только взрыв и луч». */
  private wardFor(kind: BacteriumKind, boss?: BossId): Ward | null {
    const hard = this.params.plan?.hardWalls;
    if (!hard) return null;
    if (boss) return hard.bossArea > 0 && this.waveIdx >= (this.params.plan?.waves.length ?? Infinity) ? 'area' : null;
    if (kind === 'runner' && hard.runnerSlow > 0) return 'slow';
    if (kind === 'armored' && hard.armoredPierce > 0) return 'pierce';
    if (kind === 'slick' && hard.slickBeam > 0) return 'beam';
    if (kind === 'slick' && hard.slickMemory > 0) return 'memory';
    return null;
  }

  // ---------------------------------------------------------------- бой

  /**
   * Выстрел башни; возвращает, состоялся ли он. «По радиусу» и «по площади» — снаряд летит за целью; «лужа» — капля (или две, мутация «Две капли»)
   * летит в точку дорожки впереди бактерии (если там уже есть лужа — выстрела нет); «луч» — запускается очередь ударов по линии.
   * Числа берутся из `tower.stats` (уровень и мутации уже учтены).
   */
  private fire(tower: Tower, target: Bacterium, muzzleX: number, muzzleY: number): boolean {
    const st = tower.fireStats;
    if (st.targeting === 'cone') {
      // Лампа: башня отдаёт тики конуса; каждый тик — урон (броня вычитается из каждого) всем, кто сейчас в конусе, без вспышек и звуков попаданий
      const ticks = tower.coneTicks;
      tower.coneTicks = 0;
      if (tower.coneFresh) {
        tower.coneFresh = false;
        sfx.shoot(tower.id);
      }
      const hits = tower.coneHits(this.bacteria);
      for (let i = 0; i < ticks; i++) for (const bacterium of hits) this.damageBacterium(bacterium, st, true, st.damage, true);
      return true;
    }
    if (st.targeting === 'freeze') {
      // Холод: замерзают все в радиусе, кто может (вид замерзает, не заморожен, окно после оттаивания прошло); с ключом «Хрупкость» по замёрзшим удары сильнее
      const frozen = tower.inRange(this.bacteria).filter((b) => b.freezable);
      if (frozen.length === 0) return false;
      const ice = this.iceSec(st);
      for (const bacterium of frozen) bacterium.freeze(ice, this.thawGapSec(st, ice), st.brittle, st.thawSlowSec, st.thawSlowFactor, st.noHealFrozen);
      this.freezes++;
      this.effects.frost(tower.x, tower.y, st.range);
    } else if (st.targeting === 'trap') {
      // Пластырь: ловушка на дорожке под этой бактерией (первой из подходящих; с мутацией «Две ловушки» — и под следующей)
      if (target.trapped || CONFIG.types[target.kind].trapImmune > 0 || !target.canStop(st.trapSec)) return false;
      target.trap(st.trapSec, st.trapDps * conditionBarrierMul()); // «Барьер» (уровень 29): слабее и ловушка
      this.traps.push(new Trap(this, this.puddleLayer, target.x, target.y, pointAt(target.edge, target.s).angle, target));
      this.trapsMade++;
      this.effects.flash(target.x, target.y, target.radius * 0.8, COLORS.patch);
    } else if (st.targeting === 'antibody') {
      // Сыворотка: антитела выходят на дорожку чуть впереди первой бактерии (ближе к организму) и идут назад, навстречу
      const ahead = Math.min(CONFIG.antibody.radiusPx * 3, target.edge.length - target.s);
      for (let k = 0; k < st.antibodies; k++) {
        const s0 = Math.min(target.edge.length, target.s + ahead + k * CONFIG.antibody.radiusPx * 2.2);
        this.antibodies.push(new Antibody(this, this.projectileLayer, target.edge, s0, st.antibodySpeed, st.antibodyPathPx, st.antitoxin, st.trapSec, st.holdDamageMul, st.lysis));
        this.antibodiesMade++;
      }
      this.effects.flash(target.x, target.y, target.radius * 0.8, COLORS.serum);
    } else if (st.targeting === 'knockback') {
      // Спрей: все в конусе в сторону первой бактерии отлетают назад по дорожке (боссы — на долю, мелкие с «Напором» — дальше); «Мокрая», «Ледяная», «Оглушение»
      const hits = tower.coneHits(this.bacteria).filter((b) => !b.hidden);
      if (hits.length === 0) return false;
      const small = CONFIG.antibody.smallKinds;
      for (const b of hits) {
        const mul = b.boss ? CONFIG.spray.bossKnockMul : small.includes(b.kind) ? st.smallKnockMul : 1;
        b.pushBack(st.knockPx * mul);
        // «Смыв»: отброс гасит щит Щитоносца (глава 12)
        if (st.flush && b.kind === 'shielder' && !b.boss) b.shieldOffLeft = CONFIG.shieldRules.flushSec;
        if (st.wetSec > 0 && CONFIG.types[b.kind].slowImmune === 0) b.slow(st.wetFactor, st.wetSec, false, 'spray');
        if (st.knockFreezeSec > 0) b.freeze(st.knockFreezeSec, this.thawGapSec(st, st.knockFreezeSec));
        if (st.stunSec > 0) b.hold(st.stunSec, 1, 'spray');
      }
      this.knocks++;
      this.knocked += hits.length;
      this.effects.jet(tower.x, tower.y, tower.lookAngle, st.range, st.coneDeg);
    } else if (st.targeting === 'mark') {
      // Вакцина: метит всех в радиусе; меченые получают от всех башен сильнее (Bacterium.mark)
      const hits = tower.inRange(this.bacteria).filter((b) => !b.hidden);
      if (hits.length === 0) return false;
      for (const b of hits) b.mark(st.markSec, st.markMul);
      this.markPulses++;
      this.marked += hits.length;
      this.effects.markPulse(tower.x, tower.y, st.range);
    } else if (st.targeting === 'pull') {
      // Сорбент: все в радиусе (кроме боссов и мини-боссов) встают в точку дорожки бактерии из середины пачки и стоят trapSec секунд (повторно — меньше, `pullTo`); облака токсина в радиусе исчезают
      const hits = tower.inRange(this.bacteria).filter((b) => !b.hidden && !b.boss);
      if (hits.length === 0) return false;
      // середина, а не самая передняя: отставшие не прыгают к организму (решение владельца 28 декабря 2026)
      const middle = [...hits].sort((a, b) => a.remaining - b.remaining)[Math.floor(hits.length / 2)];
      for (const b of hits) {
        const stay = b.pullTo(middle, st.trapSec);
        b.hold(stay, st.pullDamageMul, 'sorbent');
        if (st.spongeSec > 0 && CONFIG.types[b.kind].slowImmune === 0) b.slow(st.spongeFactor, stay + st.spongeSec, false, 'sorbent');
        if (st.absorbSec > 0) b.mark(stay + st.absorbSec, st.absorbMul, 'sorbent');
      }
      const inside = (x: number, y: number): boolean => Math.hypot(x - tower.x, y - tower.y) <= st.range;
      this.clouds = this.clouds.filter((cloud) => {
        if (!inside(cloud.x, cloud.y)) return true;
        cloud.destroy();
        this.cloudsCleared++;
        return false;
      });
      if (st.cleanse) {
        this.films = this.films.filter((film) => {
          if (!inside(film.x, film.y)) return true;
          film.destroy();
          this.filmsCleared++;
          return false;
        });
      }
      this.pullsMade++;
      this.pulled += hits.length;
      this.effects.pull(tower.x, tower.y, middle.x, middle.y, st.range);
    } else if (st.targeting === 'drip') {
      // Капельница: капля падает на самую плотную группу бактерий в любой точке карты; с «Дозатором» — вторая, на другую группу вне круга первой
      const spots = this.dripSpots(st.blastRadius, st.drops);
      if (spots.length === 0) return false;
      const fall = CONFIG.drip.fallMs / 1000;
      for (const spot of spots) {
        this.drips.push({ x: spot.x, y: spot.y, st, left: fall });
        if (st.doubleDose) this.drips.push({ x: spot.x, y: spot.y, st, left: fall + CONFIG.drip.doubleDelayMs / 1000 });
        this.dripsMade++;
        this.effects.flash(spot.x, spot.y, st.blastRadius * 0.4, COLORS.drip);
      }
    } else if (st.targeting === 'puddle') {
      const puddle = { radius: st.puddleRadius, seconds: st.puddleSec, slowFactor: st.slowFactor, slowSec: st.slowSec, poison: st.poisonPerSec };
      const spots = this.puddleSpots(tower, target, puddle);
      if (spots.length === 0) return false;
      for (const { x, y } of spots) this.groundShots.push(new GroundShot(this, this.projectileLayer, muzzleX, muzzleY, x, y, st.projectileSpeed, puddle));
    } else if (st.targeting === 'beam') {
      this.bursts.push({ tower, left: st.beamPulses, timer: 0, index: 0 });
    } else {
      // умение ранга Таблетки: каждый `nthShot`-й выстрел сильнее (×`nthMul`)
      let shotStats = st;
      if (st.nthShot > 0) {
        tower.shotCount++;
        if (tower.shotCount % st.nthShot === 0) shotStats = { ...st, damage: st.damage * st.nthMul };
      }
      this.projectiles.push(new Projectile(this, this.projectileLayer, muzzleX, muzzleY, target, tower.id, st.projectileSpeed, shotStats));
    }
    this.shots++;
    sfx.shoot(tower.id);
    // Отдача ствола и облачко у дула (из общего запаса эффектов, без новых объектов на каждый выстрел)
    if (tower.kick()) this.effects.muzzle(muzzleX, muzzleY, Math.atan2(muzzleY - tower.y, muzzleX - tower.x), this.stage ? DRUG[tower.id] : (MUZZLE_PUFF[tower.id] ?? 0xffffff));
    return true;
  }

  /** Лёд Холода, секунд: при ускоренных часах башен («Жар») — не дольше той же доли паузы, при «Ломкости» — вдвое дольше. */
  private iceSec(st: TowerStats): number {
    return Math.min(st.freezeSec, (st.cooldownMs / 1000 / conditionTowerSpeedMul()) * CONFIG.mutationCaps.freezeShareOfCooldown) * conditionFreezeMul();
  }

  /** Сколько секунд после льда бактерия не замерзает снова: `mutationCaps.refreezeSec`, но не дольше, чем до следующего удара заморозившей башни, и не меньше самого льда. */
  private thawGapSec(st: TowerStats, ice: number): number {
    return Math.min(CONFIG.mutationCaps.refreezeSec, Math.max(st.cooldownMs / 1000 / conditionTowerSpeedMul() - ice, ice));
  }

  /**
   * Куда ложатся лужи одного броска. Первая — на дорожке впереди бактерии на `puddleLeadPx` пикселей, но в радиусе башни (если дальше — ближе к бактерии); её место занято — броска нет.
   * Остальные — встык за ней (если башня туда не достаёт — ближе, но не поверх), навстречу идущим следом: впереди первой они высыхали бы раньше, чем до них дойдут.
   * Место занято, если там лежит или летит лужа и новая её не сильнее.
   */
  private puddleSpots(tower: Tower, target: Bacterium, puddle: GroundShot['puddle']): { x: number; y: number }[] {
    const { range, puddleRadius, puddleLeadPx, puddleCount } = tower.stats;
    type Spot = { x: number; y: number };
    const near = (a: Spot, b: Spot): boolean => Math.hypot(a.x - b.x, a.y - b.y) < puddleRadius * 0.8;
    const reached = (p: Spot): boolean => Math.hypot(p.x - tower.x, p.y - tower.y) <= range + puddleRadius * 0.5;
    let lead = puddleLeadPx;
    while (lead > 0 && !reached(target.pointAhead(lead))) lead = Math.max(0, lead - 20);
    const taken: Spot[] = [...this.puddles.filter((p) => !p.weakerThan(puddle)), ...this.groundShots.map((shot) => ({ x: shot.tx, y: shot.ty }))];
    const first = target.pointAhead(lead);
    if (taken.some((p) => near(p, first))) return [];
    const spots = [first];
    for (let k = 1, at = lead; k < puddleCount; k++) {
      const closest = at - puddleRadius * 0.8;
      at -= puddleRadius * 1.6;
      while (at < closest && !reached(target.pointAhead(at))) at += 10;
      const next = target.pointAhead(at);
      if (reached(next) && ![...taken, ...spots].some((p) => near(p, next))) spots.push(next);
    }
    return spots;
  }

  /** Башня рядом с неуязвимой бактерией стреляет вхолостую: снаряд отскакивает, на бактерии вспыхивает щит. Урона нет. */
  private fireBlank(tower: Tower, target: Bacterium, x: number, y: number): void {
    if (this.blanks.length >= BLANK_MAX) return;
    const st = tower.stats;
    this.blanks.push(new BlankShot(this, this.projectileLayer, x, y, target, tower.id, st.projectileSpeed, (angle) => {
      if (!wardBlocks(target, st)) return false;
      target.blocked(angle);
      sfx.hit('armored');
      return true;
    }));
    this.blanksMade++;
    sfx.shoot(tower.id);
    tower.kick();
  }

  private updateBlanks(dt: number): void {
    this.blanks = this.blanks.filter((shot) => {
      if (shot.update(dt)) return true;
      shot.destroy();
      return false;
    });
  }

  private updateProjectiles(dt: number): void {
    this.projectiles = this.projectiles.filter((projectile) => {
      const result = projectile.update(dt);
      if (result === 'flying') return true;
      if (projectile.stats.targeting === 'area') this.explode(projectile.x, projectile.y, projectile.stats);
      else if (result === 'hit') {
        if (projectile.stats.targeting === 'poison') this.poisonBacterium(projectile.target, projectile.stats);
        else {
          const target = projectile.target;
          this.damageBacterium(target, projectile.stats);
          if (projectile.stats.ricochet > 0) this.ricochet(target, projectile.stats);
        }
      }
      projectile.destroy();
      return false;
    });
  }

  /** Ключ «Рикошет» Таблетки: снаряд отскакивает в ближайшую другую бактерию (не дальше `keyNodes.pill.rangePx`) с долей урона. */
  private ricochet(from: Bacterium, st: TowerStats): void {
    const best = this.nearestPreferHurt(from.x, from.y, CONFIG.keyNodes.pill.rangePx, st, from);
    if (!best) return;
    this.effects.flash(best.x, best.y, best.radius * 0.6, COLORS.hit);
    this.damageBacterium(best, st, true, st.damage * st.ricochet);
  }

  /** Капли сиропа летят в точку дорожки; долетев, оставляют лужу. */
  private updateGroundShots(dt: number): void {
    this.groundShots = this.groundShots.filter((shot) => {
      if (!shot.update(dt)) return true;
      const { radius, slowFactor, slowSec, poison } = shot.puddle;
      // «Кислая среда» (уровень 11) и зона «кислота» (глава 6): лужа живёт меньше
      const cell = ACID_TILES.size > 0 ? worldToCell(shot.tx, shot.ty) : null;
      const acidMul = cell && ACID_TILES.has(cellKey(cell[0], cell[1])) ? CONFIG.acid.puddleSecMul : 1;
      const seconds = shot.puddle.seconds * conditionPuddleSecMul() * acidMul;
      // сильная лужа ложится вместо слабой
      this.puddles = this.puddles.filter((p) => {
        if (Math.hypot(p.x - shot.tx, p.y - shot.ty) >= radius * 0.8 || !p.weakerThan(shot.puddle)) return true;
        p.destroy();
        return false;
      });
      this.puddles.push(new Puddle(this, this.puddleLayer, shot.tx, shot.ty, radius, seconds, slowFactor, slowSec, poison, shot.puddle.seconds));
      this.effects.splat(shot.tx, shot.ty, radius);
      sfx.splash();
      shot.destroy();
      return false;
    });
  }

  /** Лужи: каждая бактерия в луже замедляется (и ещё немного после выхода), в «едкой» луже ещё и теряет HP; когда время лужи вышло, она исчезает. */
  private updatePuddles(dt: number): void {
    if (this.puddles.length === 0) return;
    for (const bacterium of [...this.bacteria]) {
      for (const puddle of this.puddles) {
        if (bacterium.hp <= 0 || !puddle.covers(bacterium)) continue;
        if (puddle.poison > 0 && bacterium.drain(puddle.poison * conditionBarrierMul() * dt)) {
          this.killBacterium(bacterium);
          break;
        }
        if (CONFIG.types[bacterium.kind].slowImmune > 0) continue;
        if (!bacterium.slowed) this.slows++;
        bacterium.slow(puddle.slowFactor, puddle.slowSec, true);
      }
    }
    this.puddles = this.puddles.filter((puddle) => {
      if (puddle.update(dt)) return true;
      puddle.destroy();
      return false;
    });
  }

  /** Облака токсина: время идёт, истёкшие исчезают; башни, чей центр в облаке, не стреляют (флаг выставляется каждый кадр). */
  private updateClouds(dt: number): void {
    if (this.clouds.length > 0) {
      this.clouds = this.clouds.filter((cloud) => {
        if (cloud.update(dt)) return true;
        cloud.destroy();
        return false;
      });
    }
    const bolus = this.bolus;
    const r2 = (this.bolusSpec()?.radiusPx ?? 0) ** 2;
    const underBolus = (t: Tower): boolean => bolus !== null && (t.x - bolus.x) ** 2 + (t.y - bolus.y) ** 2 <= r2;
    for (const tower of this.towers) tower.setSuppressed(!tower.immune && (this.clouds.some((cloud) => cloud.covers(tower.x, tower.y)) || underBolus(tower)));
  }

  /**
   * Стирание (глава 6): Таран стирает лужу Сиропа, в которую вошёл; Бульдозер и Кислотник — лужи в круге `eraseRadius` вокруг себя; Бульдозер ещё и отклеивает от Пластыря бактерий в том же круге.
   */
  private applyErase(): void {
    if (this.puddles.length === 0 && !this.bacteria.some((b) => b.boss?.freeTraps)) return;
    for (const b of this.bacteria) {
      const plan = b.erasePlan;
      if (!plan) continue;
      if (this.puddles.length > 0) {
        this.puddles = this.puddles.filter((puddle) => {
          if (Math.hypot(puddle.x - b.x, puddle.y - b.y) > puddle.radius + plan.radius) return true;
          this.effects.flash(puddle.x, puddle.y, puddle.radius * 0.8, CH6_COLORS.acid);
          puddle.destroy();
          this.puddlesErased++;
          return false;
        });
      }
      if (plan.freeTraps) {
        for (const other of this.bacteria) {
          if (other === b || !other.trapped || Math.hypot(other.x - b.x, other.y - b.y) > plan.radius) continue;
          other.unstick();
          this.trapsFreed++;
        }
      }
    }
  }

  /**
   * Слияние Сливающихся (глава 7): две коснувшиеся (центры ближе суммы радиусов × `mergerRules.touchShare`) сливаются — передняя забирает заднюю (`Bacterium.mergeWith`), в одной
   *  не больше `mergerRules.maxCount`. Задняя, у которой впереди не дальше `seekPx` есть Сливающаяся, с которой она может слиться, идёт в `seekMul` раз быстрее.
   */
  private applyMerges(): void {
    const all = this.bacteria.filter((b) => b.kind === 'merger' && !b.boss && b.hp > 0);
    for (const b of all) b.mergeSeek = 1;
    if (all.length < 2) return;
    const { maxCount, touchShare, seekPx, seekMul } = CONFIG.mergerRules;
    const gone = new Set<Bacterium>();
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (gone.has(a) || gone.has(b) || a.merges + b.merges > maxCount) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const [front, back] = a.remaining <= b.remaining ? [a, b] : [b, a];
        if (d <= (a.radius + b.radius) * touchShare) {
          front.mergeWith(back);
          gone.add(back);
          this.mergesMade++;
          this.effects.flash(front.x, front.y, front.radius, bugGlow(this, 'merger') ?? CH7_COLORS.merger.sign);
          if (QA_MODE) qaLog(this, 'merge', { id: front.id, gone: back.id, merges: front.merges, hp: Math.round(front.hp), wave: this.waveIdx });
        } else if (d <= seekPx) back.mergeSeek = seekMul;
      }
    }
    for (const b of gone) this.removeBacterium(b);
  }

  /** Вбирание (глава 7, Ком и Слиток в первой фазе): обычная бактерия, коснувшаяся босса, исчезает без награды, её прочность прибавляется к прочности босса (`Bacterium.engulf`). */
  private applyEngulf(): void {
    for (const boss of [...this.bacteria]) {
      const plan = boss.engulfPlan;
      if (!plan) continue;
      for (const other of [...this.bacteria]) {
        if (other === boss || other.hp <= 0) continue;
        if (other.boss && (!plan.miniBosses || other.lifeDamage < 0)) continue;
        if (Math.hypot(other.x - boss.x, other.y - boss.y) > boss.radius + other.radius) continue;
        if (!boss.engulfPlan) break; // вырос до предела на прошлой бактерии
        boss.engulf(other);
        this.engulfsMade++;
        this.effects.flash(other.x, other.y, other.radius, bugGlow(this, 'merger') ?? CH7_COLORS.lumpRing);
        if (QA_MODE) qaLog(this, 'engulf', { id: boss.id, boss: boss.bossId, gone: other.id, kind: other.kind, hp: Math.round(boss.hp), wave: this.waveIdx });
        this.removeBacterium(other);
      }
    }
  }

  /** Облака боссов главы 6: Ядовитое облако — раз в `cloudEverySec` под собой; Кислотник в первой фазе — раз в `towerCloudEverySec` под ближайшей башней (не дальше `acidifierRules.towerCloudRangePx`). */
  private updateBossClouds(dt: number): void {
    const { cloudRadius, cloudSec } = CONFIG.types.toxin;
    for (const b of this.bacteria) {
      if (!b.boss) continue;
      const plan = b.cloudPlan;
      if (plan) {
        b.cloudClock += dt;
        if (b.cloudClock >= plan.everySec) {
          b.cloudClock -= plan.everySec;
          this.clouds.push(new Cloud(this, this.puddleLayer, b.x, b.y, cloudRadius * plan.radiusMul, cloudSec));
          this.cloudsMade++;
          this.bossClouds++;
        }
      }
      const towerPlan = b.towerCloudPlan;
      if (!towerPlan) continue;
      b.towerCloudClock += dt;
      if (b.towerCloudClock < towerPlan.everySec) continue;
      b.towerCloudClock -= towerPlan.everySec;
      let best: Tower | null = null;
      let bestD = CONFIG.acidifierRules.towerCloudRangePx;
      for (const tower of this.towers) {
        const d = Math.hypot(tower.x - b.x, tower.y - b.y);
        if (d <= bestD) [best, bestD] = [tower, d];
      }
      if (!best) continue;
      this.clouds.push(new Cloud(this, this.puddleLayer, best.x, best.y, cloudRadius * towerPlan.radiusMul, cloudSec));
      this.cloudsMade++;
      this.towerClouds++;
    }
  }

  /**
   * Пищевой комок (глава 6, `MapSpec.bolus`): раз в `bolus.everySec` секунд над случайной башней появляется комок и висит `bolus.sec` секунд, медленно сползая влево;
   *  башни под ним не стреляют (`updateClouds`). Постройку и тапы не загораживает (картинка не ловит касания).
   */
  private updateBolus(dt: number): void {
    // эритроциты (глава 11, `MapSpec.rbc`) — той же механикой: стайка вместо комка, свои числа (`CONFIG.rbc`)
    const spec = this.bolusSpec();
    if (!spec) return;
    const { everySec, sec, radiusPx, driftPx } = spec;
    if (this.bolus) {
      const b = this.bolus;
      b.left -= dt;
      b.x = b.x0 + b.dx * (1 - Math.max(0, b.left) / sec);
      b.img.setPosition(b.x, b.y).setAlpha(Math.min(1, b.left / 0.4, (sec - b.left) / 0.3 + 0.2));
      if (b.left <= 0) {
        b.img.destroy();
        this.bolus = null;
      }
      return;
    }
    this.bolusClock += dt;
    if (this.bolusClock < everySec || this.towers.length === 0) return;
    this.bolusClock = 0;
    const tower = this.towers[Math.floor(Math.random() * this.towers.length)];
    const img = (this.stage ? blockImage(this, LEVEL.rbc ? 'redCells' : 'bolus', radiusPx) : (LEVEL.rbc ? rbcSchoolImage : bolusImage)(this, radiusPx)).setPosition(tower.x, tower.y).setAlpha(0.2);
    this.fxLayer.add(img);
    this.bolus = { img, x: tower.x, y: tower.y, x0: tower.x, dx: -driftPx, left: sec };
    this.bolusesMade++;
    if (QA_MODE) qaLog(this, 'bolus', { n: this.bolusesMade, x: Math.round(tower.x), y: Math.round(tower.y), wave: this.waveIdx, rbc: LEVEL.rbc === true });
  }

  /** Числа заслона над башнями карты: пищевой комок (глава 6) или эритроциты (глава 11); нет на карте — null. */
  private bolusSpec(): { everySec: number; sec: number; radiusPx: number; driftPx: number } | null {
    return LEVEL.rbc ? CONFIG.rbc : LEVEL.bolus ? CONFIG.bolus : null;
  }

  /** Аура Витамина: каждая башня получает самый сильный (наименьший) множитель паузы среди работающих Витаминов, в радиусе которых стоит её центр; Витамины не складываются. */
  /** Защита Витамина с «Иммунитетом» (`stats.immunity`) по башням в радиусе работающих Витаминов; `applyAuras` ставит её ещё раз вместе с аурой. */
  private refreshImmunity(): void {
    const vitamins = this.towers.filter((tower) => tower.isAura && tower.isWorking && tower.stats.immunity);
    for (const tower of this.towers) tower.immune = vitamins.some((v) => v !== tower && Math.hypot(v.x - tower.x, v.y - tower.y) <= v.stats.range);
  }

  private applyAuras(): void {
    const vitamins = this.towers.filter((tower) => tower.isAura && tower.isWorking);
    const symbionts = this.towers.filter((tower) => tower.isIncome && tower.isWorking && tower.stats.symbiosisMul > 1);
    const excluded = CONFIG.mutationCaps.auraExcluded;
    // «Лихорадка»: пока действует, паузы всех башен короче
    const fever = this.feverLeft > 0 ? CONFIG.abilities.fever.cooldownMul : 1;
    for (const tower of this.towers) {
      let mul = 1;
      let immune = false;
      let dmg = 1;
      // «Симбиоз» Пробиотика: башни в его радиусе бьют сильнее (между Пробиотиками и с аурой Витамина не складывается — наибольшее)
      for (const p of symbionts) {
        if (p !== tower && Math.hypot(p.x - tower.x, p.y - tower.y) <= p.stats.range) dmg = Math.max(dmg, p.stats.symbiosisMul);
      }
      for (const vitamin of vitamins) {
        if (vitamin === tower || Math.hypot(vitamin.x - tower.x, vitamin.y - tower.y) > vitamin.stats.range) continue;
        if (vitamin.stats.immunity) immune = true;
        // «Сильное усиление»: урон сильнее у каждой башни рядом, между Витаминами не складывается — наибольшее (сообщение 3 от 28 октября 2026, п. 5; Лампа и Пластырь — 28 декабря 2026)
        dmg = Math.max(dmg, vitamin.stats.auraDamageMul);
        // Ускорение не действует на Лампу, Витамин, Сироп, Холод и Пластырь (документ дизайна, п. 4.2)
        if (excluded.includes(tower.id)) continue;
        // Присосавшийся к Витамину паразит ослабляет его прибавку в latchMul раз (пауза соседей ближе к 1)
        const aura = vitamin.latchMul > 1 ? 1 - (1 - vitamin.stats.auraMul) / vitamin.latchMul : vitamin.stats.auraMul;
        mul = Math.min(mul, aura);
      }
      tower.auraMul = mul * fever;
      tower.immune = immune;
      tower.auraDamageMul = dmg;
    }
    // Карточка выбранной башни показывает паузу и урон с учётом соседей: перерисовать, когда они изменились
    const shown = this.selectedTower;
    if (shown && (shown.auraMul !== this.cardAura || shown.auraDamageMul !== this.cardDamage)) this.refreshCard();
  }

  /** Паразиты: подойдя ближе latchRadius к башне, паразит присасывается к ближайшей и держится, пока жив и не дошёл до организма (исчезнувшую башню меняет на другую); пауза присосанной башни ×latchMul
   *  (несколько паразитов на одной башне не складываются — берётся наибольший множитель). Пиявка и Присосок (глава 8) присасываются сразу к нескольким ближайшим башням (`latchPlan.targets`),
   *  каждая присоска — к своей башне; Присосок во второй фазе отпускает все. Множитель выставляется заново каждый кадр; нити паразит — башня рисуются здесь же. */
  private updateParasites(): void {
    for (const tower of this.towers) tower.latchMul = 1;
    const g = this.threads;
    g.clear();
    for (const b of this.bacteria) {
      const plan = b.latchPlan;
      if (!plan) {
        b.latchedTo = null;
        b.latchedMore = [];
        continue;
      }
      const held = [b.latchedTo, ...b.latchedMore].filter((t): t is Tower => t !== null && this.towers.includes(t));
      if (held.length < plan.targets) {
        const free = this.towers
          .filter((tower) => !held.includes(tower))
          .map((tower) => ({ tower, d: Math.hypot(tower.x - b.x, tower.y - b.y) }))
          .filter((x) => x.d <= plan.radius)
          .sort((x, y) => x.d - y.d);
        for (const { tower, d } of free.slice(0, plan.targets - held.length)) {
          held.push(tower);
          this.latches++;
          if (QA_MODE) qaLog(this, 'latch', { id: b.id, col: tower.col, row: tower.row, dist: d });
        }
      }
      held.length = Math.min(held.length, plan.targets);
      b.latchedTo = held[0] ?? null;
      b.latchedMore = held.slice(1);
      for (const host of held) {
        host.latchMul = Math.max(host.latchMul, plan.mul);
        // Нить: слегка провисающая линия от бактерии к башне, на башне — присоска
        const dx = host.x - b.x;
        const dy = host.y - b.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const sag = Math.min(36, len * 0.12);
        g.lineStyle(3.5, COLORS.thread, 0.9);
        g.beginPath();
        g.moveTo(b.x, b.y);
        for (let i = 1; i <= 10; i++) {
          const u = i / 10;
          g.lineTo(b.x + dx * u - (dy / len) * sag * Math.sin(Math.PI * u), b.y + dy * u + (dx / len) * sag * Math.sin(Math.PI * u));
        }
        g.strokePath();
        g.fillStyle(COLORS.thread, 1).fillCircle(host.x, host.y, 7);
      }
    }
    // Карточка выбранной башни показывает паузу с множителем паразита, а у Пробиотика доход ближайшей волны: перерисовать, когда они изменились
    const tower = this.selectedTower;
    if (tower && (tower.latchMul !== this.cardLatch || (tower.isIncome && this.waveIdx !== this.cardWave))) this.refreshCard();
  }

  /** Ловушки Пластыря: приклеенные бактерии теряют HP (погибшая в ловушке — обычное убийство); пластырь без бактерии (погибла или время вышло) убирается. */
  private applyTraps(dt: number): void {
    if (this.traps.length === 0) return;
    let died: Bacterium[] | null = null;
    for (const bacterium of this.bacteria) {
      if (bacterium.trapLeft > 0 && bacterium.tickTrap(dt, this.vaccineMemory(bacterium.kind))) (died ??= []).push(bacterium);
    }
    if (died) for (const bacterium of died) this.killBacterium(bacterium);
    this.traps = this.traps.filter((trap) => {
      if (trap.update()) return true;
      trap.destroy();
      return false;
    });
  }

  /**
   * Сколько монет принесёт Пробиотик `p` в начале ближайшей волны, до округления: по этому числу идёт выплата, его же показывает карточка. Доход башни (+ «Сообщество» за каждого работающего
   * соседа-Пробиотика в радиусе) × (1 + «Закваска» × прошлые выплаты) × кривая наград волны (`economy.rewardCurve`, поправка 3.2 решения 28 октября 2026) × множители наград древа и условия уровня
   * («Флора», уровень 13: Пробиотик приносит больше). `waveIdx` — номер идущей волны (выплата идёт до того, как `startWave` его увеличит), поэтому кривая берётся для следующей.
   * `st` — числа башни, если нужны не нынешние (карточка выбора модификации).
   */
  private probioticIncome(p: Tower, st: TowerStats = p.stats): number {
    const near = (o: Tower): boolean => o !== p && o.isIncome && o.isWorking && Math.hypot(o.x - p.x, o.y - p.y) <= st.range;
    const neighbours = st.community > 0 ? this.towers.filter(near).length : 0;
    const factor = this.rewardFactor(this.waveIdx + 1) * rewardMul() * conditionRewardMul() * conditionIncomeMul();
    return (st.income + st.community * neighbours) * (1 + st.growPerWave * p.payouts) * factor;
  }

  /**
   * Пробиотики в начале волны: каждый работающий приносит монеты (`probioticIncome`), дробная часть копится. «Микрофлора»: каждые `lifeEvery` выплат — +1 жизнь (не выше начального запаса).
   */
  private payProbiotics(): void {
    const probiotics = this.towers.filter((tower) => tower.isIncome && tower.isWorking);
    if (probiotics.length === 0) return;
    let total = 0;
    for (const p of probiotics) {
      const st = p.stats;
      this.incomePool += this.probioticIncome(p);
      p.payouts++;
      this.incomePayouts++;
      const gain = Math.floor(this.incomePool + 1e-9);
      this.incomePool -= gain;
      total += gain;
      if (gain > 0) this.effects.popup(p.x, p.y - 20, t('coinsPopup', { n: gain }));
      if (st.lifeEvery > 0 && p.payouts % st.lifeEvery === 0 && this.lives < this.maxLives()) {
        this.lives++;
        this.incomeLives++;
        this.panel.setLives(this.lives, this.maxLives());
      }
    }
    if (total <= 0) return;
    this.coins += total;
    this.incomePaid += total;
    this.panel.setCoins(this.coins);
    sfx.shoot('probiotic');
  }

  /** Куда падают капли Капельницы: центр — бактерия, у которой больше всего соседей в круге `radius` (при равенстве — ближе к организму); следующая капля — вне кругов прежних. */
  private dripSpots(radius: number, drops: number): { x: number; y: number }[] {
    const alive = this.bacteria.filter((b) => b.hp > 0 && !b.hidden);
    const spots: { x: number; y: number }[] = [];
    for (let d = 0; d < drops; d++) {
      let best: Bacterium | null = null;
      let bestCount = -1;
      for (const b of alive) {
        if (spots.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < radius)) continue;
        let count = 0;
        for (const o of alive) if (Math.hypot(o.x - b.x, o.y - b.y) - o.radius <= radius) count++;
        if (count > bestCount || (count === bestCount && best && b.x < best.x)) {
          best = b;
          bestCount = count;
        }
      }
      if (!best) break;
      spots.push({ x: best.x, y: best.y });
    }
    return spots;
  }

  /** Стоящие Вакцины (работающие): наименьший порог «сильнее против вида» и есть ли «Перекрёстная»; нет Вакцин — null. */
  private vaccineRule(): { kills: number; cross: boolean } | null {
    let kills = Infinity;
    let cross = false;
    for (const tower of this.towers) {
      if (tower.stats.targeting !== 'mark' || !tower.isWorking) continue;
      kills = Math.min(kills, tower.stats.memoryKills);
      cross = cross || tower.stats.crossKinds;
    }
    return Number.isFinite(kills) ? { kills, cross } : null;
  }

  /** Убитая бактерия засчитывается Вакцине (пока она стоит): своему виду, а с «Перекрёстной» — и соседним видам по таблице `types`. */
  private countVaccineKill(kind: string): void {
    const rule = this.vaccineRule();
    if (!rule) return;
    const kinds = Object.keys(CONFIG.types);
    const i = kinds.indexOf(kind);
    const add = rule.cross ? [kinds[i - 1], kind, kinds[i + 1]] : [kind];
    for (const k of add) if (k) this.vaccineKills[k] = (this.vaccineKills[k] ?? 0) + 1;
  }

  /** Во сколько раз сильнее все башни бьют этот вид («сильнее против вида» Вакцины): на поле есть Вакцина и убитых вида набралось достаточно; 1 — прибавки нет. */
  private vaccineMemory(kind: string): number {
    const n = this.vaccineKills[kind];
    if (!n) return 1;
    const rule = this.vaccineRule();
    return rule !== null && n >= rule.kills ? CONFIG.vaccine.memoryMul : 1;
  }

  /** Капли Капельниц в полёте: по истечении времени падения — удар по кругу (как взрыв Шипучки, без цепи и осколков). */
  private updateDrips(dt: number): void {
    if (this.drips.length === 0) return;
    const landed: { x: number; y: number; st: TowerStats }[] = [];
    this.drips = this.drips.filter((drop) => {
      drop.left -= dt;
      if (drop.left > 0) return true;
      landed.push(drop);
      return false;
    });
    for (const drop of landed) {
      this.dripHits++;
      this.explode(drop.x, drop.y, drop.st, 1, 1, false);
    }
  }

  /**
   * Антитела Сыворотки: идут назад по дорожке; первая встреченная бактерия (касание тел) — мелкая (`antibody.smallKinds`, не босс) поглощается (гибнет с наградой; с «Лизисом» лопается и ранит соседей),
   * крупная удерживается на месте (боссы — на долю `antibody.bossHoldMul`). После встречи антитело исчезает; в облаке токсина гибнет (кроме «Антитоксина»).
   */
  private updateAntibodies(dt: number): void {
    if (this.antibodies.length === 0) return;
    const reach = CONFIG.antibody.radiusPx;
    const small = CONFIG.antibody.smallKinds;
    const holdSec = (ab: Antibody, b: Bacterium): number => ab.holdSec * (b.boss ? CONFIG.antibody.bossHoldMul : 1);
    this.antibodies = this.antibodies.filter((ab) => {
      let alive = ab.update(dt) && (ab.antitoxin || !this.clouds.some((cloud) => cloud.covers(ab.x, ab.y)));
      if (alive) {
        const hit = this.bacteria.find((b) => b.hp > 0 && !b.hidden && b.holdLeft <= 0 && Math.hypot(b.x - ab.x, b.y - ab.y) <= reach + b.radius && b.canStop(holdSec(ab, b)));
        if (hit) {
          alive = false;
          if (!hit.boss && small.includes(hit.kind)) {
            this.antibodyAbsorbs++;
            const { x, y, maxHp } = hit;
            this.effects.flash(x, y, hit.radius, COLORS.serum);
            this.killBacterium(hit);
            if (ab.lysis) {
              const share = CONFIG.antibody.lysisShare * maxHp;
              for (const b of [...this.bacteria]) {
                if (b.hp > 0 && Math.hypot(b.x - x, b.y - y) <= CONFIG.antibody.lysisRadiusPx + b.radius && b.drain(share)) this.killBacterium(b);
              }
            }
          } else {
            this.antibodyHolds++;
            hit.hold(holdSec(ab, hit), ab.holdDamageMul);
            this.effects.flash(hit.x, hit.y, hit.radius * 0.8, COLORS.serum);
          }
        }
      }
      if (!alive) ab.destroy();
      return alive;
    });
  }

  /** Яд Антибиотика: снаряд ничего не ломает, а накладывает яд (сила и время — из чисел башни на момент выстрела). */
  private poisonBacterium(bacterium: Bacterium, st: TowerStats): void {
    if (bacterium.hp <= 0) return;
    // «Резистентность» (уровень 16): яд Антибиотика тоже слабее
    // «Детокс» (уровень 19): яд сильнее; Резистентная, привыкшая к Антибиотику, — слабее; на плёнке (глава 2) доза снаряда вдвое меньше на всё время яда
    const dose = st.dotPerSec * conditionTowerDamageMul(st.towerId) * conditionPoisonMul() * this.resistMul(bacterium, st.towerId) * this.filmMul(bacterium, st);
    bacterium.poison(dose, st.dotSec, st.epidemic);
    this.poisons++;
    this.effects.flash(bacterium.x, bacterium.y, bacterium.radius * 0.7, COLORS.poison);
  }

  /** Яд идёт каждый кадр; погибшая от яда бактерия — обычное убийство (награда, частицы, распад делящейся). */
  /** Лампы подсвечивают скрытных в круге радиуса range (башня работает: не заглушена спорой и не в облаке); подсвеченных видят все башни на полном радиусе. */
  private applyLamps(): void {
    for (const tower of this.towers) {
      const sec = tower.stats.lightSec;
      if (sec <= 0 || !tower.isWorking) continue;
      const spot = tower.stats.spotlight;
      for (const b of this.bacteria) {
        if (b.hp <= 0 || Math.hypot(b.x - tower.x, b.y - tower.y) > tower.stats.range + b.radius) continue;
        if (b.stealth > 0) b.light(sec);
        // Ключ «Прожектор»: бактерии в круге Лампы получают от всех башен больше урона
        if (spot > 1) b.spotlight(spot, sec);
      }
    }
  }

  private applyPoison(dt: number): void {
    let died: Bacterium[] | null = null;
    for (const bacterium of this.bacteria) {
      if (bacterium.poisonLeft > 0 && bacterium.tickPoison(dt, this.vaccineMemory(bacterium.kind))) (died ??= []).push(bacterium);
    }
    if (died) for (const bacterium of died) this.killBacterium(bacterium);
  }

  /** «Детокс» (уровень 19): все бактерии и боссы лечатся `conditions.detox.healShare` полной прочности в секунду (яд лечение запрещает — `Bacterium.heal`). */
  private applyDetoxHealing(dt: number): void {
    const share = conditionHealShare();
    if (share <= 0) return;
    for (const bacterium of this.bacteria) bacterium.heal(share * bacterium.maxHp * dt);
  }

  /** Лекарь: пока жив, лечит всех остальных бактерий в радиусе healRadius на долю healShare их полной прочности в секунду. */
  private applyHealing(dt: number): void {
    for (const healer of this.bacteria) {
      const { healRadius, healShare } = CONFIG.types[healer.kind];
      if (healRadius <= 0 || healer.hp <= 0 || healer.boss) continue;
      for (const bacterium of this.bacteria) {
        if (bacterium === healer) continue;
        if (Math.hypot(bacterium.x - healer.x, bacterium.y - healer.y) > healRadius) continue;
        bacterium.heal(healShare * bacterium.maxHp * dt);
      }
    }
  }

  /** Кража монет (глава 4): у Воришки, дошедшей до организма (`resolveArrivals`), у Казначея на половине прочности и у усиленного Нарыва на каждой новой фазе. */
  private stealCoins(share: number, x: number, y: number): void {
    const taken = Math.floor(this.coins * share);
    if (taken <= 0) return;
    this.coins -= taken;
    this.coinsStolen += taken;
    this.panel.setCoins(this.coins);
    this.effects.flash(x, y, 40, CH4_COLORS.coin);
    if (QA_MODE) qaLog(this, 'steal', { coins: taken, left: this.coins, wave: this.waveIdx });
  }

  /** «Чих» (уровень 9): раз в `sneeze.everySec` секунд всех живых бактерий сдувает вперёд по дорожке на `sneeze.pushPx` пикселей (замороженных и приклеенных тоже). */
  private applySneeze(dt: number): void {
    const sneeze = conditionSneeze();
    if (!sneeze) return;
    this.sneezeClock += dt;
    if (this.sneezeClock < sneeze.everySec) return;
    this.sneezeClock -= sneeze.everySec;
    this.sneezes++;
    let shown = 0;
    for (const b of this.bacteria) {
      if (b.hp <= 0) continue;
      b.moveForward(sneeze.pushPx);
      // струйка у части бактерий — видно, что сдуло (не больше 24 вспышек за чих)
      if (shown++ < 24) this.effects.flash(b.x, b.y, b.radius * 0.8, CH5_COLORS.flow);
    }
    if (QA_MODE) qaLog(this, 'sneeze', { n: this.sneezes, wave: this.waveIdx, count: this.bacteria.length });
  }

  /** «Мигрень» (уровень 30): раз в `migraine.everySec` секунд все башни заглушены на `migraine.sec` секунд (кроме защищённых от глушения). */
  private applyMigraine(dt: number): void {
    const migraine = conditionMigraine();
    if (!migraine) return;
    this.migraineClock += dt;
    if (this.migraineClock < migraine.everySec) return;
    this.migraineClock -= migraine.everySec;
    let hit = 0;
    for (const tower of this.towers) {
      if (tower.isDisabled || tower.immune) continue;
      tower.disable(migraine.sec);
      this.disables++;
      this.effects.zap(tower.x, tower.y);
      hit++;
    }
    if (hit > 0) sfx.disabled();
    if (QA_MODE) qaLog(this, 'migraine', { towers: hit, wave: this.waveIdx });
  }

  /** Глава 15: погибла бактерия — Падальщики рядом, Стервятник и Разум крепнут. Яйцо (глава 14) за гибель не считается. */
  private feedOn(dead: Bacterium): void {
    if (dead.kind === 'egg') return;
    for (const b of this.bacteria) {
      if (b === dead || b.hp <= 0) continue;
      const plan = b.feastPlan;
      if (!plan) continue;
      if (plan.radiusPx > 0 && Math.hypot(b.x - dead.x, b.y - dead.y) > plan.radiusPx) continue;
      if (b.feast(plan.share, plan.maxMul) && QA_MODE) qaLog(this, 'feed', { id: b.id, boss: b.bossId ?? null, mul: b.fedMul, maxHp: b.maxHp });
    }
  }

  /** Носитель и Сундук (глава 5) убиты: капсула ДНК к очкам партии (`carrierRules.capsuleDna` × `capsuleDnaMul` босса). */
  private dropCapsule(b: Bacterium): void {
    const n = Math.round(CONFIG.carrierRules.capsuleDna * (b.boss?.capsuleDnaMul ?? 1));
    if (n <= 0) return;
    this.capsuleDna += n;
    this.carrierCapsules++;
    this.effects.flash(b.x, b.y, b.radius, CH5_COLORS.capsule);
    this.effects.popup(b.x, b.y - 20, t('dnaPopup', { n }));
    if (QA_MODE) qaLog(this, 'capsule', { id: b.id, boss: b.bossId ?? null, dna: n, total: this.capsuleDna });
  }

  /** Казначей: на доле прочности `stealAt` один раз крадёт и ускоряется; усиленный Нарыв (`phaseStealShare` из `bossTune`) крадёт на каждой новой фазе. */
  private applySteals(): void {
    for (const b of this.bacteria) {
      const boss = b.boss;
      if (!boss || b.hp <= 0) continue;
      if (boss.stealAt !== undefined && !b.stoleAtHalf && b.hp <= b.maxHp * boss.stealAt) {
        b.stoleAtHalf = true;
        b.stealHaste = boss.stealSpeedMul ?? 1;
        this.stealCoins(boss.stealShare ?? 0, b.x, b.y);
      }
      if (boss.phaseStealShare && b.phaseIndex > b.stolePhases) {
        b.stolePhases = b.phaseIndex;
        this.stealCoins(boss.phaseStealShare, b.x, b.y);
      }
    }
  }

  /** Командир: все остальные бактерии в его кольце идут быстрее (берётся сильнейшее из ускорений); выставляется заново каждый кадр. */
  private applyHaste(dt: number): void {
    for (const bacterium of this.bacteria) {
      // удар сердца Мотора (глава 14)
      bacterium.haste = bacterium.pulseLeft > 0 ? CONFIG.pulseRules.speedMul : 1;
      bacterium.pulseLeft = Math.max(0, bacterium.pulseLeft - dt);
    }
    for (const commander of this.bacteria) {
      const { radius: hasteRadius, factor: hasteFactor } = commander.hasteAura();
      if (hasteRadius <= 0 || commander.hp <= 0) continue;
      for (const bacterium of this.bacteria) {
        if (bacterium === commander) continue;
        if (Math.hypot(bacterium.x - commander.x, bacterium.y - commander.y) > hasteRadius) continue;
        bacterium.haste = Math.max(bacterium.haste, hasteFactor);
      }
    }
  }

  /** Ходы Бурильщиков на поле (глава 13): чей ход, рисунок и сколько секунд он ещё виден после выхода. */
  private tunnels: Array<{ owner: Bacterium; art: Phaser.GameObjects.Container; left: number }> = [];

  /** Развилка для Бурильщика, Крота и Костолома: куда рыть ход; ход рисуется под бактериями — устья на концах и кочки между ними. */
  private digTunnel(b: Bacterium, node: string): { edge: Edge; s: number } | null {
    const exit = tunnelExit(node, CONFIG.drillRules);
    if (!exit) return null;
    const from = pointAt(b.edge, b.edge.length);
    const to = pointAt(exit.edge, exit.s);
    const art = this.add.container(0, 0);
    const n = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 30));
    const [mound, mouth] = this.stage ? [() => blockImage(this, 'mound', 11), () => blockImage(this, 'burrow', 22)] : [() => tunnelMoundImage(this, 11), () => tunnelMouthImage(this, 22)];
    for (let i = 1; i < n; i++) art.add(mound().setPosition(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n));
    art.add(mouth().setPosition(from.x, from.y));
    art.add(mouth().setPosition(to.x, to.y));
    this.puddleLayer.add(art);
    this.tunnels.push({ owner: b, art, left: CONFIG.drillRules.showSec });
    if (QA_MODE) qaLog(this, 'tunnel', { id: b.id, kind: b.kind, boss: b.bossId ?? null, node, edge: exit.edge.id });
    return exit;
  }

  /** Ход бледнеет и исчезает, когда хозяин из него вышел или погиб. */
  private updateTunnels(dt: number): void {
    if (this.tunnels.length === 0) return;
    this.tunnels = this.tunnels.filter((t) => {
      if (t.owner.tunnel && t.owner.hp > 0) return true;
      t.left -= dt;
      t.art.setAlpha(Math.max(0, t.left / CONFIG.drillRules.showSec));
      if (t.left > 0) return true;
      t.art.destroy();
      return false;
    });
  }

  /** Щит соседям (глава 12): бактерии в кольце Щитоносца, Бастиона или Цитадели получают прибавку к броне (сильнейшую; себе не даёт); выставляется заново каждый кадр. */
  private applyShields(dt: number): void {
    const bearers: Bacterium[] = [];
    for (const b of this.bacteria) {
      b.armorGift = 0;
      if (b.kind !== 'shielder') continue;
      b.stepShield(dt);
      if (b.shieldGives > 0) bearers.push(b);
    }
    const r2 = CONFIG.shieldRules.radiusPx ** 2;
    for (const bearer of bearers) {
      const add = bearer.shieldGives;
      for (const b of this.bacteria) {
        if (b === bearer || b.armorGift >= add || (b.x - bearer.x) ** 2 + (b.y - bearer.y) ** 2 > r2) continue;
        b.armorGift = add;
      }
    }
  }

  /** Плёнка: вид «Плёнка», Зубной камень и Кариес (в первой фазе) раз в filmEverySec секунд оставляют под собой плёнку на filmSec секунд (план главы 2); старые плёнки бледнеют и исчезают.
   *  Плёнок на поле не больше FILM_MAX. Здесь же — шаг невидимости Тени. */
  private updateFilms(dt: number): void {
    if (this.films.length > 0) {
      this.films = this.films.filter((film) => {
        if (film.update(dt)) return true;
        film.destroy();
        return false;
      });
    }
    for (const b of this.bacteria) {
      const wasHidden = b.hidden;
      b.stepHide(dt);
      if (b.hidden && !wasHidden) sfx.shadowHide();
      const plan = b.hp > 0 ? b.filmPlan : null;
      if (!plan) continue;
      b.filmClock += dt;
      if (b.filmClock < plan.everySec) continue;
      b.filmClock -= plan.everySec;
      if (b.bossId === 'caries') sfx.film();
      this.films.push(new FilmPatch(this, this.puddleLayer, b.x, b.y, pointAt(b.edge, b.s).angle, plan.radius, plan.sec, plan.wide));
      this.filmsMade++;
      if (this.films.length > FILM_MAX) this.films.shift()?.destroy();
    }
  }

  /**
   * Налёт (глава 2): башня, у которой в зоне нет бактерий, бьёт налёт в своём радиусе (Шприц — налёт на линии луча) раз в свою паузу; после `obstacles.plaqueHits` ударов налёт разбит
   * и клетки открываются. Лужа Сиропа, аура Витамина, Холод и Пластырь налёт не бьют. Заглушённая и в облаке токсина башня не бьёт.
   */
  private hitPlaques(dt: number): void {
    if (this.plaques.length === 0 && this.plugs.length === 0) return;
    for (const tower of this.towers) {
      const target = PLAQUE_HITTERS.has(tower.stats.targeting) && !tower.isDisabled && !tower.isSuppressed && this.zoneEmpty(tower) ? this.plaqueFor(tower) : null;
      if (!target) {
        this.plaqueClock.delete(tower);
        continue;
      }
      const period = Math.max(0.05, tower.stats.cooldownMs / 1000);
      let clock = (this.plaqueClock.get(tower) ?? 0) + dt / tower.auraMul;
      tower.faceTo(target.x, target.y);
      while (clock >= period && !target.broken) {
        clock -= period;
        this.strikePlaque(tower, target);
      }
      this.plaqueClock.set(tower, clock);
    }
    if (this.plaques.some((p) => p.broken)) this.plaques = this.plaques.filter((p) => !p.broken);
    if (this.plugs.some((p) => p.broken)) this.plugs = this.plugs.filter((p) => !p.broken);
  }

  /** «Тромб» (уровень 22): с волны `thrombus.untilWave` (номер начинающейся волны — `wave`) тромб растворяется — ветка открыта, клетки у неё — под постройку. */
  private dissolveThrombus(wave: number): void {
    const until = conditionThrombusUntil();
    if (until <= 0 || wave < until) return;
    for (const plug of this.plugs) {
      if (!plug.thrombus || plug.broken) continue;
      plug.dissolve();
      openPlug(plug.index);
      for (const key of plug.keys) this.plugTiles.delete(key);
      if (QA_MODE) qaLog(this, 'thrombusOpen', { index: plug.index, wave });
    }
    this.plugs = this.plugs.filter((p) => !p.broken);
  }

  /** Нет ли бактерий в зоне башни (у Шприца — на линии луча). */
  private zoneEmpty(tower: Tower): boolean {
    return tower.isBeam ? tower.beamHits(this.bacteria).length === 0 : tower.inRange(this.bacteria).length === 0;
  }

  /** Какой налёт башня может бить: ближайший целый в радиусе; у Шприца — первый на линии луча (до зуба). */
  private plaqueFor(tower: Tower): Plaque | Plug | null {
    let best: Plaque | Plug | null = null;
    let bestD = Infinity;
    // тромб (глава 11) башни не бьют
    const all: (Plaque | Plug)[] = this.plugs.length > 0 ? [...this.plaques, ...this.plugs.filter((p) => !p.thrombus)] : this.plaques;
    if (tower.isBeam) {
      for (const dir of tower.beamDirections()) {
        const angle = aimAngle(dir);
        const reach = beamReach(tower.x, tower.y, angle, tower.stats.beamLengthPx);
        for (const plaque of all) {
          if (plaque.broken) continue;
          for (let d = 0; d <= reach && d < bestD; d += 12) {
            if (plaque.distanceTo(tower.x + Math.cos(angle) * d, tower.y + Math.sin(angle) * d) <= tower.stats.beamHalfWidthPx) {
              [best, bestD] = [plaque, d];
              break;
            }
          }
        }
      }
      return best;
    }
    for (const plaque of all) {
      if (plaque.broken) continue;
      const d = plaque.distanceTo(tower.x, tower.y);
      if (d <= tower.stats.range && d < bestD) [best, bestD] = [plaque, d];
    }
    return best;
  }

  /** Один удар башни по налёту: отдача ствола, вспышка на налёте; разбит — клетки открываются. */
  private strikePlaque(tower: Tower, plaque: Plaque | Plug): void {
    this.plaqueStrikes++;
    tower.kick();
    this.effects.flash(plaque.x, plaque.y, 14);
    if (!plaque.hit()) return;
    this.effects.placed(plaque.x, plaque.y);
    if (plaque instanceof Plug) {
      // пробка разбита: ветка открыта для бактерий, клетки у неё — под постройку; капсула ДНК — к очкам партии
      this.plugsBroken++;
      openPlug(plaque.index);
      for (const key of plaque.keys) this.plugTiles.delete(key);
      if (plaque.capsule) {
        this.earlyCapsules.push({ x: plaque.x, y: plaque.y });
        this.openCapsules(this.unfinishedWaves);
      }
      sfx.plugBreak();
      if (QA_MODE) qaLog(this, 'plugBroken', { index: plaque.index, capsule: plaque.capsule });
      return;
    }
    this.plaquesBroken++;
    for (const key of plaque.keys) this.plaqueTiles.delete(key);
    // камень (глава 8): разбит — монетный приз
    if (plaque.stone) {
      const prize = CONFIG.obstacles.stonePrize;
      this.stonesBroken++;
      this.stoneCoins += prize;
      this.coins += prize;
      this.panel.setCoins(this.coins);
      this.effects.popup(plaque.x, plaque.y - 20, t('coinsPopup', { n: prize }));
      if (QA_MODE) qaLog(this, 'stone', { x: plaque.x, y: plaque.y, prize, coins: this.coins });
    }
  }

  /** ДНК капсул из пробок — к очкам партии и надписью на месте пробки, когда пройдено `obstacles.plugWaves` волн: иначе её набирали бы короткими попытками. */
  private openCapsules(cleared: number): void {
    const { plugDna, plugWaves } = CONFIG.obstacles;
    if (cleared < plugWaves) return;
    for (const { x, y } of this.earlyCapsules) {
      this.capsuleDna += plugDna;
      this.effects.popup(x, y - 20, t('dnaPopup', { n: plugDna }));
    }
    this.earlyCapsules = [];
  }

  /**
   * Плевки (вид «Плевун», Мортира, Отит во второй фазе; глава 3): раз в `spitPlan.everySec` секунд плевун, у которого башня ближе `spit.rangePx`, плюёт в ближайшие (сначала — без слизи);
   * комок летит `spit.speedPx` px/с к башне, попал — дальность башни × `spit.rangeMul` на `spit.sec` секунд. Башня под «Иммунитетом» Витамина слизи не боится. Башня исчезла — комок падает.
   */
  private updateSpits(dt: number): void {
    for (const tower of this.towers) tower.stepSlime(dt);
    const { rangePx, speedPx, sec } = CONFIG.spit;
    for (const b of this.bacteria) {
      if (b.hp <= 0) continue;
      const plan = b.spitPlan;
      if (!plan) continue;
      b.spitClock += dt;
      if (b.spitClock < plan.everySec) continue;
      const near = this.towers
        .map((tower) => ({ tower, d: Math.hypot(tower.x - b.x, tower.y - b.y) }))
        .filter((x) => x.d <= rangePx)
        .sort((a, z) => Number(a.tower.slimed) - Number(z.tower.slimed) || a.d - z.d)
        .slice(0, plan.targets);
      if (near.length === 0) {
        b.spitClock = plan.everySec; // готов плюнуть, как только башня окажется ближе
        continue;
      }
      b.spitClock = 0;
      for (const { tower } of near) {
        const img = (this.stage ? blockImage(this, 'spit', 9) : spitBlobImage(this, 9)).setPosition(b.x, b.y);
        this.projectileLayer.add(img);
        this.spits.push({ img, tower, x: b.x, y: b.y });
        this.spitsMade++;
      }
      sfx.spit();
    }
    if (this.spits.length === 0) return;
    this.spits = this.spits.filter((spit) => {
      if (!this.towers.includes(spit.tower)) {
        spit.img.destroy();
        return false;
      }
      const dx = spit.tower.x - spit.x;
      const dy = spit.tower.y - spit.y;
      const d = Math.hypot(dx, dy);
      const step = speedPx * dt;
      if (d > step) {
        spit.x += (dx / d) * step;
        spit.y += (dy / d) * step;
        spit.img.setPosition(spit.x, spit.y);
        return true;
      }
      spit.img.destroy();
      if (!spit.tower.immune) {
        spit.tower.slime(sec);
        this.slimeHits++;
        if (QA_MODE) qaLog(this, 'slime', { col: spit.tower.col, row: spit.tower.row });
      }
      return false;
    });
  }

  /** Стоит ли бактерия на плёнке (центр — в круге плёнки). */
  private onFilm(b: Bacterium): boolean {
    return this.films.some((film) => film.covers(b.x, b.y));
  }

  /** Множитель снаряда по бактерии на плёнке (глава 2, `CONFIG.film`): удар Таблетки и Ампулы и доза яда Антибиотика слабее; остальным башням и вне плёнки — 1. */
  private filmMul(b: Bacterium, st: TowerStats): number {
    return this.films.length > 0 && CONFIG.film.towers.includes(st.towerId) && this.onFilm(b) ? CONFIG.film.damageMul : 1;
  }

  /** Рисунки клапана по веткам: открыт и закрыт (глава 14). */
  private valveArt: Phaser.GameObjects.Image[][] = [];

  private showValve(i: number): void {
    this.valveArt[i][0].setVisible(i !== VALVE_CLOSED);
    this.valveArt[i][1].setVisible(i === VALVE_CLOSED);
  }

  /** Клапан: перед волной 6, 11, 16… (`valveRules.everyWaves`) закрытая ветка открывается, открытая закрывается. */
  private turnValve(wave: number): void {
    const every = CONFIG.valveRules.everyWaves;
    if (VALVE_EDGES.length === 0 || every <= 0) return;
    const closed = Math.floor((wave - 1) / every) % 2;
    if (closed === VALVE_CLOSED) return;
    setValve(closed);
    this.valveArt.forEach((_, i) => this.showValve(i));
    if (QA_MODE) qaLog(this, 'valve', { wave, closed: VALVE_EDGES[closed] });
  }

  /** Глава 14: Наседка и Кладка кладут яйца; целое яйцо через `eggRules.hatchSec` превращается в кокков (замёрзшее или прилипшее — ждёт). */
  private updateEggs(dt: number): void {
    const rules = CONFIG.eggRules;
    for (const b of [...this.bacteria]) {
      if (b.hp <= 0 || b.held) continue;
      if (b.kind === 'egg') {
        b.hatchLeft -= dt;
        if (b.hatchLeft <= EGG_CRACK_SEC) b.showCrack();
        if (b.hatchLeft > 0) continue;
        this.releaseFrom(b, rules.hatchKind, rules.hatchCount);
        if (QA_MODE) qaLog(this, 'hatch', { id: b.id });
        this.removeBacterium(b);
        continue;
      }
      const count = b.eggsAtOnce;
      if (count <= 0) continue;
      b.layClock += dt;
      if (b.layClock < rules.everySec) continue;
      b.layClock -= rules.everySec;
      for (let i = 0; i < count; i++) {
        const egg = new Bacterium(this, this.bacteriaLayer, 'egg', b.edge, b.s, b.hpMul, this.childExtra(b));
        egg.moveForward(i * rules.gapPx);
        egg.hatchLeft = rules.hatchSec;
        this.bacteria.push(egg);
        this.meet('egg');
      }
      if (QA_MODE) qaLog(this, 'egg', { id: b.id, boss: b.bossId ?? null, count });
    }
  }

  /** Кольцо, расходящееся от босса (сотрясение Колосса, удар Мотора). */
  private pulseRing(x: number, y: number, radius: number, color: number): void {
    const ring = this.stage ? ringImage(this, x, y, radius, 6, color) : pulseRingImage(this, radius, color).setPosition(x, y);
    const full = this.stage ? ring.scale : 1;
    this.fxLayer.add(ring.setScale(full * 0.3));
    this.tweens.add({ targets: ring, scale: full, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
  }

  /** Главы 14–15: сотрясение Колосса и разряды Разума глушат башни рядом, удар Мотора ненадолго ускоряет всех бактерий на поле. */
  private updateHeartBosses(boss: Bacterium, dt: number): void {
    const spec = boss.boss;
    if (!spec || boss.held) return;
    const quakeEvery = boss.quakeEvery;
    if (quakeEvery > 0) {
      boss.quakeClock += dt;
      if (boss.quakeClock >= quakeEvery) {
        boss.quakeClock -= quakeEvery;
        const radius = spec.quakeRadius ?? 0;
        let hit = 0;
        for (const tower of this.towers) {
          if (tower.isDisabled || tower.immune || Math.hypot(tower.x - boss.x, tower.y - boss.y) > radius) continue;
          tower.disable(spec.quakeSec ?? 0);
          this.disables++;
          this.effects.zap(tower.x, tower.y);
          hit++;
        }
        if (hit > 0) sfx.disabled();
        this.pulseRing(boss.x, boss.y, radius, boss.bossId === 'mind' ? CH15_COLORS.mindRing : CH14_COLORS.colossusRing);
        if (QA_MODE) qaLog(this, 'quake', { id: boss.id, towers: hit });
      }
    }
    const pulseEvery = boss.pulseEvery;
    if (pulseEvery > 0) {
      boss.pulseClock += dt;
      if (boss.pulseClock >= pulseEvery) {
        boss.pulseClock = 0;
        for (const b of this.bacteria) b.pulseLeft = CONFIG.pulseRules.sec;
        this.pulseRing(boss.x, boss.y, boss.radius * 2.4, CH14_COLORS.motorRing);
        if (QA_MODE) qaLog(this, 'pulse', { id: boss.id, phase: boss.phaseIndex });
      }
    }
  }

  /** Матка: раз в brewEverySec секунд рожает brewCount бактерий роя на своём месте (чуть друг за другом). Рождённые в «вышло за волну» не считаются. */
  private updateBrood(dt: number): void {
    for (const mother of [...this.bacteria]) {
      const { brewEverySec, brewCount } = CONFIG.types[mother.kind];
      if (brewEverySec <= 0 || mother.hp <= 0 || mother.held || mother.boss) continue;
      mother.brewClock += dt;
      if (mother.brewClock < brewEverySec) continue;
      mother.brewClock -= brewEverySec;
      for (let i = 0; i < brewCount; i++) {
        const child = new Bacterium(this, this.bacteriaLayer, BREWS_INTO, mother.edge, mother.s, mother.hpMul, this.childExtra(mother));
        child.moveForward(i * CONFIG.types[BREWS_INTO].radius * 2);
        this.bacteria.push(child);
        this.meet(BREWS_INTO);
      }
      this.effects.flash(mother.x, mother.y, mother.radius * 0.8, COLORS.egg);
    }
  }

  /** Очереди луча: каждые beamGapMs — удар по всем, кто сейчас на линии башни; заглушенная спорой (или проданная) башня очередь бросает. */
  private updateBursts(dt: number): void {
    this.bursts = this.bursts.filter((burst) => {
      if (burst.tower.isDisabled || burst.tower.isSuppressed || !this.towers.includes(burst.tower)) return false;
      burst.timer -= dt;
      while (burst.timer <= 0 && burst.left > 0) {
        this.beamPulse(burst.tower, burst.index);
        burst.index++;
        burst.left--;
        burst.timer += burst.tower.stats.beamGapMs / 1000;
      }
      return burst.left > 0;
    });
  }

  /** Один удар луча (номер в очереди — index): линия (две, если «Второй луч») вспыхивает, каждая бактерия на ней получает урон башни («Спираль» — сильнее с каждым ударом). */
  private beamPulse(tower: Tower, index: number): void {
    const st = tower.fireStats;
    for (const dir of tower.beamDirections()) {
      const angle = aimAngle(dir);
      const reach = beamReach(tower.x, tower.y, angle, st.beamLengthPx);
      this.effects.beam(tower.x + Math.cos(angle) * BEAM_START_PX, tower.y + Math.sin(angle) * BEAM_START_PX, angle, Math.max(0, reach - BEAM_START_PX));
    }
    sfx.zap();
    let damage = st.damage + index * st.spiral * CONFIG.towerLevels[Math.min(tower.level, CONFIG.towerLevels.length) - 1].damageMul;
    // умения ранга Шприца: первый удар очереди (★4) и последний (★8) сильнее
    if (index === 0) damage *= st.firstHitMul;
    if (index === st.beamPulses - 1) damage *= st.lastHitMul;
    const hits = tower.beamHits(this.bacteria);
    const killsBefore = this.kills;
    // Ключ «Сквозной разряд»: первая бактерия на линии (ближайшая к башне) теряет броню до удара
    if (st.armorBreakSec > 0 && hits.length > 0) {
      let first = hits[0];
      for (const b of hits) if (Math.hypot(b.x - tower.x, b.y - tower.y) < Math.hypot(first.x - tower.x, first.y - tower.y)) first = b;
      first.breakArmor(st.armorBreakSec);
    }
    for (const bacterium of hits) this.damageBacterium(bacterium, st, true, damage);
    if (QA_MODE) qaLog(this, 'beam', { col: tower.col, row: tower.row, index, hits: hits.length, kills: this.kills - killsBefore });
  }

  /**
   * Попадание: урон (у бронированных броня вычитается, если мутация не «бронебойная»); «кислота» делает следующие удары сильнее (`acid` false — кислоту не накладывать:
   * так взрыв Шипучки не даёт её целям со сниженным уроном). Если бактерия погибла — монеты, частицы, распад делящейся. Возвращает true, если на бактерию наложена кислота.
   */
  private damageBacterium(bacterium: Bacterium, st: TowerStats, quiet = false, damage: number = st.damage, light = false, acid = true): boolean {
    if (bacterium.hp <= 0) return false;
    // Жёсткое свойство уровня: удар не ранит (серая пометка «неуязвим»); «память вида» запоминает башню и после отражённого удара
    if (wardBlocks(bacterium, st)) {
      bacterium.lastDealt = 0; // журнал взрыва режима проверки не берёт урон прошлого удара (находка аудита MASTER-0038)
      if (!bacterium.blocked() && !light) this.effects.immune(bacterium.id, bacterium.x, bacterium.y - bacterium.radius * 0.7, t('wardImmune'), RESIST_COLOR);
      return false;
    }
    // Капсула Матки роя: удар не проходит — без вспышки, числа и кислоты, звук брони, как поглощение у Поглотителя (находки аудита MASTER-0036, 0092; сообщение 2 от 28 октября 2026, п. 5)
    if (bacterium.shielded) {
      bacterium.lastDealt = 0;
      if (!quiet) sfx.hit('armored');
      return false;
    }
    if (bacterium.ward === 'memory') bacterium.remember(st.towerId);
    // умения ранга Ампулы: по мини-боссам и боссу удар сильнее (жёсткое свойство уровня проверено выше — неуязвимую фазу умение не пробивает)
    if (st.bossMul !== 1 && bacterium.bossId) damage *= st.bossMul;
    // Вакцина «сильнее против вида»: набрано убитых этого вида за попытку — все башни бьют его сильнее
    damage *= this.vaccineMemory(bacterium.kind);
    // «Резистентность» (уровень 16): удар одной башни (Антибиотика) слабее
    damage *= conditionTowerDamageMul(st.towerId);
    // плёнка на дорожке (глава 2): снаряд Таблетки, Ампулы и Антибиотика по бактерии на плёнке слабее; взрыв, луч и конус — полностью
    damage *= this.filmMul(bacterium, st);
    // Мутант помнит вид башни, ударившей последней: удар башни того же вида слабее; удар другого вида штрафа не получает и запоминается
    // (глава 10: Хамелеон — сильнее, Перевёртыш во второй фазе — два последних вида)
    const memoryMul = bacterium.memoryMul;
    const remembered = bacterium.memoryResists(st.towerId);
    if (remembered) damage *= memoryMul;
    // Резистентная (глава 10): удар вида башни, к которому она привыкла, слабее
    const adapted = this.resistMul(bacterium, st.towerId);
    damage *= adapted;
    const resisted = remembered || adapted < 1;
    // режим проверки (глава 10): удары по тем, у кого память вида или привыкание, — с множителями
    if (QA_MODE && (memoryMul > 0 || bacterium.kind === 'resistant')) qaLog(this, 'hit', { id: bacterium.id, boss: bacterium.bossId, tower: st.towerId, damage, remembered, adapted, phase: bacterium.phaseIndex });
    const color = resisted ? RESIST_COLOR : DAMAGE_COLORS[st.targeting];
    const killed = bacterium.hit(damage, st.armorPierce);
    if (memoryMul > 0 && !killed && !bacterium.justAbsorbed) bacterium.remember(st.towerId);
    if (bacterium.justAbsorbed) {
      // Поглотитель поглотил удар: урона нет (вспышку «поглощено» рисует сама бактерия), числа не показываем
      this.absorbs++;
      if (!quiet) sfx.hit('armored');
      return false;
    }
    if (light) {
      // Тик конуса Лампы: вспышки нет; число урона раз в LIGHT_NUMBER_SEC, с накопленным уроном
      bacterium.numAcc += bacterium.lastDealt;
      if (this.elapsed - bacterium.numAt >= LIGHT_NUMBER_SEC) {
        this.effects.damageNumber(bacterium.id, bacterium.x, bacterium.y - bacterium.radius * 0.7, bacterium.numAcc, bacterium.numAcc / bacterium.maxHp, color);
        bacterium.numAcc = 0;
        bacterium.numAt = this.elapsed;
      }
      if (killed) this.killBacterium(bacterium, st);
      return false;
    }
    this.effects.damageNumber(bacterium.id, bacterium.x, bacterium.y - bacterium.radius * 0.7, bacterium.lastDealt, bacterium.lastDealt / bacterium.maxHp, color);
    if (killed) {
      this.killBacterium(bacterium, st);
      return false;
    }
    const exposed = acid && st.acidSec > 0 && st.acidMul > 1;
    if (exposed) bacterium.expose(st.acidMul, st.acidSec, st.towerId);
    // Чем сильнее удар относительно прочности бактерии, тем крупнее вспышка: до полуторных размеров обычной
    const strength = Math.min(1, (bacterium.lastDealt / bacterium.maxHp) * 2);
    this.effects.flash(bacterium.x, bacterium.y, bacterium.radius * 0.6 * (1 + 0.5 * strength), st.targeting === 'beam' ? COLORS.needle : COLORS.hit);
    if (!quiet) sfx.hit(bacterium.kind);
    return exposed;
  }

  /**
   * Взрыв «Шипучки»: бактерии, которых касается круг взрыва (в том числе когда цель уже погибла от другого выстрела), сортируются по расстоянию от центра
   * (ближайшие первыми, при равенстве — по номеру); первые `blastFullTargets` получают полный урон и «кислоту», остальные — урон × `blastRestMul` и без кислоты.
   * `blastFullTargets` 0 — не ограничено (у башен кроме Шипучки). Радиус взрыва число целей с полным уроном не меняет.
   * Мутация «Цепная»: через 0,3 с второй взрыв (радиус ×0,7, урон ×0,6) на ближайшей бактерии рядом (`allowChain` — только у первого); у него ограничение считается отдельно.
   */
  private explode(x: number, y: number, st: TowerStats, radiusMul = 1, damageMul = 1, allowChain = true): void {
    const radius = st.blastRadius * radiusMul;
    this.effects.blast(x, y, radius);
    sfx.blast();
    const killsBefore = this.kills;
    const inCircle: { bacterium: Bacterium; dist: number }[] = [];
    for (const bacterium of this.bacteria) {
      if (bacterium.hp <= 0) continue;
      const dist = Math.hypot(bacterium.x - x, bacterium.y - y);
      if (dist - bacterium.radius > radius) continue;
      inCircle.push({ bacterium, dist });
    }
    // цели, которых удар не ранит, слоты полного урона не занимают — идут последними (находка аудита MASTER-0016, решение владельца 28 октября 2026, сообщение 2, п. 5)
    const blocked = (b: Bacterium): number => (wardBlocks(b, st) || b.invulnerable ? 1 : 0);
    inCircle.sort((a, b) => blocked(a.bacterium) - blocked(b.bacterium) || a.dist - b.dist || a.bacterium.id - b.bacterium.id);
    const fullLimit = st.blastFullTargets > 0 ? st.blastFullTargets : inCircle.length;
    let full = 0;
    let rest = 0;
    let acid = 0;
    const fullDealt: number[] = [];
    const restDealt: number[] = [];
    let fullFar = 0; // расстояние от центра до самой дальней цели с полным уроном и до ближайшей цели со сниженным (только для журнала QA)
    let restNear: number | null = null;
    for (let i = 0; i < inCircle.length; i++) {
      const { bacterium } = inCircle[i];
      if (st.foamSec > 0) bacterium.slow(st.foamFactor, st.foamSec, false, st.towerId);
      if (QA_MODE) {
        if (i < fullLimit) fullFar = inCircle[i].dist;
        else if (restNear === null) restNear = inCircle[i].dist;
      }
      if (i < fullLimit) {
        full++;
        // умение ★8 Шипучки: цель в центре взрыва (ближайшая к нему из тех, кого удар ранит) получает больше
        const center = i === 0 && !blocked(bacterium) ? st.centerMul : 1;
        if (this.damageBacterium(bacterium, st, true, st.damage * damageMul * center)) acid++;
        if (QA_MODE) fullDealt.push(bacterium.lastDealt);
      } else {
        rest++;
        this.damageBacterium(bacterium, st, true, st.damage * damageMul * st.blastRestMul, false, false);
        if (QA_MODE) restDealt.push(bacterium.lastDealt);
      }
    }
    if (QA_MODE) qaLog(this, 'blast', { x, y, radius, hits: inCircle.length, full, rest, acid, fullDealt, restDealt, fullFar, restNear, kills: this.kills - killsBefore, chain: !allowChain });
    if (allowChain && st.chain) this.chains.push({ left: CHAIN_DELAY_SEC, x, y, stats: st });
    // Ключ «Осколки»: осколки летят в ближайшие бактерии вне круга взрыва (не дальше rangeMul радиусов), каждый — доля урона
    if (allowChain && st.shards > 0) {
      const { damageShare, rangeMul } = CONFIG.keyNodes.fizz;
      const hit = new Set(inCircle.map((c) => c.bacterium));
      const near = this.bacteria
        .filter((b) => b.hp > 0 && !hit.has(b) && Math.hypot(b.x - x, b.y - y) - b.radius <= radius * rangeMul)
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
        .slice(0, st.shards);
      for (const b of near) this.damageBacterium(b, st, true, st.damage * damageMul * damageShare, false, false);
    }
  }

  /** Вторые взрывы «Цепной» Шипучки. */
  /**
   * Ближайшая к точке бактерия не дальше `reach`; цель, которую удар не ранит (`wardBlocks`, капсула, под дорожкой), — только если других нет (рикошет Таблетки, центр цепного взрыва:
   * решение владельца 28 октября 2026, сообщение 1, п. 7.1, находки аудита MASTER-0042, 0045).
   */
  private nearestPreferHurt(x: number, y: number, reach: number, st: TowerStats, skip?: Bacterium): Bacterium | null {
    let best: Bacterium | null = null;
    let bestD = Infinity;
    let blocked: Bacterium | null = null;
    let blockedD = Infinity;
    for (const b of this.bacteria) {
      if (b === skip || b.hp <= 0) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d > reach) continue;
      if (wardBlocks(b, st) || b.invulnerable) {
        if (d < blockedD) [blocked, blockedD] = [b, d];
      } else if (d < bestD) [best, bestD] = [b, d];
    }
    return best ?? blocked;
  }

  private updateChains(dt: number): void {
    this.chains = this.chains.filter((chain) => {
      chain.left -= dt;
      if (chain.left > 0) return true;
      const best = this.nearestPreferHurt(chain.x, chain.y, CHAIN_REACH_PX, chain.stats);
      if (best) this.explode(best.x, best.y, chain.stats, 0.7, 0.6, false);
      return false;
    });
  }

  /**
   * Опыт за погибшую бактерию: её `lifeDamage` (финальный босс с отрицательным — 0) каждой башне, в зоне которой она была; Витамин получает долю опыта башен в своей ауре
   * (`config.xp.vitaminShare`, ранги ★3 и ★5 Витамина её поднимают — `stats.xpShare`); башня в ауре Витамина с умением ★8 получает больше опыта (`stats.auraXpMul`, берётся наибольший).
   * После начисления — ранги (предел уровня игры `growthLimits.rank`).
   */
  private awardXp(bacterium: Bacterium): void {
    const points = Math.max(0, bacterium.lifeDamage);
    if (points <= 0) return;
    for (const tower of this.towers) {
      if (!tower.inXpZone(bacterium)) continue;
      let boost = 1;
      for (const aura of this.towers) {
        if (aura.isAura && aura !== tower && Math.hypot(aura.x - tower.x, aura.y - tower.y) <= aura.stats.range) boost = Math.max(boost, aura.stats.auraXpMul);
      }
      tower.xp += points * boost;
      for (const aura of this.towers) {
        if (aura.isAura && Math.hypot(aura.x - tower.x, aura.y - tower.y) <= aura.stats.range) aura.xp += points * aura.stats.xpShare;
      }
    }
    this.updateRanks();
  }

  /** Ранги всех башен по их опыту (предел ранга — уровень игры): при новом ранге числа башни пересчитываются, знак ★ меняется. */
  private updateRanks(): void {
    const cap = rankCap(currentLevel());
    for (const tower of this.towers) {
      if (tower.updateRank(cap)) {
        sfx.rankUp();
        if (tower === this.selectedTower) this.refreshCard();
      }
    }
  }

  private killBacterium(bacterium: Bacterium, by?: TowerStats): void {
    this.awardXp(bacterium);
    this.kills++;
    this.countVaccineKill(bacterium.kind);
    // Резистентная (глава 10): кто её убил — в счёт привыкания (яд без башни-убийцы — Антибиотик)
    if (bacterium.kind === 'resistant') {
      const killer = by?.towerId ?? (bacterium.poisoned ? 'antibiotic' : null);
      if (killer) this.resistKills.set(killer, (this.resistKills.get(killer) ?? 0) + 1);
    }
    // «Дефляция»: уровень нового формата — доля дохода волны (уже в награде бактерии); прежний — номинал × economy.rewardMul × множитель волны из economy.rewardCurve; дробная часть копится до целой монеты
    const curve = this.params.plan ? 1 : CONFIG.economy.rewardMul * this.rewardFactor();
    this.rewardPool += bacterium.reward * curve * rewardMul() * conditionRewardMul();
    const gain = Math.floor(this.rewardPool + 1e-9);
    this.rewardPool -= gain;
    this.coins += gain;
    if (QA_MODE) qaLog(this, 'kill', { id: bacterium.id, kind: bacterium.kind, gain, coins: this.coins });
    this.effects.burst(bacterium.x, bacterium.y, bacterium.kind, { boss: bacterium.boss !== null, radius: bacterium.radius, body: bacterium.lastFrame });
    if (gain > 0) this.effects.popup(bacterium.x, bacterium.y, t('coinsPopup', { n: gain }));
    sfx.destroy();
    if (bacterium.kind === 'carrier') this.dropCapsule(bacterium);
    this.removeBacterium(bacterium);
    this.splitIntoChildren(bacterium);
    this.leaveCloud(bacterium);
    this.popPush(bacterium);
    this.feedOn(bacterium);
    if (bacterium.boss) {
      sfx.bossDown();
      this.bossDefeated(bacterium);
    }
    // Ключ «Разрыв» Ампулы: убитая выстрелом бактерия взрывается с долей урона
    if (by && by.killBurst > 0) this.ampuleBurst(bacterium, by);
    // Ключ «Эпидемия» Антибиотика: яд погибшей переходит на ближайшую
    if (bacterium.poisoned) this.spreadPoison(bacterium);
    this.panel.setCoins(this.coins);
  }

  /** Подрывник и Фугас (глава 8) погибли: бактерии ближе `pushPlan.radius` (по центрам) сдвигаются вперёд по дорожке на `pushPlan.px`; боссов и мини-боссов не толкает. */
  private popPush(dead: Bacterium): void {
    const plan = dead.pushPlan;
    if (!plan) return;
    let n = 0;
    for (const b of this.bacteria) {
      if (b === dead || b.hp <= 0 || b.boss) continue;
      if (Math.hypot(b.x - dead.x, b.y - dead.y) > plan.radius) continue;
      b.moveForward(plan.px);
      n++;
    }
    this.pushesMade++;
    this.pushedTotal += n;
    this.effects.flash(dead.x, dead.y, plan.radius, bugGlow(this, 'popper') ?? CH8_COLORS.blast);
    if (QA_MODE) qaLog(this, 'push', { id: dead.id, boss: dead.bossId ?? null, pushed: n, px: plan.px });
  }

  /** Босс побеждён: бит в записи побед партии; Колония при гибели выпускает бактерий. */
  private bossDefeated(boss: Bacterium): void {
    const plan = this.params.plan;
    const index = plan ? plan.waves.findIndex((w) => w.boss === boss.bossId) : -1;
    if (index >= 0) this.bossBits |= index === plan!.waves.length - 1 ? 1 << BOSS_BIT : 1 << Math.min(BOSS_BIT - 1, Math.floor((index + 1) / 10) - 1);
    // выпуск на доле прочности `burstAt`, пропущенный из-за гибели одним ударом, — при гибели (находка аудита MASTER-0050, решение владельца 28 октября 2026, сообщение 2, п. 5)
    const spec = boss.boss;
    if (spec?.burstAt && !boss.burstDone) {
      boss.burstDone = true;
      this.releaseFrom(boss, spec.burstKind ?? 'coccus', spec.burstCount ?? 0);
    }
    if (boss.boss?.burstOnDeath) this.releaseFrom(boss, boss.boss.burstKind ?? 'coccus', boss.boss.burstCount ?? 0);
    if (QA_MODE) qaLog(this, 'boss', { id: boss.id, boss: boss.bossId, bits: this.bossBits });
  }

  /** Выпускает `count` бактерий вида `kind` на месте `parent` (чуть друг за другом вперёд по дорожке); множитель прочности — волны, в которой вышел родитель. */
  private releaseFrom(parent: Bacterium, kind: BacteriumKind, count: number): void {
    for (let i = 0; i < count; i++) {
      const child = new Bacterium(this, this.bacteriaLayer, kind, parent.edge, parent.s, parent.hpMul, this.childExtra(parent));
      child.moveForward(i * CONFIG.types[kind].radius * 1.6);
      this.bacteria.push(child);
      this.meet(kind);
    }
    if (count > 0) this.effects.flash(parent.x, parent.y, parent.radius * 0.6, COLORS.egg);
  }

  /** Боссы: выпуск бактерий по часам (с учётом фазы), выпуск на доле прочности `burstAt`; палочки рядом с Вожаком делают рывки чаще. */
  private updateBosses(dt: number): void {
    for (const b of this.bacteria) b.dashRate = 1;
    for (const boss of [...this.bacteria]) {
      const spec = boss.boss;
      if (!spec || boss.hp <= 0) continue;
      this.updateHeartBosses(boss, dt);
      const plan = boss.spawnPlan;
      if (plan && !boss.held) {
        boss.spawnClock += dt;
        if (boss.spawnClock >= plan.everySec) {
          boss.spawnClock -= plan.everySec;
          this.releaseFrom(boss, plan.kind, plan.count);
        }
      }
      if (spec.burstAt && !boss.burstDone && boss.hp / boss.maxHp <= spec.burstAt) {
        boss.burstDone = true;
        this.releaseFrom(boss, spec.burstKind ?? 'coccus', spec.burstCount ?? 0);
      }
      if (spec.rallyRadius && spec.rallyDashMul) {
        for (const b of this.bacteria) {
          if (b !== boss && b.kind === 'rod' && !b.boss && Math.hypot(b.x - boss.x, b.y - boss.y) <= spec.rallyRadius) b.dashRate = spec.rallyDashMul;
        }
      }
    }
  }

  /** Ключ «Разрыв» Ампулы: взрыв на месте убитой бактерии — радиус `keyNodes.ampule.radiusPx`, доля урона выстрела. */
  private ampuleBurst(dead: Bacterium, st: TowerStats): void {
    const r = CONFIG.keyNodes.ampule.radiusPx;
    this.effects.blast(dead.x, dead.y, r);
    for (const b of [...this.bacteria]) {
      if (b.hp > 0 && Math.hypot(b.x - dead.x, b.y - dead.y) - b.radius <= r) this.damageBacterium(b, { ...st, killBurst: 0 }, true, st.damage * st.killBurst);
    }
  }

  /** Ключ «Эпидемия» Антибиотика: яд погибшей бактерии (если его наложил Антибиотик с ключом) переходит на ближайшую не дальше `keyNodes.antibiotic.rangePx`. */
  private spreadPoison(dead: Bacterium): void {
    if (!dead.epidemic) return;
    // лежащую под дорожкой или под капсулой яд сейчас не ранит: она — только если других рядом нет
    const [best] = this.bacteria
      .map((b) => ({ b, d: Math.hypot(b.x - dead.x, b.y - dead.y) }))
      .filter(({ b, d }) => b.hp > 0 && d <= CONFIG.keyNodes.antibiotic.rangePx)
      .sort((p, q) => Number(p.b.invulnerable) - Number(q.b.invulnerable) || p.d - q.d)
      .map(({ b }) => b);
    if (!best) return;
    best.poison(dead.poisonDps, dead.poisonLeft, true);
    this.effects.flash(best.x, best.y, best.radius * 0.7, COLORS.poison);
  }

  /** Токсин при гибели оставляет облако: башни в нём не стреляют. Дошедшая до организма бактерия облака не оставляет (сюда она не попадает). */
  private leaveCloud(bacterium: Bacterium): void {
    const { cloudRadius, cloudSec } = CONFIG.types[bacterium.kind];
    if (cloudRadius <= 0 || cloudSec <= 0) return;
    this.clouds.push(new Cloud(this, this.puddleLayer, bacterium.x, bacterium.y, cloudRadius, cloudSec));
    this.cloudsMade++;
  }

  /** Делящаяся при гибели распадается: первый кокк появляется на её месте, каждый следующий — на splitGapPx дальше вперёд по
   *  дорожке (если место у конца ребра, кокк переходит на следующее ребро, на развилке выбирая путь случайно). */
  private splitIntoChildren(parent: Bacterium): void {
    const { splitCount, splitGapPx } = CONFIG.types[parent.kind];
    if (splitCount <= 0) return;
    this.splits++;
    sfx.split();
    for (let i = 0; i < splitCount; i++) {
      const child = new Bacterium(this, this.bacteriaLayer, SPLITS_INTO, parent.edge, parent.s, parent.hpMul, this.childExtra(parent));
      child.moveForward(i * splitGapPx);
      this.bacteria.push(child);
      this.meet(SPLITS_INTO);
    }
  }

  /** Спора, проходя близко к башне, «глушит» её на несколько секунд; каждую башню одна спора глушит один раз. */
  private applySpores(): void {
    for (const bacterium of this.bacteria) {
      const { disableSec, disableRadius } = CONFIG.types[bacterium.kind];
      if (disableSec <= 0) continue;
      for (const tower of this.towers) {
        if (tower.isDisabled || tower.immune || bacterium.disabledTowers.has(tower)) continue;
        if (Math.hypot(tower.x - bacterium.x, tower.y - bacterium.y) > disableRadius) continue;
        bacterium.disabledTowers.add(tower);
        tower.disable(disableSec);
        this.disables++;
        this.effects.zap(tower.x, tower.y);
        sfx.disabled();
      }
    }
  }

  private removeBacterium(bacterium: Bacterium): void {
    this.bacteria = this.bacteria.filter((b) => b !== bacterium);
    // Убрана с карты (убита или дошла до организма): снаряды в полёте больше не должны считать её живой целью
    bacterium.hp = 0;
    bacterium.destroy();
  }

  /** Кто сколько жизней отнял: босс и мини-босс — под своим именем, остальные — по виду. */
  private blame(b: Bacterium, lives: number): void {
    if (b.bossId) this.livesLostByBoss[b.bossId] = (this.livesLostByBoss[b.bossId] ?? 0) + lives;
    else this.livesLostByKind[b.kind] = (this.livesLostByKind[b.kind] ?? 0) + lives;
  }

  /** Бактерии, дошедшие до красной линии организма, исчезают и отнимают жизни. Дробный урон (рой) копится: целая жизнь списывается, когда набралась. */
  private resolveArrivals(): void {
    let damage = 0;
    let lastY = 0;
    for (const bacterium of [...this.bacteria]) {
      if (!bacterium.reachedOrganism) continue;
      lastY = bacterium.y;
      this.leaked++;
      if (bacterium.lifeDamage < 0) {
        // Дошедший босс уровня — поражение сразу (документ дизайна, раздел 7.1)
        this.blame(bacterium, this.lives);
        if (QA_MODE) qaLog(this, 'leak', { id: bacterium.id, kind: bacterium.kind, wave: this.waveIdx, damage: this.lives, absorbed: false, boss: bacterium.bossId });
        this.removeBacterium(bacterium);
        if (!STRESS) this.lives = 0;
        this.panel.setLives(this.lives, this.maxLives());
        this.stage?.wound(bacterium.y);
        this.effects.lifeLost();
        sfx.lifeLost();
        this.endGame(false);
        return;
      }
      if (bacterium.kind === 'carrier') {
        // Носитель и Сундук (глава 5): жизни не отнимают и щит не тратят — уносят капсулу ДНК
        if (QA_MODE) qaLog(this, 'leak', { id: bacterium.id, kind: bacterium.kind, wave: this.waveIdx, damage: 0, absorbed: false, boss: bacterium.bossId });
        this.removeBacterium(bacterium);
        continue;
      }
      if (bacterium.kind === 'thief' && !bacterium.boss) {
        // Воришка (глава 4): жизни не отнимает, уносит долю монет игрока
        if (QA_MODE) qaLog(this, 'leak', { id: bacterium.id, kind: bacterium.kind, wave: this.waveIdx, damage: 0, absorbed: false });
        this.stealCoins(CONFIG.thiefRules.stealShare, CONFIG.map.orgW, bacterium.y);
        this.removeBacterium(bacterium);
        continue;
      }
      // «Фильтр» (уровень 17): рой и споры жизней не отнимают и щит не тратят, остальные обычные бактерии отнимают больше
      const lifeDamage = bacterium.boss ? bacterium.lifeDamage : conditionLifeDamage(bacterium.kind, bacterium.lifeDamage);
      if (lifeDamage <= 0) {
        if (QA_MODE) qaLog(this, 'leak', { id: bacterium.id, kind: bacterium.kind, wave: this.waveIdx, damage: 0, absorbed: false });
        this.removeBacterium(bacterium);
        continue;
      }
      if (QA_MODE) qaLog(this, 'leak', { id: bacterium.id, kind: bacterium.kind, wave: this.waveIdx, damage: lifeDamage, absorbed: this.shieldLeft > 0 });
      this.stage?.wound(bacterium.y);
      if (this.shieldLeft > 0) {
        // «Щит у линии»: бактерия гасится, жизни не отнимаются (для звёзд она считается потерянной жизнью)
        this.shieldLeft--;
        this.shieldAbsorbed += lifeDamage;
        this.effects.flash(CONFIG.map.orgW, bacterium.y, 44, COLORS.shield);
        sfx.place();
      } else {
        damage += lifeDamage;
        this.blame(bacterium, lifeDamage);
      }
      this.removeBacterium(bacterium);
    }
    if (damage === 0) return;
    this.lifePool += damage;
    const whole = Math.floor(this.lifePool + 1e-9);
    this.lifePool -= whole;
    if (whole <= 0) {
      // Жизнь ещё не потеряна, но ощутимо: красная вспышка у линии организма
      this.effects.flash(CONFIG.map.orgW, lastY, 36, COLORS.loseLine);
      return;
    }
    // Стресс-сценарий: жизни не убывают (вспышка и тряска остаются — это тоже нагрузка)
    if (!STRESS) this.lives = Math.max(0, this.lives - whole);
    this.panel.setLives(this.lives, this.maxLives());
    this.effects.lifeLost();
    sfx.lifeLost();
    if (this.lives <= 0) this.endGame(false);
  }

  // ---------------------------------------------------------------- ввод

  /** Кнопка башни на панели: выбрать эту башню, а если она уже выбрана — снять выбор. */
  private toggleTower(id: TowerId): void {
    // Вертикальный телефон: поверх игры подсказка «Поверните телефон», касания сквозь неё ничего не делают
    if (this.state !== 'playing' || isPortraitPhone()) return;
    if (!isTowerOpen(id)) {
      this.deny(t('hintLockedTree'));
      return;
    }
    this.deselectTower();
    this.selected = this.selected === id ? null : id;
    this.panel.setSelected(this.selected);
    if (this.selected) this.setGhostArt(this.selected);
    else this.ghost.setVisible(false);
    this.updateHint();
  }

  /** Нижняя подсказка в бою не показывается (решение владельца 25 октября 2026, сообщение 5, п. 3.1: подсказок слияния нет); строка снимается. */
  private updateHint(): void {
    this.panel.setHint(null);
  }

  /** Башня, стоящая в клетке (или null). */
  private towerAt(col: number, row: number): Tower | null {
    return this.towers.find((tower) => tower.col === col && tower.row === row) ?? null;
  }

  /**
   * Тап по карте. Идёт выбор пары для слияния: по подсвеченной башне — слить, мимо — отмена. Иначе тап по поставленной башне выбирает её
   * (карточка в панели); по уже выбранной башне с лучом — поворачивает её на 22,5° (по правой половине — по часовой, по левой — против).
   * Тап по пустой клетке: если выбрана башня на панели — ставим её; если нет — снимаем выбор башни.
   */
  private onTap(sx: number, sy: number): void {
    const world = this.rig.screenToWorld(sx, sy);
    const cell = worldToCell(world.x, world.y);
    const own = cell ? this.towerAt(cell[0], cell[1]) : null;
    if (this.mergeMode && this.selectedTower) {
      if (own && this.mergeCandidates(this.selectedTower).includes(own)) this.doMerge(this.selectedTower, own);
      else this.cancelMerge();
      return;
    }
    if (own) {
      if (own === this.selectedTower && own.isBeam) {
        own.rotateAim(world.x < own.x ? -1 : 1);
        sfx.rotate();
        this.refreshCard();
      } else {
        this.selectTower(own);
      }
      return;
    }
    if (!this.selected) {
      if (this.selectedTower) this.deselectTower();
      // место нажато раньше карточки: карточки, на которые хватает монет, подпрыгивают
      else if (cell && this.stage?.spotMode === 'open' && this.cellFree(cellKey(cell[0], cell[1]))) this.panel.beckon();
      return;
    }
    if (!cell) {
      this.deny(t('hintCantBuild'));
      return;
    }
    this.tryPlace(this.selected, cell[0], cell[1]);
  }

  // ---------------------------------------------------------------- выбор башни, слияние, мутации, продажа

  /** Выбрать поставленную башню: золотое кольцо, карточка в панели; выбор башни для постройки на панели снимается. */
  private selectTower(tower: Tower): void {
    if (this.selected) this.clearPick();
    if (this.selectedTower && this.selectedTower !== tower) this.selectedTower.setSelected(false);
    this.cancelMerge(false);
    this.selectedTower = tower;
    tower.setSelected(true);
    sfx.select();
    this.lockPicks();
    this.refreshCard();
    this.updateHint();
    // Карточка лежит на карте внизу: башня, которая оказалась под ней или вплотную, поднимается над ней вместе с картой
    this.liftMap(this.rig.worldToScreen(tower.x, tower.y).y, this.panel.cardTop() - 46);
  }

  /** Карта поднимается так, чтобы точка экрана `y` оказалась не ниже черты `limit`. Вид до карточки запоминается: закроется она, и карта вернётся. */
  private liftMap(y: number, limit: number): void {
    if (y <= limit) return;
    // карту уже поднимали и игрок её с тех пор не двигал: возвращаться всё равно к самому первому виду
    const before = this.lifted && this.rig.isAt(this.lifted.after) ? this.lifted.before : this.rig.shot;
    this.rig.panBy(0, limit - y);
    this.lifted = { before, after: this.rig.shot };
  }

  /**
   * Карточка закрыта: карта сразу встаёт так, как стояла до неё. Иначе следующая башня попадала не в ту клетку, на которую игрок смотрел.
   * Если он сам сдвинул или приблизил карту, вид остаётся за ним.
   */
  private lowerMap(): void {
    const lift = this.lifted;
    this.lifted = null;
    if (lift && this.rig.isAt(lift.after)) this.rig.set(lift.before.zoom, lift.before.cx, lift.before.cy);
  }

  /** Снять выбор башни на панели. */
  private clearPick(): void {
    this.selected = null;
    this.panel.setSelected(null);
    this.ghost.setVisible(false);
  }

  /** Места под башни в новом виде: видны в начале боя и пока выбрана башня, после постановки поле чистое. */
  private spotMode(): SpotMode {
    if (this.state !== 'playing' && this.state !== 'paused') return 'hidden';
    if (this.selected) return 'pick';
    return this.builds === 0 && this.towers.length === 0 ? 'open' : 'hidden';
  }

  private deselectTower(): void {
    this.cancelMerge(false);
    this.selectedTower?.setSelected(false);
    this.selectedTower = null;
    this.panel.hideCard();
    this.lowerMap();
    this.updateHint();
  }

  /** С какими башнями можно слить эту: другие того же вида и уровня в радиусе слияния `mergeRadiusPx` (если уровень не высший и мутация выбрана у обеих). */
  private mergeCandidates(tower: Tower): Tower[] {
    if (tower.level >= mergeCap(currentLevel()) || tower.pendingTier !== null) return [];
    return this.towers.filter(
      (other) =>
        other !== tower &&
        other.id === tower.id &&
        other.level === tower.level &&
        other.pendingTier === null &&
        Math.hypot(other.x - tower.x, other.y - tower.y) <= CONFIG.mergeRadiusPx,
    );
  }

  /** Кнопка «Слить» / «Отмена» в карточке. */
  private toggleMerge(): void {
    if (this.state !== 'playing' || !this.selectedTower) return;
    if (this.mergeMode) {
      this.cancelMerge();
      return;
    }
    const candidates = this.mergeCandidates(this.selectedTower);
    if (candidates.length === 0) return;
    this.mergeMode = true;
    for (const tower of this.towers) tower.setMergeCandidate(false);
    for (const tower of candidates) tower.setMergeCandidate(true);
    sfx.select();
    this.refreshCard();
    this.updateHint();
    // Полная карточка сменилась узкой полосой: башня и все кандидаты должны остаться выше неё
    this.liftMap(Math.max(...[this.selectedTower, ...candidates].map((tower) => this.rig.worldToScreen(tower.x, tower.y).y)), this.panel.cardTop() - 40);
  }

  private cancelMerge(update = true): void {
    if (!this.mergeMode) return;
    this.mergeMode = false;
    for (const tower of this.towers) tower.setMergeCandidate(false);
    if (update) {
      this.refreshCard();
      this.updateHint();
    }
  }

  /** Слияние: `target` становится уровнем выше (его направление луча остаётся, мутации обеих башен складываются), `source` исчезает, клетка освобождается. Бесплатно. */
  private doMerge(source: Tower, target: Tower): void {
    this.merges++;
    this.cancelMerge(false);
    const carried = [...source.picks];
    const carriedXp = source.xp;
    this.removeTower(source);
    target.upgrade(carried, carriedXp);
    target.updateRank(rankCap(currentLevel()));
    this.effects.merged(target.x, target.y);
    sfx.merge();
    this.selectedTower = null;
    this.selectTower(target);
  }

  /** Убирает башню с карты (слияние или продажа): клетка свободна, её очередь луча обрывается. */
  private removeTower(tower: Tower): void {
    this.towers = this.towers.filter((other) => other !== tower);
    this.occupied.delete(cellKey(tower.col, tower.row));
    this.bursts = this.bursts.filter((burst) => burst.tower !== tower);
    if (this.selectedTower === tower) {
      this.selectedTower = null;
      this.panel.hideCard();
    }
    tower.destroy();
  }

  /** Сколько монет вернёт продажа: доля уплаченной цены (с учётом скидки) × число обычных башен, «вложенных» в эту (2^(уровень−1)); долю повышает улучшение «Утилизация». */
  private sellValue(tower: Tower): number {
    return Math.round(towerPrice(tower.id) * 2 ** (tower.level - 1) * (CONFIG.economy.sellRefund + refundBonus()));
  }

  private sellSelected(): void {
    if (this.state !== 'playing' || !this.selectedTower || !canSell()) return;
    const tower = this.selectedTower;
    const value = this.sellValue(tower);
    this.cancelMerge(false);
    this.coins += value;
    this.sells++;
    this.effects.popup(tower.x, tower.y - 30, t('coinsPopup', { n: value }));
    this.effects.placed(tower.x, tower.y);
    this.removeTower(tower);
    this.lowerMap();
    sfx.sell();
    this.panel.setCoins(this.coins);
    this.updateHint();
    for (const other of this.towers) other.setMergeCandidate(false);
  }

  /** Карточки свойств только что появились: нажатие, начатое до них, ничего не выбирает. */
  private lockPicks(): void {
    this.pickAllowedAt = performance.now() + CONFIG.ui.pickLockMs;
  }

  private pickMutation(index: number): void {
    if (this.state !== 'playing' || !this.selectedTower || performance.now() < this.pickAllowedAt) return;
    if (!this.selectedTower.pickMutation(index)) return;
    this.lockPicks(); // за первым выбором на том же месте может сразу встать второй
    this.mutationsPicked++;
    this.effects.merged(this.selectedTower.x, this.selectedTower.y);
    sfx.mutation();
    this.refreshCard();
  }

  private rotateSelected(dir: 1 | -1): void {
    if (this.state !== 'playing' || !this.selectedTower?.isBeam) return;
    this.selectedTower.rotateAim(dir);
    sfx.rotate();
    this.refreshCard();
  }

  /**
   * Вариант мутации на карточке выбора (решение владельца 20 октября 2026, сообщение 2, п. 3.1): что изменится — «было → станет» по `computeStats` (числа с рангом башни, без ауры, паразита и «Лихорадки»),
   * и потолок, в который числа упрутся после выбора (документ дизайна, п. 4.2). Ничего не меняется (копия с долей 0, второй «включатель») — «такая уже есть».
   */
  private mutationChange(tower: Tower, pickId: string): string {
    const a = computeStats(tower.id, tower.level, tower.picks, tower.rank);
    const b = computeStats(tower.id, tower.level, [...tower.picks, pickId], tower.rank);
    // радиус — как на карточке башни: с условием уровня, тёмной клеткой и слизью
    const near = a.range > 0 ? tower.stats.range / a.range : 1;
    const n = (x: number): string => num(Math.round(x * 10) / 10);
    const n2 = (x: number): string => num(Math.round(x * 100) / 100);
    const spiralMul = CONFIG.towerLevels[Math.min(Math.max(1, tower.level), MAX_TOWER_LEVEL) - 1].damageMul;
    const rows: [TextKey, number, number, (x: number) => string][] = [
      ['chgHit', a.damage, b.damage, hitNum],
      ['chgTargets', 1 + a.extraTargets, 1 + b.extraTargets, String],
      ['chgPulses', a.beamPulses, b.beamPulses, String],
      // прибавка «Спирали»: каждый следующий удар очереди сильнее на столько (растёт с уровнем башни; находка аудита MASTER-0005, сообщение 1 от 28 октября 2026, п. 7.1)
      ['chgSpiral', a.spiral * spiralMul, b.spiral * spiralMul, hitNum],
      ['chgBeams', a.secondBeam ? 2 : 1, b.secondBeam ? 2 : 1, String],
      ['chgPause', a.cooldownMs / 1000, b.cooldownMs / 1000, n2],
      [tower.id === 'drip' ? 'chgDrop' : 'chgBlast', a.blastRadius, b.blastRadius, (x) => String(Math.round(x))],
      ['chgPuddle', a.puddleRadius, b.puddleRadius, (x) => String(Math.round(x))],
      ['chgPuddles', a.puddleCount, b.puddleCount, String],
      ['chgPuddleSec', a.puddleSec, b.puddleSec, n],
      ['chgSlow', a.slowFactor, b.slowFactor, n2],
      ['chgPoison', a.poisonPerSec, b.poisonPerSec, n],
      ['chgDotHp', a.dotPerSec * a.dotSec, b.dotPerSec * b.dotSec, n],
      ['chgDotSec', a.dotSec, b.dotSec, n],
      ['chgAcid', a.acidMul, b.acidMul, n2],
      ['chgCone', a.coneDeg, b.coneDeg, (x) => String(Math.round(x))],
      ['chgRange', a.range * near, b.range * near, (x) => String(Math.round(x))],
      ['chgAura', a.auraMul, b.auraMul, n2],
      ['chgFreeze', a.freezeSec, b.freezeSec, n],
      ['chgThawSlow', a.thawSlowSec, b.thawSlowSec, n],
      ['chgAuraDamage', a.auraDamageMul, b.auraDamageMul, n2],
      [tower.id === 'serum' ? 'chgHold' : 'chgTrap', a.trapSec, b.trapSec, n],
      ['chgTrapHp', a.trapDps * a.trapSec, b.trapDps * b.trapSec, n],
      ['chgAntibodies', a.antibodies, b.antibodies, String],
      ['chgIncome', this.probioticIncome(tower, a), this.probioticIncome(tower, b), n],
      ['chgMark', a.markMul, b.markMul, n2],
      ['chgMarkSec', a.markSec, b.markSec, n],
      ['chgAuraDamage', a.symbiosisMul, b.symbiosisMul, n2],
      ['chgGrow', a.growPerWave * 100, b.growPerWave * 100, n],
      ['chgWet', a.wetSec + a.spongeSec, b.wetSec + b.spongeSec, n],
      ['chgFreeze', a.knockFreezeSec, b.knockFreezeSec, n],
    ];
    const parts = rows.filter(([, x, y, f]) => f(x) !== f(y)).map(([key, x, y, f]) => t(key, { a: f(x), b: f(y) }));
    // потолка в строке нет (решение владельца 25 октября 2026, сообщение 5, п. 3.1: знак «потолок» убран)
    if (parts.length > 0) return parts.join(', ');
    // «Включатели» (бронебойность, второй взрыв, «Очистка») числами не видны, о них всё сказано в описании: строки нет. «Уже есть» — только когда у башни и правда ничего не меняется
    const same = (Object.keys(b) as (keyof TowerStats)[]).every((key) => key === 'caps' || a[key] === b[key]);
    return same ? t('chgNone') : '';
  }

  /**
   * Строка «Пауза» карточки — действующая пауза, как в бою (та же, по которой считается «Урон в секунду»): с аурой Витамина и «Лихорадкой» короче, с присосавшимся паразитом длиннее;
   * при любом из них — множитель и причина в скобках, как у паразита (решение владельца 20 октября 2026, сообщение 2, п. 1.6).
   */
  private pauseLine(tower: Tower): string {
    const n = (x: number): string => num(Math.round(x * 10) / 10);
    const base = tower.stats.cooldownMs / 1000;
    const fever = this.feverLeft > 0 ? CONFIG.abilities.fever.cooldownMul : 1;
    const why: string[] = [];
    if (tower.auraMul / fever < 1 - 1e-9) why.push(t('towerVitamin'));
    if (fever < 1 && tower.auraMul < 1 - 1e-9) why.push(t('feverName'));
    if (why.length === 0) return tower.latchMul > 1 ? t('statCooldownLatched', { n: n(base * tower.latchMul), m: num(tower.latchMul) }) : t('statCooldown', { n: n(base) });
    if (tower.latchMul > 1) why.push(t('statWhyParasite'));
    const mul = tower.auraMul * tower.latchMul;
    return t('statCooldownBoost', { n: n(base * mul), m: num(Math.round(mul * 100) / 100), why: why.join(', ') });
  }

  /**
   * Числа для карточки: у каждой башни свои строки. «Урон N» — урон одного выстрела (у Шприца — урон удара и число ударов, у Лампы — за один тик конуса),
   * у яда и ловушки — урон за одно применение (решение владельца 25 октября 2026, сообщение 5, п. 3.2).
   */
  private cardStats(tower: Tower): string[] {
    const st = tower.fireStats;
    const n = (x: number): string => num(Math.round(x * 10) / 10);
    const pause = this.pauseLine(tower);
    const hit = t('statHit', { n: hitNum(st.damage) });
    if (st.targeting === 'puddle') return [t('statPuddle', { r: Math.round(st.puddleRadius), s: n(st.puddleSec) }), t('statSlow', { n: n(st.slowFactor) }), pause];
    if (st.targeting === 'beam') {
      const pulses = t('statBeamHit', { n: hitNum(st.damage), k: Math.max(1, st.beamPulses) });
      return st.secondBeam ? [pulses, t('statBeams', { n: 2 }), pause] : [pulses, pause];
    }
    if (st.targeting === 'area') return [hit, t('statBlast', { r: Math.round(st.blastRadius) }), pause];
    if (st.targeting === 'cone') return [hit, t('statCone', { a: Math.round(st.coneDeg), r: Math.round(st.range) }), pause];
    if (st.targeting === 'aura') {
      const aura = tower.latchMul > 1 ? 1 - (1 - st.auraMul) / tower.latchMul : st.auraMul;
      return [t(tower.latchMul > 1 ? 'statAuraLatched' : 'statAura', { n: num(Math.round(aura * 100) / 100) }), t('statRange', { n: Math.round(st.range) })];
    }
    if (st.targeting === 'freeze') return [t('statFreeze', { n: n(st.freezeSec) }), pause, t('statRange', { n: Math.round(st.range) })];
    if (st.targeting === 'trap') return [t('statTrap', { s: n(st.trapSec), n: n(st.trapDps * st.trapSec) }), pause, t('statRange', { n: Math.round(st.range) })];
    if (st.targeting === 'antibody') return [t('statAntibody', { n: st.antibodies, s: n(st.trapSec) }), pause, t('statRange', { n: Math.round(st.range) })];
    if (st.targeting === 'knockback') return [t('statKnock', { n: Math.round(st.knockPx) }), t('statCone', { a: Math.round(st.coneDeg), r: Math.round(st.range) }), pause];
    if (st.targeting === 'income') return [t('statIncome', { n: n(this.probioticIncome(tower)) }), t('statRange', { n: Math.round(st.range) })];
    if (st.targeting === 'drip') return [hit, t('statDrop', { r: Math.round(st.blastRadius) }), pause];
    if (st.targeting === 'mark') return [t('statMark', { n: num(Math.round(st.markMul * 100) / 100), s: n(st.markSec) }), pause, t('statRange', { n: Math.round(st.range) })];
    if (st.targeting === 'pull') return [t('statPull', { s: n(st.trapSec) }), pause, t('statRange', { n: Math.round(st.range) })];
    if (st.targeting === 'poison') return [t('statPoison', { n: n(st.dotPerSec * st.dotSec), s: n(st.dotSec) }), pause, t('statRange', { n: Math.round(st.range) })];
    return [hit, pause, t('statRange', { n: Math.round(st.range) })];
  }

  /** Перерисовать карточку выбранной башни (или скрыть, если башня не выбрана). */
  private refreshCard(): void {
    const tower = this.selectedTower;
    if (!tower) {
      this.panel.hideCard();
      return;
    }
    const label = (id: string): { name: string; desc: string } => {
      const key = id.charAt(0).toUpperCase() + id.slice(1);
      // «Спираль»: прибавка к удару зависит от уровня башни (spiral × множитель урона уровня, как в `beamPulse`) — в описании стоит число, которое будет в бою
      const spiral = mutationById(tower.id, id)?.spiral;
      // при ключе `mutationCaps.spiralInCap` прибавка «Спирали» ужимается потолком: в описании — настоящая прибавка удара башни с этой мутацией (с выбранными ранее)
      const levelMul = CONFIG.towerLevels[Math.min(tower.level, CONFIG.towerLevels.length) - 1].damageMul;
      const step = spiral
        ? CONFIG.mutationCaps.spiralInCap > 0
          ? computeStats(tower.id, tower.level, tower.picks.includes(id) ? tower.picks : [...tower.picks, id]).spiral * levelMul
          : spiral * levelMul
        : 0;
      const desc = spiral ? t(`mutd${key}` as TextKey, { n: num(Math.round(step * 10) / 10) }) : t(`mutd${key}` as TextKey);
      return { name: t(`mut${key}` as TextKey), desc };
    };
    this.cardLatch = tower.latchMul;
    this.cardAura = tower.auraMul;
    this.cardDamage = tower.auraDamageMul;
    this.cardWave = this.waveIdx;
    const tier = tower.pendingTier;
    const merge = tower.level >= MAX_TOWER_LEVEL ? 'max' : tower.level >= mergeCap(currentLevel()) ? 'cap' : this.mergeMode ? 'active' : this.mergeCandidates(tower).length > 0 ? 'ready' : 'none';
    this.panel.showCard({
      id: tower.id,
      name: t(`tower${tower.id.charAt(0).toUpperCase()}${tower.id.slice(1)}` as TextKey),
      level: tower.level,
      maxLevel: MAX_TOWER_LEVEL,
      stats: this.cardStats(tower),
      pending: tier === null ? null : mutationOptions(tower.id, tier).map((m) => ({ ...label(m.id), change: this.mutationChange(tower, m.id) })),
      picked: [...new Set(tower.picks)].map((id) => {
        const l = label(id);
        const n = workingCopies(tower.id, tower.level, tower.picks, id);
        return n > 1 ? { ...l, name: `${l.name} ×${n}` } : l;
      }),
      beam: tower.isBeam,
      merge,
      sell: canSell() ? this.sellValue(tower) : null,
      mergeHint: null,
    });
  }

  /** Можно ли строить в клетке: не дорожка, не закрытая клетка, не башня, не зуб, не хрящ, не целый налёт и не клетка у ветки целой пробки. */
  private cellFree(key: string): boolean {
    return !PATH_TILES.has(key) && !BLOCKED_TILES.has(key) && !this.occupied.has(key) && !TOOTH_TILES.has(key) && !CARTILAGE_TILES.has(key) && !this.plaqueTiles.has(key) && !this.plugTiles.has(key);
  }

  private tryPlace(id: TowerId, col: number, row: number): void {
    if (!isTowerOpen(id)) return;
    const price = towerPrice(id);
    const key = cellKey(col, row);
    if (!this.cellFree(key)) {
      this.deny(t('hintCantBuild'));
      return;
    }
    // условие «Запас» (уровень 6): башен на поле не больше предела
    const limit = towerLimit();
    if (this.towers.length >= limit) {
      this.deny(t('hintTowerLimit', { n: limit }));
      return;
    }
    if (this.coins < price) {
      this.panel.flashCoins();
      this.deny(t('hintNoCoins'));
      return;
    }
    const center = tileCenter(col, row);
    this.coins -= price;
    this.occupied.add(key);
    const tower = new Tower(this, this.towerLayer, id, col, row, center.x, center.y);
    this.towers.push(tower);
    // поставленная уже во время первой волны — тоже подсвечивается
    if (this.glowFor?.has(id)) tower.glowBought();
    this.builds++;
    this.effects.placed(center.x, center.y);
    sfx.place();
    this.panel.setCoins(this.coins);
    this.updateHint();
    this.ghost.setVisible(false);
    if (this.stage) this.clearPick();
    this.refreshCard();
  }

  private deny(message: string): void {
    sfx.denied();
    this.panel.toast(message);
  }

  /** Мышь над картой: показываем «призрак» выбранной башни и её радиус. */
  private onHover(sx: number, sy: number): void {
    const world = this.rig.screenToWorld(sx, sy);
    const cell = this.selected ? worldToCell(world.x, world.y) : null;
    if (!this.selected || !cell || !this.cellFree(cellKey(cell[0], cell[1]))) {
      this.ghost.setVisible(false);
      return;
    }
    const center = tileCenter(cell[0], cell[1]);
    const half = (CONFIG.map.tile - 6) / 2;
    this.ghost.setPosition(center.x, center.y).setVisible(true);
    this.ghostRange.clear();
    this.ghostAim.clear();
    const plain = computeStats(this.selected, 1, []);
    // «Заложенность» (уровень 5): башни видят ближе — призрак показывает настоящую дальность
    const k = conditionRangeMul() * (DARK_TILES.has(cellKey(cell[0], cell[1])) ? CONFIG.darkness.rangeMul : 1);
    const cfg = k === 1 ? plain : { ...plain, range: plain.range * k, beamLengthPx: plain.beamLengthPx * k };
    if (cfg.targeting === 'beam') {
      // Луч: вместо круга радиуса — пунктир по лучшему направлению (так башня встанет, если не поворачивать)
      const angle = aimAngle(defaultAim(cfg, center.x, center.y));
      drawAimLine(this.ghostAim, beamReach(center.x, center.y, angle, cfg.beamLengthPx), 0.8);
      this.ghostAim.setRotation(angle);
      this.ghostBarrel.setRotation(angle);
    } else if (cfg.targeting !== 'drip') {
      // Капельница бьёт в любой точке карты — круга нет
      this.ghostRange.fillStyle(COLORS.ghost, 0.1).fillCircle(0, 0, cfg.range);
      this.ghostRange.lineStyle(2.5, COLORS.ghostEdge, 1).strokeCircle(0, 0, cfg.range);
    }
    this.ghostCell.clear();
    if (hasLook(this)) {
      this.ghostCell.lineStyle(8, COLORS.ghostEdge, 0.2).strokeCircle(0, 0, 36).lineStyle(2.5, COLORS.ghostEdge, 1).strokeCircle(0, 0, 36);
      return;
    }
    this.ghostCell.fillStyle(COLORS.ghost, 0.25).fillRoundedRect(-half, -half, half * 2, half * 2, 10);
    this.ghostCell.lineStyle(3, COLORS.ghostEdge, 1).strokeRoundedRect(-half, -half, half * 2, half * 2, 10);
  }

  private buildGhost(): void {
    this.ghostRange = this.add.graphics();
    this.ghostAim = this.add.graphics();
    this.ghostCell = this.add.graphics();
    this.ghostArt = this.add.container(0, 0).setAlpha(0.65);
    this.ghostBarrel = createTowerArt(this, this.ghostArt);
    this.ghost = this.add.container(0, 0, [this.ghostRange, this.ghostAim, this.ghostCell, this.ghostArt]).setVisible(false);
    this.ghostLayer.add(this.ghost);
  }

  /** «Призрак» рисуется как выбранная башня. */
  private setGhostArt(id: TowerId): void {
    this.ghostArt.removeAll(true);
    this.ghostBarrel = createTowerArt(this, this.ghostArt, id);
  }

  /** Скорость игры из прошлой партии (браузер запоминает выбор игрока); без хранилища — обычная. */
  private loadSpeed(): number {
    try {
      const saved = Number(window.localStorage.getItem('pvb.speed'));
      if (CONFIG.ui.speeds.includes(saved)) return saved;
    } catch {
      /* хранилище недоступно (приватное окно и т. п.) — играем на обычной скорости */
    }
    return CONFIG.ui.speeds[0];
  }

  /** Кнопка скорости: ×1 → ×2 → ×3 → ×1 …; выбор запоминается. */
  private cycleSpeed(): void {
    if (this.state !== 'playing' || isPortraitPhone()) return;
    const speeds = CONFIG.ui.speeds;
    this.userSpeed = speeds[(Math.max(0, speeds.indexOf(this.userSpeed)) + 1) % speeds.length];
    this.panel.setSpeed(this.userSpeed);
    sfx.speed();
    try {
      window.localStorage.setItem('pvb.speed', String(this.userSpeed));
    } catch {
      /* не страшно: просто не запомнится */
    }
  }

  /**
   * Клавиши на компьютере (этап 8, п. 2; решение владельца 20 ноября 2026, сообщение 1, п. 6): Пробел — пауза и продолжение (как кнопка паузы), F — следующая скорость по кругу (как кнопка скорости),
   * Esc — закрыть открытое окно (окно «Настройки», карточку башни, окно паузы). Только в бою (обработчик — у сцены боя и снимается вместе с ней); в бою текстовых подсказок нет — список клавиш в окне «Настройки».
   * Клавиши — по месту на клавиатуре (`code`), поэтому F работает и в русской раскладке; удержание клавиши (автоповтор) не переключает много раз.
   * Слушатель — событие страницы `keydown`, а не клавиатура Phaser: Phaser копит события до конца кадра и при каждом новом событии перебирает очередь заново, поэтому при редких кадрах
   * (медленное устройство) два нажатия F между кадрами давали лишний шаг скорости (полный smoke 21 ноября 2026: ×3 → ×5 → ×5 → ×1 вместо ×2 → ×3 → ×5 → ×1). Одно событие — одно действие.
   */
  private bindKeys(): void {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat || !this.scene.isActive()) return;
      // Пробел не прокручивает страницу
      if (event.code === 'Space') event.preventDefault();
      this.onKey(event.code);
    };
    window.addEventListener('keydown', onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKeyDown));
  }

  private onKey(code: string): void {
    if (gameHeld()) return; // открыта реклама: касания до игры не доходят, а клавиши доходят
    if (code === 'Space') {
      if (this.state === 'playing' || (this.state === 'paused' && performance.now() >= this.resumeAllowedAt)) this.togglePause();
    } else if (code === 'KeyF') {
      this.cycleSpeed();
    } else if (code === 'Escape') {
      if (this.state === 'paused' && this.settingsWindow) {
        this.settingsWindow.close();
      } else if (this.state === 'paused') {
        if (performance.now() >= this.resumeAllowedAt) this.togglePause();
      } else if (this.state === 'playing' && this.panel.cardVisible) {
        this.deselectTower();
      }
    }
  }

  /** Кнопка «Начать волну»: пропускает ожидание до волны, за каждую пропущенную секунду — монеты. */
  private startWaveNow(): void {
    if (this.state !== 'playing' || isPortraitPhone()) return;
    if (this.phase !== 'countdown' && this.phase !== 'pause') return;
    this.coins += this.skipBonus();
    this.panel.setCoins(this.coins);
    this.phaseTimer = 0;
  }

  /** Сколько монет даст досрочный вызов волны прямо сейчас. */
  private skipBonus(): number {
    return Math.max(0, Math.floor(this.phaseTimer * CONFIG.waves.skipBonusPerSec));
  }

  /** Любое касание экрана: на паузе — продолжить, на плашке — закрыть её. После конца уровня тап по экрану ничего не делает: заново — только кнопкой. */
  private onScreenTap(pointer?: Phaser.Input.Pointer): void {
    if (isPortraitPhone()) return;
    this.rig.landSoon(FLIGHT.hurryMs);
    const now = performance.now();
    // Тап по кнопке меню паузы игру сам не возобновляет (кнопка делает своё дело; «Продолжить» возобновляет сама)
    // окно «Настройки» поверх паузы: нажатия забирает оно само (тап мимо его кнопок игру не продолжает)
    if (this.settingsWindow) return;
    for (const b of [this.pauseResumeButton, this.pauseMenuButton, this.pauseAlmanacButton, this.pauseSettingsButton, this.pauseRestartButton]) {
      if (this.state === 'paused' && b && pointer && Math.abs(pointer.x - b.x) <= b.w / 2 && Math.abs(pointer.y - b.y) <= b.h / 2) return;
    }
    if (this.state === 'paused' && now >= this.resumeAllowedAt) this.togglePause();
  }

  /** «Альманах» с паузы: экран альманаха ложится поверх приостановленной партии, «Назад» возвращает на паузу. */
  private openAlmanac(): void {
    if (this.state !== 'paused' || performance.now() < this.resumeAllowedAt) return;
    leaveOnce(this, () => {
      this.scene.launch('Almanac', { from: 'game' });
      this.scene.pause();
    });
  }

  /**
   * «В меню» с паузы (решение владельца 20 октября 2026, сообщение 2, п. 1.1–1.2): после хотя бы одной пройденной волны — попытка без экрана конца уровня: очки ДНК только за пройденные волны
   * (нижней границы нет), лучшая волна уровня, строка итога с пометкой выхода в журнал, счётчик попыток +1; звёзд нет. Без пройденных волн — не попытка: ни ДНК, ни строки, ни счётчика.
   */
  private leaveToMenu(): void {
    if (this.state !== 'paused' || performance.now() < this.resumeAllowedAt) return;
    leaveOnce(this, () => this.closeRun());
  }

  /** Попытка закончена выходом «В меню». */
  private closeRun(): void {
    // волна засчитана, если она вся вышла и поле пустое — пауза между волнами (находка аудита MASTER-0001, решение владельца 28 октября 2026, сообщение 1, п. 7.1)
    const cleared = Math.max(0, this.phase === 'pause' && this.bacteria.length === 0 ? this.waveIdx : this.waveIdx - 1);
    const settled = takeSettled(); // часть попытки уже засчитала другая вкладка (src/unfinished.ts)
    if (!this.dnaAwarded && cleared >= 1) {
      this.dnaAwarded = true;
      this.dnaReplay = isLevelBeaten(currentLevel());
      this.dnaGained = awardDna(this.dnaInput(cleared, false), settled?.dna ?? 0);
      this.stars = 0;
      this.starDna = recordResult(currentLevel(), cleared, 0).starDna;
      this.attemptText = this.buildAttemptLine(false, true, settled);
      this.closeAttempt(settled);
    }
    endUnfinished();
    if (QA_MODE) qaLog(this, 'menuExit', { cleared, dna: this.dnaAwarded ? this.dnaGained : 0, attempt: this.dnaAwarded });
    this.scene.start('Menu');
  }

  /**
   * Строка итога попытки (src/attempt.ts): номер попытки — до записи этой, покупки — с конца прошлой; `exit` — выход в меню с паузы (пометка вместо «гибель»).
   * `settled` — часть попытки, засчитанная другой вкладкой: номер попытки — её, очки ДНК — за всю попытку (засчитанные + начисленные сейчас).
   */
  private buildAttemptLine(won: boolean, exit: boolean, settled: SettledPart | null = null): string {
    const level = currentLevel();
    return attemptLine({ ...this.attemptRecord(won, exit, this.waveIdx), attempt: settled?.attempt ?? attemptNumber(level), dna: (settled?.dna ?? 0) + this.dnaGained + this.starDna, bought: boughtSinceLast() });
  }

  /** Запись попытки в журнал: обычно — счётчик попыток +1 и новая строка; попытку уже засчитала другая вкладка — её строка «не завершена» заменяется итоговой, счётчик не растёт. */
  private closeAttempt(settled: SettledPart | null): void {
    if (settled) replaceAttempt(settled.line, this.attemptText);
    else finishAttempt(currentLevel(), this.attemptText);
  }

  /** Поля строки итога, которые знает партия (номер попытки, очки ДНК и покупки добавляет тот, кто записывает попытку); `wave` — волна гибели или выхода, у прерванной попытки — пройдено волн. */
  private attemptRecord(won: boolean, exit: boolean, wave: number): Omit<AttemptRecord, 'dna' | 'attempt' | 'bought'> {
    const level = currentLevel();
    const waves: [number, number | null][] = [];
    for (let w = 10; w <= this.waveTotal(); w += 10) waves.push([w, this.coinsAtWave.get(w) ?? null]);
    return {
      level,
      won,
      exit,
      wave,
      waveTotal: this.waveTotal(),
      stars: this.stars,
      livesLeft: this.lives,
      livesMax: this.maxLives(),
      speedSec: this.speedSec,
      elapsedSec: this.elapsed,
      towers: this.towers.map((tower) => ({ id: tower.id, level: tower.level })),
      merges: this.merges,
      mutations: this.mutationsPicked,
      builds: this.builds,
      sells: this.sells,
      coinsAtWave: waves,
      entry: this.entryLevels,
    };
  }

  /**
   * Запись прерванной попытки (раздел 2.2 плана этапа 9): на границе волны — «не завершена, пройдено N волн» (волна засчитана, как у «В меню»: вся вышла и поле пустое — пауза между волнами,
   * или началась следующая); пока партия идёт или стоит на паузе — отметка, что вкладка жива. Попытка уже засчитана (`dnaAwarded`) — записи нет.
   */
  private trackUnfinished(): void {
    if (this.dnaAwarded) return;
    const cleared = Math.max(0, this.phase === 'pause' && this.bacteria.length === 0 ? this.waveIdx : this.waveIdx - 1);
    if (cleared > this.unfinishedWaves) {
      this.unfinishedWaves = cleared;
      this.spendAdStart();
      this.openCapsules(cleared);
      writeUnfinished(currentLevel(), cleared, this.attemptRecord(false, false, cleared), this.capsuleDna);
      if (QA_MODE) qaLog(this, 'unfinished', { waves: cleared });
    } else keepUnfinishedAlive();
  }

  /** Прибавка за рекламу потрачена: пройдена первая волна или попытка закончена. До этого «Заново» и обновление страницы её возвращают. */
  private spendAdStart(): void {
    if (this.adStartCoins <= 0 || this.adCoinsSpent) return;
    this.adCoinsSpent = true;
    spendAdCoins();
  }

  /** Итог партии для очков ДНК: пройдено волн, победа, повтор пройденного уровня, остаток монет, побеждённые боссы, «без потерь». */
  private dnaInput(cleared: number, won: boolean): DnaInput {
    const lost = Math.max(0, this.maxLives() - this.lives) + this.lifePool + this.shieldAbsorbed;
    return {
      level: currentLevel(),
      waves: cleared,
      won,
      replay: isLevelBeaten(currentLevel()),
      coinsLeft: Math.floor(this.coins),
      bossBits: this.bossBits,
      flawless: won && lost <= 1e-9,
      hasBoss: Boolean(this.params.plan?.waves.some((w) => w.boss)),
      capsule: this.capsuleDna,
    };
  }

  /**
   * Пауза по событию площадки `game_api_pause` (реклама, смена вкладки): ставит идущую партию на паузу и запоминает, что паузу поставила площадка. Паузу игрока кнопкой площадка не меняет.
   * Ставится и в портретной ориентации: телефон повернули во время рекламы — партия стоит до `game_api_resume` (находка аудита MASTER-0002, сообщение 1 от 28 октября 2026, п. 7.1).
   */
  pauseByPlatform(): void {
    if (this.state !== 'playing') return;
    this.togglePause(true);
    this.pausedByPlatform = (this.state as State) === 'paused';
  }

  /** Событие площадки `game_api_resume` (п. 1.3 требований): снимает паузу, которую поставила площадка; пауза, поставленная игроком кнопкой, остаётся. */
  resumeByPlatform(): void {
    if (this.pausedByPlatform && this.state === 'paused') this.togglePause(true);
    this.pausedByPlatform = false;
  }

  /** `platform` — пауза и снятие по событию площадки: работают и в портретной ориентации (кнопки игрока в портрете не действуют). */
  private togglePause(platform = false): void {
    if (!platform && isPortraitPhone()) return;
    if (this.state === 'playing') {
      gameplay(false);
      if (!platform) sfx.pause(true);
      music.duck(true);
      this.state = 'paused';
      this.resumeAllowedAt = performance.now() + 250;
      this.ghost.setVisible(false);
      // Особое условие уровня — строкой под его названием: в бою от условия виден только значок, а кнопка «Следующий уровень» ведёт в бой мимо карточки уровня
      const cond = activeCondition();
      this.showOverlay(t('paused'), `${t(`levelName${currentLevel()}` as TextKey)} · ${t('levelLabel', { n: currentLevel() })}`, cond ? [{ row: 0, text: conditionText(cond) }] : []);
      // Меню паузы: «Продолжить» по центру, ниже два ряда по 76 px — «Альманах» и «Настройки» (на месте прежней кнопки «Звук»), затем «Заново» и «В меню»; тап по свободному месту экрана тоже продолжает игру
      const top = H / 2 + (cond ? WINDOW.pauseShift : 0);
      this.pauseResumeButton = this.addEndButton(W / 2, top + 20, 320, 76, t('resumeBtn'), 'go', () => {
        if (performance.now() >= this.resumeAllowedAt) this.togglePause();
      });
      this.pauseAlmanacButton = this.addEndButton(W / 2 - 180, top + 110, 320, 76, t('almanacBtn'), 'calm', () => this.openAlmanac());
      this.pauseSettingsButton = this.addEndButton(W / 2 + 180, top + 110, 320, 76, t('settingsTitle'), 'calm', () => this.openSettings(), 30);
      this.pauseRestartButton = this.addEndButton(W / 2 - 180, top + 200, 320, 76, t('restart'), 'calm', () => {
        if (performance.now() >= this.resumeAllowedAt) leaveOnce(this, () => this.scene.restart());
      });
      this.pauseMenuButton = this.addEndButton(W / 2 + 180, top + 200, 320, 76, t('toMenu'), 'calm', () => this.leaveToMenu());
    } else if (this.state === 'paused') {
      // Пробел на паузе продолжает игру и при открытом окне «Настройки»: окно закрывается вместе с паузой
      this.settingsWindow?.close(false);
      this.settingsWindow = null;
      gameplay(true);
      if (!platform) sfx.pause(false);
      music.duck(false);
      this.pausedByPlatform = false;
      this.state = 'playing';
      this.resumeFrame = this.game.loop.frame;
      this.overlay?.destroy();
      this.overlay = null;
      this.pauseResumeButton = null;
      this.pauseMenuButton = null;
      this.pauseAlmanacButton = null;
      this.pauseSettingsButton = null;
      this.pauseRestartButton = null;
    }
  }

  /** «Настройки» с паузы (этап 8): окно поверх меню паузы; «Закрыть» и Esc возвращают на паузу, Пробел продолжает игру. */
  private openSettings(): void {
    if (this.state !== 'paused' || performance.now() < this.resumeAllowedAt || this.settingsWindow) return;
    this.settingsWindow = new SettingsWindow(this, 300, () => {
      this.settingsWindow = null;
    });
  }

  // ---------------------------------------------------------------- плашки с описанием (игра на паузе)

  // ---------------------------------------------------------------- стресс-сценарий (замер скорости)




  /** В начале уровня: пауза перед 1-й волной длиннее, если в ней выходит незнакомый вид. Уведомление «Открыта башня» — на экране «Улучшения» при покупке узла (конфликт 3 документа дизайна, принят владельцем). */
  private announceStart(): void {
    this.extendPauseForNewKinds(0);
    this.announceBoss(0);
  }

  // ---------------------------------------------------------------- «Лихорадка» и полоса босса

  /** Кнопка «Лихорадки» (узел древа куплен): круг в правом верхнем углу окна карты; тап включает умение, если оно готово. */
  private buildFeverButton(): void {
    this.feverGfx = this.add.graphics().setDepth(98);
    this.feverText = this.add.text(FEVER_BTN.x, FEVER_BTN.y + 1, '', this.textStyle(fs(20, 24))).setOrigin(0.5).setDepth(98.5);
    this.add
      .zone(FEVER_BTN.x, FEVER_BTN.y, FEVER_BTN.r * 2 + 8, FEVER_BTN.r * 2 + 8)
      .setDepth(98.6)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.useFever());
    this.refreshFeverButton();
  }

  /** Включить «Лихорадку»: все башни стреляют вдвое чаще `durationSec`, перезарядка `rechargeSec` (отсчёт с начала действия). */
  private useFever(): void {
    if (this.state !== 'playing' || isPortraitPhone() || !feverOwned() || this.feverWait > 0) return;
    const f = CONFIG.abilities.fever;
    this.feverLeft = f.durationSec;
    this.feverWait = f.rechargeSec;
    this.feverUses++;
    sfx.mutation();
    if (QA_MODE) qaLog(this, 'fever', { uses: this.feverUses });
  }

  private updateFever(dt: number): void {
    if (this.feverLeft > 0) this.feverLeft = Math.max(0, this.feverLeft - dt);
    if (this.feverWait > 0) this.feverWait = Math.max(0, this.feverWait - dt);
  }

  /** Кнопка «Лихорадки»: готова — яркий круг со значком; действует — оранжевое кольцо и оставшиеся секунды; перезаряжается — тёмный круг, сектор готовности и секунды. */
  private refreshFeverButton(): void {
    const g = this.feverGfx;
    if (!g || !this.feverText) return;
    const f = CONFIG.abilities.fever;
    const state = this.feverLeft > 0 ? 'on' : this.feverWait > 0 ? 'wait' : 'ready';
    const sec = state === 'on' ? Math.ceil(this.feverLeft) : state === 'wait' ? Math.ceil(this.feverWait) : 0;
    const key = `${state}|${sec}`;
    if (key === this.feverKey) return;
    this.feverKey = key;
    const { x, y, r } = FEVER_BTN;
    g.clear();
    g.fillStyle(state === 'wait' ? GLASS.card : 0x8a2a1a, 1).fillCircle(x, y, r);
    if (state === 'wait') {
      const done = 1 - this.feverWait / f.rechargeSec;
      g.fillStyle(0x8a2a1a, 0.8).slice(x, y, r, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2, false).fillPath();
    }
    g.lineStyle(5, state === 'on' ? COLORS.gold : state === 'ready' ? 0xff8a3a : GLASS.bronze, 1).strokeCircle(x, y, r);
    // Значок — термометр (рисуется кодом)
    if (state === 'ready') {
      g.fillStyle(0xffffff, 1).fillRoundedRect(x - 5, y - 22, 10, 30, 5).fillCircle(x, y + 12, 9);
      g.fillStyle(0xff3a2a, 1).fillRect(x - 2, y - 8, 4, 18).fillCircle(x, y + 12, 6);
    }
    this.feverText.setText(state === 'ready' ? '' : String(sec));
  }

  /** Полоса прочности босса вверху окна карты: имя, заливка по доле прочности и отметки фаз; без босса на поле — скрыта. */
  private refreshBossBar(): void {
    const boss = this.bacteria.find((b) => b.boss && b.hp > 0);
    if (!boss || !boss.boss) {
      if (this.bossBarKey !== '') {
        this.bossBarKey = '';
        this.bossBarGfx.setVisible(false);
        this.bossBarText.setVisible(false);
        this.panel.setToastBelow(null);
      }
      return;
    }
    const share = Math.max(0, boss.hp / boss.maxHp);
    const key = `${boss.id}|${Math.round(share * 300)}|${boss.shielded}`;
    if (key === this.bossBarKey) return;
    this.bossBarKey = key;
    const { x, y, w, h } = BOSS_BAR;
    const g = this.bossBarGfx.setVisible(true);
    g.clear();
    const marks = [...(boss.boss.burstAt ? [boss.boss.burstAt] : []), ...(boss.boss.phases ?? []).map((p) => p.below)];
    if (this.stage) {
      drawBossBar(g, x, y, w, h, share, boss.shielded ? COLORS.iceEdge : (bugGlow(this, boss.kind, boss.bossId) ?? boss.boss.color), marks);
    } else {
      g.fillStyle(0x000000, 0.65).fillRoundedRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 6);
      g.fillStyle(boss.shielded ? COLORS.iceEdge : boss.boss.color, 1).fillRect(x - w / 2, y - h / 2, w * share, h);
      g.lineStyle(2, GLASS.gold, 1).strokeRect(x - w / 2, y - h / 2, w, h);
      g.lineStyle(3, 0xffffff, 1);
      for (const m of marks) g.lineBetween(x - w / 2 + w * m, y - h / 2 - 4, x - w / 2 + w * m, y + h / 2 + 4);
    }
    const id = boss.bossId!;
    this.bossBarText.setText(t(`boss${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey)).setVisible(true);
    // сообщение о неудачном действии встаёт под полосу (этап 8, п. 9)
    this.panel.setToastBelow(this.bossBarRect().y + this.bossBarRect().h / 2);
  }

  /** Полоса босса на экране вместе с именем над ней: центр и размер (для сообщения под ней и для проверок). */
  private bossBarRect(): { visible: boolean; x: number; y: number; w: number; h: number } {
    const { x, y, w, h } = BOSS_BAR;
    const visible = this.bossBarGfx?.visible ?? false;
    const top = Math.min(y - h / 2 - 3, y - h / 2 - 2 - (this.bossBarText?.height ?? 0));
    const bottom = y + h / 2 + 4; // рамка и отметки фаз выступают на 3–4 px
    const width = Math.max(w + 6, this.bossBarText?.width ?? 0);
    return { visible, x, y: (top + bottom) / 2, w: width, h: bottom - top };
  }

  /** Перед волной с номером `index` (с нуля): если в ней выходит тип бактерий, который игрок ещё не встречал, пауза перед ней длиннее (уведомления о типе нет). */
  private extendPauseForNewKinds(index: number): void {
    if (index >= this.waveTotal()) return;
    const fresh = this.waveKinds(index).some((kind) => !wasMet(`b:${kind}`));
    if (fresh) this.phaseTimer += CONFIG.waves.newTypePauseSec;
  }

  // ---------------------------------------------------------------- конец уровня

  private endGame(won: boolean): void {
    this.state = won ? 'won' : 'lost';
    gameplay(false);
    this.spendAdStart();
    const settled = takeSettled(); // часть попытки уже засчитала другая вкладка (src/unfinished.ts): ДНК — только сверх засчитанного, попытка не прибавляется
    endUnfinished(); // попытка закончилась: записи «не завершена» больше нет
    this.restartAllowedAt = Infinity; // отсчёт — со следующего кадра, когда экран конца уже виден (`update`): на медленном телефоне его первый кадр длится долго
    this.ghost.setVisible(false);
    this.panel.clearToasts(); // уведомление (например, «Новая бактерия») гаснет, когда показывается экран победы или проигрыша
    // Снаряды в полёте не должны «зависать» под экраном конца уровня
    for (const projectile of this.projectiles) projectile.destroy();
    for (const shot of this.blanks) shot.destroy();
    this.projectiles = [];
    this.blanks = [];
    for (const shot of this.groundShots) shot.destroy();
    this.groundShots = [];
    this.bursts = [];
    this.chains = [];
    this.deselectTower();
    // Какая башня стояла на поле больше всех — на экране «Улучшения» её ветка получает метку «рекомендуем»
    const built: Record<string, number> = {};
    for (const tower of this.towers) built[tower.id] = (built[tower.id] ?? 0) + 2 ** (tower.level - 1);
    setLastBuilt(built);
    if (won) sfx.win();
    else sfx.lose();
    // Очки ДНК за партию начисляются один раз: за каждую пройденную волну (при проигрыше — без текущей), добавка за победу и перевод остатка монет (только при победе)
    if (!this.dnaAwarded) {
      this.dnaAwarded = true;
      const cleared = won ? this.waveTotal() : Math.max(0, this.waveIdx - 1);
      this.dnaReplay = isLevelBeaten(currentLevel());
      const coinsLeft = Math.floor(this.coins);
      const input = this.dnaInput(cleared, won);
      const paid = settled?.dna ?? 0;
      const fullParts = dnaParts(input);
      // на экране конца — то, что начислено сейчас: засчитанное раньше вычитается из очков за волны
      const parts = paid > 0 ? { ...fullParts, waves: Math.max(0, fullParts.waves - paid) } : fullParts;
      this.dnaGained = awardDna(input, paid);
      // Звёзды по потерянным жизням (docs/stage-5-plan.md, раздел 4) и лучшая волна уровня; за новые звёзды — очки ДНК
      // Потеря = целые списанные жизни + накопленный дробной остаток (рой отнимает по 0,25) + погашенное щитом: дробные потери учитываются как есть (config.ts, levels.stars)
      this.stars = won ? starsForLoss(Math.max(0, this.maxLives() - this.lives) + this.lifePool + this.shieldAbsorbed) : 0;
      this.starDna = recordResult(currentLevel(), cleared, this.stars).starDna;
      this.dnaParts = { ...parts, stars: this.starDna };
      this.coinsLeft = coinsLeft;
      // Строка итога попытки: номер попытки — до записи этой, покупки — с конца прошлой; после записи счётчик попыток уровня +1, строка — в журнал меню
      this.attemptText = this.buildAttemptLine(won, false, settled);
      this.closeAttempt(settled);
    }
    // Экран конца уровня: итог, из чего он сложился (волны + победа + звёзды; нулевые слагаемые, кроме волн, не показываются), монеты отдельной строкой (только после победы), пометка пройденного уровня
    const pieces = [t('dnaPartWaves', { n: this.dnaParts.waves })];
    if (this.dnaParts.win > 0) pieces.push(t('dnaPartWin', { n: this.dnaParts.win }));
    if (this.dnaParts.bosses > 0) pieces.push(t('dnaPartBosses', { n: this.dnaParts.bosses }));
    if (this.dnaParts.flawless > 0) pieces.push(t('dnaPartFlawless', { n: this.dnaParts.flawless }));
    if (this.dnaParts.capsule > 0) pieces.push(t('dnaPartCapsule', { n: this.dnaParts.capsule }));
    if (this.dnaParts.stars > 0) pieces.push(t('dnaPartStars', { n: this.dnaParts.stars }));
    // итог — фактически начисленное (на пределе счёта ДНК начисление меньше суммы частей: `underCap` в meta.ts), а не сумма частей (отзыв эксперта, решение владельца 4 ноября 2026, сообщение 2, п. 2.1)
    const total = this.dnaGained + this.dnaParts.stars;
    const rows: { row: number; text: string }[] = [
      { row: 0, text: t('dnaTotal', { sum: total, total: metaDna() }) },
      { row: 1, text: pieces.join(' + ') },
    ];
    // Строка про остаток монет — только при ненулевой добавке (решение владельца 15 октября 2026: «остаток монет 47 → +0 очков ДНК» ничего не говорит)
    if (won && this.dnaParts.coins > 0) rows.push({ row: 2, text: t('dnaCoinsLine', { coins: this.coinsLeft, n: this.dnaParts.coins }) });
    else {
      const leak = this.leakLine();
      if (leak) rows.push({ row: 2, text: leak });
    }
    // До ближайшего крупного узла древа (башня, умение, ключевой узел) — сколько очков не хватает (документ дизайна, раздел 6.1); на повторе — пометка повтора
    const need = nextBigNode();
    this.needLine = need ? t('dnaNeed', { name: t(`upg${need.id.charAt(0).toUpperCase()}${need.id.slice(1)}` as TextKey), n: need.need }) : '';
    if (this.dnaReplay) rows.push({ row: 3, text: t('dnaReplayNote', { k: Math.round(CONFIG.meta.dna.replayFactor * 100) }) });
    else if (this.needLine) rows.push({ row: 3, text: this.needLine });
    this.endDnaLines = rows.map((r) => r.text);
    // начисление ДНК — «тики» после звука победы или проигрыша (план звука 4 декабря 2026, п. 2)
    if (total > 0) sfx.dnaGain(won ? 650 : 700);
    music.duck(true);
    music.setBoss(false);
    // фразы проигрыша идут по кругу по всем попыткам игрока: два проигрыша подряд, даже на разных уровнях, фразу не повторяют
    const joke = t(won ? WIN_JOKES[(currentLevel() + attemptNumber(currentLevel())) % WIN_JOKES.length] : LOSE_JOKES[totalAttempts() % LOSE_JOKES.length]);
    this.showOverlay(won ? t('victory') : t('gameOver'), t('killed', { n: this.kills, joke }), rows, won ? this.stars : null);
    this.addEndButtons(won);
  }

  /** Строка проигрыша: кто отнял больше всего жизней, порода или босс под своим именем; null — жизни никто не отнял. Советов, чем бить, нет: механики игрок изучает в альманахе. */
  private leakLine(): string | null {
    const cap = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1);
    const all = [
      ...KINDS.map((id) => ({ key: `bacName${cap(id)}`, n: this.livesLostByKind[id] ?? 0 })),
      ...(Object.entries(this.livesLostByBoss) as [BossId, number][]).map(([id, n]) => ({ key: `boss${cap(id)}`, n })),
    ];
    const top = all.reduce((best, x) => (x.n > best.n ? x : best));
    if (top.n <= 0) return null;
    // дробные потери (рой отнимает по 0,25) — точно, до двух знаков (находка аудита MASTER-0103, решение владельца 28 октября 2026, сообщение 2, п. 5)
    return t('loseLeakOnly', { kind: t(top.key as TextKey), n: num(Math.round(top.n * 100) / 100) });
  }

  /**
   * Кнопки экрана конца уровня: красная — главный следующий шаг, рядом «Улучшения» (экран трат очков ДНК). После проигрыша главная «Заново» (перезапуск только ею: тап мимо кнопки уровень
   * не перезапускает), после победы — «Следующий уровень», а «Заново» уходит во второй ряд, к «В меню». Следующего уровня нет — главная снова «Заново».
   */
  private addEndButtons(won: boolean): void {
    const w = 320;
    const h = 76;
    const y = H / 2 + 200;
    const y2 = y + h + 14;
    const hasNext = won && currentLevel() < CONFIG.levels.count && isLevelOpen(currentLevel() + 1);
    // «Заново» и «В меню» — после полноэкранной рекламы, если она есть (раздел 2.4 плана этапа 9: только здесь, во время попытки — никогда)
    const restart = this.addEndButton(W / 2 - 180, hasNext ? y2 : y, w, h, t('restart'), hasNext ? 'calm' : 'go', () => {
      if (performance.now() >= this.restartAllowedAt) this.leaveAfterAd(() => this.scene.restart());
    });
    const upgrades = this.addEndButton(W / 2 + 180, y, w, h, t('upgradesBtn'), 'main', () => {
      // откуда пришли, говорится всегда: без данных Phaser отдаёт прежние, и «Играть» вела на выбор уровня, если в древо хоть раз заходили из меню
      if (performance.now() >= this.restartAllowedAt) leaveOnce(this, () => this.scene.start('Upgrades', { from: 'game' }));
    });
    if (hasNext) {
      this.nextButton = this.addEndButton(W / 2 - 180, y, w, h, t('nextLevel'), 'go', () => {
        if (performance.now() < this.restartAllowedAt) return;
        // прогресс мог измениться в другой вкладке: уровень закрыт — экран выбора уровней (находка аудита MASTER-0063)
        leaveOnce(this, () => (isLevelOpen(currentLevel() + 1) ? this.scene.start('Game', { level: currentLevel() + 1 }) : this.scene.start('Levels')));
      }, 28);
    }
    this.menuButton = this.addEndButton(hasNext ? W / 2 + 180 : W / 2, y2, w, h, t('toMenu'), 'calm', () => {
      if (performance.now() >= this.restartAllowedAt) this.leaveAfterAd(() => this.scene.start('Menu'));
    });
    this.endButton = restart;
    this.upgradesButton = upgrades;
    // «Скопировать итог» — в правом верхнем углу экрана конца уровня; после нажатия надпись сообщает, получилось ли
    if (COPY_ENABLED) {
      const copyW = 340;
      const copy = this.addLabeledButton(W - copyW / 2 - 24, 56, copyW, 60, t('copyAttempt'), 'calm', () => {
        void copyText(this.attemptText).then((ok) => copy.label.active && copy.label.setText(t(ok ? 'copyAttemptDone' : 'copyAttemptFail'))); // экран могли закрыть раньше ответа
      }, 26);
      this.copyButton = copy.rect;
    }
    this.addRewardButton();
  }

  /**
   * Реклама с вознаграждением (раздел 2.1 плана этапа 9): кнопка в левом верхнем углу экрана конца попытки (напротив «Скопировать итог»; кнопки «Заново», «Улучшения»,
   * «Следующий уровень» и «В меню» остаются на местах). Только если есть SDK площадки. Один показ за попытку; награда — монеты на старт следующей попытки, по `onRewarded`.
   */
  private addRewardButton(): void {
    if (!adsAvailable()) return;
    const n = CONFIG.ads.rewardStartCoins;
    const rewardW = 420;
    const button = this.addLabeledButton(rewardW / 2 + 24, 56, rewardW, 60, t('adRewardBtn', { n }), 'main', () => {
      if (this.adReward !== 'idle' || this.adLeaving || performance.now() < this.restartAllowedAt) return;
      this.adReward = 'busy';
      const show = (result: RewardedResult): void => {
        if (QA_MODE) qaLog(this, 'adRewarded', { result, coins: result === 'rewarded' ? n : 0 });
        // экран конца уже закрыт (кнопка новой попытки — своя) или награда получена раньше, чем закрылась реклама
        if (!button.label.active || this.adReward === 'rewarded') return;
        this.adReward = result;
        button.label.setText(t(result === 'rewarded' ? 'adRewardDone' : result === 'closed' ? 'adRewardNone' : 'adRewardFail', { n }));
        fitText(button.label, rewardW - 24);
        button.label.setAlpha(0.75);
      };
      // монеты — в миг, когда площадка подтвердила просмотр: реклама могла открыться с опозданием, а страницу могут обновить, не закрыв её
      void showRewardedAd(() => {
        grantAdCoins(n);
        show('rewarded');
      }).then((result) => {
        if (result !== 'rewarded') show(result);
      });
    }, 26);
    fitText(button.label, rewardW - 24);
    this.rewardButton = button.rect;
  }

  /** Уход с экрана конца попытки по «Заново» или «В меню»: сначала полноэкранная реклама (если есть SDK и в этой попытке не смотрели рекламу с вознаграждением), затем переход. */
  private leaveAfterAd(go: () => void): void {
    if (this.adLeaving || this.adReward === 'busy') return;
    // реклама с вознаграждением уже показана на этом экране (с наградой или без) — полноэкранной нет; не показалась (`error`) — полноэкранная может быть
    if (!adsAvailable() || this.adReward === 'rewarded' || this.adReward === 'closed') {
      leaveOnce(this, go);
      return;
    }
    this.adLeaving = true;
    if (QA_MODE) qaLog(this, 'adFullscreen', {});
    // пока ждали рекламу, игрок мог уйти в «Улучшения» и даже начать новую партию: тогда прежний переход отменён
    const { run } = this;
    void showFullscreenAd().then(() => {
      if (run === this.run) leaveOnce(this, go);
    });
  }

  private addEndButton(x: number, y: number, w: number, h: number, label: string, tone: Tone, onTap: () => void, fontSize = 34): { x: number; y: number; w: number; h: number } {
    return this.addLabeledButton(x, y, w, h, label, tone, onTap, fontSize).rect;
  }

  /** Кнопка затемнения вместе с её надписью (надпись нужна кнопкам, что меняют подпись по тапу, — «Звук: вкл / выкл»). */
  private addLabeledButton(x: number, y: number, w: number, h: number, label: string, tone: Tone, onTap: () => void, fontSize = 34): { rect: { x: number; y: number; w: number; h: number }; label: Phaser.GameObjects.Text } {
    const plate = buttonImage(this, { x, y, w, h }, tone);
    const text = this.add.text(x, y, label, this.textStyle(fontSize)).setOrigin(0.5);
    // Нажатие кнопки затемнения дальше сцены не идёт: ни жесты карты, ни «тап по экрану продолжает игру» его не получают (решение владельца 20 октября 2026, сообщение 2, п. 1.3)
    const zone = this.add
      .zone(x, y, w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        sfx.uiTap();
        onTap();
      });
    this.overlay?.add([plate, text, zone]);
    return { rect: { x, y, w, h }, label: text };
  }

  /**
   * Окно паузы и конца попытки: затемнение, пластина в раме, на её верхнем крае — эмблема уровня (орган и путь пройденных волн), после победы под ней звёзды; ниже заголовок,
   * вторая строка и (конец попытки) до четырёх строк очков ДНК: итог, из чего сложился, монеты, пометка пройденного уровня.
   */
  private showOverlay(title: string, line2: string, extra: { row: number; text: string }[] = [], stars: number | null = null): void {
    const paused = this.state === 'paused';
    const withCondition = paused && extra.length > 0;
    const { w, bottom: low } = paused ? WINDOW.pause : WINDOW.end;
    const edge = low + (withCondition ? WINDOW.pauseShift : 0);
    const waves = this.waveTotal();
    const cleared = this.state === 'won' ? waves : Math.max(0, this.waveIdx - 1);
    const size = WINDOW.crest * 2;
    const key = 'overlay-crest';
    const crest = this.textures.exists(key) ? (this.textures.get(key) as Phaser.Textures.CanvasTexture) : sceneCanvas(this, key, size, size);
    const c = crest.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.translate(WINDOW.crest, WINDOW.crest);
    paintCrest(c, WINDOW.seal, { organ: organOf(currentLevel()), closed: false, waves, cleared }, stars);
    crest.refresh();
    const [titleY, line2Y, ...rowY] = withCondition ? WINDOW.pauseLines : stars === null ? WINDOW.lines : WINDOW.starLines;
    const head = this.add.text(W / 2, titleY, title, this.textStyle(58, COLOR.gold)).setOrigin(0.5);
    if (this.stage) head.setFontFamily(TITLE_FONT).setFontSize(46);
    const line2Text = this.add.text(W / 2, line2Y, line2, this.textStyle(paused ? 26 : 30, paused ? TEXT_COLORS.soft : TEXT_COLORS.main)).setOrigin(0.5);
    fitText(line2Text, w - 70);
    const items: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(W / 2, H / 2, W, H, SHADE.color, SHADE.alpha),
      panelImage(this, (W - w) / 2, WINDOW.top, w, edge - WINDOW.top),
      this.add.image(W / 2, WINDOW.top, key),
      ...[-1, 1].map((side) => flourish(this, W / 2 + side * (head.width / 2 + 18), titleY, side)),
      head,
      line2Text,
    ];
    const rows = paused
      ? [{ size: 22, color: TEXT_COLORS.main }]
      : [
          { size: 30, color: COLOR.gold },
          { size: 24, color: TEXT_COLORS.main },
          { size: 24, color: TEXT_COLORS.main },
          { size: fs(20, 22), color: TEXT_COLORS.soft },
        ];
    for (const { row, text } of extra) {
      const r = rows[row];
      const line = this.add.text(W / 2, rowY[row], text, this.textStyle(r.size, r.color)).setOrigin(0.5);
      if (paused) evenWrap(line.setAlign('center'), w - 90);
      else fitText(line, w - 70); // длинная строка (названия бактерий и башен) сжимается, но не мельче 21 px, дальше переносится — не выходит за окно
      items.push(line);
    }
    let bottom = 0;
    let maxWidth = 0;
    for (const item of items) {
      if (!(item instanceof Phaser.GameObjects.Text)) continue;
      bottom = Math.max(bottom, item.y + item.displayHeight / 2);
      maxWidth = Math.max(maxWidth, item.displayWidth);
    }
    this.overlayBox = { bottom, maxWidth };
    this.overlay = this.add.container(0, 0, items).setDepth(200);
  }

  private textStyle(size: number, color: string = TEXT_COLORS.main): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: fontOf(this),
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: TEXT_COLORS.stroke,
      strokeThickness: Math.max(4, Math.round(size / 9)),
      resolution: 2,
    };
  }

  // ---------------------------------------------------------------- интерфейс

  /** Волна и прогресс на панели (обновляется, только когда что-то изменилось). */
  private refreshPanel(): void {
    const next = this.phase === 'countdown' || this.phase === 'pause' ? Math.max(0, this.phaseTimer) : null;
    const progress = this.plannedTotal > 0 ? this.spawned / this.plannedTotal : 0;
    const key = `${Math.max(1, this.waveIdx)}|${next === null ? '-' : Math.ceil(next)}|${Math.round(progress * 200)}`;
    if (key === this.panelKey) return;
    this.panelKey = key;
    this.panel.setWave(Math.max(1, this.waveIdx), this.waveTotal(), progress, next, this.bossNext);
    this.panel.setWaveButton(next !== null, next === null ? 0 : this.skipBonus());
  }

  /** Подсказка «◀ Организм»: показываем, когда организм за краем экрана; мигает, если бактерии осталось до него меньше `ui.dangerDistancePx` по дорожке (по прямой нельзя: на части карт дорожка идёт вдоль организма задолго до выхода). */
  private updateChip(timeSec: number): void {
    const leftEdge = this.rig.cx - VIEW.w / 2 / this.rig.zoom;
    const visible = leftEdge > CONFIG.map.orgW;
    const danger = visible && this.bacteria.some((b) => b.remaining < CONFIG.ui.dangerDistancePx);
    this.panel.setChip(visible, danger, timeSec);
    if (QA_MODE) {
      const key = `${visible}|${danger}`;
      if (key !== this.qaChip) {
        this.qaChip = key;
        qaLog(this, 'chip', { visible, danger, nearest: this.bacteria.length ? Math.min(...this.bacteria.map((b) => b.remaining)) : null });
      }
    }
  }

  // ---------------------------------------------------------------- проверка

  private gameToClient(gx: number, gy: number): { x: number; y: number } {
    const rect = this.game.canvas.getBoundingClientRect();
    return { x: rect.left + (gx / W) * rect.width, y: rect.top + (gy / H) * rect.height };
  }

}
