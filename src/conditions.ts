import { CONFIG } from './config';
import { t } from './i18n';
import { LEVEL_WAVES, QA_CONDITION } from './debug';

/**
 * Особое условие уровня (план docs/content-plan-2026-10-26.md, раздел 5; числа — `CONFIG.conditions`): «Сладкое» — бактерии быстрее, награда больше; «Без продажи» — башни нельзя продать;
 * «Заложенность» — башни видят ближе, монет за волну больше; «Запас» — башен на поле не больше `reserve.maxTowers`.
 * Условие берётся по таблице `conditions.byLevel` (в режиме проверки — только с `&levelwaves`, как карта и волны уровня); `?qa&cond=…` ставит условие на любом уровне.
 */
export type ConditionId = 'sweet' | 'nosell' | 'congestion' | 'reserve';

const IDS: ReadonlyArray<ConditionId> = ['sweet', 'nosell', 'congestion', 'reserve'];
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
  return active === 'sweet' ? CONFIG.conditions.sweet.speedMul : 1;
}

/** Множитель награды за бактерию от условия партии («Заложенность»: доход волны делится между её бактериями, поэтому «монет за волну» — та же награда за бактерию). */
export function conditionRewardMul(): number {
  if (active === 'sweet') return CONFIG.conditions.sweet.rewardMul;
  if (active === 'congestion') return CONFIG.conditions.congestion.rewardMul;
  return 1;
}

/** Множитель дальности башен (радиус, длина луча) от условия партии. */
export function conditionRangeMul(): number {
  return active === 'congestion' ? CONFIG.conditions.congestion.rangeMul : 1;
}

/** Сколько башен можно держать на поле (Infinity — без предела). */
export function towerLimit(): number {
  return active === 'reserve' ? CONFIG.conditions.reserve.maxTowers : Infinity;
}

/** Можно ли продавать башни в этой партии. */
export function canSell(): boolean {
  return active !== 'nosell';
}

/** Строка условия для экрана выбора уровня (числа — из `CONFIG.conditions`). */
export function conditionLine(id: ConditionId): string {
  if (id === 'sweet') {
    const { speedMul, rewardMul } = CONFIG.conditions.sweet;
    return t('condSweet', { speed: Math.round((speedMul - 1) * 100), reward: Math.round((rewardMul - 1) * 100) });
  }
  if (id === 'congestion') {
    const { rangeMul, rewardMul } = CONFIG.conditions.congestion;
    return t('condCongestion', { range: Math.round((1 - rangeMul) * 100), reward: Math.round((rewardMul - 1) * 100) });
  }
  if (id === 'reserve') return t('condReserve', { n: CONFIG.conditions.reserve.maxTowers });
  return t('condNoSell');
}
