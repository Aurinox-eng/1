/**
 * Проверка механик: каждая механика игры проигрывается в живой партии, её итог измеряется и сверяется с правилом.
 *
 * Опыты лежат по разделам в соседних файлах, общий набор для них — kit.js. И то и другое выполняется в странице игры (тестовая сборка, `?qa`):
 * сцена отдаёт себя через `window.__pvb.lab()` (src/qaTools.ts, `labHandle`). Время идёт пошагово (qa/step-clock.mjs), поэтому итог не зависит
 * от скорости машины, а тысяча секунд боя считается за несколько настоящих.
 *
 * Запуск — сценарии `mech-…` в qa/smoke.mjs; на GitHub — checks.yml, scope `mechanics` (все разделы) или имя одного сценария.
 * Итог: каждое измерение — отдельная проверка smoke, таблица раздела — в сводке запуска, все числа — в mechanics-<раздел>.json рядом со снимками.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, sleep } from '../lib.mjs';
import { installStepClock } from '../step-clock.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Разделы: имя файла с опытами → сценарий smoke и название. */
export const MECHANICS = {
  fixes: 'исправленные ошибки',
  towers: 'числа 16 башен',
  abilities: 'свойства башен',
  enemies: 'портреты бактерий и боссов',
  traits: 'приёмы бактерий и боссов',
  levels: 'карты, волны и условия 30 уровней',
  party: 'ход партии: монеты, слияние, ранги, ДНК',
};

/** Русские имена из src/i18n.ts (русский раздел в файле первый): в отчёте башни, модификации, бактерии, боссы, узлы и условия названы так же, как в игре. */
function gameNames() {
  const text = fs.readFileSync(path.join(ROOT, 'src', 'i18n.ts'), 'utf8');
  const found = [...text.matchAll(/^\s+((?:tower|mut|bacName|boss|upg|cond)[A-Z]\w*): '([^']*)'/gm)];
  return Object.fromEntries(found.reverse().map(([, key, value]) => [key, value]));
}

/** Открывает уровень 1 в тестовой сборке: все башни доступны, покупок нет, время идёт только по команде. */
async function openLab(context, baseUrl, watchConsole) {
  await installStepClock(context);
  const page = await context.newPage();
  watchConsole(page, '[механики]');
  await page.goto(`${baseUrl}?qa&levelwaves&norender&speed=2&towers=all&meta=dna:0&persistseen&level=1`, { waitUntil: 'load', timeout: 90000 });
  for (let i = 0; i < 1000; i++) {
    const ready = await page.evaluate(() => {
      window.__stepClock.advance(50);
      return window.__pvb?.getState().state === 'playing';
    });
    if (ready) return page;
    await sleep(20);
  }
  throw new Error('игра не запустилась');
}

/** Проводит опыты раздела `section`; tools — `check`, `watchConsole` и папка снимков из qa/smoke.mjs. */
export async function runMechanics(browser, baseUrl, section, { check, watchConsole, shotsDir }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ru-RU' });
  try {
    const page = await openLab(context, baseUrl, watchConsole);
    await page.evaluate((names) => void (window.__mechNames = names), gameNames());
    for (const file of ['kit.js', `${section}.js`]) await page.evaluate(fs.readFileSync(path.join(HERE, file), 'utf8'));
    const count = await page.evaluate(() => window.__mech.list().length);
    const done = [];
    for (let i = 0; i < count; i++) {
      const started = Date.now();
      const result = await page.evaluate((n) => window.__mech.run(n), i);
      done.push(result);
      const label = `[${result.section}] ${result.name}`;
      for (const row of result.rows) {
        if (row.open) console.log(`❓ ${label}: ${row.what} — ${row.got}`);
        else check(`${label}: ${row.what}`, row.ok, row.ok || !row.want ? row.got : `получилось ${row.got}, должно быть ${row.want}`);
      }
      if (result.error) check(`${label}: опыт дошёл до конца`, false, result.error);
      else if (result.rows.length === 0) check(`${label}: опыт что-то измерил`, false);
      console.log(`⏱  ${label}: ${((Date.now() - started) / 1000).toFixed(1)} с`);
    }
    fs.writeFileSync(path.join(shotsDir, `mechanics-${section}.json`), JSON.stringify(done, null, 1));
    summarize(section, done);
  } finally {
    await context.close();
  }
}

/** Таблица раздела в сводке запуска GitHub: сколько измерений у каждой механики, что не сошлось и о каких правилах решает владелец. */
function summarize(section, done) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const lines = [`#### Механики: ${MECHANICS[section]}`, '', '| Механика | Измерений | Не сошлось | Решает владелец |', '|---|---|---|---|'];
  for (const { name, rows, error } of done) {
    const bad = rows.filter((r) => !r.ok).map((r) => `${r.what}: ${r.got}${r.want ? ` вместо ${r.want}` : ''}`);
    if (error) bad.push(`опыт сорвался: ${error}`);
    const open = rows.filter((r) => r.open).map((r) => `${r.what}: ${r.got}`);
    lines.push(`| ${name} | ${rows.length - open.length} | ${bad.length ? `❌ ${bad.join('; ')}` : '✅ нет'} | ${open.length ? `❓ ${open.join('; ')}` : ''} |`.replace(/\n/g, ' '));
  }
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n\n`);
}
