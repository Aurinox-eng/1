/**
 * Сохранение прогресса вне партии (очки ДНК и уровни улучшений) в браузере.
 *
 * Хранилище — `localStorage`, ключ `pvb.meta`. Любое обращение защищено: в закрытом режиме браузера или при запрете хранилища оно бросает
 * ошибку, тогда игра работает с нулевым прогрессом. На Яндекс Играх хранилище браузера — рабочая копия, а облако догоняет её (`src/cloud.ts`).
 */
import { CONFIG } from './config';
import { NET, nodeKey } from './treeNet';

/** Id улучшения: ключ строки таблицы `CONFIG.meta.upgrades` (новая строка таблицы — новое улучшение без правок кода сохранения). */
export type UpgradeId = string;

/** Порядок улучшений: порядок строк в `CONFIG.meta.upgrades`. */
export const UPGRADE_IDS: UpgradeId[] = Object.keys(CONFIG.meta.upgrades);

export interface MetaSave {
  /** Версия формата: 1 — очки и улучшения (этап 6а); 2 — плюс прогресс по уровням и показанные плашки (этап 5); 3 — улучшения всех веток древа (этап 6б); 4 — попытки и строки итога (решение владельца 18 октября 2026, ответ 7);
   *  5 — новое древо, победы над боссами и «без потерь» (переработка, пакет «Уровень 1», 19 октября 2026). Версия 5 хранится под своим ключом (`KEY`) и начинается с нуля: прежнее сохранение не переносится. */
  v: 5;
  /** Очки ДНК на счёте (целое число ≥ 0). */
  dna: number;
  /** Уровень каждого улучшения по id из таблицы (0 — не куплено; id, которых нет в записи, читаются как 0): число купленных узлов сети этого улучшения. */
  levels: Record<UpgradeId, number>;
  /** Купленные узлы сети древа (`id#L`, `src/treeNet.ts`): уровни одного улучшения в сети можно взять не подряд (путь по орбите приходит к концу цепочки). Нет поля в записи — узлы 1…уровень каждого улучшения. */
  nodes: string[];
  /** Прогресс по уровням: звёзды (0–3) и лучшая достигнутая волна (0 — уровень не играли); индекс 0 — уровень 1. Длина — `CONFIG.levels.count`. */
  progress: { stars: number[]; best: number[] };
  /** Какие плашки с описанием игрок уже видел («b:тип» — бактерия, «t:башня» — башня). */
  seen: string[];
  /** Сколько попыток (партий, закончившихся гибелью или победой) сыграно на каждом уровне; индекс 0 — уровень 1. */
  attempts: number[];
  /** Строки итога последних попыток (новые в конце, не больше `MAX_LOG`): кнопка «Скопировать все попытки» в меню. */
  log: string[];
  /** Улучшения, купленные после конца прошлой попытки (id по порядку покупки): поле «куплено после прошлой» строки итога. */
  bought: UpgradeId[];
  /** Первые победы над боссами по уровням (индекс 0 — уровень 1): биты 0–3 — мини-боссы 10, 20, 30, 40-й волн, бит 4 — босс уровня. */
  bossWins: number[];
  /** Получена ли награда «без потери жизней» на уровне (0 или 1; индекс 0 — уровень 1). */
  flawless: number[];
  /** Засчитанные попытки (последние `MAX_SETTLED`), строки «id:волн:ДНК:номер попытки»: другое устройство с этим же прогрессом доплатит только разницу или ничего (`src/unfinished.ts`, `src/cloud.ts`). */
  settled: string[];
  /** Узлы древа, которые игрок уже видел до бесплатного сброса сети (пишутся только при сбросе): остаются видимыми без купленного соседа (решение владельца 22 декабря 2026, сообщение N, п. 5.3). */
  shown: string[];
  /** Сколько раз игрок сбрасывал прогресс (0 — ни разу): по этому числу облако отличает сброс на другом устройстве от старой записи (`src/cloud.ts`). */
  resets: number;
}

/** Наибольшие допустимые значения при чтении сохранения: больше — значит запись чужая или испорченная. */
const MAX_BEST_WAVE = 1000;
const MAX_SEEN = 200;
const MAX_SEEN_LEN = 40;
const MAX_ATTEMPTS = 100000;
/** Наибольшее число очков ДНК в сохранении (больше в игре не набрать: защита от испорченной записи; находка аудита MASTER-0023). */
const MAX_DNA = 1e9;
/** Сколько строк итога хранится и копируется из меню. */
export const MAX_LOG = 20;
/** Наибольшая длина одной сохранённой строки итога, знаков. Строка законного вида: все узлы древа в «вход» и «куплено» (≈ 1 900), 10 видов башен по 8 уровней (≈ 650), поля попытки и
 *  знаки рангов — до ≈ 3 000; прежний предел 1 000 отбрасывал настоящую строку в 1 122 знака. Предел с запасом на строки решения «слияние до VIII, ранги» (24 октября 2026). */
export const MAX_LOG_LEN = 8000;
const MAX_BOUGHT = 400;
export const MAX_SETTLED = 20;

/** Ключ хранилища. Сборки main, ветки стиля и рабочей ветки открываются с одного адреса (aurinox-eng.github.io) и делят одно хранилище; прежние сборки читают ключ `pvb.meta` и записывают обратно только знакомые
 *  им поля. Поэтому новое древо хранится под своим ключом, прогресс в нём начинается с нуля, прежнее сохранение не переносится и очки за него не возвращаются (решение владельца 19 октября 2026, сводное сообщение, п. 2). */
export const META_KEY = 'pvb.meta5';
const KEY = META_KEY;

/** Наибольший уровень улучшения (число цен в таблице). */
export function maxLevel(id: UpgradeId): number {
  return CONFIG.meta.upgrades[id].prices.length;
}

export function emptyMeta(): MetaSave {
  const zeros = (): number[] => Array.from({ length: CONFIG.levels.count }, () => 0);
  return { v: 5, dna: 0, levels: Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0])), nodes: [], progress: { stars: zeros(), best: zeros() }, seen: [], attempts: zeros(), log: [], bought: [], bossWins: zeros(), flawless: zeros(), settled: [], shown: [], resets: 0 };
}

/** Уровни улучшений по купленным узлам сети: число узлов каждого улучшения. */
export function levelsOfNodes(nodes: string[]): Record<UpgradeId, number> {
  const levels: Record<UpgradeId, number> = Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0]));
  for (const key of nodes) {
    const node = NET.nodes.get(key);
    if (node) levels[node.upgrade] += 1;
  }
  return levels;
}

/** Узлы сети по уровням улучшений: уровни 1…n подряд (сохранение до сети, подмена `&meta=` в режиме проверки). */
export function nodesOfLevels(levels: Record<UpgradeId, number>): string[] {
  const out: string[] = [];
  for (const id of UPGRADE_IDS) for (let L = 1; L <= (levels[id] ?? 0); L++) out.push(nodeKey(id, L));
  return out;
}

/** Приводит прочитанное к допустимому виду: чужие или испорченные значения заменяются нулём, уровни ограничиваются наибольшим. */
export function sanitizeMeta(raw: unknown): MetaSave {
  const out = emptyMeta();
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as { dna?: unknown; levels?: unknown; nodes?: unknown; progress?: unknown; seen?: unknown; attempts?: unknown; log?: unknown; bought?: unknown; bossWins?: unknown; flawless?: unknown; settled?: unknown; shown?: unknown; resets?: unknown };
  if (typeof r.dna === 'number' && Number.isFinite(r.dna) && r.dna > 0) out.dna = Math.min(MAX_DNA, Math.floor(r.dna));
  if (typeof r.levels === 'object' && r.levels !== null) {
    const lv = r.levels as Record<string, unknown>;
    for (const id of UPGRADE_IDS) {
      const n = lv[id];
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) out.levels[id] = Math.min(maxLevel(id), Math.floor(n));
    }
  }
  // узлы сети: из записи (известные ключи, без повторов) — тогда уровни считаются по ним; без поля — узлы 1…уровень (сохранение до сети)
  if (Array.isArray(r.nodes)) {
    out.nodes = [...new Set(r.nodes.filter((k): k is string => typeof k === 'string' && NET.nodes.has(k)))];
    out.levels = levelsOfNodes(out.nodes);
  } else out.nodes = nodesOfLevels(out.levels);
  if (typeof r.progress === 'object' && r.progress !== null) {
    const pr = r.progress as { stars?: unknown; best?: unknown };
    const fill = (src: unknown, dst: number[], max: number): void => {
      if (!Array.isArray(src)) return;
      for (let i = 0; i < dst.length && i < src.length; i++) {
        const n = src[i];
        if (typeof n === 'number' && Number.isFinite(n) && n > 0) dst[i] = Math.min(max, Math.floor(n));
      }
    };
    fill(pr.stars, out.progress.stars, 3);
    fill(pr.best, out.progress.best, MAX_BEST_WAVE);
  }
  if (Array.isArray(r.attempts)) {
    for (let i = 0; i < out.attempts.length && i < r.attempts.length; i++) {
      const n = r.attempts[i];
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) out.attempts[i] = Math.min(MAX_ATTEMPTS, Math.floor(n));
    }
  }
  const fillBits = (src: unknown, dst: number[], max: number): void => {
    if (!Array.isArray(src)) return;
    for (let i = 0; i < dst.length && i < src.length; i++) {
      const n = src[i];
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) dst[i] = Math.min(max, Math.floor(n));
    }
  };
  fillBits(r.bossWins, out.bossWins, 31);
  fillBits(r.flawless, out.flawless, 1);
  if (Array.isArray(r.log)) out.log = r.log.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_LOG_LEN).slice(-MAX_LOG);
  if (Array.isArray(r.bought)) out.bought = r.bought.filter((x): x is string => typeof x === 'string' && UPGRADE_IDS.includes(x)).slice(-MAX_BOUGHT);
  if (Array.isArray(r.settled)) out.settled = r.settled.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_SEEN_LEN).slice(-MAX_SETTLED);
  if (typeof r.resets === 'number' && Number.isFinite(r.resets) && r.resets > 0) out.resets = Math.min(MAX_ATTEMPTS, Math.floor(r.resets));
  if (Array.isArray(r.shown)) out.shown = [...new Set(r.shown.filter((k): k is string => typeof k === 'string' && NET.nodes.has(k)))];
  if (Array.isArray(r.seen)) {
    out.seen = r.seen.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length <= MAX_SEEN_LEN).slice(0, MAX_SEEN);
  }
  return out;
}

export function loadMeta(): MetaSave {
  return tryLoadMeta() ?? emptyMeta();
}

/** Сохранение из хранилища; null — хранилище недоступно или запись не читается (тогда прогресс живёт в памяти страницы, и перечитывать нечего). */
export function tryLoadMeta(): MetaSave | null {
  try {
    const text = window.localStorage.getItem(KEY);
    return text ? sanitizeMeta(JSON.parse(text)) : emptyMeta();
  } catch {
    return null;
  }
}

/** Ключ копии нечитаемой записи: прежний текст не теряется при первой записи (находка аудита MASTER-0003, решение владельца 28 октября 2026, сообщение 1, п. 7.1). */
export const BROKEN_KEY = `${KEY}.broken`;

/** Перед записью: если прежняя запись не читается и копии ещё нет — прежний текст кладётся под `BROKEN_KEY`. */
function keepUnreadable(): void {
  const old = window.localStorage.getItem(KEY);
  if (!old || window.localStorage.getItem(BROKEN_KEY) !== null) return;
  try {
    JSON.parse(old);
  } catch {
    window.localStorage.setItem(BROKEN_KEY, old);
  }
}

/** Записывает сохранение; false — хранилище недоступно (прогресс живёт до закрытия страницы). */
export function saveMeta(meta: MetaSave): boolean {
  try {
    keepUnreadable();
    window.localStorage.setItem(KEY, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}
