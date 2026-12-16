/**
 * ============================================================
 *  ВСЕ ПАРАМЕТРЫ БАЛАНСА ИГРЫ «ТАБЛЕТКИ ПРОТИВ БАКТЕРИЙ» (tower defense)
 * ============================================================
 *
 *  Как менять: правьте ТОЛЬКО числа справа от двоеточия, потом сохраните файл.
 *  Если запущено `npm run dev`, игра обновится сама.
 *  Быстро попробовать число, не трогая файл: в режиме `npm run dev` допишите к адресу игры
 *  `?qa&cfg=раздел.параметр:число`, например  http://localhost:5173/?qa&cfg=economy.startCoins:300
 *  (для вложенных параметров — через несколько точек: `?qa&cfg=towers.pill.range:260`).
 *
 *  Единицы измерения:
 *   • «пикселей» — точки игрового мира. Карта 24×19 клеток по 77,25 пикселя (это ≈1854×1468 плюс зона организма слева).
 *     Экран игры всегда 1280×720 (горизонтальный, 16:9); на любом устройстве он просто масштабируется.
 *   • «сек» — секунды, «мс» — миллисекунды (1 сек = 1000 мс).
 *
 *  КАК УСТРОЕНА ИГРА (коротко):
 *   • Бактерии выходят справа и идут по кривым дорожкам к организму (красная линия слева); на каждой
 *     развилке выбирают путь случайно. Дошла — исчезает и отнимает жизнь. Жизни кончились — проигрыш. Все волны отбиты — победа.
 *   • Игрок выбирает башню на панели справа и тапает по свободной клетке. Башня сама стреляет по бактериям.
 *   • За каждую убитую бактерию — монеты; на них покупаются новые башни.
 *   • Карту можно двигать пальцем и приближать (щипок, колесо мыши).
 *
 *  Пока баланс — первое приближение и НЕ замерен ботом (бот под tower defense будет на этапе 3).
 */
import { applyConfigOverrides } from './debug';

/** Как башня бьёт (см. таблицу башен ниже). */
export type Targeting = 'radius' | 'area' | 'puddle' | 'beam' | 'snipe' | 'poison' | 'cone' | 'aura' | 'freeze' | 'trap' | 'antibody' | 'knockback' | 'income' | 'drip' | 'mark' | 'pull';
/** Все типы бактерий (ключи таблицы `types`; нужен для таблицы волн — она описана раньше, чем сам список типов). */
export type KindId = 'coccus' | 'rod' | 'splitter' | 'armored' | 'spore' | 'swarm' | 'runner' | 'healer' | 'slick' | 'regen' | 'commander' | 'brood' | 'giant' | 'leaper' | 'phago' | 'stealth' | 'toxin' | 'mutant' | 'parasite' | 'film' | 'spitter' | 'thief' | 'carrier' | 'ram';
/** Строка таблицы уровней (`levels.specs`): что отличает уровень от уровня 1. Все поля необязательные; подробности — в комментарии к таблице. */
export interface LevelSpec {
  count?: number;
  intro?: Partial<Record<KindId, number>>;
  hpBudget?: [number, number];
  bosses?: Record<number, Partial<Record<KindId, number>>>;
  growth?: { perWave: number; fromWave: number; latePerWave: number; lateFromWave: number };
  rewards?: number[][];
  /** Уровень нового формата (переработка, docs/redesign-2026-10-19.md): волны, время, доход и боссы — из плана; поля выше тогда не читаются. */
  plan?: LevelPlan;
}
/** Босс или мини-босс (docs/redesign-2026-10-19.md, раздел 7): одна особая бактерия; рисуется как вид-основа `base`, крупнее и с кольцом своего цвета. */
export type BossId = 'colony' | 'rodLeader' | 'armadillo' | 'swarmQueen' | 'giantColony' | 'sporeling' | 'shaman' | 'hopper' | 'sporeMother' | 'silencer' | 'tartar' | 'shadow' | 'caries' | 'hardy' | 'mortar' | 'otitis' | 'general' | 'treasurer' | 'abscess' | 'chest' | 'cavity' | 'bulldozer' | 'toxicCloud' | 'acidifier';
/** Действие одного ранга опыта (таблица `ranks.byTower`): множители (*Mul) и прибавки (*Add) к числам башни, умения ★4/★8. */
export interface RankEffect {
  rangeMul?: number;
  cooldownMul?: number;
  damageMul?: number;
  dotPerSecMul?: number;
  dotSecMul?: number;
  puddleSecMul?: number;
  slowSecAdd?: number;
  beamWidthMul?: number;
  blastMul?: number;
  trapSecMul?: number;
  trapDpsMul?: number;
  xpShareAdd?: number;
  nthShot?: number;
  nthMul?: number;
  centerMul?: number;
  firstHitMul?: number;
  lastHitMul?: number;
  bossMul?: number;
  auraXpMul?: number;
  noHealFrozen?: number;
  /** Сыворотка: антител за выпуск больше на столько (★4); удержанные антителами получают от всех башен во столько раз больше урона (★8). Спрей: отброшенные стоят столько секунд (★4); отброс × (★8). */
  antibodyAdd?: number;
  holdDamageMul?: number;
  stunSec?: number;
  knockMul?: number;
  /** Пробиотик: монеты за волну × incomeMul, +incomeAdd монет за волну (★4). */
  incomeMul?: number;
  incomeAdd?: number;
  /** Вакцина: метка × markSecMul дольше, +markAdd к множителю урона по меченым (★4, ★8). Сорбент: стянутые получают ×pullDamageMul урона, пока держатся (★8). */
  markSecMul?: number;
  markAdd?: number;
  pullDamageMul?: number;
}

/** Волна уровня нового формата: обычные бактерии (`mix`, выходят вперемешку), стена — пачка одного вида одним блоком (`wall`: вид и сколько), босс волны (`boss`). */
export interface PlanWave {
  mix: Partial<Record<KindId, number>>;
  wall?: [KindId, number];
  boss?: BossId;
  /** Числа босса этой волны поверх его строки в таблице `bosses` (прочность на этом уровне, усиленный босс второго уровня главы — docs/levels30-enemies-plan-2026-10-26.md, п. 8.4); нет — строка как есть. */
  bossTune?: Partial<BossSpec>;
}
/**
 * План уровня нового формата (раздел 2 и 9 документа дизайна). Прочность одной бактерии на волне n: HP вида × hpScale × (n ≤ hpFlatUntil ? 1 : (n / hpFlatUntil)^hpExp), после волны hpLateFrom — × (n / hpLateFrom)^hpLateExp от волны hpLateFrom;
 * броня вида × (1 + armorPerWave · (n − 1)). Длительность выхода волны: min(spawnMaxSec, spawnBaseSec + spawnPerWaveSec · n), у волны мини-босса ещё +miniBossSec, у волны босса — bossSec;
 * интервал между выходами = длительность ÷ число блоков (одиночная бактерия, пачка роя или стена — блок). Доход волны: incomeBase + incomePerWave · n монет, делится поровну
 * между бактериями волны (дети делящейся и боссов денег не дают); мини-босс несёт ещё incomeMiniBoss.
 */
export interface LevelPlan {
  waves: PlanWave[];
  startCoins: number;
  pauseSec: number;
  spawnBaseSec: number;
  spawnPerWaveSec: number;
  spawnMaxSec: number;
  miniBossSec: number;
  bossSec: number;
  wallGapSec: number;
  bossEnterShare: number;
  incomeBase: number;
  incomePerWave: number;
  incomeMiniBoss: number;
  hpScale: number;
  hpFlatUntil: number;
  hpExp: number;
  /** Поздние волны (решение владельца 20 октября 2026, сообщение 3, п. 3.1: прочность снижать только у волн 31–50): после волны hpLateFrom рост — (n / hpLateFrom)^hpLateExp от прочности волны hpLateFrom;
   *  нет полей или hpLateExp = hpExp — как раньше. */
  hpLateFrom?: number;
  hpLateExp?: number;
  armorPerWave: number;
  /** Жёсткие свойства видов на уровне (вариант «жёсткие стены»; нет — выключены). */
  hardWalls?: HardWalls;
}
/**
 * Жёсткие свойства видов на уровне (вариант «жёсткие стены», документ дизайна, раздел 4.3; решения владельца 19 октября 2026, сообщения 6–7): 0 — выключено, 1 — включено.
 * Без башни нужного вида такую бактерию не ранить при любых улучшениях — пара или одна башня останавливается на ней.
 *  runnerSlow — бегун ранен только в луже Сиропа (пока замедлен);
 *  armoredPierce — бронированного ранит только бронебойный удар (мутации «Бронебойная» Таблетки и «Бронебойный» Шприца) или удар после «Сквозного разряда»; яд лужи — нет;
 *  slickBeam — луч Шприца проходит слизня насквозь, не раня;
 *  slickMemory — слизня не ранит удар башни того же вида, что и прошлый удар по нему («память вида»);
 *  bossArea — последняя фаза босса уровня: урон только от взрыва Шипучки и луча Шприца.
 */
export interface HardWalls {
  runnerSlow: number;
  armoredPierce: number;
  slickBeam: number;
  slickMemory: number;
  bossArea: number;
}
/** Жёсткое свойство одной бактерии (`HardWalls`): кого и чем нельзя ранить. */
export type Ward = 'slow' | 'pierce' | 'beam' | 'memory' | 'area';
/** Фаза босса: когда доля прочности опускается до `below` и ниже, действуют эти числа (не заданные — как у босса). */
export interface BossPhase {
  below: number;
  armor?: number;
  speedMul?: number;
  regenShare?: number;
  spawnKind?: KindId;
  spawnEverySec?: number;
  spawnCount?: number;
  filmEverySec?: number;
  filmSec?: number;
  filmRadius?: number;
  stealth?: number;
  /** Плевки (глава 3): раз в spitEverySec секунд плюёт в spitTargets ближайших башен (0 — не плюёт). */
  spitEverySec?: number;
  spitTargets?: number;
  /** Аура скорости (глава 4, Нарыв): соседи в hasteRadius пикселей идут быстрее в hasteFactor раз (0 — ауры нет). */
  hasteRadius?: number;
  hasteFactor?: number;
  /** Капсула в фазе (глава 5, Каверна): через capsuleEverySec секунд без капсулы неуязвима на capsuleSec (0 — капсулы нет; как у Матки роя). */
  capsuleEverySec?: number;
  capsuleSec?: number;
  /** Облако под ближайшей башней (глава 6, Кислотник): раз в towerCloudEverySec секунд (0 — нет). */
  towerCloudEverySec?: number;
}
/**
 * Строка таблицы боссов (`bosses`). Обязательные поля: вид-основа (как рисуется), прочность (HP, без множителя волны), скорость (к `bacteria.baseSpeed`), броня (без роста по волнам),
 * сколько жизней отнимает дошедший (−1 — поражение сразу), цвет кольца. Необязательные — поведение (нет — свойства нет):
 *  burstAt, burstKind, burstCount, burstOnDeath — на доле прочности burstAt и (если burstOnDeath) при гибели выпускает burstCount бактерий вида burstKind;
 *  dashEverySec, dashSec, dashFactor — рывки; rallyRadius, rallyDashMul — палочки ближе rallyRadius делают рывки в rallyDashMul раз чаще; slowFloor — замедление не сильнее этого множителя;
 *  spawnKind, spawnEverySec, spawnCount — раз в spawnEverySec выпускает spawnCount бактерий; capsuleEverySec, capsuleSec — через capsuleEverySec секунд без капсулы становится неуязвимым на capsuleSec
 *  (часы стоят, пока капсула держится: цикл capsuleEverySec + capsuleSec; находка аудита MASTER-0051, поведение оставлено решением владельца 28 октября 2026, сообщение 2, п. 5);
 *  regenShare — самолечение (доля прочности в секунду); phases — фазы по доле прочности (`BossPhase`);
 *  filmEverySec, filmSec, filmRadius, filmWide — плёнка на дорожке, как у вида «Плёнка» (раз в filmEverySec секунд, на filmSec секунд, радиус filmRadius; filmWide — широкая жёлто-серая, Зубной камень);
 *  stealth — скрытность, как у вида (доля радиуса башни, на которой босс виден; 0 — виден всегда); hideEverySec, hideSec — раз в hideEverySec секунд на hideSec секунд невидим: башни его не выбирают целью;
 *  spitEverySec, spitTargets — плевки слизью, как у вида «Плевун» (`spit`): раз в spitEverySec секунд в spitTargets ближайших башен (глава 3);
 *  calmRegenShare, calmSec — самолечение calmRegenShare доли прочности в секунду, только если calmSec секунд без ударов (Живучий);
 *  poisonHealMul — лечится и под ядом, во столько раз медленнее обычного (0,5 — вдвое; нет — яд лечение запрещает; усиленный Отит).
 */
export interface BossSpec {
  base: KindId;
  hp: number;
  speedFactor: number;
  armor: number;
  lifeDamage: number;
  color: number;
  burstAt?: number;
  burstKind?: KindId;
  burstCount?: number;
  burstOnDeath?: boolean;
  dashEverySec?: number;
  dashSec?: number;
  dashFactor?: number;
  rallyRadius?: number;
  rallyDashMul?: number;
  slowFloor?: number;
  spawnKind?: KindId;
  spawnEverySec?: number;
  spawnCount?: number;
  capsuleEverySec?: number;
  capsuleSec?: number;
  regenShare?: number;
  phases?: BossPhase[];
  filmEverySec?: number;
  filmSec?: number;
  filmRadius?: number;
  filmWide?: boolean;
  stealth?: number;
  hideEverySec?: number;
  hideSec?: number;
  spitEverySec?: number;
  spitTargets?: number;
  calmRegenShare?: number;
  calmSec?: number;
  poisonHealMul?: number;
  /** Аура скорости, как у Командира (глава 4: Генерал, Нарыв в первой фазе): соседи в hasteRadius пикселей быстрее в hasteFactor раз; нет — как у вида-основы. */
  hasteRadius?: number;
  hasteFactor?: number;
  /** Кража (глава 4, Казначей): на доле прочности stealAt один раз крадёт stealShare монет игрока и ускоряется в stealSpeedMul раз. */
  stealAt?: number;
  stealShare?: number;
  stealSpeedMul?: number;
  /** Кража на каждой новой фазе (усиленный Нарыв, уровень 8): доля монет игрока. */
  phaseStealShare?: number;
  /** Капсулы подряд (усиленная Каверна, уровень 10): сколько капсул идут одна за другой с паузой capsuleGapSec секунд (нет — одна). */
  capsuleChain?: number;
  capsuleGapSec?: number;
  /** Капсула ДНК убитого Носителя ×capsuleDnaMul (глава 5, Сундук; нет — ×1). */
  capsuleDnaMul?: number;
  /** Стирание (глава 6, Бульдозер и Кислотник): лужи Сиропа, задетые кругом eraseRadius пикселей вокруг босса, исчезают; freeTraps — бактерии в том же круге отклеиваются от Пластыря. */
  eraseRadius?: number;
  freeTraps?: boolean;
  /** Облако токсина на ходу (глава 6, Ядовитое облако): раз в cloudEverySec секунд оставляет облако, как Токсин при гибели (радиус и время — `types.toxin`, радиус ×cloudRadiusMul). */
  cloudEverySec?: number;
  /** Облако под ближайшей башней (глава 6, Кислотник, первая фаза): раз в towerCloudEverySec секунд — облако токсина с центром в ближайшей башне (не дальше `acidifierRules.towerCloudRangePx`). */
  towerCloudEverySec?: number;
  /** Множитель радиуса облаков босса (усиленный Кислотник, уровень 12: 2 — вдвое шире; нет — ×1). */
  cloudRadiusMul?: number;
}
/**
 * Мутация башни (выбор на уровнях 2 и 4): заплатка к числам башни. Все поля необязательны, пропущенное — «не меняет».
 *  damageMul, cooldownMul, blastMul, puddleRadiusMul — множители урона, паузы, радиуса взрыва, радиуса лужи;
 *  slowFactor — замедление в луже (меньше — сильнее; берётся меньшее из текущего и этого); puddleSecMul — множитель времени жизни лужи;
 *  pulsesAdd — ударов в очереди луча сверх текущих;
 *  armorPierce — удар игнорирует броню; extraTargets — сколько ещё целей бьёт за выстрел; toughest — бьёт самую прочную цель в радиусе;
 *  poisonPerSec — лужа жжёт всех в ней на столько HP в секунду; puddleCount — сколько луж за выстрел;
 *  chain — после взрыва второй (радиус ×0,7, урон ×0,6) на ближайшей бактерии; acidSec, acidMul — цели взрыва с ПОЛНЫМ уроном (первые towers.fizz.blastFullTargets) получают acidMul× урона acidSec секунд (остальным цели круга кислота не накладывается; другие башни с кислотой накладывают её всем задетым);
 *  secondBeam — второй луч под 90° к первому; spiral — каждый следующий удар очереди сильнее на столько урона;
 *  dotSecMul, dotDpsMul — множители времени и силы (HP/с) яда башни с ядом ('poison');
 *  coneMul — множитель угла конуса башни с конусом ('cone'); rangeMul — множитель радиуса стрельбы (у Лампы — длины конуса, у Витамина — радиуса ауры);
 *  auraBonusMul — множитель прибавки ауры Витамина ('aura'): прибавка = 1 − множитель паузы (0,8 → 0,2; ×1,5 → 0,3, то есть пауза ×0,7);
 *  freezeMul — множитель времени заморозки башни с заморозкой ('freeze'); trapSecMul, trapDpsMul — множители времени приклеивания и урона в секунду ловушки башни с ловушкой ('trap');
 *  thawSlowSec, thawSlowFactor — после оттаивания бактерия ещё thawSlowSec секунд идёт в thawSlowFactor раз медленнее (жёсткое свойство бегуна это замедление не снимает: только лужа Сиропа);
 *  auraDamageMul — башни в ауре Витамина бьют сильнее во столько раз (между Витаминами не складывается: берётся наибольшее; исключения — как у ауры).
 */
export interface MutationSpec {
  id: string;
  damageMul?: number;
  cooldownMul?: number;
  blastMul?: number;
  puddleRadiusMul?: number;
  slowFactor?: number;
  puddleSecMul?: number;
  pulsesAdd?: number;
  armorPierce?: boolean;
  extraTargets?: number;
  toughest?: boolean;
  poisonPerSec?: number;
  puddleCount?: number;
  chain?: boolean;
  acidSec?: number;
  acidMul?: number;
  secondBeam?: boolean;
  spiral?: number;
  dotSecMul?: number;
  dotDpsMul?: number;
  coneMul?: number;
  rangeMul?: number;
  auraBonusMul?: number;
  freezeMul?: number;
  trapSecMul?: number;
  trapDpsMul?: number;
  thawSlowSec?: number;
  thawSlowFactor?: number;
  auraDamageMul?: number;
  /** Сыворотка: антител за выпуск × antibodyMul; удержание крупных дольше на holdAdd секунд; lysis — поглощённая лопается и ранит соседей (`antibody.lysis*`); antitoxin — антитела не гибнут в облаке токсина. */
  antibodyMul?: number;
  holdAdd?: number;
  lysis?: boolean;
  antitoxin?: boolean;
  /** Спрей: отброшенные ещё wetSec секунд идут в wetFactor раз медленнее; flush — отброс сбрасывает щит Щитоносца (вид появится в своей главе); knockFreezeSec — отброшенные замерзают на столько секунд (как от Холода: кто не замерзает — нет). */
  wetSec?: number;
  wetFactor?: number;
  flush?: boolean;
  knockFreezeSec?: number;
  /** Пробиотик: монеты за волну × incomeMul («Ферменты»); symbiosisMul — башни в радиусе бьют сильнее во столько раз («Симбиоз»); growPerWave — монеты растут на эту долю за каждую пройденную волну
   *  («Закваска»); lifeEvery — +1 жизнь каждые столько волн («Микрофлора», не выше начального запаса). Капельница: doubleDose — второй удар по той же точке через `drip.doubleDelayMs`. */
  incomeMul?: number;
  symbiosisMul?: number;
  growPerWave?: number;
  lifeEvery?: number;
  doubleDose?: boolean;
  /** Вакцина: markRadiusMul — радиус метки × («Широкий охват»); markSec — метка держится столько секунд («Долгая метка»); markMul — меченые получают ×markMul («Бустер»); crossKinds — «сильнее против вида»
   *  засчитывает убитых и соседних видов («Перекрёстная»). Сорбент: pullRadiusMul — радиус тяги × («Сильная тяга»); spongeSec, spongeFactor — стянутые замедлены («Губка»); cleanse — убирает и плёнку («Очистка»). */
  markRadiusMul?: number;
  markSec?: number;
  markMul?: number;
  crossKinds?: boolean;
  pullRadiusMul?: number;
  spongeSec?: number;
  spongeFactor?: number;
  cleanse?: boolean;
}
/**
 * Что делает улучшение вне партии (колонка `effect` таблицы `meta.upgrades`, docs/upgrades.md):
 *  lives, coins, damage, reward — жизни, стартовые монеты, урон всех башен, награда (этап 6а);
 *  shield — сколько бактерий за партию, дошедших до организма, не отнимают жизнь; sellRefund — прибавка к доле возврата при продаже;
 *  waveCoins — монет в начале каждой волны;
 *  price, cooldown, range, blast, puddleSec, puddleRadius — доля, на которую меняются цена башни, пауза между выстрелами, радиус стрельбы, радиус взрыва,
 *  время жизни лужи, радиус лужи (−0,05 = на 5 % меньше); slowFactor — прибавка к множителю скорости в луже (меньше — бактерия медленнее);
 *  beamWidth — прибавка к полуширине луча, пикселей; pulses — ударов в очереди луча сверх обычных;
 *  auraBoost — прибавка к множителю паузы башен рядом у Витамина (−0,01 = пауза ещё на 1 процентный пункт короче);
 *  freezeTime — доля, на которую меняется время заморозки у Холода (0,06 = на 6 % дольше). У Пластыря эффект `towerDamage` меняет урон ловушки в секунду.
 *  tower — узел башни: башня открыта на всех уровнях (ветка `towers`, id узла — `tower` + id башни с заглавной буквы); key — ключевой узел ветки башни (меняет её поведение, `keyNodes`);
 *  harvest — «Урожай» Пробиотика: монет за волну больше на perLevel (под кривой наград, как сам доход);
 *  link — перемычка «Связка» (этап 7, решение владельца 4 декабря 2026, сообщение 2, п. 1.5): сила башни своего сектора и башни следующего по кругу сектора (`meta.network.sectors`) +perLevel за уровень
 *  (сила — как у узла Силы этой башни: урон, у Холода время заморозки, у Витамина прибавка ауры, у Сыворотки удержание, у Спрея отброс);
 *  fever — умение «Лихорадка» (`abilities.fever`); autoWave — «Автостарт волны»: следующая волна выходит, как только на поле не осталось бактерий.
 *  Эффекты башен действуют на башню, чьё имя совпадает с веткой улучшения.
 */
export type UpgradeEffect =
  | 'lives' | 'coins' | 'damage' | 'reward'
  | 'shield' | 'sellRefund' | 'waveCoins'
  | 'towerDamage' | 'price' | 'cooldown' | 'range' | 'blast' | 'puddleSec' | 'puddleRadius' | 'slowFactor' | 'beamWidth' | 'pulses' | 'auraBoost' | 'freezeTime'
  | 'tower' | 'key' | 'link' | 'harvest' | 'fever' | 'autoWave';
/** Ветка улучшений: «body» (Организм), «defense» (Защита), «towers» (узлы башен), «skills» (умения и автоматизация) или id башни (`pill`, `syrup`, … `patch`). Ветка башни открыта, когда куплен узел башни (Таблетка открыта с начала). */
export type UpgradeBranch = 'body' | 'defense' | 'towers' | 'skills' | 'pill' | 'syrup' | 'fizz' | 'syringe' | 'ampule' | 'antibiotic' | 'lamp' | 'vitamin' | 'frost' | 'patch' | 'serum' | 'spray' | 'probiotic' | 'drip' | 'vaccine' | 'sorbent';
/** Строка таблицы улучшений вне партии: ветка, действие, эффект одного уровня и цены уровней. */
export interface UpgradeSpec {
  branch: UpgradeBranch;
  effect: UpgradeEffect;
  perLevel: number;
  prices: number[];
  /** Условие открытия узла дерева: [id другого узла, нужный уровень]; нет — узел открыт с начала (корень). */
  requires?: [string, number];
  /** Только узел башни: купить можно с этого уровня игры (уровень открыт), раньше узел серый, как закрытое кольцо (решение владельца 4 декабря 2026, сообщение 2, п. 1.2: узел новой башни — с первого уровня её главы). */
  fromLevel?: number;
}
/** Куда смотрит башня: любых в радиусе, только «вперёд» (ещё не дошли до башни) или только «назад» (уже прошли). */
export type TowerSide = 'both' | 'forward' | 'back';

export const CONFIG = {
  // ------------------------------------------------------------
  //  ЭКРАН И КАРТА
  // ------------------------------------------------------------
  screen: {
    /** Размер экрана игры, пикселей. Соотношение 16:9. */
    width: 1280,
    height: 720,
  },
  map: {
    /** Ширина зоны «организм» слева, пикселей. Красная линия — на её правом краю. */
    orgW: 150,
    /** Сторона клетки под башню, пикселей. Решение владельца 8 октября 2026: клетки меньше (было 103), чтобы башен можно было ставить больше и плотнее; размер мира (≈1854 px
     *  в ширину) и дорожки не менялись: 103 × 18 = 77,25 × 24. На телефоне 844×390 при обычном приближении клетка ≈ 42 px: палец (44 px) почти помещается — нажатие
     *  принимается по ближайшей к пальцу клетке. */
    tile: 77.25,
    /** Единица, в которой записаны координаты узлов сети дорожек в `src/level.ts` (пикселей): прежняя клетка 103 px. Дорожки от размера клетки под башню не зависят. */
    pathUnit: 103,
    /** Высота верхней полосы (волна, монеты, жизни — только вывод), пикселей экрана игры (макет docs/mockups/bottom-bar.html, решение владельца 13 октября 2026). */
    topH: 40,
    /** Высота нижней панели (список башен с прокруткой, «Начать волну», скорость, пауза), пикселей. Окно карты — между полосами: 1280 × (720 − 40 − 112) = 1280 × 568. */
    bottomH: 112,
    /** Ширина дорожки, пикселей. Бактерия чуть шире дорожки (бронированная) слегка выходит за её край. */
    pathWidth: 86,
    /** Клетки, центр которых дальше этого расстояния от дорожки, закрыты для башен (там башня ничего бы не достала): пикселей.
     *  Число подобрано по дальности обычных башен (170–235 px; у Шприца луч через всю карту). У Ампулы дальность 520 (на 4-м уровне ×1,12 = 582), и поставить её можно не дальше 240 px от дорожки:
     *  дальше клетки закрыты, хотя достала бы она и оттуда (площадки дальнего огня — в макетах карт уровней 2–4). На нынешней сетке 24 × 19 (456 клеток, 174 из них дорожка) при 240 открыто 196 клеток
     *  из 282 не на дорожке (закрыто 86); без предела были бы открыты все 282 (пересчёт 18 октября 2026, раньше здесь стояло «около 115 из 158» по прежней сетке). */
    buildMaxDistPx: 240,
  },

  // ------------------------------------------------------------
  //  КАМЕРА (сдвиг и приближение карты)
  // ------------------------------------------------------------
  camera: {
    /** Приближение при старте: 1 = обычный размер клеток. */
    zoomStart: 1,
    /** Самое сильное отдаление не задаётся числом: считается из размеров карты и окна так, чтобы карта помещалась целиком и по ширине, и по высоте (≈ 0.499). */
    /** Самое сильное приближение. */
    zoomMax: 1.5,
    /** Чувствительность колеса мыши: во сколько раз меняется масштаб за один «щелчок» (~100 единиц колеса) —
     *  это e в степени этого числа × 100. 0.0015 → примерно ×1,16 за щелчок. */
    wheelSpeed: 0.0015,
    /** Касание считается тапом (а не началом сдвига карты), если палец сместился не больше, пикселей экрана игры.
     *  22 на телефоне 844×390 ≈ 12 px на самом стекле: обычное дрожание пальца при тапе (5–10 px) — ещё тап. */
    tapMaxMovePx: 22,
    /** … и продержалось не дольше, миллисекунд. */
    tapMaxMs: 500,
  },

  // ------------------------------------------------------------
  //  ЖИЗНИ И МОНЕТЫ
  // ------------------------------------------------------------
  lives: {
    /** Сколько жизней у игрока в начале уровня. Решение владельца 14 октября 2026 (замер «3 и 20 жизней», docs/balance-history.md): 20 вместо 3 — потери растягиваются на несколько волн, а не уходят одной волной; цена утечки зависит от вида бактерии (`types.*.lifeDamage`: обычная 1, рой 0,25, бронированная 2, гигант 3). */
    start: 20,
  },
  economy: {
    /** Сколько монет у игрока в начале уровня: четыре «Таблетки» с запасом или «Таблетка» + «Сироп» + «Таблетка».
     *  Было 250 (круг 15, замер): «средний» гибнет на 5,6-й волне с 30 монетами в кармане; при 350 — без изменений (5,6), при 450 — 9,2 (цель 8–14). */
    startCoins: 450,
    /** Доля цены, которая возвращается при продаже башни (продажа появится позже). */
    sellRefund: 0.7,
    /** «Дефляция»: награда за бактерию = номинал из таблицы `types` × rewardMul × множитель волны из `rewardCurve`. Бактерий на волнах много, поэтому деньги от их
     *  числа не должны расти: игрок вкладывается в слияние и мутации, а не в ряды башен. Дробные монеты копятся и добавляются, когда набирается целая
     *  (на экране монеты целые). rewardMul — общий множитель (1 — как в кривой; удобно для замеров «веером»). */
    rewardMul: 1,
    /** Множитель наград по волнам: точки [волна, множитель], между ними — по прямой, после последней — как в ней. Деньги в начале уровня нужны на первые башни
     *  (волны 1–12 — самые тесные), а к концу уровня наград меньше: слитые башни 4-го уровня и так справляются, лишние деньги не нужны.
     *  Доход за 30 волн уровня 1 при этой кривой (расчёт): к 4-й волне ≈ 104 монеты, к 8-й ≈ 434, к 12-й ≈ 1 004, к 20-й ≈ 2 583, к 30-й ≈ 4 991 (плюс старт 250).
     *  Было (круг 14, первая версия): 0,3 на всех волнах — 49 / 234 / 635 / 2 357 / 7 084. Замер: боты умирали на 3–8-й волне, а победившие к 10-й волне побеждали легко. */
    rewardCurve: [
      [1, 0.7],
      [8, 0.5],
      [16, 0.28],
      [30, 0.1],
    ] as number[][],
  },

  // ------------------------------------------------------------
  //  УРОВНИ: КАКИЕ БАШНИ ОТКРЫТЫ
  // ------------------------------------------------------------
  levels: {
    /** Сколько уровней в игре (план: 10; меню уровней — этап 5). Номер текущего уровня берётся из адреса `?level=N` (по умолчанию 1). */
    count: 12,
    /** Сколько первых уровней готовы к игре (переработаны и приняты владельцем): остальные закрыты строкой «Скоро» (решение владельца 23 октября 2026); повтор пройденного уровня 1 остаётся. Уровень 2 открыт с временными числами (решение владельца 23 ноября 2026, сообщение 1, п. 3.2), уровни 3 и 4 — с 4 декабря 2026 (сообщение 1, п. 3.1), уровень 5 — с 6 декабря 2026 (сообщение 1, п. 2), уровень 6 — с 9 декабря 2026 с временной прочностью 3,5 (сообщение от 9 декабря 2026), уровень 7 — с 9 декабря 2026 с временной прочностью 7,0 (сообщение 2 того же дня), уровень 8 — с 10 декабря 2026 с временной прочностью 8,25, уровень 9 — с 14 декабря 2026 с временной прочностью 7,0, уровень 10 — с 15 декабря 2026 с временной прочностью 7,25, уровень 11 — с 15 декабря 2026 с временной прочностью 8,75, уровень 12 — с 16 декабря 2026 с временной прочностью 8,0. Единицы: число уровней. */
    ready: 12,
    /** Множитель прочности бактерий для каждого уровня 2–10 поверх `waves.hpScale` (как `waves.level1HpFactor` у уровня 1; форма роста по волнам не меняется): 1 — без изменения.
     *  Ключ — номер уровня. Нужен для подбора силы уровней под прокачку игрока (docs/balance-history.md, «Уровни 2–4»); замеры подменяют его через `?qa&cfg=levels.hpFactor.2:3.6`.
     *  Действует только на уровнях из генератора (`intro` + `hpBudget`); у уровней с готовым планом волн (`plan`) прочность задаёт `plan.hpScale` (`src/progress.ts`; находка аудита MASTER-0026). */
    hpFactor: { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1 } as Record<number, number>,
    // Башни открываются только в древе за очки ДНК (документ дизайна docs/redesign-2026-10-19.md, раздел 5.1; узлы `tower…` в `meta.upgrades`); стартовая — Таблетка. Таблица «с какого уровня открыта башня» убрана.
    /** Звёзды за победу (docs/stage-5-plan.md, раздел 4): ★ — любая победа; ★★ — потеряно жизней не больше maxLostFor2; ★★★ — не больше maxLostFor3 (0 — без потерь). Решение владельца 14 октября 2026 при 20 жизнях: ★★★ — не больше 2, ★★ — не больше 6.
     *  Считается по числу потерянных жизней (жизни от улучшений порог не сдвигают); дробные потери (рой отнимает по 0,25) учитываются как есть. */
    stars: { maxLostFor3: 2, maxLostFor2: 6 },
    /** Очков ДНК за каждую новую, ещё не получавшуюся звезду уровня (максимум 3 × это число за уровень). 0 — звёзды очков не дают. */
    starDna: 10,
    /** Правила генератора состава волн уровней 2–10 (`src/waveGen.ts`; уровень 1 записан вручную в таблице волн раздела ниже и через генератор не идёт).
     *  curveExp — показатель кривой суммарной прочности волны (1 — прямая; у уровня 1 около 1,5: медленный старт, крутой конец);
     *  rampWaves — за сколько волн после выхода доля нового типа доходит до полной;
     *  mix — доля прочности волны у типа на полном росте (относительные веса; взяты из состава 30-й волны уровня 1, у новых типов — по смыслу: сильные поменьше, слабые побольше);
     *  introCount — сколько штук типа выходит в его первую волну (рой — пачкой в 8; боссы идут отдельно, через bosses). */
    gen: {
      curveExp: 1.5,
      rampWaves: 4,
      // Доли типов со «стенами» снижены (10 октября 2026, шаг Е, docs/balance-history.md): спора (глушит башни) 0,1 → 0,02 (при 0,1 «особо сильный» бот гибнет на 19–21-й волне уровня 2, при 0,0001 — на 27-й); слизень 0,1 → 0,05, токсин 0,08 → 0,04, паразит 0,08 → 0,05
      mix: { coccus: 0.06, rod: 0.24, swarm: 0.1, runner: 0.18, splitter: 0.17, armored: 0.26, spore: 0.02, slick: 0.05, regen: 0.1, healer: 0.06, commander: 0.05, brood: 0.1, leaper: 0.12, phago: 0.1, stealth: 0.1, toxin: 0.04, mutant: 0.08, parasite: 0.05 } as Partial<Record<KindId, number>>,
      /** Сглаживание выхода известных типов (docs/stage-5b-plan.md, раздел 4): 1 — первая волна типов уровня 1 (кокк, палочка, рой, бегун, делящаяся, бронированная)
       *  смешивается между расписанием уровня 1 и строкой уровня `intro` с долей строки (N − 2) / (число уровней − 2): уровень 2 выпускает типы как уровень 1,
       *  уровень 10 — как в своей строке; 0 — везде как в строке уровня (как было до этапа 5б). */
      introSpread: 1,
      introCount: { rod: 2, swarm: 8, runner: 3, splitter: 2, armored: 2, spore: 3, slick: 2, regen: 2, healer: 2, commander: 1, brood: 1, leaper: 3, phago: 2, stealth: 3, toxin: 2, mutant: 1, parasite: 2 } as Partial<Record<KindId, number>>,
    },
    /** Уровни: строка номер N — уровень N. Пустая строка (уровень 1) — всё из таблицы волн, роста прочности и наград ниже (`waves`, `economy.rewardCurve`).
     *  Поля строки (все необязательные):
     *   count    — сколько волн (нет — `waves.total`);
     *   intro    — первая волна каждого типа бактерий; есть — состав волн строит генератор (тогда нужен и hpBudget);
     *   hpBudget — суммарная прочность первой и последней волны до роста прочности и без боссов (у уровня 1: 8 и 1012);
     *   bosses   — боссы: номер волны → сколько каких бактерий добавить сверх бюджета;
     *   growth   — свой рост прочности {perWave, fromWave, latePerWave, lateFromWave} (нет — как в `waves`);
     *   rewards  — своя кривая наград (нет — `economy.rewardCurve`).
     *  Числа уровней 2–10 подбираются этапом 5б (docs/stage-5b-plan.md, docs/balance-history.md): сложность растёт не числом бактерий (оно удлиняет партию до потолка времени), а прочностью поздних
     *  волн — `growth.latePerWave` (у уровня 1 — 0,6). Значения подобраны ботом (docs/balance-history.md, «Этап 5б»), проверка полной лестницей — в работе.
     *  Известные по прошлым уровням типы выходят с 1–6-й волны подряд, новый тип этого уровня — после них. Названия уровней — в `src/i18n.ts`. */
    specs: [
      // Уровень 1 «Горло» — новый формат (документ дизайна docs/redesign-2026-10-19.md, пакет «Уровень 1» принят владельцем 19 октября 2026): 50 волн не дольше 24 минут при ×1, стены, мини-боссы на 10/20/30/40-й, босс на 50-й.
      // Состав волн — таблица 2.2 документа. Лестницами подобраны рост прочности волн 31–50 и прочность мини-боссов и босса (решения владельца 21 и 22 октября 2026);
      // волны 7–12 и стены 8-й и 12-й — вариант Б1 (решение владельца 19 октября 2026, сообщение 7, п. 1); остальные составы — модель docs/redesign-model-2026-10-19.mjs (`compositionL1`)
      // с опорным уроном на монету 0,022, волны 49–50 — по стене босса 4,71 (`3d94b9f`). Лестница эксперта: гибель сдвигается хотя бы на одну стену не реже раза в 3 попытки.
      {
        plan: {
          /** Монеты на старте партии (было 450). */
          startCoins: 200,
          /** Пауза после выхода последней бактерии волны, секунд (было 6); перед первым выходом нового вида — ещё `waves.newTypePauseSec`. */
          pauseSec: 4,
          /** Длительность выхода волны n, секунд: min(30, 8 + 0,6 · n); волна мини-босса — ещё +15; волна босса — 75. */
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          /** Пауза между бактериями стены (пачка одним блоком, один вход), секунд. */
          wallGapSec: 0.4,
          /** Босс выходит, когда вышла эта доля обычных бактерий волны (0,5 — в середине волны). */
          bossEnterShare: 0.5,
          /** Доход за волну n: 25 + 7 · n монет, на волнах мини-боссов ещё +60 (их получает убийца мини-босса). Делится поровну между бактериями волны: больше бактерий денег не прибавляет. */
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Прочность одной бактерии: HP вида × hpScale × (n/8)^1,75 с 9-й по 30-ю волну (×2,03 на 12-й, ×10,1 на 30-й), с 31-й — по hpLateExp (×16,8 на 50-й).
           *  hpScale 1,45 — решение владельца 1 ноября 2026 (сообщение 1, п. 1, вариант А): пробы ×1,3 / ×1,45 / ×1,6 / ×1,75 на правке 2 образца (`b7ebe99`), только ×1,45 выполняет цель уровня 1 —
           *  медиана первой победы 8 попыток, все дорожки 8–9-я, на одной стене не больше 3 попыток подряд (`docs/balance-history.md`). Прежнее значение — 1 (урон на монету «одной Таблетки», 19 октября 2026). */
          hpScale: 1.45,
          hpFlatUntil: 8,
          hpExp: 1.75,
          /** С 31-й волны рост прочности — (n / 30)^hpLateExp от прочности 30-й волны: 1,0 — прямой рост (×1,67 к 30-й на 50-й волне; при 1,75, как у волн 9–30, было ×2,45).
           *  Решение владельца 22 октября 2026, п. 1 (лестница эксперта 39679327696: первая победа на 9–10-й попытке; docs/balance-history.md, раздел «Эксперт late25x2: рост волн 31–50 и прочность босса»). */
          hpLateFrom: 30,
          hpLateExp: 1.0,
          /** Броня растёт с волной: × (1 + 0,03 · (n − 1)) — бронированная 3 на 1-й волне, 5,2 на 25-й, 7,4 на 50-й. */
          armorPerWave: 0.03,
          /** Жёсткие свойства видов (`HardWalls`): бегун, бронированный, «луч насквозь» у слизня и последняя фаза босса — включены, «память вида» — нет (решения владельца 20 октября 2026, сообщение 1, п. 1, и 22 октября 2026); замер другого набора — подменой --cfg levels.specs.0.plan.hardWalls.<свойство>:0|1. */
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          /** Волны 1–50 (таблица 2.2): mix — обычные бактерии, wall — стена (вид, сколько штук одной пачкой), boss — босс волны (таблица `bosses`). */
          waves: [
        { mix: { coccus: 3 } }, // 1
        { mix: { coccus: 4 } }, // 2
        { mix: { coccus: 7 } }, // 3
        { mix: { coccus: 3, rod: 2 } }, // 4
        { mix: { coccus: 5, rod: 2 } }, // 5
        { mix: { coccus: 6, rod: 3 }, wall: ['rod', 1] }, // 6
        { mix: { coccus: 10, rod: 7, swarm: 12 } }, // 7
        { mix: { coccus: 12, rod: 8, swarm: 12 }, wall: ['rod', 3] }, // 8
        { mix: { coccus: 14, rod: 9, swarm: 12 } }, // 9
        { mix: { coccus: 23, rod: 13, swarm: 12 }, boss: 'colony' }, // 10 Колония 169 HP
        { mix: { coccus: 16, rod: 10, swarm: 24 } }, // 11
        { mix: { coccus: 16, rod: 10, swarm: 24 }, wall: ['rod', 4] }, // 12
        { mix: { coccus: 26, rod: 13, swarm: 24 } }, // 13
        { mix: { coccus: 26, rod: 13, swarm: 24 } }, // 14
        { mix: { coccus: 21, rod: 11, swarm: 12, runner: 8 }, wall: ['runner', 11] }, // 15
        { mix: { coccus: 24, rod: 12, swarm: 24, runner: 9 } }, // 16
        { mix: { coccus: 24, rod: 12, swarm: 24, runner: 9 } }, // 17
        { mix: { coccus: 24, rod: 12, swarm: 24, runner: 9 }, wall: ['rod', 6] }, // 18
        { mix: { coccus: 27, rod: 14, swarm: 24, runner: 10 } }, // 19
        { mix: { coccus: 36, rod: 18, swarm: 24, runner: 14 }, boss: 'rodLeader' }, // 20 Вожак палочек 200 HP
        { mix: { coccus: 26, rod: 13, swarm: 24, runner: 10, splitter: 7 } }, // 21
        { mix: { coccus: 27, rod: 13, swarm: 24, runner: 10, splitter: 7 } }, // 22
        { mix: { coccus: 27, rod: 14, swarm: 24, runner: 10, splitter: 7 }, wall: ['splitter', 11] }, // 23
        { mix: { coccus: 30, rod: 15, swarm: 24, runner: 11, splitter: 7 } }, // 24
        { mix: { coccus: 25, rod: 12, swarm: 24, runner: 9, splitter: 6, armored: 2 } }, // 25
        { mix: { coccus: 25, rod: 13, swarm: 24, runner: 9, splitter: 6, armored: 3 }, wall: ['armored', 3] }, // 26
        { mix: { coccus: 28, rod: 14, swarm: 24, runner: 10, splitter: 7, armored: 3 } }, // 27
        { mix: { coccus: 28, rod: 14, swarm: 24, runner: 11, splitter: 7, armored: 3 } }, // 28
        { mix: { coccus: 29, rod: 15, swarm: 24, runner: 11, splitter: 7, armored: 3 } }, // 29
        { mix: { coccus: 36, rod: 18, swarm: 24, runner: 14, splitter: 9, armored: 4 }, boss: 'armadillo' }, // 30 Броненосец 1530 HP
        { mix: { coccus: 33, rod: 16, swarm: 24, runner: 12, splitter: 8, armored: 3 } }, // 31
        { mix: { coccus: 33, rod: 17, swarm: 24, runner: 12, splitter: 8, armored: 3 } }, // 32
        { mix: { coccus: 34, rod: 17, swarm: 24, runner: 13, splitter: 8, armored: 3 }, wall: ['armored', 4] }, // 33
        { mix: { coccus: 37, rod: 18, swarm: 24, runner: 14, splitter: 9, armored: 4 } }, // 34
        { mix: { coccus: 32, rod: 16, swarm: 24, runner: 12, splitter: 8, armored: 3, slick: 5 } }, // 35
        { mix: { coccus: 33, rod: 17, swarm: 24, runner: 12, splitter: 8, armored: 3, slick: 5 }, wall: ['slick', 9] }, // 36
        { mix: { coccus: 36, rod: 18, swarm: 24, runner: 14, splitter: 9, armored: 4, slick: 5 } }, // 37
        { mix: { coccus: 36, rod: 18, swarm: 24, runner: 14, splitter: 9, armored: 4, slick: 5 } }, // 38
        { mix: { coccus: 36, rod: 18, swarm: 24, runner: 14, splitter: 9, armored: 4, slick: 5 } }, // 39
        { mix: { coccus: 42, rod: 21, swarm: 36, runner: 16, splitter: 11, armored: 4, slick: 6 }, boss: 'swarmQueen' }, // 40 Матка роя 4479 HP
        { mix: { coccus: 39, rod: 19, swarm: 24, runner: 14, splitter: 10, armored: 4, slick: 6 } }, // 41
        { mix: { coccus: 39, rod: 19, swarm: 24, runner: 14, splitter: 10, armored: 4, slick: 6 } }, // 42
        { mix: { coccus: 39, rod: 19, swarm: 24, runner: 15, splitter: 10, armored: 4, slick: 6 }, wall: ['armored', 6] }, // 43
        { mix: { coccus: 41, rod: 20, swarm: 36, runner: 15, splitter: 10, armored: 4, slick: 6 } }, // 44
        { mix: { coccus: 41, rod: 20, swarm: 36, runner: 15, splitter: 10, armored: 4, slick: 6 } }, // 45
        { mix: { coccus: 41, rod: 20, swarm: 36, runner: 15, splitter: 10, armored: 4, slick: 6 }, wall: ['runner', 37] }, // 46
        { mix: { coccus: 43, rod: 21, swarm: 36, runner: 16, splitter: 11, armored: 4, slick: 6 } }, // 47
        { mix: { coccus: 43, rod: 21, swarm: 36, runner: 16, splitter: 11, armored: 4, slick: 6 }, wall: ['armored', 6] }, // 48
        { mix: { coccus: 65, rod: 32, swarm: 48, runner: 24, splitter: 16, armored: 6, slick: 10 } }, // 49
        { mix: { coccus: 94, rod: 47, swarm: 72, runner: 35, splitter: 24, armored: 9, slick: 14 }, boss: 'giantColony' }, // 50 Гигантская колония 4000 HP
          ] as PlanWave[],
        },
      },
      // Уровень 2 «Нос» — новый формат (план docs/level2-plan-2026-10-23.md; решение владельца 23 октября 2026: вариант C рабочий, устройство принято, числа — начальные, окончательные — по лестницам и после «да» владельца).
      // Состав волн — приложение А плана (модель docs/level2-model-2026-10-23.mjs, `--comp=C`): 14 стен-пачек, мини-боссы на 10/20/30/40-й, босс на 50-й; новые виды — спора (8), лекарь (12), прыгун (18).
      // Параметры времени и дохода — как у уровня 1; отличаются `hpScale` и `armorPerWave`. Жёсткие свойства — те же, что у уровня 1.
      // Временные числа 23 ноября 2026: бактерии слабее, чем на уровне 1, причина – отдельный верхний канал (решение владельца 23 ноября 2026, сообщение 1, пп. 3.2–3.3).
      // Подбор — лестницы образца с правкой бота К2 (`docs/balance-history.md`, 23 ноября 2026): Р1 — бегуны с 15-й волны (на 6–14-й их нет, стена бегунов 9-й волны — 0, на 15–21-й по 2);
      // Р2 — стена 16-й волны 6 спор, Споровик выпускает 3 споры; Р4 — стена бронированных 19-й волны 1, состав 20-й волны легче; прочность пяти боссов × hpScale / 4,8 (`bossTune` их волн).
      // временные числа 26 ноября 2026, пересчёт после полного древа (сообщение 1 от 4 декабря 2026, п. 4): hpScale 0,6 вместо 0,55, боссы × 0,6/0,55 — лестницы бота Б1′ с графиком колец [0, 2, 3, 5, 8, 10] (docs/levels-2-4-b1late-2026-11-26.md; решение владельца 4 декабря 2026, сообщение 1, п. 3).
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1. Прежде 4,8 (вариант C плана), 0,55 (23 ноября 2026); временно 0,6 — подбор лестницами 26 ноября 2026 (решение владельца 4 декабря 2026, сообщение 1, п. 3.1). Единицы: множитель. */
          hpScale: 0.6,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          /** Броня растёт с волной: × (1 + 0,04 · (n − 1)) (на уровне 1 — 0,03). */
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          /** Волны 1–50 (приложение А плана): mix — обычные бактерии, wall — стена (вид, сколько штук одной пачкой), boss — босс волны (таблица `bosses`). */
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2 } }, // 3
        { mix: { coccus: 3, rod: 2, swarm: 12 } }, // 4
        { mix: { coccus: 4, rod: 2, swarm: 12 }, wall: ['rod', 1] }, // 5
        { mix: { coccus: 6, rod: 3, swarm: 12 } }, // 6
        { mix: { coccus: 7, rod: 3, swarm: 12 } }, // 7
        { mix: { coccus: 7, rod: 4, swarm: 12, spore: 2 } }, // 8
        { mix: { coccus: 7, rod: 4, swarm: 12, spore: 2 }, wall: ['runner', 0] }, // 9 стена бегунов — 0 (Р1; вид остаётся в строке: по нему бот образца ставит Сироп до бегунов, как в лестницах подбора)
        { mix: { coccus: 11, rod: 6, swarm: 12, spore: 3 }, boss: 'sporeling', bossTune: { hp: 61, burstCount: 3 } }, // 10 Споровик 61 HP, 3 споры
        { mix: { coccus: 8, rod: 4, swarm: 12, spore: 2, splitter: 2 } }, // 11
        { mix: { coccus: 8, rod: 4, swarm: 12, spore: 2, splitter: 2, healer: 1 } }, // 12
        { mix: { coccus: 8, rod: 4, swarm: 12, spore: 2, splitter: 2, healer: 1 }, wall: ['splitter', 3] }, // 13
        { mix: { coccus: 10, rod: 5, swarm: 12, spore: 2, splitter: 2, healer: 1 } }, // 14
        { mix: { coccus: 8, rod: 4, swarm: 12, runner: 2, spore: 2, splitter: 2, healer: 1, armored: 1 } }, // 15
        { mix: { coccus: 8, rod: 4, swarm: 12, runner: 2, spore: 2, splitter: 2, healer: 1, armored: 1 }, wall: ['spore', 6] }, // 16
        { mix: { coccus: 10, rod: 5, swarm: 12, runner: 2, spore: 3, splitter: 3, healer: 1, armored: 1 } }, // 17
        { mix: { coccus: 10, rod: 5, swarm: 12, runner: 2, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2 } }, // 18
        { mix: { coccus: 10, rod: 5, swarm: 12, runner: 2, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2 }, wall: ['armored', 1] }, // 19
        { mix: { coccus: 10, rod: 5, swarm: 12, runner: 2, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2 }, boss: 'shaman', bossTune: { hp: 112 } }, // 20 Знахарь 112 HP
        { mix: { coccus: 11, rod: 6, swarm: 12, runner: 2, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2 } }, // 21
        { mix: { coccus: 12, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2 } }, // 22
        { mix: { coccus: 12, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2 }, wall: ['healer', 7] }, // 23
        { mix: { coccus: 12, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2 } }, // 24
        { mix: { coccus: 13, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3 } }, // 25
        { mix: { coccus: 13, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 14, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3 } }, // 27
        { mix: { coccus: 12, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2 } }, // 28
        { mix: { coccus: 13, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2 }, wall: ['splitter', 8] }, // 29
        { mix: { coccus: 20, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3 }, boss: 'hopper', bossTune: { hp: 664 } }, // 30 Скакун 664 HP
        { mix: { coccus: 15, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2 } }, // 31
        { mix: { coccus: 15, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2 } }, // 32
        { mix: { coccus: 16, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2 }, wall: ['slick', 5] }, // 33
        { mix: { coccus: 17, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3 } }, // 34
        { mix: { coccus: 18, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3 } }, // 35
        { mix: { coccus: 19, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3 }, wall: ['armored', 3] }, // 36
        { mix: { coccus: 20, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3 } }, // 37
        { mix: { coccus: 21, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3 } }, // 38
        { mix: { coccus: 21, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 24, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4 }, boss: 'sporeMother', bossTune: { hp: 2747 } }, // 40 Мать спор 2747 HP
        { mix: { coccus: 24, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4 } }, // 41
        { mix: { coccus: 24, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4 } }, // 42
        { mix: { coccus: 25, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4 }, wall: ['healer', 16] }, // 43
        { mix: { coccus: 26, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4 } }, // 44
        { mix: { coccus: 27, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4 } }, // 45
        { mix: { coccus: 27, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 29, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4 } }, // 47
        { mix: { coccus: 29, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4 }, wall: ['leaper', 26] }, // 48
        { mix: { coccus: 31, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5 } }, // 49
        { mix: { coccus: 80, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12 }, boss: 'silencer', bossTune: { hp: 2403 } }, // 50 Глушитель 2403 HP
          ] as PlanWave[],
        },
      },
      // Уровень 3 (глава 2 «Рот и зубы») — новый формат: карта «Рот» (`MAPS.mouth3`), состав волн — docs/level34-plan-2026-11-03.md (принят владельцем 4 ноября 2026, сообщение 1, п. 2).
      // Скрытная с 8-й волны, Плёнка с 12-й; мини-боссы видов уровня 2 (Споровик, Знахарь, Скакун, Мать спор), финальный — Кариес; условие «Сладкое» (`conditions.byLevel`).
      // временные числа 26 ноября 2026, пересчёт после полного древа (сообщение 1 от 4 декабря 2026, п. 4): hpScale 1,8 (было 6,0), прочность пяти боссов × 1,8/6,0 через `bossTune` их волн (Споровик 147, Знахарь 270, Скакун 1 594, Мать спор 6 594, Кариес 6 000);
      // лестницы бота Б1′ с графиком колец [0, 2, 3, 5, 8, 10] (docs/levels-2-4-b1late-2026-11-26.md; решение владельца 4 декабря 2026, сообщение 1, п. 3).
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1 (временно 1,8; начальное значение было 6,0). Единицы: множитель. */
          hpScale: 1.8,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2 } }, // 3
        { mix: { coccus: 3, rod: 2, swarm: 12 } }, // 4
        { mix: { coccus: 4, rod: 2, swarm: 12 }, wall: ['rod', 1] }, // 5
        { mix: { coccus: 6, rod: 3, swarm: 12, runner: 2 } }, // 6
        { mix: { coccus: 7, rod: 3, swarm: 12, runner: 3 } }, // 7
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1 } }, // 8
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1 }, wall: ['stealth', 4] }, // 9
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2 }, boss: 'sporeling', bossTune: { hp: 147 } }, // 10 Споровик 147 HP
        { mix: { coccus: 7, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1 } }, // 11
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1 } }, // 12
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1 }, wall: ['splitter', 3] }, // 13
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1 } }, // 14
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1 } }, // 15
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1 }, wall: ['stealth', 8] }, // 16
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1 } }, // 17
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1 } }, // 18
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 13, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3 }, boss: 'shaman', bossTune: { hp: 270 } }, // 20 Знахарь 270 HP
        { mix: { coccus: 7, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2 } }, // 21
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2 } }, // 22
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2 }, wall: ['film', 6] }, // 23
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2 } }, // 24
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2 } }, // 25
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 9, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2 } }, // 27
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2 } }, // 28
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2 }, wall: ['splitter', 8] }, // 29
        { mix: { coccus: 13, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 }, boss: 'hopper', bossTune: { hp: 1594 } }, // 30 Скакун 1594 HP
        { mix: { coccus: 10, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2 } }, // 31
        { mix: { coccus: 10, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2 } }, // 32
        { mix: { coccus: 11, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2 }, wall: ['film', 9] }, // 33
        { mix: { coccus: 12, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2 } }, // 34
        { mix: { coccus: 12, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3 } }, // 35
        { mix: { coccus: 13, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3 }, wall: ['armored', 3] }, // 36
        { mix: { coccus: 13, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 } }, // 37
        { mix: { coccus: 14, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 } }, // 38
        { mix: { coccus: 14, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3 }, boss: 'sporeMother', bossTune: { hp: 6594 } }, // 40 Мать спор 6594 HP
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3 } }, // 41
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3 } }, // 42
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4 }, wall: ['stealth', 16] }, // 43
        { mix: { coccus: 17, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4 } }, // 44
        { mix: { coccus: 18, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4 } }, // 45
        { mix: { coccus: 18, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 20, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4 } }, // 47
        { mix: { coccus: 20, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4 }, wall: ['leaper', 26] }, // 48
        { mix: { coccus: 21, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4 } }, // 49
        { mix: { coccus: 55, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11 }, boss: 'caries', bossTune: { hp: 6000 } }, // 50 Кариес 6000 HP
          ] as PlanWave[],
        },
      },
      // Уровень 4 (глава 2 «Рот и зубы») — новый формат: карта «Рот» (`MAPS.mouth4`), состав волн — docs/level34-plan-2026-11-03.md (принят владельцем 4 ноября 2026, сообщение 1, п. 2).
      // Скрытная с 4-й, Плёнка с 6-й; мини-боссы Тень, Зубной камень, Броненосец, Матка роя; финальный — Кариес усиленный (плёнка вдвое дольше, п. 8.4 плана); условие «Без продажи».
      // временные числа 26 ноября 2026, пересчёт после полного древа (сообщение 1 от 4 декабря 2026, п. 4): hpScale 2,1 (было 7,2), стена скользких 33-й волны 4 (было 5), боссы × 2,1/7,2 (Тень 175 — `bosses.shadow.hp`, Зубной камень 263, Броненосец 1 458, Матка роя 4 375 — `bossTune`,
      // Кариес 5 833 — `bosses.caries.hp`); лестницы бота Б1′ с графиком колец [0, 2, 3, 5, 8, 10] (docs/levels-2-4-b1late-2026-11-26.md; решение владельца 4 декабря 2026, сообщение 1, п. 3).
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1 (временно 2,1; начальное значение было 7,2). Единицы: множитель. */
          hpScale: 2.1,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2 } }, // 3
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1 } }, // 4
        { mix: { coccus: 3, rod: 2, swarm: 12, stealth: 1 }, wall: ['stealth', 3] }, // 5
        { mix: { coccus: 4, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1 } }, // 6
        { mix: { coccus: 5, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1 } }, // 7
        { mix: { coccus: 5, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1 } }, // 8
        { mix: { coccus: 5, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1 }, wall: ['film', 4] }, // 9
        { mix: { coccus: 7, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2 }, boss: 'shadow' }, // 10 Тень
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1 } }, // 11
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1 } }, // 12
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1 }, wall: ['splitter', 3] }, // 13
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1 } }, // 14
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1 } }, // 15
        { mix: { coccus: 6, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1 }, wall: ['film', 8] }, // 16
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1 } }, // 17
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1 } }, // 18
        { mix: { coccus: 7, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 13, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3 }, boss: 'tartar', bossTune: { hp: 263 } }, // 20 Зубной камень
        { mix: { coccus: 7, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2 } }, // 21
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2 } }, // 22
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2 }, wall: ['stealth', 10] }, // 23
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2 } }, // 24
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2 } }, // 25
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 9, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2 } }, // 27
        { mix: { coccus: 8, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2 } }, // 28
        { mix: { coccus: 9, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2 }, wall: ['film', 12] }, // 29
        { mix: { coccus: 13, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 }, boss: 'armadillo', bossTune: { hp: 1458 } }, // 30 Броненосец
        { mix: { coccus: 10, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2 } }, // 31
        { mix: { coccus: 10, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2 } }, // 32
        { mix: { coccus: 11, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2 }, wall: ['slick', 4] }, // 33 (было 5; временные числа 26 ноября 2026)
        { mix: { coccus: 12, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2 } }, // 34
        { mix: { coccus: 12, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3 } }, // 35
        { mix: { coccus: 13, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3 }, wall: ['stealth', 14] }, // 36
        { mix: { coccus: 13, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 } }, // 37
        { mix: { coccus: 14, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 } }, // 38
        { mix: { coccus: 14, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3 }, boss: 'swarmQueen', bossTune: { hp: 4375 } }, // 40 Матка роя
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3 } }, // 41
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3 } }, // 42
        { mix: { coccus: 17, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4 }, wall: ['film', 16] }, // 43
        { mix: { coccus: 17, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4 } }, // 44
        { mix: { coccus: 18, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4 } }, // 45
        { mix: { coccus: 18, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 20, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4 } }, // 47
        { mix: { coccus: 20, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4 }, wall: ['stealth', 24] }, // 48
        { mix: { coccus: 21, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4 } }, // 49
        { mix: { coccus: 55, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11 }, boss: 'caries', bossTune: { filmSec: 12 } }, // 50 Кариес усиленный: плёнка 12 с вместо 6
          ] as PlanWave[],
        },
      },
      // Уровень 5 (глава 3 «Ухо») — новый формат: карта «Ухо» (`MAPS.ear5`), состав — docs/chapter3-build-2026-12-05.md: основа — волны уровня 4, Регенератор с 8-й волны (≈ 18 % кокков),
      // Плевун с 10-й (≈ 14 % кокков); мини-боссы Тень, Зубной камень, Живучий, Мортира, финальный — Отит; условие «Заложенность» (`conditions.byLevel`).
      // Прочность (`hpScale`) и прочность боссов (`bossTune`) — по лестницам уровня 5 (решение владельца 6 декабря 2026, сообщение 1: ×2,5; сглаживание после Мортиры — в доработках главы 3).
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1. Единицы: множитель. 6,5 (боссы ×2,5 к первой прикидке) — решение владельца 6 декабря 2026, сообщение 1, п. 2
           *  (лестница 7 уровня 5: 2, 4, 4, 2, 3, 2; docs/level5-ladders-2026-12-05.md). */
          hpScale: 6.5,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2 } }, // 3
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1 } }, // 4
        { mix: { coccus: 3, rod: 2, swarm: 12, stealth: 1 }, wall: ['stealth', 3] }, // 5
        { mix: { coccus: 4, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1 } }, // 6
        { mix: { coccus: 5, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1 } }, // 7
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1 } }, // 8
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1 }, wall: ['regen', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1 }, boss: 'shadow', bossTune: { hp: 542 } }, // 10 Тень 542 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1 }, wall: ['splitter', 3] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1 } }, // 14
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 15
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1 }, wall: ['regen', 8] }, // 16
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1 } }, // 17
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1 } }, // 18
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 9, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2 }, boss: 'tartar', bossTune: { hp: 815 } }, // 20 Зубной камень 815 HP
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1 } }, // 21
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1 } }, // 22
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1 }, wall: ['spitter', 6] }, // 23
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1 } }, // 24
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1 } }, // 25
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1 } }, // 27
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1 } }, // 28
        { mix: { coccus: 6, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1 }, wall: ['film', 12] }, // 29
        { mix: { coccus: 9, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2 }, boss: 'hardy', bossTune: { hp: 4500 } }, // 30 Живучий 4500 HP
        { mix: { coccus: 7, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1 } }, // 31
        { mix: { coccus: 7, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1 } }, // 32
        { mix: { coccus: 7, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2 }, wall: ['slick', 4] }, // 33
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2 } }, // 34
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2 } }, // 35
        { mix: { coccus: 9, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2 }, wall: ['spitter', 10] }, // 36
        { mix: { coccus: 9, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2 } }, // 37
        { mix: { coccus: 9, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2 } }, // 38
        { mix: { coccus: 9, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 12, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2 }, boss: 'mortar', bossTune: { hp: 13500 } }, // 40 Мортира 13500 HP
        { mix: { coccus: 12, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2 } }, // 41
        { mix: { coccus: 12, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2 } }, // 42
        { mix: { coccus: 12, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2 }, wall: ['regen', 16] }, // 43
        { mix: { coccus: 12, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2 } }, // 44
        { mix: { coccus: 12, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3 } }, // 45
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 13, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3 } }, // 47
        { mix: { coccus: 13, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3 }, wall: ['stealth', 24] }, // 48
        { mix: { coccus: 14, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3 } }, // 49
        { mix: { coccus: 37, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8 }, boss: 'otitis', bossTune: { hp: 18000 } }, // 50 Отит 18000 HP
          ] as PlanWave[],
        },
      },
      // Уровень 6 (глава 3 «Ухо») — новый формат: карта «Ухо» с двумя входами (`MAPS.ear6`), состав — docs/chapter3-build-2026-12-05.md: основа — волны уровня 4, Регенератор с 4-й волны,
      // Плевун с 6-й, Поглотитель с 15-й (выходит с уровня 6 — docs/stage-7-plan.md, раздел 2); мини-боссы Живучий, Мортира, Вожак палочек, Матка роя, финальный — Отит усиленный (лечится и под ядом, вдвое медленнее); условие «Запас» (`conditions.byLevel`).
      // Прочность (`hpScale`) и прочность боссов (`bossTune`) — по лестницам уровня 6 (цель уровней 2–30, N = 3, контроль N = 5; решение владельца 5 декабря 2026, сообщение 2, п. 5).
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 3,5 — временно (решение владельца 9 декабря 2026, до пересчёта баланса после полного древа; лестницы — docs/level6-ladders-2026-12-06.md); боссы — ×3,5/3 к 250 / 380 / 2 100 / 6 300 / 8 400. Единицы: множитель. */
          hpScale: 3.5,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1 }, boss: 'hardy', bossTune: { hp: 292 } }, // 10 Живучий 292 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1 }, wall: ['splitter', 3] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1 }, wall: ['spitter', 8] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1 }, boss: 'mortar', bossTune: { hp: 443 } }, // 20 Мортира 443 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1 }, boss: 'rodLeader', bossTune: { hp: 2450 } }, // 30 Вожак палочек 2450 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1 }, wall: ['slick', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1 }, boss: 'swarmQueen', bossTune: { hp: 7350 } }, // 40 Матка роя 7350 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3 }, boss: 'otitis', bossTune: { hp: 9800, poisonHealMul: 0.5 } }, // 50 Отит усиленный 9800 HP: лечится и под ядом, вдвое медленнее
          ] as PlanWave[],
        },
      },
      // Уровень 7 (глава 4 «Кожа») — новый формат: карта «Кожа» (`MAPS.skin7`; рубцы, зона темноты), состав — docs/chapter4-build-2026-12-09.md: основа — волны уровня 6, Командир с 6-й волны, Воришка с 10-й;
      // мини-боссы Живучий, Мортира, Генерал, Казначей, финальный — Нарыв; условие «Отёк» (`conditions.byLevel`).
      // Прочность (`hpScale`) 7,0 и боссы ×2 к уровню 6 — временно (решение владельца 9 декабря 2026, сообщение 2: до общего пересчёта баланса после полного древа); лестницы — docs/level7-ladders-2026-12-09.md.
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 7,0 — временно (решение владельца 9 декабря 2026, сообщение 2, до пересчёта баланса после полного древа; лестницы — docs/level7-ladders-2026-12-09.md); боссы — ×2 к уровню 6: 584 / 886 / 4 900 / 14 700 / 19 600. Единицы: множитель. */
          hpScale: 7.0,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1, commander: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1, commander: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, commander: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, commander: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1, thief: 1, commander: 1 }, boss: 'hardy', bossTune: { hp: 584 } }, // 10 Живучий 584 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 }, wall: ['splitter', 3] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 1, commander: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 1, commander: 1 }, wall: ['thief', 6] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 1, commander: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 1, commander: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 1, commander: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 2, commander: 1 }, boss: 'mortar', bossTune: { hp: 886 } }, // 20 Мортира 886 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 2, commander: 1 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 2, commander: 1 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 }, boss: 'general', bossTune: { hp: 4900 } }, // 30 Генерал 4900 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 }, wall: ['slick', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 3, commander: 2 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 3, commander: 2 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 }, boss: 'treasurer', bossTune: { hp: 14700 } }, // 40 Казначей 14700 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 4, commander: 2 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 4, commander: 2 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 4, commander: 2 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 4, commander: 2 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1, thief: 4, commander: 2 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3, thief: 8, commander: 4 }, boss: 'abscess', bossTune: { hp: 19600 } }, // 50 Нарыв 19600 HP
          ] as PlanWave[],
        },
      },
      // Уровень 8 (глава 4 «Кожа») — новый формат: карта «Кожа» с тремя входами (`MAPS.skin8`), состав — docs/chapter4-build-2026-12-09.md: основа — волны уровня 6, Командир с 3-й волны, Воришка с 4-й;
      // мини-боссы Генерал, Казначей, Вожак палочек, Матка роя, финальный — Нарыв усиленный (крадёт 10 % монет на каждой фазе); условие «Корка» (`conditions.byLevel`).
      // Прочность (`hpScale`) 8,25 и боссы ×8,25/3,5 к уровню 6 — временно (решение владельца 10 декабря 2026: до общего пересчёта баланса после полного древа); лестницы — docs/level8-ladders-2026-12-10.md.
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 8,25 — временно (решение владельца 10 декабря 2026, до пересчёта баланса после полного древа; лестницы — docs/level8-ladders-2026-12-10.md); боссы — ×8,25/3,5 к уровню 6: 688 / 1 044 / 5 775 / 17 325 / 23 100. Единицы: множитель. */
          hpScale: 8.25,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2, commander: 1 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1, thief: 1, commander: 1 }, boss: 'general', bossTune: { hp: 688 } }, // 10 Генерал 688 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 }, wall: ['thief', 5] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1, thief: 2, commander: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 }, wall: ['spitter', 8] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 2, commander: 1 }, boss: 'treasurer', bossTune: { hp: 1044 } }, // 20 Казначей 1044 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 }, boss: 'rodLeader', bossTune: { hp: 5775 } }, // 30 Вожак палочек 5775 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2 }, wall: ['commander', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 }, boss: 'swarmQueen', bossTune: { hp: 17325 } }, // 40 Матка роя 17325 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1, thief: 5, commander: 2 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3, thief: 8, commander: 4 }, boss: 'abscess', bossTune: { hp: 23100, phaseStealShare: 0.1 } }, // 50 Нарыв усиленный 23100 HP: крадёт 10 % монет на каждой фазе
          ] as PlanWave[],
        },
      },
      // Уровень 9 (глава 5 «Лёгкие») — новый формат: карта «Лёгкие» с двумя входами-бронхами (`MAPS.lungs9`; течение на ветвях), состав — docs/chapter5-build-2026-12-13.md: основа — волны уровня 8,
      // Носитель по одному раз в 5 волн с 5-й, Матка с 8-й (чаще к концу); мини-боссы Генерал, Казначей, Сундук, Матка роя, финальный — Каверна; условие «Чих» (`conditions.byLevel`).
      // Прочность (`hpScale`) 7,0 и боссы ×2 к уровню 6 — временно (решение владельца 14 декабря 2026: до общего пересчёта баланса после полного древа); лестницы — docs/level9-ladders-2026-12-14.md.
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 7,0 — временно (решение владельца 14 декабря 2026, до пересчёта баланса после полного древа; лестницы — docs/level9-ladders-2026-12-14.md); боссы — ×2 к уровню 6: 584 / 886 / 4 900 / 14 700 / 19 600. Единицы: множитель. */
          hpScale: 7.0,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2, commander: 1 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, carrier: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1, thief: 1, commander: 1, carrier: 1, brood: 1 }, boss: 'general', bossTune: { hp: 584 } }, // 10 Генерал 584 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 }, wall: ['thief', 5] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1, thief: 2, commander: 1, brood: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, carrier: 1, brood: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 }, wall: ['spitter', 8] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 2, commander: 1, carrier: 1, brood: 2 }, boss: 'treasurer', bossTune: { hp: 886 } }, // 20 Казначей 886 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 2 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 2 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 2 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, carrier: 1, brood: 2 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, carrier: 1, brood: 2 }, boss: 'chest', bossTune: { hp: 4900 } }, // 30 Сундук 4900 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, brood: 2 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, brood: 2 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, brood: 2 }, wall: ['commander', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 2 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, brood: 3 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, brood: 3 }, boss: 'swarmQueen', bossTune: { hp: 14700 } }, // 40 Матка роя 14700 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1, thief: 5, commander: 2, brood: 3 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, carrier: 1, brood: 3 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3, thief: 8, commander: 4, carrier: 1, brood: 6 }, boss: 'cavity', bossTune: { hp: 19600 } }, // 50 Каверна 19600 HP
          ] as PlanWave[],
        },
      },
      // Уровень 10 (глава 5 «Лёгкие») — новый формат: карта «Лёгкие» с тремя входами (`MAPS.lungs10`), состав — docs/chapter5-build-2026-12-13.md: основа — волны уровня 8,
      // Носитель по одному раз в 5 волн с 5-й, Матка с 4-й (чаще к концу); мини-боссы Сундук, Мортира, Мать спор, Казначей, финальный — Каверна усиленная (две капсулы подряд); условие «Глубокий вдох».
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 7,25 — временно (решение владельца 15 декабря 2026, до пересчёта баланса после полного древа; лестницы — docs/level10-ladders-2026-12-14.md); боссы — ×7,25/3,5 к уровню 6: 605 / 918 / 5 075 / 15 225 / 20 300. Единицы: множитель. */
          hpScale: 7.25,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2, commander: 1 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, brood: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, carrier: 1, brood: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1, thief: 1, commander: 1, carrier: 1, brood: 1 }, boss: 'chest', bossTune: { hp: 605 } }, // 10 Сундук 605 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, brood: 1 }, wall: ['thief', 5] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1, thief: 2, commander: 1, brood: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, carrier: 1, brood: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 }, wall: ['spitter', 8] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 2, commander: 1, carrier: 1, brood: 2 }, boss: 'mortar', bossTune: { hp: 918 } }, // 20 Мортира 918 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 2 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 2 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, brood: 2 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, carrier: 1, brood: 2 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, brood: 2 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, carrier: 1, brood: 2 }, boss: 'sporeMother', bossTune: { hp: 5075 } }, // 30 Мать спор 5075 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, brood: 2 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, brood: 2 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, brood: 2 }, wall: ['commander', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 2 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, brood: 3 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, brood: 3 }, boss: 'treasurer', bossTune: { hp: 15225 } }, // 40 Казначей 15225 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, brood: 3 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1, thief: 5, commander: 2, brood: 3 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, carrier: 1, brood: 3 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, brood: 3 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3, thief: 8, commander: 4, carrier: 1, brood: 6 }, boss: 'cavity', bossTune: { hp: 20300, capsuleChain: 2 } }, // 50 Каверна усиленная 20300 HP
          ] as PlanWave[],
        },
      },
      // Уровень 11 (глава 6 «Желудок») — новый формат: карта «Желудок» с одним входом (`MAPS.stomach11`), состав — docs/chapter6-build-2026-12-15.md: основа — волны уровня 10
      // (Матка заменена Токсином), Таран с 8-й волны (через волну, с 30-й — по два); мини-боссы Генерал, Сундук, Ядовитое облако, Казначей, финальный — Кислотник; условие «Кислая среда».
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 8,75 — временно (решение владельца 15 декабря 2026, вариант A; пересчёт после полного древа — docs/balance-recalc-questions.md, п. 7); боссы ×2,5 к 292 / 443 / 2 450 / 7 350 / 9 800: 730 / 1 108 / 6 125 / 18 375 / 24 500. Единицы: множитель. */
          hpScale: 8.75,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2, commander: 1 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, toxin: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, carrier: 1, toxin: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1, ram: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1, thief: 1, commander: 1, carrier: 1, toxin: 1, ram: 1 }, boss: 'general', bossTune: { hp: 730 } }, // 10 Генерал 730 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1, ram: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 }, wall: ['thief', 5] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1, thief: 2, commander: 1, toxin: 1, ram: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, carrier: 1, toxin: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1, ram: 1 }, wall: ['spitter', 8] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1, ram: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 2, commander: 1, carrier: 1, toxin: 2, ram: 1 }, boss: 'chest', bossTune: { hp: 1108 } }, // 20 Сундук 1108 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 2 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 2, ram: 1 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 2 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2, ram: 1 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, carrier: 1, toxin: 2 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2, ram: 1 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2, ram: 1 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, carrier: 1, toxin: 2, ram: 2 }, boss: 'toxicCloud', bossTune: { hp: 6125 } }, // 30 Ядовитое облако 6125 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, toxin: 2, ram: 2 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, toxin: 2, ram: 2 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, toxin: 2, ram: 2 }, wall: ['commander', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 2, ram: 2 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, toxin: 3, ram: 2 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, toxin: 3, ram: 2 }, boss: 'treasurer', bossTune: { hp: 18375 } }, // 40 Казначей 18375 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, carrier: 1, toxin: 3, ram: 2 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3, thief: 8, commander: 4, carrier: 1, toxin: 6, ram: 4 }, boss: 'acidifier', bossTune: { hp: 24500 } }, // 50 Кислотник 24500 HP
          ] as PlanWave[],
        },
      },
      // Уровень 12 (глава 6 «Желудок») — новый формат: карта «Желудок» с двумя входами (`MAPS.stomach12`), состав — docs/chapter6-build-2026-12-15.md: основа — волны уровня 10
      // (Матка заменена Токсином), Таран с 4-й волны (через волну, с 20-й — по два); мини-боссы Бульдозер, Ядовитое облако, Мортира, Сундук, финальный — Кислотник усиленный (облака вдвое шире); условие «Голод».
      {
        plan: {
          startCoins: 200,
          pauseSec: 4,
          spawnBaseSec: 8,
          spawnPerWaveSec: 0.6,
          spawnMaxSec: 30,
          miniBossSec: 15,
          bossSec: 75,
          wallGapSec: 0.4,
          bossEnterShare: 0.5,
          incomeBase: 25,
          incomePerWave: 7,
          incomeMiniBoss: 60,
          /** Множитель прочности всех видов к форме уровня 1: 8,0 — временно (решение владельца 16 декабря 2026, вариант A; пересчёт после полного древа — docs/balance-recalc-questions.md, п. 8); боссы ×8/3,5 к 292 / 443 / 2 450 / 7 350 / 9 800: 667 / 1 013 / 5 600 / 16 800 / 22 400. Единицы: множитель. */
          hpScale: 8,
          hpFlatUntil: 8,
          hpExp: 1.75,
          hpLateFrom: 30,
          hpLateExp: 1.0,
          armorPerWave: 0.04,
          hardWalls: { runnerSlow: 1, armoredPierce: 1, slickBeam: 1, slickMemory: 0, bossArea: 1 },
          waves: [
        { mix: { coccus: 5 } }, // 1
        { mix: { coccus: 2, rod: 1 } }, // 2
        { mix: { coccus: 3, rod: 2, commander: 1 } }, // 3
        { mix: { coccus: 1, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, toxin: 1, ram: 1 } }, // 4
        { mix: { coccus: 2, rod: 2, swarm: 12, stealth: 1, regen: 1, thief: 1, commander: 1, carrier: 1, toxin: 1 }, wall: ['regen', 3] }, // 5
        { mix: { coccus: 2, rod: 3, swarm: 12, runner: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1, ram: 1 } }, // 6
        { mix: { coccus: 3, rod: 3, swarm: 12, runner: 3, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 } }, // 7
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1, ram: 1 } }, // 8
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 }, wall: ['spitter', 4] }, // 9
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, stealth: 2, film: 2, regen: 1, spitter: 1, thief: 1, commander: 1, carrier: 1, toxin: 1, ram: 1 }, boss: 'bulldozer', bossTune: { hp: 667 } }, // 10 Бульдозер 667 HP
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 } }, // 11
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1, ram: 1 } }, // 12
        { mix: { coccus: 4, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, stealth: 1, film: 1, regen: 1, spitter: 1, thief: 1, commander: 1, toxin: 1 }, wall: ['thief', 5] }, // 13
        { mix: { coccus: 5, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, stealth: 2, film: 1, regen: 1, spitter: 1, thief: 2, commander: 1, toxin: 1, ram: 1 } }, // 14
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, carrier: 1, toxin: 1 } }, // 15
        { mix: { coccus: 3, rod: 4, swarm: 12, runner: 3, spore: 2, splitter: 2, healer: 1, armored: 1, stealth: 1, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1, ram: 1 }, wall: ['spitter', 8] }, // 16
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1 } }, // 17
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1, ram: 1 } }, // 18
        { mix: { coccus: 4, rod: 5, swarm: 12, runner: 4, spore: 2, splitter: 2, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 1, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 1 }, wall: ['armored', 2] }, // 19
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 2, commander: 1, carrier: 1, toxin: 2, ram: 2 }, boss: 'toxicCloud', bossTune: { hp: 1013 } }, // 20 Ядовитое облако 1013 HP
        { mix: { coccus: 4, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 2 } }, // 21
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 2, ram: 2 } }, // 22
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 4, spore: 3, splitter: 3, healer: 1, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 2, commander: 1, toxin: 2 }, wall: ['regen', 10] }, // 23
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2, ram: 2 } }, // 24
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, carrier: 1, toxin: 2 } }, // 25
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2, ram: 2 }, wall: ['leaper', 10] }, // 26
        { mix: { coccus: 5, rod: 7, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2 } }, // 27
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 2, slick: 2, stealth: 2, film: 2, regen: 1, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2, ram: 2 } }, // 28
        { mix: { coccus: 5, rod: 6, swarm: 12, runner: 5, spore: 3, splitter: 3, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 2, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 1, toxin: 2 }, wall: ['spitter', 12] }, // 29
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, carrier: 1, toxin: 2, ram: 2 }, boss: 'mortar', bossTune: { hp: 5600 } }, // 30 Мортира 5600 HP
        { mix: { coccus: 6, rod: 7, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 1, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, toxin: 2, ram: 2 } }, // 31
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 1, phago: 1, thief: 3, commander: 2, toxin: 2, ram: 2 } }, // 32
        { mix: { coccus: 6, rod: 8, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 2, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 3, commander: 2, toxin: 2, ram: 2 }, wall: ['commander', 4] }, // 33
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 6, spore: 4, splitter: 4, healer: 2, armored: 2, leaper: 3, slick: 3, stealth: 3, film: 2, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 2, ram: 2 } }, // 34
        { mix: { coccus: 7, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, toxin: 3, ram: 2 } }, // 35
        { mix: { coccus: 8, rod: 9, swarm: 12, runner: 7, spore: 5, splitter: 5, healer: 2, armored: 2, leaper: 4, slick: 3, stealth: 3, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 }, wall: ['regen', 14] }, // 36
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 2, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 37
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 38
        { mix: { coccus: 8, rod: 10, swarm: 12, runner: 8, spore: 5, splitter: 5, healer: 3, armored: 2, leaper: 4, slick: 3, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 }, wall: ['rod', 11] }, // 39
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, carrier: 1, toxin: 3, ram: 2 }, boss: 'chest', bossTune: { hp: 16800 } }, // 40 Сундук 16800 HP
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 41
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 3, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 } }, // 42
        { mix: { coccus: 11, rod: 12, swarm: 24, runner: 9, spore: 6, splitter: 6, healer: 3, armored: 2, leaper: 5, slick: 4, stealth: 4, film: 4, regen: 3, spitter: 2, phago: 1, thief: 4, commander: 2, toxin: 3, ram: 2 }, wall: ['spitter', 16] }, // 43
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 2, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 } }, // 44
        { mix: { coccus: 11, rod: 13, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, carrier: 1, toxin: 3, ram: 2 } }, // 45
        { mix: { coccus: 11, rod: 14, swarm: 24, runner: 10, spore: 7, splitter: 7, healer: 3, armored: 3, leaper: 5, slick: 4, stealth: 5, film: 4, regen: 3, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 }, wall: ['runner', 29] }, // 46
        { mix: { coccus: 12, rod: 14, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 } }, // 47
        { mix: { coccus: 12, rod: 15, swarm: 24, runner: 11, spore: 7, splitter: 7, healer: 4, armored: 3, leaper: 6, slick: 4, stealth: 5, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 }, wall: ['regen', 24] }, // 48
        { mix: { coccus: 13, rod: 16, swarm: 24, runner: 12, spore: 8, splitter: 8, healer: 4, armored: 3, leaper: 6, slick: 5, stealth: 6, film: 4, regen: 4, spitter: 3, phago: 1, thief: 5, commander: 2, toxin: 3, ram: 2 } }, // 49
        { mix: { coccus: 34, rod: 40, swarm: 60, runner: 30, spore: 20, splitter: 20, healer: 10, armored: 8, leaper: 16, slick: 12, stealth: 14, film: 11, regen: 10, spitter: 8, phago: 3, thief: 8, commander: 4, carrier: 1, toxin: 6, ram: 4 }, boss: 'acidifier', bossTune: { hp: 22400, cloudRadiusMul: 2 } }, // 50 Кислотник усиленный 22400 HP: облака вдвое шире
          ] as PlanWave[],
        },
      },
    ] as LevelSpec[],
  },

  // ------------------------------------------------------------
  //  БАШНИ (таблица: одна строка — одна башня; новая башня = новая строка)
  // ------------------------------------------------------------
  //  Колонки:
  //   price          — цена в монетах
  //   range          — радиус стрельбы, пикселей (клетка = 77,25 px, то есть 200 ≈ две с половиной клетки); у башни с лучом ('beam') радиуса нет — 0
  //   damage         — сколько HP снимает один выстрел (каждой задетой бактерии; у бронированных броня вычитается, см. combat)
  //   cooldownMs     — пауза между выстрелами, мс
  //   projectileSpeed— скорость снаряда, пикселей в секунду
  //  Способ стрельбы — колонка targeting (КАК бьёт) и side (КУДА смотрит):
  //   targeting:
  //     'radius' — каждый выстрел по одной бактерии из тех, что в радиусе (выбирается ближайшая к организму);
  //     'area'   — снаряд летит в цель и взрывается: в круге blastRadius вокруг места взрыва полный урон получают только blastFullTargets ближайших к центру бактерий, остальные — урон × blastRestMul (см. ниже);
  //     'puddle' — НЕ бьёт бактерий: бросает на дорожку (впереди идущей бактерии) лужу, в которой бактерии замедляются;
  //     'beam'   — НАПРАВЛЕННЫЙ ЛУЧ: игрок поворачивает башню (тап по башне — на 45°), башня бьёт очередью по линии через всю карту;
  //     'snipe'  — как 'radius', но цель — самая прочная (по текущему HP) бактерия в радиусе (Ампула: огромный радиус, редкий сильный выстрел);
  //     'poison' — как 'radius' (цель — ближайшая к организму), но снаряд не бьёт, а накладывает яд (см. dotPerSec, dotSec);
  //     'cone'   — КОНУС СВЕТА (Лампа): снарядов нет, башня смотрит на ближайшую к организму бактерию в радиусе и каждый тик (cooldownMs — пауза между тиками) наносит
  //                damage (за тик, броня вычитается из каждого тика) ВСЕМ бактериям в конусе: длина — range, угол — coneDeg; скрытных видит полностью;
  //     'aura'   — АУРА (Витамин): сама не стреляет; башни в радиусе range (расстояние между центрами) ждут паузу между выстрелами × auraMul (меньше 1 — быстрее);
  //                у нескольких Витаминов берётся сильнейший (не складываются); Витамин в облаке Токсина или заглушенный спорой не действует.
  //   side (для 'radius' и 'area'; «вперёд/назад» считается по дорожкам — расстояние до организма у башни и у бактерии):
  //     'both' — любых в радиусе; 'forward' — только тех, кто ещё не дошёл до башни; 'back' — только тех, кто уже прошёл.
  //  Особые свойства (0 — свойства нет):
  //   blastRadius — радиус взрыва, пикселей ('area')
  //   slowFactor, slowSec — замедление: бактерия идёт в slowFactor раз медленнее (0.4 = на 60 % медленнее); slowSec — сколько секунд
  //                         замедление держится после того, как бактерия вышла из лужи ('puddle')
  //   puddleRadius, puddleSec, puddleLeadPx — лужа ('puddle'): радиус, сколько секунд живёт, на сколько пикселей впереди бактерии кладётся
  //   beamPulses, beamGapMs, beamLengthPx, beamHalfWidthPx — луч ('beam'): сколько ударов в очереди, пауза между ними, длина луча
  //                         (больше диагонали карты: луч идёт до её края), полуширина попадания (к радиусу бактерии прибавляется)
  //   dotPerSec, dotSec — ЯД ('poison'): сколько HP в секунду снимает яд и сколько секунд он идёт. Яд броню не учитывает; новый укол продлевает время до полного
  //                         и берёт большую силу (не складывается); отравленная бактерия не лечится (лекарь, самолечение регенератора не работают).
  //   coneDeg           — угол конуса, градусов ('cone'; у остальных башен 0)
  //   auraMul, auraStep — АУРА ('aura'): множитель паузы башен в радиусе у Витамина 1-го уровня (0.8 = пауза на 20 % короче) и на сколько он уменьшается с каждым следующим
  //                       уровнем (0.05: 0.8 / 0.75 / 0.7 / 0.65); у остальных башен auraMul 1, auraStep 0
  //   freezeSec         — ЗАМОРОЗКА ('freeze', Холод): на сколько секунд замерзают все бактерии в радиусе (стоят на месте); у остальных башен 0. С уровнем башни растёт медленно (`freezeLevelPower`)
  //   blastFullTargets, blastRestMul — ОГРАНИЧЕНИЕ ВЗРЫВА ПО ПЛОЩАДИ ('area', Шипучка): из бактерий, которых касается круг взрыва, ПОЛНЫЙ урон получают blastFullTargets ближайших к центру взрыва
  //                         (при равенстве расстояний — с меньшим номером), остальные в круге — урон × blastRestMul (0.35 = 35 %); «Кислота» (мутация) накладывается только первым.
  //                         Относится к каждому взрыву отдельно (цепной взрыв считается заново). Радиус взрыва (улучшения, мутация «Большой взрыв») число целей с полным уроном НЕ меняет.
  //                         blastFullTargets 0 — не ограничено (у остальных башен 0 и blastRestMul 1)
  //   lightSec              — ПОДСВЕТКА СКРЫТНЫХ (Лампа): каждую скрытную бактерию в круге радиуса range башни (а не только в конусе) Лампа подсвечивает; подсвеченную остальные башни видят на ПОЛНОМ радиусе (а не на доле stealth типа),
  //                         подсветка держится ещё lightSec секунд после выхода из круга; несколько Ламп не складываются; 0 — башня не подсвечивает (все башни кроме Лампы)
  //   trapSec, trapDps  — ЛОВУШКА ('trap', Пластырь): на сколько секунд бактерия приклеивается к месту и сколько HP в секунду теряет (броню не учитывает); у остальных башен 0
  //   'freeze' — ХОЛОД: когда в радиусе есть хотя бы одна бактерия, которая может замёрзнуть, и пауза прошла, замораживает ВСЕХ бактерий в радиусе (кроме `freezeImmune`);
  //   'trap'   — ПЛАСТЫРЬ: когда в радиусе есть бактерия, которая может прилипнуть, кладёт на дорожку под первую (ближайшую к организму) ловушку (кроме `trapImmune`; с мутацией — под несколько).
  towers: {
    /** Таблетка — базовая башня: дёшево, бьёт одну бактерию в радиусе. Слаба против брони (урон 1 — броня 2 почти не пробивается). */
    pill: {
      price: 70,
      range: 200,
      damage: 1,
      cooldownMs: 1000,
      projectileSpeed: 620,
      targeting: 'radius' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Сироп — не стреляет по бактериям: бросает на дорожку лужу, в которой все идут на 60 % медленнее. Урона нет; нужен там, где остальные не успевают (быстрые, броня). */
    syrup: {
      price: 100,
      range: 210,
      damage: 0,
      cooldownMs: 2200,
      projectileSpeed: 520,
      targeting: 'puddle' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 0.4,
      slowSec: 0.6,
      puddleRadius: 62,
      puddleSec: 7,
      puddleLeadPx: 130,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Шипучка — взрыв по малой площади: медленный снаряд, большой урон бактериям в маленьком круге: первым пяти (ближайшим к центру) — полный, остальным — 35 %. Убийца кучек (Рой, дети делящейся);
     *  по одиночным слабее Таблетки. Ограничение по площади введено по решению владельца 11 октября 2026: без него одни Шипучки проходили любой уровень. */
    fizz: {
      price: 140,
      range: 210,
      damage: 3,
      cooldownMs: 2600,
      projectileSpeed: 420,
      targeting: 'area' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 55,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 5,
      blastRestMul: 0.35,
      lightSec: 0,
    },
    /** Шприц — направленный луч: игрок задаёт направление (тап по правой половине башни — поворот на 45° по часовой стрелке, по левой — против),
     *  башня бьёт очередью по линии через всю карту, всех на линии. Радиуса действия у Шприца нет (range 0): луч идёт до края карты (beamLengthPx больше
     *  диагонали карты). Очередь — два удара по 3 (урон 3 против брони 2 даёт 1 — настоящую броню пробивает мутация «Бронебойный»); ставить надо вдоль
     *  прямого участка дороги. Ослаблен по просьбе владельца (было: цена 150, урон 5, три удара — слишком сильный, а Шипучка рядом теряла смысл). */
    syringe: {
      price: 200,
      range: 0,
      damage: 3,
      cooldownMs: 2400,
      projectileSpeed: 0,
      targeting: 'beam' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 2,
      beamGapMs: 180,
      beamLengthPx: 3000,
      beamHalfWidthPx: 10,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Ампула — снайпер: огромный радиус, один сильный выстрел в самую прочную бактерию в радиусе, долго перезаряжается. Убивает гигантов и броненосных ещё на подходе; по рою и толпе бесполезна; дорогая.
     *  Первое приближение (docs/stage-7-plan.md), числа подбирает бот. Открывается на уровне 3. */
    ampule: {
      price: 260,
      range: 520,
      damage: 12,
      cooldownMs: 5500,
      projectileSpeed: 900,
      targeting: 'snipe' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Антибиотик — яд: снаряд ничего не ломает сразу, а отравляет бактерию (1,2 HP/с шесть секунд ≈ 7,2 HP). Яд броню не учитывает, идёт и после гибели башни; отравленный не лечится.
     *  Слаб против быстрых (не успевает). Первое приближение (docs/stage-7-plan.md). Открывается на уровне 6. */
    antibiotic: {
      price: 120,
      range: 190,
      damage: 0,
      cooldownMs: 1800,
      projectileSpeed: 560,
      targeting: 'poison' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 1.2,
      dotSec: 6,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Лампа — детектор (решение владельца 12 октября 2026, docs/lamp-plan.md): подсвечивает скрытных бактерий в круге радиуса range (подсветка держится ещё lightSec секунд), подсвеченных видят все башни на полном радиусе;
     *  урон за тик 0,06 (документ дизайна docs/redesign-2026-10-19.md, п. 4.2: нерф, было 0,1). История: собственный урон слабый: конус света бьёт всех бактерий перед башней, но 1 урона в секунду каждой (0,1 за тик раз в 100 мс; броня вычитается из каждого тика, но не меньше armorMinShare тика). Число 0,1 — наибольшее из сетки 0,05 / 0,1 / 0,2 / 0,3,
     *  при котором одна Лампа + Сироп не выиграла ни одной партии из 6 на уровнях 5, 6 и 10 (замер 12 октября, `expert`; при 0,2 на уровне 10 — 6 побед из 6, при 0,3 на уровне 5 — 3 победы; до этого было 1,4 — 14 урона в секунду).
     *  Открывается на уровне 5. */
    lamp: {
      price: 200,
      range: 200,
      damage: 0.06,
      cooldownMs: 100,
      projectileSpeed: 0,
      targeting: 'cone' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 50,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 1.5,
    },
    /** Витамин — усилитель: сам не стреляет, но башни в радиусе 235 px (равен радиусу слияния; граница — по центру башни) ждут между выстрелами на 20 % меньше
     *  (пауза ×0,8; 2–4 уровни Витамина — ×0,75 / ×0,7 / ×0,65). Несколько Витаминов не складываются: берётся сильнейший. Действует и на Ампулу, и на Антибиотик, и на Лампу (быстрее тики).
     *  Первое приближение (docs/stage-7-plan.md). Открывается на уровне 7. */
    vitamin: {
      price: 150,
      range: 235,
      damage: 0,
      cooldownMs: 0,
      projectileSpeed: 0,
      targeting: 'aura' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 0.8,
      auraStep: 0.05,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Холод — заморозка: раз в 8 с, когда в радиусе есть хотя бы одна бактерия, замораживает ВСЕХ бактерий в радиусе на 1,5 с (стоят на месте). Сам ничего не наносит; останавливает толпу целиком и даёт время
     *  другим башням. Слизень и гигант не замерзают (`types.*.freezeImmune`). Первое приближение (docs/stage-7-plan.md), числа подбирает бот. Открывается на уровне 8. */
    frost: {
      price: 180,
      range: 170,
      damage: 0,
      cooldownMs: 8000,
      projectileSpeed: 0,
      targeting: 'freeze' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 1.5,
      trapSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
      /** Множитель паузы уровня не ниже этого числа (0,75 — пауза Холода на VII–VIII не короче, чем на VI: 6,0 с; иначе заморозка, не дольше половины паузы, на VII–VIII короче, чем на VI; план, раздел 1.1). */
      minCooldownMul: 0.75,
    },
    /** Пластырь — ловушка: раз в 14 с, когда в радиусе есть бактерия, кладёт на дорожку под первую (ближайшую к организму) пластырь: бактерия приклеивается к месту на 3 с и теряет 2 HP/с (≈ 6 HP; броню
     *  не учитывает). Прыгун и слизень не липнут (`types.*.trapImmune`). Держит самую опасную бактерию, пока подходят остальные. Первое приближение (docs/stage-7-plan.md). Открывается на уровне 9. */
    patch: {
      price: 140,
      range: 200,
      damage: 0,
      cooldownMs: 14000,
      projectileSpeed: 0,
      targeting: 'trap' as Targeting,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 3,
      trapDps: 2,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Сыворотка (этап 7, глава 3; docs/content-plan-2026-10-26.md, п. 3; решение владельца 4 декабря 2026, сообщение 2) — антитела: раз в 6 с, когда в радиусе есть бактерия, выпускает antibodyCount антител
     *  на дорожку перед первой (ближайшей к организму) бактерией. Антитела идут по дорожке навстречу бактериям (к входу) со скоростью antibodySpeed px/с, не дальше antibodyPathPx px. Первая встреченная
     *  мелкая (`antibody.smallKinds`, не босс) поглощается — гибнет с наградой; крупную антитело держит на месте trapSec секунд (боссов — × `antibody.bossHoldMul`); после встречи антитело исчезает.
     *  Урона нет. Первое приближение (план, п. 3: «числа — начальные»; замер силы — когда настраиваются уровни главы 3, сообщение 2, п. 3.2). Узел башни — с уровня 5. */
    serum: {
      price: 170,
      range: 190,
      damage: 0,
      cooldownMs: 6000,
      targeting: 'antibody' as Targeting,
      coneDeg: 0,
      trapSec: 1.5,
      projectileSpeed: 0,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
      antibodyCount: 2,
      antibodySpeed: 110,
      antibodyPathPx: 320,
    },
    /** Спрей (этап 7, глава 5) — отброс: раз в 5 с, когда в радиусе есть бактерия, бьёт струёй по конусу coneDeg° в сторону первой бактерии: все в конусе отлетают назад по дорожке на knockPx
     *  пикселей (боссы — × `spray.bossKnockMul`). Урона нет. Первое приближение (план, п. 3). Узел башни — с уровня 9. */
    spray: {
      price: 190,
      range: 170,
      damage: 0,
      cooldownMs: 5000,
      targeting: 'knockback' as Targeting,
      coneDeg: 60,
      trapSec: 0,
      projectileSpeed: 0,
      side: 'both' as TowerSide,
      blastRadius: 0,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapDps: 0,
      blastFullTargets: 0,
      blastRestMul: 1,
      lightSec: 0,
      knockPx: 60,
    },
    /** Пробиотик (этап 7, глава 7; docs/content-plan-2026-10-26.md, п. 3; решение владельца 4 декабря 2026, сообщение 2) — доход: не стреляет; в начале каждой волны приносит incomeBase монет
     *  (уровень слияния L — × incomeLevelMul^(L − 1)); доход × кривая наград волны (`economy.rewardCurve`), как награда за бактерий (поправка 3.2 решения 28 октября 2026). range — радиус соседства
     *  («Симбиоз», «Сообщество», опыт). Первое приближение (замер — когда настраиваются уровни главы 7, сообщение 2, п. 3.2). Узел башни — с уровня 13. */
    probiotic: {
      price: 160,
      range: 160,
      damage: 0,
      cooldownMs: 0,
      targeting: 'income' as Targeting,
      blastRadius: 0,
      blastFullTargets: 0,
      projectileSpeed: 0,
      side: 'both' as TowerSide,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastRestMul: 1,
      lightSec: 0,
      incomeBase: 8,
      incomeLevelMul: 1.8,
    },
    /** Капельница (этап 7, глава 9) — капля в любую точку карты: раз в 4,5 с падает на самую плотную группу бактерий (центр — бактерия, у которой больше всего соседей в радиусе blastRadius);
     *  через `drip.fallMs` бьёт всех в круге на damage (броня вычитается). Дальность — радиус капли (узел «Широкая капля»). Первое приближение. Узел башни — с уровня 17. */
    drip: {
      price: 220,
      range: 4000,
      damage: 14,
      cooldownMs: 4500,
      targeting: 'drip' as Targeting,
      blastRadius: 70,
      blastFullTargets: 0,
      projectileSpeed: 0,
      side: 'both' as TowerSide,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
    /** Вакцина (этап 7, глава 11) — не бьёт: раз в cooldownMs метит всех бактерий в радиусе range; меченые markSec секунд получают от всех башен ×markMul урона.
     *  «Сильнее против вида»: после `vaccine.memoryKills` убитых одного вида за попытку (пока стоит Вакцина) все башни бьют этот вид ×`vaccine.memoryMul`. Первое приближение. Узел башни — с уровня 21. */
    vaccine: {
      price: 240,
      range: 170,
      damage: 0,
      cooldownMs: 3000,
      targeting: 'mark' as Targeting,
      blastRadius: 0,
      blastFullTargets: 0,
      projectileSpeed: 0,
      side: 'both' as TowerSide,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 0,
      trapDps: 0,
      blastRestMul: 1,
      lightSec: 0,
      markMul: 1.25,
      markSec: 5,
    },
    /** Сорбент (этап 7, глава 13) — не бьёт: раз в cooldownMs стягивает бактерий в радиусе range (кроме боссов и мини-боссов) в одну точку дорожки — к той, что ближе всех к организму;
     *  стянутые стоят trapSec секунд; облака токсина в радиусе исчезают. Первое приближение. Узел башни — с уровня 25. */
    sorbent: {
      price: 260,
      range: 160,
      damage: 0,
      cooldownMs: 7000,
      targeting: 'pull' as Targeting,
      blastRadius: 0,
      blastFullTargets: 0,
      projectileSpeed: 0,
      side: 'both' as TowerSide,
      slowFactor: 1,
      slowSec: 0,
      puddleRadius: 0,
      puddleSec: 0,
      puddleLeadPx: 0,
      beamPulses: 0,
      beamGapMs: 0,
      beamLengthPx: 0,
      beamHalfWidthPx: 0,
      dotPerSec: 0,
      dotSec: 0,
      coneDeg: 0,
      auraMul: 1,
      auraStep: 0,
      freezeSec: 0,
      trapSec: 1,
      trapDps: 0,
      blastRestMul: 1,
      lightSec: 0,
    },
  },

  // ------------------------------------------------------------
  //  УРОВНИ БАШЕН И МУТАЦИИ (этап 4: слияние)
  // ------------------------------------------------------------
  //  Две одинаковые башни одного уровня сливаются в одну уровнем выше (бесплатно; результат — в клетке, по которой тапнули вторым). Уровней столько,
  //  сколько строк в `towerLevels`. Башня уровня L стоит (для продажи) цены × 2^(L−1): в неё «вложено» столько обычных башен.
  //  Колонки строки уровня:
  //   damageMul     — множитель урона (у Сиропа урона нет: вместо него растут лужа и замедление, см. ниже)
  //   cooldownMul   — множитель паузы между выстрелами (меньше — быстрее)
  //   reachMul      — множитель радиуса стрельбы, радиуса взрыва и радиуса лужи
  //   pulsesAdd     — ударов в очереди луча (Шприц) сверх обычных
  //   slowPower     — замедление лужи Сиропа возводится в эту степень (1 — как у уровня 1; больше — сильнее: 0.4 → 0.4^1.25 ≈ 0.32)
  //   puddleSecMul  — множитель времени жизни лужи
  towerLevels: [
    { damageMul: 1, cooldownMul: 1, reachMul: 1, pulsesAdd: 0, slowPower: 1, puddleSecMul: 1 },
    { damageMul: 1.9, cooldownMul: 0.95, reachMul: 1.04, pulsesAdd: 0, slowPower: 1.15, puddleSecMul: 1.15 },
    { damageMul: 3.6, cooldownMul: 0.9, reachMul: 1.08, pulsesAdd: 0, slowPower: 1.3, puddleSecMul: 1.3 },
    { damageMul: 6.4, cooldownMul: 0.85, reachMul: 1.12, pulsesAdd: 1, slowPower: 1.45, puddleSecMul: 1.45 },
    // V–VIII (план docs/tower-levels-xp-plan-2026-10-24.md, раздел 1; решение владельца 25 октября 2026, п. 6, 9): урон ×1,75 за уровень, пауза −0,05, радиус +0,04, замедление и время лужи +0,15
    { damageMul: 11.2, cooldownMul: 0.8, reachMul: 1.16, pulsesAdd: 1, slowPower: 1.6, puddleSecMul: 1.6 },
    { damageMul: 19.6, cooldownMul: 0.75, reachMul: 1.2, pulsesAdd: 2, slowPower: 1.75, puddleSecMul: 1.75 },
    { damageMul: 34.3, cooldownMul: 0.7, reachMul: 1.24, pulsesAdd: 2, slowPower: 1.9, puddleSecMul: 1.9 },
    { damageMul: 60, cooldownMul: 0.65, reachMul: 1.28, pulsesAdd: 2, slowPower: 2.05, puddleSecMul: 2.05 },
  ],
  /** Пределы роста по уровням игры (решение владельца 26 октября 2026, сообщение 4, п. 3: п. 5 плана `docs/levels30-enemies-plan-2026-10-26.md` принят): с уровня игры `fromLevel` —
   *  наибольший уровень слияния `merge` (не выше числа строк `towerLevels`) и ранг опыта `rank` (звёзды ранга; действует вместе с рангами опыта). Строки — по возрастанию `fromLevel`.
   *  Недоступное — серое, без текста: кнопка «Слить» у башни на пределе серая. Максимум (VIII, ★8) — с 15-го уровня. */
  growthLimits: [
    { fromLevel: 1, merge: 5, rank: 4 },
    { fromLevel: 5, merge: 6, rank: 5 },
    { fromLevel: 10, merge: 7, rank: 6 },
    { fromLevel: 13, merge: 7, rank: 7 },
    { fromLevel: 15, merge: 8, rank: 8 },
  ] as { fromLevel: number; merge: number; rank: number }[],
  /** Опыт башен в партии (план docs/tower-levels-xp-plan-2026-10-24.md, раздел 2): vitaminShare — доля опыта, начисленного башне в ауре Витамина, которую получает сам Витамин (доля от 0 до 1). Опыт нужен замеру (qa/bot.mjs), рангов и улучшений от него пока нет. */
  xp: { vitaminShare: 0.25 },
  /**
   * Ранги опыта ★1–★8 (план `docs/tower-levels-xp-plan-2026-10-24.md`, раздел 3; решение владельца 29 октября 2026, сообщение 1, пп. 1–2). Ранг — сколько порогов `thresholds`
   * (очки опыта) башня прошла, но не выше предела ранга уровня игры (`growthLimits.rank`). ★1–★4 — окончательно, ★5–★8 — предварительно (перепроверить на уровнях 5 и 15).
   * `byTower` — что даёт каждый ранг ★1…★8 этой башни (по порядку), действия складываются: *Mul — множитель (×), *Add — прибавка; лестница вида: ★1 дальность, ★2 скорострельность,
   * ★3 сила, ★4 особое умение, ★5 сила, ★6 скорострельность, ★7 дальность, ★8 второе умение (раздел 3.1 — где параметр упирается в потолок, ранг даёт другой; раздел 3.2 — умения).
   *   rangeMul — радиус (у Лампы — конуса, у Витамина — ауры); cooldownMul — пауза; damageMul — урон (у Шипучки — взрыва, у Лампы — за тик); dotPerSecMul, dotSecMul — сила и время яда;
   *   puddleSecMul — время лужи; slowSecAdd — замедление после выхода из лужи держится дольше, с; beamWidthMul — ширина луча Шприца; blastMul — радиус взрыва; trapSecMul, trapDpsMul — ловушка;
   *   xpShareAdd — доля опыта соседей у Витамина (к `xp.vitaminShare`); nthShot / nthMul — каждый N-й выстрел Таблетки сильнее (×; ★8 заменяет число ★4); centerMul — цель в центре взрыва;
   *   firstHitMul / lastHitMul — первый / последний удар очереди Шприца; bossMul — урон Ампулы по мини-боссам и боссу (★8 заменяет ★4); auraXpMul — башни в ауре получают больше опыта;
   *   noHealFrozen — замороженная бактерия не лечится (1 — да). `dpsCap` — урон в секунду от рангов не выше этого множителя к башне без рангов (раздел 4).
   */
  ranks: {
    thresholds: [30, 90, 250, 550, 1000, 1600, 2500, 3800] as number[],
    dpsCap: 1.5,
    byTower: {
      pill: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { damageMul: 1.1 }, { nthShot: 5, nthMul: 1.2 }, { damageMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { nthMul: 1.4 }],
      syrup: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { puddleSecMul: 1.1 }, { puddleSecMul: 1.15 }, { puddleSecMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { slowSecAdd: 0.5 }],
      fizz: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { damageMul: 1.1 }, { blastMul: 1.12 }, { damageMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { centerMul: 1.25 }],
      syringe: [{ beamWidthMul: 1.1 }, { cooldownMul: 0.95 }, { damageMul: 1.1 }, { firstHitMul: 1.25 }, { damageMul: 1.1 }, { cooldownMul: 0.95 }, { beamWidthMul: 1.1 }, { lastHitMul: 1.25 }],
      ampule: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { damageMul: 1.1 }, { bossMul: 1.15 }, { damageMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { bossMul: 1.3 }],
      antibiotic: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { dotPerSecMul: 1.1 }, { dotSecMul: 1.25 }, { dotPerSecMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { dotPerSecMul: 1.15 }],
      lamp: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { damageMul: 1.1 }, { damageMul: 1.1 }, { damageMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { rangeMul: 1.12 }],
      vitamin: [{ rangeMul: 1.06 }, { rangeMul: 1.06 }, { xpShareAdd: 0.05 }, { rangeMul: 1.12 }, { xpShareAdd: 0.05 }, { rangeMul: 1.06 }, { rangeMul: 1.06 }, { auraXpMul: 1.05 }],
      frost: [{ rangeMul: 1.06 }, { rangeMul: 1.06 }, { rangeMul: 1.08 }, { rangeMul: 1.12 }, { rangeMul: 1.08 }, { rangeMul: 1.06 }, { rangeMul: 1.06 }, { noHealFrozen: 1 }],
      patch: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { trapDpsMul: 1.1 }, { trapSecMul: 1.2 }, { trapDpsMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { rangeMul: 1.15 }],
      // Сыворотка и Спрей (этап 7, пачка 1): ★3/★5 — удержание (trapSecMul) и отброс (knockMul); ★4 и ★8 — умения: Сыворотка «Подкрепление» (+1 антитело) и «Иммунный ответ» (удержанные получают ×1,2 урона),
      // Спрей «Оглушение» (отброшенные стоят 0,4 с) и «Ударная волна» (отброс ×1,3)
      serum: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { trapSecMul: 1.1 }, { antibodyAdd: 1 }, { trapSecMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { holdDamageMul: 1.2 }],
      spray: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { knockMul: 1.1 }, { stunSec: 0.4 }, { knockMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { knockMul: 1.3 }],
      // Пробиотик и Капельница (этап 7, пачка 2): Пробиотик ★4 «Закрома» (+1 монета за волну), ★8 «Изобилие» (доход ×1,15); Капельница ★4 «Широкий разлив» (радиус капли ×1,12), ★8 «Тяжёлая капля» (центр ×1,25)
      probiotic: [{ rangeMul: 1.06 }, { incomeMul: 1.05 }, { incomeMul: 1.05 }, { incomeAdd: 1 }, { incomeMul: 1.05 }, { incomeMul: 1.05 }, { rangeMul: 1.06 }, { incomeMul: 1.15 }],
      drip: [{ blastMul: 1.06 }, { cooldownMul: 0.95 }, { damageMul: 1.1 }, { blastMul: 1.12 }, { damageMul: 1.1 }, { cooldownMul: 0.95 }, { blastMul: 1.06 }, { centerMul: 1.25 }],
      // этап 7, пачка 3: Вакцина ★4 «Сильная метка» (+0,05 к множителю), ★8 «Коллективный иммунитет» (+0,1); Сорбент ★4 «Крепкая хватка» (стоят ×1,2 дольше), ★8 «Глубокое поглощение» (стянутые ×1,2 урона)
      vaccine: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { markSecMul: 1.1 }, { markAdd: 0.05 }, { markSecMul: 1.1 }, { cooldownMul: 0.95 }, { rangeMul: 1.06 }, { markAdd: 0.1 }],
      sorbent: [{ rangeMul: 1.06 }, { cooldownMul: 0.95 }, { trapSecMul: 1.1 }, { trapSecMul: 1.2 }, { rangeMul: 1.06 }, { cooldownMul: 0.95 }, { trapSecMul: 1.1 }, { pullDamageMul: 1.2 }],
    } as Record<string, RankEffect[]>,
  },
  /** Рост времени заморозки Холода с уровнем башни: время × (damageMul уровня) ^ это число (0,25: уровень 2 — ×1,17, 3 — ×1,38, 4 — ×1,59; у Холода своего урона нет). Время приклеивания Пластыря с уровнем не растёт, его урон в секунду растёт как урон (damageMul). */
  freezeLevelPower: 0.25,
  /** Уровни, на которых башня получает выбор мутации (по одному выбору на каждый порог; выбор бесплатный и окончательный). */
  /** Радиус слияния, пикселей между центрами башен (решение владельца 8 октября 2026: слияние по радиусу, а не по всей карте). Две одинаковые башни одного уровня
   *  сливаются, только если расстояние между ними не больше этого числа; ≈ 3 клетки по 77,25 px. */
  mergeRadiusPx: 235,
  mutationLevels: [2, 4] as number[],
  /** Сложение мутаций при слиянии (решение владельца 8 октября 2026): башня получает мутации обеих сливаемых башен. Одинаковые мутации складываются с убывающей отдачей:
   *  k-й экземпляр даёт долю copyShares[k] своего эффекта (первый — 100 %, второй — 50 %, третий и дальше — последняя доля). Пример: «Скорострел» (пауза −35 %) дважды — пауза ×0,65 × 0,825 ≈ ×0,54. */
  mutationStack: { copyShares: [1, 0.5, 0.25, 0] as number[] },
  /** Потолки мутаций (документ дизайна docs/redesign-2026-10-19.md, п. 4.2; копии одной мутации — доли 1; 0,5; 0,25; 0 выше):
   *  coneDeg — самый широкий конус Лампы, градусов; freezeShareOfCooldown — заморозка Холода не дольше этой доли его паузы; refreezeSec — ту же бактерию снова заморозить не раньше чем через столько секунд
   *  после оттаивания; extraTargetsMax — дополнительных целей не больше; pulsesMax — ударов в очереди Шприца не больше; dpsMul — урон в секунду одной башни от всех её мутаций не больше этого множителя
   *  к той же башне без мутаций; auraExcluded — на эти башни аура Витамина не действует; spiralInCap — 1: прибавка «Спирали» входит в потолок dpsMul (при превышении масштабируются урон и прибавка), 0 — не входит,
   *  как прежде (ключ для замера варианта А, решение владельца 25 октября 2026; по умолчанию 0, игра не меняется); beamInCap — 1: второй луч Шприца (вторая линия ударов) входит в потолок dpsMul
   *  как лишние цели (решение владельца 28 октября 2026, сообщение 2, п. 5.2: сначала лестница уровня 1 с ключом через `--cfg`, итог — владельцу), 0 — не входит, как прежде. Нижние границы замедления в луже и паузы от ауры — `meta.minSlowFactor`, `meta.minAuraMul`. */
  mutationCaps: { coneDeg: 75, freezeShareOfCooldown: 0.5, refreezeSec: 3, extraTargetsMax: 2, pulsesMax: 5, dpsMul: 2.5, spiralInCap: 0, beamInCap: 0, auraExcluded: ['lamp', 'vitamin', 'syrup', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'vaccine', 'sorbent'] as string[] },
  /** Мутации по башням: для каждой башни — список порогов (по порядку mutationLevels), в каждом два варианта на выбор. */
  mutations: {
    pill: [
      [{ id: 'pillRapid', cooldownMul: 0.65 }, { id: 'pillPierce', armorPierce: true }],
      [{ id: 'pillDouble', extraTargets: 1 }, { id: 'pillHunter', toughest: true, damageMul: 1.5 }],
    ],
    syrup: [
      // «Стойкая» (id прежний — syrupSticky): лужа держится в 1,5 раза дольше; было «Липкая» — замедление до 0,25, с V не действовала (решение владельца 26 октября 2026, сообщение 3, п. 6)
      [{ id: 'syrupSticky', puddleSecMul: 1.5 }, { id: 'syrupWide', puddleRadiusMul: 1.6 }],
      [{ id: 'syrupCaustic', poisonPerSec: 1.5 }, { id: 'syrupTwin', puddleCount: 2 }],
    ],
    fizz: [
      [{ id: 'fizzBig', blastMul: 1.5 }, { id: 'fizzFast', cooldownMul: 0.65 }],
      [{ id: 'fizzChain', chain: true }, { id: 'fizzAcid', acidSec: 3, acidMul: 1.5 }],
    ],
    syringe: [
      [{ id: 'syringeMore', pulsesAdd: 1 }, { id: 'syringePierce', damageMul: 1.5, armorPierce: true }],
      [{ id: 'syringeTwin', secondBeam: true }, { id: 'syringeSpiral', spiral: 2 }],
    ],
    ampule: [
      [{ id: 'ampuleRapid', cooldownMul: 0.65 }, { id: 'ampulePierce', armorPierce: true }],
      [{ id: 'ampuleMight', damageMul: 1.6 }, { id: 'ampuleTwin', extraTargets: 1 }],
    ],
    antibiotic: [
      [{ id: 'antibioticLong', dotSecMul: 1.5 }, { id: 'antibioticQuick', cooldownMul: 0.65 }],
      [{ id: 'antibioticStrong', dotDpsMul: 1.6 }, { id: 'antibioticSpread', extraTargets: 1 }],
    ],
    lamp: [
      [{ id: 'lampNarrow', coneMul: 0.6, damageMul: 1.5 }, { id: 'lampWide', coneMul: 1.6 }],
      [{ id: 'lampBlaze', damageMul: 1.6 }, { id: 'lampFar', rangeMul: 1.4 }],
    ],
    vitamin: [
      [{ id: 'vitaminBoost', auraBonusMul: 1.5 }, { id: 'vitaminFar', rangeMul: 1.3 }],
      // «Сильное усиление»: башни рядом бьют на 10 % сильнее (решение владельца 28 октября 2026, сообщение 3, п. 5; было auraBonusMul 1,5 — на IV упиралось в предел ×0,6, MASTER-0010)
      [{ id: 'vitaminStrong', auraDamageMul: 1.1 }, { id: 'vitaminDouble', rangeMul: 1.3 }],
    ],
    frost: [
      [{ id: 'frostDeep', freezeMul: 1.5 }, { id: 'frostFrequent', cooldownMul: 0.7 }],
      // «Долгий мороз»: после льда бактерия ещё 2 с идёт в 0,6 раза медленнее (решение владельца 28 октября 2026, сообщение 3, п. 4; было freezeMul 1,5 — на IV упиралось в предел 0,5 паузы, MASTER-0008)
      [{ id: 'frostLong', thawSlowSec: 2, thawSlowFactor: 0.6 }, { id: 'frostWide', rangeMul: 1.4 }],
    ],
    patch: [
      [{ id: 'patchSticky', trapSecMul: 1.5 }, { id: 'patchQuick', cooldownMul: 0.65 }],
      [{ id: 'patchCaustic', trapDpsMul: 2 }, { id: 'patchTwin', extraTargets: 1 }],
    ],
    // Сыворотка: «Рой антител» / «Цепкие» (II), «Лизис» / «Антитоксин» (IV) — план docs/content-plan-2026-10-26.md, п. 3
    serum: [
      [{ id: 'serumSwarm', antibodyMul: 2 }, { id: 'serumGrip', holdAdd: 1 }],
      [{ id: 'serumLysis', lysis: true }, { id: 'serumAntitoxin', antitoxin: true }],
    ],
    // Спрей: «Широкая струя» / «Мокрая» (II), «Смыв» / «Ледяная» (IV)
    spray: [
      [{ id: 'sprayWide', coneMul: 1.5 }, { id: 'sprayWet', wetSec: 2, wetFactor: 0.7 }],
      [{ id: 'sprayFlush', flush: true }, { id: 'sprayIce', knockFreezeSec: 0.5 }],
    ],
    // Пробиотик: «Ферменты» / «Симбиоз» (II), «Закваска» / «Микрофлора» (IV; «Флора» переименована — решение владельца 4 декабря 2026, сообщение 2, п. 1.6)
    probiotic: [
      [{ id: 'probioticEnzymes', incomeMul: 1.3 }, { id: 'probioticSymbiosis', symbiosisMul: 1.1 }],
      [{ id: 'probioticLeaven', growPerWave: 0.02 }, { id: 'probioticFlora', lifeEvery: 10 }],
    ],
    // Капельница: «Крупная капля» / «Частая» (II), «Жгучая капля» (было «Кислота», переименовано там же) / «Двойная доза» (IV)
    drip: [
      [{ id: 'dripBig', blastMul: 1.4 }, { id: 'dripFast', cooldownMul: 0.8 }],
      [{ id: 'dripSting', acidSec: 3, acidMul: 1.3 }, { id: 'dripDouble', doubleDose: true }],
    ],
    // Вакцина: «Широкий охват» / «Долгая метка» (II), «Бустер» / «Перекрёстная» (IV)
    vaccine: [
      [{ id: 'vaccineWide', markRadiusMul: 1.4 }, { id: 'vaccineLong', markSec: 8 }],
      [{ id: 'vaccineBooster', markMul: 1.4 }, { id: 'vaccineCross', crossKinds: true }],
    ],
    // Сорбент: «Сильная тяга» / «Резкая тяга» (было «Частая», переименовано: сообщение 2 от 4 декабря 2026, п. 2.6) (II), «Губка» / «Очистка» (было «Фильтр») (IV)
    sorbent: [
      [{ id: 'sorbentStrong', pullRadiusMul: 1.3 }, { id: 'sorbentSharp', cooldownMul: 0.8 }],
      [{ id: 'sorbentSponge', spongeSec: 2, spongeFactor: 0.6 }, { id: 'sorbentCleanse', cleanse: true }],
    ],
  } as Record<string, MutationSpec[][]>,

  // ------------------------------------------------------------
  //  ТИПЫ БАКТЕРИЙ (таблица: одна строка — один тип)
  // ------------------------------------------------------------
  //  Колонки:
  //   hp          — сколько HP (1 выстрел = damage башни)
  //   speedFactor — во сколько раз быстрее (>1) или медленнее (<1), чем bacteria.baseSpeed
  //   reward      — монеты за уничтожение
  //   lifeDamage  — сколько жизней отнимает, дойдя до организма (дробное число копится: 0.25 — четыре таких отнимают одну жизнь)
  //   radius      — радиус, пикселей (у палочки — половина ширины)
  //   length      — длина, пикселей (только у палочки; у остальных 0)
  //  Особые свойства (0 — свойства нет):
  //   armor                             — БРОНЯ: каждый удар слабее на armor (но не меньше combat.armorMinShare от удара); растёт с волной и уровнем (`combat.armorGrowth`)
  //   dashEverySec, dashSec, dashFactor — РЫВКИ: раз в dashEverySec секунд на dashSec секунд скорость растёт в dashFactor раз
  //   splitCount, splitGapPx            — ДЕЛЕНИЕ при гибели: сколько кокков появляется и на каком расстоянии друг от друга
  //                                       (вдоль дорожки), пикселей
  //   disableSec, disableRadius         — ГЛУШЕНИЕ БАШЕН: проходя ближе disableRadius пикселей к башне, отключает её на disableSec
  //                                       секунд (каждую башню одна бактерия глушит один раз)
  //   healRadius, healShare             — ЛЕЧЕНИЕ: бактерии в радиусе healRadius пикселей лечатся на долю healShare своей полной прочности в секунду (0,02 = 2 % в секунду; растёт вместе с прочностью)
  //   spawnGapSec                       — ПАЧКА: бактерии этого типа выходят подряд с такой паузой (секунд) и по одному входу
  //   regenShare                        — САМОЛЕЧЕНИЕ: какую долю полной прочности в секунду бактерия восстанавливает сама (не выше полного; 0,015 = 1,5 % в секунду)
  //   hasteRadius, hasteFactor          — УСКОРЕНИЕ: остальные бактерии в радиусе hasteRadius пикселей идут в hasteFactor раз быстрее
  //   slowImmune                        — 1: лужа Сиропа на эту бактерию не действует
  //   brewEverySec, brewCount           — РОЖДЕНИЕ: раз в brewEverySec секунд рожает brewCount бактерий роя на своём месте
  //   leapEverySec, leapPx              — ПРЫЖОК: раз в leapEverySec секунд бактерия мгновенно сдвигается вперёд по дорожке на leapPx пикселей
  //   absorbEvery                       — ПОГЛОЩЕНИЕ: каждый absorbEvery-й удар по бактерии (снаряд, взрыв, удар луча; яд не считается) ничего не снимает
  //   stealth                           — СКРЫТНОСТЬ: башня выбирает такую цель и стреляет по ней, только если расстояние до неё не больше stealth × радиус башни (плюс радиус бактерии);
  //                                       0 — не скрытная. Конус Лампы и луч Шприца видят скрытных полностью
  //   cloudRadius, cloudSec             — ОБЛАКО: после гибели бактерия оставляет облако радиуса cloudRadius пикселей на cloudSec секунд; башня в облаке (по центру башни) не стреляет,
  //                                       Витамин в облаке не усиливает; 0 — облака нет. Бактерия, дошедшая до организма, облака не оставляет
  //   memoryMul                         — ПАМЯТЬ ВИДА (Мутант): удар башни того же вида, что и прошлый удар по этой бактерии, наносит memoryMul от обычного (0,5 = вдвое меньше); удар башни другого вида штрафа
  //                                       не получает и запоминается; яд, лужи и ловушки не считаются ударами; 0 — нет памяти
  //   latchRadius, latchMul             — ПРИСОСКА (Паразит): подойдя к башне ближе latchRadius пикселей, присасывается к ближайшей: пока паразит жив и не дошёл до организма, пауза этой башни ×latchMul
  //                                       (несколько паразитов на одной башне не складываются); у Витамина во столько же раз слабее прибавка ауры; 0 — нет присоски
  //   freezeImmune, trapImmune          — 1: бактерия не замерзает от Холода / не прилипает к ловушке Пластыря
  //   filmEverySec, filmSec, filmRadius — ПЛЁНКА (вид «Плёнка», глава 2): раз в filmEverySec секунд оставляет под собой на дорожке плёнку радиуса filmRadius пикселей на filmSec секунд;
  //                                       бактерии на плёнке получают от снарядов (`film.towers`) урон ×`film.damageMul`; взрыв, луч и конус бьют полностью; 0 — плёнки нет
  types: {
    /** Кокк — зелёный круг. Базовый: 3 HP (было 2; документ дизайна docs/redesign-2026-10-19.md, раздел 3), медленный. */
    coccus: { hp: 3, speedFactor: 0.8, reward: 5, lifeDamage: 1, radius: 30, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Палочка — синяя вытянутая капсула. 10 HP (было 5), идёт быстрее кокка и делает рывки; на уровне 1 создаёт стены пачками. */
    rod: { hp: 10, speedFactor: 1, reward: 6, lifeDamage: 1, radius: 22, length: 104, armor: 0, dashEverySec: 3, dashSec: 1, dashFactor: 2.5, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Делящаяся — ярко-оранжевая, с перетяжкой посередине. 8 HP (было 4). Уничтожена — на этом месте появляются три кокка (было два). */
    splitter: { hp: 8, speedFactor: 0.9, reward: 8, lifeDamage: 1, radius: 27, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 3, splitGapPx: 64, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Бронированная — фиолетовая, с толстой оболочкой. 30 HP (было 20), броня 3 (было 2; растёт с волной), скорость ×0,55 (было 0,6), отнимает 2 жизни. Таблетка (урон 1) почти не берёт — нужен сильный удар. */
    armored: { hp: 30, speedFactor: 0.55, reward: 20, lifeDamage: 2, radius: 48, length: 0, armor: 3, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Спора — маленькая красная. 3 HP, быстрая (×1,6, было 1,4); проходя рядом с башней, глушит её на 3 секунды. */
    spore: { hp: 3, speedFactor: 1.6, reward: 12, lifeDamage: 1, radius: 18, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 3, disableRadius: 150, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Рой — крошечные бирюзовые, быстрые (×1,4, было 1,3), выходят плотной пачкой по одному входу. 1 HP (было 2). Против кучи — Шипучка. */
    swarm: { hp: 1, speedFactor: 1.4, reward: 2, lifeDamage: 0.25, radius: 14, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0.15, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Бегун — малиновая «капля» со следом, очень быстрый (×2,4, было 2,2). 5 HP (было 4). Башни не успевают — нужна лужа Сиропа. */
    runner: { hp: 5, speedFactor: 2.4, reward: 8, lifeDamage: 1, radius: 20, length: 52, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Лекарь — белый с розовым крестом и кольцом-аурой. 8 HP (было 6); пока жив, лечит всех рядом на 2 % их прочности в секунду (было 0,8 HP/с) — одиночные Таблетки не справляются. Против него — линия Шприца и взрыв Шипучки. */
    healer: { hp: 8, speedFactor: 0.9, reward: 14, lifeDamage: 1, radius: 24, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 140, healShare: 0.02, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Слизень — лаймовый, скользкий: лужа Сиропа на него не действует (slowImmune). 16 HP (было 12). Нужен чистый урон — поэтому Сироп против него бесполезен. */
    slick: { hp: 16, speedFactor: 0.9, reward: 12, lifeDamage: 1, radius: 28, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 1, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 1, trapImmune: 1, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Регенератор — тёмно-зелёный с белой стрелкой-кольцом. 14 HP (было 10), сам лечится на 1,5 % прочности в секунду (было 1,5 HP/с): слабые одиночные удары не добивают, нужен сильный урон разом. */
    regen: { hp: 14, speedFactor: 0.85, reward: 14, lifeDamage: 1, radius: 30, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0.015, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Командир — тёмно-синий с золотой звездой и красным кольцом. 10 HP (было 8); все бактерии в кольце радиуса 150 идут в 1,4 раза быстрее (было 1,5). Убить первым или замедлить лужей. */
    commander: { hp: 10, speedFactor: 0.9, reward: 16, lifeDamage: 1, radius: 26, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 150, hasteFactor: 1.4, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Матка — бежевая, в яйцах. 26 HP (было 24), броня 1, медленная; каждые 4 с рожает на ходу двух бактерий роя. Убить быстро (луч Шприца), детей — взрывом Шипучки. */
    brood: { hp: 26, speedFactor: 0.7, reward: 18, lifeDamage: 1, radius: 38, length: 0, armor: 1, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 4, brewCount: 2, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Гигант — огромный, тёмно-бордовый, в шипах. 100 HP, броня 2 (было 1), очень медленный; дошёл — отнимает 3 жизни. Выходит редко (уровни 8–10). */
    giant: { hp: 100, speedFactor: 0.5, reward: 80, lifeDamage: 3, radius: 66, length: 0, armor: 2, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 1, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Прыгун — лимонно-жёлтый, с «пружинкой». 6 HP; раз в 4 с мгновенно прыгает вперёд на 130 px; на замедление не реагирует (лужа Сиропа бессильна). Бить прямым уроном. Выходит с уровня 4. */
    leaper: { hp: 6, speedFactor: 1, reward: 12, lifeDamage: 1, radius: 22, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 1, brewEverySec: 0, brewCount: 0, leapEverySec: 4, leapPx: 130, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 1, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Фагоцит — светло-розовый, с тёмным «ртом». 22 HP (было 20), медленный; поглощает каждый третий удар по нему (3, 6, 9…). Против него — площадь, луч и яд. Выходит с уровня 6. */
    phago: { hp: 22, speedFactor: 0.8, reward: 16, lifeDamage: 1, radius: 32, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 3, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Скрытная — тёмно-серая, полупрозрачная, с бледным ободком. 9 HP; башни видят её только на 60 % своего радиуса (цель выбирается и снаряд летит, только если она ближе 0,6 радиуса). Конус Лампы и луч Шприца видят её полностью; Ампуле хватает и 60 % её огромного радиуса. Выходит с уровня 5. */
    stealth: { hp: 9, speedFactor: 1, reward: 14, lifeDamage: 1, radius: 24, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0.6, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Токсин — болотно-зелёный с жёлтыми пузырями. 14 HP; после гибели оставляет облако радиуса 130 px на 3 с: башни в облаке не стреляют (Витамин не усиливает). Убивать вдали от башен (Ампула, Шприц). Выходит с уровня 7. */
    toxin: { hp: 14, speedFactor: 0.9, reward: 16, lifeDamage: 1, radius: 28, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 130, cloudSec: 3, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Мутант — фиолетовый, с переливами. 30 HP, чуть медленнее базовой; запоминает вид башни, которая ударила последней: следующий удар башни того же вида наносит вдвое меньше (×0,5),
     *  а удар башни другого вида штрафа не получает и запоминается (метка вида видна рядом с полоской прочности). Бить башнями разных видов по очереди. Выходит с уровня 9. */
    mutant: { hp: 30, speedFactor: 0.9, reward: 22, lifeDamage: 1, radius: 30, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0.5, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Паразит — болотно-коричневый, с присоской-щупальцем. 12 HP, чуть быстрее базовой; подойдя ближе 140 px к башне, присасывается к ближайшей: её пауза ×1,5, пока паразит жив и не дошёл до организма
     *  (несколько паразитов на одну башню не складываются). Убить быстро или заморозить Холодом. Выходит с уровня 8. */
    parasite: { hp: 12, speedFactor: 1.1, reward: 14, lifeDamage: 1, radius: 22, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 140, latchMul: 1.5, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Плёнка — молочно-бирюзовая с прозрачной волнистой каймой (глава 2 «Рот и зубы»; план docs/content-plan-2026-10-26.md, п. 1; лист главы 2 принят 3 ноября 2026, сообщение 1, п. 3).
     *  12 HP, чуть медленнее базовой; раз в 1,5 с оставляет на дорожке плёнку радиуса 60 px на 4 с: бактерии на плёнке получают вдвое меньше урона от снарядов (Таблетка, Ампула, Антибиотик);
     *  взрыв Шипучки, луч Шприца и конус Лампы бьют полностью. Числа — начальные, для замера (уровни 3–4 — после «да» владельца по карте и волнам). */
    film: { hp: 12, speedFactor: 0.9, reward: 14, lifeDamage: 1, radius: 26, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 1.5, filmSec: 4, filmRadius: 60 },
    /** Плевун — оливковый, с горловым мешком (глава 3 «Ухо»; план docs/content-plan-2026-10-26.md, п. 1): 12 HP, чуть медленнее базовой; издалека плюёт слизью в ближайшую башню —
     *  её дальность на 4 с ×0,7 (числа плевка — раздел `spit`). Против — Ампула (бьёт дальше плевка), Сыворотка. Числа — начальные, для замера (лестницы уровней 5–6). */
    spitter: { hp: 12, speedFactor: 0.9, reward: 14, lifeDamage: 1, radius: 26, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Воришка (глава 4 «Кожа»; план docs/content-plan-2026-10-26.md, п. 1): серо-зелёная с мешочком, быстрая; дошла — жизни не отнимает, а уносит долю монет игрока
     *  (`thiefRules.stealShare`); убитая даёт больше монет (`thiefRules.rewardMul`). Против — оборона у выхода, Сироп. Числа — начальные, для замера. */
    thief: { hp: 10, speedFactor: 1.25, reward: 14, lifeDamage: 0, radius: 22, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 0, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Носитель (глава 5 «Лёгкие»; план docs/content-plan-2026-10-26.md, п. 1): бледно-голубой с прозрачной капсулой ДНК; редкий; не замедляется, не замерзает, не ловится;
     *  дошёл — жизни не отнимает и уносит капсулу; убит — капсула ДНК (`carrierRules.capsuleDna`). Числа — начальные, для замера. */
    carrier: { hp: 30, speedFactor: 0.8, reward: 10, lifeDamage: 0, radius: 24, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 1, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 1, trapImmune: 1, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
    /** Таран (глава 6 «Желудок»; план docs/content-plan-2026-10-26.md, п. 1): серо-бурый с пластиной-лбом; Пластырь его не держит (ловушка рвётся сразу); лужу Сиропа, в которую вошёл,
     *  стирает (`ramRules`); Холод держит. Против — Шприц, Ампула, Холод. Числа — начальные, для замера. */
    ram: { hp: 24, speedFactor: 0.85, reward: 16, lifeDamage: 1, radius: 26, length: 0, armor: 0, dashEverySec: 0, dashSec: 0, dashFactor: 1, splitCount: 0, splitGapPx: 0, disableSec: 0, disableRadius: 0, healRadius: 0, healShare: 0, spawnGapSec: 0, regenShare: 0, hasteRadius: 0, hasteFactor: 1, slowImmune: 0, brewEverySec: 0, brewCount: 0, leapEverySec: 0, leapPx: 0, absorbEvery: 0, stealth: 0, cloudRadius: 0, cloudSec: 0, memoryMul: 0, latchRadius: 0, latchMul: 0, freezeImmune: 0, trapImmune: 1, filmEverySec: 0, filmSec: 0, filmRadius: 0 },
  },
  // ------------------------------------------------------------
  //  БОССЫ И МИНИ-БОССЫ (документ дизайна docs/redesign-2026-10-19.md, раздел 7.2; колонки — у типа `BossSpec`)
  // ------------------------------------------------------------
  //  Прочность уровня 1 — по замерам ботом (решения владельца 21 октября 2026, сообщение 1, и 22 октября 2026): Колония 169, Вожак палочек 200, Броненосец 1 530, Гигантская колония 4 000;
  //  лестницы и проверки — docs/balance-history.md, раздел «Эксперт late25x2: рост волн 31–50 и прочность босса». Дошедший мини-босс отнимает 5 жизней, дошедший босс — поражение сразу.
  bosses: {
    /** Колония (10-я волна): медленная (×0,5); на половине прочности и при гибели выпускает по 6 кокков. */
    colony: { base: 'coccus', hp: 169, speedFactor: 0.5, armor: 0, lifeDamage: 5, color: 0x7be07b, burstAt: 0.5, burstKind: 'coccus', burstCount: 6, burstOnDeath: true },
    /** Вожак палочек (20-я волна): рывок раз в 2 с; палочки ближе 150 px делают рывки вдвое чаще; замедляется не сильнее ×0,6. */
    rodLeader: { base: 'rod', hp: 200, speedFactor: 1, armor: 0, lifeDamage: 5, color: 0x5aa8ff, dashEverySec: 2, dashSec: 1, dashFactor: 2.5, rallyRadius: 150, rallyDashMul: 2, slowFloor: 0.6 },
    /** Броненосец (30-я волна): броня 13; на половине прочности сбрасывает панцирь — броня 0, скорость ×1,5. */
    armadillo: { base: 'armored', hp: 1530, speedFactor: 0.55, armor: 13, lifeDamage: 5, color: 0xb88cff, phases: [{ below: 0.5, armor: 0, speedMul: 1.5 }] },
    /** Матка роя (40-я волна): раз в 3 с выпускает 6 роёв; каждые 15 с — капсула на 3 с (неуязвима, видна как пузырь).
     *  Прочность 4479 (×0,65 от прежних 6891) — решение владельца 4 ноября 2026 (сообщение 1, п. 1, вариант А): пробы ×0,8 и ×0,65 (`docs/balance-history.md`), только ×0,65 выполняет условие —
     *  образец в цели уровня 1 (медиана 8), эксперт не больше 3 попыток подряд на одной волне (медиана 14 из 20). Строка общая: сейчас Матка только на уровне 1; на уровне 4 прочность — с калибровкой уровня. */
    swarmQueen: { base: 'brood', hp: 4479, speedFactor: 0.7, armor: 0, lifeDamage: 5, color: 0x5fe0d0, spawnKind: 'swarm', spawnEverySec: 3, spawnCount: 6, capsuleEverySec: 15, capsuleSec: 3 },
    /** Гигантская колония (50-я волна; прочность 4 000 — решение владельца 22 октября 2026, п. 1: эксперт побеждает в первой партии, дошедшей до 50-й волны, первая победа на 9–10-й попытке;
     *  условие, что босс уровня 1 без «Лихорадки» сильнейшей стратегией не проходится (19 октября 2026, сводное сообщение, п. 3.2), для уровня 1 снято): три фазы — 100–66 % медленно и выпускает кокков; 66–33 % броня 6 и палочки пачками; 33–0 % скорость ×1,6 и самолечение 1 % прочности в секунду. */
    giantColony: {
      base: 'giant', hp: 4000, speedFactor: 0.4, armor: 0, lifeDamage: -1, color: 0xff6a5a, spawnKind: 'coccus', spawnEverySec: 4, spawnCount: 4,
      phases: [{ below: 0.66, armor: 6, spawnKind: 'rod', spawnEverySec: 5, spawnCount: 3 }, { below: 0.33, armor: 0, speedMul: 1.6, regenShare: 0.01, spawnCount: 0 }],
    },
    // Уровень 2 «Нос» (план docs/level2-plan-2026-10-23.md, раздел 2.4; прочность — вариант C, начальные числа: доли прочности волны с уровня 1, окончательные — по лестницам, шаг 5 раздела 5 плана).
    // Мать спор (40-я волна) прочнее Глушителя (50-я): так же, как Матка роя прочнее Гигантской колонии на уровне 1.
    /** Споровик (10-я волна): медленный (×0,5); на половине прочности и при гибели выпускает по 6 спор; как спора, глушит каждую башню ближе 150 px на 3 с. */
    sporeling: { base: 'spore', hp: 489, speedFactor: 0.5, armor: 0, lifeDamage: 5, color: 0xc58bff, burstAt: 0.5, burstKind: 'spore', burstCount: 6, burstOnDeath: true },
    /** Знахарь (20-я волна): раз в 6 с выпускает 2 лекарей. */
    shaman: { base: 'healer', hp: 900, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0x7be0a0, spawnKind: 'healer', spawnEverySec: 6, spawnCount: 2 },
    /** Скакун (30-я волна): броня 8; прыгает на 130 px раз в 4 с (свойство прыгуна); на половине прочности сбрасывает броню и ускоряется ×1,5. */
    hopper: { base: 'leaper', hp: 5312, speedFactor: 0.8, armor: 8, lifeDamage: 5, color: 0xffb74a, phases: [{ below: 0.5, armor: 0, speedMul: 1.5 }] },
    /** Мать спор (40-я волна): раз в 4 с выпускает 5 спор; на половине прочности вместо спор — 3 прыгуна раз в 6 с. */
    sporeMother: { base: 'brood', hp: 21979, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0xe05fb0, spawnKind: 'spore', spawnEverySec: 4, spawnCount: 5, phases: [{ below: 0.5, spawnKind: 'leaper', spawnEverySec: 6, spawnCount: 3 }] },
    /** Глушитель (50-я волна; имя — решение владельца 24 октября 2026): три фазы — 100–66 % раз в 4 с 4 споры; 66–33 % броня 6 и раз в 5 с 2 лекаря; 33–0 % скорость ×1,6 и самолечение 1 % прочности в секунду,
     *  ранят только взрыв Шипучки и луч Шприца (`plan.hardWalls.bossArea`); глушит башни ближе 150 px (свойство споры). */
    silencer: {
      base: 'spore', hp: 19226, speedFactor: 0.4, armor: 0, lifeDamage: -1, color: 0x8a5fff, spawnKind: 'spore', spawnEverySec: 4, spawnCount: 4,
      phases: [{ below: 0.66, armor: 6, spawnKind: 'healer', spawnEverySec: 5, spawnCount: 2 }, { below: 0.33, armor: 0, speedMul: 1.6, regenShare: 0.01, spawnCount: 0 }],
    },
    // Глава 2 «Рот и зубы» (план docs/content-plan-2026-10-26.md, п. 2; docs/levels30-enemies-plan-2026-10-26.md, п. 8.4; лист главы принят 3 ноября 2026, сообщение 1, п. 3).
    // Прочность — начальная, для замера: калибровка — с волнами уровней 3–4 после «да» владельца по карте и волнам.
    /** Зубной камень (мини-босс Плёнки; было «Налёт» — отменено 2 ноября 2026): медленный (×0,5); плёнка шире (радиус 90 px) и держится 8 с, раз в 1,5 с. */
    tartar: { base: 'film', hp: 600, speedFactor: 0.5, armor: 0, lifeDamage: 5, color: 0xe8dc8a, filmEverySec: 1.5, filmSec: 8, filmRadius: 90, filmWide: true },
    /** Тень (мини-босс Скрытной): скрытна, как вид (башни видят её на 60 % радиуса); раз в 8 с на 2 с невидима совсем — башни её не выбирают целью. Прочность 175 HP (было 600; уровень 4, временные числа 26 ноября 2026, пересчёт после полного древа (сообщение 1 от 4 декабря 2026, п. 4)). */
    shadow: { base: 'stealth', hp: 175, speedFactor: 0.8, armor: 0, lifeDamage: 5, color: 0xc9b6ff, hideEverySec: 8, hideSec: 2 },
    /** Кариес (финальный босс главы 2): три фазы — 100–66 % кладёт плёнку по всему пути (раз в 1 с, радиус 90 px, 6 с); 66–33 % невидим дальше 0,6 радиуса башни;
     *  33–0 % раз в 4 с выпускает 3 скрытных. Дошёл — поражение. Прочность 5 833 HP (было 20 000) — уровень 4; на уровне 3 — 6 000 через `bossTune` 50-й волны
     *  (временные числа 26 ноября 2026, пересчёт после полного древа (сообщение 1 от 4 декабря 2026, п. 4)). */
    caries: {
      base: 'film', hp: 5833, speedFactor: 0.4, armor: 0, lifeDamage: -1, color: 0xe0a04a, filmEverySec: 1, filmSec: 6, filmRadius: 90,
      phases: [{ below: 0.66, filmEverySec: 0, stealth: 0.6 }, { below: 0.33, filmEverySec: 0, stealth: 0, spawnKind: 'stealth', spawnEverySec: 4, spawnCount: 3 }],
    },
    // Глава 3 «Ухо» (план docs/content-plan-2026-10-26.md, п. 2; docs/levels30-enemies-plan-2026-10-26.md, пп. 8.3–8.4; состав — docs/chapter3-build-2026-12-05.md).
    // Прочность — начальная, для замера: на уровнях 5–6 — через `bossTune` волн (лестницы по цели уровней 2–30).
    /** Живучий (мини-босс Регенератора): самолечение 3 % прочности в секунду, если 2 с без ударов (удары — выстрелы, луч, взрыв; яд лечение запрещает, как у всех). */
    hardy: { base: 'regen', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0x2fd08a, calmRegenShare: 0.03, calmSec: 2 },
    /** Мортира (мини-босс Плевуна): плюёт в две ближайшие башни (числа плевка — `spit`), медленная. */
    mortar: { base: 'spitter', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0x9aa83a, spitTargets: 2 },
    /** Отит (финальный босс главы 3; вместо «Пробки» — имя занято препятствием, п. 9а контент-плана): три фазы — 100–66 % самолечение 2 % прочности в секунду;
     *  66–33 % броня 8 и плевки в две башни; 33–0 % раз в 4 с выпускает 3 регенераторов. Дошёл — поражение. Усиленный (уровень 6, `bossTune` 50-й волны) лечится и под ядом, вдвое медленнее (`poisonHealMul` 0,5). */
    otitis: {
      base: 'regen', hp: 6000, speedFactor: 0.4, armor: 0, lifeDamage: -1, color: 0xe07a5a, regenShare: 0.02,
      phases: [{ below: 0.66, regenShare: 0, armor: 8, spitEverySec: 2.5, spitTargets: 2 }, { below: 0.33, regenShare: 0, armor: 0, spitEverySec: 0, spawnKind: 'regen', spawnEverySec: 4, spawnCount: 3 }],
    },
    // Глава 4 «Кожа» (план docs/content-plan-2026-10-26.md, п. 2; docs/levels30-enemies-plan-2026-10-26.md, пп. 8.3–8.4; состав — docs/chapter4-build-2026-12-09.md).
    // Прочность — начальная, для замера: на уровнях 7–8 — через `bossTune` волн (лестницы по цели уровней 2–30).
    /** Генерал (мини-босс Командира; в плане «Вожак» — имя занято «Вожаком палочек»): аура скорости ×1,5 в радиусе 200 px. */
    general: { base: 'commander', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0xffc83a, hasteRadius: 200, hasteFactor: 1.5 },
    /** Казначей (мини-босс Воришки): на половине прочности один раз крадёт 20 % монет игрока и ускоряется ×1,5. */
    treasurer: { base: 'thief', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0xd8e04a, stealAt: 0.5, stealShare: 0.2, stealSpeedMul: 1.5 },
    /** Нарыв (финальный босс главы 4): 100–66 % аура скорости ×1,5 (200 px); 66–33 % раз в 4 с выпускает 3 воришек; 33–0 % идёт быстрее ×1,6. Дошёл — поражение.
     *  Усиленный (уровень 8, `bossTune` волны): на каждой новой фазе крадёт 10 % монет (`phaseStealShare`). */
    abscess: {
      base: 'thief', hp: 6000, speedFactor: 0.32, armor: 0, lifeDamage: -1, color: 0xff5a7a, hasteRadius: 200, hasteFactor: 1.5,
      phases: [{ below: 0.66, hasteRadius: 0, spawnKind: 'thief', spawnEverySec: 4, spawnCount: 3 }, { below: 0.33, hasteRadius: 0, spawnEverySec: 0, speedMul: 1.6 }],
    },
    // Глава 5 «Лёгкие» (план docs/content-plan-2026-10-26.md, п. 2; docs/levels30-enemies-plan-2026-10-26.md, п. 8.4; состав — docs/chapter5-build-2026-12-13.md).
    // Прочность — начальная, для замера: на уровнях 9–10 — через `bossTune` волн.
    /** Сундук (мини-босс Носителя): бирюзовый, крупнее Носителя ×2,5 по прочности; убит — капсула ДНК втрое больше; дошёл — жизни не отнимает. */
    chest: { base: 'carrier', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 0, color: 0x5ff0e0, capsuleDnaMul: 3 },
    /** Каверна (финальный босс главы 5): 100–66 % раз в 6 с выпускает матку; 66–33 % раз в 15 с капсула на 3 с (неуязвима); 33–0 % раз в 5 с выпускает 6 бактерий роя. Дошла — поражение.
     *  Усиленная (уровень 10, `bossTune` волны): капсулы по две подряд (`capsuleChain` 2, пауза 1 с). */
    cavity: {
      base: 'brood', hp: 6000, speedFactor: 0.32, armor: 0, lifeDamage: -1, color: 0xd890ff, spawnKind: 'brood', spawnEverySec: 6, spawnCount: 1, capsuleChain: 1, capsuleGapSec: 1,
      phases: [{ below: 0.66, spawnEverySec: 0, capsuleEverySec: 15, capsuleSec: 3 }, { below: 0.33, capsuleEverySec: 0, spawnKind: 'swarm', spawnEverySec: 5, spawnCount: 6 }],
    },
    // Глава 6 «Желудок» (план docs/content-plan-2026-10-26.md, п. 2; docs/levels30-enemies-plan-2026-10-26.md, п. 8.4; состав — docs/chapter6-build-2026-12-15.md).
    // Прочность — начальная, для замера: на уровнях 11–12 — через `bossTune` волн.
    /** Бульдозер (мини-босс Тарана): ржавый, со стальным лбом; стирает лужи Сиропа в 100 px вокруг себя и отклеивает от Пластыря бактерий в том же круге; сам не прилипает (как Таран). */
    bulldozer: { base: 'ram', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0xff8a3c, eraseRadius: 100, freeTraps: true },
    /** Ядовитое облако (мини-босс Токсина): болотное, со шлейфом пузырей; раз в 6 с оставляет облако токсина на ходу (башни в облаке не стреляют). */
    toxicCloud: { base: 'toxin', hp: 600, speedFactor: 0.6, armor: 0, lifeDamage: 5, color: 0x9fe05a, cloudEverySec: 6 },
    /** Кислотник (финальный босс главы 6): всё время стирает лужи под собой (как Таран); 100–66 % раз в 6 с облако под ближайшей башней; 66–33 % броня 8; 33–0 % раз в 5 с выпускает 2 токсинов.
     *  Дошёл — поражение. Усиленный (уровень 12, `bossTune` волны): облака вдвое шире (`cloudRadiusMul` 2). */
    acidifier: {
      base: 'toxin', hp: 6000, speedFactor: 0.32, armor: 0, lifeDamage: -1, color: 0xe8ff4a, eraseRadius: 40, towerCloudEverySec: 6,
      phases: [{ below: 0.66, towerCloudEverySec: 0, armor: 8 }, { below: 0.33, towerCloudEverySec: 0, armor: 0, spawnKind: 'toxin', spawnEverySec: 5, spawnCount: 2 }],
    },
  } as Record<BossId, BossSpec>,
  /** Плёнка на дорожке (вид «Плёнка» и мини-босс «Зубной камень», глава 2): бактерия, стоящая на плёнке (центр в круге плёнки), получает от снарядов этих башен урон ×damageMul;
   *  взрыв, луч, конус, лужа и ловушка бьют полностью (план docs/content-plan-2026-10-26.md, п. 1). */
  film: {
    /** Множитель урона снаряда по бактерии на плёнке (0,5 — вдвое меньше). */
    damageMul: 0.5,
    /** Башни-«снаряды», чей урон плёнка ослабляет. */
    towers: ['pill', 'ampule', 'antibiotic'] as string[],
  },
  /**
   * Препятствия на картах (план docs/content-plan-2026-10-26.md, раздел 4; глава 2 «Рот и зубы» — решение владельца 3 ноября 2026, сообщение 1, п. 3). Где стоят — в таблице карты (`src/level.ts`).
   *  Зуб — непроходимый: на нём строить нельзя, луч Шприца и свет Лампы через него не проходят. Налёт — разрушаемый: закрывает 2–3 клетки под постройку; башня бьёт его, только когда
   *  в её зоне нет бактерий; разбит — клетки открываются.
   */
  obstacles: {
    /** Сколько ударов башен разбивает налёт (удар — один выстрел, один удар луча или тик Лампы), ударов. */
    plaqueHits: 60,
    /** Радиус зуба, в долях клетки: луч и свет, прошедшие ближе к центру зуба, обрываются. */
    toothRadius: 0.42,
    /** Пробка (глава 3 «Ухо»): закрывает короткую ветку дорожки; башня без бактерий в зоне бьёт её, как налёт; после стольких ударов разбита — ветка открыта для бактерий,
     *  клетки рядом с ней — для постройки. Ударов. */
    plugHits: 100,
    /** Редкая капсула ДНК в одной пробке карты (`MapSpec.plugs[].dna`): очков ДНК при разрушении пробки (сверх очков за волны; на пройденном уровне — × `meta.dna.replayFactor`). */
    plugDna: 30,
  },
  /**
   * Плевок слизью (вид «Плевун», мини-босс Мортира, Отит во второй фазе; глава 3, план docs/content-plan-2026-10-26.md, п. 1): раз в everySec секунд плевун, у которого башня ближе rangePx,
   *  плюёт в ближайшую (Мортира и Отит — в `spitTargets` ближайших); комок летит speedPx пикселей в секунду, попал — дальность башни ×rangeMul на sec секунд (повторный плевок продлевает, не складывается).
   *  Башня с ключом «Иммунитет» Витамина рядом слизи не боится (как спор). Числа — начальные, для замера.
   */
  spit: {
    everySec: 3,
    rangePx: 300,
    speedPx: 520,
    sec: 4,
    rangeMul: 0.7,
  },  /** Воришка (глава 4): дошла до организма — жизни не отнимает, уносит stealShare монет игрока (доля, округление вниз); убитая даёт в rewardMul раз больше монет своей волны. */
  thiefRules: {
    stealShare: 0.2,
    rewardMul: 2,
  },
  /** Носитель (глава 5): убитый оставляет капсулу ДНК, очков ДНК (как капсула в пробке главы 3; у Сундука — × `capsuleDnaMul`); ушёл — ничего. */
  carrierRules: {
    capsuleDna: 30,
  },
  /** Таран (глава 6): лужа Сиропа, в которую он вошёл (центр Тарана ближе радиуса лужи + eraseExtraPx), исчезает. Пикселей. */
  ramRules: {
    eraseExtraPx: 0,
  },
  /** Кислотник (глава 6): облако под башней — только под башней не дальше towerCloudRangePx пикселей от босса. */
  acidifierRules: {
    towerCloudRangePx: 420,
  },
  /** Зона «кислота» на карте (глава 6 «Желудок», контент-план, п. 4): бактерия на ребре зоны идёт медленнее (×, к скорости); лужа Сиропа, упавшая в зону, живёт меньше (×, к времени). */
  acid: {
    speedMul: 0.8,
    puddleSecMul: 0.5,
  },
  /**
   * Пищевой комок (глава 6 «Желудок», контент-план, п. 4): раз в everySec секунд над случайной башней появляется комок радиуса radiusPx и висит sec секунд, медленно сползая (driftPx пикселей за всё время);
   *  башни, чей центр под комком, не стреляют. Постройку и тапы не загораживает. Частота — начальная, для замера; 3 с — по контент-плану.
   */
  bolus: {
    everySec: 12,
    sec: 3,
    radiusPx: 70,
    driftPx: 60,
  },
  /** Зона «течение» на карте (глава 5 «Лёгкие», контент-план, п. 4): бактерия на клетке зоны идёт быстрее (×, к скорости). */
  flow: {
    speedMul: 1.3,
  },
  /** Зона «темнота» на карте (глава 4 «Кожа», контент-план, п. 4): башня, стоящая в зоне, видит ближе (×, к дальности и длине луча). */
  darkness: {
    rangeMul: 0.7,
  },

  /**
   * Особое условие уровня (план docs/content-plan-2026-10-26.md, раздел 5): одно на уровень с 3-го; на экране выбора уровня — значок и строка, в бою — значок без текста.
   *  Числа — по плану, начальные: калибровка — лестницами уровней 3–4 (после «да» владельца на карту и волны).
   */
  conditions: {
    /** Какое условие у уровня: номер уровня → условие. */
    byLevel: { 3: 'sweet', 4: 'nosell', 5: 'congestion', 6: 'reserve', 7: 'swelling', 8: 'crust', 9: 'sneeze', 10: 'breath', 11: 'acidic', 12: 'hunger' } as Record<number, 'sweet' | 'nosell' | 'congestion' | 'reserve' | 'swelling' | 'crust' | 'sneeze' | 'breath' | 'acidic' | 'hunger'>,
    /** «Сладкое» (уровень 3): бактерии быстрее (×, к скорости), награда больше (×, к монетам за бактерию). */
    sweet: { speedMul: 1.1, rewardMul: 1.2 },
    /** «Заложенность» (уровень 5): башни видят ближе (×, к дальности и длине луча), монет за волну больше (×, к монетам за бактерию — доход волны делится между её бактериями). */
    congestion: { rangeMul: 0.85, rewardMul: 1.3 },
    /** «Запас» (уровень 6): башен на поле не больше, штук (слияние число не увеличивает). */
    reserve: { maxTowers: 12 },
    /** «Отёк» (уровень 7): постройка дороже (×, к цене башни), награда больше (×, к монетам за бактерию). */
    swelling: { priceMul: 1.2, rewardMul: 1.25 },
    /** «Корка» (уровень 8): броня бактерий больше (×, к броне вида и босса), стартовых монет больше (монет). */
    crust: { armorMul: 1.5, startCoins: 100 },
    /** «Чих» (уровень 9): раз в everySec секунд всех бактерий сдувает вперёд по дорожке на pushPx пикселей. Числа — начальные, в контент-плане их нет. */
    sneeze: { everySec: 20, pushPx: 60 },
    /** «Глубокий вдох» (уровень 10): каждая every-я волна — бактерий в countMul раз больше, монет за волну в coinsMul раз больше; финальная волна уровня — без удвоения (решение владельца 14 декабря 2026). */
    breath: { every: 10, countMul: 2, coinsMul: 2 },
    /** «Кислая среда» (уровень 11): лужи Сиропа живут меньше (×, к времени лужи). */
    acidic: { puddleSecMul: 0.5 },
    /** «Голод» (уровень 12): награда меньше (×, к монетам за бактерию), стартовых монет больше (монет). */
    hunger: { rewardMul: 0.8, startCoins: 200 },
  },
  bossRules: {
    /** Во сколько раз босс крупнее своего вида-основы (рисунок и радиус попадания). */
    scale: 2.5,
  },
  combat: {
    /** Броня не может свести удар меньше, чем эта доля от удара: Таблетка (урон 1) против брони 2 наносит 0,25, а не 0. */
    armorMinShare: 0.25,
    /** Рост брони вида (документ дизайна, раздел 3): на уровне нового формата — с волной (`plan.armorPerWave`); на уровнях прежнего формата — × (1 + perLevel · (уровень − 1)). */
    armorGrowth: { perLevel: 0.25 },
  },
  /** Умения из древа (документ дизайна, раздел 5.1). «Лихорадка»: все башни стреляют в cooldownMul раз чаще (пауза ×0,5) durationSec секунд, перезарядка rechargeSec секунд (отсчёт — с начала действия). */
  abilities: {
    fever: { cooldownMul: 0.5, durationSec: 8, rechargeSec: 60 },
  },
  /** Ключевые узлы веток башен (документ дизайна, раздел 5.2): числа поведения. Узел — строка `meta.upgrades` с эффектом `key` в ветке башни. */
  keyNodes: {
    /** Таблетка «Рикошет»: после попадания снаряд отскакивает в ближайшую другую бактерию не дальше rangePx с долей урона damageShare. */
    pill: { damageShare: 0.5, rangePx: 160 },
    /** Сироп «Разлив»: ещё одна лужа вплотную впереди первой (вдоль дорожки) — длина лужи ×2. */
    syrup: { extraPuddles: 1 },
    /** Шипучка «Осколки»: взрыв разбрасывает shards осколков в ближайшие бактерии вне круга (не дальше rangeMul радиусов взрыва), каждый — damageShare урона. */
    fizz: { shards: 4, damageShare: 0.3, rangeMul: 2.5 },
    /** Шприц «Сквозной разряд»: первая бактерия на линии теряет броню на armorBreakSec секунд. */
    syringe: { armorBreakSec: 3 },
    /** Ампула «Разрыв»: убитая выстрелом бактерия взрывается — радиус radiusPx, доля урона выстрела damageShare. */
    ampule: { radiusPx: 60, damageShare: 0.5 },
    /** Антибиотик «Эпидемия»: яд погибшей бактерии переходит на ближайшую не дальше rangePx (с оставшимся временем). */
    antibiotic: { rangePx: 140 },
    /** Лампа «Прожектор»: бактерии в круге Лампы получают от всех башен damageMul урона (держится, как подсветка, lightSec Лампы). */
    lamp: { damageMul: 1.2 },
    /** Витамин «Иммунитет»: башни в его ауре не глушат спора и токсин. */
    vitamin: { immune: 1 },
    /** Холод «Хрупкость»: замёрзшие получают damageMul урона. */
    frost: { damageMul: 1.3 },
    /** Пластырь «Капкан»: ловушка держит ещё extraTargets цель. */
    patch: { extraTargets: 1 },
    /** Сыворотка «Память»: путь антител × pathMul (живут вдвое дольше). */
    serum: { pathMul: 2 },
    /** Спрей «Напор»: мелких (`antibody.smallKinds`) отбрасывает в smallMul раз дальше. */
    spray: { smallMul: 2 },
    /** Пробиотик «Сообщество»: +perNeighbor монет за волну за каждого соседа-Пробиотика (в радиусе соседства). */
    probiotic: { perNeighbor: 1 },
    /** Капельница «Дозатор»: drops капель за выпуск (вторая — на следующую по плотности группу). */
    drip: { drops: 2 },
    /** Вакцина «Иммунная память»: порог «сильнее против вида» — kills убитых вместо `vaccine.memoryKills`. */
    vaccine: { kills: 20 },
    /** Сорбент «Поглощение»: стянутые absorbSec секунд получают ×damageMul урона. */
    sorbent: { absorbSec: 2, damageMul: 1.3 },
  },
  /** Вакцина: memoryKills — сколько убитых одного вида за попытку (пока на поле есть Вакцина) нужно, чтобы все башни били этот вид ×memoryMul. */
  vaccine: { memoryKills: 30, memoryMul: 1.15 },
  /** Капельница: fallMs — сколько летит капля до удара; doubleDelayMs — «Двойная доза»: второй удар по той же точке через столько мс. */
  drip: { fallMs: 600, doubleDelayMs: 1000 },
  /** Антитела Сыворотки: smallKinds — кого поглощают (остальных держат); bossHoldMul — удержание босса и мини-босса × это число; radiusPx — радиус антитела (встреча — касание тел);
   *  lysisShare, lysisRadiusPx — «Лизис»: поглощённая лопается, соседи в радиусе теряют долю её полной прочности. */
  antibody: { smallKinds: ['swarm', 'spore', 'coccus'] as string[], bossHoldMul: 0.5, radiusPx: 12, lysisShare: 0.5, lysisRadiusPx: 70 },
  /** Спрей: bossKnockMul — босса и мини-босса отбрасывает на эту долю. */
  spray: { bossKnockMul: 0.5 },
  bacteria: {
    /** Базовая скорость бактерий, пикселей в секунду (у каждого типа умножается на speedFactor).
     *  Кокк: 140 × 0.8 ≈ 112 px/с. Путь от входа до организма — около 2000–2500 px, то есть 18–22 секунды.
     *  (Было 112 — по просьбе владельца игра стала быстрее.) */
    baseSpeed: 140,
    /** Разброс скорости между бактериями: 0.1 = каждая быстрее или медленнее на случайные ±10%. */
    speedSpread: 0.1,
  },

  // ------------------------------------------------------------
  //  ВОЛНЫ
  // ------------------------------------------------------------
  waves: {
    /** Сколько волн идёт на уровне (не больше, чем строк в списке ниже). Все отбиты (никого не осталось на карте) — победа. */
    total: 30,
    /** Пауза между выходом бактерий в первой волне, секунд … */
    intervalStartSec: 1.8,
    /** … и в волне intervalRampWaves и во всех следующих (между ними меняется плавно). Меньше — гуще. */
    intervalEndSec: 0.45,
    /** К какой волне пауза между бактериями доходит до intervalEndSec (дальше остаётся такой). Волны длиннее — а гуще они не становятся. */
    intervalRampWaves: 12,
    /** Сколько секунд до первой волны: игрок успевает поставить башню. */
    firstDelaySec: 8,
    /** Пауза между волнами (после того, как вышла последняя бактерия волны), секунд. */
    pauseSec: 6,
    /** Сколько секунд добавляется к паузе перед волной, в которой выходит новый тип (после того как игрок закрыл плашку): чтобы успеть подготовиться. */
    newTypePauseSec: 6,
    /** Рост прочности бактерий от волны к волне (УРОВЕНЬ 1; у уровней 2–10 свой — `levels.specs`): с волны hpGrowthFromWave (не считая её) HP каждой бактерии × (1 + hpGrowthPerWave × (волна − hpGrowthFromWave)).
     *  0 — прочность не растёт. Кривая уровня 1 — 13–14 октября 2026 (docs/difficulty-plan.md, docs/balance-history.md, «Новая цель сложности»): 0,10 с 4-й волны, плюс поздний рост ниже;
     *  до этого было 0,08 с 8-й (круг 14). «Особо сильный» бот (лестница, 4 дорожки) побеждает на 4-й попытке, первая попытка гибнет на 7–11-й волне. */
    hpGrowthPerWave: 0.1,
    hpGrowthFromWave: 4,
    /** Общий множитель прочности всех бактерий на всех волнах и уровнях (поверх роста по волнам): 1 — как в таблице типов. Решение владельца 8 октября 2026: игра слишком лёгкая,
     *  нужно сложнее в несколько раз (docs/expert-plan.md, раздел 9); число подбирается замером ботом. */
    hpScale: 2.5,
    /** Множитель прочности ТОЛЬКО для уровня 1 (и любого уровня без `intro` в `levels.specs`), на который умножается `hpScale`: 0,8 → 2,5 × 0,8 = 2 — так подобрана кривая уровня 1
     *  (замеры «hpScale 2»). Уровни 2–10 подобраны при общем 2,5 и этот множитель не получают. Проверки `smoke` ставят 1 (им нужна прочность из таблицы типов). */
    level1HpFactor: 0.8,
    /** Добавка к росту прочности для поздних волн: после волны hpGrowthLateFromWave множитель прочности растёт ещё на hpGrowthLatePerWave за волну (к основному росту).
     *  0 — добавки нет. Нужна, чтобы слабые игроки, умирающие до этой волны, ничего не замечали, а игрок со слитыми башнями 4-го уровня упирался в стену (замер круга 15:
     *  «сильный» гибнет при множителе ≈ ×1,8, «особо сильный» держит ≈ ×4,5; одним равномерным ростом оба в цель не выводятся). Подбирается ботом.
     *  Уровень 1 при 20 жизнях (14 октября 2026, лестница `expert`, по 4 дорожки, награда 10, docs/balance-history.md): 0,4 с 12-й волны — первая попытка гибнет на 11-й волне у всех четырёх, первая победа на 4–5-й попытке
     *  (4, 5, 5, 4); 0,45 — первая попытка 10–14, победа на 4–5-й; 0,5 — победа на 5–6-й. Прежние числа при 3 жизнях: 0,3 (победа на 4-й), раньше 0,6 с 16-й. */
    hpGrowthLatePerWave: 0.4,
    hpGrowthLateFromWave: 12,
    /** Самая большая «пачка» бактерий с spawnGapSec (рой): больше — делится на несколько пачек, каждая на свой вход (12 — документ дизайна, раздел 3; было 10). */
    packMax: 12,
    /** Бонус за досрочный вызов волны кнопкой «Начать волну»: монет за каждую пропущенную секунду ожидания. */
    skipBonusPerSec: 1,
    /** Состав волн уровня 1: одна строка — одна волна, числа — сколько бактерий каждого типа. Типы выходят в случайном порядке.
     *  Типов на уровне 1 шесть, они появляются редко: кокк — волна 1, палочка — 4, рой — 8, бегун — 13, делящаяся — 18, бронированная — 24
     *  (шаги 3, 4, 5, 5, 6 волн). Остальные типы (лекарь, спора, слизень, регенератор, командир, матка, гигант) пока в таблице `types`, но в волны уровня 1 не входят:
     *  их раздаст по уровням этап 5. Нагрузка растёт числом бактерий, а не новыми типами: суммарная HP волны (до роста `hpGrowthPerWave`) — как в прежних волнах 1–12
     *  (8 → 272), дальше плавно до 1012 на 30-й волне; в волне, где тип появляется впервые, его 2–8 штук (палочка 2, рой 8, бегун 3, делящаяся 2, бронированная 2),
     *  потом доля растёт на протяжении 3–4 волн. Новый тип в свою первую волну выходит первым (игра перед волной показывает плашку с описанием). */
    list: [
      { coccus: 4 },
      { coccus: 6 },
      { coccus: 8 },
      { coccus: 12, rod: 2 },
      { coccus: 18, rod: 3 },
      { coccus: 18, rod: 5 },
      { coccus: 22, rod: 11 },
      { coccus: 24, rod: 13, swarm: 8 },
      { coccus: 28, rod: 17, swarm: 4 },
      { coccus: 34, rod: 22, swarm: 9 },
      { coccus: 35, rod: 25, swarm: 13 },
      { coccus: 38, rod: 31, swarm: 20 },
      { coccus: 43, rod: 36, swarm: 25, runner: 3 },
      { coccus: 41, rod: 36, swarm: 27, runner: 11 },
      { coccus: 39, rod: 36, swarm: 29, runner: 17 },
      { coccus: 36, rod: 36, swarm: 31, runner: 25 },
      { coccus: 33, rod: 35, swarm: 33, runner: 33 },
      { coccus: 34, rod: 37, swarm: 35, runner: 34, splitter: 2 },
      { coccus: 33, rod: 37, swarm: 35, runner: 34, splitter: 10 },
      { coccus: 33, rod: 38, swarm: 36, runner: 34, splitter: 16 },
      { coccus: 33, rod: 39, swarm: 37, runner: 35, splitter: 23 },
      { coccus: 32, rod: 40, swarm: 38, runner: 35, splitter: 30 },
      { coccus: 32, rod: 41, swarm: 38, runner: 35, splitter: 38 },
      { coccus: 31, rod: 41, swarm: 39, runner: 36, splitter: 38, armored: 2 },
      { coccus: 32, rod: 43, swarm: 41, runner: 38, splitter: 40, armored: 3 },
      { coccus: 32, rod: 44, swarm: 43, runner: 39, splitter: 40, armored: 4 },
      { coccus: 31, rod: 44, swarm: 44, runner: 40, splitter: 41, armored: 6 },
      { coccus: 31, rod: 45, swarm: 45, runner: 41, splitter: 41, armored: 8 },
      { coccus: 30, rod: 46, swarm: 47, runner: 42, splitter: 41, armored: 10 },
      { coccus: 30, rod: 48, swarm: 50, runner: 45, splitter: 43, armored: 13 },
    ] as Partial<Record<KindId, number>>[],
  },

  // ------------------------------------------------------------
  //  ИНТЕРФЕЙС
  // ------------------------------------------------------------
  ui: {
    /** Если организм за краем экрана и бактерия ближе этого расстояния до него, подсказка «◀ Организм» мигает красным. Пикселей. */
    dangerDistancePx: 520,
    /** Сколько миллисекунд держится всплывающая подсказка сверху экрана. */
    toastMs: 1800,
    /** Какие скорости игры переключает кнопка рядом с паузой (по кругу): 1 — обычная. Ускоряется всё: бактерии, башни, волны. ×5 добавлена 15 октября 2026 (решение владельца, пункт 5 плана тестировщика): кадр на высокой скорости делится на шаги не длиннее 1/30 с (`SIM_STEP_SEC` в `GameScene`), а остаток паузы башни переносится на следующий выстрел, поэтому урон в секунду от скорости не зависит. */
    speeds: [1, 2, 3, 5] as number[],
  },

  // ------------------------------------------------------------
  //  ОТКЛИК (вспышка, частицы, «+монеты», тряска, звук)
  // ------------------------------------------------------------
  feedback: {
    /** Сколько частиц разлетается на месте уничтоженной бактерии. 0 — без частиц. */
    particlesPerKill: 12,
    /** Скорость самых быстрых частиц, пикселей в секунду, и сколько они живут, миллисекунд. */
    particleSpeed: 220,
    particleLifeMs: 450,

    /** При частых уничтожениях частиц на каждое меньше: до стольких уничтожений в секунду — полное число (particlesPerKill), при большем —
     *  во столько раз меньше, во сколько уничтожений больше, но не меньше particleMinPerKill на каждое. */
    particleFullRate: 6,
    particleMinPerKill: 3,

    /** Сколько миллисекунд всплывает надпись «+монеты». */
    popupMs: 800,
    /** Сколько надписей «+монеты» может быть на экране одновременно; лишние не показываются. */
    popupMax: 12,
    /** Сколько вспышек попадания может быть на экране одновременно; лишние не показываются. */
    flashMax: 40,
    /** Сколько расходящихся колец, кругов и искр (взрыв Шипучки, холод, кольца постановки, слияния, глушения и лужи) может быть на экране одновременно. Запас объектов
     *  готовится заранее; когда все заняты, самый старый (почти угасший) заменяется новым. */
    ringMax: 60,
    /** Сколько лучей Шприца (по одному на удар очереди) может быть на экране одновременно; когда все заняты, самый старый заменяется новым. */
    beamMax: 40,
    /** Числа урона над бактерией при каждом попадании (решение владельца 8 октября 2026: числа не ограничивать). Живут damageNumMs миллисекунд; удары по одной бактерии подряд
     *  в пределах damageNumMergeMs складываются в одно растущее число. На экране не больше damageNumMax чисел одновременно (запас объектов для телефона: при переполнении
     *  вытесняется самое мелкое число, если новое крупнее). Размер числа растёт с долей прочности бактерии, которую снял удар: от damageNumSizes[0] до последнего; пороги —
     *  damageNumSteps (доли прочности). */
    damageNumMs: 750,
    damageNumMergeMs: 260,
    /** Число урона не рисуется поверх соседнего свежего (младше damageNumMergeMs), если оно ближе этого расстояния, пикселей мира: удары складываются в одно число (у развилки толпа, 14 октября 2026). */
    damageNumNearPx: 44,
    damageNumMax: 90,
    damageNumSteps: [0.06, 0.15, 0.3] as number[],
    damageNumSizes: [0.5, 0.7, 0.95, 1.25] as number[],

    /** Красная вспышка экрана при потере жизни: сколько миллисекунд гаснет и наименьший промежуток между началами вспышек, миллисекунд. На экране одна вспышка за раз:
     *  потеря жизни раньше чем через lifeFlashMinGapMs после начала прошлой вспышки новой вспышки не даёт (жизнь списывается, тряска — как обычно).
     *  Не чаще 3 вспышек в секунду — WCAG 2.1, критерий 2.3.1 «Три вспышки» (решение владельца 20 октября 2026, сообщение 2, п. 1.5): промежуток ≥ 334 мс;
     *  400 мс > lifeFlashMs — прошлая вспышка успевает погаснуть, вспышки не складываются (было: новая вспышка на каждую потерю, вспышки складывались). */
    lifeFlashMs: 380,
    lifeFlashMinGapMs: 400,
    /** Яркость вспышки потери жизни в начале (0–1, режим сложения цветов). */
    lifeFlashAlpha: 0.45,

    /** Тряска экрана при потере жизни: сколько миллисекунд и насколько сильно
     *  (0.006 — лёгкая, 0.02 — сильная). 0 — без тряски. */
    lifeLostShakeMs: 240,
    lifeLostShakeIntensity: 0.012,

    /** Громкость звуков от 0 до 1. 0 — звука нет вообще. */
    soundVolume: 0.3,
    /** Частые звуки (выстрелы, попадания, гибели, взрывы): не чаще одного звука одного вида за столько миллисекунд (решение владельца 15 октября 2026, docs/tester-feedback-plan-2026-10-15.md, пункт 6: на поздних волнах выходило до 160 тонов в секунду игры, на ×3 — 485 в реальную секунду). */
    soundMinGapMs: 80,
    /** … и не больше стольких тонов одновременно (лишние частые звуки пропускаются; постановка, слияние, волна, победа и проигрыш идут всегда). */
    soundMaxVoices: 16,
    /** Звук плёнки Кариеса — не чаще одного раза за столько миллисекунд (план звука 4 декабря 2026, п. 2: Кариес кладёт плёнку раз в 1 с). */
    soundFilmGapMs: 2000,
    /** Плевок слизью (глава 3): не чаще раза в столько мс, миллисекунд. */
    soundSpitGapMs: 700,
    /** Режим «Без вспышек и тряски» (окно «Настройки», этап 8, п. 3): вместо красной вспышки экрана и тряски при потере жизни — неподвижная красная обводка окна карты.
     *  Сколько миллисекунд обводка видна целиком, сколько затем плавно гаснет, толщина, пикселей экрана игры. Числа игры режим не меняет. */
    calmMarkMs: 700,
    calmMarkFadeMs: 400,
    calmMarkWidth: 6,
  },

  // ------------------------------------------------------------
  //  НАСТРОЙКИ ИГРОКА (окно «Настройки», этап 8, пп. 3–4; решение владельца 20 ноября 2026, сообщение 1, п. 6)
  // ------------------------------------------------------------
  settings: {
    /** Громкость по умолчанию (новый игрок), процентов: 0–100. Ползунок «Громкость» меняет её шагом `volumeStep`; 0 % — звука нет. Громкость умножается на `feedback.soundVolume`. */
    volumeDefault: 70,
    /** Громкость музыки по умолчанию (новый игрок), процентов: ползунок «Музыка» (план звука 4 декабря 2026, вариант Б; решение владельца 4 декабря 2026, сообщение 2, п. 5). */
    musicDefault: 40,
    /** Шаг ползунков «Звуки» и «Музыка», процентов. */
    volumeStep: 10,
    /** За сколько секунд громкость плавно доходит до нового значения (постоянная времени, секунд): без щелчков при движении ползунка. */
    volumeRampSec: 0.03,
  },

  // ------------------------------------------------------------
  //  МУЗЫКА (src/music.ts; план звука docs/sound-plan-2026-12-04.md, п. 3; решение владельца 4 декабря 2026, сообщение 2, п. 5)
  // ------------------------------------------------------------
  music: {
    /** Громкость музыки от 0 до 1 при ползунке «Музыка» 100 % (0 — музыки нет совсем). */
    volume: 0.22,
    /** Громкость голосов (доля громкости музыки): бас, аккорды, мелодия. */
    bassGain: 0.5,
    padGain: 0.12,
    leadGain: 0.3,
    /** Тактов в петле (по 4 доли, по 8 восьмых). */
    bars: 16,
    /** Доля пауз в мелодии (0–1). */
    restShare: 0.35,
    /** Волна с боссом: темп × столько. */
    bossTempoMul: 1.15,
    /** Пауза, «Улучшения», конец попытки: громкость музыки × столько. */
    duckMul: 0.4,
    /** За сколько секунд громкость музыки плавно доходит до нового значения (постоянная времени, секунд). */
    fadeSec: 0.25,
    /** Ноты планируются на столько секунд вперёд; таймер планирования — раз в столько миллисекунд. */
    aheadSec: 0.2,
    tickMs: 50,
    /** Темы: тоника (Гц), темп (долей в минуту), тембр мелодии, зерно рисунка. Меню — спокойная; главы 1–15 — по одной. */
    themes: {
      menu: { root: 220, bpm: 76, wave: 'sine', seed: 11 },
      chapters: [
        { root: 247, bpm: 96, wave: 'triangle', seed: 101 }, // 1 Горло и нос
        { root: 262, bpm: 100, wave: 'triangle', seed: 102 }, // 2 Рот и зубы
        { root: 233, bpm: 98, wave: 'sine', seed: 103 }, // 3
        { root: 277, bpm: 104, wave: 'triangle', seed: 104 }, // 4
        { root: 220, bpm: 100, wave: 'sine', seed: 105 }, // 5
        { root: 294, bpm: 106, wave: 'triangle', seed: 106 }, // 6
        { root: 208, bpm: 102, wave: 'sine', seed: 107 }, // 7
        { root: 262, bpm: 108, wave: 'triangle', seed: 108 }, // 8
        { root: 247, bpm: 104, wave: 'sine', seed: 109 }, // 9
        { root: 311, bpm: 110, wave: 'triangle', seed: 110 }, // 10
        { root: 233, bpm: 106, wave: 'sine', seed: 111 }, // 11
        { root: 277, bpm: 112, wave: 'triangle', seed: 112 }, // 12
        { root: 196, bpm: 108, wave: 'sine', seed: 113 }, // 13
        { root: 294, bpm: 114, wave: 'triangle', seed: 114 }, // 14
        { root: 220, bpm: 116, wave: 'triangle', seed: 115 }, // 15
      ],
    } as { menu: { root: number; bpm: number; wave: OscillatorType; seed: number }; chapters: { root: number; bpm: number; wave: OscillatorType; seed: number }[] },
  },

  // ------------------------------------------------------------
  //  ОЧКИ ДНК И УЛУЧШЕНИЯ ВНЕ ПАРТИИ (этап 6а, проект — docs/upgrades.md)
  // ------------------------------------------------------------
  meta: {
    dna: {
      /** Очки ДНК за пройденные волны (документ дизайна docs/redesign-2026-10-19.md, раздел 6.1): за n-ю волну `waveBase + waveStep · n`, за k пройденных волн `waveBase · k + waveStep · k · (k + 1) / 2` = 2k + 0,1·k(k+1)
       *  (было 2 + 0,516·n), умножается на множитель уровня `levelMul`; округление один раз за партию. Начисляются и за проигрыш. Единицы: ДНК. */
      waveBase: 2,
      waveStep: 0.2,
      /** Множитель очков за волны по уровням 1–30: уровень 1 — 1, уровни 2–30 — 1,64 (решение владельца 26 октября 2026, сообщение 6, п. 2: экономика — вариант А плана
       *  `docs/content-plan-2026-10-26.md`, раздел 6: древо ≈ 76 700 ДНК, к концу игры покупается ≈ 75 %). Прежний рост «1; 1,6; 2,4 … 8» отменён (сообщение 1 от 26 октября 2026, п. 5.2). */
      levelMul: [1, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64, 1.64] as number[],
      /** Нижняя граница очков за попытку, ДНК: 0 — границы нет (решение владельца 20 октября 2026, сообщение 2, п. 1.1: граница 12 ДНК отменена — «В меню» до первой волны давало 12 бесплатных ДНК,
       *  быстрая гибель на повторе — 12 вместо 3–4). Попытка платит только за пройденные волны, боссов, «без потерь», монеты и звёзды. Было 12. */
      floor: 0,
      /** За первую победу над каждым мини-боссом уровня и над боссом уровня, очков ДНК (один раз). */
      miniBossFirst: 30,
      bossFirst: 150,
      /** Уровень без потери жизней: +25 % очков за волны, один раз на уровень. */
      flawlessShare: 0.25,
      /** Добавка за победу на уровне без босса (уровни прежнего формата), очков ДНК; платится только при первой победе. На уровне с боссом её заменяет `bossFirst`. */
      winBonus: 15,
      /** Доля очков за волны на уже пройденном уровне (было 0,1, правило В; документ дизайна, раздел 6.2): мини-боссы, босс и «без потерь» на повторе не платятся. */
      replayFactor: 0.3,
      /** Остаток монет на победе переводится в очки ДНК (решение владельца 14 октября 2026, вариант А): 1 очко за каждые coinsPerPoint монет, но не больше coinsCapShare от очков за волны. На повторе — × replayFactor. */
      coinsPerPoint: 100,
      coinsCapShare: 0.1,
    },
    /** Улучшения вне партии — древо (документ дизайна, раздел 5). Одна строка — один узел; порядок строк — порядок в сохранении. branch — ветка, effect — что меняется (`UpgradeEffect`), perLevel — эффект уровня,
     *  prices — цены уровней в очках ДНК (число цен = наибольший уровень), requires — родитель и его нужный уровень. Башни открываются только узлами ветки `towers` (Таблетка — с начала);
     *  ветка башни (Сила, Скорострельность, Дальность, Оптовая закупка, ключевой узел) открыта, когда куплен узел башни. Потолок урона вне партии одной башни: ×2,0 («Сильное вещество») × ×1,4 (Сила ветки) = ×2,8. */
    upgrades: {
      /** Сильное вещество: урон всех башен +10 % за уровень, 10 уровней (всего ×2,0); цены по возрастанию, всего 1 252 (решение владельца 19 октября 2026). «Сильное вещество II» убрано. */
      damage: { branch: 'body', effect: 'damage', perLevel: 0.1, prices: [50, 65, 80, 95, 110, 125, 145, 165, 190, 227] },
      /** Питательная среда: +25 стартовых монет, 6 уровней (было +50 × 10). */
      coins: { branch: 'body', effect: 'coins', perLevel: 25, prices: [10, 14, 18, 24, 30, 40], requires: ['damage', 1] },
      /** Быстрый обмен веществ: награда +4 %, 5 уровней (было +5 % × 10). */
      reward: { branch: 'body', effect: 'reward', perLevel: 0.04, prices: [15, 20, 30, 40, 55], requires: ['damage', 2] },
      lives: { branch: 'defense', effect: 'lives', perLevel: 1, prices: [40, 50, 70], requires: ['coins', 3] },
      shield: { branch: 'defense', effect: 'shield', perLevel: 1, prices: [35, 45, 60, 75, 100], requires: ['lives', 1] },
      recycle: { branch: 'defense', effect: 'sellRefund', perLevel: 0.03, prices: [25, 30, 40, 55, 70], requires: ['coins', 5] },
      reinforce: { branch: 'defense', effect: 'waveCoins', perLevel: 3, prices: [25, 30, 40, 55, 70, 95, 120, 155], requires: ['reward', 3] },
      /** Узлы башен (раздел 5.1): Сироп 10 → Шипучка 20 → Шприц 40 (решение владельца 22 октября 2026) → Ампула 320 и Лампа 380 → Антибиотик 480 → Витамин 700 → Холод 800 → Пластырь 900. */
      towerSyrup: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [10] },
      towerFizz: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [20], requires: ['towerSyrup', 1] },
      towerSyringe: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [40], requires: ['towerFizz', 1] },
      towerAmpule: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [320], requires: ['towerSyringe', 1] },
      towerAntibiotic: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [480], requires: ['towerAmpule', 1] },
      towerLamp: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [380], requires: ['towerSyringe', 1] },
      towerVitamin: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [700], requires: ['towerAntibiotic', 1] },
      towerFrost: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [800], requires: ['towerVitamin', 1] },
      towerPatch: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [900], requires: ['towerFrost', 1] },
      /** Узлы башен этапа 7 (решение владельца 4 декабря 2026, сообщение 2, п. 1; docs/stage-7-plan.md, п. 9): купить можно с первого уровня главы башни (`fromLevel`). */
      towerSerum: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [600], requires: ['towerPatch', 1], fromLevel: 5 },
      towerSpray: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [800], requires: ['towerSerum', 1], fromLevel: 9 },
      towerProbiotic: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [950], requires: ['towerSpray', 1], fromLevel: 13 },
      towerDrip: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [1100], requires: ['towerProbiotic', 1], fromLevel: 17 },
      towerVaccine: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [1250], requires: ['towerDrip', 1], fromLevel: 21 },
      towerSorbent: { branch: 'towers', effect: 'tower', perLevel: 1, prices: [1400], requires: ['towerVaccine', 1], fromLevel: 25 },
      /** «Лихорадка» (умение, 150 ДНК, после Шипучки): все башни стреляют вдвое чаще 8 с, перезарядка 60 с (`abilities.fever`). */
      fever: { branch: 'skills', effect: 'fever', perLevel: 1, prices: [150], requires: ['towerFizz', 1] },
      /** «Автостарт волны» (40 ДНК, после Шипучки): следующая волна выходит сразу, как только на поле не осталось бактерий, не дожидаясь конца паузы. */
      autoWave: { branch: 'skills', effect: 'autoWave', perLevel: 1, prices: [40], requires: ['towerFizz', 1] },
      /** Ветки башен (раздел 5.2): Сила (урон +8 % × 5), Скорострельность (пауза −4 % × 5), Дальность (радиус +3 % × 4), Оптовая закупка (цена −3 % × 4), ключевой узел (требует Силу 3). Цены у Таблетки; у остальных ×1,2–7.
       *  Продолжение веток (экономика вариант А, решение владельца 26 октября 2026, сообщение 6, п. 2): Сила ещё 3 уровня, Скорострельность ещё 2 (у Витамина — только Сила), цена каждого ×1,25 к прежнему, не дороже 430 ДНК; кольцо — через два от входа сектора (`network.rings`). */
      pillPower: { branch: 'pill', effect: 'towerDamage', perLevel: 0.08, prices: [10, 14, 18, 24, 32, 40, 50, 63], requires: ['damage', 2] },
      pillRate: { branch: 'pill', effect: 'cooldown', perLevel: -0.04, prices: [12, 16, 22, 30, 40, 50, 63], requires: ['pillPower', 2] },
      pillRange: { branch: 'pill', effect: 'range', perLevel: 0.03, prices: [10, 14, 20, 28], requires: ['pillPower', 2] },
      pillCheap: { branch: 'pill', effect: 'price', perLevel: -0.03, prices: [12, 16, 22, 30], requires: ['pillRate', 2] },
      pillKey: { branch: 'pill', effect: 'key', perLevel: 1, prices: [110], requires: ['pillPower', 3] },
      syrupPower: { branch: 'syrup', effect: 'puddleSec', perLevel: 0.08, prices: [12, 16, 22, 30, 40, 50, 63, 79], requires: ['towerSyrup', 1] },
      syrupRate: { branch: 'syrup', effect: 'cooldown', perLevel: -0.04, prices: [14, 19, 26, 36, 48, 60, 75], requires: ['syrupPower', 2] },
      syrupRange: { branch: 'syrup', effect: 'range', perLevel: 0.03, prices: [12, 17, 24, 34], requires: ['syrupPower', 2] },
      syrupCheap: { branch: 'syrup', effect: 'price', perLevel: -0.03, prices: [14, 19, 26, 36], requires: ['syrupRate', 2] },
      syrupKey: { branch: 'syrup', effect: 'key', perLevel: 1, prices: [130], requires: ['syrupPower', 3] },
      fizzPower: { branch: 'fizz', effect: 'towerDamage', perLevel: 0.08, prices: [14, 18, 24, 32, 42, 53, 66, 83], requires: ['towerFizz', 1] },
      fizzRate: { branch: 'fizz', effect: 'cooldown', perLevel: -0.04, prices: [16, 21, 29, 40, 53, 66, 83], requires: ['fizzPower', 2] },
      fizzRange: { branch: 'fizz', effect: 'range', perLevel: 0.03, prices: [13, 19, 27, 37], requires: ['fizzPower', 2] },
      fizzCheap: { branch: 'fizz', effect: 'price', perLevel: -0.03, prices: [16, 21, 29, 40], requires: ['fizzRate', 2] },
      fizzKey: { branch: 'fizz', effect: 'key', perLevel: 1, prices: [160], requires: ['fizzPower', 3] },
      syringePower: { branch: 'syringe', effect: 'towerDamage', perLevel: 0.08, prices: [30, 40, 52, 66, 82, 103, 129, 161], requires: ['towerSyringe', 1] },
      syringeRate: { branch: 'syringe', effect: 'cooldown', perLevel: -0.04, prices: [36, 48, 66, 90, 120, 150, 188], requires: ['syringePower', 2] },
      syringeRange: { branch: 'syringe', effect: 'beamWidth', perLevel: 2, prices: [30, 42, 60, 84], requires: ['syringePower', 2] },
      syringeCheap: { branch: 'syringe', effect: 'price', perLevel: -0.03, prices: [36, 48, 66, 90], requires: ['syringeRate', 2] },
      syringeKey: { branch: 'syringe', effect: 'key', perLevel: 1, prices: [360], requires: ['syringePower', 3] },
      ampulePower: { branch: 'ampule', effect: 'towerDamage', perLevel: 0.08, prices: [40, 52, 66, 82, 100, 125, 156, 195], requires: ['towerAmpule', 1] },
      ampuleRate: { branch: 'ampule', effect: 'cooldown', perLevel: -0.04, prices: [48, 64, 88, 120, 160, 200, 250], requires: ['ampulePower', 2] },
      ampuleRange: { branch: 'ampule', effect: 'range', perLevel: 0.03, prices: [40, 56, 80, 112], requires: ['ampulePower', 2] },
      ampuleCheap: { branch: 'ampule', effect: 'price', perLevel: -0.03, prices: [48, 64, 88, 120], requires: ['ampuleRate', 2] },
      ampuleKey: { branch: 'ampule', effect: 'key', perLevel: 1, prices: [420], requires: ['ampulePower', 3] },
      antibioticPower: { branch: 'antibiotic', effect: 'towerDamage', perLevel: 0.08, prices: [50, 64, 80, 98, 120, 150, 188, 235], requires: ['towerAntibiotic', 1] },
      antibioticRate: { branch: 'antibiotic', effect: 'cooldown', perLevel: -0.04, prices: [60, 80, 110, 150, 200, 250, 313], requires: ['antibioticPower', 2] },
      antibioticRange: { branch: 'antibiotic', effect: 'range', perLevel: 0.03, prices: [50, 70, 100, 140], requires: ['antibioticPower', 2] },
      antibioticCheap: { branch: 'antibiotic', effect: 'price', perLevel: -0.03, prices: [60, 80, 110, 150], requires: ['antibioticRate', 2] },
      antibioticKey: { branch: 'antibiotic', effect: 'key', perLevel: 1, prices: [520], requires: ['antibioticPower', 3] },
      lampPower: { branch: 'lamp', effect: 'towerDamage', perLevel: 0.08, prices: [40, 52, 66, 82, 100, 125, 156, 195], requires: ['towerLamp', 1] },
      lampRate: { branch: 'lamp', effect: 'cooldown', perLevel: -0.04, prices: [48, 64, 88, 120, 160, 200, 250], requires: ['lampPower', 2] },
      lampRange: { branch: 'lamp', effect: 'range', perLevel: 0.03, prices: [40, 56, 80, 112], requires: ['lampPower', 2] },
      lampCheap: { branch: 'lamp', effect: 'price', perLevel: -0.03, prices: [48, 64, 88, 120], requires: ['lampRate', 2] },
      lampKey: { branch: 'lamp', effect: 'key', perLevel: 1, prices: [400], requires: ['lampPower', 3] },
      vitaminPower: { branch: 'vitamin', effect: 'auraBoost', perLevel: -0.02, prices: [70, 90, 115, 145, 180, 225, 281, 351], requires: ['towerVitamin', 1] },
      vitaminRange: { branch: 'vitamin', effect: 'range', perLevel: 0.03, prices: [70, 98, 140, 196], requires: ['vitaminPower', 2] },
      vitaminCheap: { branch: 'vitamin', effect: 'price', perLevel: -0.03, prices: [84, 112, 154, 210], requires: ['vitaminRange', 2] },
      vitaminKey: { branch: 'vitamin', effect: 'key', perLevel: 1, prices: [500], requires: ['vitaminPower', 3] },
      frostPower: { branch: 'frost', effect: 'freezeTime', perLevel: 0.06, prices: [80, 100, 125, 155, 190, 238, 298, 373], requires: ['towerFrost', 1] },
      frostRate: { branch: 'frost', effect: 'cooldown', perLevel: -0.04, prices: [96, 128, 176, 240, 320, 400, 430], requires: ['frostPower', 2] },
      frostRange: { branch: 'frost', effect: 'range', perLevel: 0.03, prices: [80, 112, 160, 224], requires: ['frostPower', 2] },
      frostCheap: { branch: 'frost', effect: 'price', perLevel: -0.03, prices: [96, 128, 176, 240], requires: ['frostRate', 2] },
      frostKey: { branch: 'frost', effect: 'key', perLevel: 1, prices: [500], requires: ['frostPower', 3] },
      patchPower: { branch: 'patch', effect: 'towerDamage', perLevel: 0.08, prices: [70, 98, 126, 168, 224, 280, 350, 430], requires: ['towerPatch', 1] },
      patchRate: { branch: 'patch', effect: 'cooldown', perLevel: -0.04, prices: [84, 112, 154, 210, 280, 350, 430], requires: ['patchPower', 2] },
      patchRange: { branch: 'patch', effect: 'range', perLevel: 0.03, prices: [70, 98, 140, 196], requires: ['patchPower', 2] },
      patchCheap: { branch: 'patch', effect: 'price', perLevel: -0.03, prices: [84, 112, 154, 210], requires: ['patchRate', 2] },
      patchKey: { branch: 'patch', effect: 'key', perLevel: 1, prices: [420], requires: ['patchPower', 3] },
      /** Сыворотка и Спрей (docs/stage-7-plan.md, п. 9.3): цены — цены Пластыря × 0,8 и × 0,9, продолжение не дороже 430; Сила — удержание крупных и отброс +8 % за узел. */
      serumPower: { branch: 'serum', effect: 'towerDamage', perLevel: 0.08, prices: [56, 78, 101, 134, 179, 224, 280, 344], requires: ['towerSerum', 1] },
      serumRate: { branch: 'serum', effect: 'cooldown', perLevel: -0.04, prices: [67, 90, 123, 168, 224, 280, 344], requires: ['serumPower', 2] },
      serumRange: { branch: 'serum', effect: 'range', perLevel: 0.03, prices: [56, 78, 112, 157], requires: ['serumPower', 2] },
      serumCheap: { branch: 'serum', effect: 'price', perLevel: -0.03, prices: [67, 90, 123, 168], requires: ['serumRate', 2] },
      serumKey: { branch: 'serum', effect: 'key', perLevel: 1, prices: [336], requires: ['serumPower', 3] },
      sprayPower: { branch: 'spray', effect: 'towerDamage', perLevel: 0.08, prices: [63, 88, 113, 151, 202, 252, 315, 387], requires: ['towerSpray', 1] },
      sprayRate: { branch: 'spray', effect: 'cooldown', perLevel: -0.04, prices: [76, 101, 139, 189, 252, 315, 387], requires: ['sprayPower', 2] },
      sprayRange: { branch: 'spray', effect: 'range', perLevel: 0.03, prices: [63, 88, 126, 176], requires: ['sprayPower', 2] },
      sprayCheap: { branch: 'spray', effect: 'price', perLevel: -0.03, prices: [76, 101, 139, 189], requires: ['sprayRate', 2] },
      sprayKey: { branch: 'spray', effect: 'key', perLevel: 1, prices: [378], requires: ['sprayPower', 3] },
      /** Пробиотик и Капельница (п. 9.3): цены — Пластыря × 1,0 и × 1,1, продолжение не дороже 430. Сила Пробиотика — монеты +5 % за узел; вместо Скорострельности — «Урожай» (+1 монета за волну за узел, решение владельца 4 декабря 2026, сообщение 2, п. 1.4). */
      probioticPower: { branch: 'probiotic', effect: 'towerDamage', perLevel: 0.05, prices: [70, 98, 126, 168, 224, 280, 350, 430], requires: ['towerProbiotic', 1] },
      probioticHarvest: { branch: 'probiotic', effect: 'harvest', perLevel: 1, prices: [84, 112, 154, 210, 280, 350, 430], requires: ['probioticPower', 2] },
      probioticRange: { branch: 'probiotic', effect: 'range', perLevel: 0.03, prices: [70, 98, 140, 196], requires: ['probioticPower', 2] },
      probioticCheap: { branch: 'probiotic', effect: 'price', perLevel: -0.03, prices: [84, 112, 154, 210], requires: ['probioticHarvest', 2] },
      probioticKey: { branch: 'probiotic', effect: 'key', perLevel: 1, prices: [420], requires: ['probioticPower', 3] },
      dripPower: { branch: 'drip', effect: 'towerDamage', perLevel: 0.08, prices: [77, 108, 139, 185, 246, 308, 385, 430], requires: ['towerDrip', 1] },
      dripRate: { branch: 'drip', effect: 'cooldown', perLevel: -0.04, prices: [92, 123, 169, 231, 308, 385, 430], requires: ['dripPower', 2] },
      dripRange: { branch: 'drip', effect: 'range', perLevel: 0.03, prices: [77, 108, 154, 216], requires: ['dripPower', 2] },
      dripCheap: { branch: 'drip', effect: 'price', perLevel: -0.03, prices: [92, 123, 169, 231], requires: ['dripRate', 2] },
      dripKey: { branch: 'drip', effect: 'key', perLevel: 1, prices: [462], requires: ['dripPower', 3] },
      vaccinePower: { branch: 'vaccine', effect: 'towerDamage', perLevel: 0.04, prices: [84, 118, 151, 202, 269, 336, 420, 430], requires: ['towerVaccine', 1] },
      vaccineRate: { branch: 'vaccine', effect: 'cooldown', perLevel: -0.04, prices: [101, 134, 185, 252, 336, 420, 430], requires: ['vaccinePower', 2] },
      vaccineRange: { branch: 'vaccine', effect: 'range', perLevel: 0.03, prices: [84, 118, 168, 235], requires: ['vaccinePower', 2] },
      vaccineCheap: { branch: 'vaccine', effect: 'price', perLevel: -0.03, prices: [101, 134, 185, 252], requires: ['vaccineRate', 2] },
      vaccineKey: { branch: 'vaccine', effect: 'key', perLevel: 1, prices: [504], requires: ['vaccinePower', 3] },
      sorbentPower: { branch: 'sorbent', effect: 'towerDamage', perLevel: 0.08, prices: [91, 127, 164, 218, 291, 364, 430, 430], requires: ['towerSorbent', 1] },
      sorbentRate: { branch: 'sorbent', effect: 'cooldown', perLevel: -0.04, prices: [109, 146, 200, 273, 364, 430, 430], requires: ['sorbentPower', 2] },
      sorbentRange: { branch: 'sorbent', effect: 'range', perLevel: 0.03, prices: [91, 127, 182, 255], requires: ['sorbentPower', 2] },
      sorbentCheap: { branch: 'sorbent', effect: 'price', perLevel: -0.03, prices: [109, 146, 200, 273], requires: ['sorbentRate', 2] },
      sorbentKey: { branch: 'sorbent', effect: 'key', perLevel: 1, prices: [546], requires: ['sorbentPower', 3] },
      /** Перемычки «Связка» (docs/stage-7-plan.md, п. 9.3; решение владельца 4 декабря 2026, сообщение 2, п. 1.5): у каждой башни три уровня в кольцах 4, 5, 6; сила башен своего и следующего сектора +2 % за уровень.
       *  Первый уровень — рядом с узлом своего сектора в ближайшем кольце не дальше 4-го (связь короткая); дальше — по орбите к соседним секторам. */
      pillLink: { branch: 'pill', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['pillPower', 6] },
      syrupLink: { branch: 'syrup', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['syrupPower', 6] },
      fizzLink: { branch: 'fizz', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['fizzPower', 6] },
      syringeLink: { branch: 'syringe', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['syringePower', 6] },
      ampuleLink: { branch: 'ampule', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['ampuleRate', 5] },
      lampLink: { branch: 'lamp', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['lampRate', 5] },
      antibioticLink: { branch: 'antibiotic', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['antibioticRate', 5] },
      vitaminLink: { branch: 'vitamin', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['vitaminCheap', 4] },
      frostLink: { branch: 'frost', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['frostPower', 5] },
      patchLink: { branch: 'patch', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['patchPower', 5] },
      serumLink: { branch: 'serum', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['serumRate', 5] },
      sprayLink: { branch: 'spray', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['sprayRate', 5] },
      probioticLink: { branch: 'probiotic', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['probioticPower', 5] },
      dripLink: { branch: 'drip', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['dripPower', 1] },
      vaccineLink: { branch: 'vaccine', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['vaccinePower', 1] },
      sorbentLink: { branch: 'sorbent', effect: 'link', perLevel: 0.02, prices: [120, 150, 180], requires: ['sorbentPower', 1] },
    } as Record<string, UpgradeSpec>,
    /**
     * Сеть древа (вид «Атом», устройство как пассивное древо PoE — решения владельца 26 октября 2026, сообщения 2–4; макет `?qa&treemock=net` принят, сообщение 4, п. 10):
     * каждый уровень узла `upgrades` — отдельный малый узел сети (`id#L`), взять его можно, только если открыто его кольцо и он соседний со взятым (или с ядром, или с купленной башней).
     * Соседство: уровни одного узла подряд; первый уровень — с узлом из `requires` (как прежде); соседние по кругу сектора в одном кольце — дугой орбиты
     * (порядок секторов — `sectors`; дуга соединяет последний уровень крайней цепочки одного сектора с последним уровнем первой цепочки следующего). Узлы башен — вне колец, только ценой.
     * Сброс сети между попытками бесплатный: возвращаются все ДНК малых и ключевых узлов (узлы башен остаются).
     */
    network: {
      /** Кольцо k (1–6) открывается победой на уровне `ringOpenAfter[k − 1]` (0 — открыто сразу). Было [0, 2, 6, 11, 17, 23] (решение 26 октября 2026, план `docs/levels30-enemies-plan-2026-10-26.md`, п. 3);
       *  затем [0, 2, 3, 5, 8, 10] — временные числа 26 ноября 2026 (решение владельца 4 декабря 2026, сообщение 1, п. 3).
       *  График на полном древе, сообщение 2 от 5 декабря 2026: кольцо 4 — после победы на уровне 6, кольцо 5 — на 11-м, кольцо 6 — на 15-м; расчёт — `docs/rings-schedule-2026-12-04.md`.
       *  Кольцо 4 — после победы на уровне 5 (решение владельца 8 декабря 2026, п. 1: между попытками на уровне 6 нечего было купить). */
      ringOpenAfter: [0, 2, 3, 5, 11, 15] as number[],
      /** Порядок секторов по кругу (сверху по часовой): «Организм», «Защита» (с умениями), ветки башен. */
      sectors: ['body', 'defense', 'pill', 'syrup', 'fizz', 'syringe', 'ampule', 'lamp', 'antibiotic', 'vitamin', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'drip', 'vaccine', 'sorbent'] as string[],
      /** Кольцо каждого уровня узла: `id: [кольцо уровня 1, уровня 2, …]` (план, п. 3: сектор башни начинается в кольце входа — первые четыре башни 1, Ампула и Лампа 2, Антибиотик и Витамин 3, Холод и Пластырь 4). */
      rings: {
      damage: [1, 1, 1, 1, 1, 2, 2, 3, 4, 5],
      coins: [1, 1, 1, 1, 1, 1],
      reward: [1, 1, 2, 2, 3],
      lives: [2, 2, 2],
      shield: [2, 2, 3, 3, 3],
      recycle: [2, 2, 3, 3, 3],
      reinforce: [3, 3, 3, 4, 4, 4, 5, 5],
      fever: [3],
      autoWave: [2],
      pillPower: [1, 1, 1, 1, 1, 4, 4, 4],
      pillRate: [1, 1, 1, 2, 2, 4, 4],
      pillRange: [1, 1, 1, 1],
      pillCheap: [2, 2, 2, 2],
      pillKey: [2],
      syrupPower: [1, 1, 1, 1, 1, 4, 4, 4],
      syrupRate: [1, 1, 1, 2, 2, 4, 4],
      syrupRange: [1, 1, 1, 1],
      syrupCheap: [2, 2, 2, 2],
      syrupKey: [2],
      fizzPower: [1, 1, 1, 1, 1, 4, 4, 4],
      fizzRate: [1, 1, 1, 2, 2, 4, 4],
      fizzRange: [1, 1, 1, 1],
      fizzCheap: [2, 2, 2, 2],
      fizzKey: [2],
      syringePower: [1, 1, 1, 1, 1, 4, 4, 4],
      syringeRate: [1, 1, 1, 2, 2, 4, 4],
      syringeRange: [1, 1, 1, 1],
      syringeCheap: [2, 2, 2, 2],
      syringeKey: [2],
      ampulePower: [2, 2, 2, 2, 2, 5, 5, 5],
      ampuleRate: [2, 2, 2, 3, 3, 5, 5],
      ampuleRange: [2, 2, 2, 2],
      ampuleCheap: [3, 3, 3, 3],
      ampuleKey: [3],
      antibioticPower: [3, 3, 3, 3, 3, 6, 6, 6],
      antibioticRate: [3, 3, 3, 4, 4, 6, 6],
      antibioticRange: [3, 3, 3, 3],
      antibioticCheap: [4, 4, 4, 4],
      antibioticKey: [4],
      lampPower: [2, 2, 2, 2, 2, 5, 5, 5],
      lampRate: [2, 2, 2, 3, 3, 5, 5],
      lampRange: [2, 2, 2, 2],
      lampCheap: [3, 3, 3, 3],
      lampKey: [3],
      vitaminPower: [3, 3, 3, 3, 3, 6, 6, 6],
      vitaminRange: [3, 3, 3, 3],
      vitaminCheap: [4, 4, 4, 4],
      vitaminKey: [4],
      frostPower: [4, 4, 4, 4, 4, 6, 6, 6],
      frostRate: [4, 4, 4, 5, 5, 6, 6],
      frostRange: [4, 4, 4, 4],
      frostCheap: [5, 5, 5, 5],
      frostKey: [5],
      patchPower: [4, 4, 4, 4, 4, 6, 6, 6],
      patchRate: [4, 4, 4, 5, 5, 6, 6],
      patchRange: [4, 4, 4, 4],
      patchCheap: [5, 5, 5, 5],
      patchKey: [5],
      // Сыворотка — вход 2, Спрей — вход 3 (п. 9.3: Сила 1–5, Скорострельность 1–3, Дальность — e; Скорострельность 4–5, Оптовая закупка, ключ — e + 1; продолжение — e + 3)
      serumPower: [2, 2, 2, 2, 2, 5, 5, 5],
      serumRate: [2, 2, 2, 3, 3, 5, 5],
      serumRange: [2, 2, 2, 2],
      serumCheap: [3, 3, 3, 3],
      serumKey: [3],
      sprayPower: [3, 3, 3, 3, 3, 6, 6, 6],
      sprayRate: [3, 3, 3, 4, 4, 6, 6],
      sprayRange: [3, 3, 3, 3],
      sprayCheap: [4, 4, 4, 4],
      sprayKey: [4],
      // Пробиотик — вход 4, Капельница — вход 5
      probioticPower: [4, 4, 4, 4, 4, 6, 6, 6],
      probioticHarvest: [4, 4, 4, 5, 5, 6, 6],
      probioticRange: [4, 4, 4, 4],
      probioticCheap: [5, 5, 5, 5],
      probioticKey: [5],
      dripPower: [5, 5, 5, 5, 5, 6, 6, 6],
      dripRate: [5, 5, 5, 6, 6, 6, 6],
      dripRange: [5, 5, 5, 5],
      dripCheap: [6, 6, 6, 6],
      dripKey: [6],
      vaccinePower: [5, 5, 5, 5, 5, 6, 6, 6],
      vaccineRate: [5, 5, 5, 6, 6, 6, 6],
      vaccineRange: [5, 5, 5, 5],
      vaccineCheap: [6, 6, 6, 6],
      vaccineKey: [6],
      sorbentPower: [6, 6, 6, 6, 6, 6, 6, 6],
      sorbentRate: [6, 6, 6, 6, 6, 6, 6],
      sorbentRange: [6, 6, 6, 6],
      sorbentCheap: [6, 6, 6, 6],
      sorbentKey: [6],
      pillLink: [4, 5, 6],
      syrupLink: [4, 5, 6],
      fizzLink: [4, 5, 6],
      syringeLink: [4, 5, 6],
      ampuleLink: [4, 5, 6],
      lampLink: [4, 5, 6],
      antibioticLink: [4, 5, 6],
      vitaminLink: [4, 5, 6],
      frostLink: [4, 5, 6],
      patchLink: [4, 5, 6],
      serumLink: [4, 5, 6],
      sprayLink: [4, 5, 6],
      probioticLink: [4, 5, 6],
      dripLink: [4, 5, 6],
      vaccineLink: [4, 5, 6],
      sorbentLink: [4, 5, 6],
      } as Record<string, number[]>,
    },
    /** Положение узлов на экране «Улучшения»: [колонка, ряд] в клетках дерева; линия идёт от узла к тому, что указан в `requires`. Только вид, на баланс не влияет. */
    treePos: {
      damage: [0, 1.0],
      coins: [1, 0.5],
      reward: [1, 1.6],
      lives: [2, 0.0],
      shield: [3, 0.0],
      recycle: [2, 1.0],
      reinforce: [2, 2.1],
      pillPower: [1, 3.3],
      pillRate: [2, 3.3],
      pillCheap: [3, 3.3],
      pillKey: [1, 4.4],
      pillRange: [2, 4.4],
      towerSyrup: [0, 5.6],
      syrupPower: [1, 5.6],
      syrupRate: [2, 5.6],
      syrupCheap: [3, 5.6],
      syrupKey: [1, 6.7],
      syrupRange: [2, 6.7],
      towerFizz: [0, 7.9],
      fizzPower: [1, 7.9],
      fizzRate: [2, 7.9],
      fizzCheap: [3, 7.9],
      fizzKey: [1, 9.0],
      fizzRange: [2, 9.0],
      fever: [1, 10.2],
      autoWave: [1, 11.3],
      towerSyringe: [0, 12.5],
      syringePower: [1, 12.5],
      syringeRate: [2, 12.5],
      syringeCheap: [3, 12.5],
      syringeKey: [1, 13.6],
      syringeRange: [2, 13.6],
      towerAmpule: [0, 14.8],
      ampulePower: [1, 14.8],
      ampuleRate: [2, 14.8],
      ampuleCheap: [3, 14.8],
      ampuleKey: [1, 15.9],
      ampuleRange: [2, 15.9],
      towerAntibiotic: [0, 17.1],
      antibioticPower: [1, 17.1],
      antibioticRate: [2, 17.1],
      antibioticCheap: [3, 17.1],
      antibioticKey: [1, 18.2],
      antibioticRange: [2, 18.2],
      towerVitamin: [0, 19.4],
      vitaminPower: [1, 19.4],
      vitaminCheap: [3, 20.5],
      vitaminKey: [1, 20.5],
      vitaminRange: [2, 20.5],
      towerFrost: [0, 21.7],
      frostPower: [1, 21.7],
      frostRate: [2, 21.7],
      frostCheap: [3, 21.7],
      frostKey: [1, 22.8],
      frostRange: [2, 22.8],
      towerPatch: [0, 24.0],
      patchPower: [1, 24.0],
      patchRate: [2, 24.0],
      patchCheap: [3, 24.0],
      patchKey: [1, 25.1],
      patchRange: [2, 25.1],
      towerLamp: [0, 26.3],
      lampPower: [1, 26.3],
      lampRate: [2, 26.3],
      lampCheap: [3, 26.3],
      lampKey: [1, 27.4],
      lampRange: [2, 27.4],
    } as Record<string, [number, number]>,
    /** Нижняя граница множителя скорости бактерии в луже Сиропа после всех улучшений и мутаций (было 0,1; документ дизайна, п. 4.2). */
    minSlowFactor: 0.25,
    /** Нижняя граница множителя паузы у ауры Витамина после уровня, мутаций и улучшений: не больше +67 % скорострельности (было 0,3; документ дизайна, п. 4.2). */
    minAuraMul: 0.6,
  },

  // ------------------------------------------------------------
  //  РЕКЛАМА (этап 9, раздел 2 плана docs/stage-9-plan-2026-10-23.md)
  // ------------------------------------------------------------
  ads: {
    /** Сколько монет прибавляет к стартовым монетам СЛЕДУЮЩЕЙ попытки просмотр рекламы с вознаграждением на экране конца попытки (не чаще одного показа за попытку; ДНК реклама не даёт —
     *  решение владельца 23 октября 2026, сообщение 3, п. 5.1). 25 — решение владельца 23 ноября 2026, сообщение 1, п. 6 (строка 1 docs/stage-9-decisions-2026-11-22.md, вариант А):
     *  по лестницам «Горла» (уровень 1, прибавка на каждой попытке) медиана первой победы при +25 — 8 (`45193329181`), как у контроля; при +50 — 7 (`45163265077`), раньше цели 8–10.
     *  Прибавка — 12,5 % стартовых монет (200). Единица — монеты. */
    rewardStartCoins: 25,
  },

  // ------------------------------------------------------------
  //  ЭКРАН ПРОИГРЫША И ПОБЕДЫ
  // ------------------------------------------------------------
  gameOver: {
    /** Сколько миллисекунд после конца уровня тап не запускает игру заново — чтобы не нажать
     *  случайно, продолжая быстро тапать. 500 = полсекунды. */
    restartLockMs: 500,
  },
};

// Только для проверок (?qa&cfg=...): подмена чисел без правки файла. Обычным игрокам не влияет.
applyConfigOverrides(CONFIG);
