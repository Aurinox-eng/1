/**
 * Облачное сохранение Яндекс Игр (`player.setData` / `player.getData`): прогресс вне партии переходит вместе с аккаунтом на другое устройство.
 * Описание и разбор случаев — docs/cloud-save-2026-12-22.md. Вне площадки (SDK нет) модуль ничего не делает: сохранение живёт в браузере, как раньше.
 *
 * Хранилище браузера остаётся рабочей копией: игра читает и пишет его, облако догоняет. В облаке — одна запись целиком (`CLOUD_KEY`): прогресс без журнала попыток
 * (журнал — до 160 тысяч знаков, а площадка хранит не больше 200 КБ на игрока), метка отправки и прерванная попытка (src/unfinished.ts).
 *
 * Кто главнее при запуске (`chooseSave`): рядом с сохранением лежит «основа» — метка и отпечаток последней отправленной записи.
 *  • в облаке та же метка — облако никто не менял: остаётся сохранение браузера;
 *  • в одной записи сбросов прогресса больше (`MetaSave.resets`) — берётся она, даже если прогресса в ней меньше: сброс — решение игрока (копия другой — под `OTHER_KEY`);
 *  • метка другая, а сохранение браузера с тех пор не менялось — играли на другом устройстве: берётся облако. Прогресса в нём меньше, а сброса не было — его затёрла старая запись
 *    (заснувший телефон, поздний ответ площадки): остаётся сохранение браузера, оно и вернётся в облако;
 *  • менялись оба — берётся целиком то, где прогресса больше (пройденные уровни, затем ДНК с ценой купленных узлов, затем лучшие волны, затем попытки). Записи не складываются:
 *    сумма дала бы ДНК дважды. Отвергнутая запись остаётся в браузере под `OTHER_KEY`;
 *  • в браузере играл другой аккаунт — берётся облако нынешнего (пустое — игра с начала), чужой прогресс в него не попадает.
 * Облако не ответило за `LOAD_TIMEOUT_MS` — игра идёт с сохранением браузера, в облако ничего не пишется. Ответило позже — та же сверка проходит посреди игры. Ответило ошибкой — чтение
 * повторяется раз в `RETRY_MS`, пока не удастся.
 *
 * Страница, забытая открытой на другом устройстве, не затирает новый прогресс старым (28 и 29 декабря 2026): если облако читали не только что (`TRUST_MS`), оно читается заново,
 * и та же сверка (`chooseSave`) идёт раньше, чем запись. Своя удачная отправка чтение не заменяет: пока на неё шёл ответ, могли играть на другом устройстве. Прогресс в игре меняется тогда так же, как от другой вкладки: экраны строятся заново, начатый бой продолжается.
 */
import { adoptMeta, metaPersistent, metaSnapshot, onMetaSaved } from './meta';
import { emptyMeta, META_KEY, sanitizeMeta, type MetaSave } from './save';
import { cloudPlayer, onSdkLate, sdkActive, type CloudPlayer } from './sdk';
import { NET } from './treeNet';
import { onUnfinishedChange, restoreUnfinished, type CloudUnfinished } from './unfinished';

/** Ключ записи в данных игрока на площадке. */
export const CLOUD_KEY = 'pvb5';
/** Ключ «основы» в браузере: чей прогресс и какая запись отправлена последней. */
export const BASE_KEY = 'pvb.cloud5';
/** Копия записи, проигравшей при расхождении. */
export const OTHER_KEY = `${META_KEY}.other`;

/** Сколько ждать облако при запуске, мс. */
const LOAD_TIMEOUT_MS = 4000;
/** Задержка перед отправкой, мс: записи конца попытки (ДНК, звёзды, счётчик) уходят одной. */
const SEND_DELAY_MS = 1000;
/** Не чаще одной отправки за это время, мс (площадка: 100 запросов за 5 минут, лишние — ошибка). */
const SEND_GAP_MS = 5000;
/** Ответа на отправку или на чтение посреди игры нет дольше, мс — считается неудачей. */
const SEND_TIMEOUT_MS = 15000;
/** Повтор после неудачной отправки, мс. */
const RETRY_MS = 30000;
/** Сколько после чтения считать, что облако никто не менял, мс (не больше `LOOK_GAP_MS`: чаще читать нельзя). Страницу свернули — сразу нет: играть могли на другом устройстве. */
const TRUST_MS = 20 * 1000;
/** Не чаще одного повторного чтения за это время, мс (площадка: 20 запросов игрока за 5 минут). */
const LOOK_GAP_MS = 20000;
/** Окно и наибольшее число отправок в нём вместе с отправками при сворачивании — с запасом до предела площадки. */
const LIMIT_WINDOW_MS = 5 * 60 * 1000;
const LIMIT_SENDS = 80;

interface CloudRecord {
  v: 1;
  /** Метка отправки: у каждой своя. */
  stamp: string;
  meta: CloudForm;
  unfinished?: CloudUnfinished;
}

/** Прогресс в облаке: без журнала и без уровней улучшений (они считаются по узлам), нули в конце списков срезаны — новые уровни игры не меняют отпечаток. */
type CloudForm = Omit<MetaSave, 'log' | 'levels' | 'shown' | 'resets'> & { shown?: string[]; resets?: number };

interface SyncBase {
  /** Id игрока на площадке; `account` — id последнего вошедшего в аккаунт (гость не стирает). */
  owner: string;
  account?: string;
  /** Метка и отпечаток последней записи, которую площадка приняла. */
  stamp: string;
  hash: string;
  /** Метка отправки, ответа на которую ещё нет: страницу могли закрыть раньше ответа. */
  pending?: string;
}

interface Who {
  owner: string;
  auth: boolean;
}

interface Loaded extends Who {
  player: CloudPlayer;
  cloud: CloudRecord | null;
}

// ---------------------------------------------------------------- выбор записи

function trimZeros(list: number[]): number[] {
  let n = list.length;
  while (n > 0 && list[n - 1] === 0) n--;
  return list.slice(0, n);
}

function cloudForm(m: MetaSave): CloudForm {
  return {
    v: 5, dna: m.dna, nodes: m.nodes, progress: { stars: trimZeros(m.progress.stars), best: trimZeros(m.progress.best) }, seen: m.seen,
    attempts: trimZeros(m.attempts), bought: m.bought, bossWins: trimZeros(m.bossWins), flawless: trimZeros(m.flawless), settled: m.settled,
    // пустой список и ноль не пишутся: отпечаток сохранений, сделанных до этих полей, не меняется, и ложного расхождения с облаком нет
    ...(m.shown.length > 0 ? { shown: m.shown } : {}),
    ...(m.resets > 0 ? { resets: m.resets } : {}),
  };
}

/** Отпечаток прогресса (FNV-1a, два прохода по 32 бита): сравнить «менялось ли с прошлой отправки», не храня вторую копию. */
function hashOf(m: MetaSave): string {
  const text = JSON.stringify(cloudForm(m));
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return `${text.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

/** Мера прогресса: пройденные уровни, ДНК на счёте с ценой купленных узлов, сумма лучших волн, попытки. */
function weight(m: MetaSave): number[] {
  const sum = (list: number[]): number => list.reduce((s, n) => s + n, 0);
  return [m.progress.stars.filter((n) => n > 0).length, m.dna + sum(m.nodes.map((key) => NET.nodes.get(key)?.price ?? 0)), sum(m.progress.best), sum(m.attempts)];
}

function hasMore(a: MetaSave, b: MetaSave): boolean {
  const x = weight(a);
  const y = weight(b);
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

/** `use` — чьё сохранение берётся; `conflict` — прогресс менялся с обеих сторон (или сравнить не с чем), и одна из записей отбрасывается. */
interface Choice {
  use: 'local' | 'cloud' | 'fresh';
  conflict: boolean;
}

function chooseSave(local: MetaSave, cloud: { stamp: string; meta: MetaSave } | null, base: SyncBase | null, who: Who): Choice {
  const foreign = who.auth && base?.account !== undefined && base.account !== who.owner;
  if (foreign) return { use: cloud ? 'cloud' : 'fresh', conflict: true };
  if (!cloud) return { use: 'local', conflict: false };
  if (base && base.owner === who.owner) {
    if (cloud.stamp === base.stamp || cloud.stamp === base.pending) return { use: 'local', conflict: false };
    // сброс — решение игрока: запись после него главнее, сколько бы прогресса ни было в другой
    if (cloud.meta.resets !== local.resets) return cloud.meta.resets > local.resets ? { use: 'cloud', conflict: hasMore(local, cloud.meta) } : { use: 'local', conflict: hasMore(cloud.meta, local) };
    // без сброса прогресс не уменьшается: в облаке меньше, чем здесь, — его затёрла старая запись, остаётся сохранение браузера
    if (base.hash === hashOf(local)) return hasMore(local, cloud.meta) ? { use: 'local', conflict: false } : { use: 'cloud', conflict: false };
  }
  // тот же прогресс или в браузере пусто: облако (в нём может лежать прерванная попытка с другого устройства)
  if ([hashOf(cloud.meta), hashOf({ ...emptyMeta(), resets: local.resets })].includes(hashOf(local))) return { use: 'cloud', conflict: false };
  return { use: hasMore(cloud.meta, local) ? 'cloud' : 'local', conflict: true };
}

// ---------------------------------------------------------------- основа в браузере

/** Основа в памяти — если хранилище браузера недоступно. */
let baseMemory: SyncBase | null = null;

function readBase(): SyncBase | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? 'null') as Partial<SyncBase> | null;
    if (!raw || typeof raw.owner !== 'string' || typeof raw.stamp !== 'string' || typeof raw.hash !== 'string') return null;
    return {
      owner: raw.owner, stamp: raw.stamp, hash: raw.hash,
      ...(typeof raw.account === 'string' ? { account: raw.account } : {}),
      ...(typeof raw.pending === 'string' ? { pending: raw.pending } : {}),
    };
  } catch {
    return baseMemory;
  }
}

function writeBase(base: SyncBase): void {
  baseMemory = base;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify(base));
  } catch {
    /* хранилище недоступно: основа живёт до закрытия страницы */
  }
}

function keepOther(meta: MetaSave): void {
  try {
    window.localStorage.setItem(OTHER_KEY, JSON.stringify(meta));
  } catch {
    /* хранилище недоступно или полно: копии не будет */
  }
}

// ---------------------------------------------------------------- чтение при запуске

const wait = (ms: number): Promise<null> => new Promise((resolve) => window.setTimeout(() => resolve(null), ms));

function parseRecord(raw: unknown): CloudRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<CloudRecord>;
  return typeof r.stamp === 'string' && typeof r.meta === 'object' && r.meta !== null ? (r as CloudRecord) : null;
}

async function load(): Promise<Loaded | null> {
  try {
    const player = await cloudPlayer();
    if (!player) return null;
    const data = await player.getData([CLOUD_KEY]);
    return { player, owner: player.getUniqueID?.() ?? '', auth: player.isAuthorized?.() ?? false, cloud: parseRecord(data?.[CLOUD_KEY]) };
  } catch {
    return null; // облако недоступно: этот запуск — только с хранилищем браузера
  }
}

/** Сверка с облаком: при запуске и посреди игры (облако ответило поздно, страница вернулась на экран). `at` — когда чтение начали, по часам устройства. */
function reconcile(found: Loaded, at: number): void {
  const { player, cloud, owner, auth } = found;
  const local = metaSnapshot();
  const base = readBase();
  const remote = cloud ? { stamp: cloud.stamp, meta: sanitizeMeta(cloud.meta) } : null;
  const { use, conflict } = chooseSave(local, remote, base, { owner, auth });
  const account = auth ? owner : base?.account;
  const next = { owner, ...(account !== undefined ? { account } : {}) };
  if (use === 'local') {
    if (conflict && remote) keepOther(remote.meta);
    // прогресс гостя вошёл в аккаунт, где бывали сбросы: число сбросов берётся большее, иначе другое устройство аккаунта сочло бы свою запись новее
    if (remote && remote.meta.resets > local.resets) adoptMeta({ ...local, resets: remote.meta.resets });
    const known = base !== null && base.owner === owner;
    // сохранение браузера новее или облако пустое: отпечаток прежней отправки остаётся, отличие от него и вызовет отправку
    writeBase({ ...next, stamp: remote?.stamp ?? '', hash: known && remote && remote.stamp === base.stamp ? base.hash : '' });
  } else {
    if (conflict) keepOther(local);
    adoptMeta(remote ? { ...remote.meta, log: conflict ? [] : local.log } : emptyMeta());
    writeBase({ ...next, stamp: remote?.stamp ?? '', hash: remote ? hashOf(metaSnapshot()) : '' });
    if (cloud?.unfinished) restoreUnfinished(cloud.unfinished);
    // игра уже идёт: её экраны узнают о новом прогрессе так же, как о записи другой вкладки
    window.dispatchEvent(new StorageEvent('storage', { key: META_KEY }));
  }
  readAt = at;
  away = document.visibilityState === 'hidden';
  start(player);
}

/** Сверяет сохранение с облаком. Вызывать один раз после `initSdk`, до засчитывания прерванных попыток и до создания игры. */
export async function initCloud(): Promise<void> {
  if (!metaPersistent) return;
  const sync = async (): Promise<void> => {
    const at = Date.now();
    const found = await load();
    if (found) reconcile(found, at);
    // связи не было в миг запуска: без повтора весь сеанс прошёл бы без облака
    else if (sdkActive()) window.setTimeout(() => void sync(), RETRY_MS);
  };
  onSdkLate(() => void sync());
  await Promise.race([sync(), wait(LOAD_TIMEOUT_MS)]);
}

// ---------------------------------------------------------------- отправка

let target: CloudPlayer | null = null;
let timer: number | null = null;
/** Идёт отправка или повторное чтение. */
let busy = false;
let again = false;
let lastSend = -Infinity;
let sends: number[] = [];
/** Начало последнего удачного чтения облака и последней попытки чтения, по часам устройства (они идут и во сне). */
let readAt = 0;
let lastLook = 0;
/** Страницу сворачивали после этого чтения: играть могли на другом устройстве. */
let away = false;
/** Страница вернулась на экран, пока шла отправка или чтение: перечитать облако сразу после ответа. */
let lookLater = false;
let lookTimer: number | null = null;
/** Прерванная попытка этой вкладки и та, что ушла в облако последней. */
let unfinished: CloudUnfinished | null = null;
let sentUnfinished = '';

/** Облако читали только что. Возраст считается от начала чтения: ответ мог пролежать в заснувшем телефоне до утра. */
function fresh(): boolean {
  const age = Date.now() - readAt;
  return age >= 0 && age < TRUST_MS;
}

/** Можно ли писать в облако, не читая его: другое устройство почти наверняка ничего туда не положило. */
const trusted = (): boolean => !away && fresh();

/** Через сколько мс можно читать облако снова (0 — уже можно). */
function lookWait(): number {
  const since = Date.now() - lastLook;
  return since >= 0 && since < LOOK_GAP_MS ? LOOK_GAP_MS - since : 0;
}

function start(player: CloudPlayer): void {
  const first = target === null;
  target = player;
  if (!first) return;
  onMetaSaved(() => schedule());
  onUnfinishedChange((record) => {
    unfinished = record;
    schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // страницу сворачивают или закрывают: отправить, не дожидаясь срока
      void send();
      away = true;
    } else void lookBack();
  });
  window.addEventListener('pagehide', () => void send());
  schedule();
}

/** Перечитать облако и сверить с ним сохранение; false — облако не ответило. Игрок запрашивается заново: прежний объект площадки отдаёт то, что записала сама эта страница. */
async function look(): Promise<boolean> {
  const at = (lastLook = Date.now());
  busy = true;
  const found = await Promise.race([load(), wait(SEND_TIMEOUT_MS)]);
  busy = false;
  if (found) reconcile(found, at);
  returned();
  return found !== null;
}

/** Страница вернулась на экран: показать прогресс, набранный на другом устройстве, до первого действия игрока. */
async function lookBack(): Promise<void> {
  if (busy) lookLater = true;
  if (busy || trusted()) return;
  const soon = lookWait();
  if (soon > 0) {
    lookTimer ??= window.setTimeout(() => {
      lookTimer = null;
      void lookBack();
    }, soon);
    return;
  }
  await look();
  schedule();
}

/** Отправка или чтение закончились: страница за это время вернулась на экран — перечитать облако теперь. */
function returned(): void {
  if (!lookLater) return;
  lookLater = false;
  void lookBack();
}

function schedule(delay = SEND_DELAY_MS): void {
  if (!target || timer !== null) return;
  timer = window.setTimeout(() => void send(), Math.max(delay, lastSend + SEND_GAP_MS - performance.now()));
}

async function send(): Promise<void> {
  if (!target) return;
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  if (busy) {
    again = true;
    return;
  }
  if (!changed()) return;
  if (!trusted()) {
    const soon = lookWait();
    if (soon > 0) return schedule(soon);
    if (!(await look())) return schedule(RETRY_MS);
    if (busy || !changed()) return;
    if (!fresh()) return schedule(); // пока шёл ответ, устройство спало: прочитанное могло устареть
  }
  const base = readBase();
  if (!base) return;
  const meta = metaSnapshot();
  const hash = hashOf(meta);
  const unfText = unfinishedText();
  const now = performance.now();
  sends = sends.filter((t) => now - t < LIMIT_WINDOW_MS);
  if (sends.length >= LIMIT_SENDS) {
    schedule(RETRY_MS);
    return;
  }
  sends.push(now);
  lastSend = now;
  busy = true;
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  writeBase({ ...base, pending: stamp });
  const record: CloudRecord = { v: 1, stamp, meta: cloudForm(meta), ...(unfinished ? { unfinished } : {}) };
  let ok = false;
  try {
    ok = await Promise.race([target.setData({ [CLOUD_KEY]: record }, true).then(() => true), wait(SEND_TIMEOUT_MS).then(() => false)]);
  } catch {
    /* сеть или площадка: повтор через RETRY_MS */
  }
  busy = false;
  if (ok) {
    const { pending: _pending, ...rest } = base;
    writeBase({ ...rest, stamp, hash });
    sentUnfinished = unfText;
  }
  if (again || !ok) schedule(ok ? SEND_DELAY_MS : RETRY_MS);
  again = false;
  returned();
}

const unfinishedText = (): string => (unfinished ? JSON.stringify(unfinished) : '');

/** Есть ли что отправлять: прогресс или прерванная попытка изменились с последней отправки. */
function changed(): boolean {
  const base = readBase();
  return base !== null && (base.hash !== hashOf(metaSnapshot()) || unfinishedText() !== sentUnfinished);
}
