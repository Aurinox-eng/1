import { damageMul, keyOwned, linkBonus, upgradeBonus } from './meta';
import { conditionPriceMul } from './conditions';
import { CONFIG, type MutationSpec, type Targeting, type TowerSide, type UpgradeBranch, type UpgradeEffect } from './config';

export type TowerKey = keyof typeof CONFIG.towers;
/** Строка таблицы башен (числа башни уровня 1 без мутаций); колонки описаны в config.ts. */
export interface TowerRow {
  price: number;
  range: number;
  damage: number;
  cooldownMs: number;
  projectileSpeed: number;
  targeting: Targeting;
  side: TowerSide;
  blastRadius: number;
  slowFactor: number;
  slowSec: number;
  puddleRadius: number;
  puddleSec: number;
  puddleLeadPx: number;
  beamPulses: number;
  beamGapMs: number;
  beamLengthPx: number;
  beamHalfWidthPx: number;
  /** Яд ('poison'): HP в секунду и сколько секунд идёт (у остальных башен 0). */
  dotPerSec: number;
  dotSec: number;
  /** Конус ('cone'): угол в градусах (у остальных 0). Аура ('aura'): множитель паузы башен в радиусе на уровне 1 и убыль с уровнем (у остальных 1 и 0). */
  coneDeg: number;
  auraMul: number;
  auraStep: number;
  /** Заморозка ('freeze'): секунд; ловушка ('trap'): секунд приклеивания и HP в секунду (у остальных башен 0). */
  freezeSec: number;
  trapSec: number;
  trapDps: number;
  /** Взрыв ('area'): сколько ближайших к центру бактерий получают полный урон и множитель урона остальным в круге (blastFullTargets 0 — не ограничено, у остальных башен 0 и 1). */
  blastFullTargets: number;
  blastRestMul: number;
  /** Подсветка скрытных (Лампа): секунд подсветки после выхода бактерии из круга range; 0 — не подсвечивает. */
  lightSec: number;
  /** Множитель паузы уровня не ниже этого числа (только у Холода; нет — без нижней границы). */
  minCooldownMul?: number;
  /** Сыворотка ('antibody'): антител за выпуск, их скорость (px/с) и путь (px); удержание крупных — `trapSec`. */
  antibodyCount?: number;
  antibodySpeed?: number;
  antibodyPathPx?: number;
  /** Спрей ('knockback'): отброс назад по дорожке, пикселей; конус — `coneDeg`. */
  knockPx?: number;
  /** Пробиотик ('income'): монет за волну на I уровне и рост с уровнем слияния (×). */
  incomeBase?: number;
  incomeLevelMul?: number;
  /** Вакцина ('mark'): меченые получают ×markMul урона markSec секунд (радиус метки — `range`). */
  markMul?: number;
  markSec?: number;
}

/** Потолок мутаций и улучшений (документ дизайна, п. 4.2), в который упёрлись числа башни: урон в секунду от мутаций (`mutationCaps.dpsMul`), лишние цели, удары очереди луча, угол конуса,
 *  заморозка (доля паузы), пауза от ауры и замедление (нижние границы `meta.minAuraMul`, `meta.minSlowFactor`), копия мутации с долей 0 (`mutationStack.copyShares`). */
export type MutationCap = 'dps' | 'targets' | 'pulses' | 'cone' | 'freeze' | 'aura' | 'slow' | 'copy';

/** Итоговые числа башни: строка таблицы с учётом уровня и выбранных мутаций + свойства мутаций. */
export interface TowerStats extends TowerRow {
  /** Какой башни числа (по нему бактерия-мутант узнаёт вид башни, ударившей последней). */
  towerId: TowerKey;
  armorPierce: boolean;
  extraTargets: number;
  toughest: boolean;
  poisonPerSec: number;
  puddleCount: number;
  chain: boolean;
  acidSec: number;
  acidMul: number;
  secondBeam: boolean;
  spiral: number;
  /** Ключевые узлы древа (`keyNodes`; 0 / false — узел не куплен): доля урона рикошета Таблетки; осколков взрыва Шипучки; секунд без брони у первой цели луча Шприца;
   *  доля урона взрыва убитой Ампулой бактерии; яд Антибиотика переходит на соседа; множитель урона по бактериям в круге Лампы; башни в ауре Витамина не глушатся; множитель урона по замёрзшим. */
  ricochet: number;
  shards: number;
  armorBreakSec: number;
  killBurst: number;
  epidemic: boolean;
  spotlight: number;
  immunity: boolean;
  brittle: number;
  /** «Долгий мороз»: замедление после оттаивания — секунд (0 — нет) и во сколько раз медленнее. «Сильное усиление»: башни в ауре бьют сильнее во столько раз (1 — нет). */
  thawSlowSec: number;
  thawSlowFactor: number;
  auraDamageMul: number;
  /**
   * Ранг опыта ★0–★8 и его умения (`ranks.byTower`; план, разделы 3.1–3.2): доля опыта соседей у Витамина; каждый `nthShot`-й выстрел Таблетки × `nthMul` (0 — нет);
   * цель в центре взрыва Шипучки × `centerMul`; первый / последний удар очереди Шприца × `firstHitMul` / `lastHitMul`; урон Ампулы по мини-боссам и боссу × `bossMul`;
   * башни в ауре Витамина получают × `auraXpMul` опыта; `noHealFrozen` — замороженная Холодом бактерия не лечится.
   */
  rank: number;
  xpShare: number;
  nthShot: number;
  nthMul: number;
  centerMul: number;
  firstHitMul: number;
  lastHitMul: number;
  bossMul: number;
  auraXpMul: number;
  noHealFrozen: boolean;
  /** Сыворотка: антител за выпуск, скорость и путь антител (px), удержанные получают × holdDamageMul урона (★8), «Лизис», «Антитоксин». */
  antibodies: number;
  antibodySpeed: number;
  antibodyPathPx: number;
  holdDamageMul: number;
  lysis: boolean;
  antitoxin: boolean;
  /** Спрей: отброс (px), мелких × smallKnockMul («Напор»), «Мокрая» (секунд и множитель скорости), «Смыв», «Ледяная» (секунд заморозки), «Оглушение» (секунд на месте). */
  knockPx: number;
  smallKnockMul: number;
  wetSec: number;
  wetFactor: number;
  /** Проба: «Вязкая пена» Шипучки — бактерии во взрыве foamSec секунд идут в foamFactor раза медленнее. */
  foamSec: number;
  foamFactor: number;
  flush: boolean;
  knockFreezeSec: number;
  stunSec: number;
  /** Пробиотик: монет за волну до кривой наград (уровень, Сила, «Урожай», мутации, ранги), «Симбиоз», «Закваска», «Микрофлора», «Сообщество» (+монет за соседа). Капельница: «Двойная доза», капель за выпуск («Дозатор»). */
  income: number;
  symbiosisMul: number;
  growPerWave: number;
  lifeEvery: number;
  community: number;
  doubleDose: boolean;
  drops: number;
  /** Вакцина: множитель урона по меченым и срок метки (уровень, Сила, мутации, ранги); «Перекрёстная»; порог «сильнее против вида» (ключ «Иммунная память» — меньше).
   *  Сорбент: «Губка» (замедление стянутых), «Очистка» (убирает плёнку), «Поглощение» (ключ: стянутые absorbSec секунд получают ×absorbMul), ★8 — ×pullDamageMul, пока стоят. */
  markMul: number;
  markSec: number;
  crossKinds: boolean;
  memoryKills: number;
  spongeSec: number;
  spongeFactor: number;
  cleanse: boolean;
  absorbSec: number;
  absorbMul: number;
  pullDamageMul: number;
  /** Потолки, в которые упёрлись числа (для карточки выбора мутации: «достигнутый потолок»). */
  caps: MutationCap[];
}

/** Урон в секунду по одной цели без ауры, паразита и «Лихорадки»: удар (у луча — вся очередь с прибавкой «Спирали» за удар) на паузу; level — уровень башни (прибавка «Спирали» растёт с ним). */
export function statDps(st: TowerStats, level: number): number {
  // яд, ловушка и аура прямого урона не дают (пауза 0 у ауры): 0 (находка аудита MASTER-0012)
  if (st.cooldownMs <= 0) return 0;
  let perShot = st.damage;
  if (st.targeting === 'beam') {
    const pulses = Math.max(1, st.beamPulses);
    const step = st.spiral * CONFIG.towerLevels[Math.min(Math.max(1, level), MAX_TOWER_LEVEL) - 1].damageMul;
    perShot = pulses * st.damage + (step * pulses * (pulses - 1)) / 2;
  }
  return perShot / (st.cooldownMs / 1000);
}

/** Цена постройки башни в монетах: строка таблицы с учётом улучшения «цена башни» (округляется вверх до целого). Слияние бесплатно, продажа считается от этой цены. */
export function towerPrice(id: TowerKey): number {
  // «Отёк» (уровень 7): постройка дороже — множитель условия партии
  return Math.max(1, Math.ceil(CONFIG.towers[id].price * (1 + upgradeBonus('price', id as UpgradeBranch)) * conditionPriceMul() - 1e-9));
}


/** Самый высокий уровень башни. */
export const MAX_TOWER_LEVEL = CONFIG.towerLevels.length;

/** Строка пределов роста для уровня игры (`growthLimits`: последняя строка с `fromLevel` не больше уровня). */
function growthLimit(gameLevel: number): { merge: number; rank: number } {
  let row = CONFIG.growthLimits[0];
  for (const r of CONFIG.growthLimits) if (r.fromLevel <= gameLevel) row = r;
  return row;
}

/** Наибольший уровень слияния на уровне игры: предел роста, но не выше числа уровней башни. */
export function mergeCap(gameLevel: number): number {
  return Math.min(MAX_TOWER_LEVEL, growthLimit(gameLevel).merge);
}

/** Наибольший ранг опыта на уровне игры (звёзды ранга). */
export function rankCap(gameLevel: number): number {
  return growthLimit(gameLevel).rank;
}

/** Два варианта мутации на пороге tier (0 — первый порог, 1 — второй) для башни id. */
export function mutationOptions(id: TowerKey, tier: number): MutationSpec[] {
  return CONFIG.mutations[id]?.[tier] ?? [];
}

/** Мутация башни id по её номеру (порог не нужен: при слиянии у башни бывают мутации обоих порогов и повторы). */
export function mutationById(id: TowerKey, pickId: string): MutationSpec | undefined {
  for (const tier of CONFIG.mutations[id] ?? []) {
    const found = tier.find((m) => m.id === pickId);
    if (found) return found;
  }
  return undefined;
}

/** Особые мутации-«включатели» (бронебойность, второй луч, цепной взрыв, самая прочная цель) работают один раз: второй такой же выбор ничего не добавляет. */
const ONCE_ONLY_FLAGS: ReadonlySet<string> = new Set(['id', 'armorPierce', 'secondBeam', 'chain', 'toughest']);

/** Может ли ещё один экземпляр мутации что-нибудь прибавить: false, если в её описании только флаги из `ONCE_ONLY_FLAGS`. Прибавил ли он этой башне на деле, говорит `workingCopies`. */
export function mutationStacks(id: TowerKey, pickId: string): boolean {
  const spec = mutationById(id, pickId);
  return Boolean(spec) && Object.keys(spec as MutationSpec).some((key) => !ONCE_ONLY_FLAGS.has(key));
}

/**
 * Сколько копий модификации что-нибудь дают этой башне: столько и стоит на карточке после «×». Числа со всеми копиями и с одной одинаковы — работает одна: вторая «Микрофлора» или «Губка» ничего
 * не меняют (список расхождений надписей от 25 декабря 2026, п. 28). Копии, до которых доля `mutationStack.copyShares` дошла нулём, не считаются: шесть «Скорострелов» действуют как три.
 */
export function workingCopies(id: TowerKey, level: number, picks: readonly string[], pickId: string): number {
  const count = picks.filter((p) => p === pickId).length;
  if (count < 2) return count;
  const first = picks.indexOf(pickId);
  const all = computeStats(id, level, picks);
  const one = computeStats(id, level, picks.filter((p, i) => p !== pickId || i === first));
  if (!(Object.keys(all) as (keyof TowerStats)[]).some((key) => key !== 'caps' && all[key] !== one[key])) return 1;
  const idle = CONFIG.mutationStack.copyShares.indexOf(0);
  return idle < 0 ? count : Math.min(count, idle);
}

/** Сколько порогов мутаций башня этого уровня уже достигла. */
export function unlockedTiers(level: number): number {
  return CONFIG.mutationLevels.filter((l) => level >= l).length;
}

/**
 * Числа башни: уровень (таблица `towerLevels`) и мутации `picks` (id по порядку порогов).
 * Урон, пауза, радиусы, лужа и очередь луча считаются здесь один раз; сцена и башня читают готовое.
 */
export function computeStats(id: TowerKey, level: number, picks: readonly string[], rank = 0): TowerStats {
  const base: TowerRow = CONFIG.towers[id];
  const lv = CONFIG.towerLevels[Math.min(Math.max(1, level), MAX_TOWER_LEVEL) - 1];
  let auraBonus = 1;
  const s: TowerStats = {
    ...base,
    towerId: id,
    armorPierce: false,
    extraTargets: 0,
    toughest: false,
    poisonPerSec: 0,
    puddleCount: 1,
    chain: false,
    acidSec: 0,
    acidMul: 1,
    secondBeam: false,
    spiral: 0,
    ricochet: 0,
    shards: 0,
    armorBreakSec: 0,
    killBurst: 0,
    epidemic: false,
    spotlight: 1,
    immunity: false,
    brittle: 1,
    thawSlowSec: 0,
    thawSlowFactor: 1,
    auraDamageMul: 1,
    rank: 0,
    xpShare: CONFIG.xp.vitaminShare,
    nthShot: 0,
    nthMul: 1,
    centerMul: 1,
    firstHitMul: 1,
    lastHitMul: 1,
    bossMul: 1,
    auraXpMul: 1,
    noHealFrozen: false,
    antibodies: base.antibodyCount ?? 0,
    antibodySpeed: base.antibodySpeed ?? 0,
    antibodyPathPx: base.antibodyPathPx ?? 0,
    holdDamageMul: 1,
    lysis: false,
    antitoxin: false,
    knockPx: base.knockPx ?? 0,
    smallKnockMul: 1,
    wetSec: 0,
    wetFactor: 1,
    foamSec: 0,
    foamFactor: 1,
    flush: false,
    knockFreezeSec: 0,
    stunSec: 0,
    income: 0,
    symbiosisMul: 1,
    growPerWave: 0,
    lifeEvery: 0,
    community: 0,
    doubleDose: false,
    drops: 1,
    markMul: base.markMul ?? 1,
    markSec: base.markSec ?? 0,
    crossKinds: false,
    memoryKills: CONFIG.vaccine.memoryKills,
    spongeSec: 0,
    spongeFactor: 1,
    cleanse: false,
    absorbSec: 0,
    absorbMul: 1,
    pullDamageMul: 1,
    caps: [],
  };
  const caps = CONFIG.mutationCaps;
  const hit = new Set<MutationCap>();
  // Насколько мутации подняли урон в секунду (для потолка `mutationCaps.dpsMul`): урон, частота, лишние цели, удары очереди, яд
  let mutDamage = 1;
  let mutRate = 1;
  let mutDot = 1;
  // ловушка Пластыря: прибавка мутаций к урону ловушки — тоже под потолком dpsMul (находка аудита MASTER-0027, решение владельца 28 октября 2026, сообщение 2, п. 5)
  let mutTrap = 1;
  s.damage = base.damage * lv.damageMul;
  s.dotPerSec = base.dotPerSec * lv.damageMul;
  s.trapDps = base.trapDps * lv.damageMul;
  s.freezeSec = base.freezeSec * Math.pow(lv.damageMul, CONFIG.freezeLevelPower);
  s.cooldownMs = base.cooldownMs * Math.max(lv.cooldownMul, base.minCooldownMul ?? 0);
  s.range = base.range * lv.reachMul;
  s.blastRadius = base.blastRadius * lv.reachMul;
  s.puddleRadius = base.puddleRadius * lv.reachMul;
  s.puddleSec = base.puddleSec * lv.puddleSecMul;
  s.slowFactor = base.slowFactor < 1 ? Math.pow(base.slowFactor, lv.slowPower) : 1;
  s.beamPulses = base.beamPulses > 0 ? base.beamPulses + lv.pulsesAdd : 0;
  // Сыворотка и Спрей: удержание и отброс растут с уровнем, как заморозка Холода (damageMul уровня в степени freezeLevelPower)
  if (base.targeting === 'antibody' || base.targeting === 'pull') s.trapSec = base.trapSec * Math.pow(lv.damageMul, CONFIG.freezeLevelPower);
  // Вакцина: прибавка урона по меченым растёт с уровнем так же
  if (base.targeting === 'mark') s.markMul = 1 + ((base.markMul ?? 1) - 1) * Math.pow(lv.damageMul, CONFIG.freezeLevelPower);
  s.knockPx *= Math.pow(lv.damageMul, CONFIG.freezeLevelPower);
  let antibodyMul = 1;
  let incomeMul = 1;
  // Мутации складываются при слиянии (решение владельца 8 октября 2026, docs/expert-plan.md, раздел 4): в списке `picks` бывают повторы;
  // k-й экземпляр одной и той же мутации даёт долю `mutationStack.copyShares[k]` своего эффекта (100 % / 50 % / 25 % / 0). Особые мутации (бронебойность, второй луч и т. п.) работают один раз.
  const shares = CONFIG.mutationStack.copyShares;
  const seen = new Map<string, number>();
  // множители угла конуса копятся и ограничиваются один раз после всех мутаций: порядок мутаций не меняет угол (находка аудита MASTER-0007)
  let coneMul = 1;
  for (const pickId of picks) {
    const spec = mutationById(id, pickId);
    if (!spec) continue;
    const k = seen.get(pickId) ?? 0;
    seen.set(pickId, k + 1);
    const share = shares[Math.min(k, shares.length - 1)];
    if (share === 0 && mutationStacks(id, pickId)) hit.add('copy');
    const scaled = (mul: number): number => 1 + (mul - 1) * share;
    const whole = (n: number): number => (k === 0 ? n : Math.floor(n * share + 0.5));
    if (spec.damageMul) {
      s.damage *= scaled(spec.damageMul);
      mutDamage *= scaled(spec.damageMul);
    }
    if (spec.cooldownMul) {
      s.cooldownMs *= scaled(spec.cooldownMul);
      mutRate /= scaled(spec.cooldownMul);
    }
    if (spec.blastMul) s.blastRadius *= scaled(spec.blastMul);
    if (spec.puddleRadiusMul) s.puddleRadius *= scaled(spec.puddleRadiusMul);
    if (spec.puddleSecMul) s.puddleSec *= scaled(spec.puddleSecMul);
    if (spec.slowFactor !== undefined && share > 0) s.slowFactor = k === 0 ? Math.min(s.slowFactor, spec.slowFactor) : s.slowFactor * (1 - (1 - spec.slowFactor) * share);
    if (spec.pulsesAdd && s.beamPulses > 0) s.beamPulses += whole(spec.pulsesAdd);
    if (spec.armorPierce) s.armorPierce = true;
    if (spec.extraTargets) s.extraTargets += whole(spec.extraTargets);
    if (spec.toughest) s.toughest = true;
    if (spec.poisonPerSec) s.poisonPerSec += spec.poisonPerSec * share;
    if (spec.puddleCount && share > 0) s.puddleCount = k === 0 ? Math.max(s.puddleCount, spec.puddleCount) : s.puddleCount + (k === 1 ? 1 : 0);
    if (spec.chain) s.chain = true;
    if (spec.acidSec) {
      s.acidSec = Math.max(s.acidSec, spec.acidSec);
      s.acidMul = k === 0 ? Math.max(s.acidMul, spec.acidMul ?? 1) : s.acidMul + ((spec.acidMul ?? 1) - 1) * share;
    }
    if (spec.secondBeam) s.secondBeam = true;
    if (spec.spiral) s.spiral += spec.spiral * share;
    if (spec.dotSecMul) s.dotSec *= scaled(spec.dotSecMul);
    if (spec.dotDpsMul) {
      s.dotPerSec *= scaled(spec.dotDpsMul);
      mutDot *= scaled(spec.dotDpsMul);
    }
    if (spec.coneMul) coneMul *= scaled(spec.coneMul);
    if (spec.rangeMul) s.range *= scaled(spec.rangeMul);
    if (spec.auraBonusMul) auraBonus *= scaled(spec.auraBonusMul);
    if (spec.freezeMul) s.freezeSec *= scaled(spec.freezeMul);
    if (spec.trapSecMul) s.trapSec *= scaled(spec.trapSecMul);
    if (spec.thawSlowSec && share > 0) {
      s.thawSlowSec += spec.thawSlowSec * share;
      s.thawSlowFactor = Math.min(s.thawSlowFactor, spec.thawSlowFactor ?? 1);
    }
    if (spec.auraDamageMul) s.auraDamageMul *= scaled(spec.auraDamageMul);
    if (spec.trapDpsMul) {
      s.trapDps *= scaled(spec.trapDpsMul);
      mutTrap *= scaled(spec.trapDpsMul);
    }
    if (spec.antibodyMul) antibodyMul *= scaled(spec.antibodyMul);
    if (spec.holdAdd) s.trapSec += spec.holdAdd * share;
    if (spec.lysis) s.lysis = true;
    if (spec.antitoxin) s.antitoxin = true;
    if (spec.wetSec && share > 0) {
      s.wetSec += spec.wetSec * share;
      s.wetFactor = Math.min(s.wetFactor, spec.wetFactor ?? 1);
    }
    if (spec.foamSec && share > 0) {
      s.foamSec += spec.foamSec * share;
      s.foamFactor = Math.min(s.foamFactor, spec.foamFactor ?? 1);
    }
    if (spec.fullTargetsAdd && s.blastFullTargets > 0) s.blastFullTargets += whole(spec.fullTargetsAdd);
    if (spec.beamWidthMul) s.beamHalfWidthPx *= scaled(spec.beamWidthMul);
    if (spec.flush) s.flush = true;
    if (spec.knockFreezeSec) s.knockFreezeSec += spec.knockFreezeSec * share;
    if (spec.incomeMul) incomeMul *= scaled(spec.incomeMul);
    if (spec.symbiosisMul) s.symbiosisMul *= scaled(spec.symbiosisMul);
    if (spec.growPerWave) s.growPerWave += spec.growPerWave * share;
    if (spec.lifeEvery && share > 0) s.lifeEvery = s.lifeEvery > 0 ? Math.min(s.lifeEvery, spec.lifeEvery) : spec.lifeEvery;
    if (spec.doubleDose) s.doubleDose = true;
    if (spec.markRadiusMul) s.range *= scaled(spec.markRadiusMul);
    if (spec.markSec) s.markSec = Math.max(s.markSec, s.markSec + (spec.markSec - s.markSec) * share);
    if (spec.markMul) s.markMul *= scaled(spec.markMul);
    if (spec.crossKinds) s.crossKinds = true;
    if (spec.pullRadiusMul) s.range *= scaled(spec.pullRadiusMul);
    if (spec.spongeSec) {
      s.spongeSec = Math.max(s.spongeSec, spec.spongeSec * share);
      s.spongeFactor = Math.min(s.spongeFactor, spec.spongeFactor ?? 1);
    }
    if (spec.cleanse) s.cleanse = true;
  }
  s.antibodies = Math.round(s.antibodies * antibodyMul);
  if (coneMul !== 1) {
    if (s.coneDeg * coneMul >= caps.coneDeg) hit.add('cone');
    s.coneDeg = Math.min(caps.coneDeg, s.coneDeg * coneMul);
  }
  // Потолки мутаций (документ дизайна docs/redesign-2026-10-19.md, п. 4.2): лишних целей и ударов очереди не больше заданного; урон в секунду от всех мутаций — не выше dpsMul к башне без мутаций
  const basePulses = base.beamPulses > 0 ? base.beamPulses + lv.pulsesAdd : 0;
  if (s.extraTargets > caps.extraTargetsMax) hit.add('targets');
  s.extraTargets = Math.min(caps.extraTargetsMax, s.extraTargets);
  if (s.beamPulses > caps.pulsesMax) hit.add('pulses');
  if (s.beamPulses > 0) s.beamPulses = Math.min(caps.pulsesMax, s.beamPulses);
  // «Спираль» (удар i очереди сильнее на i × spiral × damageMul уровня): при ключе `spiralInCap` её прибавка входит в потолок — относительный прирост очереди 1 + spiral × damageMul × (ударов − 1) / (2 × урон);
  // при превышении потолка масштабируются и урон, и прибавка (вариант А, решение владельца 25 октября 2026, сообщение 1, п. 2.3; по умолчанию ключ выключен — числа прежние)
  const spiralGain = caps.spiralInCap > 0 && s.spiral > 0 && s.beamPulses > 1 && s.damage > 0 ? 1 + (s.spiral * lv.damageMul * (s.beamPulses - 1)) / (2 * s.damage) : 1;
  // второй луч Шприца — вторая линия ударов, как лишние цели: при ключе `beamInCap` входит в потолок (решение владельца 28 октября 2026, сообщение 2, п. 5.2: сначала лестница с ключом)
  const beamGain = caps.beamInCap > 0 && s.secondBeam ? 2 : 1;
  const mutDps = mutDamage * mutRate * (1 + s.extraTargets) * (basePulses > 0 ? s.beamPulses / basePulses : 1) * spiralGain * beamGain;
  if (mutDps > caps.dpsMul + 1e-9 && s.damage > 0) hit.add('dps');
  if (mutDps > caps.dpsMul) {
    s.damage *= caps.dpsMul / mutDps;
    if (spiralGain > 1) s.spiral *= caps.dpsMul / mutDps;
  }
  const mutDotDps = mutDot * mutRate * (1 + s.extraTargets);
  if (mutDotDps > caps.dpsMul + 1e-9 && s.dotPerSec > 0) hit.add('dps');
  if (mutDotDps > caps.dpsMul) s.dotPerSec *= caps.dpsMul / mutDotDps;
  const mutTrapDps = mutTrap * mutRate * (1 + s.extraTargets);
  if (mutTrapDps > caps.dpsMul + 1e-9 && s.trapDps > 0) hit.add('dps');
  if (mutTrapDps > caps.dpsMul) s.trapDps *= caps.dpsMul / mutTrapDps;
  // Улучшения вне партии ветки этой башни (docs/upgrades.md, раздел 12): пауза, радиусы, лужа, замедление, луч
  const bonus = (effect: UpgradeEffect): number => upgradeBonus(effect, id as UpgradeBranch);
  // «Связка» (перемычки древа): сила башни +2 % за уровень своей перемычки и перемычки предыдущего сектора — там же, где действует Сила ветки
  const link = linkBonus(id);
  s.damage *= 1 + bonus('towerDamage') + link;
  if (base.targeting === 'antibody' || base.targeting === 'pull') s.trapSec *= 1 + bonus('towerDamage') + link;
  // Вакцина: Сила ветки — урон по меченым (+4 % за узел)
  if (base.targeting === 'mark') s.markMul *= 1 + bonus('towerDamage') + link;
  s.knockPx *= 1 + bonus('towerDamage') + link;
  // Пробиотик: доход уровня × мутации × Сила ветки и «Связка» (+5 % за узел Силы) + «Урожай»; Капельница: Дальность ветки — радиус капли
  if (base.targeting === 'income') s.income = (base.incomeBase ?? 0) * Math.pow(base.incomeLevelMul ?? 1, Math.min(Math.max(1, level), MAX_TOWER_LEVEL) - 1) * incomeMul * (1 + bonus('towerDamage') + link) + bonus('harvest');
  if (base.targeting === 'drip') s.blastRadius *= 1 + bonus('range');
  s.cooldownMs *= 1 + bonus('cooldown');
  s.range *= 1 + bonus('range');
  s.blastRadius *= 1 + bonus('blast');
  s.puddleSec *= 1 + bonus('puddleSec');
  s.puddleRadius *= 1 + bonus('puddleRadius');
  if (s.slowFactor < 1 && bonus('slowFactor') !== 0) s.slowFactor = s.slowFactor + bonus('slowFactor');
  if (s.slowFactor < CONFIG.meta.minSlowFactor - 1e-9) hit.add('slow');
  if (s.slowFactor < 1) s.slowFactor = Math.max(CONFIG.meta.minSlowFactor, s.slowFactor);
  if (s.beamPulses > 0) {
    s.beamPulses = Math.min(caps.pulsesMax, s.beamPulses + Math.floor(bonus('pulses')));
    s.beamHalfWidthPx += bonus('beamWidth');
  }
  // Аура Витамина: множитель паузы уровня (1-й уровень — auraMul, дальше на auraStep меньше) и улучшения ветки; прибавку (1 − множитель) усиливают мутации
  if (base.auraMul < 1) {
    const raw = 1 - (1 - (base.auraMul - base.auraStep * (Math.min(Math.max(1, level), MAX_TOWER_LEVEL) - 1) + bonus('auraBoost'))) * (1 + link);
    if (1 - (1 - raw) * auraBonus < CONFIG.meta.minAuraMul - 1e-9) hit.add('aura');
    s.auraMul = Math.min(1, Math.max(CONFIG.meta.minAuraMul, 1 - (1 - raw) * auraBonus));
  }
  // Улучшение вне партии «Сильное вещество»: урон всех башен (docs/upgrades.md)
  s.damage *= damageMul();
  s.dotPerSec *= (1 + bonus('towerDamage') + link) * damageMul();
  s.trapDps *= (1 + bonus('towerDamage') + link) * damageMul();
  // яд лужи Сиропа — тоже «урон всех башен» (находка аудита MASTER-0028, решение владельца 28 октября 2026, сообщение 2, п. 5)
  s.poisonPerSec *= damageMul();
  s.freezeSec *= 1 + bonus('freezeTime') + link;
  // Холод: лёд не дольше доли паузы башни, какой её сделали уровень, модификации и древо. Дойдя до этого предела, слияние прибавляет только радиус: лёд не короче,
  // а пауза не длиннее, чем были уровнем ниже (находка аудита MASTER-0009, решение владельца 28 октября 2026, сообщение 2, п. 5)
  if (s.freezeSec > 0) {
    const share = caps.freezeShareOfCooldown;
    const { freezeSec: full, cooldownMs: pause } = s;
    const cool = (row: { cooldownMul: number }): number => Math.max(row.cooldownMul, base.minCooldownMul ?? 0);
    const allowed = CONFIG.towerLevels
      .slice(0, CONFIG.towerLevels.indexOf(lv) + 1)
      .map((row) => Math.min(full * Math.pow(row.damageMul / lv.damageMul, CONFIG.freezeLevelPower), ((pause * cool(row)) / cool(lv) / 1000) * share));
    s.freezeSec = Math.max(...allowed);
    s.cooldownMs = Math.max(pause, (s.freezeSec / share) * 1000);
    if (full > s.freezeSec + 1e-9) hit.add('freeze');
  }
  // Ключевой узел ветки этой башни (документ дизайна, раздел 5.2)
  if (keyOwned(id)) {
    const k = CONFIG.keyNodes;
    if (id === 'pill') s.ricochet = k.pill.damageShare;
    else if (id === 'syrup') s.puddleCount += k.syrup.extraPuddles;
    else if (id === 'fizz') s.shards = k.fizz.shards;
    else if (id === 'syringe') s.armorBreakSec = k.syringe.armorBreakSec;
    else if (id === 'ampule') s.killBurst = k.ampule.damageShare;
    else if (id === 'antibiotic') s.epidemic = true;
    else if (id === 'lamp') s.spotlight = k.lamp.damageMul;
    else if (id === 'vitamin') s.immunity = k.vitamin.immune > 0;
    else if (id === 'frost') s.brittle = k.frost.damageMul;
    else if (id === 'patch') {
      if (s.extraTargets + k.patch.extraTargets > caps.extraTargetsMax) hit.add('targets');
      s.extraTargets = Math.min(caps.extraTargetsMax, s.extraTargets + k.patch.extraTargets);
    } else if (id === 'serum') s.antibodyPathPx *= k.serum.pathMul;
    else if (id === 'spray') s.smallKnockMul = k.spray.smallMul;
    else if (id === 'probiotic') s.community = k.probiotic.perNeighbor;
    else if (id === 'drip') s.drops = k.drip.drops;
    else if (id === 'vaccine') s.memoryKills = k.vaccine.kills;
    else if (id === 'sorbent') {
      s.absorbSec = k.sorbent.absorbSec;
      s.absorbMul = k.sorbent.damageMul;
    }
  }
  applyRank(s, id, rank);
  // путь антител растёт вместе с радиусом Сыворотки (уровень, мутации, Дальность ветки, ранги): «Дальний путь» — путь +3 % за узел
  if (base.targeting === 'antibody' && base.range > 0) s.antibodyPathPx *= s.range / base.range;
  s.caps = [...hit];
  return s;
}

/** Ранг опыта по очкам `xp`: сколько порогов `ranks.thresholds` пройдено, не выше `cap` (предел ранга уровня игры, `rankCap`). */
export function rankOf(xp: number, cap: number): number {
  let r = 0;
  for (const need of CONFIG.ranks.thresholds) if (xp + 1e-9 >= need) r++;
  return Math.max(0, Math.min(cap, r));
}

/**
 * Улучшения рангов ★1…★rank (`ranks.byTower`; план, разделы 3.1–3.2) — после мутаций, улучшений древа и потолков мутаций: множители складываются, умения ★8, которые заменяют
 * умение ★4 (`nthMul`, `bossMul`), записываются поверх. Урон в секунду от рангов — не выше `ranks.dpsCap` к той же башне без рангов (раздел 4).
 */
function applyRank(s: TowerStats, id: TowerKey, rank: number): void {
  const steps = CONFIG.ranks.byTower[id] ?? [];
  const r = Math.max(0, Math.min(steps.length, Math.floor(rank)));
  s.rank = r;
  let dmg = 1;
  let rate = 1;
  for (const e of steps.slice(0, r)) {
    if (e.rangeMul) {
      s.range *= e.rangeMul;
      if (s.targeting === 'puddle') s.puddleRadius *= e.rangeMul; // у Сиропа дальность ранга — радиус стрельбы и лужи
    }
    if (e.cooldownMul) rate *= e.cooldownMul;
    if (e.damageMul) dmg *= e.damageMul;
    if (e.dotPerSecMul) s.dotPerSec *= e.dotPerSecMul;
    if (e.dotSecMul) s.dotSec *= e.dotSecMul;
    if (e.puddleSecMul) s.puddleSec *= e.puddleSecMul;
    if (e.slowSecAdd) s.slowSec += e.slowSecAdd;
    if (e.beamWidthMul) s.beamHalfWidthPx *= e.beamWidthMul;
    if (e.blastMul) s.blastRadius *= e.blastMul;
    if (e.trapSecMul) s.trapSec *= e.trapSecMul;
    if (e.trapDpsMul) s.trapDps *= e.trapDpsMul;
    if (e.xpShareAdd) s.xpShare += e.xpShareAdd;
    if (e.nthShot) s.nthShot = e.nthShot;
    if (e.nthMul) s.nthMul = e.nthMul;
    if (e.centerMul) s.centerMul = e.centerMul;
    if (e.firstHitMul) s.firstHitMul = e.firstHitMul;
    if (e.lastHitMul) s.lastHitMul = e.lastHitMul;
    if (e.bossMul) s.bossMul = e.bossMul;
    if (e.auraXpMul) s.auraXpMul = e.auraXpMul;
    if (e.noHealFrozen) s.noHealFrozen = true;
    if (e.antibodyAdd) s.antibodies += e.antibodyAdd;
    if (e.holdDamageMul) s.holdDamageMul = e.holdDamageMul;
    if (e.stunSec) s.stunSec = e.stunSec;
    if (e.knockMul) s.knockPx *= e.knockMul;
    if (e.incomeMul) s.income *= e.incomeMul;
    if (e.incomeAdd) s.income += e.incomeAdd;
    if (e.markSecMul) s.markSec *= e.markSecMul;
    if (e.markAdd) s.markMul += e.markAdd;
    if (e.pullDamageMul) s.pullDamageMul = e.pullDamageMul;
  }
  // потолок урона в секунду от рангов: прибавка урона урезается, пауза — нет
  const cap = CONFIG.ranks.dpsCap;
  if (dmg / rate > cap) dmg = cap * rate;
  s.damage *= dmg;
  if (s.cooldownMs > 0) s.cooldownMs *= rate;
}
