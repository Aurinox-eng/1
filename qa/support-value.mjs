/**
 * Ценность башен поддержки (Витамин, Холод, Пластырь, Сироп) для покупок бота: сколько урона они добавили остальным башням на том поле, которое бот построил
 * (решение владельца 22 декабря 2026, сообщение 12:04 UTC, п. 2: «по тому, сколько таких башен бот реально ставит и сколько урона добавляют остальным»; ноль и постоянная доля отменены).
 * Чистый расчёт по состоянию конца партии: клетки, радиусы и числа башен — из игры (`getState().towers`), отрезки дорожек — из сети карты (`segs`: x, y, len, w — доля бактерий).
 */
export const SUPPORT_TOWERS = ['syrup', 'vitamin', 'frost', 'patch'];

/** Урон башни в секунду по карточке без ауры Витамина. */
const dpsOf = (tw) => (tw.stats.damage > 0 && tw.stats.cooldownMs > 0 ? (tw.stats.damage * Math.max(1, tw.stats.beamPulses || 0)) / (tw.stats.cooldownMs / 1000) : 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * towers — башни конца партии; segs — отрезки дорожек; puddled — доля времени, когда отрезок был в луже Сиропа; alive — сколько бактерий в среднем было на поле; prices — цены башен, монет; auraExcluded — башни, на которые аура не действует.
 * Возвращает { вид: { n, share, …} }: n — сколько башен стоит, share — доля добавленного ими урона во всём уроне обороны (0…1), остальное — для прироста от узлов (`supportGain`).
 */
export function supportValue({ towers, segs, puddled, alive, prices, auraExcluded }) {
  const hitters = towers.map((tw) => ({ tw, dps: dpsOf(tw) })).filter((x) => x.dps > 0);
  const base = hitters.reduce((sum, x) => sum + x.dps, 0);
  if (!base) return null;
  const zone = (tw) => segs.map((sg) => dist(sg, tw) <= tw.stats.range);
  const weigh = (mask) => segs.reduce((sum, sg, i) => sum + (mask[i] ? sg.len * sg.w : 0), 0);
  const roadAll = segs.reduce((sum, sg) => sum + sg.len * sg.w, 0) || 1;
  for (const h of hitters) {
    h.zone = zone(h.tw);
    h.road = weigh(h.zone);
  }
  const of = (id) => towers.filter((tw) => tw.id === id);
  // бактерия задержана на отрезке: доля времени extra[i] сверх обычного прохода → башня, которая достаёт отрезок, стреляет на столько же дольше
  const heldDamage = (extra) => hitters.reduce((sum, h) => (h.road ? sum + (h.dps * segs.reduce((x, sg, i) => x + (h.zone[i] ? sg.len * sg.w * extra[i] : 0), 0)) / h.road : sum), 0);
  const out = {};
  const coinsOf = (tw) => (prices[tw.id] ?? 0) * 2 ** ((tw.level ?? 1) - 1);
  const coinsAll = towers.reduce((sum, tw) => sum + coinsOf(tw), 0) || 1;
  for (const id of SUPPORT_TOWERS) {
    const list = of(id);
    out[id] = { n: list.length, added: 0, own: 0, coinShare: list.reduce((sum, tw) => sum + coinsOf(tw), 0) / coinsAll };
  }

  // Витамин: пауза башни в ауре × auraMul (между Витаминами — наименьшая) → урон ÷ auraMul
  const vitamins = of('vitamin');
  let covered = 0;
  let mulSum = 0;
  for (const h of hitters) {
    if (auraExcluded.includes(h.tw.id)) continue;
    const mul = Math.min(1, ...vitamins.filter((v) => dist(v, h.tw) <= v.stats.range).map((v) => v.stats.auraMul));
    if (mul >= 1) continue;
    covered += h.dps;
    mulSum += h.dps * mul;
    out.vitamin.added += h.dps * (1 / mul - 1);
  }
  out.vitamin.cover = covered / base;
  out.vitamin.auraMul = covered ? mulSum / covered : 1;

  // Сироп: в луже бактерия идёт со скоростью slowFactor; puddled — какую долю времени отрезок дороги был в луже (замер по ходу партии: лужи накрывают друг друга, поэтому считать их по длине нельзя)
  const slow = Math.min(1, ...of('syrup').map((tw) => tw.stats.slowFactor));
  out.syrup.added = out.syrup.n ? heldDamage(puddled.map((p) => p * (1 / slow - 1))) : 0;
  const syrupZone = segs.map(() => false);
  for (const tw of of('syrup')) zone(tw).forEach((ok, i) => { if (ok) syrupZone[i] = true; });
  const syrupRoad = weigh(syrupZone);
  // доля дороги в зонах Сиропа, где лужи нет: только туда помогут долгие и частые лужи
  out.syrup.room = syrupRoad ? Math.max(0, 1 - segs.reduce((sum, sg, i) => sum + (syrupZone[i] ? sg.len * sg.w * puddled[i] : 0), 0) / syrupRoad) : 0;

  // Холод: все бактерии в радиусе стоят freezeSec из каждой паузы (не больше половины времени)
  const frozen = segs.map(() => 0);
  for (const tw of of('frost')) zone(tw).forEach((ok, i) => { if (ok) frozen[i] += tw.stats.freezeSec / (tw.stats.cooldownMs / 1000); });
  const frozenShare = frozen.map((p) => Math.min(0.5, p));
  out.frost.added = heldDamage(frozenShare.map((p) => p / (1 - p)));
  out.frost.brittle = heldDamage(frozenShare); // урон, который приходится на замёрзших: его усиливает ключевой узел «Хрупкость»

  // Пластырь: держит одну бактерию trapSec из каждой паузы — на остальных в зоне не действует; свой урон — trapDps
  const held = segs.map(() => 0);
  for (const tw of of('patch')) {
    const mask = zone(tw);
    const near = Math.max(1, (alive * weigh(mask)) / roadAll);
    const part = tw.stats.trapSec / (tw.stats.cooldownMs / 1000);
    mask.forEach((ok, i) => { if (ok) held[i] += part / near; });
    out.patch.own += tw.stats.trapDps * part;
  }
  out.patch.added = heldDamage(held.map((p) => { const q = Math.min(0.5, p); return q / (1 - q); })) + out.patch.own;

  const total = base + SUPPORT_TOWERS.reduce((sum, id) => sum + out[id].added, 0);
  for (const id of SUPPORT_TOWERS) {
    out[id].share = out[id].added / total;
    out[id].ownShare = out[id].own / total;
  }
  out.frost.brittleShare = out.frost.brittle / total;
  return out;
}

/** Множитель силы обороны от следующего (level-го) уровня узла `u` ветки башни поддержки; v — запись `supportValue` этой башни. Башня не стоит — 1 (узел ничего не даёт). `keyGain` — параметры ключевых узлов. */
export function supportGain(id, u, level, v) {
  if (!v || !(v.n > 0)) return 1;
  // узел усиливает вклад башни в 1 + grow раз
  const step = (perLevel) => perLevel / (1 + perLevel * (level - 1));
  switch (u.effect) {
    case 'auraBoost': return v.auraMul < 1 ? 1 + v.share * ((1 / (v.auraMul + u.perLevel) - 1) / (1 / v.auraMul - 1) - 1) : 1;
    case 'range': return 1 + (u.branch === 'vitamin' ? v.share * 2 * step(u.perLevel) * (1 - v.cover) : v.share * step(u.perLevel));
    case 'puddleSec': return 1 + v.share * v.room * step(u.perLevel);
    case 'cooldown': return 1 + v.share * (u.branch === 'syrup' ? v.room : 1) * (-u.perLevel / (1 + u.perLevel * level));
    case 'freezeTime': return 1 + v.share * step(u.perLevel);
    case 'towerDamage': return 1 + v.ownShare * step(u.perLevel);
    case 'price': return 1 + v.coinShare * -u.perLevel;
    case 'key':
      if (id === 'frostKey') return 1 + v.brittleShare * 0.3; // «Хрупкость»: замёрзшие получают × 1,3 урона
      if (id === 'patchKey') return 1 + v.share; // «Капкан»: вторая цель
      if (id === 'syrupKey') return 1 + v.share * v.room; // «Разлив»: вторая лужа
      return 1; // «Иммунитет» Витамина урона не добавляет — на остаток (SPARE)
    default: return null; // общие правила («Связка»)
  }
}
