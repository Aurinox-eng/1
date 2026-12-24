#!/usr/bin/env node
/**
 * Скриншоты и видео для каталога Яндекс Игр. Это съёмка, а не проверка: ничего не сравнивает. Разрешено запускать локально.
 *
 *   npm run build:qa && node qa/promo-shots.mjs --shots             # скриншоты 1280×720 → qa/screenshots/promo/
 *   node qa/promo-shots.mjs --shots --only=d1,m2 --lang=en          # некоторые сцены на английском
 *   node qa/promo-shots.mjs --video --only=v3                       # кадры одной сцены видео → qa/screenshots/promo/v3-ru/
 *
 * Идёт настоящая партия настоящего уровня (`&levelwaves`), с волны `wave`. Башни ставятся без оплаты (`window.__pvb.placeTower`), остальное считает и рисует сама игра.
 * Время страницы идёт только по команде (`pageClock`): каждый кадр видео – ровно 1/30 секунды игры, сколько бы он ни рисовался. Склейка – `ffmpeg`: сцены в порядке v2, v1, v3, v4, 30 кадров в секунду, `-c:v libx264 -crf 17 -pix_fmt yuv420p`, без звука.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launchBrowser, parseArgs, startServer } from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const LANG = String(args.lang ?? 'ru');
const ONLY = args.only ? String(args.only).split(',') : null;
const OUT = path.join(ROOT, 'qa', 'screenshots', 'promo');
const FRAME_MS = 1000 / 30;

/**
 * Сцены. level, wave – уровень и волна; zoom – щелчки колеса (+ отдаляет); at – точка мира в центре экрана (доли ширины и высоты карты); towers – [вид, уровень] в порядке важности места;
 * sec – с какой секунды партии искать лучший кадр (больше всего бактерий в видимой части поля), ищется ещё 16 секунд.
 * d – для компьютера, m – для телефона (ближе к полю: на маленьком экране крупнее).
 */
const SCENES = {
  d1: { level: 1, wave: 30, zoom: 3, at: [0.6, 0.5], sec: 14, towers: [['pill', 5], ['syrup', 4], ['fizz', 5], ['syringe', 5], ['pill', 4], ['frost', 4], ['antibiotic', 4], ['fizz', 4], ['pill', 5]] },
  d2: { level: 21, wave: 40, zoom: 2, at: [0.68, 0.45], sec: 14, towers: [['pill', 7], ['fizz', 6], ['syringe', 7], ['vaccine', 5], ['ampule', 6], ['frost', 6], ['antibiotic', 6], ['pill', 6], ['syrup', 5], ['lamp', 6]] },
  d3: { level: 30, wave: 50, zoom: 2, at: [0.68, 0.5], sec: 14, towers: [['pill', 8], ['syringe', 8], ['fizz', 7], ['drip', 7], ['vaccine', 6], ['ampule', 7], ['frost', 7], ['sorbent', 6], ['spray', 6], ['pill', 7]] },
  m1: { level: 9, wave: 40, zoom: 1, at: [0.75, 0.5], sec: 12, towers: [['pill', 6], ['fizz', 5], ['syringe', 6], ['syrup', 5], ['frost', 5], ['ampule', 5], ['antibiotic', 5], ['pill', 5]] },
  m2: { level: 27, wave: 40, zoom: 1, at: [0.75, 0.5], sec: 12, towers: [['pill', 8], ['syringe', 7], ['fizz', 7], ['drip', 6], ['frost', 7], ['vaccine', 6], ['ampule', 7], ['serum', 6]] },
};
/** Сцены видео: v1 – постройка и слияние нажатиями, как у игрока; остальные – бой, из 14 секунд берётся отрезок len с наибольшим числом бактерий в кадре. */
const CLIPS = {
  v1: { level: 1, wave: 12, zoom: 2, at: [0.62, 0.45], sec: 9, len: 9, build: true, towers: [['pill', 3], ['fizz', 3]] },
  v2: { ...SCENES.m1, len: 5.5 },
  v3: { ...SCENES.d2, len: 5.5 },
  v4: { ...SCENES.d3, len: 6.5 },
};

/** Выполняется в странице до кода игры: время идёт само (загрузка), а после `__hold()` – только по `__step(мс)`. */
function pageClock() {
  const realFrame = window.requestAnimationFrame.bind(window);
  let time = performance.now();
  const offset = Date.now() - time;
  let lastId = 0;
  let held = false;
  let frames = new Map();
  const timers = new Map();
  const add = (fn, ms, every, a) => {
    const delay = Math.max(4, Number(ms) || 0);
    timers.set(++lastId, { at: time + delay, every: every ? delay : 0, fn, a });
    return lastId;
  };
  performance.now = () => time;
  Date.now = () => Math.floor(offset + time);
  window.requestAnimationFrame = (fn) => (frames.set(++lastId, fn), lastId);
  window.cancelAnimationFrame = (id) => void frames.delete(id);
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, false, a);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, true, a);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.__step = (ms) => {
    time += ms;
    for (const [id, timer] of [...timers]) {
      if (timer.at > time || !timers.has(id)) continue;
      if (timer.every) timer.at = time + timer.every;
      else timers.delete(id);
      timer.fn(...timer.a);
    }
    const now = frames;
    frames = new Map();
    for (const fn of now.values()) fn(time);
  };
  window.__hold = () => void (held = true);
  const loop = () => {
    if (!held) window.__step(1000 / 60);
    realFrame(loop);
  };
  realFrame(loop);
}

const step = (page, ms) => page.evaluate(([total, dt]) => { for (let t = 0; t < total - 1e-6; t += dt) window.__step(dt); }, [ms, FRAME_MS]);
const getState = (page) => page.evaluate(() => window.__pvb.getState());

/** Свободные клетки, с которых видно больше всего дорожки, не вплотную друг к другу и только в видимой части поля. */
async function bestCells(page, count) {
  return page.evaluate((n) => {
    const s = window.__pvb.getState();
    const g = window.__pvb.getGraph();
    const { tile, orgW, cols, rows } = s.map;
    const shut = new Set([...g.pathCells, ...g.blockedCells, ...g.teethCells].map(String));
    const pts = g.edges.flatMap((e) => e.pts);
    const seen = (p) => p.x > 60 && p.x < innerWidth - 60 && p.y > 75 && p.y < innerHeight - 150;
    const list = [];
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      if (shut.has(`${c},${r}`) || !seen(window.__pvb.cellToClient(c, r))) continue;
      const x = orgW + (c + 0.5) * tile;
      const y = (r + 0.5) * tile;
      list.push({ c, r, v: pts.filter(([a, b]) => Math.hypot(a - x, b - y) < 200).length });
    }
    list.sort((a, b) => b.v - a.v);
    const out = [];
    for (const gap of [2.9, 2.1, 1.4]) for (const q of list) {
      if (out.length >= n) break;
      if (out.every((o) => Math.hypot(o.c - q.c, o.r - q.r) >= gap)) out.push(q);
    }
    return out.map((o) => [o.c, o.r]);
  }, count);
}

/** Открыть сцену: карта в кадре, башни стоят, время остановлено. */
async function open(browser, url, scene) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: LANG === 'ru' ? 'ru-RU' : 'en-US' });
  await context.addInitScript(pageClock);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('! ошибка страницы:', e.message));
  await page.goto(`${url}?qa&levelwaves&towers=all&lang=${LANG}&level=${scene.level}&wave=${scene.wave}${scene.build ? `&cfg=levels.specs.${scene.level - 1}.plan.startCoins:900` : ''}`);
  await page.waitForFunction(() => window.__pvb?.getState()?.state === 'playing', null, { polling: 100, timeout: 60000 });
  await page.evaluate(() => { window.__step(500); window.__hold(); });
  // колесо и перетаскивание – обычные события мыши: камера двигается так же, как у игрока
  await page.mouse.move(640, 330);
  for (let i = 0; i < Math.abs(scene.zoom ?? 0); i++) {
    await page.mouse.wheel(0, scene.zoom > 0 ? 100 : -100);
    await step(page, 200);
  }
  const s = await getState(page);
  const to = await page.evaluate(([x, y]) => window.__pvb.worldToClient(x, y), [s.map.worldW * scene.at[0], s.map.worldH * scene.at[1]]);
  const dx = Math.max(-560, Math.min(560, 640 - to.x));
  const dy = Math.max(-230, Math.min(230, 330 - to.y));
  if (Math.hypot(dx, dy) > 8) {
    await page.mouse.move(640 - dx / 2, 330 - dy / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(640 - dx / 2 + (dx * i) / 8, 330 - dy / 2 + (dy * i) / 8); await step(page, 40); }
    await page.mouse.up();
    await step(page, 700);
  }
  const cells = scene.cells ?? (await bestCells(page, scene.towers.length));
  for (const [i, [id, level]] of scene.towers.entries()) if (cells[i]) await page.evaluate((a) => window.__pvb.placeTower(...a), [id, ...cells[i], level]);
  await page.mouse.move(640, 5);
  return { context, page };
}

/** Кнопка «Начать волну», если она на экране. */
async function startWave(page) {
  const s = await getState(page);
  if (s.wavePhase === 'countdown') await page.keyboard.press('Enter').catch(() => {});
}

/** Сколько бактерий в видимой части поля (босс считается за 7), жизни, волна и состояние партии. */
const look = (page) => page.evaluate(() => {
  const st = window.__pvb.getState();
  const inView = st.bacteria.filter((b) => { const p = window.__pvb.worldToClient(b.x, b.y); return !b.hidden && p.x > 30 && p.x < innerWidth - 30 && p.y > 60 && p.y < innerHeight - 125; });
  return { score: inView.length + (inView.some((b) => b.boss) ? 6 : 0), lives: st.lives, wave: st.wave, state: st.state };
});

/** Нажатия сцены v1: [секунда, действие]. Карточка остаётся выбранной после постройки. Две Таблетки рядом → слияние → выбор модификации → Шприц и Сироп. */
async function buildSteps(page) {
  const [a, b, c, d] = await page.evaluate(() => {
    const s = window.__pvb.getState();
    const g = window.__pvb.getGraph();
    const shut = new Set([...g.pathCells, ...g.blockedCells, ...s.towers.map((t) => [t.col, t.row])].map(String));
    const near = (col, row) => Math.min(...g.edges.flatMap((e) => e.pts).map(([x, y]) => Math.hypot(x - s.map.orgW - (col + 0.5) * s.map.tile, y - (row + 0.5) * s.map.tile)));
    const free = [];
    for (let col = 0; col < s.map.cols; col++) for (let row = 0; row < s.map.rows; row++) {
      const p = window.__pvb.cellToClient(col, row);
      if (!shut.has(`${col},${row}`) && p.x > 420 && p.x < 900 && p.y > 130 && p.y < 420) free.push([col, row, near(col, row)]);
    }
    free.sort((p, q) => p[2] - q[2]);
    const first = free.find(([x, y]) => free.some(([u, v]) => u === x + 1 && v === y));
    const second = free.find(([u, v]) => u === first[0] + 1 && v === first[1]);
    const rest = free.filter(([x, y]) => Math.hypot(x - first[0], y - first[1]) > 2.2);
    return [first, second, rest[0], rest.find(([x, y]) => Math.hypot(x - rest[0][0], y - rest[0][1]) > 2)];
  });
  const at = (p) => page.mouse.click(p.x, p.y);
  const game = async (get) => { const p = get((await getState(page)).ui); await at(await page.evaluate(([x, y]) => window.__pvb.gameToClient(x, y), [p.x, p.y])); };
  const card = (id) => () => game((ui) => ui.towerButtons.find((t) => t.id === id));
  const cell = ([col, row]) => async () => at(await page.evaluate(([x, y]) => window.__pvb.cellToClient(x, y), [col, row]));
  return [
    [0.4, card('pill')], [0.9, cell(a)], [1.7, cell(b)],
    [2.8, cell(a)], [3.5, () => game((ui) => ui.card.merge)], [4.2, cell(b)],
    [5.4, () => game((ui) => ui.card.picks.find((k) => k.visible) ?? ui.card.close)],
    [6.0, () => game((ui) => ui.card.close)],
    [6.5, card('syringe')], [6.9, cell(c)], [7.5, card('syrup')], [7.9, cell(d)],
  ];
}

/** Кадры сцены видео: холст игры после каждого шага в 1/30 с → <сцена>/NNNN.jpg, без кадров вне лучшего отрезка. */
async function film(page, name, scene) {
  const dir = path.join(OUT, `${name}-${LANG}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const steps = scene.build ? await buildSteps(page) : [];
  const total = Math.round((scene.build ? scene.len : 14) * 30);
  const scores = [];
  for (let i = 0; i < total; i++) {
    while (steps.length && steps[0][0] * 30 <= i) await steps.shift()[1]();
    const [jpg, score] = await page.evaluate((ms) => {
      window.__step(ms);
      const jpeg = document.querySelector('canvas').toDataURL('image/jpeg', 0.95);
      const st = window.__pvb.getState();
      const seen = st.bacteria.filter((b) => { const p = window.__pvb.worldToClient(b.x, b.y); return p.x > 30 && p.x < innerWidth - 30 && p.y > 60 && p.y < innerHeight - 125; });
      return [jpeg.slice(23), st.state === 'playing' ? seen.length + (seen.some((b) => b.boss) ? 6 : 0) : -1000];
    }, FRAME_MS);
    fs.writeFileSync(path.join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(jpg, 'base64'));
    scores.push(score);
  }
  const need = Math.round(scene.len * 30);
  let from = 0;
  let best = -Infinity;
  for (let i = 0; i + need <= total; i++) {
    const sum = scores.slice(i, i + need).reduce((p, q) => p + q, 0);
    if (sum > best) [best, from] = [sum, i];
  }
  for (let i = 0; i < total; i++) if (i < from || i >= from + need) fs.rmSync(path.join(dir, `${String(i).padStart(4, '0')}.jpg`));
  console.log(name, 'кадры', from, '–', from + need - 1, 'бактерий в среднем', (best / need).toFixed(1));
}

fs.mkdirSync(OUT, { recursive: true });
const server = await startServer();
const browser = await launchBrowser();
for (const [name, scene] of Object.entries(args.video ? CLIPS : SCENES)) {
  if (ONLY && !ONLY.includes(name)) continue;
  const { context, page } = await open(browser, server.url, scene);
  await startWave(page);
  await step(page, scene.sec * 1000);
  if (args.video) {
    await film(page, name, scene);
    await context.close();
    continue;
  }
  let best = -1;
  let note = '';
  for (let t = 0; t < 32; t++) {
    const now = await look(page);
    if (now.state === 'playing' && now.score > best) {
      best = now.score;
      note = JSON.stringify(now);
      await page.screenshot({ path: path.join(OUT, `${name}-${LANG}.png`) });
    }
    await step(page, 500);
  }
  console.log(name, note);
  await context.close();
}
await browser.close();
await server.close();
process.exit(0);
