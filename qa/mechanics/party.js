/* global window */
/**
 * Ход партии: монеты, постройка, слияние, модификации, опыт и ранги, кнопки и покупки древа, жизни, победа и поражение, звёзды и очки ДНК.
 */
(() => {
  const { kit, test } = window.__mech;
  const { c } = kit;
  const COINS = 'монеты';
  const GROW = 'слияние и ранги';
  const BUTTONS = 'кнопки и покупки';
  const END = 'победа, поражение, ДНК';
  const PARTY = 'партия целиком';
  const X = 1000;
  const Y = 700;
  const KINDS = Object.keys(c.types);
  const TOWERS = Object.keys(c.towers);
  const UPGRADES = Object.entries(c.meta.upgrades);
  const MET = { seen: KINDS.map((kind) => `b:${kind}`) };
  const tower = (id) => kit.name('tower', id);
  const boss = (id) => kit.name('boss', id);
  const who = (kind) => kit.name('bacName', kind);
  /** Прибавка узла древа на уровне n и узел башни с этим действием. */
  const per = (id, n = 1) => c.meta.upgrades[id].perLevel * n;
  const nodeOf = (effect, id) => UPGRADES.find(([, u]) => u.effect === effect && u.branch === id)[0];
  const plan = (level) => c.levels.specs[level - 1].plan;
  /** Доход волны n: 25 + 7·n монет. */
  const income = (level, n) => plan(level).incomeBase + plan(level).incomePerWave * n;
  const money = (k) => k.s.coins + k.s.rewardPool;
  const facing = (id) => ({ aim: id === 'syringe' ? 0 : undefined });

  /** Первые n клеток карты, где можно строить: по порядку столбцов, соседние стоят рядом. */
  function cells(k, n) {
    const { spec } = k.map;
    const out = [];
    for (let col = 0; col < spec.cols && out.length < n; col++) for (let row = 0; row < spec.rows && out.length < n; row++) if (k.s.cellFree(`${col},${row}`)) out.push([col, row]);
    return out;
  }

  /** Купить башню в клетке cell: ответ — башня или null, если игра отказала. */
  function buy(k, id, cell) {
    const n = k.s.towers.length;
    k.s.tryPlace(id, ...cell);
    return k.s.towers.length > n ? k.s.towers[n] : null;
  }

  /** Пауза перед волной n: прошлая волна уже вся вышла, на поле пусто. */
  function rest(k, n) {
    const { s } = k;
    k.wave(n - 1);
    s.waveSpawned = s.waveCount;
    k.sweep('bacteria');
    return k.until(() => s.phase === 'spawning', 30);
  }

  // ---------------------------------------------------------------- волны и монеты

  test(BUTTONS, 'Перед волной с новым видом пауза длиннее', (k) => {
    const { firstDelaySec, newTypePauseSec } = c.waves;
    const { pauseSec, waves } = plan(1);
    /** Секунд от начала партии до первой волны. */
    const first = (progress) => {
      const s = k.start({ level: 1, progress, hold: false });
      return k.until(() => s.phase === 'spawning', 30);
    };
    k.all('до первой волны, с', { 'кокки ещё не встречались': [first({}), firstDelaySec + newTypePauseSec, 0.01, 0.05], 'все виды знакомы': [first(MET), firstDelaySec, 0.01, 0.05] });
    k.start({ level: 1, progress: { seen: ['b:coccus'] } });
    const n = waves.findIndex(({ mix }) => mix.rod > 0) + 1;
    const fresh = rest(k, n);
    k.until(() => k.s.bacteria.some((b) => b.kind === 'rod'), 20);
    k.all(`палочки впервые выходят на волне ${n}: пауза, с`, { 'перед ней': [fresh, pauseSec + newTypePauseSec, 0.01, 0.05], 'перед следующей': [rest(k, n + 1), pauseSec, 0.01, 0.05] });
  });

  test(BUTTONS, 'Альманах: запись открывается с первого выхода на поле', (k) => {
    k.start({ level: 15 });
    const seen = () => window.__pvbMeta.getMeta().seen;
    const before = seen().length;
    // кокки и палочки на этой странице уже выходили (опыт выше), яйцо само на поле не выходит
    const kinds = KINDS.filter((kind) => !['coccus', 'rod', 'egg'].includes(kind));
    const bosses = Object.keys(c.bosses);
    for (const kind of kinds) k.spawn(kind);
    for (const id of bosses) k.spawn(null, { boss: id });
    k.all('записей', {
      'до выхода': [before, 0],
      'после выхода каждого вида': [kinds.filter((kind) => seen().includes(`b:${kind}`)).length, kinds.length],
      'после выхода каждого босса': [bosses.filter((id) => seen().includes(`boss:${id}`)).length, bosses.length],
    });
  });

  test(COINS, 'Монеты за бактерий волны', (k) => {
    /** Прожить волну: каждая вышедшая бактерия гибнет (или, если even, гибнет каждая вторая). Ответ — монет за волну и какая доля бактерий убита. */
    const earn = (level, wave, { tree = {}, even = false } = {}) => {
      const s = k.start({ level, tree, progress: MET, cond: null });
      const queue = [...k.wave(wave)];
      const thieves = queue.filter((item) => item.kind === 'thief' && !item.boss).length;
      const before = money(k);
      let killed = 0;
      let seen = 0;
      k.until(() => {
        for (const b of [...s.bacteria]) {
          if (b.reward > 0) seen++;
          if (even && b.reward > 0 && seen % 2 === 0) s.removeBacterium(b);
          else {
            if (b.reward > 0) killed++;
            s.killBacterium(b);
          }
        }
        return s.waveSpawned >= s.waveCount && s.bacteria.length === 0;
      }, 90);
      return { got: money(k) - before, share: killed / queue.length, thieves: thieves / queue.length };
    };
    for (const [level, wave] of [[1, 1], [1, 5], [1, 10], [1, 30], [1, 50], [15, 12], [15, 40]]) {
      const { got, thieves } = earn(level, wave);
      const mini = plan(level).waves[wave - 1].boss && wave < 50 ? plan(level).incomeMiniBoss : 0;
      k.same(`уровень ${level}, волна ${wave}: все убиты, монет`, got, income(level, wave) * (1 + thieves) + mini, 1e-6);
    }
    const half = earn(1, 9, { even: true });
    k.same('уровень 1, волна 9: каждую вторую пропустили, монет', half.got, income(1, 9) * half.share, 1e-6);
    k.same('«Быстрый обмен веществ» 5: монет за волну 9', earn(1, 9, { tree: { reward: 5 } }).got, income(1, 9) * (1 + per('reward', 5)), 1e-6);
  });

  test(COINS, 'Монеты на старте и в начале волны', (k) => {
    const start = (tree) => k.start({ level: 1, tree }).coins;
    const levels = c.meta.upgrades.coins.prices.length;
    k.all('стартовых монет', { 'без покупок': [start({}), plan(1).startCoins], [`«Запас гликогена» ${levels}`]: [start({ coins: levels }), plan(1).startCoins + per('coins', levels)] });
    for (const n of [1, 8]) {
      const s = k.start({ level: 1, tree: { reinforce: n } });
      const before = s.coins;
      k.wave(20);
      k.same(`«Подкрепление» ${n}: монет в начале волны`, s.coins - before, per('reinforce', n));
    }
  });

  test(COINS, 'Цена башни', (k) => {
    for (const n of [0, 1, 2, 3, 4]) {
      const s = k.start({ level: 15, tree: Object.fromEntries(TOWERS.map((id) => [nodeOf('price', id), n])) });
      k.mute('deny');
      const [cell] = cells(k, 1);
      const wrong = [];
      for (const id of TOWERS) {
        const price = Math.ceil(c.towers[id].price * (1 + per(nodeOf('price', id), n)) - 1e-9);
        s.coins = price - 1;
        const early = buy(k, id, cell);
        s.coins = price;
        const built = buy(k, id, cell);
        if (early || !built || s.coins !== 0) wrong.push(`${tower(id)}: ${early ? 'продана дешевле' : built ? `осталось ${s.coins}` : 'не продана'} при ${price}`);
        k.sweep('towers');
        s.occupied.clear();
      }
      k.same(`«Оптовая закупка» ${n}: все 16 башен по цене таблицы, без монеты не продаются`, wrong.join('; ') || 'да', 'да');
    }
    const s = k.start({ level: 15 });
    k.mute('deny');
    const [cell] = cells(k, 1);
    s.coins = 1000;
    buy(k, 'pill', cell);
    k.same('вторая башня в занятую клетку', buy(k, 'pill', cell), null);
    k.same('монет после отказа', s.coins, 1000 - c.towers.pill.price);
  });

  test(COINS, 'Продажа башни', (k) => {
    /** Монет за продажу башни уровня level. */
    const sell = (id, level) => {
      const { s } = k;
      s.coins = 0;
      s.selectedTower = k.tower(id, X, Y, { level });
      s.sellSelected();
      return s.coins;
    };
    const { sellRefund } = c.economy;
    k.start({ level: 15 });
    k.all('без покупок', Object.fromEntries([1, 2, 5, 8].map((level) => [`Таблетка ${level} уровня`, [sell('pill', level), Math.round(c.towers.pill.price * 2 ** (level - 1) * sellRefund)]])));
    for (const n of [1, 5]) {
      k.start({ level: 15, tree: { recycle: n, [nodeOf('price', 'fizz')]: 4 } });
      const paid = Math.ceil(c.towers.fizz.price * (1 + per(nodeOf('price', 'fizz'), 4)) - 1e-9);
      k.same(`«Утилизация» ${n}, Шипучка III, купленная со скидкой: монет`, sell('fizz', 3), Math.round(paid * 4 * (sellRefund + per('recycle', n))));
    }
    const s = k.start({ level: 15 });
    const [cell] = cells(k, 1);
    s.coins = 1000;
    s.selectedTower = buy(k, 'pill', cell);
    s.sellSelected();
    k.yes('клетка проданной башни свободна', buy(k, 'pill', cell));
  });

  // ---------------------------------------------------------------- слияние и модификации

  test(GROW, 'Кого с кем можно слить', (k) => {
    k.start({ level: 15 });
    const { s } = k;
    /** Сколько партнёров видит башня a, если рядом стоит b. */
    const pair = (a, b) => {
      k.clear();
      const one = k.tower(a.id ?? 'pill', X, Y, a);
      k.tower(b.id ?? 'pill', X + (b.dx ?? 100), Y, b);
      return s.mergeCandidates(one).length;
    };
    const { mergeRadiusPx } = c;
    k.all('партнёров', {
      'две одинаковые': [pair({}, {}), 1],
      [`в ${mergeRadiusPx} пикселях`]: [pair({}, { dx: mergeRadiusPx }), 1],
      [`в ${mergeRadiusPx + 1} пикселе`]: [pair({}, { dx: mergeRadiusPx + 1 }), 0],
      'другая башня': [pair({}, { id: 'fizz' }), 0],
      'другой уровень': [pair({}, { level: 2, picks: ['pillRapid'] }), 0],
    });
    k.clear();
    const [a, b] = [k.tower('pill', X, Y, { level: 2 }), k.tower('pill', X + 80, Y, { level: 2 })];
    a.tiersDone = 0;
    k.same('у одной модификация не выбрана: партнёров у каждой', `${s.mergeCandidates(a).length} и ${s.mergeCandidates(b).length}`, '0 и 0');
  });

  test(GROW, 'Предел слияния и ранга по уровням игры', (k) => {
    /** Предел по словам правила: уровни игры 1–4, 5–9, 10–12, 13–14, 15–30. */
    const LIMITS = [[[1, 4], 5, 4], [[5, 9], 6, 5], [[10, 12], 7, 6], [[13, 14], 7, 7], [[15, 30], 8, 8]];
    for (const [levels, merge, rank] of LIMITS) {
      for (const level of levels) {
        k.start({ level });
        const { s } = k;
        const can = (n) => {
          k.clear();
          const one = k.tower('pill', X, Y, { level: n });
          k.tower('pill', X + 80, Y, { level: n });
          return s.mergeCandidates(one).length;
        };
        k.clear();
        const t = k.tower('pill');
        t.xp = 1e6;
        s.killBacterium(k.spawn('coccus', { x: X + 50 }));
        k.all(`уровень ${level}`, { [`две ${merge - 1} уровня сливаются`]: [can(merge - 1), 1], [`две ${merge} уровня`]: [can(merge), 0], 'наибольший ранг': [t.rank, rank] });
      }
    }
  });

  test(GROW, 'Что даёт слияние', (k) => {
    k.start({ level: 15 });
    const { s } = k;
    for (const id of TOWERS) {
      k.clear();
      const free = cells(k, 2);
      s.coins = 1e6;
      const [a, b] = free.map((cell) => buy(k, id, cell));
      const before = s.coins;
      Object.assign(a, { xp: 20 });
      Object.assign(b, { xp: 15 });
      s.doMerge(a, b);
      const ok = s.towers.length === 1 && s.towers[0] === b && b.level === 2 && b.xp === 35 && b.rank === 1 && s.coins === before && s.cellFree(free[0].join()) && !s.cellFree(free[1].join());
      k.yes(`${tower(id)}: вместо двух одна второго уровня на месте второй, опыт сложен, бесплатно`, ok, `уровень ${b.level}, опыт ${b.xp}, ранг ${b.rank}`);
    }
    k.clear();
    const [a, b] = [k.tower('pill', X, Y, { level: 2, picks: ['pillRapid'] }), k.tower('pill', X + 80, Y, { level: 2, picks: ['pillPierce'] })];
    s.doMerge(a, b);
    k.same('модификации обеих сложены', [...b.picks].sort().join(', '), 'pillPierce, pillRapid');
  });

  test(GROW, 'Модификации: когда и сколько раз выбирают', (k) => {
    k.start({ level: 15 });
    const { s } = k;
    const free = cells(k, 9);
    s.coins = 1e6;
    /** Башня уровня n, собранная слияниями из купленных; на каждом пороге выбран вариант index. */
    const grow = (n, index) => {
      if (n === 1) return buy(k, 'pill', free.pop());
      const [a, b] = [grow(n - 1, index), grow(n - 1, index)];
      const spare = `${a.col},${a.row}`;
      s.doMerge(a, b);
      free.push(spare.split(',').map(Number));
      return b;
    };
    const two = grow(2, 0);
    s.selectedTower = two;
    const waits = two.pendingTier;
    // карточки свойств встали под палец: первые полсекунды нажатий не ловят (часы страницы; игра идёт вдвое быстрее их)
    const settle = () => k.run((c.ui.pickLockMs / 1000) * 2 + 0.1);
    s.pickMutation(1);
    const early = two.picks.length;
    settle();
    s.pickMutation(1);
    const picked = [...two.picks];
    settle();
    s.pickMutation(0);
    k.all('второй уровень', { 'ждёт выбора, порог': [waits, 0], 'нажатие сразу после слияния, вариантов взято': [early, 0], 'после выбора вариантов взято': [picked.length, 1], 'второй раз выбрать нельзя, вариантов': [two.picks.length, 1] });
    k.same('взят тот вариант, что нажат', picked[0], c.mutations.pill[0][1].id);
    const steps = [];
    const levels = [1, 2, 3, 4, 5, 8];
    for (const level of levels) {
      const t = k.tower('pill', X, Y, { level });
      t.tiersDone = 0;
      let n = 0;
      while (t.pickMutation(0)) n++;
      steps.push(n);
    }
    const due = (level) => c.mutations.pill.filter((pair, tier) => pair.length > 0 && level >= c.mutationLevels[tier]).length;
    k.same('выборов положено на уровнях I, II, III, IV, V, VIII', steps.join(', '), levels.map(due).join(', '));
  });

  // ---------------------------------------------------------------- опыт и ранги

  test(GROW, 'Опыт за погибшую бактерию', (k) => {
    k.start({ level: 15 });
    const { s } = k;
    /** Очков опыта Таблетке за гибель бактерии у башни. */
    const points = (kind, id) => {
      k.clear();
      const t = k.tower('pill');
      s.killBacterium(k.spawn(kind, { boss: id, x: X + 50, ward: null }));
      return t.xp;
    };
    k.all('виды: столько, сколько бактерия отнимает жизней', Object.fromEntries(KINDS.map((kind) => [who(kind), [points(kind), c.types[kind].lifeDamage]])));
    const ids = Object.keys(c.bosses);
    k.all('мини-боссы', Object.fromEntries(ids.filter((id) => c.bosses[id].lifeDamage > 0).map((id) => [boss(id), [points(null, id), 5]])));
    k.same('боссы уровней и Сундук: очков', ids.filter((id) => c.bosses[id].lifeDamage <= 0).reduce((sum, id) => sum + points(null, id), 0), 0);
  });

  test(GROW, 'Зона опыта каждой башни', (k) => {
    k.start({ level: 15 });
    const { s } = k;
    const { radius } = c.types.coccus;
    /** Получила ли башня опыт за кокка, погибшего в (dx, dy) от неё. */
    const near = (id, dx, dy = 0) => {
      k.clear();
      const t = k.tower(id, X, Y, facing(id));
      if (id === 'lamp') {
        // Лампа повёрнута вправо: там, где только что была бактерия
        const bait = k.dummy(X + 100);
        k.run(0.5);
        s.removeBacterium(bait);
      }
      s.killBacterium(k.spawn('coccus', { x: X + dx, y: Y + dy }));
      return t.xp;
    };
    const edge = { syringe: [0, c.towers.syringe.beamHalfWidthPx + radius * 0.7], lamp: [c.towers.lamp.range + radius * 0.5, 0] };
    for (const id of TOWERS) {
      if (id === 'vitamin') continue;
      if (id === 'drip') {
        k.same(`${tower(id)}: бактерия в другом конце карты`, near(id, 1000), 1);
        continue;
      }
      const [dx, dy] = edge[id] ?? [c.towers[id].range + radius, 0];
      const push = (d) => (dy ? [300, dy + d] : [dx + d, 0]);
      k.same(`${tower(id)}: у края зоны и за краем, очков`, `${near(id, ...push(-1))} и ${near(id, ...push(1))}`, '1 и 0');
    }
    k.same('Лампа: за спиной', near('lamp', -100), 0);
    k.same('Шприц: за спиной', near('syringe', -100), 0);

    // Витамин: своей зоны нет, получает долю очков башен в своём радиусе
    const vitamin = (rank, dx = 100) => {
      k.clear();
      const v = k.tower('vitamin', X, Y, { rank });
      const t = k.tower('pill', X + dx, Y);
      const [from, own] = [v.xp, t.xp];
      s.killBacterium(k.spawn('armored', { x: X + dx + 50, ward: null }));
      return [v.xp - from, t.xp - own];
    };
    const { lifeDamage } = c.types.armored;
    const ranks = c.ranks.byTower.vitamin;
    const [share, plain] = vitamin(0);
    k.all('Витамин рядом с Таблеткой, погибла бактерия ценой 2 очка', { Витамину: [share, lifeDamage * c.xp.vitaminShare], Таблетке: [plain, lifeDamage] });
    k.same('Витамин ★3: доля', vitamin(3)[0] / lifeDamage, c.xp.vitaminShare + ranks[2].xpShareAdd);
    k.same('Витамин ★8: башне рядом очков', vitamin(8)[1], lifeDamage * ranks[7].auraXpMul);
    k.same('Витамин дальше своего радиуса: ему очков', vitamin(0, c.towers.vitamin.range + 1)[0], 0);
  });

  test(GROW, 'Пороги рангов', (k) => {
    k.start({ level: 15 });
    const { s } = k;
    const reach = c.ranks.thresholds.map((need, i) => {
      k.clear();
      const t = k.tower('pill');
      t.xp = need - 1.25;
      s.killBacterium(k.spawn('swarm', { x: X + 50 }));
      const early = t.rank;
      s.killBacterium(k.spawn('coccus', { x: X + 50 }));
      return [`★${i + 1} на ${need} очках`, [`${early} → ${t.rank}`, `${i} → ${i + 1}`]];
    });
    k.all('ранг до порога и на пороге', Object.fromEntries(reach));
  });

  // ---------------------------------------------------------------- кнопки и покупки

  test(BUTTONS, '«Лихорадка»', (k) => {
    const { cooldownMul, durationSec, rechargeSec } = c.abilities.fever;
    k.start({ level: 15, tree: { fever: 1 } });
    const { s } = k;
    k.dummy(X + 100);
    k.tower('pill');
    k.run(2);
    s.useFever();
    const from = s.elapsed;
    const at = [];
    let last = s.shots;
    let again = Infinity;
    k.run(rechargeSec + 5, () => {
      if (s.shots > last) at.push(s.elapsed - from);
      last = s.shots;
      const uses = s.feverUses;
      s.useFever();
      if (s.feverUses > uses && again === Infinity) again = s.elapsed - from;
    });
    const inside = at.filter((t) => t <= durationSec).length;
    const pause = c.towers.pill.cooldownMs / 1000;
    k.all('Таблетка', {
      [`выстрелов за ${durationSec} с`]: [inside, durationSec / (pause * cooldownMul), 0, 1],
      'за следующие 8 с': [at.filter((t) => t > durationSec && t <= 2 * durationSec).length, durationSec / pause, 0, 1],
      'снова доступна через, с': [again, rechargeSec, 0, 0.05],
    });

    /** Пауза башни, пока «Лихорадка» действует (on) или нет. */
    const tempo = (id, on) => {
      k.clear();
      s.feverLeft = on ? durationSec : 0;
      return k.tempo(id, { each: () => void (s.feverLeft = on ? durationSec : 0) });
    };
    const shooters = TOWERS.filter((id) => c.towers[id].cooldownMs > 0);
    k.all('пауза башни становится ×', Object.fromEntries(shooters.map((id) => [tower(id), [tempo(id, true) / tempo(id, false), cooldownMul, 0.02]])));

    k.start({ level: 15 });
    k.s.useFever();
    k.same('не куплена: включений', k.s.feverUses, 0);
  });

  test(BUTTONS, '«Начать волну» и «Автостарт»', (k) => {
    const { skipBonusPerSec, firstDelaySec } = c.waves;
    const { pauseSec } = plan(1);
    const s = k.start({ level: 1, progress: MET, hold: false });
    let coins = s.coins;
    const left = Math.floor(s.phaseTimer * skipBonusPerSec);
    s.startWaveNow();
    k.frame();
    k.all('нажали в начале партии', { 'волна началась': [s.phase, 'spawning'], [`монет за пропущенные секунды из ${firstDelaySec}`]: [s.coins - coins, left] });
    coins = s.coins;
    const { waveIdx } = s;
    s.startWaveNow();
    k.frame();
    k.all('нажали, пока волна выходит', { 'номер волны прежний': [s.waveIdx, waveIdx], монет: [s.coins - coins, 0] });

    /** Прошлая волна вся вышла: сколько секунд до следующей и сколько монет дали; busy — на поле ещё есть бактерия. */
    const gap = (tree, busy) => {
      k.start({ level: 1, progress: MET, tree });
      k.wave(5);
      k.s.waveSpawned = k.s.waveCount;
      k.sweep('bacteria');
      if (busy) k.dummy(X);
      const before = k.s.coins;
      const sec = k.until(() => k.s.phase === 'spawning', 30);
      return { sec, coins: k.s.coins - before };
    };
    const auto = gap({ autoWave: 1 }, false);
    const busy = gap({ autoWave: 1 }, true);
    const plain = gap({}, false);
    k.all('до следующей волны, с', { '«Автостарт», поле пусто': [auto.sec, 0, 0, 0.05], '«Автостарт», на поле бактерия': [busy.sec, pauseSec, 0.01, 0.05], 'не куплен': [plain.sec, pauseSec, 0.01, 0.05] });
    k.all('монет за пропуск', { '«Автостарт», поле пусто': [auto.coins, Math.floor(pauseSec * skipBonusPerSec), 0, 1], '«Автостарт», на поле бактерия': [busy.coins, 0], 'не куплен': [plain.coins, 0] });
  });

  /** Бактерии доходят до организма по одной: list — виды или боссы. */
  function arrive(k, list) {
    for (const item of list) {
      const [kind, id] = item.startsWith('boss:') ? [null, item.slice(5)] : [item];
      k.spawn(kind, { boss: id, x: 260, speed: 600, ward: null, hp: 1e6 });
      k.run(0.8);
    }
  }

  test(BUTTONS, 'Жизни и «Щит у линии»', (k) => {
    const s = k.start({ level: 1 });
    k.same('жизней на старте', s.lives, c.lives.start);
    arrive(k, ['swarm', 'swarm', 'swarm']);
    k.same('дошли три роя, жизней', s.lives, c.lives.start);
    arrive(k, ['swarm']);
    k.same('дошёл четвёртый, жизней', s.lives, c.lives.start - 1);
    arrive(k, ['coccus', 'boss:colony']);
    k.same('дошли кокк и мини-босс, жизней', s.lives, c.lives.start - 1 - 1 - 5);
    s.lives = 1;
    arrive(k, ['coccus']);
    k.all('последняя жизнь', { партия: [s.state, 'lost'], жизней: [s.lives, 0] });

    const n = c.meta.upgrades.lives.prices.length;
    k.same(`«Иммунный запас» ${n}: жизней на старте`, k.start({ level: 1, tree: { lives: n } }).lives, c.lives.start + per('lives', n));

    const shield = (list, charges = 2) => {
      k.start({ level: 1, tree: { shield: charges } });
      arrive(k, list);
      return `${k.s.lives}, зарядов ${k.s.shieldLeft}`;
    };
    k.all('щит на двух: жизней после', {
      'рой и мини-босс': [shield(['swarm', 'boss:colony']), '20, зарядов 0'],
      'три кокка': [shield(['coccus', 'coccus', 'coccus']), '19, зарядов 0'],
      'Воришка и Носитель': [shield(['thief', 'carrier']), '20, зарядов 2'],
    });
    k.start({ level: 1, tree: { shield: 5 } });
    arrive(k, ['boss:giantColony']);
    k.same('щит против босса уровня: партия', k.s.state, 'lost');
  });

  // ---------------------------------------------------------------- конец партии

  /** Прогресс игрока после партий этого опыта. */
  const saved = () => {
    const { progress, bossWins, flawless } = window.__pvbMeta.getMeta();
    return { ...MET, progress, bossWins, flawless };
  };

  /** Сыграть партию до конца: убиты боссы волн bosses, разбита или убита капсула capsule, дошли бактерии lost, осталось coins монет; пройдено waves волн, 50 — победа. */
  function play(k, { level = 1, waves = 50, bosses = [], lost = [], coins = 0, capsule = 0, progress = MET, tree = {} }) {
    const s = k.start({ level, progress, tree, hold: true });
    for (const wave of bosses) {
      const { boss: id, bossTune } = plan(level).waves[wave - 1];
      s.killBacterium(k.spawn(null, { boss: id, tune: bossTune, x: 1500, wave }));
      k.sweep('bacteria');
    }
    arrive(k, lost);
    k.sweep('bacteria');
    s.capsuleDna += capsule;
    if (waves === 50) {
      Object.assign(s, { waveIdx: 50, phase: 'done' });
    } else {
      Object.assign(s, { waveIdx: waves + 1, lives: 1 });
      k.spawn('coccus', { x: 260, speed: 600 });
    }
    Object.assign(s, { coins, rewardPool: 0 });
    k.run(1);
    return { state: s.state, dna: s.dnaGained + s.starDna, parts: { ...s.dnaParts }, stars: s.stars, account: window.__pvbMeta.getMeta().dna };
  }

  /** Очки за n пройденных волн: (2·n + 0,1·n·(n + 1)) × 1,64 на уровнях со второго. */
  const forWaves = (level, n) => Math.round((2 * n + 0.1 * n * (n + 1)) * (level === 1 ? 1 : 1.64));

  test(END, 'ДНК за пройденные волны', (k) => {
    for (const level of [1, 2, 16, 30]) {
      const rows = {};
      for (const waves of [0, 1, 9, 10, 25, 49]) {
        const { state, dna, account } = play(k, { level, waves });
        rows[`${waves} волн`] = [dna, forWaves(level, waves)];
        if (state !== 'lost' || account !== dna) rows[`${waves} волн: партия и счёт`] = [`${state}, ${account}`, `lost, ${dna}`];
      }
      k.all(`уровень ${level}, поражение: очков`, rows);
    }
  });

  test(END, 'ДНК за победу, боссов, капсулы и монеты', (k) => {
    const { miniBossFirst, bossFirst, flawlessShare, coinsPerPoint, coinsCapShare, replayFactor } = c.meta.dna;
    const ALL = [10, 20, 30, 40, 50];
    for (const level of [1, 15, 23]) {
      const waves = forWaves(level, 50);
      const mini = miniBossFirst * (level === 23 ? c.conditions.lymphnodes.miniBossDnaMul : 1);
      const { state, parts, stars, account, dna } = play(k, { level, bosses: ALL, coins: 1050, capsule: 30 });
      const want = { волны: [parts.waves, waves], боссы: [parts.bosses, 4 * mini + bossFirst], 'без потерь': [parts.flawless, Math.round(waves * flawlessShare)], монеты: [parts.coins, Math.floor(1050 / coinsPerPoint)], капсула: [parts.capsule, 30], звёзды: [parts.stars, 3 * c.levels.starDna] };
      k.all(`уровень ${level}, первая победа без потерь`, { ...want, итог: [state, 'won'], звёзд: [stars, 3], 'на счёте': [account, Object.values(want).reduce((sum, [, x]) => sum + x, 0)], 'прибавилось на экране': [dna, account] });

      const second = play(k, { level, bosses: ALL, coins: 1050, capsule: 30, progress: saved() });
      k.all(`уровень ${level}, повтор победы`, {
        волны: [second.parts.waves, Math.floor(waves * replayFactor)],
        боссы: [second.parts.bosses, 0],
        'без потерь': [second.parts.flawless, 0],
        монеты: [second.parts.coins, Math.floor(Math.floor(1050 / coinsPerPoint) * replayFactor)],
        капсула: [second.parts.capsule, Math.floor(30 * replayFactor)],
        звёзды: [second.parts.stars, 0],
      });
    }
    k.same('монет 100 000 при победе: очков не больше доли от волн', play(k, { coins: 1e5 }).parts.coins, Math.floor(forWaves(1, 50) * coinsCapShare));
    k.same('монеты при поражении: очков', play(k, { waves: 20, coins: 5000 }).parts.coins, 0);

    // награды, не взятые с первого раза, берут на повторе полностью
    play(k, { bosses: [10], lost: Array(7).fill('coccus') });
    const later = play(k, { bosses: ALL, progress: saved() });
    k.all('в первой победе убит один мини-босс, потеряно 7 жизней; на повторе', { боссы: [later.parts.bosses, 3 * miniBossFirst + bossFirst], 'без потерь': [later.parts.flawless, Math.round(forWaves(1, 50) * flawlessShare)], 'новых звёзд': [later.parts.stars / c.levels.starDna, 2] });

    // мини-босс, убитый в проигранной попытке
    const first = play(k, { waves: 12, bosses: [10] });
    const again = play(k, { waves: 12, bosses: [10], progress: saved() });
    k.all('поражение с убитым мини-боссом: очков за него', { 'в первый раз': [first.parts.bosses, miniBossFirst], 'во второй': [again.parts.bosses, 0] });
  });

  test(END, 'Капсулы Носителя и Сундука', (k) => {
    const s = k.start({ level: 15 });
    s.killBacterium(k.spawn('carrier'));
    k.same('Носитель убит: очков в капсулах', s.capsuleDna, c.carrierRules.capsuleDna);
    s.killBacterium(k.spawn(null, { boss: 'chest', ward: null }));
    k.same(`${boss('chest')} убит: очков в капсулах`, s.capsuleDna, c.carrierRules.capsuleDna * (1 + c.bosses.chest.capsuleDnaMul));
  });

  test(END, 'Звёзды', (k) => {
    const CASES = [
      ['жизни целы', [], 3, {}],
      ['потеряно 2', ['coccus', 'coccus'], 3, {}],
      ['потеряно 2,25', ['coccus', 'coccus', 'swarm'], 2, {}],
      ['потеряно 6', ['boss:colony', 'coccus'], 2, {}],
      ['потеряно 6,25', ['boss:colony', 'coccus', 'swarm'], 1, {}],
      ['потеряно 19', Array(19).fill('coccus'), 1, {}],
      ['щит погасил три кокка', ['coccus', 'coccus', 'coccus'], 2, { shield: 3 }],
      ['«Иммунный запас» 3, потеряно 3', ['coccus', 'coccus', 'coccus'], 2, { lives: 3 }],
    ];
    k.all('звёзд', Object.fromEntries(CASES.map(([name, lost, want, tree]) => [name, [play(k, { lost, tree }).stars, want]])));
    k.same('щит погасил кокка: награда «без потерь»', play(k, { lost: ['coccus'], tree: { shield: 1 } }).parts.flawless, 0);
    const one = play(k, { lost: Array(8).fill('coccus') });
    const three = play(k, { progress: saved() });
    const back = play(k, { lost: Array(8).fill('coccus'), progress: saved() });
    k.all('очков за звёзды', { 'одна звезда': [one.parts.stars, c.levels.starDna], 'потом три': [three.parts.stars, 2 * c.levels.starDna], 'снова одна': [back.parts.stars, 0] });
    k.same('в сохранении остаётся лучший итог, звёзд', window.__pvbMeta.getMeta().progress.stars[0], 3);
  });

  test(END, 'Победа: после последней волны, когда поле пусто', (k) => {
    const s = k.start({ level: 1, progress: MET });
    s.lives = 1e6;
    k.wave(50);
    k.until(() => s.waveSpawned >= s.waveCount, 100);
    const chief = s.bacteria.find((b) => b.boss);
    if (chief) s.killBacterium(chief);
    k.run(0.1);
    k.same('босс убит, на поле ещё есть бактерии: партия', s.state, 'playing');
    k.until(() => {
      for (const b of [...s.bacteria]) s.killBacterium(b);
      return s.state !== 'playing';
    }, 5);
    k.same('поле пусто: партия', s.state, 'won');
    k.same('пройденных волн в сохранении', window.__pvbMeta.getMeta().progress.best[0], 50);
  });

  // ---------------------------------------------------------------- партия целиком

  /** Все простые поля сцены: числа, строки, флажки, размеры списков. */
  function fields(s) {
    const out = {};
    for (const [name, x] of Object.entries(s)) {
      if (x === null || ['number', 'string', 'boolean'].includes(typeof x)) out[name] = x;
      else if (Array.isArray(x)) out[name] = x.length;
      else if (x instanceof Map || x instanceof Set) out[name] = x.size;
    }
    return out;
  }

  /** Партия, в которой случилось всё сразу: 16 видов башен, волна 45, лужи, облака, плёнка, ловушки, кражи, слияния. */
  function mess(k) {
    const s = k.start({ level: 15, tree: { fever: 1, shield: 3 }, progress: MET });
    s.lives = 1e6;
    s.coins = 1e6;
    const free = cells(k, 60);
    TOWERS.forEach((id, i) => {
      const [a, b] = [buy(k, id, free[i * 3]), buy(k, id, free[i * 3 + 1])];
      if (a && b && s.mergeCandidates(a).includes(b)) s.doMerge(a, b);
    });
    for (const kind of KINDS) if (kind !== 'egg') k.spawn(kind, { edge: k.map.entrances[0], hp: 40, ward: null });
    k.wave(45);
    s.useFever();
    k.run(40);
    return s;
  }

  test(PARTY, 'Новая попытка начинается с чистого листа', (k) => {
    const clean = fields(k.start({ level: 15, hold: false }));
    const names = Object.keys(clean);
    /** Поля, которые отличаются от начала партии. */
    const moved = (now) => names.filter((name) => !Object.is(clean[name], now[name]));
    const busy = moved(fields(mess(k))).length;
    k.yes(`полей партии ${names.length}: к сороковой секунде боя изменилось`, busy > 40, busy);
    const again = fields(k.start({ level: 15, hold: false }));
    k.same('осталось от неё после перезапуска', moved(again).map((name) => `${name} ${clean[name]} → ${again[name]}`).join('; ') || 'ничего', 'ничего');
  });

  test(PARTY, 'На паузе всё стоит', (k) => {
    const s = mess(k);
    s.feverWait = 0;
    const mark = () => JSON.stringify([s.elapsed, s.coins, s.lives, s.phaseTimer, s.shots, s.kills, s.towers.length, s.feverUses, s.waveIdx, s.waveSpawned, s.bacteria.map((b) => [b.x, b.y, b.hp]), s.projectiles.length, s.puddles.length]);
    s.togglePause();
    const before = mark();
    for (let i = 0; i < 300; i++) k.frame();
    [s.selectedTower] = s.towers;
    s.sellSelected();
    s.toggleMerge();
    s.startWaveNow();
    s.useFever();
    s.toggleTower('pill');
    k.same('состояние партии за паузу изменилось', mark() === before ? 'нет' : 'да', 'нет');
    k.same('продажа, слияние, выбор башни на панели', `${s.mergeMode ? 'слияние началось' : 'слияния нет'}, ${s.selected ?? 'башня не выбрана'}`, 'слияния нет, башня не выбрана');
    s.togglePause();
    k.run(1);
    k.yes('после паузы партия идёт дальше', mark() !== before && s.state === 'playing');
  });

  test(PARTY, 'На скорости ×1, ×2, ×3 и ×5 правила те же', (k) => {
    /** Измерения на скорости speed: пауза и урон башен, путь бактерии, длина волны. */
    const measure = (speed) => {
      k.start({ level: 15, cond: null, progress: MET });
      const { s } = k;
      s.userSpeed = speed;
      const out = {};
      let frames = 0;
      const loss = (id, opts, sec) => {
        k.clear();
        const b = k.dummy(X + 100);
        k.tower(id, X, Y, { ...facing(id), ...opts });
        k.run(sec, () => void frames++);
        return b.maxHp - b.hp;
      };
      out['урон Таблетки за 60 с'] = loss('pill', {}, 60);
      out['урон самой быстрой Таблетки за 60 с'] = loss('pill', { level: 8, picks: Array(4).fill('pillRapid'), rank: 8 }, 60);
      out['урон Лампы за 30 с'] = loss('lamp', {}, 30);
      out['урон яда за 30 с'] = loss('antibiotic', {}, 30);
      out['урон Шприца за 60 с'] = loss('syringe', {}, 60);
      k.clear();
      out['путь кокка за 10 с'] = k.speed(k.spawn('coccus', { x: 3000, speed: 100 }), 10) * 10;
      k.clear();
      out['волна 30, с'] = (() => {
        k.wave(30);
        return k.until(() => {
          k.sweep('bacteria');
          return s.phase !== 'spawning';
        }, 60);
      })();
      s.userSpeed = 1;
      return { out, frames };
    };
    const base = measure(1);
    for (const speed of [2, 3, 5]) {
      const { out, frames } = measure(speed);
      k.all(`×${speed} к ×1`, { 'кадров на то же время меньше в': [base.frames / frames, speed], ...Object.fromEntries(Object.keys(out).map((name) => [name, [out[name] / base.out[name], 1, 0.02]])) });
    }
  });
})();
