/* global window */
/**
 * Бактерии и боссы: полный портрет каждого вида и каждой фазы каждого босса.
 * Портрет — все свойства сразу: ход, броня, лечение, потомство, влияние на соседей и башни, что его держит, что будет при гибели и у организма. Каждое меряется в бою, даже если у вида его
 * быть не должно: видно и пропавшее свойство, и лишнее (например, доставшееся боссу от вида, на котором он построен). Ожидание — таблицы видов и боссов (`TYPE`, `BOSS`).
 */
(() => {
  const { kit, test } = window.__mech;
  const { c } = kit;
  const X = 1000;
  const Y = 700;
  const HP = 1e7;
  /** Мишень и сосед в опытах — Кокк: своих свойств у него нет. */
  const R = c.types.coccus.radius;
  const who = (kind) => (kind === 'egg' ? 'Яйцо' : kit.name('bacName', kind));

  // ---------------------------------------------------------------- слова портрета: одни и те же для измеренного и для правила

  const n = (x) => kit.show(Math.round(x * 10) / 10);
  const SAY = {
    dash: (mul, every, sec) => `×${n(mul)} раз в ${n(every)} с на ${n(sec)} с`,
    leap: (px, every) => `на ${n(px)} раз в ${n(every)} с`,
    after: (gap, sec, times = 1) => `через ${n(gap)} с на ${n(sec)} с${times > 1 ? `, ${times} подряд` : ''}`,
    births: (count, kind, every) => `${count} × ${who(kind)} раз в ${n(every)} с`,
    crowd: (count, kind) => `${count} × ${who(kind)}`,
    aura: (value, radius) => `${value}, ближе ${n(radius)}`,
    percent: (share) => `${n(share * 100)} % в секунду`,
    film: (every, sec, radius) => `раз в ${n(every)} с на ${n(sec)} с, радиус ${n(radius)}`,
    cloud: (every, radius) => `раз в ${n(every)} с, радиус ${n(radius)}`,
    spit: (towers, every) => `башен ${towers}, раз в ${n(every)} с`,
    latch: (towers, mul, radius) => `башен ${towers}, пауза ×${n(mul)}, ближе ${n(radius)}`,
  };

  // ---------------------------------------------------------------- измерения

  /** Убрать с поля всех, кроме названных; ответ — кого убрали (новорождённые). */
  function alone(k, ...keep) {
    const others = k.s.bacteria.filter((x) => !keep.includes(x));
    for (const x of others) k.s.removeBacterium(x);
    return others;
  }

  /** Измерить так, чтобы босс никого не выпускал: новорождённые заслоняют его от башен и действуют сами (везикулы выключают башни). */
  function childless(k, measure) {
    k.s.releaseFrom = () => {};
    try {
      return measure();
    } finally {
      delete k.s.releaseFrom;
    }
  }

  /** Самая малая скорость за sec секунд, пикселей в секунду: рывки, прыжки и удары сердца в неё не попадают. */
  function slowest(k, b, sec) {
    let low = Infinity;
    let { travel } = b;
    let at = k.s.elapsed;
    k.run(sec, () => {
      low = Math.min(low, (b.travel - travel) / (k.s.elapsed - at));
      travel = b.travel;
      at = k.s.elapsed;
    });
    return low;
  }

  /** Повторяющееся состояние по кадрам: сколько секунд до первого раза и между разами (gap), сколько держится (sec), период начал (every), сколько раз подряд (times). */
  function cycles(frames, on) {
    const spans = [];
    let open = null;
    for (const f of frames) {
      if (on(f) && !open) open = { from: f.t };
      else if (!on(f) && open) {
        spans.push({ ...open, to: f.t });
        open = null;
      }
    }
    if (spans.length === 0) return null;
    // разы через секунду друг от друга — одна цепочка
    const chains = [];
    for (const s of spans) {
      const last = chains[chains.length - 1];
      if (last && s.from - last[last.length - 1].to < 1.2) last.push(s);
      else chains.push([s]);
    }
    const starts = chains.map((x) => x[0].from);
    return {
      gap: starts[0] - frames[0].t,
      sec: spans.reduce((x, s) => x + s.to - s.from, 0) / spans.length,
      every: starts.length > 1 ? (starts[starts.length - 1] - starts[0]) / (starts.length - 1) : NaN,
      times: chains[0].length,
    };
  }

  /** Ход: скорость, рывки, прыжки, невидимость, ныряние, капсула. 41 секунда — два круга самой редкой капсулы. */
  function march(k, mk) {
    const PX = 10;
    k.clear();
    const b = mk({ x: 2800, speed: PX });
    const frames = [];
    let { travel } = b;
    let at = k.s.elapsed;
    k.run(41, () => {
      alone(k, b);
      const step = b.travel - travel;
      const { hp } = b;
      b.drain(1);
      frames.push({ t: k.s.elapsed, step, v: step / (k.s.elapsed - at) / PX, hidden: b.hidden, safe: b.hp === hp });
      travel = b.travel;
      at = k.s.elapsed;
    });
    const jumps = frames.filter((f) => f.step > 60);
    const walk = frames.filter((f) => f.step <= 60);
    const pace = Math.min(...walk.map((f) => f.v));
    const dash = Math.max(...walk.map((f) => f.v));
    const quick = (f) => f.v > pace * 1.1;
    // первый рывок мог начаться до опыта: счёт — с первого спокойного шага
    const fast = dash > pace * 1.1 ? cycles(walk.slice(walk.findIndex((f) => !quick(f))), quick) : null;
    const hide = cycles(frames, (f) => f.hidden);
    const under = frames.some((f) => f.hidden && f.safe);
    const capsule = cycles(frames, (f) => f.safe && !f.hidden);
    return {
      'скорость ×': n(pace),
      рывок: fast && SAY.dash(dash / pace, fast.every, fast.sec),
      прыжок: jumps.length > 1 ? SAY.leap(jumps[0].step - pace * PX * 0.016, (jumps[jumps.length - 1].t - jumps[0].t) / (jumps.length - 1)) : null,
      'не видна': hide && SAY.after(hide.gap, hide.sec),
      'под дорожкой неуязвима': hide && under ? 'да' : null,
      капсула: capsule && SAY.after(capsule.gap, capsule.sec, capsule.times),
    };
  }

  /** Стойкость: броня, поглощённые удары, память на башни. */
  function toughness(k, mk) {
    const fresh = () => {
      k.clear();
      return mk({ x: X, speed: 0 });
    };
    const armor = 1000 - k.strike(fresh(), { damage: 1000 });
    let b = fresh();
    const kinds = ['pill', 'fizz', 'syringe', 'ampule'];
    const zero = Array.from({ length: 12 }, (_, i) => k.strike(b, { tower: kinds[i % 4], damage: 1000 }) === 0);
    const first = zero.indexOf(true) + 1;
    b = fresh();
    const hit = (tower) => k.strike(b, { tower, pierce: true, damage: 1000 }) / 1000;
    const twice = [hit('pill'), hit('pill')];
    const later = [hit('fizz'), hit('pill')];
    const same = first === 0 ? twice[1] / twice[0] : 1; // у поглотителя третий удар пропадает, памяти у него нет
    return {
      броня: armor > 1e-6 ? n(armor) : null,
      'не чувствует ударов': first > 0 ? (zero.every((z, i) => z === ((i + 1) % first === 0)) ? `каждый ${first}-й` : 'не по счёту') : null,
      'второй удар той же башни': same < 0.999 ? `×${kit.show(same)}${later[1] < 0.999 ? ', помнит два вида' : ''}` : null,
    };
  }

  /** Самолечение: сразу, после двух секунд без ударов, под ядом. */
  function healing(k, mk) {
    k.clear();
    const b = mk({ x: X, speed: 0 });
    const rate = (sec) => {
      const { hp } = b;
      const from = k.s.elapsed;
      k.run(sec, () => void alone(k, b));
      return (b.hp - hp) / b.maxHp / (k.s.elapsed - from);
    };
    const now = rate(1);
    k.run(1.5, () => void alone(k, b));
    const calm = rate(1);
    b.poison(1e-6, 60);
    const sick = rate(1);
    const some = (x) => (x > 1e-5 ? SAY.percent(x) : null);
    return { 'лечит себя': some(now), 'лечит себя без ударов': now > 1e-5 ? null : some(calm), 'лечит себя под ядом': some(sick) };
  }

  /** Потомство и кража: кого и как часто рожает; кого выпускает и сколько монет забирает, как только прочность дошла до этой отметки. */
  function offspring(k, mk) {
    k.clear();
    k.s.coins = 1000;
    const b = mk({ x: X, speed: 0 });
    const born = [];
    k.run(27, () => {
      const kids = alone(k, b);
      if (kids.length > 0) born.push({ t: k.s.elapsed, kind: kids[0].kind, count: kids.length });
    });
    const from = k.s.elapsed - 27;
    const sudden = born.filter((x) => x.t < from + 0.1);
    const steady = born.filter((x) => x.t >= from + 0.1);
    const every = steady.length > 1 ? (steady[steady.length - 1].t - steady[0].t) / (steady.length - 1) : NaN;
    const { coins } = k.s;
    k.s.coins = 1000;
    return {
      рожает: steady.length > 0 ? SAY.births(steady[0].count, steady[0].kind, every) : null,
      'выпускает сразу': sudden.length > 0 ? SAY.crowd(sudden[0].count, sudden[0].kind) : null,
      'забирает монет сразу': coins < 1000 ? `${n((1000 - coins) / 10)} %` : null,
    };
  }

  /** Влияние на соседей: лечит, ускоряет, даёт броню — и докуда. Соседи стоят через пиксель от 100 до 260. */
  function neighbours(k, mk) {
    const SLOW = 0.001; // почти стоят: расстояние за опыт не меняется, а ход виден
    k.clear();
    const b = mk({ x: X, speed: SLOW });
    const ring = [];
    for (let d = 100; d <= 260; d++) {
      const f = k.dummy(X, Y + d, { speed: SLOW });
      f.hp = HP / 2;
      ring.push({ d, f });
    }
    const from = k.s.elapsed;
    k.run(0.08);
    const sec = k.s.elapsed - from;
    const far = (hit) => Math.max(0, ...ring.filter(({ f }) => hit(f)).map(({ d }) => d));
    const near = ring[0].f;
    const heal = (near.hp - HP / 2) / HP / sec;
    const haste = near.travel / sec / SLOW;
    const healTo = far((f) => f.hp > HP / 2);
    const hasteTo = far((f) => f.travel / sec / SLOW > 1.01);
    const armor = 1000 - k.strike(near, { damage: 1000 });
    const armorTo = far((f) => k.strike(f, { damage: 1000 }) < 999.999);
    void b;
    return {
      'лечит соседей': heal > 1e-6 ? SAY.aura(SAY.percent(heal), healTo) : null,
      'ускоряет соседей': haste > 1.01 ? SAY.aura(`×${n(haste)}`, hasteTo) : null,
      'броня соседям': armor > 1e-6 ? SAY.aura(n(armor), armorTo) : null,
    };
  }

  /** След: плёнка (как часто, на сколько, какого радиуса) и облака под собой. */
  function trail(k, mk) {
    k.clear();
    const b = mk({ x: X, speed: 0 });
    const made = [];
    let films = k.s.filmsMade;
    let first = null;
    let life = NaN;
    let gone = false;
    k.run(24, () => {
      alone(k, b);
      if (k.s.filmsMade > films) made.push(k.s.elapsed);
      films = k.s.filmsMade;
      if (!first && made.length > 0) [first] = k.s.films;
      else if (first && !gone && !k.s.films.includes(first)) {
        gone = true;
        life = k.s.elapsed - made[0];
      }
    });
    if (made.length === 0) return { плёнка: null };
    let radius = 0;
    const film = k.s.films[k.s.films.length - 1];
    if (film) for (let d = 1; d < 300; d++) if (film.covers(film.x + d, film.y)) radius = d;
    return { плёнка: SAY.film((made[made.length - 1] - made[0]) / (made.length - 1), life, radius) };
  }

  /** Вредит башням: выключает, плюёт, присасывается, пускает облака. Четыре Таблетки стоят вокруг в 100 пикселях; границы радиусов — отдельной парой башен у предела `limit`. */
  function sabotage(k, mk, limits) {
    const watch = (places, sec) => {
      k.clear();
      const b = mk({ x: X, speed: 0 });
      const towers = places.map(([dx, dy]) => k.tower('pill', X + dx, Y + dy));
      const shots = towers.map(() => []);
      k.watch('fire', (t) => shots[towers.indexOf(t)]?.push(k.s.elapsed));
      const frames = [];
      const spits = [];
      const clouds = [];
      let slimed = 0;
      let spat = k.s.spitsMade;
      let puffs = k.s.cloudsMade;
      k.run(sec, () => {
        alone(k, b);
        if (k.s.spitsMade > spat) spits.push(k.s.elapsed);
        spat = k.s.spitsMade;
        if (k.s.cloudsMade > puffs) clouds.push({ t: k.s.elapsed, cloud: k.s.clouds[k.s.clouds.length - 1] });
        puffs = k.s.cloudsMade;
        if (spits.length === 1) slimed = towers.filter((t) => t.slimed).length;
        frames.push({ t: k.s.elapsed, off: towers.map((t) => t.isDisabled) });
      });
      // самая короткая пауза каждой башни: выключения и облака её только удлиняют
      const pauses = shots.map((at) => Math.min(Infinity, ...at.slice(1).map((t, i) => t - at[i])));
      return { b, towers, frames, spits, slimed, clouds, pauses };
    };
    const around = [[-100, 0], [100, 0], [0, -100], [0, 100]];
    const all = watch(around, 14);
    const off = cycles(all.frames, (f) => f.off.every(Boolean));
    const usual = c.towers.pill.cooldownMs / 1000;
    const slow = all.pauses.map((p) => p / usual).filter((p) => p > 1.1);
    const own = all.clouds.filter(({ cloud }) => cloud.x === all.b.x && cloud.y === all.b.y);
    const below = all.clouds.filter(({ cloud }) => all.towers.some((t) => cloud.x === t.x && cloud.y === t.y));
    const cloudText = (list) => {
      let radius = 0;
      for (let d = 1; d < 400; d++) if (list[0].cloud.covers(list[0].cloud.x + d, list[0].cloud.y)) radius = d;
      return SAY.cloud(list.length > 1 ? list[1].t - list[0].t : NaN, radius);
    };
    /** Предел радиуса: на пиксель ближе действует, на пиксель дальше — нет. */
    const edge = (limit, acts) => {
      if (!limit) return NaN;
      const { towers, frames, pauses } = watch([[0, limit - 1], [0, -limit - 1]], 8);
      const got = towers.map((_, i) => acts(frames, pauses, i));
      return got[0] && !got[1] ? limit : NaN;
    };
    return {
      'выключает башни': off && SAY.aura(Number.isFinite(off.every) ? SAY.after(off.gap, off.sec) : `на ${n(off.sec)} с один раз`, edge(limits.disable, (frames, _, i) => frames.some((f) => f.off[i]))),
      плюёт: all.spits.length > 1 ? SAY.spit(all.slimed, (all.spits[all.spits.length - 1] - all.spits[0]) / (all.spits.length - 1)) : null,
      присасывается: slow.length > 0 ? SAY.latch(slow.length, slow[0], edge(limits.latch, (_, pauses, i) => pauses[i] / usual > 1.1)) : null,
      'облако под собой': own.length > 0 ? cloudText(own) : null,
      'облако под башней': below.length > 0 ? cloudText(below) : null,
    };
  }

  /** Лужа Сиропа без башни. */
  function pour(k) {
    k.clear();
    k.tower('syrup');
    const bait = k.dummy(X + 100, Y);
    k.until(() => k.s.puddles.length > 0, 3);
    k.s.removeBacterium(bait);
    k.sweep('towers');
    return k.s.puddles[0];
  }

  /** Что с ней делают лужа, лёд, ловушка, отброс, антитело и тяга; стирает ли лужи и ловушки. */
  function control(k, mk, limits) {
    const PX = 10;
    k.clear();
    const dry = slowest(k, mk({ x: 2000, speed: PX }), 1.2);
    let p = pour(k);
    let b = mk({ x: p.x, speed: PX });
    const wet = slowest(k, b, 1.2) / dry;
    /** Стёрта ли лужа, когда бактерия стоит в dist пикселях от её края. */
    const erased = (dist) => {
      p = pour(k);
      mk({ x: p.x + p.radius + dist, speed: 0 });
      k.run(0.05);
      return k.s.puddles.length === 0;
    };
    const erases = erased(-p.radius);
    const eraseTo = erases && limits.erase !== undefined && erased(limits.erase - 1) && !erased(limits.erase + 1) ? limits.erase : NaN;
    /** Освобождает ли приклеенную соседку в dist пикселях. */
    const frees = (dist) => {
      k.clear();
      k.tower('patch');
      const stuck = k.dummy(X, Y + 60);
      k.until(() => stuck.trapped, 1);
      k.sweep('towers');
      mk({ x: X, y: Y + 60 + dist, speed: 0 });
      k.run(0.05);
      return !stuck.trapped;
    };
    /** Бактерия идёт к башне; ждём, пока башня подействует (Везикула и её боссы сперва выключают башню на 3 с). */
    const under = (id, acts, speed = PX) => {
      k.clear();
      b = mk({ x: X + 60, speed });
      k.tower(id);
      return k.until(() => acts(b), 5) < Infinity;
    };
    const stands = (t) => k.speed(t, 0.05) === 0;
    const ice = under('frost', (t) => t.frozen && stands(t));
    const trap = under('patch', (t) => t.trapped && stands(t));
    under('spray', (t) => t.x > X + 61, 0);
    const knock = b.x - X - 60;
    const met = under('serum', (t) => t.held || t.hp <= 0);
    const eaten = met && b.hp <= 0;
    k.sweep('antibodies', 'towers');
    const hold = met && !eaten ? k.until(() => !b.held, 10) : 0;
    const pull = under('sorbent', (t) => t.held);
    return {
      'в луже ×': wet < 0.99 ? n(wet) : null,
      'стирает лужи': erases ? SAY.aura('да', eraseTo) : null,
      'освобождает из ловушки': frees(limits.free ? limits.free - 1 : 40) ? SAY.aura('да', !limits.free || frees(limits.free + 1) ? NaN : limits.free) : null,
      мёрзнет: ice ? 'да' : null,
      липнет: trap ? 'да' : null,
      'Спрей сдвигает на': n(knock),
      антитело: eaten ? 'съедает' : hold > 0 ? `держит ${kit.show(Math.round(hold * 20) / 20)} с` : null,
      'Сорбент стягивает': pull ? 'да' : null,
    };
  }

  /** Гибель: награда, потомство, облако, толчок соседей, капсула ДНК. И что с ней делает чужая гибель (крепнет) и касание (вбирает). */
  function death(k, mk, limits) {
    k.clear();
    let b = mk({ x: X, speed: 0, reward: 7 });
    k.run(0.05, () => void alone(k, b));
    const push = limits.push ?? 90;
    const near = k.dummy(X, Y + push - 1);
    const far = k.dummy(X, Y - push - 1);
    const money = k.s.coins + k.s.rewardPool;
    const dna = k.s.capsuleDna;
    const old = new Set(k.s.bacteria);
    k.s.clouds = [];
    k.s.killBacterium(b);
    const paid = k.s.coins + k.s.rewardPool - money;
    const kids = k.s.bacteria.filter((o) => !old.has(o));
    const [cloud] = k.s.clouds;
    let radius = 0;
    let life = NaN;
    if (cloud) {
      for (let d = 1; d < 400; d++) if (cloud.covers(cloud.x + d, cloud.y)) radius = d;
      const from = k.s.elapsed;
      k.until(() => !k.s.clouds.includes(cloud), 20);
      life = k.s.elapsed - from;
    }
    const pushed = near.travel;
    const pushedFar = far.travel;

    // чужая гибель: на расстоянии d — во сколько раз выросла прочность, после n гибелей
    const fed = (d, deaths) => {
      k.clear();
      b = mk({ x: X, speed: 0 });
      const { maxHp } = b;
      for (let i = 0; i < deaths; i++) k.s.killBacterium(k.dummy(X, Y + d, { hp: 1 }));
      return b.maxHp / maxHp;
    };
    const grow = fed(100, 1);
    const wide = limits.feed ? fed(limits.feed - 1, 1) > 1 && fed(limits.feed + 1, 1) === 1 : fed(900, 1) > 1;

    // касание: обычная бактерия и мини-босс
    const eats = (other) => {
      k.clear();
      b = mk({ x: X, speed: 0 });
      const { hp } = b;
      const food = k.spawn(other.kind, { x: X, y: Y + 5, hp: 1000, speed: 0, ...other });
      k.run(0.05);
      return !k.s.bacteria.includes(food) && Math.abs(b.hp - hp - 1000) < 1;
    };
    return {
      'монет за неё': n(paid),
      'при гибели выпускает': kids.length > 0 ? SAY.crowd(kids.length, kids[0].kind) : null,
      'при гибели облако': cloud ? `радиус ${n(radius)}, на ${n(life)} с` : null,
      'при гибели толкает': pushed > 0.01 ? SAY.aura(`на ${n(pushed)}`, pushedFar > 0.01 ? NaN : push) : null,
      'капсула ДНК': k.s.capsuleDna > dna ? String(k.s.capsuleDna - dna) : null,
      'крепнет от гибелей': grow > 1.0001 ? `на ${n((grow - 1) * 100)} %, не больше ×${n(fed(100, 60))}, ${limits.feed ? `ближе ${wide ? limits.feed : NaN}` : wide ? 'на всём поле' : 'только рядом'}` : null,
      вбирает: eats({ kind: 'coccus' }) ? (eats({ boss: 'lump' }) ? 'всех' : 'обычных бактерий') : null,
    };
  }

  /** У организма: сколько жизней и монет отнимает одна (доходят четыре: четверти жизни складываются в целую). */
  function arrival(k, mk) {
    k.clear();
    const four = [0, 1, 2, 3].map((i) => mk({ x: 420 + i * 5, y: Y + i * 400, speed: 400 }));
    k.frame();
    Object.assign(k.s, { lives: 100, lifePool: 0, coins: 1000 });
    k.run(2, () => void alone(k, ...four));
    const { lives, coins } = k.s;
    Object.assign(k.s, { lives: c.lives.start, coins: 1000 });
    return {
      'отнимает жизней': kit.show((100 - lives) / 4),
      'уносит монет': coins < 1000 ? `${n((1 - (coins / 1000) ** 0.25) * 100)} %` : null,
    };
  }

  /** Полный портрет существа: mk(настройки) ставит его на поле. */
  function portrait(k, mk, limits) {
    return {
      ...childless(k, () => ({ ...march(k, mk), ...toughness(k, mk), ...healing(k, mk), ...neighbours(k, mk), ...trail(k, mk), ...sabotage(k, mk, limits), ...control(k, mk, limits) })),
      ...offspring(k, mk), ...death(k, mk, limits), ...(limits.final ? {} : arrival(k, mk)),
    };
  }

  /** Сверка портретов: в итоге — всё, чем существо отличается от «ничего особенного», и что не сошлось с правилом. */
  function compare(k, what, got, want) {
    const plain = { 'скорость ×': '1', 'в луже ×': '0,4', мёрзнет: 'да', липнет: 'да', 'Спрей сдвигает на': '60', антитело: 'держит 1,5 с', 'Сорбент стягивает': 'да', 'монет за неё': '7', 'отнимает жизней': '1' };
    const names = [...new Set([...Object.keys(got), ...Object.keys(want)])];
    const values = {};
    for (const name of names) {
      if (got[name] === undefined && want[name] === undefined) continue;
      const [g, w] = [got[name] ?? 'нет', want[name] ?? 'нет'];
      if (g !== w || g !== (plain[name] ?? 'нет')) values[name] = [g, w];
    }
    if (Object.keys(values).length === 0) values['особых свойств'] = ['нет', 'нет'];
    k.all(what, values);
  }

  // ---------------------------------------------------------------- правило: таблица видов

  const small = c.antibody.smallKinds;
  const trapSec = c.towers.serum.trapSec;

  /** Общее для видов и боссов: что достаётся от вида. */
  const held = (T) => ({
    'в луже ×': T.slowImmune ? null : '0,4',
    мёрзнет: T.freezeImmune ? null : 'да',
    липнет: T.trapImmune ? null : 'да',
    прыжок: T.leapEverySec > 0 ? SAY.leap(T.leapPx, T.leapEverySec) : null,
    'выключает башни': T.disableSec > 0 ? SAY.aura(`на ${n(T.disableSec)} с один раз`, T.disableRadius) : null,
    'при гибели облако': T.cloudRadius > 0 ? `радиус ${n(T.cloudRadius)}, на ${n(T.cloudSec)} с` : null,
    'монет за неё': '7',
  });

  function typeRule(kind) {
    const T = c.types[kind];
    const dives = kind === 'diver';
    return {
      ...held(T),
      'скорость ×': '1',
      рывок: T.dashEverySec > 0 ? SAY.dash(T.dashFactor, T.dashEverySec, T.dashSec) : null,
      'не видна': dives ? SAY.after(c.dive.everySec, c.dive.sec) : null,
      'под дорожкой неуязвима': dives ? 'да' : null,
      броня: T.armor > 0 ? n(T.armor) : null,
      'не чувствует ударов': T.absorbEvery > 0 ? `каждый ${T.absorbEvery}-й` : null,
      'второй удар той же башни': T.memoryMul > 0 ? `×${kit.show(T.memoryMul)}` : null,
      'лечит себя': T.regenShare > 0 ? SAY.percent(T.regenShare) : null,
      рожает: T.brewEverySec > 0 ? SAY.births(T.brewCount, 'swarm', T.brewEverySec) : kind === 'nester' ? SAY.births(1, 'egg', c.eggRules.everySec) : null,
      'лечит соседей': T.healRadius > 0 ? SAY.aura(SAY.percent(T.healShare), T.healRadius) : null,
      'ускоряет соседей': T.hasteRadius > 0 ? SAY.aura(`×${n(T.hasteFactor)}`, T.hasteRadius) : null,
      'броня соседям': kind === 'shielder' ? SAY.aura(n(c.shieldRules.armorAdd), c.shieldRules.radiusPx) : null,
      плёнка: T.filmEverySec > 0 ? SAY.film(T.filmEverySec, T.filmSec, T.filmRadius) : null,
      плюёт: kind === 'spitter' ? SAY.spit(1, c.spit.everySec) : null,
      присасывается: T.latchRadius > 0 ? SAY.latch(1, T.latchMul, T.latchRadius) : null,
      'стирает лужи': kind === 'ram' ? SAY.aura('да', T.radius * 0.35) : null,
      'Спрей сдвигает на': n(c.towers.spray.knockPx),
      антитело: small.includes(kind) ? 'съедает' : `держит ${kit.show(trapSec)} с`,
      'Сорбент стягивает': 'да',
      'при гибели выпускает': T.splitCount > 0 ? SAY.crowd(T.splitCount, 'coccus') : null,
      'при гибели толкает': kind === 'popper' ? SAY.aura(`на ${n(c.popperRules.pushPx)}`, c.popperRules.radiusPx) : null,
      'капсула ДНК': kind === 'carrier' ? String(c.carrierRules.capsuleDna) : null,
      'крепнет от гибелей': kind === 'scavenger' ? `на ${n(c.feastRules.share * 100)} %, не больше ×${n(c.feastRules.maxMul)}, ближе ${c.feastRules.radiusPx}` : null,
      'отнимает жизней': kit.show(T.lifeDamage),
      'уносит монет': kind === 'thief' ? `${n(c.thiefRules.stealShare * 100)} %` : null,
    };
  }

  const typeLimits = (kind) => ({
    disable: c.types[kind].disableRadius,
    latch: c.types[kind].latchRadius,
    erase: kind === 'ram' ? c.types.ram.radius * 0.35 : undefined,
    push: c.popperRules.radiusPx,
    feed: c.feastRules.radiusPx,
  });

  for (const kind of Object.keys(c.types).filter((id) => id !== 'egg')) {
    test('бактерии', who(kind), (k) => {
      k.start({ level: 15 });
      const mk = (opts) => {
        const b = k.spawn(kind, { hp: HP, ward: null, y: Y, ...opts });
        if (c.types[kind].regenShare > 0) b.hp = HP / 2;
        return b;
      };
      compare(k, 'портрет', portrait(k, mk, typeLimits(kind)), typeRule(kind));
    });
  }

  // ---------------------------------------------------------------- правило: таблица боссов

  /** Отрезки прочности босса, на которых он ведёт себя по-разному: пороги фаз, выпуска и кражи. */
  function stages(B) {
    const cuts = [...new Set([...(B.phases ?? []).map((p) => p.below), B.burstAt, B.stealAt].filter(Boolean))].sort((a, b) => b - a);
    return [1, ...cuts].map((top, i, all) => {
      const share = (top + (all[i + 1] ?? 0)) / 2;
      const phase = (B.phases ?? []).filter((p) => share <= p.below).length;
      return { share, phase, title: i === 0 ? 'полная прочность' : `ниже ${n(top * 100)} %` };
    });
  }

  function bossRule(B, { share, phase }) {
    const T = c.types[B.base];
    const P = phase > 0 ? B.phases[phase - 1] : {};
    const now = (key, other = 0) => P[key] ?? B[key] ?? other;
    const final = B.lifeDamage < 0;
    const armor = now('armor');
    const absorb = now('absorbEvery', T.absorbEvery);
    const memory = B.memoryMul ?? T.memoryMul;
    const regen = now('regenShare');
    const spawn = now('spawnCount') > 0 && now('spawnEverySec') > 0;
    const spits = now('spitTargets');
    const spitEvery = now('spitEverySec', spits > 0 ? c.spit.everySec : 0);
    const haste = now('hasteRadius', T.hasteRadius);
    const shield = now('shieldAdd');
    const film = now('filmEverySec', T.filmEverySec);
    const latch = now('latchTargets', T.latchRadius > 0 ? 1 : 0);
    // невидимость: если она задана в фазах, действует только там
    const phased = (B.phases ?? []).some((p) => p.hideEverySec !== undefined);
    const hideEvery = phased ? P.hideEverySec ?? 0 : B.hideEverySec ?? 0;
    const hideSec = phased ? P.hideSec ?? 0 : B.hideSec ?? 0;
    const capsule = now('capsuleEverySec');
    const dashEvery = B.dashEverySec ?? T.dashEverySec;
    const pulse = Math.min(...[B.pulseEverySec, P.pulseEverySec].filter(Boolean), Infinity);
    const quake = now('quakeEverySec');
    const erase = B.eraseRadius;
    const feeds = B.feedShare > 0 && phase === 0;
    const base = held(T);
    return {
      ...base,
      'скорость ×': n((P.speedMul ?? 1) * (B.stealAt && share <= B.stealAt ? B.stealSpeedMul : 1)),
      рывок: pulse < Infinity ? SAY.dash(c.pulseRules.speedMul, pulse, c.pulseRules.sec) : dashEvery > 0 ? SAY.dash(B.dashFactor ?? T.dashFactor, dashEvery, B.dashSec ?? T.dashSec) : null,
      'не видна': hideEvery > 0 ? SAY.after(hideEvery, hideSec) : null,
      'под дорожкой неуязвима': hideEvery > 0 && B.dive ? 'да' : null,
      капсула: capsule > 0 ? SAY.after(capsule, now('capsuleSec'), B.capsuleChain ?? 1) : null,
      броня: armor > 0 ? n(armor) : null,
      'не чувствует ударов': absorb > 0 ? `каждый ${absorb}-й` : null,
      'второй удар той же башни': memory > 0 ? `×${kit.show(memory)}${now('memoryKinds', 1) > 1 ? ', помнит два вида' : ''}` : null,
      'лечит себя': regen > 0 ? SAY.percent(regen) : null,
      'лечит себя без ударов': B.calmRegenShare > 0 ? SAY.percent(B.calmRegenShare) : null,
      'лечит себя под ядом': regen > 0 && B.poisonHealMul > 0 ? SAY.percent(regen * B.poisonHealMul) : null,
      рожает: spawn ? SAY.births(now('spawnCount'), now('spawnKind'), now('spawnEverySec')) : B.eggCount > 0 ? SAY.births(B.eggCount, 'egg', c.eggRules.everySec) : null,
      'выпускает сразу': B.burstAt && share <= B.burstAt ? SAY.crowd(B.burstCount, B.burstKind) : null,
      'забирает монет сразу': B.stealAt && share <= B.stealAt ? `${n(B.stealShare * 100)} %` : B.phaseStealShare && phase > 0 ? `${n(B.phaseStealShare * 100)} %` : null,
      'ускоряет соседей': haste > 0 ? SAY.aura(`×${n(now('hasteFactor', T.hasteFactor))}`, haste) : null,
      'броня соседям': shield > 0 ? SAY.aura(n(shield), c.shieldRules.radiusPx) : null,
      плёнка: film > 0 ? SAY.film(film, now('filmSec', T.filmSec), now('filmRadius', T.filmRadius)) : null,
      'выключает башни': quake > 0 ? SAY.aura(SAY.after(quake, B.quakeSec), B.quakeRadius) : base['выключает башни'],
      плюёт: spits > 0 && spitEvery > 0 ? SAY.spit(spits, spitEvery) : null,
      присасывается: latch > 0 ? SAY.latch(latch, B.latchMul ?? T.latchMul, B.latchRadius ?? T.latchRadius) : null,
      'облако под собой': B.cloudEverySec > 0 ? SAY.cloud(B.cloudEverySec, c.types.toxin.cloudRadius * (B.cloudRadiusMul ?? 1)) : null,
      'облако под башней': now('towerCloudEverySec') > 0 ? SAY.cloud(now('towerCloudEverySec'), c.types.toxin.cloudRadius * (B.cloudRadiusMul ?? 1)) : null,
      'в луже ×': T.slowImmune ? null : n(Math.max(0.4, B.slowFloor ?? 0)),
      'стирает лужи': erase > 0 ? SAY.aura('да', erase) : null,
      'освобождает из ловушки': B.freeTraps ? SAY.aura('да', erase) : null,
      'Спрей сдвигает на': n(c.towers.spray.knockPx * c.spray.bossKnockMul),
      антитело: `держит ${kit.show(trapSec * c.antibody.bossHoldMul)} с`,
      'при гибели выпускает': B.burstOnDeath || (B.burstAt && share > B.burstAt) ? SAY.crowd(B.burstCount * (B.burstOnDeath && share > B.burstAt ? 2 : 1), B.burstKind) : null,
      'при гибели толкает': B.pushPx > 0 ? SAY.aura(`на ${n(B.pushPx)}`, B.pushRadius) : null,
      'капсула ДНК': B.base === 'carrier' ? String(c.carrierRules.capsuleDna * (B.capsuleDnaMul ?? 1)) : null,
      'крепнет от гибелей': feeds ? `на ${n(B.feedShare * 100)} %, не больше ×${n(B.feedMaxMul)}, на всём поле` : null,
      вбирает: now('engulf', false) ? (B.engulfMiniBosses ? 'всех' : 'обычных бактерий') : null,
      'отнимает жизней': final ? undefined : kit.show(B.lifeDamage),
    };
  }

  const bossLimits = (B) => ({
    disable: B.quakeRadius ?? c.types[B.base].disableRadius,
    latch: B.latchRadius ?? c.types[B.base].latchRadius,
    erase: B.eraseRadius,
    free: B.freeTraps ? B.eraseRadius : 0,
    push: B.pushRadius ?? c.popperRules.radiusPx,
    feed: B.feedRadius ?? 0,
    final: B.lifeDamage < 0,
  });

  /** Портрет босса на каждом отрезке прочности; tune — отличия усиленного. */
  function bossTest(title, id, tune = {}) {
    test('боссы', title, (k) => {
      k.start({ level: 15 });
      const B = { ...c.bosses[id], ...tune };
      for (const stage of stages(B)) {
        const mk = (opts) => {
          const b = k.spawn(null, { boss: id, tune, hp: HP, ward: null, y: Y, ...opts });
          b.hp = HP * stage.share;
          return b;
        };
        compare(k, stage.title, portrait(k, mk, bossLimits(B)), bossRule(B, stage));
      }
    });
  }

  for (const id of Object.keys(c.bosses)) bossTest(kit.name('boss', id), id);
  c.levels.specs.forEach(({ plan }, i) => {
    for (const { boss, bossTune } of plan.waves) {
      const { hp, ...extra } = bossTune ?? {};
      void hp;
      if (boss && Object.keys(extra).length > 0) bossTest(`${kit.name('boss', boss)} на уровне ${i + 1}`, boss, extra);
    }
  });
})();
