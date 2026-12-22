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

/** Кадр по умолчанию, мс: как в обычном режиме (`&norender` — цель 120 кадров в секунду, задержка 1000/120 отбрасывает дробную часть). */
export const STEP_FRAME_MS = 8;

/** Часы партии: page — страница, которую ведёт бот (null — обычный режим), ms — сколько миллисекунд ей отмерено, spent — сколько настоящих мс ушло на расчёт игры и на снимки состояния. */
export const clock = { page: null, ms: 0, spent: { game: 0, state: 0 } };

/** Начать партию в пошаговом режиме: дальше ожидания бота просчитывают время этой страницы. */
export const startStepClock = (page) => Object.assign(clock, { page, ms: 0, spent: { game: 0, state: 0 } });

/** Время для ожиданий бота, мс: в пошаговом режиме — отмеренное странице, иначе настоящее. */
export const now = () => (clock.page ? clock.ms : Date.now());

/** Продвинуть время страницы на ms миллисекунд. */
export async function advance(ms) {
  clock.ms += ms;
  const started = performance.now();
  await clock.page.evaluate((step) => window.__stepClock.advance(step), ms);
  clock.spent.game += performance.now() - started;
}

/** Снимок состояния игры одной строкой JSON: разбор строки в разы дешевле, чем передача объекта из тысяч полей по частям. */
export async function stepState(page) {
  const started = performance.now();
  const json = await page.evaluate(() => (window.__pvb ? JSON.stringify(window.__pvb.getState()) : ''));
  clock.spent.state += performance.now() - started;
  return json ? JSON.parse(json) : undefined;
}

/** Подменить часы во всех страницах контекста (вызывать до открытия страницы); frameMs — длина кадра. */
export const installStepClock = (context, frameMs = STEP_FRAME_MS) => context.addInitScript(pageClock, frameMs);

/** Выполняется в странице до кода игры. */
function pageClock(frameMs) {
  const startPerf = performance.now();
  const startDate = Date.now();
  let time = 0; // сколько миллисекунд отмерил бот
  let lastId = 0;
  const timers = new Map(); // номер → { at — когда сработать, every — период (0 — один раз), fn, args }
  const add = (fn, ms, every, args) => {
    // как в браузере, дробная часть задержки отбрасывается; короче кадра таймеров нет
    const delay = Math.max(frameMs, Math.trunc(Number(ms)) || 0);
    timers.set(++lastId, { at: time + delay, every: every ? delay : 0, fn, args });
    return lastId;
  };
  performance.now = () => startPerf + time;
  Date.now = () => startDate + Math.floor(time);
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, false, args);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, true, args);
  window.clearTimeout = (id) => void timers.delete(id);
  window.clearInterval = window.clearTimeout;
  // Картинку в этом режиме никто не видит: заливки, линии, надписи и копирование холстов ничего не делают. Без этого
  // программное рисование занимало остальные ядра машины и мешало соседним ботам. Размеры надписей (measureText) — настоящие.
  for (const name of ['clearRect', 'fillRect', 'strokeRect', 'fill', 'stroke', 'fillText', 'strokeText', 'drawImage', 'putImageData']) {
    CanvasRenderingContext2D.prototype[name] = () => {};
  }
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
