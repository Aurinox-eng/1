/* global window */
/**
 * Числа 16 башен: уровни слияния, модификации (и их вторые, третьи, четвёртые копии), ранги, узлы древа.
 * Башня стоит на пустом поле, опыт меряет её в бою: паузу, радиус, урон, время, отброс, доход. Измеренное сверяется с правилом —
 * «таблица башен × уровень × модификации × древо × ранги» (`numbers`, `RULES`). Готовые числа башни (`tower.stats`) опыт не читает.
 */
(() => {
  const { kit, test } = window.__mech;
  const { c } = kit;
  const X = 1000;
  const Y = 700;
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const TOWERS = Object.keys(c.towers);
  /** Размер мишени (Кокк), пикселей. */
  const R = c.types.coccus.radius;

  // ---------------------------------------------------------------- правило

  /** Всё, что растит башню сверх уровня: модификации picks, ранг rank, купленные узлы tree. */
  function growth(id, { picks = [], rank = 0, tree = {} }) {
    const specs = c.mutations[id].flat();
    const shares = c.mutationStack.copyShares;
    const seen = {};
    const mods = picks.map((pick) => {
      const copy = (seen[pick] = (seen[pick] ?? -1) + 1);
      const spec = specs.find((m) => m.id === pick);
      return { ...spec, weakenBy: spec.acidMul ? spec.acidMul - 1 : 0, copy, share: shares[Math.min(copy, shares.length - 1)] };
    });
    const stars = c.ranks.byTower[id].slice(0, rank);
    const { sectors } = c.meta.network;
    const own = Object.entries(tree).filter(([node]) => c.meta.upgrades[node].branch === id);
    return {
      /** Модификация-множитель: первая копия действует полностью, вторая — на 50 %, третья — на 25 %, четвёртая — никак. */
      mod: (field) => mods.reduce((x, m) => x * (m[field] ? 1 + (m[field] - 1) * m.share : 1), 1),
      /** Прибавка с тем же убыванием. */
      add: (field) => mods.reduce((x, m) => x + (m[field] ?? 0) * m.share, 0),
      /** Прибавка целыми штуками (цели, удары, лужи): вторая копия — ещё одна, третья — ничего. */
      whole: (field) => mods.reduce((x, m) => x + (m.copy < 2 ? m[field] ?? 0 : 0), 0),
      has: (field) => mods.some((m) => m[field]),
      star: (field) => stars.reduce((x, e) => x * (e[field] ?? 1), 1),
      starAdd: (field) => stars.reduce((x, e) => x + (e[field] ?? 0), 0),
      /** Умение ранга: действует последнее полученное. */
      skill: (field) => stars.reduce((x, e) => e[field] ?? x, 1),
      stars,
      node: (effect) => own.reduce((x, [node, n]) => x + (c.meta.upgrades[node].effect === effect ? c.meta.upgrades[node].perLevel * n : 0), 0),
      /** «Связка»: своя и предыдущей башни по кругу. */
      link: [id, sectors[sectors.indexOf(id) - 1]].reduce((x, sector) => x + (tree[`${sector}Link`] ?? 0) * (c.meta.upgrades[`${sector}Link`]?.perLevel ?? 0), 0),
    };
  }

  /** Общие для башен числа по правилу. */
  function numbers(id, opts) {
    const T = c.towers[id];
    const L = c.towerLevels[(opts.level ?? 1) - 1];
    const g = growth(id, opts);
    const caps = c.mutationCaps;
    const power = 1 + g.node('towerDamage') + g.link; // «Сила» и «Связка»
    const strong = 1 + c.meta.upgrades.damage.perLevel * (opts.tree?.damage ?? 0); // «Сильное вещество»
    const extra = Math.min(caps.extraTargetsMax, g.whole('extraTargets'));
    const strikes = T.beamPulses + L.pulsesAdd;
    const pulses = Math.min(caps.pulsesMax, strikes + g.whole('pulsesAdd'));
    const often = (1 / g.mod('cooldownMul')) * (1 + extra) * (T.beamPulses > 0 ? pulses / strikes : 1);
    /** Модификации поднимают урон в секунду не больше чем в `dpsMul` раз: лишнее срезается с урона. */
    const capped = (mul) => Math.min(mul, caps.dpsMul / often);
    const pauseMul = Math.max(L.cooldownMul, T.minCooldownMul ?? 0) * (1 + g.node('cooldown'));
    return {
      T, L, g, power, strong, pulses, capped,
      level: opts.level ?? 1,
      soft: L.damageMul ** c.freezeLevelPower, // рост башен без урона
      targets: 1 + extra,
      pause: (T.cooldownMs / 1000) * pauseMul * g.mod('cooldownMul') * g.star('cooldownMul'),
      range: T.range * L.reachMul * g.mod('rangeMul') * g.mod('markRadiusMul') * g.mod('pullRadiusMul') * g.star('rangeMul') * (1 + g.node('range')),
      damage: T.damage * L.damageMul * capped(g.mod('damageMul')) * g.star('damageMul') * power * strong,
      cone: Math.min(caps.coneDeg, T.coneDeg * g.mod('coneMul')),
    };
  }

  /** Что у башни должно получиться: измеряемые величины и их значения. */
  const RULES = {
    // «Ослабление»: пятый выстрел бьёт по мишени, ослабленной четвёртым (пауза Таблетки короче его двух секунд); вторая и третья копии прибавляют по своим долям
    pill: (n) => ({ pause: n.pause, range: n.range, targets: n.targets, damage: n.damage, fifth: n.g.skill('nthMul') * (1 + n.g.add('weakenBy')) }),
    syrup: (n) => ({
      pause: n.pause,
      range: n.range,
      puddles: 1 + n.g.whole('puddleCount') / 2,
      puddle: n.T.puddleRadius * n.L.reachMul * n.g.mod('puddleRadiusMul') * n.g.star('rangeMul'),
      seconds: n.T.puddleSec * n.L.puddleSecMul * n.g.mod('puddleSecMul') * n.g.star('puddleSecMul') * (1 + n.g.node('puddleSec')),
      slow: Math.max(c.meta.minSlowFactor, n.T.slowFactor ** n.L.slowPower),
      tail: n.T.slowSec + n.g.starAdd('slowSecAdd'),
      burn: n.g.add('poisonPerSec') * n.strong,
    }),
    fizz: (n) => ({ pause: n.pause, range: n.range, damage: n.damage * n.g.skill('centerMul'), blast: n.T.blastRadius * n.L.reachMul * n.g.mod('blastMul') * n.g.star('blastMul') }),
    syringe: (n) => {
      const hits = Array.from({ length: n.pulses }, (_, i) => n.damage + i * n.g.add('spiral') * n.L.damageMul);
      hits[0] *= n.g.skill('firstHitMul');
      hits[n.pulses - 1] *= n.g.skill('lastHitMul');
      return { pause: n.pause, pulses: n.pulses, hits, width: (n.T.beamHalfWidthPx * n.g.mod('beamWidthMul') + n.g.node('beamWidth')) * n.g.star('beamWidthMul') };
    },
    ampule: (n) => ({ pause: n.pause, range: n.range, targets: n.targets, damage: n.damage }),
    antibiotic: (n) => ({
      pause: n.pause,
      range: n.range,
      targets: n.targets,
      dps: n.T.dotPerSec * n.L.damageMul * n.capped(n.g.mod('dotDpsMul')) * n.g.star('dotPerSecMul') * n.power * n.strong,
      seconds: n.T.dotSec * n.g.mod('dotSecMul') * n.g.star('dotSecMul'),
    }),
    lamp: (n) => ({ range: n.range, damage: n.damage, dps: n.damage / n.pause, cone: n.cone }),
    vitamin: (n) => ({
      range: n.range,
      aura: Math.max(c.meta.minAuraMul, 1 - (1 - (n.T.auraMul - n.T.auraStep * (n.level - 1) + n.g.node('auraBoost'))) * (1 + n.g.link) * n.g.mod('auraBonusMul')),
      boost: n.g.mod('auraDamageMul'),
    }),
    // лёд не дольше половины паузы; дойдя до этого предела, слияние не меняет ни лёд, ни паузу
    frost: (n) => {
      const share = c.mutationCaps.freezeShareOfCooldown;
      const cool = (row) => Math.max(row.cooldownMul, n.T.minCooldownMul);
      const long = n.T.freezeSec * n.g.mod('freezeMul') * (1 + n.g.node('freezeTime') + n.g.link);
      const ice = Math.max(...c.towerLevels.slice(0, n.level).map((row) => Math.min(long * row.damageMul ** c.freezeLevelPower, (n.pause * cool(row) * share) / cool(n.L))));
      return { pause: Math.max(n.pause, ice / share), range: n.range, ice };
    },
    patch: (n) => ({
      pause: n.pause,
      range: n.range,
      targets: n.targets,
      hold: n.T.trapSec * n.g.mod('trapSecMul') * n.g.star('trapSecMul'),
      dps: n.T.trapDps * n.L.damageMul * n.capped(n.g.mod('trapDpsMul')) * n.g.star('trapDpsMul') * n.power * n.strong,
    }),
    serum: (n) => ({
      pause: n.pause,
      range: n.range,
      antibodies: Math.round(n.T.antibodyCount * n.g.mod('antibodyMul')) + n.g.starAdd('antibodyAdd'),
      hold: (n.T.trapSec * n.soft + n.g.add('holdAdd')) * n.power * n.g.star('trapSecMul'),
      path: (n.T.antibodyPathPx * n.range) / n.T.range,
      speed: n.T.antibodySpeed,
    }),
    spray: (n) => ({ pause: n.pause, range: n.range, cone: n.cone, knock: n.T.knockPx * n.soft * n.power * n.g.star('knockMul') }),
    probiotic: (n) => {
      const base = n.T.incomeBase * n.T.incomeLevelMul ** (n.level - 1) * n.g.mod('incomeMul') * n.power + n.g.node('harvest');
      return { range: n.range, income: n.g.stars.reduce((x, e) => x * (e.incomeMul ?? 1) + (e.incomeAdd ?? 0), base) };
    },
    drip: (n) => ({
      pause: n.pause,
      strikes: n.g.has('doubleDose') ? 2 : 1,
      damage: n.damage * n.g.skill('centerMul'),
      blast: n.T.blastRadius * n.L.reachMul * n.g.mod('blastMul') * (1 + n.g.node('range')) * n.g.star('blastMul'),
    }),
    vaccine: (n) => ({
      pause: n.pause,
      range: n.range,
      mark: (1 + (n.T.markMul - 1) * n.soft) * n.g.mod('markMul') * n.power + n.g.starAdd('markAdd'),
      seconds: (n.g.has('markSec') ? c.mutations.vaccine.flat().find((m) => m.markSec).markSec : n.T.markSec) * n.g.star('markSecMul'),
    }),
    sorbent: (n) => ({ pause: n.pause, range: n.range, hold: n.T.trapSec * n.soft * n.power * n.g.star('trapSecMul') }),
  };

  /** Величины в отчёте: название, допуск долей, допуск в единицах. Расстояние меряется шагом до 1 пикселя, время — шагом 16 мс. */
  const UNITS = {
    pause: ['пауза, с', 0.01, 0.01],
    range: ['радиус', 0, 1],
    targets: ['целей', 0],
    damage: ['урон', 1e-6],
    fifth: ['пятый выстрел ×', 1e-6],
    puddles: ['луж', 0],
    puddle: ['радиус лужи', 0, 1],
    blast: ['радиус удара', 0, 1],
    seconds: ['держится, с', 0.005, 0.04],
    slow: ['скорость ×', 1e-6],
    tail: ['после лужи, с', 0, 0.02],
    burn: ['ранит в секунду', 0.02],
    pulses: ['ударов', 0],
    hits: ['урон ударов', 1e-6],
    width: ['ширина луча в сторону', 0, 0.5],
    dps: ['в секунду', 0.015],
    cone: ['угол', 0, 0.6],
    aura: ['пауза соседей ×', 0.005],
    boost: ['урон соседей ×', 1e-6],
    ice: ['лёд, с', 0, 0.02],
    hold: ['держит, с', 0, 0.04],
    antibodies: ['антител', 0],
    path: ['путь', 0, 4],
    speed: ['их скорость', 0.02],
    knock: ['отброс', 1e-6],
    income: ['доход', 1e-6],
    strikes: ['ударов капли', 0],
    mark: ['метка ×', 1e-6],
  };

  // ---------------------------------------------------------------- измерения

  /** Стрельба по стоящим мишеням (count штук в 10 пикселях друг от друга): паузы, цели и урон. */
  function shooting(k, make, want, count, gap) {
    k.clear();
    make();
    const foes = Array.from({ length: count }, (_, i) => k.dummy(X + 100 + i * 10, Y));
    const volleys = k.volleys(foes, Math.max(3, Math.ceil(4 / want.pause) + 1), { gap });
    const all = volleys.flatMap((v) => v.losses);
    return { pause: k.between(volleys), first: volleys[0].losses, damage: all[0], fifth: all[4] / all[0] };
  }

  /** Радиус круга удара: в точке удара стоят core мишеней, вокруг — ещё, край каждой на полпикселя дальше края прошлой. at(i) — направление на i-ю, радианы. */
  function circle(k, make, want, { core, at }) {
    k.clear();
    make();
    const x = X + 100;
    const center = Array.from({ length: core }, () => k.dummy(x, Y))[0];
    const around = [];
    for (let i = -8; i <= 8; i++) {
      const d = want + R + i * 0.5;
      around.push(k.dummy(x + Math.cos(at(i)) * d, Y + Math.sin(at(i)) * d));
    }
    k.until(() => center.hp < center.maxHp, 20);
    return k.farthest(around, x, Y) - R;
  }

  /** Угол конуса: на мишень слева (она ближе всех к организму) башня смотрит, остальные стоят по дуге через четверть градуса; ответ — двойной угол последней задетой. */
  function coneAngle(k, make, want, hit, sec) {
    k.clear();
    make();
    const D = 100;
    k.dummy(X - D, Y);
    const size = (Math.asin((R * 0.7) / D) * 180) / Math.PI;
    const arc = [];
    for (let i = -8; i <= 8; i++) {
      const deg = want / 2 + i * 0.25;
      const a = ((deg + size) * Math.PI) / 180;
      const b = k.dummy(X - D * Math.cos(a), Y + (i % 2 ? 1 : -1) * D * Math.sin(a));
      arc.push({ deg, b, x: b.x });
    }
    k.run(sec);
    return 2 * Math.max(...arc.filter(hit).map((p) => p.deg));
  }

  const PROBES = {
    pill(k, make, want) {
      const shots = shooting(k, make, want, 4);
      return { ...shots, targets: shots.first.length, range: k.reach(make) };
    },
    ampule(k, make, want) {
      const shots = shooting(k, make, want, 4);
      return { ...shots, targets: shots.first.length, range: k.reach(make) };
    },
    fizz(k, make, want) {
      return { ...shooting(k, make, want, 1, 0.4), range: k.reach(make), blast: circle(k, make, want.blast, { core: 1, at: (i) => (i % 2 ? 1 : -1) * Math.PI / 2 }) };
    },
    drip(k, make, want) {
      const shots = shooting(k, make, want, 1, 1.2);
      return { ...shots, strikes: shots.first.length, blast: circle(k, make, want.blast, { core: 20, at: (i) => i * 2.4 }) };
    },
    syringe(k, make, want) {
      const shots = shooting(k, make, want, 1, 0.25);
      k.clear();
      make();
      const column = [];
      for (let i = -8; i <= 8; i++) {
        const width = want.width + i * 0.25;
        column.push({ width, b: k.dummy(X + 200 + i * 10, Y + (i % 2 ? 1 : -1) * (width + R * 0.7)) });
      }
      k.run(0.2);
      return { pause: shots.pause, pulses: shots.first.length, hits: shots.first, width: Math.max(...column.filter((p) => p.b.hp < p.b.maxHp).map((p) => p.width)) };
    },
    syrup(k, make, want) {
      const { s } = k;
      /** Один кадр: во сколько раз медленнее своих 60 пикселей в секунду прошла бактерия. */
      const step = (b) => {
        const from = b.travel;
        const t0 = s.elapsed;
        k.frame();
        return (b.travel - from) / (s.elapsed - t0) / 60;
      };
      /** Первая лужа башни; дальше башня молчит. */
      const pour = () => {
        k.clear();
        const t = make();
        k.dummy(X + 100, Y);
        k.until(() => s.puddles.length > 0, 5);
        t.disable(1e3);
        return s.puddles[0];
      };
      k.clear();
      make();
      k.dummy(X + 100, Y);
      const pause = k.pause(() => s.shots, { n: Math.ceil(4 / want.pause), after: () => k.sweep('puddles', 'groundShots') });

      const puddle = pour();
      const born = s.elapsed;
      k.run(0.5);
      const puddles = s.puddles.length;
      const b = k.spawn('coccus', { x: puddle.x, y: Y, hp: 1e7, speed: 60 });
      const edge = [];
      for (let i = -8; i <= 8; i++) {
        const r = want.puddle + i * 0.5;
        edge.push({ r, b: k.spawn('coccus', { x: puddle.x, y: Y + (i % 2 ? 1 : -1) * (r + R * 0.35), speed: 60 }) });
      }
      k.frame();
      const at = edge.map((p) => p.b.travel);
      const slow = step(b);
      const wet = edge.filter((p, i) => p.b.travel - at[i] < 60 * 0.016 * 0.9);
      k.sweep('bacteria');
      const target = k.dummy(puddle.x, Y);
      k.run(1);
      const burn = k.lost(target);
      const seconds = Number.isFinite(k.until(() => !s.puddles.includes(puddle), 60)) ? s.elapsed - born : NaN;

      const second = pour();
      const walker = k.spawn('coccus', { x: second.x, y: Y, hp: 1e7, speed: 60 });
      k.run(0.1);
      k.sweep('puddles', 'groundShots');
      const dried = s.elapsed;
      let tail = 0;
      while (tail < 5 && step(walker) < 0.99) tail = s.elapsed - dried;
      return { pause, range: k.reach(make), puddles, puddle: Math.max(...wet.map((p) => p.r)), slow, burn, seconds, tail };
    },
    antibiotic(k, make, want) {
      const { s } = k;
      k.clear();
      make();
      for (let i = 0; i < 4; i++) k.dummy(X + 100 + i * 10, Y);
      const shots = s.shots;
      k.until(() => s.shots > shots, 1);
      const targets = s.shots - shots;
      const pause = k.pause(() => s.shots, { n: Math.ceil(4 / want.pause) });
      k.clear();
      const t = make();
      const b = k.dummy(X + 100, Y);
      k.until(() => b.hp < b.maxHp, 5);
      t.disable(1e3);
      const from = s.elapsed - 0.016;
      let last = s.elapsed;
      let hp = b.hp;
      k.run(30, () => {
        if (b.hp < hp) last = s.elapsed;
        hp = b.hp;
        return s.elapsed - last < 1;
      });
      const seconds = last - from;
      return { pause, range: k.reach(make), targets, seconds, dps: (b.maxHp - b.hp) / seconds };
    },
    lamp(k, make, want) {
      k.clear();
      make();
      const b = k.dummy(X + 100, Y);
      k.until(() => b.hp < b.maxHp, 2);
      const damage = k.lost(b);
      k.run(10);
      return { damage, dps: k.lost(b) / 10, range: k.reach(make, { count: (f) => f.hp, edge: 0.5 }), cone: coneAngle(k, make, want.cone, (p) => p.b.hp < p.b.maxHp, 0.5) };
    },
    vitamin(k, make, want, { tree }) {
      const { s } = k;
      k.clear();
      make();
      k.tower('pill', X, Y);
      const alone = numbers('pill', { tree });
      const volleys = k.volleys([k.dummy(X + 100, Y)], 9);
      // четыре Таблетки у самой границы радиуса: ускорены только те, что внутри
      k.clear();
      make();
      const rim = [-1.5, -0.5, 0.5, 1.5].map((d) => ({ d, at: [], t: k.tower('pill', X + want.range + d, Y) }));
      k.dummy(X + want.range, Y);
      k.watch('fire', (t) => rim.find((p) => p.t === t)?.at.push(s.elapsed));
      k.run(6);
      const fast = rim.filter((p) => (p.at[p.at.length - 1] - p.at[0]) / (p.at.length - 1) < alone.pause * 0.99);
      return { aura: k.between(volleys) / alone.pause, boost: volleys[0].losses[0] / alone.damage, range: want.range + Math.max(...fast.map((p) => p.d)) };
    },
    frost(k, make) {
      const { s } = k;
      k.clear();
      make();
      let foe = k.dummy(X + 80, Y);
      const pause = k.pause(() => s.freezes, { n: 2, after: () => {
        if (!foe.frozen) return;
        s.removeBacterium(foe);
        foe = k.dummy(X + 80, Y);
      } });
      k.clear();
      make();
      return { pause, ice: k.still(k.spawn('coccus', { x: X + 80, y: Y, speed: 40 })), range: k.reach(make, { count: () => s.freezes }) };
    },
    patch(k, make) {
      const { s } = k;
      k.clear();
      make();
      const foes = [0, 1, 2, 3].map((i) => k.dummy(X + 100 + i * 10, Y));
      const made = s.trapsMade;
      k.until(() => s.trapsMade > made, 1);
      const targets = foes.filter((b) => b.trapped).length;
      k.clear();
      make();
      k.dummy(X + 100, Y);
      const pause = k.pause(() => s.trapsMade, { n: 2 });
      k.clear();
      make();
      const b = k.spawn('coccus', { x: X + 100, y: Y, hp: 1e7, speed: 40 });
      const hold = k.still(b);
      return { pause, targets, hold, dps: (b.maxHp - b.hp) / hold, range: k.reach(make, { count: () => s.trapsMade }) };
    },
    serum(k, make) {
      const { s } = k;
      k.clear();
      make();
      k.dummy(X + 100, Y, { kind: 'armored' });
      const pause = k.pause(() => s.shots, { n: 2, after: () => k.sweep('antibodies') });
      // держит одно антитело: остальные убраны, новых башня не пускает, чтобы не подхватили бактерию следом
      k.clear();
      const t = make();
      const made = s.antibodiesMade;
      const big = k.spawn('armored', { x: X + 100, y: Y, hp: 1e7, speed: 40 });
      k.until(() => big.held, 3);
      const antibodies = s.antibodiesMade - made;
      t.disable(1e3);
      k.sweep('antibodies');
      const hold = k.still(big);
      // без бактерии на пути антитело проходит весь свой путь
      k.clear();
      make();
      const lure = k.dummy(X + 100, Y, { kind: 'armored' });
      k.until(() => s.antibodies.length > 0, 1);
      s.removeBacterium(lure);
      const ab = s.antibodies[0];
      const from = { x: ab.x, t: s.elapsed };
      let to = from;
      k.until(() => {
        if (!s.antibodies.includes(ab)) return true;
        to = { x: ab.x, t: s.elapsed };
        return false;
      }, 60);
      return { pause, antibodies, hold, path: to.x - from.x, speed: (to.x - from.x) / (to.t - from.t), range: k.reach(make) };
    },
    spray(k, make, want) {
      const { s } = k;
      k.clear();
      make();
      const b = k.dummy(X - 80, Y);
      let knock = 0;
      const pause = k.pause(() => s.knocks, { n: 2, after: () => {
        if (Math.abs(b.x - (X - 80)) < 0.01) return;
        knock ||= b.x - (X - 80); // первый отброс: каждый следующий слабее
        k.move(b, X - 80);
      } });
      return { pause, knock, range: k.reach(make, { count: () => s.knocks, edge: 0.5 }), cone: coneAngle(k, make, want.cone, (p) => p.b.x !== p.x, 0.1) };
    },
    probiotic(k, make, want) {
      const { s } = k;
      k.clear();
      make();
      const had = s.coins + s.incomePool;
      k.wave(1);
      const income = (s.coins + s.incomePool - had) / c.economy.rewardCurve[0][1];
      k.hold();
      k.clear();
      const t = make();
      let range = NaN;
      for (let i = -4; i <= 4; i++) {
        const xp = t.xp;
        s.killBacterium(k.dummy(X + want.range + R + i * 0.5, Y));
        if (t.xp > xp) range = want.range + i * 0.5;
      }
      return { income, range };
    },
    vaccine(k, make) {
      const { s } = k;
      k.clear();
      make();
      k.dummy(X + 80, Y);
      const pause = k.pause(() => s.markPulses, { n: 2 });
      k.clear();
      const t = make();
      const b = k.dummy(X + 80, Y);
      const pulses = s.markPulses;
      k.until(() => s.markPulses > pulses, 1);
      t.disable(1e3);
      const from = s.elapsed;
      const mark = k.strike(b);
      k.until(() => k.strike(b) < mark, 60);
      return { pause, mark, seconds: s.elapsed - from, range: k.reach(make, { count: () => s.markPulses }) };
    },
    sorbent(k, make) {
      const { s } = k;
      k.clear();
      make();
      k.dummy(X + 80, Y);
      const pause = k.pause(() => s.pullsMade, { n: 2 });
      // одно стягивание: на высоких уровнях башня тянет чаще, чем отпускает
      k.clear();
      const t = make();
      const b = k.spawn('coccus', { x: X + 80, y: Y, speed: 40 });
      k.until(() => b.held, 1);
      t.disable(1e3);
      return { pause, hold: k.still(b), range: k.reach(make, { count: () => s.pullsMade }) };
    },
  };

  /** Измеряет башню вида `opts` (уровень, модификации, ранг, древо) и сверяет каждое число с правилом. */
  function compare(k, id, what, opts) {
    k.h.setProgress(opts.tree ?? {});
    const want = RULES[id](numbers(id, opts));
    const got = PROBES[id](k, () => k.tower(id, X, Y, { ...opts, aim: id === 'syringe' ? 0 : undefined }), want, opts);
    const parts = {};
    for (const [key, value] of Object.entries(want)) {
      const [name, tol, abs] = UNITS[key];
      if (Array.isArray(value)) value.forEach((v, i) => (parts[`удар ${i + 1}`] = [got[key][i], v, tol, abs]));
      else parts[name] = [got[key], value, tol, abs];
    }
    k.all(what, parts);
  }

  // ---------------------------------------------------------------- опыты

  const party = (k) => k.start({ level: 15 }); // на уровне 15 открыты VIII и ★8, а его условие башен не касается

  for (const id of TOWERS) {
    const tower = kit.name('tower', id);
    test('уровни слияния', tower, (k) => {
      party(k);
      ROMAN.forEach((roman, i) => compare(k, id, `${roman} уровень`, { level: i + 1 }));
    });
  }

  for (const id of TOWERS) {
    const tower = kit.name('tower', id);
    test('модификации', tower, (k) => {
      party(k);
      c.mutations[id].forEach((pair, tier) => {
        for (const { id: pick } of pair) {
          for (let copies = 1; copies <= 4; copies++) compare(k, id, `«${k.name('mut', pick)}»${copies > 1 ? `, копий ${copies}` : ''}`, { level: c.mutationLevels[tier], picks: Array(copies).fill(pick) });
        }
      });
      const all = c.mutations[id].flat().map((m) => m.id);
      compare(k, id, 'все вместе', { level: 5, picks: all });
      compare(k, id, 'все вместе, взятые в обратном порядке', { level: 5, picks: [...all].reverse() });
    });
  }

  for (const id of TOWERS) {
    const tower = kit.name('tower', id);
    test('ранги', tower, (k) => {
      party(k);
      for (let rank = 1; rank <= c.ranks.thresholds.length; rank++) compare(k, id, `★${rank}`, { rank });
    });
  }

  for (const id of TOWERS) {
    const tower = kit.name('tower', id);
    test('узлы древа', tower, (k) => {
      party(k);
      const own = Object.entries(c.meta.upgrades).filter(([, u]) => u.branch === id && u.effect !== 'price' && u.effect !== 'key');
      for (const [node, u] of own) {
        compare(k, id, `«${k.name('upg', node)}», 1 уровень`, { tree: { [node]: 1 } });
        compare(k, id, `«${k.name('upg', node)}», все ${u.prices.length}`, { tree: { [node]: u.prices.length } });
      }
      const { sectors } = c.meta.network;
      const before = `${sectors[sectors.indexOf(id) - 1]}Link`;
      if (c.meta.upgrades[before]) compare(k, id, `«${k.name('upg', before)}» предыдущей башни по кругу`, { tree: { [before]: c.meta.upgrades[before].prices.length } });
      compare(k, id, `«${k.name('upg', 'damage')}», все ${c.meta.upgrades.damage.prices.length}`, { tree: { damage: c.meta.upgrades.damage.prices.length } });
      const all = Object.fromEntries([...own.map(([node, u]) => [node, u.prices.length]), ['damage', c.meta.upgrades.damage.prices.length]]);
      compare(k, id, 'вся ветка, VIII уровень, ★8', { level: 8, rank: 8, tree: all });
    });
  }
})();
