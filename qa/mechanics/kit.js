/* global window */
/**
 * Набор опытов проверки механик. Выполняется в странице игры: его кладёт туда qa/mechanics/run.mjs после запуска партии.
 *
 * Опыт ставит башни и бактерий прямо в идущую партию, отсчитывает время кадрами самой игры и меряет итог боя: снятую прочность, пройденный путь, паузу между выстрелами, монеты, жизни.
 * Ожидание считается из таблиц игры (`CONFIG`) по словам правила. Готовые числа башни или бактерии ожиданием не служат: иначе ошибка в расчёте игры прошла бы незамеченной.
 * Дорожка опыта — прямая линия вне карты уровня: на ней расстояния и скорость измеряются точно. То, что зависит от карты, проверяет раздел levels.js на настоящих картах.
 */
(() => {
  /** Кадр страницы, мс. Игра открыта с `&speed=2`, поэтому кадр — 16 мс игрового времени, один шаг расчёта. */
  const FRAME_MS = 8;
  /** Прямая дорожка опыта: начало справа, конец у красной линии организма, пикселей. */
  const ROAD_X0 = 3200;
  const ROAD_X1 = 160;

  const tests = [];
  let rows = [];
  let h = window.__pvb.lab();
  /** Что вернуть на место после опыта (слежка `watch`). */
  let undo = [];
  /** Счётчик срабатываний башни, если выстрелов она не делает. */
  const COUNTERS = { frost: 'freezes', patch: 'trapsMade', spray: 'knocks', vaccine: 'markPulses', sorbent: 'pullsMade' };

  /** Случайность опыта повторяема: у каждого опыта свой ряд чисел, от его названия. */
  const seedRandom = (text) => {
    let a = 2166136261;
    for (const ch of text) a = Math.imul(a ^ ch.codePointAt(0), 16777619);
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const show = (x) => {
    if (typeof x !== 'number') return String(x);
    if (!Number.isFinite(x)) return 'нет';
    const abs = Math.abs(x);
    return String(Number(abs >= 100 ? x.toFixed(1) : abs >= 1 ? x.toFixed(2) : x.toFixed(4))).replace('.', ',');
  };

  const kit = {
    /** Сцена партии, таблицы игры и карта идущего уровня. */
    get s() { return h.scene; },
    get c() { return h.config; },
    get h() { return h; },
    /** Карта уровня сейчас: после разбитой пробки или хода клапана закрытые ветки другие. */
    get map() { return window.__pvb.lab().map; },
    show,
    /** Название, как в игре: name('tower', 'pill') — «Таблетка» (приставка ключа и id из src/i18n.ts). */
    name: (prefix, id) => window.__mechNames[`${prefix}${id[0].toUpperCase()}${id.slice(1)}`] ?? id,

    // ---------------------------------------------------------------- итог

    /** Измеренное равно ожидаемому; tol — допустимая доля (шаг игры 16 мс и сдвиг бактерии за шаг). */
    same(what, got, want, tol = 0.01, abs = 1e-6) {
      const ok = typeof want === 'number' && typeof got === 'number' ? Math.abs(got - want) <= Math.max(abs, Math.abs(want) * tol) : got === want;
      rows.push({ what, ok, got: show(got), want: show(want) });
      return ok;
    },
    /** Условие выполнено; got — что измерено. */
    yes(what, ok, got = '') {
      rows.push({ what, ok: Boolean(ok), got: String(got), want: '' });
      return Boolean(ok);
    },
    /** Правило, о котором решает владелец: опыт записывает, как игра работает сейчас, и проверку не роняет. */
    open(what, got) {
      rows.push({ what, open: true, ok: true, got: show(got), want: '' });
    },
    /** Несколько величин одним итогом: { имя: [измерено, ожидается, допуск, допуск в единицах] }. */
    all(what, values) {
      const parts = Object.entries(values).map(([name, [got, want, tol = 0.01, abs = 1e-6]]) => {
        const ok = typeof want === 'number' && typeof got === 'number' ? Math.abs(got - want) <= Math.max(abs, Math.abs(want) * tol) : got === want;
        return { ok, text: `${name} ${show(got)}${ok ? '' : ` вместо ${show(want)}`}` };
      });
      rows.push({ what, ok: parts.every((p) => p.ok), got: parts.map((p) => p.text).join(', '), want: '' });
    },

    // ---------------------------------------------------------------- время

    frame() { window.__stepClock.advance(FRAME_MS); },
    /** Прожить sec секунд игры; each вызывается после каждого кадра, false — остановиться раньше. */
    run(sec, each) {
      const s = kit.s;
      const until = s.elapsed + sec - 1e-6;
      while (s.elapsed < until && s.state === 'playing') {
        kit.frame();
        if (each && each() === false) return;
      }
    },
    /** Ждать события не дольше max секунд игры; ответ — сколько секунд прошло, Infinity — события не было. */
    until(event, max) {
      const s = kit.s;
      const from = s.elapsed;
      let hit = false;
      kit.run(max, () => !(hit = Boolean(event())));
      return hit ? s.elapsed - from : Infinity;
    },

    // ---------------------------------------------------------------- партия

    /** Новая попытка уровня: перезапуск сцены, покупки древа `tree`, прогресс игрока `progress`. По умолчанию волны остановлены: поле пустое, идёт пауза перед второй волной. */
    start({ level = 1, tree = {}, progress = {}, cond, wave = 1, hold = true } = {}) {
      const s = h.scene;
      h.setProgress(tree, progress);
      s.qaFrames = -1e9;
      s.scene.restart({ level });
      for (let i = 0; i < 100 && s.qaFrames < 0; i++) kit.frame();
      if (s.qaFrames < 0) throw new Error(`уровень ${level} не перезапустился`);
      h = window.__pvb.lab();
      if (cond !== undefined) h.setCondition(cond, wave);
      if (hold) kit.hold(wave);
      return s;
    },
    /** Остановить волны: идёт пауза после волны `wave`, сама она не кончается. */
    hold(wave = 1) {
      const s = kit.s;
      Object.assign(s, { phase: 'pause', phaseTimer: 1e9, waveQueue: [], waveCount: 0, waveSpawned: 0, spawnTimer: 0, waveIdx: wave });
      h.setCondition(h.condition, wave);
    },
    /** Начать волну `wave` по-настоящему, как в конце паузы; ответ — кто и когда выйдет. */
    wave(wave) {
      const s = kit.s;
      Object.assign(s, { phase: 'pause', phaseTimer: 0, waveIdx: wave - 1 });
      kit.frame();
      return s.waveQueue;
    },
    /** Убрать с поля всё, кроме карты: измерения одного опыта не мешают друг другу. */
    clear() {
      const s = kit.s;
      kit.sweep('bacteria', 'towers', 'projectiles', 'groundShots', 'puddles', 'clouds', 'films', 'traps', 'antibodies');
      for (const spit of s.spits) spit.img.destroy();
      Object.assign(s, { spits: [], drips: [], bursts: [], chains: [], selectedTower: null, mergeMode: false });
      s.occupied.clear();
    },

    /** Убрать с поля все предметы названных видов (списки сцены). */
    sweep(...lists) {
      for (const list of lists) {
        for (const x of kit.s[list]) x.destroy();
        kit.s[list] = [];
      }
    },

    // ---------------------------------------------------------------- поле

    /** Прямая дорожка опыта на высоте y. */
    road(y = 700) {
      const length = ROAD_X0 - ROAD_X1;
      return { id: -1, from: 'lab-start', to: 'lab-end', pts: [{ x: ROAD_X0, y }, { x: ROAD_X1, y }], cum: [0, length], length, remainingAtEnd: 0 };
    },
    /** Поставить бактерию в точку x своей прямой дорожки (или на ребро карты edge, место at). */
    move(b, x) {
      b.s = ROAD_X0 - x;
      b.place();
    },
    /**
     * Бактерия или босс, как их выпускает волна `wave` (прочность, броня, жёсткое свойство). x, y — место на прямой дорожке; edge, at — ребро карты и место на нём.
     * hp и speed подменяют прочность и скорость; ward: null снимает жёсткое свойство.
     */
    spawn(kind, { x = 1400, y = 700, edge = null, at = 0, hp, speed, boss, tune, reward = 0, ward, wave } = {}) {
      const s = kit.s;
      if (wave !== undefined) s.waveIdx = wave;
      s.spawnBacterium({ kind: boss ? h.config.bosses[boss].base : kind, edge: edge ?? kit.road(y), gapSec: 0, boss, bossTune: tune, reward });
      const b = s.bacteria[s.bacteria.length - 1];
      if (edge) {
        b.s = at;
        b.place();
      } else kit.move(b, x);
      if (hp !== undefined) b.hp = b.maxHp = b.drawnHp = hp;
      if (speed !== undefined) b.baseSpeed = speed;
      if (ward !== undefined) b.ward = ward;
      return b;
    },
    /** Убрать с поля всех бактерий, кроме названных; ответ — кого убрали (новорождённые). */
    alone(...keep) {
      const others = kit.s.bacteria.filter((b) => !keep.includes(b));
      for (const b of others) kit.s.removeBacterium(b);
      return others;
    },
    /** Мишень: стоит на месте, прочности хватает на весь опыт. */
    dummy(x, y = 700, opts = {}) {
      return kit.spawn(opts.kind ?? 'coccus', { x, y, hp: 1e7, speed: 0, ...opts });
    },
    /** Пустое поле с одной лужей Сиропа: башни, которая её налила, уже нет; opts — её уровень, модификации и ранг. */
    pour(opts = {}) {
      const s = kit.s;
      kit.clear();
      kit.tower('syrup', 1000, 700, opts);
      const bait = kit.dummy(1100);
      kit.until(() => s.puddles.length > 0, 3);
      s.removeBacterium(bait);
      kit.sweep('towers');
      return s.puddles[0];
    },
    /** Башня точного вида: уровень, модификации, ранг опыта. Стоит в точке (x, y) или в клетке карты cell: [колонка, ряд], сразу готова стрелять. */
    tower(id, x = 1000, y = 700, { level = 1, picks = [], rank = 0, aim, cell } = {}) {
      const s = kit.s;
      kit.cells = (kit.cells ?? 0) + 1;
      const [col, row] = cell ?? [-kit.cells, -1];
      const at = cell ? h.tileCenter(col, row) : { x, y };
      const t = new h.Tower(s, s.towerLayer, id, col, row, at.x, at.y);
      Object.assign(t, { level, picks: [...picks], tiersDone: h.config.mutationLevels.length, rank, xp: rank > 0 ? h.config.ranks.thresholds[rank - 1] : 0 });
      t.recompute();
      if (aim !== undefined) {
        t.aim = aim;
        t.applyAim();
      }
      s.towers.push(t);
      return t;
    },

    // ---------------------------------------------------------------- измерения

    /** Следить за методом сцены до конца опыта: before получает его аргументы перед каждым вызовом. */
    watch(method, before) {
      const s = kit.s;
      const own = s[method];
      s[method] = function watched(...args) {
        before(...args);
        return own.apply(this, args);
      };
      undo.push(() => delete s[method]);
    },
    /** Метод сцены до конца опыта ничего не делает (сообщения игроку, которых опыт вызвал бы тысячи). */
    mute(method) {
      const s = kit.s;
      s[method] = () => {};
      undo.push(() => delete s[method]);
    },
    /** Сколько прочности бактерия потеряла с прошлого вопроса. */
    lost(b) {
      const was = b.labHp ?? b.maxHp;
      b.labHp = b.hp;
      return was - b.hp;
    },
    /** Пробный удар Таблетки (урон damage): ответ — сколько прочности он снял со всеми действующими множителями и бронёй. */
    strike(b, { damage = 1, tower = 'pill', pierce = false } = {}) {
      const hp = b.hp;
      kit.s.damageBacterium(b, { ...h.config.towers[tower], towerId: tower, damage, armorPierce: pierce, bossMul: 1, acidSec: 0, acidMul: 1, killBurst: 0 }, true);
      return hp - b.hp;
    },
    /** Скорость бактерии за sec секунд, пикселей в секунду (по пройденному пути). */
    speed(b, sec = 0.5) {
      const from = b.travel;
      const t0 = kit.s.elapsed;
      kit.run(sec);
      return (b.travel - from) / (kit.s.elapsed - t0);
    },
    /** Самая малая скорость за sec секунд, пикселей в секунду: рывки, прыжки и удары сердца в неё не попадают. */
    slowest(b, sec) {
      const s = kit.s;
      let low = Infinity;
      let { travel } = b;
      let at = s.elapsed;
      kit.run(sec, () => {
        low = Math.min(low, (b.travel - travel) / (s.elapsed - at));
        travel = b.travel;
        at = s.elapsed;
      });
      return low;
    },
    /**
     * Повторяющееся состояние по записи кадров `frames` (у каждого — время t): сколько секунд до первого раза (gap), сколько оно держится (sec), как часто начинается (every), сколько было раз (count).
     * Разы, между которыми меньше `chain` секунд, — одна цепочка; times — сколько их в ней подряд. null — состояния не было.
     */
    cycles(frames, on, chain = 0) {
      const spans = [];
      let from = null;
      for (const f of frames) {
        if (on(f)) from ??= f.t;
        else if (from !== null) {
          spans.push({ from, to: f.t });
          from = null;
        }
      }
      if (spans.length === 0) return null;
      const chains = [];
      for (const span of spans) {
        const last = chains[chains.length - 1];
        if (last && span.from - last[last.length - 1].to < chain) last.push(span);
        else chains.push([span]);
      }
      const starts = chains.map(([first]) => first.from);
      return {
        gap: starts[0] - frames[0].t,
        sec: spans.reduce((sum, { from: a, to }) => sum + to - a, 0) / spans.length,
        every: starts.length > 1 ? (starts[starts.length - 1] - starts[0]) / (starts.length - 1) : NaN,
        count: starts.length,
        times: chains[0].length,
      };
    },
    /**
     * Дальность: бактерия подходит к башне по прямой через её центр; ответ — сколько пикселей от башни до края бактерии, когда башня на неё подействовала
     * (count(b) изменилось; по умолчанию — счётчик выстрелов). edge — какая доля радиуса бактерии засчитывается (у конусов половина).
     * Берётся место перед срабатыванием: Спрей сдвигает бактерию в тот же миг. foe(настройки) ставит бактерию, если нужен не вид `kind`.
     */
    reach(make, { count = () => kit.s.shots, edge = 1, from = 1000, kind = 'coccus', foe = (opts) => kit.spawn(kind, opts) } = {}) {
      let body = 0;
      /** Один подход с места start: где был центр бактерии перед срабатыванием. */
      const pass = (start, speed) => {
        if (!Number.isFinite(start)) return NaN;
        kit.clear();
        const t = make();
        const b = foe({ x: t.x + start, y: t.y, hp: 1e7, speed });
        body = b.radius;
        const before = count(b);
        let place = NaN;
        kit.run(start / speed, () => {
          if (count(b) !== before) return false;
          place = b.x - t.x;
          return true;
        });
        return count(b) !== before ? place : NaN;
      };
      // издалека быстро, у границы медленно: Лампа бьёт раз в 0,1 с, на последнем подходе бактерия делает за это время полпикселя
      const rough = pass(from, 600);
      return pass(pass(rough + 90, 40) + 8, 5) - body * edge;
    },
    /** Пауза между срабатываниями: среднее по n промежуткам; event — счётчик, after вызывается каждый кадр (убрать лужу, подставить новую цель). */
    pause(event, { n = 3, max = 40, after } = {}) {
      const at = [];
      let last = event();
      kit.run(max * (n + 1), () => {
        const now = event();
        if (now !== last) at.push(kit.s.elapsed);
        last = now;
        after?.();
        return at.length <= n;
      });
      return at.length > n ? (at[n] - at[0]) / n : NaN;
    },
    /**
     * Раз в сколько секунд срабатывает башня id, поставленная в точку (1000, 700), пока рядом мишень; у Лампы — за сколько секунд она снимает единицу прочности.
     * Поле перед этим очищает сам опыт: другие башни могут остаться. each вызывается каждый кадр.
     */
    tempo(id, { n = 3, each } = {}) {
      const syringe = id === 'syringe';
      kit.tower(id, 1000, 700, { aim: syringe ? 0 : undefined });
      const x = syringe ? 1080 : 920;
      // кокка антитело Сыворотки съедает, крупную бактерию только держит
      const target = () => kit.dummy(x, 700, { kind: id === 'serum' ? 'armored' : 'coccus', ward: null });
      let b = target();
      if (id === 'lamp') {
        kit.run(10, each);
        return 10 / kit.lost(b);
      }
      return kit.pause(() => kit.s[COUNTERS[id] ?? 'shots'], { n, after: () => {
        each?.();
        kit.sweep('puddles', 'groundShots', 'antibodies');
        if (id === 'spray' && Math.abs(b.x - x) > 0.01) kit.move(b, x);
        // ту же бактерию Холод сразу снова не заморозит
        if (id === 'frost' && b.frozen) {
          kit.s.removeBacterium(b);
          b = target();
        }
      } });
    },
    /** Первые n залпов по мишеням: когда начался (at) и кончился (end) и сколько прочности снял каждый удар; удары ближе gap секунд — один залп. */
    volleys(foes, n, { gap = 0.1, max = 40 } = {}) {
      const out = [];
      const hp = foes.map((b) => b.hp);
      kit.run(max * n, () => {
        const now = kit.s.elapsed;
        const losses = [];
        foes.forEach((b, i) => {
          if (b.hp < hp[i] - 1e-9) losses.push(hp[i] - b.hp);
          hp[i] = b.hp;
        });
        const last = out[out.length - 1];
        if (last && losses.length > 0 && now - last.end < gap) {
          last.losses.push(...losses);
          last.end = now;
        } else if (losses.length > 0) {
          if (out.length === n) return false;
          out.push({ at: now, end: now, losses });
        } else if (out.length === n && now - last.end >= gap) return false;
        return true;
      });
      return out;
    },
    /** Средняя пауза между залпами. */
    between: (volleys) => (volleys.length > 1 ? (volleys[volleys.length - 1].at - volleys[0].at) / (volleys.length - 1) : NaN),
    /** Сколько секунд бактерия простоит на месте: ждёт остановки не дольше wait секунд. */
    still(b, wait = 20) {
      const s = kit.s;
      let sum = 0;
      let travel = b.travel;
      let at = s.elapsed;
      kit.run(wait + 60, () => {
        if (b.travel === travel) sum += s.elapsed - at;
        else if (sum > 0) return false;
        travel = b.travel;
        at = s.elapsed;
        return sum > 0 || s.elapsed < at + wait;
      });
      return sum;
    },
    /** Самая дальняя из мишеней, которую задело: ответ — её расстояние от (x, y). */
    farthest: (foes, x, y) => Math.max(...foes.filter((b) => b.hp < b.maxHp).map((b) => Math.hypot(b.x - x, b.y - y))),
    /** Удар по броне: из урона вычитается броня, но не меньше доли `combat.armorMinShare` от удара. */
    throughArmor(damage, armor) {
      return armor > 0 ? Math.max(damage * h.config.combat.armorMinShare, damage - armor) : damage;
    },
  };

  window.__mech = {
    kit,
    /** Объявить опыт: раздел игры, что проверяется, сам опыт. */
    test: (section, name, body) => tests.push({ section, name, body }),
    list: () => tests.map(({ section, name }) => ({ section, name })),
    /** Провести опыт с номером i: итоги и, если он сорвался, причина. */
    run(i) {
      const { section, name, body } = tests[i];
      rows = [];
      undo = [];
      let error = '';
      seedRandom(`${section}: ${name}`);
      h = window.__pvb.lab();
      try {
        body(kit);
      } catch (e) {
        error = `${e.message} (${String(e.stack).split('\n')[1]?.trim() ?? ''})`;
      } finally {
        for (const back of undo) back();
      }
      return { section, name, rows, error };
    },
  };
})();
