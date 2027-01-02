/* global window */
/**
 * Пять ошибок механик, исправленных 25 декабря 2026 (пункты 22–26 списка перепроверки), и пять ошибок в рисунках, исправленных 28 декабря 2026 (docs/expert-fixes-2026-12-28.md;
 * остальные одиннадцать того же списка проверяют разделы «свойства башен», «приёмы» и «условия»), и три лазейки боя, закрытые в тот же день (docs/exploit-fixes-2026-12-28.md): у каждой
 * свой опыт с тем, что было видно в игре.
 */
(() => {
  const { test } = window.__mech;
  const section = 'исправленные ошибки';

  test(section, 'Пробиотик получает опыт за бактерий, погибших рядом', (k) => {
    k.start({ level: 15 });
    const { range } = k.c.towers.probiotic;
    const { radius, lifeDamage: points } = k.c.types.armored;
    const p = k.tower('probiotic', 1000, 700);
    const kill = (dx) => k.s.killBacterium(k.spawn('armored', { x: 1000 + dx, hp: 1, speed: 0 }));
    kill(range + radius - 2);
    k.same('бактерия погибла у самого края радиуса: очков опыта', p.xp, points);
    kill(range + radius + 2);
    k.same('бактерия погибла за краем радиуса: очков опыта всё ещё', p.xp, points);
    const need = k.c.ranks.thresholds[1];
    for (let i = 0; i < need && p.xp < need; i++) kill(0);
    k.same(`набрано ${need} очков: ранг`, p.rank, 2);
    k.same('доход с двумя рангами больше, чем без рангов, во столько раз', p.stats.income / k.c.towers.probiotic.incomeBase, k.c.ranks.byTower.probiotic[1].incomeMul);
  });

  test(section, 'Плёнка ослабляет яд Антибиотика', (k) => {
    k.start({ level: 1 });
    /** Сколько прочности в секунду снимает яд Антибиотика с бактерии на плёнке и без неё. */
    const poison = (onFilm) => {
      k.clear();
      if (onFilm) {
        const maker = k.spawn('film', { x: 1100, hp: 1e7, speed: 0 });
        k.run(k.c.types.film.filmEverySec + 0.1);
        k.s.removeBacterium(maker);
      }
      const b = k.dummy(1100);
      k.tower('antibiotic', 1000, 700);
      k.until(() => b.poisonLeft > 0, 3);
      k.lost(b);
      k.run(1);
      return k.lost(b);
    };
    const full = k.c.towers.antibiotic.dotPerSec;
    k.same('яд на чистой дорожке, прочности в секунду', poison(false), full, 0.02);
    k.same('яд на плёнке, прочности в секунду', poison(true), full * k.c.film.damageMul, 0.02);
  });

  test(section, 'Под дорожкой ни яд, ни «Едкая» лужа не ранят Ныряльщицу', (k) => {
    k.start({ level: 1 });
    const { everySec, sec } = k.c.dive;
    /** Потеря прочности за секунду до ныряния, всё ныряние и секунду после него; hurt ранит бактерию каждый кадр. */
    const dive = (hurt) => {
      const b = k.s.bacteria[0];
      const lost = { up: 0, under: 0 };
      b.hideClock = everySec - 1;
      let under = b.hidden;
      k.lost(b);
      k.run(1 + sec + 1, () => {
        lost[under ? 'under' : 'up'] += k.lost(b);
        under = b.hidden;
        hurt?.(b);
      });
      return lost;
    };
    const report = (name, lost) => {
      k.yes(`${name}: на дорожке прочность уходит`, lost.up > 0.5, `−${k.show(lost.up)}`);
      k.same(`${name}: под дорожкой потеря прочности`, lost.under, 0);
    };
    k.spawn('diver', { x: 1100, hp: 1000, speed: 0 });
    report('яд Антибиотика', dive((b) => b.poison(2, 5)));

    k.clear();
    k.spawn('diver', { x: 1100, hp: 1000, speed: 0 });
    const syrup = k.tower('syrup', 1000, 700, { level: 4, picks: ['syrupCaustic'] });
    k.until(() => k.s.puddles.length > 0, 5);
    syrup.disable(100);
    k.move(k.s.bacteria[0], k.s.puddles[0].x);
    report('«Едкая» лужа', dive());
  });

  test(section, 'В своём ходе Бурильщик не теряет прочность от яда', (k) => {
    k.start({ level: 25 });
    const { edges, closed } = k.h.map;
    const fork = edges.find((e) => !closed.has(e.id) && edges.filter((o) => o.from === e.to && !closed.has(o.id)).length > 1);
    const b = k.spawn('driller', { edge: fork, at: fork.length - 60, hp: 1000 });
    b.poison(2, 60);
    const lost = { up: 0, under: 0 };
    k.lost(b);
    k.run(12, () => {
      lost[b.tunnel ? 'under' : 'up'] += k.lost(b);
      return !(b.tunnelsDug > 0 && !b.tunnel && lost.up > 2);
    });
    k.same('ходов прорыто', b.tunnelsDug, 1);
    k.yes('на дорожке прочность уходит', lost.up > 1, `−${k.show(lost.up)}`);
    k.same('потеря прочности в ходе', lost.under, 0);
  });

  test(section, 'Таблетка, Шипучка и Ампула не тратят выстрелы на капсулу Матки роя', (k) => {
    const { capsuleSec } = k.c.bosses.swarmQueen;
    for (const [id, name, ends] of [['pill', 'Таблетка', [60, 120, 180]], ['fizz', 'Шипучка', [60, 120, 180]], ['ampule', 'Ампула', [60, 250, 450]]]) {
      k.start({ level: 1 });
      let inside = 0;
      let after = 0;
      k.watch('damageBacterium', (b) => {
        if (b.shielded) inside++;
        else after++;
      });
      // Матка роя идёт к башне: в миг, когда капсула кончается, до неё остаётся `gap` пикселей
      for (const gap of ends) {
        k.clear();
        k.tower(id, 1000, 700);
        const b = k.spawn(null, { boss: 'swarmQueen', hp: 1e7, tune: { spawnCount: 0 } });
        k.move(b, 1000 + gap + b.baseSpeed * capsuleSec);
        b.capsuleClock = 0;
        b.capsuleLeft = capsuleSec;
        k.run(capsuleSec + 1.2);
      }
      k.same(`${name}: попаданий в капсулу за ${ends.length} капсулы`, inside, 0);
      k.yes(`${name}: после капсулы стреляет`, after >= ends.length, `${after} попаданий`);
    }
  });

  test(section, 'Доход Пробиотика считается по волне, которая начинается', (k) => {
    const curve = k.c.economy.rewardCurve;
    /** Кривая наград: между точками [волна, доля] по прямой. */
    const share = (wave) => {
      const i = curve.findIndex(([at]) => at >= wave);
      if (i < 0) return curve[curve.length - 1][1];
      if (i === 0) return curve[0][1];
      const [[a, fa], [b, fb]] = [curve[i - 1], curve[i]];
      return fa + ((fb - fa) * (wave - a)) / (b - a);
    };
    const count = 10;
    for (const wave of [1, 2, 8, 12, 16, 30, 50]) {
      k.start({ level: 15 });
      for (let i = 0; i < count; i++) k.tower('probiotic', 400 + i * 100, 300);
      const coins = k.s.coins;
      k.wave(wave);
      k.same(`волна ${wave}: монет от десяти Пробиотиков`, k.s.coins - coins + k.s.incomePool, count * k.c.towers.probiotic.incomeBase * share(wave), 1e-6);
    }
  });

  // ---------------------------------------------------------------- рисунки

  /** Виден ли вокруг бактерии круг радиуса r. */
  const circle = (b, r) => b.container.list.some((o) => o.visible && Math.abs(o.displayWidth / 2 - r) < 8);

  test(section, 'Круг лечения только у того, кто лечит', (k) => {
    k.start({ level: 2 });
    const { healRadius } = k.c.types.healer;
    k.same('у Лекаря', circle(k.spawn('healer', { x: 1400, speed: 0 }), healRadius) ? 'есть' : 'нет', 'есть');
    const herbalist = k.spawn(null, { boss: 'shaman', x: 1100, speed: 0, tune: { spawnCount: 0 } });
    const hurt = k.dummy(1180, 700, { hp: 1000 });
    hurt.hp = 500;
    k.run(2);
    k.same('Знахарь вылечил соседа на', hurt.hp - 500, 0);
    k.same('у Знахаря', circle(herbalist, healRadius) ? 'есть' : 'нет', 'нет');
  });

  test(section, 'Круг ускорения Нарыва гаснет вместе с ускорением', (k) => {
    k.start({ level: 7 });
    const { hasteRadius, hasteFactor, phases } = k.c.bosses.abscess;
    const b = k.spawn(null, { boss: 'abscess', x: 1200, speed: 0, hp: 1e6, tune: { spawnCount: 0 }, ward: null });
    const near = k.dummy(1200 + hasteRadius / 2);
    const now = () => {
      k.run(0.1);
      return `сосед ×${k.show(near.haste)}, круг ${circle(b, hasteRadius) ? 'есть' : 'нет'}`;
    };
    k.same('первая фаза', now(), `сосед ×${k.show(hasteFactor)}, круг есть`);
    b.hp = b.maxHp * (phases[0].below - 0.01);
    k.same('вторая фаза', now(), 'сосед ×1, круг нет');
    b.hp = b.maxHp * (phases[1].below - 0.01);
    k.same('третья фаза', now(), 'сосед ×1, круг нет');
  });

  test(section, 'После хода Бурильщик и Крот снова стоят прямо', (k) => {
    k.start({ level: 25 });
    const { edges, closed } = k.h.map;
    const fork = edges.find((e) => !closed.has(e.id) && edges.filter((o) => o.from === e.to && !closed.has(o.id)).length > 1);
    for (const [name, kind, boss] of [['Бурильщик', 'driller'], ['Крот', null, 'mole']]) {
      k.clear();
      const b = k.spawn(kind, { boss, edge: fork, at: fork.length - 40, hp: 1e6, ward: null });
      let tilt = 0;
      k.until(() => {
        if (b.tunnel) tilt = Math.max(tilt, Math.abs(b.container.rotation));
        return b.tunnelsDug > 0 && !b.tunnel;
      }, 40);
      k.yes(`${name}: в ходе наклонён к выходу`, tilt > 0.01, `на ${k.show((tilt * 180) / Math.PI)}°`);
      k.same(`${name}: наклон после хода`, b.container.rotation, 0);
    }
  });

  test(section, 'Пластырь едет за сдвинутой бактерией', (k) => {
    k.start({ level: 1 });
    /** Приклеивает бактерию, сдвигает её move; ответ — сколько пикселей от неё до пластыря. */
    const gap = (move) => {
      k.clear();
      const b = k.dummy(1100);
      const t = k.tower('patch', 1000, 700);
      k.until(() => k.s.traps.length > 0, 5);
      t.disable(1e3);
      const { x } = b;
      move(b);
      k.run(0.05);
      const [plaster] = k.s.traps;
      return { moved: Math.abs(b.x - x), left: Math.hypot(plaster.container.x - b.x, plaster.container.y - b.y) };
    };
    for (const [name, move] of [['Спрей', (b) => b.pushBack(60)], ['Сорбент', (b) => b.moveTo(k.dummy(1200))], ['«Аспирация»', (b) => b.moveForward(200)]]) {
      const { moved, left } = gap(move);
      k.yes(`${name}: бактерия сдвинута`, moved > 50, `на ${k.show(moved)}`);
      k.same(`${name}: от бактерии до пластыря, пикселей`, left, 0);
    }
  });

  test(section, 'Над бактерией значок той башни, что облила её кислотой или ослабила', (k) => {
    k.start({ level: 1 });
    for (const [name, id, pick] of [['Шипучка', 'fizz', 'fizzAcid'], ['Капельница', 'drip', 'dripSting'], ['Таблетка', 'pill', 'pillWeaken']]) {
      k.clear();
      const b = k.dummy(1100);
      k.tower(id, 1000, 700, { level: 4, picks: [pick] });
      k.until(() => b.acidLeft > 0, 8);
      k.same(`${name}: значок`, [...b.signBy.values()].join(', '), id);
    }
  });

  test(section, 'Босса не удержать на месте дольше, чем он шёл, обычную бактерию дольше её запаса', (k) => {
    k.start({ level: 1 });
    const { stopPerWalk, stopMaxSec } = k.c.bossRules;
    const { stopTotalSec } = k.c.combat;
    const SEC = 60;
    // вдвое дольше запаса обычной бактерии: видно и что она его выстояла, и что потом пошла
    const LONG = 2 * stopTotalSec;
    /** Сколько из `sec` секунд бактерия простояла и сколько самое долгое подряд; `grab` вызывается каждый кадр. */
    const stood = (foe, grab, sec = SEC) => {
      const b = k.spawn(foe.kind ?? null, { x: 3000, hp: 1e7, speed: 20, ward: null, ...foe });
      let [all, row, longest, last, at] = [0, 0, 0, b.x, k.s.elapsed];
      k.run(sec, () => {
        const dt = k.s.elapsed - at;
        const still = Math.abs(b.x - last) < 1e-9;
        all += still ? dt : 0;
        row = still ? row + dt : 0;
        longest = Math.max(longest, row);
        [last, at] = [b.x, k.s.elapsed];
        grab(b);
      });
      return { all, longest };
    };
    /** Пять Пластырей, которые достают до любой точки дорожки. */
    const patches = () => {
      k.clear();
      for (let i = 0; i < 5; i++) k.tower('patch', 1000 + 20 * i, 700).stats.range = 1e4;
    };
    const want = SEC - (SEC - stopMaxSec) / (1 + stopPerWalk);
    const ways = { 'пять Пластырей': [patches, () => {}, 0.1], 'удержание каждый миг': [() => k.clear(), (b) => b.hold(3), 0.03] };
    for (const [name, [ready, grab, tol]] of Object.entries(ways)) {
      for (const boss of ['rodLeader', 'ingot']) {
        ready();
        const { all, longest } = stood({ boss, tune: { engulf: false } }, grab);
        k.same(`${k.name('boss', boss)}, ${name}: простоял из ${SEC} с`, all, want, tol);
        k.yes(`${k.name('boss', boss)}, ${name}: подряд не дольше ${stopMaxSec} с`, longest <= stopMaxSec + 0.05, `${k.show(longest)} с`);
      }
      ready();
      k.same(`обычная бактерия, ${name}: простояла из ${LONG} с`, stood({ kind: 'coccus' }, grab, LONG).all, stopTotalSec, 0.03);
    }
  });

  test(section, 'Пока босс не набрал запас, Пластырь клеит другую бактерию, антитело Сыворотки летит дальше', (k) => {
    k.start({ level: 1 });
    /** Рядом с башней босс, которого только что держали, и дальше от организма обычная бактерия: кого остановила башня. */
    const caught = (id) => {
      k.clear();
      const boss = k.spawn(null, { boss: 'rodLeader', x: 960, hp: 1e7, speed: 0, ward: null });
      const rod = k.dummy(1060, 700, { kind: 'rod' });
      const { stopMaxSec } = k.c.bossRules;
      boss.hold(stopMaxSec);
      k.until(() => boss.holdLeft <= 0, stopMaxSec + 1);
      k.tower(id, 1000, 700);
      let first = null;
      k.until(() => (first = boss.trapped || boss.holdLeft > 0 ? 'босс' : rod.trapped || rod.holdLeft > 0 ? 'бактерия' : null), 1.5);
      return first;
    };
    for (const id of ['patch', 'serum']) k.same(`${k.name('tower', id)} остановил`, caught(id), 'бактерия');
  });

  test(section, 'Пластырю рядом с Холодом запаса босса хватает', (k) => {
    k.start({ level: 1 });
    /** За сколько секунд босс проходит мимо Холода II и Пластыря II; endless — без предела. */
    const walk = (endless) => {
      k.clear();
      const b = k.spawn(null, { boss: 'mind', x: 1400, hp: 1e9, speed: 20, ward: null });
      k.tower('frost', 1050, 700, { level: 2, picks: ['frostDeep'] });
      k.tower('patch', 950, 700, { level: 2, picks: ['patchSticky'] });
      return k.until(() => {
        if (endless) b.stopLeft = Infinity;
        return b.x < 700;
      }, 300);
    };
    k.same('босс прошёл мимо них, с', walk(false), walk(true), 0.03);
  });

  test(section, 'Пять Пластырей или Сывороток не держат финального босса без конца', (k) => {
    k.start({ level: 1 });
    for (const id of ['patch', 'serum']) {
      k.clear();
      const b = k.spawn(null, { boss: 'mind', x: 1200, hp: 1e9, ward: null });
      for (let i = 0; i < 5; i++) k.tower(id, 1000 - 20 * i, 700);
      const sec = k.until(() => b.x < 600, 300);
      k.yes(`${k.name('tower', id)}: босс прошёл мимо пяти башен`, sec < 300, `за ${k.show(sec)} с`);
    }
  });

  test(section, 'Последнюю бактерию, которую некому ранить, башни не держат без конца', (k) => {
    k.start({ level: 1 });
    for (const id of ['patch', 'serum']) {
      k.clear();
      const b = k.spawn('armored', { x: 1200, hp: 1e9, ward: null });
      for (let i = 0; i < 5; i++) k.tower(id, 1000 - 20 * i, 700);
      const sec = k.until(() => b.x < 600, 300);
      k.yes(`${k.name('tower', id)}: бактерия прошла мимо пяти башен`, sec < 300, `за ${k.show(sec)} с`);
    }
  });

  test(section, '«Ком» и «Колит» вырастают не больше, чем задано', (k) => {
    k.start({ level: 1 });
    const HP = 100;
    for (const boss of ['lump', 'ingot']) {
      k.clear();
      const { engulfMaxMul } = k.c.bosses[boss];
      const b = k.spawn(null, { boss, x: 1100, hp: HP, speed: 0, ward: null });
      const food = Array.from({ length: engulfMaxMul + 4 }, () => k.dummy(1100, 700, { hp: HP }));
      k.run(0.5);
      const name = k.name('boss', boss);
      k.same(`${name}: прочность выросла во столько раз`, b.maxHp / HP, engulfMaxMul);
      k.same(`${name}: сытый больше не глотает, осталось бактерий`, food.filter((x) => k.s.bacteria.includes(x)).length, food.length - (engulfMaxMul - 1));
    }
  });

  test(section, 'Капсула из пробки даёт ДНК, когда пройдено достаточно волн', (k) => {
    const { plugDna, plugWaves } = k.c.obstacles;
    /** ДНК партии: пробка разбита, когда пройдено `cleared` волн; потом пройдено ещё до `later`. */
    const dna = (cleared, later) => {
      k.start({ level: 6, wave: Math.max(1, cleared) });
      k.run(0.1);
      const plug = k.s.plugs.find((x) => x.capsule);
      k.tower('pill', plug.x + 60, plug.y, { level: 4 });
      k.until(() => plug.broken, 600);
      const early = k.s.capsuleDna;
      k.hold(later);
      k.run(0.1);
      return [plug.broken, early, k.s.capsuleDna];
    };
    k.same(`разбита после 2 волн, попытка кончилась после ${plugWaves - 1}: ДНК`, String(dna(2, plugWaves - 1)), String([true, 0, 0]));
    k.same(`разбита после 2 волн, потом пройдено ${plugWaves}: ДНК`, String(dna(2, plugWaves)), String([true, 0, plugDna]));
    k.same(`разбита после ${plugWaves + 2} волн: ДНК сразу`, String(dna(plugWaves + 2, plugWaves + 2)), String([true, plugDna, plugDna]));
  });
})();
