/**
 * Пошаговый режим бота (`--step`): время страницы не идёт само, а продвигается ровно на столько, сколько бот «ждёт».
 *
 * Зачем: в обычном режиме бот ждёт настоящими часами. При `--speed=2` партия на 1480 игровых секунд занимает 740 секунд,
 * сколько бы ни простаивал процессор. Здесь ожидание `sleep(120)` превращается в команду странице «просчитай 120 мс»:
 * игра считает те же кадры той же длины, но подряд, без пауз между ними.
 *
 * Код игры не меняется. До её запуска в странице подменяются `performance.now`, `Date.now`, `setTimeout` и `setInterval`:
 * цикл кадров Phaser (`&norender` — он идёт по `setTimeout`), блокировки кнопок и длительность тапа считаются по этим же
 * часам, поэтому и для них время одно. Работает только вместе с `--norender` (без него кадры идут по requestAnimationFrame).
 */

/** Часы партии: page — страница, которую ведёт бот (null — обычный режим), ms — сколько миллисекунд ей отмерено. */
export const clock = { page: null, ms: 0 };

/** Время для ожиданий бота, мс: в пошаговом режиме — отмеренное странице, иначе настоящее. */
export const now = () => (clock.page ? clock.ms : Date.now());

/** Продвинуть время страницы на ms миллисекунд. */
export async function advance(ms) {
  clock.ms += ms;
  await clock.page.evaluate((step) => window.__stepClock.advance(step), ms);
}

/** Подменить часы во всех страницах контекста (вызывать до открытия страницы). */
export const installStepClock = (context) => context.addInitScript(pageClock);

/** Выполняется в странице до кода игры. */
function pageClock() {
  const startPerf = performance.now();
  const startDate = Date.now();
  let time = 0; // сколько миллисекунд отмерил бот
  let lastId = 0;
  const timers = new Map(); // номер → { at — когда сработать, every — период (0 — один раз), fn, args }
  const add = (fn, ms, every, args) => {
    // как в браузере: дробная часть задержки отбрасывается (1000/120 = 8,33 → 8 мс)
    const delay = Math.max(0, Math.trunc(Number(ms)) || 0);
    timers.set(++lastId, { at: time + delay, every: every ? Math.max(1, delay) : 0, fn, args });
    return lastId;
  };
  performance.now = () => startPerf + time;
  Date.now = () => startDate + Math.floor(time);
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, false, args);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, true, args);
  window.clearTimeout = (id) => void timers.delete(id);
  window.clearInterval = window.clearTimeout;
  window.__stepClock = {
    advance(ms) {
      const until = time + ms;
      for (;;) {
        // ближайший таймер; при равном времени — заведённый раньше (Map хранит порядок добавления)
        let id = 0;
        let next = null;
        for (const [key, timer] of timers) if (timer.at <= until && (!next || timer.at < next.at)) [id, next] = [key, timer];
        if (!next) break;
        time = Math.max(time, next.at);
        if (next.every) next.at = time + next.every;
        else timers.delete(id);
        next.fn(...next.args);
      }
      time = until;
    },
  };
}
