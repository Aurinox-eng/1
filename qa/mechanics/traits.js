/* global window */
/**
 * Приёмы бактерий и боссов, которых не видно в портрете одного существа (enemies.js): встречи бактерий между собой, неуязвимость по видам башен,
 * яйца, привыкание, что прекращается у удержанной, рост брони, путь до организма.
 */
(() => {
  const { kit, test } = window.__mech;
  const { c } = kit;
  const X = 1000;
  const Y = 700;
  const HP = 1e7;
  const section = 'приёмы бактерий и боссов';
  const who = (kind) => kit.name('bacName', kind);
  const boss = (id) => kit.name('boss', id);
  const tower = (id) => kit.name('tower', id);
  const KINDS = Object.keys(c.types).filter((id) => id !== 'egg');
  const BOSSES = Object.keys(c.bosses);
  const FINALS = BOSSES.filter((id) => c.bosses[id].lifeDamage < 0);
  const TOWERS = Object.keys(c.towers);
  /** Башни, которые ранят: ударом, ядом или ловушкой. */
  const HURTING = TOWERS.filter((id) => c.towers[id].damage > 0 || c.towers[id].dotPerSec > 0 || c.towers[id].trapDps > 0);
  const names = (ids) => ids.map(tower).join(', ') || 'никакие';

  /** Ускорения бактерии за sec секунд: во сколько раз (mul), как часто (every) и на сколько секунд (sec). */
  function dashes(k, b, sec) {
    const frames = [];
    let { travel } = b;
    let at = k.s.elapsed;
    k.run(sec, () => {
      frames.push({ t: k.s.elapsed, v: (b.travel - travel) / (k.s.elapsed - at) });
      travel = b.travel;
      at = k.s.elapsed;
    });
    const calm = Math.min(...frames.map((f) => f.v));
    const quick = (f) => f.v > calm * 1.1;
    // первое ускорение могло начаться до опыта: счёт — с первого спокойного шага
    const found = k.cycles(frames.slice(frames.findIndex((f) => !quick(f))), quick);
    return { every: found?.every ?? NaN, sec: found?.sec ?? 0, mul: Math.max(...frames.map((f) => f.v)) / calm };
  }

  /** Какие башни ранят бактерию за 5 секунд: make ставит бактерию, pick — модификация башни (уровень II). */
  function biting(k, make, pick = () => undefined, ids = TOWERS) {
    return names(ids.filter((id) => {
      k.clear();
      const b = make();
      const { hp } = b;
      const mod = pick(id);
      k.tower(id, b.x - 80, b.y, { aim: id === 'syringe' ? 0 : undefined, ...(mod ? { level: 2, picks: [mod] } : {}) });
      k.run(5);
      return b.hp < hp;
    }));
  }

  // ---------------------------------------------------------------- скорость

  test(section, 'Скорость видов и боссов, пикселей в секунду', (k) => {
    k.start({ level: 15 });
    const { baseSpeed, speedSpread } = c.bacteria;
    /** Скорость каждой из стаи без рывков и прыжков. */
    const paces = (flock) => {
      const low = flock.map(() => Infinity);
      let was = flock.map((b) => b.travel);
      let at = k.s.elapsed;
      k.run(1.2, () => {
        flock.forEach((b, i) => void (low[i] = Math.min(low[i], (b.travel - was[i]) / (k.s.elapsed - at))));
        was = flock.map((b) => b.travel);
        at = k.s.elapsed;
      });
      return low;
    };
    for (const kind of KINDS) {
      k.clear();
      // 120 бактерий: разброс случайный, при 60 самая медленная или самая быстрая из 34 видов выходила за допуск примерно в каждом пятом прогоне
      const v = paces(Array.from({ length: 120 }, (_, i) => k.spawn(kind, { x: 2800, y: i * 400 })));
      const mean = baseSpeed * c.types[kind].speedFactor;
      k.all(who(kind), {
        'в среднем': [v.reduce((x, y) => x + y, 0) / v.length, mean, 0.03],
        'самая медленная': [Math.min(...v), mean * (1 - speedSpread), 0.02],
        'самая быстрая': [Math.max(...v), mean * (1 + speedSpread), 0.02],
      });
    }
    k.clear();
    const v = paces(BOSSES.map((id, i) => k.spawn(null, { boss: id, x: 2800, y: i * 800 })));
    k.all('боссы', Object.fromEntries(BOSSES.map((id, i) => [boss(id), [v[i], baseSpeed * c.bosses[id].speedFactor, 0.005]])));
  });

  test(section, `${boss('rodLeader')}: палочки рядом делают рывки чаще`, (k) => {
    k.start({ level: 15 });
    const { rallyRadius, rallyDashMul } = c.bosses.rodLeader;
    const { dashEverySec, dashSec, dashFactor } = c.types.rod;
    const run = (dist) => {
      k.clear();
      k.spawn(null, { boss: 'rodLeader', x: X, hp: HP, speed: 0, ward: null });
      const b = k.spawn('rod', { x: X, y: Y + dist, hp: HP, speed: 0.01 });
      const from = b.travel;
      const found = dashes(k, b, 24);
      return { ...found, pace: (b.travel - from) / 24 / 0.01 };
    };
    const near = run(rallyRadius - 1);
    const far = run(rallyRadius + 1);
    const tag = `ближе ${rallyRadius}`;
    /** Средняя скорость с рывками, раз в every секунд, к обычной. */
    const pace = (every) => 1 + ((dashFactor - 1) * dashSec) / every;
    k.all('рывок раз в, с', { [tag]: [near.every, dashEverySec / rallyDashMul], дальше: [far.every, dashEverySec] });
    k.all('рывок длится полностью, с', { [tag]: [near.sec, dashSec, 0, 0.03], дальше: [far.sec, dashSec, 0, 0.03] });
    k.all('в среднем идёт быстрее ×', { [tag]: [near.pace, pace(dashEverySec / rallyDashMul), 0.02], дальше: [far.pace, pace(dashEverySec), 0.02] });
  });

  test(section, `${boss('motor')}: удар сердца ускоряет всех на поле`, (k) => {
    k.start({ level: 15 });
    const { pulseEverySec, phases } = c.bosses.motor;
    const { speedMul, sec } = c.pulseRules;
    const strong = c.levels.specs[27].plan.waves[49].bossTune;
    for (const [what, share, tune, want] of [['первая фаза', 1, {}, pulseEverySec], ['третья фаза', 0.2, {}, phases[1].pulseEverySec], ['уровень 28, первая фаза', 1, { pulseEverySec: strong.pulseEverySec }, strong.pulseEverySec]]) {
      k.clear();
      const b = k.spawn(null, { boss: 'motor', x: X, hp: HP, speed: 0, ward: null, tune });
      b.hp *= share;
      const got = dashes(k, k.dummy(3000, Y + 3000, { speed: 1 }), 17);
      k.all(`${what}: кокк в другом конце поля`, { 'ускоряется раз в, с': [got.every, want], 'на, с': [got.sec, sec, 0.03], 'в разы': [got.mul, speedMul] });
    }
  });

  // ---------------------------------------------------------------- видимость

  test(section, `${boss('shadow')} и ${boss('caries')}: с какого расстояния их видит ${tower('pill')}`, (k) => {
    k.start({ level: 15 });
    const { range } = c.towers.pill;
    const seen = (id, share) => k.reach(() => k.tower('pill'), {
      foe: (opts) => {
        const b = k.spawn(null, { boss: id, ward: null, ...opts });
        b.hp *= share;
        return b;
      },
    });
    k.same(boss('shadow'), seen('shadow', 1), range * c.types.stealth.stealth, 0.005);
    const [second, third] = c.bosses.caries.phases;
    k.all(boss('caries'), { 'первая фаза': [seen('caries', 1), range, 0.005], вторая: [seen('caries', 0.5), range * second.stealth, 0.005], третья: [seen('caries', 0.2), range * (third.stealth || 1), 0.005] });

    k.clear();
    k.tower('pill');
    const b = k.spawn(null, { boss: 'shadow', x: X + 100, hp: HP, speed: 0, ward: null });
    const shots = { видна: 0, исчезла: 0 };
    k.watch('fire', () => void shots[b.hidden ? 'исчезла' : 'видна']++);
    k.run(20);
    k.yes(`${boss('shadow')} исчезает: пока её не видно, башня молчит`, shots.исчезла === 0 && shots.видна > 10, `выстрелов по видимой ${shots.видна}, по исчезнувшей ${shots.исчезла}`);
  });

  // ---------------------------------------------------------------- неуязвимость по видам башен

  test(section, `${who('runner')}: ранят только в луже`, (k) => {
    k.start({ level: 15 });
    k.same('на сухой дорожке ранят', biting(k, () => k.spawn('runner', { x: X, hp: HP, speed: 0 })), names([]));
    k.same('в луже ранят', biting(k, () => k.spawn('runner', { x: k.pour().x, hp: HP, speed: 0 })), names(HURTING));
    const { slowSec } = c.towers.syrup;
    const after = (sec) => {
      const b = k.spawn('runner', { x: k.pour().x, hp: HP, speed: 0 });
      k.run(0.1);
      k.sweep('puddles');
      k.run(sec);
      return k.strike(b) > 0 ? 'ранит' : 'не ранит';
    };
    k.all('удар после лужи', { [`через ${k.show(slowSec - 0.05)} с`]: [after(slowSec - 0.05), 'ранит'], [`через ${k.show(slowSec + 0.05)} с`]: [after(slowSec + 0.05), 'не ранит'] });
    k.clear();
    const b = k.spawn('runner', { x: X + 60, hp: HP, speed: 0 });
    k.tower('frost');
    k.until(() => b.frozen, 2);
    k.same('замёрзшую без лужи удар снимает', k.strike(b), 0);
  });

  test(section, `${who('armored')}: ранит только «Бронебойность»`, (k) => {
    k.start({ level: 15 });
    const make = () => k.spawn('armored', { x: X, hp: HP, speed: 0 });
    const pierce = (id) => (c.mutations[id] ?? []).flat().find((m) => m.armorPierce)?.id;
    k.same('без модификаций ранят', biting(k, make), names([]));
    k.same('с «Бронебойностью» ранят', biting(k, make, pierce), names(TOWERS.filter(pierce)));
    k.same('без брони ранят', biting(k, () => {
      const b = make();
      b.breakArmor(60);
      return b;
    }), names(HURTING));
  });

  test(section, `${who('slick')}: луч проходит насквозь`, (k) => {
    k.start({ level: 15 });
    k.same('ранят', biting(k, () => k.spawn('slick', { x: X, hp: HP, speed: 0 })), names(HURTING.filter((id) => id !== 'syringe' && id !== 'patch')));
  });

  test(section, 'Босс уровня в третьей фазе: ранят только взрыв и луч', (k) => {
    k.start({ level: 15 });
    // Колит: в третьей фазе не лечится и никого не выпускает, потеря прочности видна сразу
    const colitis = (share, wave = 50) => biting(k, () => {
      const b = k.spawn(null, { boss: 'ingot', x: X, hp: HP, speed: 0, wave });
      b.hp *= share;
      return b;
    });
    k.same(`${boss('ingot')}, первая фаза: ранят`, colitis(1), names(HURTING));
    k.same(`${boss('ingot')}, вторая фаза: ранят`, colitis(0.5), names(HURTING));
    k.same(`${boss('ingot')}, третья фаза: ранят`, colitis(0.2), names(['fizz', 'syringe']));
    const hurt = {};
    for (const id of FINALS) {
      k.clear();
      const b = k.spawn(null, { boss: id, hp: HP, speed: 0, wave: 50 });
      b.hp *= 0.2;
      const { hp } = b;
      b.drain(1000);
      const list = [b.hp < hp ? 'яд' : '', ...HURTING.map((t) => (k.strike(b, { tower: t, damage: 1000, pierce: true }) > 0 ? tower(t) : ''))].filter(Boolean).join(' и ');
      hurt[boss(id)] = [list, `${tower('fizz')} и ${tower('syringe')}`];
    }
    k.all('все боссы уровней, третья фаза', hurt);
  });

  test(section, 'Плёнка: чьи удары вдвое слабее', (k) => {
    k.start({ level: 15 });
    const bite = (id, onFilm) => {
      k.clear();
      if (onFilm) {
        const maker = k.spawn('film', { x: X, hp: HP, speed: 0 });
        k.run(c.types.film.filmEverySec + 0.1);
        k.s.removeBacterium(maker);
      }
      const b = k.dummy(X);
      k.tower(id, X - 80, Y, { aim: id === 'syringe' ? 0 : undefined });
      k.run(3);
      return b.maxHp - b.hp;
    };
    k.all('удар по бактерии на плёнке ×', Object.fromEntries(HURTING.map((id) => [tower(id), [bite(id, true) / bite(id, false), c.film.towers.includes(id) ? c.film.damageMul : 1, 0.02]])));
  });

  test(section, `${who('phago')}: яд действует всегда`, (k) => {
    k.start({ level: 15 });
    const sick = (kind) => {
      k.clear();
      const b = k.dummy(X + 80, Y, { kind });
      k.tower('antibiotic');
      k.run(10);
      return b.maxHp - b.hp;
    };
    k.same('за 10 с яд снял прочности', sick('phago'), sick('coccus'), 0.005);
  });

  // ---------------------------------------------------------------- бактерии помогают друг другу

  test(section, 'Лекари складываются, из ускорений и брони действует сильнейшее', (k) => {
    k.start({ level: 15 });
    /** Бактерия или босс `opts` в 100 пикселях от каждого из helpers. */
    const beside = (helpers, opts = { kind: 'coccus' }) => {
      k.clear();
      helpers.forEach((h, i) => k.spawn(h.kind, { x: X, y: Y + i * 10, hp: HP, speed: 0, ward: null, ...h }));
      const b = k.spawn(opts.kind, { x: X + 100, hp: HP, speed: 0.001, ward: null, ...opts });
      b.hp = HP / 2;
      const from = k.s.elapsed;
      k.run(0.08);
      const sec = k.s.elapsed - from;
      return { heal: (b.hp - HP / 2) / HP / sec, haste: b.travel / sec / 0.001, armor: 1000 - k.strike(b, { damage: 1000 }) };
    };
    const { healShare } = c.types.healer;
    const healer = { kind: 'healer' };
    k.all('лечение, доля прочности в секунду', {
      'один лекарь': [beside([healer]).heal, healShare],
      трое: [beside([healer, healer, healer]).heal, healShare * 3],
      'один лечит мини-босса': [beside([healer], { boss: 'colony' }).heal, healShare],
    });
    k.all('скорость ×', { [`${who('commander')} и ${boss('general')}`]: [beside([{ kind: 'commander' }, { boss: 'general' }]).haste, c.bosses.general.hasteFactor, 1e-3], [`два вида ${who('commander')}`]: [beside([{ kind: 'commander' }, { kind: 'commander' }]).haste, c.types.commander.hasteFactor, 1e-3] });
    k.all('прибавка брони', { [`${who('shielder')} и ${boss('bastion')}`]: [beside([{ kind: 'shielder' }, { boss: 'bastion' }]).armor, c.bosses.bastion.shieldAdd, 1e-3], [`два вида ${who('shielder')}`]: [beside([{ kind: 'shielder' }, { kind: 'shielder' }]).armor, c.shieldRules.armorAdd, 1e-3] });
  });

  test(section, `${who('merger')}: догоняет и соединяется`, (k) => {
    k.start({ level: 15 });
    const { maxCount, touchShare, seekPx, seekMul } = c.mergerRules;
    const touch = c.types.merger.radius * 2 * touchShare;
    const two = (gap) => {
      k.clear();
      return [k.spawn('merger', { x: X, hp: 100, speed: 1, reward: 3 }), k.spawn('merger', { x: X + gap, hp: 50, speed: 2, reward: 4 })];
    };
    let [front] = two(touch - 1);
    k.frame();
    k.all('коснулись', { осталось: [k.s.bacteria.length, 1], прочность: [front.hp, 150], 'скорость медленной': [front.baseSpeed, 1] });
    k.same('слипшаяся из двух отнимает жизней', front.lifeDamage, c.types.merger.lifeDamage * 2);
    const money = k.s.coins + k.s.rewardPool;
    k.s.killBacterium(front);
    k.same('монет за соединившуюся', k.s.coins + k.s.rewardPool - money, 7, 1e-6);
    two(touch + 2);
    k.frame();
    k.same('не коснулись: осталось', k.s.bacteria.length, 2);
    const hurry = (gap) => {
      const [first, second] = two(gap);
      const from = [first.travel, second.travel];
      const at = k.s.elapsed;
      k.run(0.1);
      return [(second.travel - from[1]) / (k.s.elapsed - at) / 2, (first.travel - from[0]) / (k.s.elapsed - at)];
    };
    const [back, ahead] = hurry(seekPx - 1);
    k.all('идёт быстрее ×', { [`задняя, до передней меньше ${seekPx}`]: [back, seekMul], 'задняя, дальше': [hurry(seekPx + 2)[0], 1], передняя: [ahead, 1] });
    k.clear();
    for (let i = 0; i <= maxCount; i++) k.spawn('merger', { x: X + i * 5, hp: 10, speed: 0 });
    k.run(1);
    k.same(`${maxCount + 1} рядом: прочность оставшихся`, k.s.bacteria.map((b) => b.hp).sort((a, b) => b - a).join(' и '), `${maxCount * 10} и 10`);
    /** Сколько жизней потеряно, когда n бактерий дошли до организма: рядом (по дороге слиплись) или порознь. */
    const bite = (n, gap) => {
      k.clear();
      Object.assign(k.s, { lives: 1000, lifePool: 0 });
      for (let i = 0; i < n; i++) k.spawn('merger', { x: 400 + i * gap, hp: 1e6, speed: 600, ward: null });
      k.run(4);
      return 1000 - k.s.lives + k.s.lifePool;
    };
    k.all(`${maxCount} бактерии отнимают жизней`, { порознь: [bite(maxCount, seekPx + 100), maxCount], слипшись: [bite(maxCount, 5), maxCount] });
    k.s.lives = c.lives.start;
  });

  test(section, `${who('resistant')} и ${boss('shell')}: привыкают к башне`, (k) => {
    k.start({ level: 15 });
    const { stepMul, floor } = c.resistRules;
    const { resistPow } = c.bosses.shell;
    for (let wave = 1; wave <= 5; wave++) {
      k.clear();
      const b = k.spawn('resistant', { x: X, hp: HP, speed: 0, wave });
      const shell = k.spawn(null, { boss: 'shell', x: X + 300, hp: HP, speed: 0, ward: null });
      const hit = (foe, id) => k.strike(foe, { tower: id, damage: 100 }) / 100;
      k.all(`волна ${wave}: удар ×`, {
        [`${tower('pill')} по Резистентной`]: [hit(b, 'pill'), Math.max(floor, stepMul ** (wave - 1)), 1e-6],
        [`${tower('pill')} по Панцирю`]: [hit(shell, 'pill'), Math.max(floor, stepMul ** (resistPow * (wave - 1))), 1e-6],
        [`${tower('fizz')} по обоим`]: [(hit(b, 'fizz') + hit(shell, 'fizz')) / 2, 1, 1e-6],
      });
      // за волну Таблетка убивает трёх, Шипучка — двух: слабеет только Таблетка
      for (const id of ['pill', 'fizz', 'pill', 'fizz', 'pill']) k.strike(k.spawn('resistant', { x: X, hp: 1, speed: 0 }), { tower: id, damage: 100 });
    }
  });

  test(section, `${who('scavenger')} и ${boss('vulture')}: яйца не в счёт`, (k) => {
    k.start({ level: 15 });
    const fed = (make, foe) => {
      k.clear();
      const b = make();
      const { maxHp } = b;
      k.s.killBacterium(k.spawn(foe, { x: X + 50, hp: 1, speed: 0 }));
      return b.maxHp / maxHp;
    };
    const scavenger = () => k.spawn('scavenger', { x: X, hp: HP, speed: 0 });
    const vulture = () => k.spawn(null, { boss: 'vulture', x: X, hp: HP, speed: 0, ward: null });
    k.all('прочность после гибели рядом ×', {
      [`${who('scavenger')}, кокк`]: [fed(scavenger, 'coccus'), 1 + c.feastRules.share],
      [`${who('scavenger')}, яйцо`]: [fed(scavenger, 'egg'), 1],
      [`${boss('vulture')}, кокк`]: [fed(vulture, 'coccus'), 1 + c.bosses.vulture.feedShare],
      [`${boss('vulture')}, яйцо`]: [fed(vulture, 'egg'), 1],
    });
  });

  test(section, `${who('popper')} и ${boss('fougasse')}: боссов не толкают`, (k) => {
    k.start({ level: 15 });
    const pushed = (make) => {
      k.clear();
      const near = k.spawn(null, { boss: 'colony', x: X + 50, hp: HP, speed: 0, ward: null });
      k.s.killBacterium(make());
      return near.travel;
    };
    k.all('мини-босс сдвинулся на', { [who('popper')]: [pushed(() => k.spawn('popper', { x: X, hp: 1 })), 0], [boss('fougasse')]: [pushed(() => k.spawn(null, { boss: 'fougasse', x: X, hp: 1 })), 0] });
  });

  // ---------------------------------------------------------------- потомство

  test(section, `${who('splitter')}: распад`, (k) => {
    k.start({ level: 15 });
    const { splitCount, splitGapPx } = c.types.splitter;
    const parent = k.spawn('splitter', { x: 2000, wave: 20, speed: 0 });
    const twin = k.spawn('coccus', { x: 600, speed: 0 });
    k.s.waveIdx = 40;
    k.s.killBacterium(parent);
    const kids = k.s.bacteria.filter((b) => b !== twin);
    k.same('места кокков: столько пикселей впереди погибшей', kids.map((b) => Math.round(2000 - b.x)).join(', '), Array.from({ length: splitCount }, (_, i) => i * splitGapPx).join(', '));
    k.same('прочность кокка — той волны, в которой вышла Делящаяся', kids[0].maxHp, twin.maxHp, 1e-6);
    const money = k.s.coins + k.s.rewardPool;
    for (const b of kids) k.s.killBacterium(b);
    k.same('монет за кокков', k.s.coins + k.s.rewardPool - money, 0);
  });

  test(section, `${who('nester')}: яйцо`, (k) => {
    k.start({ level: 15 });
    const { everySec, hatchSec, hatchKind, hatchCount } = c.eggRules;
    const lay = () => {
      k.clear();
      const hen = k.spawn('nester', { x: X + 60, hp: HP, speed: 0 });
      k.until(() => k.s.bacteria.length > 1, everySec + 1);
      k.s.removeBacterium(hen);
      return k.s.bacteria[0];
    };
    /** Через сколько секунд яйцо исчезнет и кто окажется на поле. */
    const hatch = (egg) => {
      const sec = k.until(() => !k.s.bacteria.includes(egg), 20);
      return { sec, kids: k.s.bacteria.map((b) => who(b.kind)).join(', ') };
    };
    const three = Array.from({ length: hatchCount }, () => who(hatchKind)).join(', ');
    let egg = lay();
    const coccus = k.spawn('coccus', { x: 2500 });
    k.same('яйцо прочнее кокка той же волны в разы', egg.maxHp / coccus.maxHp, c.types.egg.hp / c.types.coccus.hp, 1e-6);
    k.s.removeBacterium(coccus);
    const free = hatch(egg);
    k.all('никто не тронул', { 'исчезло через, с': [free.sec, hatchSec, 0, 0.05], 'на поле': [free.kids, three], 'прошло пикселей': [egg.travel, 0] });
    egg = lay();
    k.tower('frost');
    const cold = hatch(egg);
    k.same('замёрзло: исчезло через, с', cold.sec, hatchSec + c.towers.frost.freezeSec, 0, 0.05);
    egg = lay();
    k.run(hatchSec / 2);
    k.s.killBacterium(egg);
    k.run(hatchSec);
    k.same('разбито: бактерий на поле', k.s.bacteria.length, 0);
  });

  test(section, 'Удержанная не идёт, не прыгает, не ныряет и никого не рожает', (k) => {
    k.start({ level: 15 });
    const SEC = 16; // больше периода любого рывка, прыжка, ныряния и рождения
    const holds = { лёд: (b) => b.freeze(SEC + 1), ловушка: (b) => b.trap(SEC + 1, 0), антитело: (b) => b.hold(SEC + 1) };
    const immune = { лёд: 'freezeImmune', ловушка: 'trapImmune' };
    for (const foe of [{ kind: 'rod' }, { kind: 'leaper' }, { kind: 'brood' }, { kind: 'nester' }, { kind: 'diver' }, { boss: 'shaman' }, { boss: 'swarmQueen' }, { boss: 'deep' }, { boss: 'clutch' }]) {
      const base = foe.kind ?? c.bosses[foe.boss].base;
      const got = {};
      for (const [what, stop] of Object.entries(holds)) {
        if (c.types[base][immune[what]]) continue;
        k.clear();
        const b = k.spawn(foe.kind, { x: 2000, hp: HP, speed: 20, ward: null, ...foe });
        k.frame();
        if (foe.boss) b.stopLeft = Infinity; // сколько босса можно держать, меряет «Босса не удержать на месте дольше, чем он шёл» в fixes.js
        stop(b);
        const { travel } = b;
        let dived = 0;
        k.run(SEC, () => void (dived += b.hidden ? 1 : 0));
        got[`${what}: прошла`] = [b.travel - travel, 0];
        got[`${what}: родила`] = [k.s.bacteria.length - 1, 0];
        // антитело держит на месте, но нырнуть не мешает: правило называет только лёд и ловушку
        if (what !== 'антитело') got[`${what}: нырнула`] = [dived, 0];
      }
      k.all(foe.kind ? who(foe.kind) : boss(foe.boss), got);
    }
  });

  test(section, 'Соседняя бактерия лежит под дорожкой', (k) => {
    k.start({ level: 15, tree: { pillKey: 1, antibioticKey: 1 } });
    /** Уложить под дорожку Ныряльщиц в точках (x, y): две секунды их не ранит ничто. */
    const sink = (places) => {
      for (const [x, y] of places) k.dummy(x, y, { kind: 'diver' }).hideClock = c.dive.everySec;
      k.run(0.05);
    };
    /** Урон взрыва Шипучки по бактерии у края круга; under — сколько лежит под дорожкой ближе к центру. */
    const blast = (under) => {
      k.clear();
      k.dummy(X + 100);
      const b = k.dummy(X + 140);
      sink(Array.from({ length: under }, (_, i) => [X + 100, Y - 20 + i * 10]));
      k.tower('fizz');
      k.until(() => b.hp < b.maxHp, 2);
      return k.lost(b);
    };
    /** Урон рикошета Таблетки по бактерии на дорожке, если ближе неё лежит одна под дорожкой (under). */
    const bounce = (under) => {
      k.clear();
      const target = k.dummy(X + 60);
      const b = k.dummy(X + 160);
      if (under) sink([[X + 90, Y]]);
      k.tower('pill');
      k.until(() => target.hp < target.maxHp, 2);
      return k.lost(b);
    };
    /** Перешёл ли яд погибшей на бактерию на дорожке, если ближе неё лежит одна под дорожкой (under). */
    const infect = (under) => {
      k.clear();
      const t = k.tower('antibiotic');
      const first = k.dummy(X - 100);
      k.until(() => first.poisoned, 5);
      t.disable(1e3);
      const b = k.dummy(X - 20);
      if (under) sink([[X - 70, Y]]);
      k.s.killBacterium(first);
      return b.poisoned ? 'перешёл' : 'не перешёл';
    };
    const full = c.towers.fizz.blastFullTargets;
    k.same(`взрыв Шипучки (полный урон у ${full} целей), ближе к центру лежат ${full} под дорожкой: урон по бактерии на дорожке ×`, blast(full) / blast(0), 1, 1e-6);
    k.same(`«${kit.name('upg', 'pillKey')}» Таблетки, ближе лежит бактерия под дорожкой: урон по бактерии на дорожке ×`, bounce(true) / bounce(false), 1, 1e-6);
    k.same(`«${kit.name('upg', 'antibioticKey')}», ближе лежит бактерия под дорожкой: яд на бактерию на дорожке`, `${infect(true)}, без неё ${infect(false)}`, 'перешёл, без неё перешёл');
  });

  // ---------------------------------------------------------------- вред башням

  test(section, `${who('spitter')}: плевок`, (k) => {
    k.start({ level: 15 });
    const { everySec, rangePx, sec, rangeMul } = c.spit;
    const { range } = c.towers.pill;
    k.all(`радиус башни ${tower('pill')}`, {
      чистая: [k.reach(() => k.tower('pill')), range, 0.005],
      заплёванная: [k.reach(() => {
        const t = k.tower('pill');
        t.slime(1e3);
        return t;
      }), range * rangeMul, 0.005],
    });
    k.clear();
    k.spawn('spitter', { x: X, hp: HP, speed: 0 });
    const near = k.tower('pill', X, Y - 100);
    const far = k.tower('pill', X, Y + 150);
    const frames = [];
    k.run(14, () => void frames.push({ t: k.s.elapsed, near: near.slimed, far: far.slimed }));
    const [one, two] = [k.cycles(frames, (f) => f.near), k.cycles(frames, (f) => f.far)];
    k.all('две башни рядом', { 'слизь держится, с': [one.sec, sec, 0, 0.05], 'ближняя заплёвана через, с': [one.gap, everySec, 0, 0.3], 'следующий плевок в чистую, через, с': [two.gap - one.gap, everySec, 0, 0.2] });
    const spat = (dist) => {
      k.clear();
      k.spawn('spitter', { x: X, hp: HP, speed: 0 });
      k.tower('pill', X, Y + dist);
      const { spitsMade } = k.s;
      k.run(everySec + 1);
      return k.s.spitsMade > spitsMade ? 'плюёт' : 'нет';
    };
    k.all('до башни', { [`${rangePx - 1}`]: [spat(rangePx - 1), 'плюёт'], [`${rangePx + 1}`]: [spat(rangePx + 1), 'нет'] });
  });

  test(section, `${who('toxin')}: облако`, (k) => {
    k.start({ level: 15 });
    const { cloudRadius, cloudSec } = c.types.toxin;
    k.clear();
    k.dummy(X, Y + 60);
    const inside = k.tower('pill', X + cloudRadius - 1, Y);
    const outside = k.tower('pill', X - cloudRadius - 1, Y);
    const first = new Map();
    const from = k.s.elapsed;
    k.watch('fire', (t) => void (first.has(t) || first.set(t, k.s.elapsed - from)));
    k.s.killBacterium(k.spawn('toxin', { x: X, hp: 1, speed: 0 }));
    k.run(cloudSec + 2);
    k.all('первый выстрел башни, с', { 'в облаке': [first.get(inside), cloudSec, 0, 0.05], 'на пиксель за краем': [first.get(outside), 0, 0, 0.05] });
  });

  test(section, `${who('parasite')}: присоска`, (k) => {
    k.start({ level: 15 });
    const { latchMul } = c.types.parasite;
    const pause = () => k.pause(() => k.s.shots, { n: 3 }) / (c.towers.pill.cooldownMs / 1000);
    k.clear();
    k.tower('pill');
    k.dummy(X - 100); // цель, пока паразита рядом нет
    const b = k.spawn('parasite', { x: X + 100, hp: HP, speed: 0 });
    k.run(0.1);
    const near = pause();
    k.move(b, X + 600);
    const far = pause();
    k.spawn('parasite', { x: X + 100, hp: HP, speed: 0 });
    k.run(0.1);
    const both = pause();
    for (const p of k.s.bacteria.filter((o) => o.kind === 'parasite')) k.s.killBacterium(p);
    k.run(0.1);
    k.all('пауза башни ×', { 'паразит рядом': [near, latchMul, 0.02], 'ушёл далеко, но жив': [far, latchMul, 0.02], 'двое на одной башне': [both, latchMul, 0.02], погибли: [pause(), 1, 0.02] });
  });

  // ---------------------------------------------------------------- фазы, броня, кража

  test(section, 'Лечение не возвращает босса в прошлую фазу', (k) => {
    k.start({ level: 15 });
    const [second] = c.bosses.otitis.phases;
    k.clear();
    const b = k.spawn(null, { boss: 'otitis', x: X, hp: HP, speed: 0, ward: null });
    b.hp = HP * 0.6;
    for (let i = 0; i < 4; i++) k.spawn('healer', { x: X + 100, y: Y + i * 10, hp: HP, speed: 0 });
    k.run(4);
    k.all(`${boss('otitis')}: лекари подняли его выше второй фазы`, { 'прочность, доля': [b.hp / b.maxHp > second.below, true], 'броня второй фазы осталась': [b.maxHp && 1000 - k.strike(b, { damage: 1000 }), second.armor] });
    k.clear();
    const angina = k.spawn(null, { boss: 'giantColony', x: X, hp: HP, speed: 0, ward: null });
    angina.hp = HP * 0.3;
    k.run(10);
    k.same(`${boss('giantColony')}: сама лечится не выше порога фазы`, angina.hp / angina.maxHp, c.bosses.giantColony.phases[1].below, 1e-6);
  });

  test(section, 'Броня видов растёт с волной, у боссов нет', (k) => {
    for (const level of [1, 15]) {
      k.start({ level });
      const { armorPerWave } = c.levels.specs[level - 1].plan;
      const armor = (opts, wave) => {
        k.clear();
        const b = k.spawn(opts.kind, { x: X, hp: HP, speed: 0, ward: null, ...opts, wave });
        return 1000 - k.strike(b, { damage: 1000 });
      };
      const gift = (opts, wave) => {
        k.clear();
        k.spawn(opts.kind, { x: X, hp: HP, speed: 0, ward: null, ...opts, wave });
        const b = k.dummy(X + 100);
        k.frame();
        return 1000 - k.strike(b, { damage: 1000 });
      };
      for (const wave of [1, 26, 50]) {
        const mul = 1 + armorPerWave * (wave - 1);
        k.all(`уровень ${level}, волна ${wave}`, {
          ...Object.fromEntries(['armored', 'brood', 'giant'].map((kind) => [who(kind), [armor({ kind }, wave), c.types[kind].armor * mul, 1e-6]])),
          [`соседу от вида ${who('shielder')}`]: [gift({ kind: 'shielder' }, wave), c.shieldRules.armorAdd * mul, 1e-6],
          [boss('armadillo')]: [armor({ boss: 'armadillo' }, wave), c.bosses.armadillo.armor, 1e-6],
          [`соседу от босса ${boss('bastion')}`]: [gift({ boss: 'bastion' }, wave), c.bosses.bastion.shieldAdd, 1e-6],
        });
      }
    }
  });

  test(section, `${boss('treasurer')} и ${boss('abscess')} на уровне 8: сколько раз крадут`, (k) => {
    k.start({ level: 15 });
    /** Монеты игрока (было 1000) после каждой доли прочности. */
    const purse = (id, tune, shares) => {
      k.clear();
      k.s.coins = 1000;
      const b = k.spawn(null, { boss: id, x: X, hp: HP, speed: 0, ward: null, tune });
      return shares.map((share) => {
        b.hp = HP * share;
        k.run(0.1, () => void k.alone(b));
        return k.s.coins;
      }).join(', ');
    };
    k.same(`${boss('treasurer')}: прочность 60, 50, 40, 10 %`, purse('treasurer', {}, [0.6, 0.5, 0.4, 0.1]), '1000, 800, 800, 800');
    k.same(`${boss('abscess')}: прочность 70, 66, 50, 33, 10 %`, purse('abscess', { phaseStealShare: 0.1 }, [0.7, 0.66, 0.5, 0.33, 0.1]), '1000, 900, 900, 810, 810');
  });

  // ---------------------------------------------------------------- у организма

  test(section, 'Босс уровня дошёл до организма — поражение', (k) => {
    const ends = {};
    for (const id of FINALS) {
      k.start({ level: 15 });
      k.s.lives = 1000;
      k.spawn(null, { boss: id, x: 420, speed: 600, wave: 50 });
      k.run(3);
      ends[boss(id)] = [`${k.s.state}, жизней ${k.s.lives}`, 'lost, жизней 0'];
    }
    k.all('партия', ends);
  });

  test(section, `${who('carrier')} и ${boss('chest')}: дошли — капсула пропала`, (k) => {
    k.start({ level: 15 });
    const dna = k.s.capsuleDna;
    k.spawn('carrier', { x: 420, speed: 600 });
    k.spawn(null, { boss: 'chest', x: 420, y: Y + 400, speed: 600, ward: null });
    k.run(2);
    k.all('после них', { бактерий: [k.s.bacteria.length, 0], 'ДНК из капсул': [k.s.capsuleDna - dna, 0], жизней: [k.s.lives, c.lives.start] });
  });
})();
