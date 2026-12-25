import { CONFIG, type UpgradeEffect } from './config';
import { num, t, type TextKey } from './i18n';
import { linkedTowers, rewardMul, upgradeBonus, withLevel } from './meta';
import type { UpgradeId } from './save';
import { computeStats, type TowerKey, type TowerStats } from './towerStats';

/**
 * Итог башни до и после покупки узла для карточки древа (решение владельца 22 декабря 2026, п. 2, вариант А; образец — «урон Шприца 12 → 13»).
 * Числа — те же, что на карточке башни в бою: башня уровня I без модификаций и рангов, со всеми купленными узлами, без условия уровня. Только показ: числа баланса не меняются.
 */

/** Что показать: текст (`buy…`), число башни и сколько знаков после запятой достаточно (больше — только если иначе «до» и «после» не различить). */
interface Row {
  key: TextKey;
  value: (st: TowerStats) => number;
  digits: number;
}

const HIT: Row = { key: 'buyHit', value: (st) => st.damage, digits: 1 };
const PAUSE: Row = { key: 'buyPause', value: (st) => st.cooldownMs / 1000, digits: 1 };
const RANGE: Row = { key: 'buyRange', value: (st) => st.range, digits: 0 };

/**
 * Сколько монет от одной монеты дохода Пробиотика приходит на первой волне: начало кривой наград и «Быстрый обмен веществ». К поздним волнам меньше, поэтому в древе у чисел стоит «за первую волну»
 * (список расхождений надписей от 25 декабря 2026, п. 30).
 */
export const firstWaveIncome = (): number => CONFIG.economy.rewardCurve[0][1] * rewardMul();

/** «Сила» ветки у башен, которые бьют не прямым уроном. */
const POWER: Partial<Record<TowerKey, Row>> = {
  antibiotic: { key: 'buyPoison', value: (st) => st.dotPerSec * st.dotSec, digits: 1 },
  patch: { key: 'buyTrap', value: (st) => st.trapDps * st.trapSec, digits: 1 },
  serum: { key: 'buyHold', value: (st) => st.trapSec, digits: 1 },
  spray: { key: 'buyKnock', value: (st) => st.knockPx, digits: 0 },
  probiotic: { key: 'buyIncome', value: (st) => st.income * firstWaveIncome(), digits: 1 },
  vaccine: { key: 'buyMark', value: (st) => st.markMul, digits: 2 },
  sorbent: { key: 'buyPull', value: (st) => st.trapSec, digits: 1 },
  vitamin: { key: 'buyAura', value: (st) => st.auraMul, digits: 2 },
  frost: { key: 'buyFreeze', value: (st) => st.freezeSec, digits: 1 },
};

/** Башни, которым «Связка» ветки `branch` на самом деле прибавляет силу: у Сиропа урона нет, прибавлять ему нечего. */
export const strengthenedBy = (branch: string): TowerKey[] => (linkedTowers(branch) as TowerKey[]).filter((tower) => tower in POWER || CONFIG.towers[tower].damage > 0);

/** Цена постройки без условия уровня (`towerPrice` учитывает «Отёк» последнего сыгранного уровня, на экране древа он ни при чём). */
const basePrice = (tower: TowerKey): number => Math.max(1, Math.ceil(CONFIG.towers[tower].price * (1 + upgradeBonus('price', tower)) - 1e-9));

function rowFor(tower: TowerKey, effect: UpgradeEffect): Row | null {
  switch (effect) {
    case 'towerDamage': case 'auraBoost': case 'freezeTime': case 'link': case 'harvest':
      return POWER[tower] ?? HIT;
    case 'cooldown':
      return PAUSE;
    case 'range':
      return tower === 'drip' ? { key: 'buyDropRange', value: (st) => st.blastRadius, digits: 0 } : RANGE;
    case 'price':
      return { key: 'buyPrice', value: () => basePrice(tower), digits: 0 };
    case 'beamWidth':
      return { key: 'buyBeamWidth', value: (st) => st.beamHalfWidthPx * 2, digits: 0 };
    case 'puddleSec':
      return { key: 'buyPuddle', value: (st) => st.puddleSec, digits: 1 };
    default:
      return null; // узлы без числа (ключевые) и не из веток башен
  }
}

const round = (x: number, digits: number): number => Math.round(x * 10 ** digits) / 10 ** digits;

/** Строки «было → станет» для узла `id`, купленного до уровня `level`; пусто — у узла нет числа башни. У «Связки» — по строке на каждую из двух башен. */
export function purchaseResult(id: UpgradeId, level: number): string[] {
  const spec = CONFIG.meta.upgrades[id];
  if (!(spec.branch in CONFIG.towers)) return [];
  const towers = (spec.effect === 'link' ? linkedTowers(spec.branch) : [spec.branch]) as TowerKey[];
  const lines: string[] = [];
  for (const tower of towers) {
    const row = rowFor(tower, spec.effect);
    if (!row) continue;
    const at = (n: number): number => withLevel(id, n, () => row.value(computeStats(tower, 1, [])));
    const now = at(level);
    const next = at(level + 1);
    // узел этой башне ничего не прибавляет (у Сиропа урона нет — «Связка» его не усиливает; значение уже на пределе)
    if (Math.abs(now - next) < 1e-9) continue;
    let digits = row.digits;
    while (digits < 3 && round(now, digits) === round(next, digits)) digits++;
    lines.push(t(row.key, { tower: t(`towerOf${tower.charAt(0).toUpperCase()}${tower.slice(1)}` as TextKey), a: num(round(now, digits)), b: num(round(next, digits)) }));
  }
  return lines;
}
