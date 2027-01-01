import { CONFIG } from './config';
import { num, seconds, t } from './i18n';
import { LEVEL_WAVES, QA_CONDITION } from './debug';

/**
 * Особое условие уровня (план docs/content-plan-2026-10-26.md, раздел 5; числа — `CONFIG.conditions`): «Сладкое» — бактерии быстрее, награда больше; «Без продажи» — башни нельзя продать;
 * «Заложенность» — башни видят ближе, монет за волну больше; «Запас» — башен на поле не больше `reserve.maxTowers`; «Отёк» — постройка дороже, награда больше;
 * «Корка» — Бронированные прочнее, стартовых монет больше; «Чих» — раз в `sneeze.everySec` секунд всех бактерий сдувает вперёд по дорожке;
 * «Глубокий вдох» — каждая `breath.every`-я волна больше и приносит больше монет; «Кислая среда» — лужи Сиропа живут меньше; «Голод» — награда меньше, стартовых монет больше;
 * «Флора» — бактерии прочнее, Пробиотик приносит больше; «Перистальтика» — бактерии быстрее; «Промывание» — волны выходят плотными пачками; «Резистентность» — одна башня бьёт слабее;
 * «Фильтр» — рой и споры не отнимают жизни, остальные отнимают больше; «Обезвоживание» — паузы между волнами и промежутки между бактериями короче;
 * «Детокс» — яд Антибиотика сильнее, бактерии лечатся; «Обострение» — с волны `exacerbation.fromWave` паузы между волнами короче;
 * «Жар» — бактерии и башни быстрее; «Тромб» — ветка с тромбом закрыта до волны `thrombus.untilWave`;
 * «Лимфоузлы» — мини-боссы прочнее, ДНК за первую победу над ними больше; «Иммунный ответ» — жизней больше, награда меньше;
 * «Ломкость» — Холод держит дольше, бактерии быстрее; «Перелом» — стартовых монет меньше;
 * «Аритмия» — паузы между волнами случайные, часть волн выходит быстрее; «Тахикардия» — бактерии быстрее, награда больше;
 * «Барьер» — первые волны урон башен меньше; «Мигрень» — раз в `migraine.everySec` секунд все башни ненадолго заглушены.
 * Условие берётся по таблице `conditions.byLevel` (в режиме проверки — только с `&levelwaves`, как карта и волны уровня); `?qa&cond=…` ставит условие на любом уровне.
 */
export type ConditionId = 'sweet' | 'nosell' | 'congestion' | 'reserve' | 'swelling' | 'crust' | 'sneeze' | 'breath' | 'acidic' | 'hunger' | 'flora' | 'peristalsis' | 'flush' | 'resistance' | 'filter' | 'dehydration' | 'detox' | 'exacerbation' | 'heat' | 'thrombus' | 'lymphnodes' | 'immune' | 'fragility' | 'fracture' | 'arrhythmia' | 'tachycardia' | 'barrier' | 'migraine';

const IDS: ReadonlyArray<ConditionId> = ['sweet', 'nosell', 'congestion', 'reserve', 'swelling', 'crust', 'sneeze', 'breath', 'acidic', 'hunger', 'flora', 'peristalsis', 'flush', 'resistance', 'filter', 'dehydration', 'detox', 'exacerbation', 'heat', 'thrombus', 'lymphnodes', 'immune', 'fragility', 'fracture', 'arrhythmia', 'tachycardia', 'barrier', 'migraine'];
const QA_PICK: ConditionId | null = IDS.find((id) => id === QA_CONDITION) ?? null;

/** Условие уровня `level` (нет — null). */
export function levelCondition(level: number): ConditionId | null {
  if (QA_PICK) return QA_PICK;
  return LEVEL_WAVES ? (CONFIG.conditions.byLevel[level] ?? null) : null;
}

/** Условие идущей партии: сцена ставит его при старте партии. */
let active: ConditionId | null = null;

export function setActiveCondition(id: ConditionId | null): void {
  active = id;
}

export function activeCondition(): ConditionId | null {
  return active;
}

/** Множитель скорости бактерий от условия партии. */
export function conditionSpeedMul(): number {
  if (active === 'peristalsis') return CONFIG.conditions.peristalsis.speedMul;
  if (active === 'heat') return CONFIG.conditions.heat.speedMul;
  if (active === 'fragility') return CONFIG.conditions.fragility.speedMul;
  if (active === 'tachycardia') return CONFIG.conditions.tachycardia.speedMul;
  return active === 'sweet' ? CONFIG.conditions.sweet.speedMul : 1;
}

/** «Жар» (уровень 21): множитель хода часов башен (паузы между выстрелами, конус, лучи); без условия — 1. */
export function conditionTowerSpeedMul(): number {
  return active === 'heat' ? CONFIG.conditions.heat.towerMul : 1;
}

/** «Ломкость» (уровень 25): множитель времени заморозки башни Холод; без условия — 1. */
export function conditionFreezeMul(): number {
  return active === 'fragility' ? CONFIG.conditions.fragility.freezeMul : 1;
}

/** «Перелом» (уровень 26): множитель стартовых монет партии с условием `id`: берётся при старте, до `setActiveCondition`. */
export function conditionStartCoinsMul(id: ConditionId | null): number {
  return id === 'fracture' ? CONFIG.conditions.fracture.startCoinsMul : 1;
}

/** «Тромб» (уровень 22): до какой волны (номер с 1) ветка с тромбом закрыта; без условия — 0 (тромба нет). */
export function conditionThrombusUntil(): number {
  return active === 'thrombus' ? CONFIG.conditions.thrombus.untilWave : 0;
}

/** Множитель прочности бактерий и боссов от условия партии («Флора»). */
export function conditionHpMul(): number {
  return active === 'flora' ? CONFIG.conditions.flora.hpMul : 1;
}

/** «Лимфоузлы» (уровень 23): множитель прочности мини-боссов; без условия — 1. */
export function conditionMiniBossHpMul(): number {
  return active === 'lymphnodes' ? CONFIG.conditions.lymphnodes.miniBossHpMul : 1;
}

/** «Лимфоузлы» (уровень 23): множитель очков ДНК за первую победу над мини-боссом уровня с условием `id`. */
export function conditionMiniBossDnaMul(id: ConditionId | null): number {
  return id === 'lymphnodes' ? CONFIG.conditions.lymphnodes.miniBossDnaMul : 1;
}

/** «Иммунный ответ» (уровень 24): прибавка к жизням партии, штук. */
export function conditionLives(): number {
  return active === 'immune' ? CONFIG.conditions.immune.lives : 0;
}

/** «Резистентность» (уровень 16): множитель урона башни вида `towerId` (удар и яд); у остальных башен и без условия — 1. */
export function conditionTowerDamageMul(towerId: string): number {
  return (active === 'resistance' && towerId === CONFIG.conditions.resistance.tower ? CONFIG.conditions.resistance.damageMul : 1) * conditionBarrierMul();
}

/** Номер волны, которая идёт сейчас (сцена ставит его в начале каждой волны; нужен «Барьеру»). */
let currentWave = 1;
/** «Аритмия» (уровень 27): множитель промежутков выхода этой волны — свой у каждой волны. */
let waveGapMul = 1;
export function setConditionWave(wave: number): void {
  currentWave = wave;
  if (active !== 'arrhythmia') return;
  const { gapMinMul } = CONFIG.conditions.arrhythmia;
  waveGapMul = gapMinMul + Math.random() * (1 - gapMinMul);
}

/** «Барьер» (уровень 29): множитель урона всех башен в первые `barrier.waves` волн; дальше и без условия — 1. */
export function conditionBarrierMul(): number {
  return active === 'barrier' && currentWave <= CONFIG.conditions.barrier.waves ? CONFIG.conditions.barrier.damageMul : 1;
}

/** «Мигрень» (уровень 30): как часто и на сколько секунд глушатся все башни; null — условия нет. */
export function conditionMigraine(): { everySec: number; sec: number } | null {
  return active === 'migraine' ? CONFIG.conditions.migraine : null;
}

/** «Фильтр» (уровень 17): сколько жизней отнимает дошедшая обычная бактерия вида `kind`, у которой без условия `damage` (боссы сюда не попадают). */
export function conditionLifeDamage(kind: string, damage: number): number {
  if (active !== 'filter') return damage;
  const { freeKinds, extraLives } = CONFIG.conditions.filter;
  return freeKinds.includes(kind) ? 0 : damage + extraLives;
}

/** Множитель паузы перед волной `next`: «Обезвоживание» (уровень 18) — всегда, «Обострение» (уровень 20) — с волны `exacerbation.fromWave`; без условия — 1. */
export function conditionPauseMul(next = 0): number {
  if (active === 'exacerbation') return next >= CONFIG.conditions.exacerbation.fromWave ? CONFIG.conditions.exacerbation.pauseMul : 1;
  return active === 'dehydration' ? CONFIG.conditions.dehydration.pauseMul : 1;
}

/** «Аритмия» (уровень 27): случайная пауза перед волной, секунд; без условия — null (пауза из плана). */
export function conditionRandomPause(): number | null {
  if (active !== 'arrhythmia') return null;
  const { pauseMinSec, pauseMaxSec } = CONFIG.conditions.arrhythmia;
  return pauseMinSec + Math.random() * (pauseMaxSec - pauseMinSec);
}

/** Множитель промежутков выхода бактерий волны `wave`: «Обезвоживание» (уровень 18) — всегда, «Аритмия» (уровень 27) — свой у каждой волны, «Обострение» (уровень 20) —
 *  с волны `exacerbation.fromWave`; без условия — 1. */
export function conditionSpawnGapMul(wave: number): number {
  if (active === 'dehydration') return CONFIG.conditions.dehydration.pauseMul;
  if (active === 'arrhythmia') return waveGapMul;
  return active === 'exacerbation' && wave >= CONFIG.conditions.exacerbation.fromWave ? CONFIG.conditions.exacerbation.pauseMul : 1;
}

/** «Детокс» (уровень 19): множитель силы яда Антибиотика; без условия — 1. */
export function conditionPoisonMul(): number {
  return active === 'detox' ? CONFIG.conditions.detox.poisonMul : 1;
}

/** «Детокс» (уровень 19): доля полной прочности в секунду, на которую лечатся все бактерии и боссы (яд лечение запрещает, как у Лекаря); без условия — 0. */
export function conditionHealShare(): number {
  return active === 'detox' ? CONFIG.conditions.detox.healShare : 0;
}

/** «Промывание» (уровень 15): по сколько блоков волны выходят пачкой и множитель промежутка внутри пачки; null — условия нет. */
export function conditionFlush(): { packSize: number; gapMul: number } | null {
  return active === 'flush' ? CONFIG.conditions.flush : null;
}

/** Множитель дохода Пробиотика от условия партии («Флора»). */
export function conditionIncomeMul(): number {
  return active === 'flora' ? CONFIG.conditions.flora.incomeMul : 1;
}

/** Множитель награды за бактерию от условия партии («Заложенность»: доход волны делится между её бактериями, поэтому «монет за волну» — та же награда за бактерию). */
export function conditionRewardMul(): number {
  if (active === 'sweet') return CONFIG.conditions.sweet.rewardMul;
  if (active === 'congestion') return CONFIG.conditions.congestion.rewardMul;
  if (active === 'swelling') return CONFIG.conditions.swelling.rewardMul;
  if (active === 'hunger') return CONFIG.conditions.hunger.rewardMul;
  if (active === 'immune') return CONFIG.conditions.immune.rewardMul;
  if (active === 'tachycardia') return CONFIG.conditions.tachycardia.rewardMul;
  return 1;
}

/** Множитель дальности башен (радиус, длина луча) от условия партии. */
export function conditionRangeMul(): number {
  return active === 'congestion' ? CONFIG.conditions.congestion.rangeMul : 1;
}

/** Множитель цены постройки башни от условия партии («Отёк»). */
export function conditionPriceMul(): number {
  return active === 'swelling' ? CONFIG.conditions.swelling.priceMul : 1;
}

/** «Корка» (уровень 8): множитель прочности Бронированных; без условия — 1. */
export function conditionArmoredHpMul(): number {
  return active === 'crust' ? CONFIG.conditions.crust.armoredHpMul : 1;
}

/** Прибавка к стартовым монетам от условия уровня `level` («Корка»), монет: берётся при старте партии, до `setActiveCondition`. */
export function conditionStartCoins(id: ConditionId | null): number {
  if (id === 'hunger') return CONFIG.conditions.hunger.startCoins;
  return id === 'crust' ? CONFIG.conditions.crust.startCoins : 0;
}

/** Множитель времени жизни лужи Сиропа от условия партии («Кислая среда»). */
export function conditionPuddleSecMul(): number {
  return active === 'acidic' ? CONFIG.conditions.acidic.puddleSecMul : 1;
}

/** «Чих» (уровень 9): как часто, секунд, и на сколько пикселей вперёд по дорожке сдувает всех бактерий; null — условия нет. */
export function conditionSneeze(): { everySec: number; pushPx: number } | null {
  return active === 'sneeze' ? CONFIG.conditions.sneeze : null;
}

/** «Глубокий вдох» (уровень 10): множители числа бактерий и монет волны `n` (1 — обычная волна). */
export function conditionWaveMul(n: number): { count: number; coins: number } {
  if (active !== 'breath' || n % CONFIG.conditions.breath.every !== 0) return { count: 1, coins: 1 };
  return { count: CONFIG.conditions.breath.countMul, coins: CONFIG.conditions.breath.coinsMul };
}

/** Сколько башен можно держать на поле (Infinity — без предела). */
export function towerLimit(): number {
  return active === 'reserve' ? CONFIG.conditions.reserve.maxTowers : Infinity;
}

/** Можно ли продавать башни в этой партии. */
export function canSell(): boolean {
  return active !== 'nosell';
}

/** Число и единица не расходятся по строкам: «20 %», «8 с» (неразрывный пробел). */
const keepUnits = (text: string): string => text.replace(/(\d) (?=(%|с|s|секунд[ыу]?|seconds?)(\s|$|,))/g, '$1\u00a0');

/** Строка условия для карточки уровня и окна паузы (числа — из `CONFIG.conditions`). */
export const conditionText = (id: ConditionId): string => keepUnits(conditionLine(id));

function conditionLine(id: ConditionId): string {
  if (id === 'sweet') {
    const { speedMul, rewardMul } = CONFIG.conditions.sweet;
    return t('condSweet', { speed: Math.round((speedMul - 1) * 100), reward: Math.round((rewardMul - 1) * 100) });
  }
  if (id === 'congestion') {
    const { rangeMul, rewardMul } = CONFIG.conditions.congestion;
    return t('condCongestion', { range: Math.round((1 - rangeMul) * 100), reward: Math.round((rewardMul - 1) * 100) });
  }
  if (id === 'reserve') return t('condReserve', { n: CONFIG.conditions.reserve.maxTowers });
  if (id === 'swelling') {
    const { priceMul, rewardMul } = CONFIG.conditions.swelling;
    return t('condSwelling', { price: Math.round((priceMul - 1) * 100), reward: Math.round((rewardMul - 1) * 100) });
  }
  if (id === 'crust') return t('condCrust', { mul: num(CONFIG.conditions.crust.armoredHpMul), coins: CONFIG.conditions.crust.startCoins });
  if (id === 'sneeze') return t('condSneeze', { sec: seconds(CONFIG.conditions.sneeze.everySec) });
  if (id === 'breath') return t('condBreath', { n: CONFIG.conditions.breath.every, mul: CONFIG.conditions.breath.countMul });
  if (id === 'acidic') return t('condAcidic', { mul: Math.round(1 / CONFIG.conditions.acidic.puddleSecMul) });
  if (id === 'hunger') return t('condHunger', { reward: Math.round((1 - CONFIG.conditions.hunger.rewardMul) * 100), coins: CONFIG.conditions.hunger.startCoins });
  if (id === 'flora') return t('condFlora', { hp: Math.round((CONFIG.conditions.flora.hpMul - 1) * 100), mul: CONFIG.conditions.flora.incomeMul });
  if (id === 'peristalsis') return t('condPeristalsis', { speed: Math.round((CONFIG.conditions.peristalsis.speedMul - 1) * 100) });
  if (id === 'flush') return t('condFlush');
  if (id === 'resistance') return t('condResistance', { mul: Math.round(1 / CONFIG.conditions.resistance.damageMul) });
  if (id === 'filter') return t('condFilter', { n: CONFIG.conditions.filter.extraLives });
  if (id === 'dehydration') return t('condDehydration', { pct: Math.round((1 - CONFIG.conditions.dehydration.pauseMul) * 100) });
  if (id === 'detox') return t('condDetox', { mul: CONFIG.conditions.detox.poisonMul, pct: num(CONFIG.conditions.detox.healShare * 100) });
  if (id === 'exacerbation') return t('condExacerbation', { n: CONFIG.conditions.exacerbation.fromWave, mul: Math.round(1 / CONFIG.conditions.exacerbation.pauseMul) });
  if (id === 'heat') return t('condHeat', { speed: Math.round((CONFIG.conditions.heat.speedMul - 1) * 100), tower: Math.round((CONFIG.conditions.heat.towerMul - 1) * 100) });
  if (id === 'thrombus') return t('condThrombus', { n: CONFIG.conditions.thrombus.untilWave });
  if (id === 'lymphnodes') return t('condLymphnodes', { pct: Math.round((CONFIG.conditions.lymphnodes.miniBossHpMul - 1) * 100), mul: CONFIG.conditions.lymphnodes.miniBossDnaMul });
  if (id === 'immune') return t('condImmune', { n: CONFIG.conditions.immune.lives, pct: Math.round((1 - CONFIG.conditions.immune.rewardMul) * 100) });
  if (id === 'fragility') return t('condFragility', { mul: CONFIG.conditions.fragility.freezeMul, pct: Math.round((CONFIG.conditions.fragility.speedMul - 1) * 100) });
  if (id === 'arrhythmia') return t('condArrhythmia', { min: CONFIG.conditions.arrhythmia.pauseMinSec, max: CONFIG.conditions.arrhythmia.pauseMaxSec });
  if (id === 'tachycardia') return t('condTachycardia', { pct: Math.round((CONFIG.conditions.tachycardia.speedMul - 1) * 100), coins: Math.round((CONFIG.conditions.tachycardia.rewardMul - 1) * 100) });
  if (id === 'barrier') return t('condBarrier', { n: CONFIG.conditions.barrier.waves, pct: Math.round((1 - CONFIG.conditions.barrier.damageMul) * 100) });
  if (id === 'migraine') return t('condMigraine', { every: seconds(CONFIG.conditions.migraine.everySec), sec: seconds(CONFIG.conditions.migraine.sec) });
  if (id === 'fracture') return t('condFracture', { pct: Math.round((1 - CONFIG.conditions.fracture.startCoinsMul) * 100) });
  return t('condNoSell');
}
