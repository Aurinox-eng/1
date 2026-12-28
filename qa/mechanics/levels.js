/* global window */
/**
 * Все тридцать уровней: дорожки и предметы карты, состав, длина и прочность волн, особые условия.
 * Опыты идут на настоящих картах: бактерии проходят все ветки, башня ставится в каждую клетку, налёт и пробки разбиваются выстрелами. Условие уровня меряется целиком:
 * опыт снимает все величины партии с условием и без него, и отличаться должно только то, что названо в условии.
 */
(() => {
  const { kit, test } = window.__mech;
  const { c } = kit;
  const MAPS = 'карты уровней';
  const WAVES = 'волны уровней';
  const RULES = 'условия уровней';
  const X = 1000;
  const Y = 700;
  const PLANS = c.levels.specs.map((spec) => spec.plan);
  const LEVELS = PLANS.map((_, i) => i + 1);
  const KINDS = Object.keys(c.types);
  const TOWERS = Object.keys(c.towers);
  /** Башни, которые ранят: ударом, ядом или ловушкой. */
  const HURTING = TOWERS.filter((id) => c.towers[id].damage > 0 || c.towers[id].dotPerSec > 0 || c.towers[id].trapDps > 0);
  /** Все виды бактерий уже встречались: пауза перед волной обычная. */
  const MET = { seen: KINDS.map((kind) => `b:${kind}`) };
  const tower = (id) => kit.name('tower', id);
  const boss = (id) => kit.name('boss', id);
  const who = (kind) => kit.name('bacName', kind);
  const names = (ids) => ids.map(tower).join(', ') || 'никакие';
  const key = (cell) => cell.join();
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /** Направление луча Шприца: 0 — вправо, 4 — вниз; у остальных башен его нет. */
  const facing = (id, aim = 0) => ({ aim: id === 'syringe' ? aim : undefined });

  // ---------------------------------------------------------------- карта

  /** Органы: сколько входов на каждом уровне и что есть на карте. */
  const ORGANS = [
    [{ 1: 2 }, ''],
    [{ 2: 2 }, ''],
    [{ 3: 1, 4: 2 }, 'зубы, налёт'],
    [{ 5: 1, 6: 2 }, 'хрящ, пробки 2, капсулы 1'],
    [{ 7: 1, 8: 2 }, 'рубцы, темнота'],
    [{ 9: 2, 10: 3 }, 'течение'],
    [{ 11: 1, 12: 2 }, 'кислота, комок'],
    [{ 13: 1, 14: 2 }, 'ворсинки, налёт'],
    [{ 15: 1, 16: 2 }, 'камни, течение'],
    [{ 17: 1, 18: 2 }, 'перегородки, темнота'],
    [{ 19: 1, 20: 2 }, 'пробки 1, капсулы 1, желчь'],
    [{ 21: 1 }, 'течение, эритроциты'],
    [{ 22: 2 }, 'тромб, течение, эритроциты'],
    [{ 23: 1, 24: 2 }, 'лимфоузел, капсулы 1, темнота'],
    [{ 25: 1, 26: 2 }, 'кости, хрящ'],
    [{ 27: 1, 28: 2 }, 'течение, клапан'],
    [{ 29: 1, 30: 2 }, 'извилины, темнота, эритроциты'],
  ];

  test(MAPS, 'Входы, предметы и зоны', (k) => {
    /** Что лежит на поле начатой партии. */
    const items = () => {
      const { map, s } = k;
      const { spec } = map;
      const plugs = s.plugs.filter((p) => !p.thrombus && !p.lymph).length;
      const capsules = s.plugs.filter((p) => p.capsule).length;
      return [
        map.teeth.size > 0 && (spec.villi ? 'ворсинки' : spec.bones ? 'кости' : spec.gyri ? 'извилины' : 'зубы'),
        spec.cartilage?.length > 0 && 'хрящ',
        map.scars.size > 0 && 'рубцы',
        map.septa.size > 0 && 'перегородки',
        s.plaques.some((p) => !p.stone) && 'налёт',
        s.plaques.some((p) => p.stone) && 'камни',
        plugs > 0 && `пробки ${plugs}`,
        s.plugs.some((p) => p.lymph) && 'лимфоузел',
        s.plugs.some((p) => p.thrombus) && 'тромб',
        capsules > 0 && `капсулы ${capsules}`,
        map.dark.size > 0 && 'темнота',
        map.flowEdges.size > 0 && 'течение',
        map.acidEdges.size > 0 && (spec.bile ? 'желчь' : 'кислота'),
        spec.bolus && 'комок',
        spec.rbc && 'эритроциты',
        map.valveEdges.length > 0 && 'клапан',
      ].filter(Boolean).join(', ');
    };
    for (const [levels, has] of ORGANS) {
      for (const [level, entrances] of Object.entries(levels)) {
        k.start({ level: Number(level) });
        k.same(`уровень ${level}`, `входов ${k.map.entrances.length}: ${items() || 'предметов нет'}`, `входов ${entrances}: ${has || 'предметов нет'}`);
      }
    }
  });

  /** Пустить n бактерий от входов до организма: сколько дошло и сколько прошло по каждому ребру карты. */
  function walk(k, n) {
    const { s } = k;
    const { edges, entrances } = k.map;
    const visits = new Map(edges.map((e) => [e.id, 0]));
    const last = new Map();
    const { leaked } = s;
    s.lives = 1e9;
    for (let i = 0; i < n; i++) k.spawn('coccus', { edge: entrances[i % entrances.length], hp: 1, speed: 900 });
    k.run(60, () => {
      for (const b of s.bacteria) {
        if (last.get(b.id) === b.edge.id) continue;
        last.set(b.id, b.edge.id);
        visits.set(b.edge.id, visits.get(b.edge.id) + 1);
      }
      return s.bacteria.length > 0;
    });
    return { arrived: s.leaked - leaked, visits };
  }

  /** Ветки, до которых можно дойти от входов по открытым. */
  function reachable({ edges, closed, entrances }) {
    const open = edges.filter((e) => !closed.has(e.id));
    const ways = new Set(open.filter((e) => entrances.some((x) => x.id === e.id)));
    for (const way of ways) for (const e of open) if (e.from === way.to) ways.add(e);
    return [...ways];
  }

  /** Равны ли шансы веток: наибольшее отклонение от поровну по всем развилкам, в стандартных отклонениях случайного выбора. */
  function bias(k, visits) {
    const { edges, closed } = k.map;
    let worst = 0;
    for (const node of new Set(edges.map((e) => e.from))) {
      const ways = edges.filter((e) => e.from === node && !closed.has(e.id));
      if (ways.length < 2) continue;
      const total = ways.reduce((sum, e) => sum + visits.get(e.id), 0);
      const p = 1 / ways.length;
      for (const e of ways) worst = Math.max(worst, Math.abs(visits.get(e.id) - total * p) / Math.sqrt(total * p * (1 - p)));
    }
    return worst;
  }

  test(MAPS, 'Бактерии проходят все открытые ветки и доходят до организма', (k) => {
    const n = 240;
    for (const level of LEVELS) {
      k.start({ level, cond: null });
      const open = reachable(k.map);
      const { arrived, visits } = walk(k, n);
      const used = [...visits].filter(([, count]) => count > 0).map(([id]) => id);
      k.all(`уровень ${level}`, {
        дошло: [arrived, n],
        'открытых веток пройдено': [open.filter((e) => used.includes(e.id)).length, open.length],
        остальных: [used.filter((id) => !open.some((e) => e.id === id)).length, 0],
        'неравенство выбора, σ': [Math.min(bias(k, visits), 4.5), 0, 0, 4.4],
      });
    }
  });

  test(MAPS, 'Вход бактерии: шансы равны', (k) => {
    for (const level of [2, 10]) {
      k.start({ level, cond: null });
      const { entrances } = k.map;
      const n = 300;
      for (let i = 0; i < n; i++) k.s.spawnBacterium({ kind: 'coccus', edge: null, gapSec: 0, reward: 0 });
      const share = n / entrances.length;
      k.all(`уровень ${level}: из ${n} вышло`, Object.fromEntries(entrances.map((e, i) => [`входом ${i + 1}`, [k.s.bacteria.filter((b) => b.edge.id === e.id).length, share, 0, 4 * Math.sqrt(share * (1 - 1 / entrances.length))]])));
    }
  });

  test(MAPS, 'Где можно строить', (k) => {
    const { tile, pathWidth, buildMaxDistPx } = c.map;
    for (const level of LEVELS) {
      k.start({ level });
      k.h.setCondition(null);
      k.mute('deny');
      const { s, map } = k;
      const { spec, edges } = map;
      const solid = new Set([
        ...(spec.teeth ?? []), ...(spec.cartilage ?? []), ...(spec.scars ?? []),
        ...[spec.septa, spec.bones, spec.gyri, spec.plaque].flatMap((list) => (list ?? []).flatMap((p) => p.cells)),
      ].map(key));
      const plugged = (e) => (spec.plugs ?? []).some(({ edge }) => edge[0] === e.from && edge[1] === e.to);
      const near = (at, list) => Math.min(...list.map((e) => Math.min(...e.pts.map((p) => far(p, at)))));
      const free = edges.filter((e) => !plugged(e));
      s.coins = 1e9;
      let may = 0;
      const wrong = [];
      for (let col = 0; col < spec.cols; col++) {
        for (let row = 0; row < spec.rows; row++) {
          const at = k.h.tileCenter(col, row);
          const ok = near(at, edges) >= pathWidth / 2 + 0.55 * tile && near(at, free) <= buildMaxDistPx && !solid.has(`${col},${row}`);
          const built = s.towers.length;
          s.tryPlace('pill', col, row);
          if (ok) may++;
          if (s.towers.length > built !== ok) wrong.push(`${col}:${row}`);
        }
      }
      k.same(`уровень ${level}: свободных клеток ${may}, расхождений с правилом`, wrong.length ? `${wrong.length} (${wrong.slice(0, 5).join(' ')})` : 'нет', 'нет');
    }
  });

  test(MAPS, 'Что останавливает луч Шприца и свет Лампы', (k) => {
    const SOLID = [
      [3, 'teeth', 'зуб', true], [13, 'teeth', 'ворсинка', true], [25, 'bones', 'кость', true], [29, 'gyri', 'извилина', true],
      [5, 'cartilage', 'хрящ', false], [7, 'scars', 'рубец', false], [17, 'septa', 'перегородка', false],
    ];
    for (const [level, field, name, stops] of SOLID) {
      k.start({ level, cond: null });
      const list = k.map.spec[field].map((item) => item.cells ?? [item]);
      // предмет, рядом с которым других нет: на пути выстрела он один
      const cells = list.find((own) => list.every((other) => other === own || other.every(([a, b]) => own.every(([x, y]) => Math.hypot(a - x, b - y) >= 3)))) ?? list[0];
      const at = k.h.tileCenter(...cells[Math.floor(cells.length / 2)]);
      // выстрел идёт поперёк предмета: через длинный — сверху вниз, через одну клетку — слева направо
      const down = cells.length > 1 && cells[0][1] === cells[1][1];
      const spot = (d) => (down ? [at.x, at.y + d] : [at.x + d, at.y]);
      const wounds = (d) => names(HURTING.filter((id) => {
        k.clear();
        const b = k.dummy(...spot(d));
        k.tower(id, ...spot(-75), facing(id, down ? 4 : 0));
        k.run(6);
        return b.hp < b.maxHp;
      }));
      k.same(`${name}: бактерию за ним ранят`, wounds(75), names(HURTING.filter((id) => !stops || (id !== 'syringe' && id !== 'lamp'))));
      k.same(`${name}: бактерию перед ним ранят`, wounds(-40), names(HURTING));
    }
  });

  // ---------------------------------------------------------------- налёт, камни, пробки

  test(MAPS, 'Налёт, камень, пробка, лимфоузел: какие башни их бьют', (k) => {
    k.start({ level: 15, cond: null });
    const { s } = k;
    const stone = s.plaques[0];
    const place = (id, level = 1) => {
      k.clear();
      stone.hits = 0;
      return k.tower(id, stone.x - stone.halfW - 50, stone.y, { ...facing(id), level });
    };
    const hitters = ['pill', 'fizz', 'syringe', 'ampule', 'antibiotic', 'lamp'];
    k.same('бьют', names(TOWERS.filter((id) => {
      place(id);
      const before = s.plaqueStrikes;
      k.run(c.towers[id].cooldownMs / 1000 + 0.5);
      return s.plaqueStrikes > before;
    })), names(hitters));

    k.all('один удар раз в, с', Object.fromEntries(hitters.filter((id) => id !== 'lamp').map((id) => {
      place(id);
      return [tower(id), [k.pause(() => s.plaqueStrikes, { n: 3 }), c.towers[id].cooldownMs / 1000]];
    })));
    place('lamp');
    k.same('Лампа: удар — каждый её тик, в секунду', 1 / k.pause(() => s.plaqueStrikes, { n: 5 }), 1000 / c.towers.lamp.cooldownMs, 0.02);

    // сила башни не важна: считается один удар
    place('pill', 5);
    const { hits } = stone;
    const before = s.plaqueStrikes;
    k.run(3);
    k.same('Таблетка V уровня: предмет теряет за один удар', (stone.hits - hits) / (s.plaqueStrikes - before), 1);

    /** Ударов за 4 секунды, если с башней или вокруг неё что-то случилось. */
    const strikes = (event) => {
      const t = place('pill');
      event(t);
      const from = s.plaqueStrikes;
      k.run(4);
      return s.plaqueStrikes - from;
    };
    k.all('ударов за 4 с', {
      'бактерий рядом нет': [strikes(() => {}), 4, 0, 1],
      'бактерия в радиусе': [strikes((t) => k.dummy(t.x + 150, t.y)), 0],
      'бактерия за радиусом': [strikes((t) => k.dummy(t.x + 260, t.y)), 4, 0, 1],
      'башня заглушена': [strikes((t) => t.disable(10)), 0],
    });
  });

  test(MAPS, 'Налёт, камень, пробка, лимфоузел: сколько ударов держат и что открывают', (k) => {
    const { plaqueHits, plugHits, lymphHits, stonePrize, plugDna } = c.obstacles;
    const CASES = [[3, 'plaques', 'налёт', plaqueHits], [13, 'plaques', 'налёт в кишечнике', plaqueHits], [15, 'plaques', 'камень', plaqueHits], [5, 'plugs', 'пробка', plugHits], [19, 'plugs', 'пробка с желчью', plugHits], [23, 'plugs', 'лимфоузел', lymphHits]];
    for (const [level, list, name, need] of CASES) {
      k.start({ level });
      k.h.setCondition(null);
      k.mute('deny');
      const { s } = k;
      s.unfinishedWaves = c.obstacles.plugWaves; // раньше капсула молчит: «Капсула из пробки платит…» в fixes.js
      const all = [...s[list]];
      all.forEach((item, i) => {
        const cells = item.keys.map((id) => id.split(',').map(Number));
        const build = () => cells.filter(([col, row]) => {
          const n = s.towers.length;
          s.coins = 1e6;
          s.tryPlace('syrup', col, row);
          return s.towers.length > n;
        }).length;
        const shut = k.map.closed.size;
        const early = build();
        let count = 0;
        k.watch('strikePlaque', (_, target) => void (count += target === item ? 1 : 0));
        for (let t = 0; t < 12; t++) k.tower('pill', item.x, item.y);
        const [coins, dna] = [s.coins, s.capsuleDna];
        k.until(() => item.broken, 60);
        k.run(0.1);
        const prize = s.coins - coins;
        k.sweep('towers');
        s.occupied.clear();
        k.all(`${name}${all.length > 1 ? ` ${i + 1}` : ''}, уровень ${level}`, {
          'ударов до разрушения': [count, need],
          ...(cells.length > 0 ? { 'клеток под ним застроено до': [early, 0], после: [build(), cells.length] } : {}),
          'монет дал': [prize, item.stone ? stonePrize : 0],
          'ДНК дал': [s.capsuleDna - dna, item.capsule ? plugDna : 0],
          'веток открылось': [shut - k.map.closed.size, list === 'plugs' ? 1 : 0],
        });
        k.sweep('towers');
        s.occupied.clear();
      });
      if (list === 'plugs') {
        const { edges, closed } = k.map;
        const { arrived, visits } = walk(k, 240);
        k.all(`${name}, уровень ${level}: после разрушения бактерии идут`, { 'по скольким веткам': [edges.filter((e) => visits.get(e.id) > 0).length, edges.length], 'закрытых осталось': [closed.size, 0], дошло: [arrived, 240] });
      }
    }
  });

  test(MAPS, 'Тромб на уровне 22', (k) => {
    k.start({ level: 22 });
    const { s } = k;
    const { untilWave } = c.conditions.thrombus;
    const [clot] = s.plugs;
    for (let i = 0; i < 8; i++) k.tower('pill', clot.x, clot.y);
    k.run(20);
    k.same('башни рядом с ним: ударов по нему за 20 с', s.plaqueStrikes, 0);
    k.clear();
    const state = (wave) => {
      k.wave(wave);
      k.clear();
      return k.map.closed.size ? 'закрыта' : 'открыта';
    };
    const before = [2, 10, untilWave - 1].map(state).join(', ');
    k.same(`ветка на волнах 2, 10, ${untilWave - 1}`, before, 'закрыта, закрыта, закрыта');
    k.same(`ветка с волны ${untilWave}`, state(untilWave), 'открыта');
    k.hold(untilWave);
    const { visits } = walk(k, 240);
    k.same('бактерии идут по всем веткам', [...visits.values()].filter((n) => n > 0).length, k.map.edges.length);
  });

  // ---------------------------------------------------------------- зоны

  test(MAPS, 'Темнота: радиус башни', (k) => {
    const levels = LEVELS.filter((level) => {
      k.start({ level, cond: null });
      return k.map.dark.size > 0;
    });
    k.same('уровни с темнотой', levels.join(', '), '7, 8, 17, 18, 23, 24, 29, 30');
    for (const level of levels) {
      k.start({ level, cond: null });
      const cell = [...k.map.dark][0].split(',').map(Number);
      const size = (id, opts) => {
        const { range, beamLengthPx } = k.tower(id, X, Y, opts).stats;
        return beamLengthPx || range;
      };
      const muls = TOWERS.map((id) => size(id, { cell }) / size(id));
      k.all(`уровень ${level}: радиус в темноте к радиусу на свету, все 16 башен`, { наименьший: [Math.min(...muls), c.darkness.rangeMul], наибольший: [Math.max(...muls), c.darkness.rangeMul] });
    }
    k.start({ level: 7, cond: null });
    const cell = [...k.map.dark][0].split(',').map(Number);
    for (const [id, count, edge] of [['pill', undefined, 1], ['lamp', (b) => b.hp, 0.5], ['frost', undefined, 1]]) {
      k.same(`${tower(id)} в тёмной клетке: достаёт на, пикселей`, k.reach(() => k.tower(id, X, Y, { cell }), { count, edge }), c.towers[id].range * c.darkness.rangeMul, 0.01, 1.5);
    }
  });

  test(MAPS, 'Течение, кислота и желчь: скорость бактерий', (k) => {
    const listed = (list, e) => (list ?? []).some(([from, to]) => e.from === from && e.to === to);
    const found = [];
    for (const level of LEVELS) {
      k.start({ level, cond: null });
      const { edges, spec } = k.map;
      const zone = (e) => (listed(spec.flow, e) ? 'на течении' : listed(spec.acid, e) ? 'на кислоте' : 'вне зон');
      const want = { 'на течении': 100 * c.flow.speedMul, 'на кислоте': 100 * c.acid.speedMul, 'вне зон': 100 };
      if (!spec.flow && !spec.acid) continue;
      found.push(level);
      const flock = edges.map((edge) => k.spawn('coccus', { edge, at: 1, speed: 100, hp: 1e7 }));
      const queen = k.spawn(null, { boss: 'colony', edge: edges.find((e) => zone(e) !== 'вне зон'), at: 1, speed: 100, hp: 1e7 });
      const from = new Map([...flock, queen].map((b) => [b, b.travel]));
      const t0 = k.s.elapsed;
      k.run(0.2);
      const pace = (b) => (b.travel - from.get(b)) / (k.s.elapsed - t0);
      const rows = {};
      for (const name of Object.keys(want)) {
        const paces = flock.filter((b, i) => zone(edges[i]) === name).map(pace);
        if (paces.length === 0) continue;
        rows[`${name} самая медленная`] = [Math.min(...paces), want[name]];
        rows[`${name} самая быстрая`] = [Math.max(...paces), want[name]];
      }
      rows['мини-босс в зоне'] = [pace(queen), want[zone(edges.find((e) => zone(e) !== 'вне зон'))]];
      k.all(`уровень ${level}: скорость при обычной 100`, rows);
    }
    k.same('уровни с течением или кислотой', found.join(', '), '9, 10, 11, 12, 15, 16, 19, 20, 21, 22, 27, 28');
  });

  test(MAPS, 'Лужа Сиропа на кислоте', (k) => {
    const { puddleSec } = c.towers.syrup;
    const { puddleSecMul } = c.acid;
    /** Сколько секунд держится лужа на ребре карты: на кислоте или вне её. */
    const life = (level, cond, sour) => {
      k.start({ level, cond });
      const { edges, acidEdges } = k.map;
      const { puddleLeadPx } = c.towers.syrup;
      const edge = edges.filter((e) => acidEdges.has(e.id) === sour).reduce((a, b) => (b.length > a.length ? b : a));
      const at = edge.length / 2;
      const spot = k.h.pointAt(edge, at);
      k.spawn('coccus', { edge, at: at - puddleLeadPx / 2, speed: 0, hp: 1e7 });
      k.tower('syrup', spot.x, spot.y);
      k.until(() => k.s.puddles.length > 0, 4);
      k.sweep('towers');
      return k.until(() => k.s.puddles.length === 0, 30);
    };
    k.all('желудок без условия, лужа держится, с', { 'вне кислоты': [life(12, null, false), puddleSec], 'на кислоте': [life(12, null, true), puddleSec * puddleSecMul] });
    k.all('печень, лужа держится, с', { 'на желчи': [life(19, null, true), puddleSec * puddleSecMul] });
    const harsh = puddleSec * c.conditions.acidic.puddleSecMul;
    k.all('«Кислая среда», лужа держится, с', { 'вне кислоты': [life(11, 'acidic', false), harsh], 'на кислоте': [life(11, 'acidic', true), harsh * puddleSecMul] });
  });

  test(MAPS, 'Пищевой комок и эритроциты заслоняют башню', (k) => {
    for (const [level, name, rule] of [[11, 'комок', c.bolus], [21, 'эритроциты', c.rbc]]) {
      k.start({ level, cond: null });
      const { s } = k;
      k.run(rule.everySec * 2);
      k.same(`${name}: без башен не появляется`, s.bolusesMade, 0);
      k.start({ level, cond: null });
      const t = k.tower('pill', X, Y);
      k.dummy(X + 100);
      const frames = [];
      let shots = 0;
      let last = k.s.shots;
      k.run(90, () => {
        if (t.isSuppressed) shots += k.s.shots - last;
        last = k.s.shots;
        frames.push({ t: k.s.elapsed, cover: Boolean(k.s.bolus), silent: t.isSuppressed });
      });
      const cover = k.cycles(frames, (f) => f.cover);
      const silent = k.cycles(frames, (f) => f.silent);
      k.all(`${name}: одна башня на поле`, {
        'первый раз через, с': [cover.gap, rule.everySec, 0.01, 0.1],
        'висит, с': [cover.sec, rule.sec, 0.01, 0.03],
        // заслон плывёт влево: башня снова стреляет, как только он сдвинулся дальше своего радиуса
        'башня под ним молчит, с': [silent.sec, rule.sec * Math.min(1, rule.radiusPx / rule.driftPx), 0.01, 0.04],
        'выстрелов из-под него': [shots, 0],
      });
      k.open(`${name}: от одного появления до следующего, с (в таблице ${rule.everySec}, отсчёт идёт с исчезновения прошлого)`, cover.every);

      k.start({ level, cond: null });
      const row = [0, 1, 2, 3].map((i) => k.tower('pill', 400 + i * 400, Y));
      const hit = new Set();
      k.run(400, () => {
        row.forEach((x, i) => x.isSuppressed && hit.add(i));
        return hit.size < row.length;
      });
      k.same(`${name}: из четырёх башен бывает над каждой, башен`, hit.size, row.length);
    }
  });

  test(MAPS, 'Клапан сердца', (k) => {
    const { everyWaves } = c.valveRules;
    for (const level of [27, 28]) {
      k.start({ level, cond: null });
      const { edges, valveEdges } = k.map;
      const middle = (id) => k.h.pointAt(edges[id], edges[id].length / 2).y;
      const [top, bottom] = [...valveEdges].sort((a, b) => middle(a) - middle(b));
      const mid = edges.find((e) => e.from === edges[top].from && e.id !== top && e.id !== bottom);
      const said = [];
      for (let n = 1; n <= PLANS[level - 1].waves.length; n++) {
        k.wave(n);
        k.clear();
        const { closed } = k.map;
        const shut = [top, bottom, mid.id].filter((id) => closed.has(id)).map((id) => (id === top ? 'верхняя' : id === bottom ? 'нижняя' : 'средняя')).join(' и ') || 'никакая';
        const last = said[said.length - 1];
        if (last?.shut === shut) last.to = n;
        else said.push({ from: n, to: n, shut });
      }
      k.same(`уровень ${level}: волны, на которых ветка закрыта, длиной`, [...new Set(said.map((x) => x.to - x.from + 1))].join(), String(everyWaves));
      k.same(`уровень ${level}: закрыта по очереди`, said.map((x) => x.shut).join(', '), said.map((_, i) => (i % 2 === 0 ? said[0].shut : said[1].shut)).join(', '));
      k.yes(`уровень ${level}: средняя открыта всегда, верхняя и нижняя меняются`, said.every((x) => x.shut === 'верхняя' || x.shut === 'нижняя') && said[0].shut !== said[1].shut, said.slice(0, 3).map((x) => `${x.from}–${x.to} ${x.shut}`).join(', '));
      for (const wave of [1, 1 + everyWaves]) {
        k.wave(wave);
        k.clear();
        k.hold(wave);
        const { visits, arrived } = walk(k, 240);
        const { closed } = k.map;
        k.all(`уровень ${level}, волна ${wave}: бактерии идут`, { 'в закрытую ветку': [[top, bottom, mid.id].filter((id) => closed.has(id)).reduce((sum, id) => sum + visits.get(id), 0), 0], 'в открытые ветки': [[top, bottom, mid.id].filter((id) => !closed.has(id) && visits.get(id) > 0).length, 2], дошло: [arrived, 240] });
      }
    }
  });

  // ---------------------------------------------------------------- кто выбирает дорогу и кто роет ход

  /** Развилка в узле `node`: ребро перед ней и её открытые ветки. */
  function fork(k, node) {
    const { edges, closed } = k.map;
    const open = edges.filter((e) => !closed.has(e.id));
    return { from: open.find((e) => e.to === node), ways: open.filter((e) => e.from === node) };
  }

  /** Место на ветке `way`, самое далёкое от других веток этой развилки. */
  function lonely(way, ways) {
    const gap = (p) => Math.min(...ways.filter((e) => e !== way).flatMap((e) => e.pts.map((q) => far(p, q))));
    return way.pts.reduce((a, b) => (gap(b) > gap(a) ? b : a));
  }

  /** Сколько раз из n бактерия ушла в каждую ветку: send ставит бактерий перед развилкой и возвращает ту, за которой следим. */
  function votes(k, ways, n, send) {
    const count = ways.map(() => 0);
    for (let i = 0; i < n; i++) {
      k.sweep('bacteria');
      const b = send();
      k.until(() => ways.includes(b.edge), 20);
      count[ways.indexOf(b.edge)]++;
    }
    return count;
  }

  test(MAPS, `${who('tracker')}, ${boss('guide')} и ${boss('labyrinth')} выбирают ветку, где меньше башен`, (k) => {
    k.start({ level: 25, cond: null });
    const { from, ways } = fork(k, 's1');
    const [a, b] = ways.map((way) => lonely(way, ways));
    const n = 30;
    const CHOOSERS = [[who('tracker'), { kind: 'tracker' }], [boss('guide'), { boss: 'guide' }], [boss('labyrinth'), { boss: 'labyrinth' }]];
    for (const [name, { kind = null, boss: id }] of CHOOSERS) {
      const send = () => k.spawn(kind, { boss: id, edge: from, at: from.length - 40, speed: 200, hp: 1e7 });
      const lead = (place) => {
        k.clear();
        place();
        // выбирает башня, а не выстрел: заглушённая башня тоже в счёт
        for (const t of k.s.towers) t.disable(1e9);
        return votes(k, ways, n, send);
      };
      k.same(`${name}: башня у первой ветки, ушло в первую и вторую`, lead(() => k.tower('pill', a.x, a.y)).join(' и '), `0 и ${n}`);
      k.same(`${name}: башня у второй ветки`, lead(() => k.tower('pill', b.x, b.y)).join(' и '), `${n} и 0`);
      k.same(`${name}: у первой две, у второй одна`, lead(() => [a, a, b].forEach((p) => k.tower('pill', p.x, p.y))).join(' и '), `0 и ${n}`);
      const [free] = lead(() => {});
      k.yes(`${name}: башен нет, выбор случайный`, free > n * 0.2 && free < n * 0.8, `${free} и ${n - free}`);
      const [plain] = lead(() => ['vitamin', 'probiotic'].forEach((x) => k.tower(x, a.x, a.y)));
      k.yes(`${name}: Витамин и Пробиотик у первой ветки не в счёт`, plain > n * 0.2 && plain < n * 0.8, `${plain} и ${n - plain}`);
    }
    // Лабиринт запоминает башни, когда выходит на поле; Следопыт смотрит на них у самой развилки
    const late = (kind, id) => {
      k.clear();
      const x = k.spawn(kind, { boss: id, edge: from, at: 0, speed: 200, hp: 1e7 });
      k.run(0.2);
      k.tower('pill', a.x, a.y).disable(1e9);
      return x;
    };
    k.same(`${who('tracker')}: башню поставили после выхода, ушло в ветку без башни`, votes(k, ways, n, () => late('tracker'))[1], n);
    const [blind] = votes(k, ways, n, () => late(null, 'labyrinth'));
    k.yes(`${boss('labyrinth')}: башню поставили после выхода, выбор случайный`, blind > n * 0.2 && blind < n * 0.8, `${blind} и ${n - blind}`);

    k.start({ level: 17, cond: null });
    for (const node of ['c1', 'c2', 'c3']) {
      const place = fork(k, node);
      const picks = place.ways.map((way) => {
        k.clear();
        const p = lonely(way, place.ways);
        k.tower('pill', p.x, p.y).disable(1e9);
        return votes(k, place.ways, 10, () => k.spawn('tracker', { edge: place.from, at: place.from.length - 40, speed: 200, hp: 1e7 }))[place.ways.indexOf(way)];
      });
      k.same(`почка, развилка ${node}: ${who('tracker')} идёт мимо башни, ушло к башне`, picks.join(' и '), '0 и 0');
    }
  });

  test(MAPS, 'Кого ведут за собой', (k) => {
    k.start({ level: 25, cond: null });
    const { from, ways } = fork(k, 's1');
    const p = lonely(ways[0], ways);
    const n = 24;
    /** Путь по ветке без башни, на котором ведущий уйдёт от развилки на r пикселей по прямой. */
    const path = (r) => {
      const node = k.h.pointAt(from, from.length);
      let s = 0;
      while (far(k.h.pointAt(ways[1], s), node) < r) s++;
      return s;
    };
    /** Сколько из n бактерий ушло за ведущим: он впереди на столько, что у развилки до него r пикселей (r < 0 — он сзади). */
    const follow = (leader, follower, r) => {
      k.clear();
      k.tower('pill', p.x, p.y).disable(1e9);
      const gap = r > 0 ? path(r) : r;
      return votes(k, ways, n, () => {
        const head = from.length - 10 + Math.min(0, gap);
        leader(head);
        return follower(head - gap);
      })[1];
    };
    const put = (kind, id, opts = {}) => (at) => k.spawn(kind, { boss: id, edge: from, at, speed: 100, hp: 1e7, ...opts });
    const tail = put('coccus');
    const mini = put(null, 'colony');
    const final = put(null, 'giantColony');
    const { followRadiusPx } = c.trackerRules;
    const { leadRadius } = c.bosses.guide;
    const random = (what, got) => k.yes(`${what}: идёт сама, ушло за ведущим`, got > n * 0.2 && got < n * 0.8, `${got} из ${n}`);
    const LEADERS = [[who('tracker'), put('tracker'), followRadiusPx, false], [boss('guide'), put(null, 'guide'), leadRadius, true]];
    for (const [name, leader, radius, minis] of LEADERS) {
      k.same(`${name}, бактерия в ${radius - 10} пикселях за ним: идёт следом`, follow(leader, tail, radius - 10), n);
      random(`${name}, бактерия в ${radius + 15} пикселях за ним`, follow(leader, tail, radius + 15));
      k.same(`${name}, бактерия в 60 пикселях перед ним: идёт туда же`, follow(leader, tail, -60), n);
      if (minis) k.same(`${name}, мини-босс за ним: идёт следом`, follow(leader, mini, radius - 10), n);
      else random(`${name}, мини-босс за ним`, follow(leader, mini, radius - 10));
      random(`${name}, босс уровня за ним`, follow(leader, final, radius - 10));
    }
    const maze = (share) => (at) => {
      const b = k.spawn(null, { boss: 'labyrinth', edge: from, at, speed: 100, hp: 1e7 });
      b.hp = b.maxHp * share;
      return b;
    };
    /** У Лабиринта своя скорость фазы: бактерия идёт с ним вровень. */
    const pace = (mul) => (at) => k.spawn('coccus', { edge: from, at, speed: 100 * mul, hp: 1e7 });
    const [second, third] = c.bosses.labyrinth.phases;
    random(`${boss('labyrinth')}, первая фаза`, follow(maze(0.9), pace(1), second.leadRadius - 20));
    k.same(`${boss('labyrinth')}, вторая фаза: идёт следом`, follow(maze(0.5), pace(second.speedMul ?? 1), second.leadRadius - 20), n);
    k.same(`${boss('labyrinth')}, третья фаза: идёт следом`, follow(maze(0.2), pace(third.speedMul ?? 1), third.leadRadius - 20), n);
  });

  test(MAPS, `${who('driller')}, ${boss('mole')} и ${boss('bonebreaker')} роют ход`, (k) => {
    const { cutShares, maxPx, speedMul } = c.drillRules;
    for (const level of [25, 26]) {
      k.start({ level, cond: null });
      const nodes = [...new Set(k.map.edges.map((e) => e.from))].filter((node) => fork(k, node).from && fork(k, node).ways.length > 1);
      for (const node of nodes) {
        k.clear();
        const { from } = fork(k, node);
        const total = Math.min(...fork(k, node).ways.map((e) => e.length + e.remainingAtEnd));
        const b = k.spawn('driller', { edge: from, at: from.length - 5, speed: 100, hp: 1e7 });
        k.until(() => b.tunnel, 3);
        if (!b.tunnel) {
          k.yes(`уровень ${level}, развилка ${node}: ${who('driller')} роет ход`, false);
          continue;
        }
        const { length } = b.tunnel;
        const sec = k.until(() => !b.tunnel, 30);
        const cut = 1 - b.remaining / total;
        const share = cutShares.reduce((x, y) => (Math.abs(y - cut) < Math.abs(x - cut) ? y : x));
        k.all(`уровень ${level}, развилка ${node}: ${who('driller')}`, { 'путь короче на, доля': [cut, share, 0, 0.01], 'длина хода по прямой, не больше': [Math.max(length, maxPx), maxPx], 'в ходе, с': [sec, length / (100 * speedMul), 0.01, 0.04] });
      }
    }
    /** Сколько ходов прорыто от входа до организма; hurt — доля прочности. */
    const dug = (kind, id, share = 1) => {
      let most = 0;
      for (let i = 0; i < 12; i++) {
        k.clear();
        k.s.lives = 1e9;
        const b = k.spawn(kind, { boss: id, edge: k.map.entrances[0], speed: 900, hp: 1e7, ward: null });
        b.hp = b.maxHp * share;
        k.run(20, () => !b.reachedOrganism && k.s.bacteria.includes(b) && b.remaining > 400);
        most = Math.max(most, b.tunnelsDug);
      }
      return most;
    };
    k.start({ level: 25, cond: null });
    k.same(`${who('driller')}: ходов за жизнь, не больше`, dug('driller'), 1);
    const deep = dug(null, 'mole');
    k.yes(`${boss('mole')}: роет на каждой развилке`, deep >= 1, `ходов до ${deep}`);
    k.yes(`${boss('bonebreaker')}, первая фаза: роет`, dug(null, 'bonebreaker') >= 1);
    k.same(`${boss('bonebreaker')}, вторая фаза: ходов`, dug(null, 'bonebreaker', 0.6), 0);
  });

  // ---------------------------------------------------------------- волны

  /** Во сколько раз прочность волны n больше начальной: до 8-й волны ×1, до 30-й степень 1,75, дальше ровно с номером волны, в последних волнах ещё круче, если у уровня есть `hpFinalFrom`. */
  const growth = (p, n) => {
    const early = (w) => (w <= p.hpFlatUntil ? 1 : (w / p.hpFlatUntil) ** p.hpExp);
    const final = p.hpFinalFrom && n > p.hpFinalFrom ? (n / p.hpFinalFrom) ** p.hpFinalExp : 1;
    return final * (n <= p.hpLateFrom ? early(n) : early(p.hpLateFrom) * (n / p.hpLateFrom) ** p.hpLateExp);
  };

  test(WAVES, 'Состав, длина и монеты каждой волны', (k) => {
    const total = c.waves.packMax;
    const spread = [1, 0];
    for (const level of LEVELS) {
      k.start({ level });
      const { s } = k;
      const p = PLANS[level - 1];
      const count = p.waves.length;
      const doubled = (n) => (c.conditions.byLevel[level] === 'breath' && n % c.conditions.breath.every === 0 && n < count ? c.conditions.breath : { countMul: 1, coinsMul: 1 });
      const met = new Set();
      const wrong = [];
      let bacteria = 0;
      let bosses = 0;
      for (let n = 1; n <= count; n++) {
        const { mix, wall, boss: id } = p.waves[n - 1];
        const { countMul, coinsMul } = doubled(n);
        const say = (text) => wrong.push(`волна ${n}: ${text}`);
        s.introduced = [...met];
        const queue = [...k.wave(n)];
        k.sweep('bacteria');
        const plain = queue.filter((item) => !item.boss);
        // состав
        for (const kind of KINDS) {
          const got = plain.filter((item) => item.kind === kind).length;
          const want = ((mix[kind] ?? 0) + (wall?.[0] === kind ? wall[1] : 0)) * countMul;
          if (got !== want) say(`${who(kind)} ${got} вместо ${want}`);
        }
        const chiefs = queue.filter((item) => item.boss).map((item) => item.boss).join();
        if (chiefs !== (id ?? '')) say(`босс «${chiefs}» вместо «${id ?? ''}»`);
        // длина: 8 + 0,6·n секунд, не дольше 30; мини-босс прибавляет 15; последняя волна 75
        const long = n === count ? p.bossSec : Math.min(p.spawnMaxSec, p.spawnBaseSec + p.spawnPerWaveSec * n) + (id ? p.miniBossSec : 0);
        const took = queue.reduce((sum, item) => sum + item.gapSec, 0);
        if (Math.abs(took - long) > 0.01) say(`длина ${took.toFixed(2)} вместо ${long}`);
        // монеты: 25 + 7·n поровну, Воришка вдвое, мини-босс ещё 60
        const share = ((p.incomeBase + p.incomePerWave * n) * coinsMul) / queue.length;
        for (const item of queue) {
          const want = share * (item.kind === 'thief' && !item.boss ? c.thiefRules.rewardMul : 1) + (item.boss && n < count ? p.incomeMiniBoss : 0);
          if (Math.abs(item.reward - want) > 1e-9) {
            say(`монет за ${item.boss ?? item.kind} ${item.reward.toFixed(2)} вместо ${want.toFixed(2)}`);
            break;
          }
        }
        // новый вид выходит первым и один
        const kinds = KINDS.filter((kind) => mix[kind] > 0);
        const fresh = kinds.filter((kind) => !met.has(kind) && kind !== wall?.[0]);
        const first = queue.slice(0, fresh.length).map((item) => item.kind).sort().join();
        if (first !== [...fresh].sort().join()) say(`первыми вышли ${first}, а не ${fresh.join()}`);
        kinds.forEach((kind) => met.add(kind));
        if (wall?.[1] > 0) met.add(wall[0]);
        // плотная волна: один вид подряд, через один вход, с равными промежутками
        if (wall) {
          const need = wall[1] * countMul;
          const solid = queue.some((item, i) => {
            const run = queue.slice(i, i + need);
            return run.length === need && run.every((x) => x.kind === wall[0] && !x.boss && x.edge && x.edge === item.edge) && run.slice(0, -1).every((x) => x.gapSec <= p.wallGapSec + 1e-9 && Math.abs(x.gapSec - item.gapSec) < 1e-9);
          });
          if (!solid) say(`нет плотного ряда ${wall.join(' ')}`);
        }
        if (id) {
          bosses++;
          const before = queue.slice(0, queue.findIndex((item) => item.boss)).reduce((sum, item) => sum + item.gapSec, 0) / took;
          spread[0] = Math.min(spread[0], before);
          spread[1] = Math.max(spread[1], before);
        }
        bacteria += plain.length;
      }
      k.same(`уровень ${level}: волн ${count}, бактерий ${bacteria}, боссов ${bosses}, расхождений`, wrong.length ? `${wrong.length}: ${wrong.slice(0, 4).join('; ')}` : 'нет', 'нет');
    }
    k.yes('босс выходит в середине своей волны: какая её доля уже прошла', spread[0] > 0.35 && spread[1] < 0.65, `от ${k.show(spread[0])} до ${k.show(spread[1])}`);
    k.yes('рой выходит пачками не больше', total === 12, total);
  });

  test(WAVES, 'Волна идёт по часам', (k) => {
    k.start({ level: 1, progress: MET, hold: false });
    const { s } = k;
    const p = PLANS[0];
    k.same('до первой волны, с', k.until(() => s.phase === 'spawning', 20), c.waves.firstDelaySec, 0.01, 0.05);
    for (const n of [1, 2, 3]) {
      const from = s.elapsed;
      const plan = s.waveQueue.map((item) => item.gapSec);
      const seen = s.spawned;
      const at = [s.elapsed - from];
      let last = seen;
      k.until(() => {
        if (s.spawned > last) at.push(s.elapsed - from);
        last = s.spawned;
        return s.phase === 'pause';
      }, 60);
      const want = plan.slice(0, -1).reduce((sum, gap) => sum + gap, 0);
      k.all(`волна ${n}`, { 'последняя бактерия вышла через, с': [at[at.length - 1], want, 0.01, 0.05], 'следующая волна после неё через, с': [k.until(() => s.phase === 'spawning', 30), p.pauseSec, 0.01, 0.05] });
    }
  });

  test(WAVES, 'Прочность и броня растут с волной', (k) => {
    for (const level of LEVELS) {
      k.start({ level, cond: null });
      const p = PLANS[level - 1];
      const at = [1, 8, 9, 20, 30, 31, 40, 50];
      const hp = at.map((wave) => k.spawn('coccus', { wave }).maxHp);
      const armor = [1, 26, 50].map((wave) => {
        const b = k.spawn('armored', { wave, ward: null, hp: 1e6 });
        return (1000 - k.strike(b, { damage: 1000 })) / c.types.armored.armor;
      });
      k.all(`уровень ${level}: прочность ×${k.show(p.hpScale)}`, {
        ...Object.fromEntries(at.map((wave, i) => [`волна ${wave} ×`, [hp[i] / c.types.coccus.hp, p.hpScale * growth(p, wave), 1e-6]])),
        ...Object.fromEntries([1, 26, 50].map((wave, i) => [`броня на волне ${wave} ×`, [armor[i], 1 + p.armorPerWave * (wave - 1), 1e-6]])),
      });
    }
  });

  test(WAVES, 'Прочность боссов — из таблицы уровня', (k) => {
    for (const level of LEVELS) {
      k.start({ level, cond: null });
      const { s } = k;
      const rows = {};
      PLANS[level - 1].waves.forEach(({ boss: id, bossTune }, i) => {
        if (!id) return;
        s.waveIdx = i + 1;
        s.spawnBacterium({ kind: c.bosses[id].base, edge: k.map.entrances[0], gapSec: 0, boss: id, bossTune });
        const b = s.bacteria[s.bacteria.length - 1];
        rows[`волна ${i + 1}, ${boss(id)}`] = [b.maxHp, bossTune?.hp ?? c.bosses[id].hp, 1e-6];
      });
      k.all(`уровень ${level}`, rows);
    }
  });

  // ---------------------------------------------------------------- условия уровней

  /** Первые n клеток карты, где можно строить. */
  function cells(k, n) {
    const { spec } = k.map;
    const out = [];
    for (let col = 0; col < spec.cols && out.length < n; col++) for (let row = 0; row < spec.rows && out.length < n; row++) if (k.s.cellFree(`${col},${row}`)) out.push([col, row]);
    return out;
  }

  /** Величины партии, которые могут менять условия уровней: каждая снята в идущей партии. */
  function portrait(k) {
    const { s } = k;
    const out = {};
    /** Пустое поле, идёт пауза после волны wave, часы карты и условия с нуля. */
    const fresh = (wave = 12) => {
      k.clear();
      Object.assign(s, { sneezeClock: 0, migraineClock: 0, rewardPool: 0, lifePool: 0 });
      k.hold(wave);
    };
    k.mute('updateBolus'); // комок и эритроциты заслоняют башню в случайный миг

    const GROUPS = { бактерий: ['coccus'], 'мини-боссов': [null, 'colony'], 'боссов уровня': [null, 'giantColony'] };
    for (const [name, [kind, id]] of Object.entries(GROUPS)) {
      fresh();
      const { random } = Math;
      Math.random = () => 0.5; // без случайной поправки к скорости
      const b = k.spawn(kind, { boss: id, ward: null });
      Math.random = random;
      out[`прочность ${name}`] = b.maxHp;
      out[`скорость ${name}`] = k.speed(b, 0.5);
    }
    fresh();
    out['прочность Бронированной'] = k.spawn('armored').maxHp;
    const plate = (kind, id) => 1000 - k.strike(k.spawn(kind, { boss: id, hp: 1e6, ward: null }), { damage: 1000 });
    out['броня бактерий'] = plate('armored');
    out['броня боссов'] = plate(null, 'armadillo');

    fresh();
    const money = s.coins;
    k.strike(k.spawn('coccus', { hp: 1, reward: 100 }), { damage: 10 });
    out['монет за бактерию ценой 100'] = s.coins + s.rewardPool - money;

    fresh();
    out['радиус Таблетки'] = k.tower('pill').stats.range;
    k.dummy(X + 100);
    out['пауза Таблетки, с'] = k.pause(() => s.shots, { n: 5 });

    k.mute('deny');
    const free = cells(k, 14);
    out['цена всех 16 башен'] = TOWERS.reduce((sum, id) => {
      fresh();
      s.coins = 1e5;
      s.tryPlace(id, ...free[0]);
      return sum + 1e5 - s.coins;
    }, 0);
    fresh();
    s.coins = 1e5;
    for (const cell of free) s.tryPlace('pill', ...cell);
    out['башен на поле из 14'] = s.towers.length;
    s.coins = 0;
    [s.selectedTower] = s.towers;
    s.sellSelected();
    out['монет за продажу Таблетки'] = s.coins;

    for (const wave of [5, 12]) {
      fresh(wave);
      out[`урон удара 1 на ${wave}-й волне`] = k.strike(k.dummy(X));
    }
    fresh();
    const sick = k.dummy(X + 100);
    k.tower('antibiotic');
    k.until(() => sick.poisonLeft > 0, 3);
    k.lost(sick);
    k.run(1);
    out['яд Антибиотика в секунду'] = k.lost(sick);

    fresh();
    const weak = k.dummy(X, Y, { hp: 1000 });
    weak.hp = 500;
    k.run(2);
    out['лечение за секунду, %'] = (weak.hp - 500) / 20;

    fresh();
    const cold = k.dummy(X + 100);
    k.tower('frost');
    k.until(() => cold.frozen, 10);
    out['лёд Холода, с'] = k.until(() => !cold.frozen, 10);

    fresh();
    k.pour();
    out['лужа Сиропа, с'] = k.until(() => s.puddles.length === 0, 20);

    fresh();
    k.tower('probiotic');
    const purse = s.coins + s.incomePool;
    k.wave(8);
    out['доход Пробиотика на 8-й волне'] = s.coins + s.incomePool - purse;

    /** Пауза перед волной n: вся прошлая волна уже вышла. */
    const rest = (n) => {
      fresh();
      k.wave(n - 1);
      s.waveSpawned = s.waveCount;
      k.sweep('bacteria');
      return k.until(() => s.phase === 'spawning', 30);
    };
    out['пауза перед 13-й волной, с'] = rest(13);
    out['пауза перед 46-й волной, с'] = rest(46);
    fresh();
    const plan = [...k.wave(45)];
    const from = s.elapsed;
    const n = s.waveSpawned + 40;
    k.until(() => {
      k.sweep('bacteria');
      return s.waveSpawned >= n;
    }, 60);
    out['промежутки выхода 45-й волны ×'] = (s.elapsed - from) / plan.slice(0, s.waveSpawned - 1).reduce((sum, item) => sum + item.gapSec, 0);

    const bite = (kind, id) => {
      fresh();
      s.lives = 1000;
      k.spawn(kind, { boss: id, x: 260, speed: 600, ward: null });
      k.run(1);
      return 1000 - s.lives + s.lifePool;
    };
    out['жизней отнимает кокк'] = bite('coccus');
    out['жизней отнимает рой'] = bite('swarm');
    out['жизней отнимает мини-босс'] = bite(null, 'colony');

    fresh();
    const idle = k.dummy(2500);
    const t = k.tower('pill');
    const start = idle.travel;
    let quiet = 0;
    let last = s.elapsed;
    k.run(65, () => {
      if (t.isDisabled) quiet += s.elapsed - last;
      last = s.elapsed;
    });
    out['сдвиг вперёд за 65 с, пикселей'] = idle.travel - start;
    out['башни молчат за 65 с, с'] = quiet;
    s.lives = c.lives.start;
    return out;
  }

  /** Все скорости партии, умноженные на mul. */
  const faster = (v, mul) => ({ 'скорость бактерий': v['скорость бактерий'] * mul, 'скорость мини-боссов': v['скорость мини-боссов'] * mul, 'скорость боссов уровня': v['скорость боссов уровня'] * mul });
  const coins = (v, mul) => Object.fromEntries(['монет за бактерию ценой 100', 'доход Пробиотика на 8-й волне'].map((name) => [name, v[name] * mul]));
  const within = (x, from, to) => (x >= from && x <= to ? x : `от ${from} до ${to}`);

  /** Что меняет условие: v — партия без него, r — числа условия из таблицы, got — партия с ним. Всего, чего здесь нет, условие не касается. */
  const CHANGES = {
    sweet: (v, r) => ({ ...faster(v, r.speedMul), ...coins(v, r.rewardMul) }),
    nosell: () => ({ 'монет за продажу Таблетки': 0 }),
    congestion: (v, r) => ({ 'радиус Таблетки': v['радиус Таблетки'] * r.rangeMul, ...coins(v, r.rewardMul) }),
    reserve: (v, r) => ({ 'башен на поле из 14': r.maxTowers }),
    swelling: (v, r) => ({ 'цена всех 16 башен': v['цена всех 16 башен'] * r.priceMul, 'монет за продажу Таблетки': Math.round(c.towers.pill.price * r.priceMul * c.economy.sellRefund), ...coins(v, r.rewardMul) }),
    crust: (v, r) => ({ 'прочность Бронированной': v['прочность Бронированной'] * r.armoredHpMul, 'стартовых монет': v['стартовых монет'] + r.startCoins }),
    sneeze: (v, r) => ({ 'сдвиг вперёд за 65 с, пикселей': Math.floor(65 / r.everySec) * r.pushPx }),
    breath: () => ({}),
    acidic: (v, r) => ({ 'лужа Сиропа, с': v['лужа Сиропа, с'] * r.puddleSecMul }),
    hunger: (v, r) => ({ ...coins(v, r.rewardMul), 'стартовых монет': v['стартовых монет'] + r.startCoins }),
    flora: (v, r) => ({ 'прочность бактерий': v['прочность бактерий'] * r.hpMul, 'прочность Бронированной': v['прочность Бронированной'] * r.hpMul, 'прочность мини-боссов': v['прочность мини-боссов'] * r.hpMul, 'прочность боссов уровня': v['прочность боссов уровня'] * r.hpMul, 'доход Пробиотика на 8-й волне': v['доход Пробиотика на 8-й волне'] * r.incomeMul }),
    peristalsis: (v, r) => faster(v, r.speedMul),
    flush: () => ({}),
    resistance: (v, r) => ({ 'яд Антибиотика в секунду': v['яд Антибиотика в секунду'] * r.damageMul }),
    filter: (v, r) => ({ 'жизней отнимает кокк': v['жизней отнимает кокк'] + r.extraLives, 'жизней отнимает рой': 0 }),
    dehydration: (v, r) => ({ 'пауза перед 13-й волной, с': v['пауза перед 13-й волной, с'] * r.pauseMul, 'пауза перед 46-й волной, с': v['пауза перед 46-й волной, с'] * r.pauseMul, 'промежутки выхода 45-й волны ×': r.pauseMul }),
    detox: (v, r) => ({ 'яд Антибиотика в секунду': v['яд Антибиотика в секунду'] * r.poisonMul, 'лечение за секунду, %': r.healShare * 100 }),
    exacerbation: (v, r) => ({ 'пауза перед 46-й волной, с': v['пауза перед 46-й волной, с'] * r.pauseMul, 'промежутки выхода 45-й волны ×': r.pauseMul }),
    heat: (v, r) => ({ ...faster(v, r.speedMul), 'пауза Таблетки, с': v['пауза Таблетки, с'] / r.towerMul }),
    thrombus: () => ({}),
    lymphnodes: (v, r) => ({ 'прочность мини-боссов': v['прочность мини-боссов'] * r.miniBossHpMul }),
    immune: (v, r) => ({ 'жизней на старте': v['жизней на старте'] + r.lives, ...coins(v, r.rewardMul) }),
    fragility: (v, r) => ({ 'лёд Холода, с': v['лёд Холода, с'] * r.freezeMul, ...faster(v, r.speedMul) }),
    fracture: (v, r) => ({ 'стартовых монет': v['стартовых монет'] * r.startCoinsMul }),
    arrhythmia: (v, r, got) => ({
      ...Object.fromEntries(['пауза перед 13-й волной, с', 'пауза перед 46-й волной, с'].map((name) => [name, within(got[name], r.pauseMinSec, r.pauseMaxSec + 0.05)])),
      'промежутки выхода 45-й волны ×': within(got['промежутки выхода 45-й волны ×'], r.gapMinMul - 0.01, 1.01),
    }),
    tachycardia: (v, r) => ({ ...faster(v, r.speedMul), ...coins(v, r.rewardMul) }),
    barrier: (v, r) => ({ 'урон удара 1 на 5-й волне': v['урон удара 1 на 5-й волне'] * r.damageMul }),
    migraine: (v, r) => ({ 'башни молчат за 65 с, с': r.sec }),
  };

  for (const [level, id] of Object.entries(c.conditions.byLevel)) {
    // название условия — слова до двоеточия в его строке
    const title = kit.name('cond', id === 'nosell' ? 'noSell' : id).split(':')[0];
    test(RULES, `Уровень ${level}: «${title}» меняет только названное`, (k) => {
      const s = k.start({ level: Number(level), progress: MET });
      k.same('условие уровня включено', k.h.condition, id);
      const got = { 'стартовых монет': s.coins, 'жизней на старте': s.lives, ...portrait(k) };
      k.h.setCondition(null);
      const base = { 'стартовых монет': PLANS[level - 1].startCoins, 'жизней на старте': c.lives.start, ...portrait(k) };
      const changes = CHANGES[id](base, c.conditions[id] ?? {}, got);
      const want = { ...base, ...changes };
      const changed = Object.keys(changes);
      if (changed.length > 0) k.all('изменилось', Object.fromEntries(changed.map((name) => [name, [got[name], want[name], 0.012, 0.02]])));
      const others = Object.keys(base).filter((name) => !changed.includes(name));
      const moved = others.filter((name) => Math.abs(got[name] - base[name]) > Math.max(0.02, Math.abs(base[name]) * 0.012));
      k.same(`остальные величины (${others.length}) прежние`, moved.map((name) => `${name} ${k.show(got[name])} вместо ${k.show(base[name])}`).join('; ') || 'да', 'да');
    });
  }

  test(RULES, 'Барьер ослабляет каждую ранящую башню', (k) => {
    k.start({ level: 29 });
    k.mute('updateBolus');
    const { waves, damageMul } = c.conditions.barrier;
    const loss = (wave, id) => {
      k.clear();
      k.hold(wave);
      const b = k.dummy(X + 100);
      k.tower(id, X, Y, facing(id));
      k.run(6);
      return k.lost(b);
    };
    const soak = (wave) => {
      k.hold(wave);
      const b = k.dummy(k.pour({ level: 4, picks: ['syrupCaustic'] }).x);
      k.run(2);
      return k.lost(b);
    };
    k.all(`урон на ${waves}-й волне к урону на ${waves + 1}-й`, {
      ...Object.fromEntries(HURTING.map((id) => [tower(id), [loss(waves, id) / loss(waves + 1, id), damageMul, 0.01]])),
      '«Едкая» лужа': [soak(waves) / soak(waves + 1), damageMul, 0.02],
    });
  });

  test(RULES, 'Резистентность ослабляет только Антибиотик', (k) => {
    k.start({ level: 16 });
    const { damageMul } = c.conditions.resistance;
    const loss = (cond, id) => {
      k.clear();
      k.h.setCondition(cond);
      const b = k.dummy(X + 100);
      k.tower(id, X, Y, facing(id));
      k.run(6);
      return b.maxHp - b.hp;
    };
    k.all('урон с условием к урону без него', Object.fromEntries(HURTING.map((id) => [tower(id), [loss('resistance', id) / loss(null, id), id === 'antibiotic' ? damageMul : 1, 0.01]])));
  });

  test(RULES, 'Жар ускоряет каждую башню', (k) => {
    k.start({ level: 21 });
    k.mute('updateBolus');
    const { towerMul } = c.conditions.heat;
    const tempo = (cond, id) => {
      k.clear();
      k.h.setCondition(cond);
      return k.tempo(id);
    };
    const shooters = TOWERS.filter((id) => c.towers[id].cooldownMs > 0);
    k.all('пауза без условия к паузе с ним', Object.fromEntries(shooters.map((id) => [tower(id), [tempo(null, id) / tempo('heat', id), towerMul, 0.015]])));
  });

  test(RULES, 'Фильтр: сколько жизней отнимает каждый вид', (k) => {
    k.start({ level: 17 });
    const { s } = k;
    const { freeKinds, extraLives } = c.conditions.filter;
    const bite = (kind, id) => {
      k.clear();
      Object.assign(s, { lives: 1000, lifePool: 0 });
      k.spawn(kind, { boss: id, x: 230, speed: 600, ward: null });
      k.run(0.6);
      return 1000 - s.lives + s.lifePool;
    };
    const untouched = ['thief', 'carrier'];
    const kinds = KINDS.filter((kind) => kind !== 'egg');
    k.all('виды', Object.fromEntries(kinds.map((kind) => [who(kind), [bite(kind), freeKinds.includes(kind) ? 0 : untouched.includes(kind) ? 0 : c.types[kind].lifeDamage + extraLives]])));
    const minis = Object.keys(c.bosses).filter((id) => c.bosses[id].lifeDamage > 0);
    k.all('мини-боссы', Object.fromEntries(minis.map((id) => [boss(id), [bite(null, id), c.bosses[id].base === 'carrier' ? 0 : c.bosses[id].lifeDamage]])));
  });

  test(RULES, 'Аритмия: паузы между волнами и быстрые волны', (k) => {
    k.start({ level: 27, progress: MET });
    const { s } = k;
    const { pauseMinSec: low, pauseMaxSec: high, gapMinMul } = c.conditions.arrhythmia;
    const pauses = [];
    const gaps = [];
    for (let i = 0; i < 120; i++) {
      // первые бактерии волны: за сколько вышли к тому, за сколько вышли бы без условия
      const plan = [...k.wave(5)];
      const from = s.elapsed;
      const n = s.waveSpawned + 6;
      k.until(() => s.waveSpawned >= n, 60);
      gaps.push((s.elapsed - from) / plan.slice(0, s.waveSpawned - 1).reduce((sum, item) => sum + item.gapSec, 0));
      s.waveSpawned = s.waveCount;
      k.sweep('bacteria');
      pauses.push(k.until(() => s.phase === 'spawning', 30));
      k.sweep('bacteria');
    }
    const [min, max] = [Math.min(...pauses), Math.max(...pauses)];
    const mean = pauses.reduce((sum, x) => sum + x, 0) / pauses.length;
    k.all(`120 пауз, с`, { 'самая короткая': [min, low, 0, 0.3], 'самая длинная': [max, high, 0, 0.3], 'в среднем': [mean, (low + high) / 2, 0, 0.6] });
    k.all('120 волн, промежутки между бактериями ×', { 'самая быстрая': [Math.min(...gaps), gapMinMul, 0, 0.04], 'самая медленная': [Math.max(...gaps), 1, 0, 0.04], 'в среднем': [gaps.reduce((sum, x) => sum + x, 0) / gaps.length, (1 + gapMinMul) / 2, 0, 0.06] });
  });

  test(RULES, 'Мигрень: как часто, сколько и кого не глушит', (k) => {
    k.start({ level: 30, tree: { vitaminKey: 1 } });
    k.mute('updateBolus');
    const { everySec, sec } = c.conditions.migraine;
    const lone = k.tower('pill', 400, Y);
    k.tower('vitamin', X, Y);
    const safe = k.tower('pill', X + 100, Y);
    const frames = [];
    k.run(everySec * 3 + sec + 1, () => void frames.push({ t: k.s.elapsed, lone: lone.isDisabled, safe: safe.isDisabled }));
    const found = k.cycles(frames, (f) => f.lone);
    k.all('обычная башня', { 'молчит раз в, с': [found.every, everySec, 0.005], 'каждый раз, с': [found.sec, sec, 0, 0.05] });
    k.same('башня рядом с Витамином, куплен «Иммунитет»: молчала раз', frames.filter((f) => f.safe).length, 0);
  });

  test(RULES, 'Обострение: с какой волны', (k) => {
    k.start({ level: 20, progress: MET });
    const { s } = k;
    const { fromWave, pauseMul } = c.conditions.exacerbation;
    const { pauseSec } = PLANS[19];
    const rest = (n) => {
      k.wave(n - 1);
      s.waveSpawned = s.waveCount;
      k.sweep('bacteria');
      return k.until(() => s.phase === 'spawning', 30);
    };
    k.all('пауза перед волной, с', { [`${fromWave - 1}-й`]: [rest(fromWave - 1), pauseSec, 0.01, 0.05], [`${fromWave}-й`]: [rest(fromWave), pauseSec * pauseMul, 0.01, 0.05] });
  });

  test(RULES, 'Запас: предел башен', (k) => {
    k.start({ level: 6 });
    const { s } = k;
    k.mute('deny');
    const { maxTowers } = c.conditions.reserve;
    const free = cells(k, maxTowers + 4);
    s.coins = 1e6;
    for (const cell of free) s.tryPlace('pill', ...cell);
    k.same('встало башен', s.towers.length, maxTowers);
    const [a, b] = s.towers.flatMap((x) => s.mergeCandidates(x).slice(0, 1).map((y) => [x, y]))[0];
    s.doMerge(a, b);
    k.same('после слияния двух', s.towers.length, maxTowers - 1);
    s.tryPlace('pill', ...free[maxTowers]);
    s.tryPlace('pill', ...free[maxTowers + 1]);
    k.same('на освободившееся место встаёт одна', s.towers.length, maxTowers);
  });

  test(RULES, 'Аспирация сдвигает всех', (k) => {
    k.start({ level: 9 });
    const { everySec, pushPx } = c.conditions.sneeze;
    const { s } = k;
    s.sneezeClock = 0;
    const flock = { [who('coccus')]: k.spawn('coccus', { x: 2600, speed: 1, hp: 1e7 }), [boss('colony')]: k.spawn(null, { boss: 'colony', x: 2600, y: 400, speed: 1, hp: 1e7 }), [boss('giantColony')]: k.spawn(null, { boss: 'giantColony', x: 2600, y: 1000, speed: 1, hp: 1e7 }) };
    const jumps = [];
    let last = new Map(Object.values(flock).map((b) => [b, b.travel]));
    k.run(everySec * 3 + 1, () => {
      // бактерии, которых выпускают боссы, доходят до организма и кончают партию раньше третьего чиха
      k.alone(...Object.values(flock));
      const now = new Map(Object.values(flock).map((b) => [b, b.travel]));
      const steps = Object.values(flock).map((b) => now.get(b) - last.get(b));
      if (Math.max(...steps) > 5) jumps.push({ t: s.elapsed, steps });
      last = now;
    });
    k.same('раз в, с', (jumps[jumps.length - 1].t - jumps[0].t) / (jumps.length - 1), everySec, 0.005);
    k.all('сдвиг, пикселей', Object.fromEntries(Object.keys(flock).map((name, i) => [name, [jumps[0].steps[i], pushPx, 0, 0.5]])));
  });
})();
