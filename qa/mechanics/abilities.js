/* global window */
/**
 * Особые свойства башен: кого башня выбирает целью, что делают модификации-умения, ключевые узлы древа и умения рангов ★4 и ★8.
 * Каждое свойство проверяется на мишенях: действует, действует ровно столько, сколько сказано в таблице, и не действует там, где не должно.
 */
(() => {
  const { kit, test } = window.__mech;
  const { c } = kit;
  const X = 1000;
  const Y = 700;
  const R = c.types.coccus.radius;
  const section = 'свойства башен';
  const tower = (id) => kit.name('tower', id);
  const mut = (id) => `«${kit.name('mut', id)}»`;
  const keyNode = (id) => `«${kit.name('upg', `${id}Key`)}»`;
  const spec = (id, pick) => c.mutations[id].flat().find((m) => m.id === pick);
  const own = (id) => ({ [`${id}Key`]: 1 });

  /** Кого башня (или башни) ударила первой: подпись мишени из { подпись: настройки мишени }. */
  function chosen(k, make, foes, max = 10) {
    k.clear();
    make();
    const list = Object.entries(foes).map(([tag, f]) => ({ tag, b: k.dummy(f.x, f.y ?? Y, f) }));
    const hurt = () => list.filter(({ b }) => b.hp < b.maxHp);
    k.until(() => hurt().length > 0, max);
    return hurt().map(({ tag }) => tag).join(', ') || 'никого';
  }

  /** Один залп: сколько прочности потеряла каждая мишень. after — сколько секунд ещё ждать после первого попадания. */
  function volley(k, make, foes, after = 0) {
    k.clear();
    const t = make();
    const list = foes.map((f) => k.dummy(f.x, f.y ?? Y, f));
    const shots = k.s.shots;
    k.until(() => k.s.shots > shots, 5);
    if (!t.isBeam) t.disable(1e3); // у Шприца выключение обрывает серию ударов
    k.until(() => list.some((b) => b.hp < b.maxHp), 5);
    k.run(after);
    return list.map((b) => b.maxHp - b.hp);
  }

  /** Сколько секунд держится состояние on(): ждёт, пока оно начнётся, и считает до конца. */
  function lasts(k, on, wait = 5, max = 60) {
    k.until(on, wait);
    if (!on()) return 0;
    const from = k.s.elapsed;
    k.until(() => !on(), max);
    return k.s.elapsed - from;
  }

  // ---------------------------------------------------------------- Таблетка, Ампула, броня

  test(section, `${tower('pill')}: кого бьёт`, (k) => {
    k.start({ level: 15 });
    const foes = { 'дальняя, крепкая': { x: X + 150, hp: 2e6 }, 'ближняя к организму': { x: X - 100, hp: 1e6 } };
    k.same('без модификаций бьёт', chosen(k, () => k.tower('pill'), foes), 'ближняя к организму');
    k.same(`${mut('pillHunter')} бьёт`, chosen(k, () => k.tower('pill', X, Y, { level: 4, picks: ['pillHunter'] }), foes), 'дальняя, крепкая');
  });

  test(section, `${tower('ampule')}: бьёт самую прочную сейчас`, (k) => {
    k.start({ level: 15 });
    const foes = { целая: { x: X + 150, hp: 1e6 }, 'крупная, но раненая': { x: X - 100, hp: 2e6 } };
    k.clear();
    k.tower('ampule');
    const whole = k.dummy(foes.целая.x, Y, foes.целая);
    const hurt = k.dummy(X - 100, Y, { hp: 2e6 });
    hurt.hp = 5e5;
    k.until(() => whole.hp < 1e6 || hurt.hp < 5e5, 10);
    k.same('урон целой, у которой прочности больше', 1e6 - whole.hp, c.towers.ampule.damage, 1e-6);
    k.same('урон раненой', 5e5 - hurt.hp, 0);
    const twin = volley(k, () => k.tower('ampule', X, Y, { level: 4, picks: ['ampuleTwin'] }), [{ x: X + 100, hp: 3e6 }, { x: X + 150, hp: 1e6 }, { x: X + 200, hp: 2e6 }], 0.3);
    k.same(`${mut('ampuleTwin')}: задеты первая и вторая по прочности`, twin.map((d) => (d > 0 ? 'да' : 'нет')).join(' '), 'да нет да');
  });

  test(section, 'Броня вычитается из удара, «Бронебойность» её не замечает', (k) => {
    k.start({ level: 15 });
    const armor = c.types.armored.armor;
    for (const [id, pick] of [['pill', 'pillPierce'], ['ampule', 'ampulePierce'], ['syringe', 'syringePierce']]) {
      for (const level of [2, 8]) {
        const hit = (picks) => volley(k, () => k.tower(id, X, Y, { level, picks, aim: id === 'syringe' ? 0 : undefined }), [{ x: X + 120, kind: 'armored', ward: null }])[0];
        const damage = c.towers[id].damage * c.towerLevels[level - 1].damageMul;
        k.same(`${tower(id)}, уровень ${level}, броня ${armor}: удар`, hit([]), k.throughArmor(damage, armor), 1e-6);
        k.same(`${tower(id)}, уровень ${level}, ${mut(pick)}: удар`, hit([pick]), damage * (spec(id, pick).damageMul ?? 1), 1e-6);
      }
    }
    const b = k.dummy(X, Y, { kind: 'armored', ward: null });
    k.same('удар слабее брони снимает четверть', k.strike(b, { damage: 2 }), 2 * c.combat.armorMinShare, 1e-6);
  });

  test(section, `${keyNode('pill')}`, (k) => {
    k.start({ level: 15, tree: own('pill') });
    const { damageShare, rangePx } = c.keyNodes.pill;
    const shot = (d) => volley(k, () => k.tower('pill'), [{ x: X - 100 }, { x: X - 100 + d }, { x: X - 100 + d, y: Y + 5 }]);
    const near = shot(rangePx - 5);
    k.all('соседи ближе предела', { цель: [near[0], c.towers.pill.damage, 1e-6], 'первый сосед': [near[1], c.towers.pill.damage * damageShare, 1e-6], 'второй сосед': [near[2], 0] });
    k.same('сосед дальше предела', shot(rangePx + 5)[1], 0);
  });

  test(section, `${keyNode('ampule')}`, (k) => {
    k.start({ level: 15, tree: own('ampule') });
    const { radiusPx, damageShare } = c.keyNodes.ampule;
    const { damage } = c.towers.ampule;
    k.clear();
    k.tower('ampule');
    // цель — самая прочная сейчас, и выстрел её убивает
    const dead = k.dummy(X + 150, Y, { hp: damage * 0.95 });
    const inside = k.dummy(X + 150 + radiusPx + R - 2, Y, { hp: damage * 0.9 });
    const outside = k.dummy(X + 150 - radiusPx - R - 2, Y, { hp: damage * 0.85 });
    k.until(() => dead.hp <= 0, 5);
    k.all('взрыв на месте убитой', { 'сосед в радиусе потерял': [inside.maxHp - inside.hp, damage * damageShare, 1e-6], 'сосед за радиусом': [outside.maxHp - outside.hp, 0] });
    const alive = volley(k, () => k.tower('ampule'), [{ x: X + 100, hp: 1e7 }, { x: X + 130, hp: 1e6 }]);
    k.same('цель выжила: взрыва нет, сосед цел', alive[1], 0);
  });

  test(section, `${tower('ampule')}: ранги против боссов`, (k) => {
    k.start({ level: 15 });
    for (const rank of [3, 4, 7, 8]) {
      const shot = (foe) => volley(k, () => k.tower('ampule', X, Y, { rank }), [foe])[0];
      const mul = c.ranks.byTower.ampule.slice(0, rank).reduce((x, e) => e.bossMul ?? x, 1);
      k.same(`★${rank}: по мини-боссу сильнее, чем по бактерии, во столько раз`, shot({ x: X + 150, boss: 'rodLeader', ward: null, }) / shot({ x: X + 150 }), mul, 1e-6);
    }
  });

  // ---------------------------------------------------------------- Шипучка

  test(section, `${tower('fizz')}: пять ближайших к центру — полный урон`, (k) => {
    k.start({ level: 15 });
    const { damage, blastFullTargets, blastRestMul } = c.towers.fizz;
    const foes = Array.from({ length: 8 }, (_, i) => ({ x: X + 100, y: Y + i * 8 }));
    const lost = volley(k, () => k.tower('fizz'), foes);
    k.same('полный урон получили', lost.filter((d) => Math.abs(d - damage) < 1e-6).length, blastFullTargets);
    k.same('остальные три — долю', lost.filter((d) => Math.abs(d - damage * blastRestMul) < 1e-6).length, 3);
    k.same('шестая по близости получила', lost[5], damage * blastRestMul, 1e-6);
    const top = volley(k, () => k.tower('fizz', X, Y, { rank: 8 }), foes);
    k.same('★8: центру во столько раз больше, чем соседу', top[0] / top[1], c.ranks.byTower.fizz[7].centerMul, 1e-6);
  });

  test(section, `${mut('fizzChain')} ${tower('fizz')}`, (k) => {
    k.start({ level: 15 });
    const make = () => k.tower('fizz', X, Y, { level: 4, picks: ['fizzChain'] });
    const L = c.towerLevels[3];
    const damage = c.towers.fizz.damage * L.damageMul;
    const blast = c.towers.fizz.blastRadius * L.reachMul;
    k.clear();
    make();
    const a = k.dummy(X + 100, Y);
    const rim = k.dummy(X + 100, Y + blast * 0.7 + R + 4);
    const v = k.volleys([a], 2, { gap: 0.05 });
    k.all('второй взрыв', { 'через, с': [v[1].at - v[0].at, 0.3, 0, 0.02], урон: [v[1].losses[0] / v[0].losses[0], 0.6, 1e-6], 'первый удар': [v[0].losses[0], damage, 1e-6] });
    k.same('сосед у края первого взрыва: второй меньше и его не достаёт, ударов', (rim.maxHp - rim.hp) / damage, 1, 1e-6);
  });

  test(section, `${mut('fizzAcid')} ${tower('fizz')}`, (k) => {
    k.start({ level: 15 });
    const { acidMul, acidSec } = spec('fizz', 'fizzAcid');
    k.clear();
    const t = k.tower('fizz', X, Y, { level: 4, picks: ['fizzAcid'] });
    const foes = Array.from({ length: 7 }, (_, i) => k.dummy(X + 100, Y + i * 8));
    k.until(() => foes[0].hp < foes[0].maxHp, 5);
    t.disable(1e3);
    k.same('удар любой башни по первой мишени ×', k.strike(foes[0]), acidMul, 1e-6);
    k.same('по пятой ×', k.strike(foes[4]), acidMul, 1e-6);
    k.same('по шестой ×', k.strike(foes[5]), 1, 1e-6);
    k.same('держится, с', lasts(k, () => k.strike(foes[0]) > 1), acidSec, 0, 0.04);
  });

  test(section, `${mut('fizzFull')} ${tower('fizz')}`, (k) => {
    k.start({ level: 15 });
    const { blastFullTargets, blastRestMul } = c.towers.fizz;
    const damage = c.towers.fizz.damage * c.towerLevels[2].damageMul;
    const foes = Array.from({ length: 13 }, (_, i) => ({ x: X + 100, y: Y + i * 3 }));
    const lost = (picks) => volley(k, () => k.tower('fizz', X, Y, { level: 3, picks }), foes).map((d) => d / damage);
    const full = (list) => list.filter((d) => Math.abs(d - 1) < 1e-6).length;
    const plain = lost([]);
    const wide = lost(['fizzFull']);
    k.all('полный урон получили', { 'без свойства': [full(plain), blastFullTargets], 'со свойством': [full(wide), blastFullTargets + spec('fizz', 'fizzFull').fullTargetsAdd] });
    k.same('одиннадцатая по близости получила', wide[10], blastRestMul, 1e-6);
  });

  test(section, `${mut('fizzFoam')} ${tower('fizz')}`, (k) => {
    k.start({ level: 15 });
    const { foamSec, foamFactor } = spec('fizz', 'fizzFoam');
    const blasted = (picks, kind) => {
      k.clear();
      const t = k.tower('fizz', X, Y, { level: 3, picks });
      const b = k.spawn(kind, { x: X + 120, y: Y, hp: 1e7, speed: 30 });
      k.until(() => b.hp < b.maxHp, 8);
      t.disable(1e3);
      return b;
    };
    const wet = blasted(['fizzFoam'], 'coccus');
    k.same('скорость после взрыва ×', k.speed(wet, 0.5) / 30, foamFactor, 0.02);
    k.same('действует, с', 0.5 + lasts(k, () => wet.slowed), foamSec, 0, 0.05);
    k.same('без свойства скорость прежняя', k.speed(blasted([], 'coccus'), 0.5) / 30, 1, 0.02);
    k.same('Слизню всё равно', k.speed(blasted(['fizzFoam'], 'slick'), 0.5) / 30, 1, 0.02);
  });

  test(section, `${mut('pillWeaken')} ${tower('pill')}`, (k) => {
    k.start({ level: 15 });
    const { acidMul, acidSec } = spec('pill', 'pillWeaken');
    k.clear();
    const t = k.tower('pill', X, Y, { level: 3, picks: ['pillWeaken'] });
    const near = k.dummy(X + 100, Y);
    const far = k.dummy(X + 130, Y);
    k.until(() => near.hp < near.maxHp, 5);
    t.disable(1e3);
    k.same('удар любой башни по раненой ×', k.strike(near), acidMul, 1e-6);
    k.same('по соседней ×', k.strike(far), 1, 1e-6);
    k.same('держится, с', lasts(k, () => k.strike(near) > 1), acidSec, 0, 0.04);
  });

  test(section, `${keyNode('fizz')}`, (k) => {
    k.start({ level: 15, tree: own('fizz') });
    const { shards, damageShare, rangeMul } = c.keyNodes.fizz;
    const { damage, blastRadius } = c.towers.fizz;
    const at = (d) => ({ x: X + 100, y: Y + d + R });
    const lost = volley(k, () => k.tower('fizz'), [{ x: X + 100 }, ...[5, 15, 25, 35, 45].map((d) => at(blastRadius + d))]);
    k.same('осколков', lost.slice(1).filter((d) => d > 0).length, shards);
    k.same('урон осколка', lost[1], damage * damageShare, 1e-6);
    k.same('пятый сосед цел', lost[5], 0);
    const far = volley(k, () => k.tower('fizz'), [{ x: X + 100 }, at(blastRadius * rangeMul - 2)]);
    const beyond = volley(k, () => k.tower('fizz'), [{ x: X + 100 }, at(blastRadius * rangeMul + 2)]);
    k.all('дальность осколков', { 'у предела урон': [far[1], damage * damageShare, 1e-6], 'за пределом': [beyond[1], 0] });
  });

  // ---------------------------------------------------------------- Шприц

  test(section, `${tower('syringe')}: луч, поворот, ${mut('syringeTwin')}`, (k) => {
    k.start({ level: 15 });
    const { damage, beamPulses } = c.towers.syringe;
    const full = damage * beamPulses;
    const cross = [{ x: X + 150 }, { x: X + 2000 }, { x: X - 150 }, { x: X, y: Y + 150 }, { x: X, y: Y - 150 }];
    const plain = volley(k, () => k.tower('syringe', X, Y, { aim: 0 }), cross, 0.5);
    k.all('луч вправо', { рядом: [plain[0], full, 1e-6], 'в 2000 пикселях': [plain[1], full, 1e-6], сзади: [plain[2], 0], снизу: [plain[3], 0], сверху: [plain[4], 0] });
    const L = c.towerLevels[3];
    const both = volley(k, () => k.tower('syringe', X, Y, { level: 4, picks: ['syringeTwin'], aim: 0 }), cross, 1);
    const four = damage * L.damageMul * (beamPulses + L.pulsesAdd);
    k.all(`${mut('syringeTwin')}: второй луч под прямым углом`, { вправо: [both[0], four, 1e-6], вниз: [both[3], four, 1e-6], влево: [both[2], 0], вверх: [both[4], 0] });
    const a = Math.PI / 8;
    const turned = volley(k, () => {
      const t = k.tower('syringe', X, Y, { aim: 0 });
      t.rotateAim(1);
      return t;
    }, [{ x: X + 200 * Math.cos(a), y: Y + 200 * Math.sin(a) }, { x: X + 200 }], 0.5);
    k.all('поворот на 22,5°', { 'на новой линии': [turned[0], full, 1e-6], 'на старой': [turned[1], 0] });
  });

  test(section, `${keyNode('syringe')}`, (k) => {
    k.start({ level: 15, tree: own('syringe') });
    const { armorBreakSec } = c.keyNodes.syringe;
    const armor = c.types.armored.armor;
    k.clear();
    k.tower('syringe', X, Y, { aim: 0 });
    const [second, first] = [k.dummy(X + 300, Y, { kind: 'armored', ward: null }), k.dummy(X + 120, Y, { kind: 'armored', ward: null })];
    k.until(() => first.hp < first.maxHp, 3);
    k.all('удар 10 по броне', { 'первая на луче': [k.strike(first, { damage: 10 }), 10, 1e-6], вторая: [k.strike(second, { damage: 10 }), 10 - armor, 1e-6] });
    for (const t of k.s.towers) t.disable(1e3);
    k.same('без брони, с', lasts(k, () => k.strike(first, { damage: 10 }) > 9.9), armorBreakSec, 0, 0.04);
    // жёсткое свойство бронированной («только бронебойные»): пока брони нет, её ранят все
    k.clear();
    k.tower('syringe', X, Y, { aim: 0 });
    const hard = k.dummy(X + 120, Y, { kind: 'armored', ward: 'pierce' });
    k.same('бронированную до удара Таблетка не ранит', k.strike(hard), 0);
    k.until(() => hard.hp < hard.maxHp, 3);
    k.same('после удара ранит', k.strike(hard), 1, 1e-6);
  });

  // ---------------------------------------------------------------- Сироп

  test(section, `${tower('syrup')}: лужа поверх лужи не льётся`, (k) => {
    k.start({ level: 15 });
    k.clear();
    k.tower('syrup');
    k.dummy(X + 100, Y);
    const shots = k.s.shots;
    k.run(c.towers.syrup.puddleSec - 0.5);
    k.same('бросков, пока лужа держится', k.s.shots - shots, 1);
    k.run(1.5);
    k.same('бросков, когда она высохла', k.s.shots - shots, 2);
    k.clear();
    k.tower('syrup');
    k.tower('syrup', X, Y + 40);
    k.dummy(X + 100, Y);
    const two = k.s.shots;
    k.run(4);
    k.same('две башни у одной бактерии: луж', k.s.shots - two, 1);
    /** Одна башня пролила лужу, рядом поставили другую: какие лужи лежат через секунду после её броска. */
    const after = (first, second) => {
      k.clear();
      k.tower('syrup', X, Y, first);
      k.dummy(X + 100, Y);
      k.until(() => k.s.puddles.length > 0, 5);
      k.tower('syrup', X, Y + 40, second);
      k.run(1);
      return k.s.puddles.map((p) => Math.round(p.radius)).join(' ');
    };
    const wide = (level) => Math.round(c.towers.syrup.puddleRadius * c.towerLevels[level - 1].reachMul);
    k.same('на лужу I уровня легла лужа IV: радиусы луж', after({}, { level: 4 }), `${wide(4)}`);
    k.same('на лужу IV уровня I не льёт: радиусы луж', after({ level: 4 }, {}), `${wide(4)}`);
  });

  test(section, `${mut('syrupTwin')} и ${keyNode('syrup')}: место второй лужи`, (k) => {
    /** Где лежат лужи одного броска по стоящей бактерии, пикселей впереди неё (меньше нуля — позади). */
    const spots = (opts) => {
      k.clear();
      const b = k.dummy(X + 100, Y);
      const t = k.tower('syrup', X, Y, opts);
      k.until(() => k.s.puddles.length >= t.stats.puddleCount, 3);
      return { ahead: k.s.puddles.map((p) => b.x - p.x).sort((p, q) => q - p), radius: t.stats.puddleRadius };
    };
    const rows = (what, { ahead, radius }) => k.all(what, { луж: [ahead.length, 2], 'первая впереди бактерии на': [ahead[0], c.towers.syrup.puddleLeadPx, 0, 1], 'вторая за первой на': [ahead[0] - ahead[1], radius * 1.6, 0, 1] });
    k.start({ level: 15 });
    rows(`IV уровень, ${mut('syrupTwin')}`, spots({ level: 4, picks: ['syrupTwin'] }));
    k.start({ level: 15, tree: own('syrup') });
    rows(`I уровень, ${keyNode('syrup')}`, spots({}));
  });

  test(section, `${mut('syrupCaustic')} лужа и ${keyNode('syrup')}`, (k) => {
    const burn = spec('syrup', 'syrupCaustic').poisonPerSec;
    /** Потеря прочности за секунду в луже с такими покупками. */
    const wet = (opts, foe = {}) => {
      k.clear();
      const t = k.tower('syrup', X, Y, { level: 4, picks: ['syrupCaustic'], ...opts });
      const bait = k.dummy(X + 100, Y);
      k.until(() => k.s.puddles.length > 0, 5);
      t.disable(1e3);
      k.s.removeBacterium(bait);
      const b = k.dummy(k.s.puddles[0].x, Y, foe);
      // Прыгун выходит со случайным временем до прыжка: за секунду замера он не должен выпрыгнуть из лужи
      b.leapClock = 0;
      k.run(1);
      return k.lost(b);
    };
    k.start({ level: 15 });
    k.same('ранит в секунду', wet({}), burn, 0.02);
    k.same('от уровня башни не зависит', wet({ level: 8 }), burn, 0.02);
    k.same('броня не помогает', wet({}, { kind: 'armored', ward: null }), burn, 0.02);
    k.same('ранит и того, кого лужа не замедляет (Прыгун)', wet({}, { kind: 'leaper' }), burn, 0.02);
    k.start({ level: 15, tree: { damage: 10 } });
    k.same(`«${k.name('upg', 'damage')}» увеличивает её урон ×`, wet({}) / burn, 1 + c.meta.upgrades.damage.perLevel * 10, 0.02);
    const puddles = (picks) => {
      k.clear();
      k.tower('syrup', X, Y, { level: 4, picks });
      k.dummy(X + 100, Y);
      k.run(1.5);
      return k.s.puddles;
    };
    k.start({ level: 15, tree: own('syrup') });
    const pair = puddles([]);
    k.same(`${keyNode('syrup')}: луж`, pair.length, 2);
    k.yes('вторая лежит впереди первой', pair.length === 2 && pair[1].x < pair[0].x, `${k.show(pair[0]?.x - pair[1]?.x)} пикселей к организму`);
    k.same(`вместе с ${mut('syrupTwin')}: луж`, puddles(['syrupTwin']).length, 3);
  });

  // ---------------------------------------------------------------- Антибиотик

  test(section, `${tower('antibiotic')}: яд`, (k) => {
    k.start({ level: 15 });
    const { dotPerSec, dotSec } = c.towers.antibiotic;
    /** Бактерия, которую башня только что отравила; башня больше не стреляет. */
    const poisoned = (foe, opts) => {
      k.clear();
      const t = k.tower('antibiotic', X, Y, opts);
      const b = k.dummy(X + 100, Y, foe);
      k.until(() => b.poisoned, 5);
      t.disable(1e3);
      return b;
    };
    const armored = poisoned({ kind: 'armored', ward: null });
    k.run(1);
    k.same('бронированная теряет в секунду', k.lost(armored), dotPerSec, 0.03);
    const regen = poisoned({ kind: 'regen' });
    regen.hp = regen.maxHp / 2;
    const hp = regen.hp;
    k.run(2);
    k.yes('отравленный Регенератор не лечится', regen.hp < hp, `прочность изменилась на ${k.show(regen.hp - hp)}`);
    k.run(dotSec);
    const clean = regen.hp;
    k.run(1);
    k.same('без яда лечится, доля прочности в секунду', (regen.hp - clean) / regen.maxHp, c.types.regen.regenShare, 0.03);
    // повторный яд: берётся сильнейший, время — до полного
    const b = poisoned({});
    k.run(3);
    b.poison(dotPerSec / 2, dotSec);
    k.lost(b);
    k.run(1);
    k.same('слабый яд поверх сильного: в секунду', k.lost(b), dotPerSec, 0.03);
    k.same('время яда продлилось до полного, осталось с', lasts(k, () => b.poisoned), dotSec - 1, 0, 0.05);
  });

  test(section, `${tower('antibiotic')}: сначала без яда`, (k) => {
    k.start({ level: 15 });
    k.clear();
    k.tower('antibiotic');
    const foes = [k.dummy(X - 100, Y), k.dummy(X, Y - 100), k.dummy(X + 100, Y)];
    const order = [];
    k.run(5, () => foes.forEach((b, i) => b.poisoned && !order.includes(i) && order.push(i)));
    k.same('порядок отравления', order.join(' '), '0 1 2');
  });

  test(section, `${keyNode('antibiotic')}`, (k) => {
    k.start({ level: 15, tree: own('antibiotic') });
    const { rangePx } = c.keyNodes.antibiotic;
    const { dotPerSec, dotSec } = c.towers.antibiotic;
    const pass = (d) => {
      k.clear();
      const t = k.tower('antibiotic');
      const first = k.dummy(X - 100, Y);
      k.until(() => first.poisoned, 5);
      t.disable(1e3);
      const near = k.dummy(X - 100 + d, Y);
      const far = k.dummy(X - 100 + d + 30, Y);
      k.run(2);
      k.s.killBacterium(first);
      return { near, far };
    };
    const { near, far } = pass(rangePx - 2);
    k.lost(near);
    k.run(1);
    k.all('яд перешёл на ближайшую', { 'в секунду': [k.lost(near), dotPerSec, 0.03], 'осталось, с': [1 + lasts(k, () => near.poisoned), dotSec - 2, 0, 0.06], 'дальней бактерии': [far.maxHp - far.hp, 0] });
    k.same('дальше предела не переходит', pass(rangePx + 2).near.poisoned, false);
  });

  // ---------------------------------------------------------------- Лампа

  test(section, `${tower('lamp')} показывает Скрытных`, (k) => {
    k.start({ level: 15 });
    const share = c.types.stealth.stealth;
    const reach = (make) => k.reach(make, { kind: 'stealth' });
    k.same('Таблетка видит Скрытную на доле радиуса', reach(() => k.tower('pill')) / c.towers.pill.range, share, 0, 0.01);
    const lit = () => {
      k.tower('lamp', X + 60, Y + 60);
      return k.tower('pill');
    };
    // у Лампы рядом с Таблеткой радиус 200: Скрытная входит в него раньше, чем в радиус Таблетки
    k.same('рядом с Лампой видит на полном радиусе', reach(lit), c.towers.pill.range, 0, 1);
    k.clear();
    const lamp = k.tower('lamp');
    const b = k.dummy(X + 150, Y, { kind: 'stealth' });
    k.run(0.5);
    lamp.disable(1e3);
    k.same('после выхода из света видна ещё, с', lasts(k, () => b.lit), c.towers.lamp.lightSec, 0, 0.04);
  });

  test(section, `${keyNode('lamp')}`, (k) => {
    k.start({ level: 15, tree: own('lamp') });
    k.clear();
    const lamp = k.tower('lamp');
    // цель светильника слева, мишень справа: в круге, но вне луча
    k.dummy(X - 100, Y);
    const b = k.dummy(X + 150, Y);
    const out = k.dummy(X + c.towers.lamp.range + R + 3, Y + 1);
    k.run(0.2);
    k.all('удар любой башни ×', { 'в круге вне луча': [k.strike(b), c.keyNodes.lamp.damageMul, 1e-6], 'за кругом': [k.strike(out), 1, 1e-6] });
    lamp.disable(1e3);
    k.same('держится после выхода, с', lasts(k, () => k.strike(b) > 1.01), c.towers.lamp.lightSec, 0, 0.04);
  });

  // ---------------------------------------------------------------- Витамин, Пробиотик

  test(section, `${tower('vitamin')}: кого ускоряет`, (k) => {
    k.start({ level: 15 });
    const mul = c.towers.vitamin.auraMul;
    for (const id of Object.keys(c.towers)) {
      if (['vitamin', 'probiotic'].includes(id)) continue;
      const pause = (vitamins) => {
        k.clear();
        for (const at of vitamins) k.tower('vitamin', ...at);
        return k.tempo(id);
      };
      const alone = pause([]);
      const want = c.mutationCaps.auraExcluded.includes(id) ? 1 : mul;
      k.all(tower(id), { 'пауза рядом с Витамином ×': [pause([[X + 50, Y + 50]]) / alone, want, 0.015], 'с двумя ×': [pause([[X + 50, Y + 50], [X - 50, Y + 50]]) / alone, want, 0.015] });
    }
  });

  test(section, `${tower('vitamin')}: выключенный не ускоряет`, (k) => {
    k.start({ level: 15 });
    k.clear();
    const v = k.tower('vitamin', X, Y + 80);
    v.disable(1e3);
    k.tower('pill');
    const b = k.dummy(X + 100, Y);
    k.same('пауза Таблетки, с', k.between(k.volleys([b], 6)), c.towers.pill.cooldownMs / 1000, 0.01);
  });

  test(section, `${mut('vitaminStrong')} и ${mut('probioticSymbiosis')}: прибавка урона соседям`, (k) => {
    k.start({ level: 15 });
    const strong = spec('vitamin', 'vitaminStrong').auraDamageMul;
    const symbiosis = spec('probiotic', 'probioticSymbiosis').symbiosisMul;
    const hit = (id, helpers) => volley(k, () => {
      for (const [other, level, picks] of helpers) k.tower(other, X, Y + 80, { level, picks });
      return k.tower(id);
    }, [{ x: X + 100 }])[0] / c.towers[id].damage;
    const vitamin = ['vitamin', 4, ['vitaminStrong']];
    const probiotic = ['probiotic', 2, ['probioticSymbiosis']];
    k.same(`${tower('pill')} рядом с Витамином ×`, hit('pill', [vitamin]), strong, 1e-6);
    k.same(`${tower('pill')} рядом с Пробиотиком ×`, hit('pill', [probiotic]), symbiosis, 1e-6);
    k.same('рядом с обоими действует одна прибавка ×', hit('pill', [vitamin, probiotic]), Math.max(strong, symbiosis), 1e-6);
    // Лампу и Пластырь Витамин не ускоряет, а бьют они рядом с ним сильнее, как все
    for (const id of ['lamp', 'patch']) {
      const loss = (helper) => {
        k.clear();
        if (helper) k.tower(helper[0], X, Y + 80, { level: helper[1], picks: helper[2] });
        k.tower(id);
        const b = k.dummy(X - 100, Y);
        k.run(10);
        return k.lost(b);
      };
      const alone = loss(null);
      k.all(tower(id), { 'рядом с Витамином ×': [loss(vitamin) / alone, strong, 0.015], 'рядом с Пробиотиком ×': [loss(probiotic) / alone, symbiosis, 0.015] });
    }
    const radius = c.towers.probiotic.range * c.towerLevels[1].reachMul;
    const at = (d) => volley(k, () => {
      k.tower('probiotic', X, Y + d, { level: 2, picks: ['probioticSymbiosis'] });
      return k.tower('pill');
    }, [{ x: X + 100 }])[0];
    k.all('граница радиуса Пробиотика', { внутри: [at(radius - 1), symbiosis, 1e-6], снаружи: [at(radius + 1), 1, 1e-6] });
  });

  test(section, `${keyNode('vitamin')}`, (k) => {
    for (const bought of [0, 1]) {
      k.start({ level: 15, tree: bought ? own('vitamin') : {} });
      const word = bought ? 'с узлом' : 'без узла';
      /** Таблетка в радиусе Витамина; сам Витамин стоит далеко от того, что глушит. */
      const guarded = (far = 200) => {
        k.clear();
        k.tower('vitamin', X, Y + far);
        return k.tower('pill');
      };
      let t = guarded();
      k.dummy(X + 60, Y - 60, { kind: 'spore', ward: null });
      k.run(0.2);
      k.same(`${word}: ${k.name('bacName', 'spore')} выключила башню`, t.isDisabled, !bought);
      t = guarded();
      k.s.killBacterium(k.spawn('toxin', { x: X + 20, y: Y - 20, hp: 1, speed: 0 }));
      k.run(0.2);
      k.same(`${word}: облако токсина остановило башню`, t.isSuppressed, !bought);
      t = guarded();
      k.dummy(X + 150, Y - 100, { kind: 'spitter' });
      k.run(c.spit.everySec + 1);
      k.same(`${word}: слизь на башне`, t.slimed, !bought);
      if (!bought) continue;
      // Витамин защищает соседей, но не себя: выключенный Витамин ничего не даёт
      t = guarded(80);
      k.dummy(X + 60, Y, { kind: 'spore', ward: null });
      k.run(0.2);
      k.open(`${k.name('bacName', 'spore')} достала и до самого Витамина: башня рядом с ним выключена`, t.isDisabled ? 'да' : 'нет');
    }
  });

  test(section, `${mut('probioticLeaven')}, ${mut('probioticFlora')}, ${keyNode('probiotic')}`, (k) => {
    k.start({ level: 15 });
    const L4 = c.towers.probiotic.incomeBase * c.towers.probiotic.incomeLevelMul ** 3;
    const share = c.economy.rewardCurve[0][1];
    /** Монеты от Пробиотиков за волну 1 (кривая наград снята). */
    const pay = () => {
      const { s } = k;
      const had = s.coins + s.incomePool;
      k.wave(1);
      const got = (s.coins + s.incomePool - had) / share;
      k.hold();
      k.sweep('bacteria');
      return got;
    };
    k.clear();
    const p = k.tower('probiotic', X, Y, { level: 4, picks: ['probioticLeaven'] });
    const grow = spec('probiotic', 'probioticLeaven').growPerWave;
    const first = pay();
    for (let i = 0; i < 9; i++) pay();
    k.all(`${mut('probioticLeaven')}`, { 'первая волна': [first, L4, 1e-6], 'одиннадцатая ×': [pay() / first, 1 + grow * 10, 1e-6], 'волн простоял': [p.payouts, 11] });

    k.start({ level: 15 });
    k.tower('probiotic', X, Y, { level: 4, picks: ['probioticFlora'] });
    const { lifeEvery } = spec('probiotic', 'probioticFlora');
    k.s.lives = 10;
    for (let i = 0; i < lifeEvery - 1; i++) pay();
    k.same(`${mut('probioticFlora')}: жизней прибавилось за ${lifeEvery - 1} волн`, k.s.lives - 10, 0);
    pay();
    k.same(`за ${lifeEvery} волн`, k.s.lives - 10, 1);
    k.s.lives = c.lives.start;
    for (let i = 0; i < lifeEvery; i++) pay();
    k.same('выше начального запаса не растёт: жизней', k.s.lives, c.lives.start);

    k.start({ level: 15, tree: own('probiotic') });
    const { range, incomeBase } = c.towers.probiotic;
    const group = (d) => {
      k.clear();
      k.tower('probiotic', X, Y);
      k.tower('probiotic', X + d, Y);
      return pay();
    };
    k.same(`${keyNode('probiotic')}: доход двух соседей`, group(range - 1), 2 * (incomeBase + c.keyNodes.probiotic.perNeighbor), 1e-6);
    k.same('доход двух дальних', group(range + 1), 2 * incomeBase, 1e-6);
    k.clear();
    k.tower('probiotic').disable(1e3);
    k.same('выключенный в начале волны не платит', pay(), 0);
  });

  // ---------------------------------------------------------------- Холод, Пластырь

  test(section, `${tower('frost')}: лёд`, (k) => {
    k.start({ level: 15 });
    k.clear();
    k.tower('frost');
    const foes = [k.dummy(X + 100, Y), k.dummy(X - 100, Y), k.dummy(X, Y + 100), k.dummy(X + 300, Y)];
    k.run(0.1);
    k.same('замёрзли все в радиусе, дальняя нет', foes.map((b) => (b.frozen ? 'да' : 'нет')).join(' '), 'да да да нет');
    // VI уровень с «Частым холодом»: лёд дошёл до половины паузы ещё на IV, дальше слияние их не меняет. Столько же после льда бактерия не замерзает: каждый удар снова её берёт
    k.clear();
    k.tower('frost', X, Y, { level: 6, picks: ['frostFrequent'] });
    const b = k.dummy(X + 100, Y);
    const pause = (c.towers.frost.cooldownMs / 1000) * c.towerLevels[3].cooldownMul * spec('frost', 'frostFrequent').cooldownMul;
    k.same('между заморозками одной бактерии, с', k.pause(() => k.s.freezes, { n: 3 }), pause, 0, 0.05);
    k.until(() => !b.frozen, pause);
    k.until(() => b.frozen, pause);
    k.same('лёд, с', lasts(k, () => b.frozen), pause * c.mutationCaps.freezeShareOfCooldown, 0, 0.05);
    /** Одна заморозка: сколько секунд бактерия стоит (ice) и сколько после этого не замерзает (gap). */
    const once = (opts) => {
      k.clear();
      const t = k.tower('frost', X, Y, opts);
      const foe = k.dummy(X + 100, Y);
      k.until(() => foe.frozen, 1);
      t.disable(1e3);
      return { ice: lasts(k, () => foe.frozen), gap: lasts(k, () => !foe.freezable) };
    };
    const { refreezeSec } = c.mutationCaps;
    k.same('I уровень: после льда не замерзает, с', once({}).gap, refreezeSec, 0, 0.15);
    const often = once({ level: 6, picks: ['frostFrequent'] });
    k.same(`VI уровень, ${mut('frostFrequent')}: после льда не замерзает до следующего удара, с`, often.gap, pause - often.ice, 0, 0.15);
    const deep = once({ level: 6, picks: ['frostDeep'] });
    k.yes(`VI уровень, ${mut('frostDeep')}: лёд длиннее ${refreezeSec} с`, deep.ice > refreezeSec, k.show(deep.ice));
    k.same('и после него не замерзает, с', deep.gap, refreezeSec, 0, 0.15);
  });

  test(section, `${mut('frostLong')}, ${keyNode('frost')}, ★8 ${tower('frost')}`, (k) => {
    k.start({ level: 15 });
    const { thawSlowSec, thawSlowFactor } = spec('frost', 'frostLong');
    k.clear();
    const t = k.tower('frost', X, Y, { level: 4, picks: ['frostLong'] });
    const b = k.spawn('coccus', { x: X + 100, y: Y, hp: 1e7, speed: 40 });
    k.still(b);
    t.disable(1e3);
    k.same('скорость после льда ×', k.speed(b, 0.5) / 40, thawSlowFactor, 0.02);
    k.same('медленная после льда, с', 0.5 + lasts(k, () => b.slowed), thawSlowSec, 0, 0.06);
    const frozen = (rank) => {
      k.clear();
      k.tower('frost', X, Y, { rank });
      const r = k.dummy(X + 100, Y, { kind: 'regen' });
      k.until(() => r.frozen, 1);
      r.hp = r.maxHp / 2;
      const hp = r.hp;
      k.run(1);
      return (r.hp - hp) / r.maxHp;
    };
    k.same('★7: Регенератор во льду лечится, доля в секунду', frozen(7), c.types.regen.regenShare, 0.03);
    k.same('★8: во льду не лечится', frozen(8), 0);
    k.start({ level: 15, tree: own('frost') });
    k.clear();
    const cold = k.tower('frost');
    const target = k.dummy(X + 100, Y);
    const outside = k.dummy(X + 400, Y);
    k.run(0.1);
    cold.disable(1e3);
    k.all('удар любой башни ×', { 'по замёрзшей': [k.strike(target), c.keyNodes.frost.damageMul, 1e-6], 'по обычной': [k.strike(outside), 1, 1e-6] });
    k.until(() => !target.frozen, 5);
    k.same('после льда ×', k.strike(target), 1, 1e-6);
  });

  test(section, `${tower('patch')} и ${keyNode('patch')}`, (k) => {
    const caught = (opts) => {
      k.clear();
      k.tower('patch', X, Y, opts);
      const foes = [150, 100, 50, 0, -50].map((d) => k.dummy(X + d, Y + 60));
      k.run(0.1);
      return foes.map((b) => (b.trapped ? 'да' : 'нет')).join(' ');
    };
    k.start({ level: 15 });
    k.same('приклеена первая к организму', caught({}), 'нет нет нет нет да');
    k.same(`${mut('patchTwin')}: и вторая`, caught({ level: 4, picks: ['patchTwin'] }), 'нет нет нет да да');
    k.start({ level: 15, tree: own('patch') });
    k.same(`${keyNode('patch')}: ещё одна ловушка`, caught({}), 'нет нет нет да да');
    k.same('вместе не больше трёх', caught({ level: 4, picks: ['patchTwin', 'patchTwin'] }), 'нет нет да да да');
  });

  // ---------------------------------------------------------------- Сыворотка, Спрей

  test(section, `${tower('serum')}: кого поглощает, кого держит`, (k) => {
    k.start({ level: 15 });
    const { smallKinds, bossHoldMul } = c.antibody;
    /** Первая встреча антитела с бактерией: погибла ли она и сколько простояла. */
    const meet = (foe, opts = {}) => {
      k.clear();
      k.tower('serum', X, Y, opts);
      const kills = k.s.kills;
      const pool = k.s.rewardPool + k.s.coins;
      const b = k.spawn(foe.kind, { x: X + 100, y: Y, hp: 1e6, speed: 40, reward: 3, ...foe });
      k.until(() => b.held || b.hp <= 0, 5);
      k.sweep('antibodies');
      const dead = b.hp <= 0;
      return { dead, kills: k.s.kills - kills, coins: k.s.rewardPool + k.s.coins - pool, hold: dead ? 0 : k.still(b, 3), b };
    };
    for (const kind of smallKinds) {
      const got = meet({ kind, ward: null });
      k.all(`${k.name('bacName', kind)}`, { погибла: [got.dead, true], монет: [got.coins, 3, 1e-6] });
    }
    const { trapSec } = c.towers.serum;
    for (const kind of ['armored', 'giant', 'slick', 'leaper']) k.same(`${k.name('bacName', kind)}: стоит, с`, meet({ kind, ward: null }).hold, trapSec, 0, 0.04);
    k.same('мини-босс стоит вдвое меньше, с', meet({ boss: 'rodLeader', ward: null }).hold, trapSec * bossHoldMul, 0, 0.04);
    const held = (rank) => {
      k.clear();
      k.tower('serum', X, Y, { rank });
      const b = k.dummy(X + 100, Y, { kind: 'armored', ward: null });
      k.until(() => b.held, 5);
      return k.strike(b, { damage: 100, pierce: true }) / 100;
    };
    k.all('удар по удержанной ×', { '★7': [held(7), 1, 1e-6], '★8': [held(8), c.ranks.byTower.serum[7].holdDamageMul, 1e-6] });
  });

  test(section, `${mut('serumLysis')}, ${mut('serumAntitoxin')}, ${keyNode('serum')}`, (k) => {
    k.start({ level: 15 });
    const { lysisRadiusPx, lysisShare } = c.antibody;
    k.clear();
    k.tower('serum', X, Y, { level: 4, picks: ['serumLysis'] });
    const prey = k.spawn('coccus', { x: X + 100, y: Y, hp: 1000, speed: 20 });
    const near = k.dummy(X + 100, Y + lysisRadiusPx + R - 3, { hp: 5000 });
    const far = k.dummy(X + 100, Y - lysisRadiusPx - R - 3, { hp: 5000 });
    k.until(() => prey.hp <= 0, 5);
    k.all(`${mut('serumLysis')}: соседи теряют`, { 'ближе предела': [near.maxHp - near.hp, 1000 * lysisShare, 1e-6], дальше: [far.maxHp - far.hp, 0] });
    /** Сколько прошло антитело без встреч; cloud — в 150 пикселях перед ним лежит облако токсина. */
    const walk = (opts, cloud) => {
      k.clear();
      k.tower('serum', X, Y, opts);
      const lure = k.dummy(X + 100, Y, { kind: 'armored' });
      k.until(() => k.s.antibodies.length > 0, 1);
      k.s.removeBacterium(lure);
      const ab = k.s.antibodies[0];
      const from = ab.x;
      if (cloud) k.s.killBacterium(k.spawn('toxin', { x: from + 150 + c.types.toxin.cloudRadius, y: Y, hp: 1, speed: 0 }));
      let to = from;
      k.until(() => {
        if (!k.s.antibodies.includes(ab)) return true;
        to = ab.x;
        return false;
      }, 30);
      return to - from;
    };
    const path = c.towers.serum.antibodyPathPx;
    const L4 = c.towerLevels[3].reachMul;
    k.same('облако токсина губит антитело: прошло пикселей', walk({ level: 4 }, true), 150, 0, 4);
    k.same(`${mut('serumAntitoxin')}: проходит весь путь`, walk({ level: 4, picks: ['serumAntitoxin'] }, true), path * L4, 0, 4);
    k.start({ level: 15, tree: own('serum') });
    k.same(`${keyNode('serum')}: путь антитела`, walk({}, false), path * c.keyNodes.serum.pathMul, 0, 4);
  });

  test(section, `${tower('spray')}: отброс и его умения`, (k) => {
    const { knockPx } = c.towers.spray;
    const soft = (level) => c.towerLevels[level - 1].damageMul ** c.freezeLevelPower; // рост башен без урона
    /** Один отброс: на сколько пикселей назад ушла бактерия. */
    const push = (foe, opts = {}) => {
      k.clear();
      const t = k.tower('spray', X, Y, opts);
      const b = k.spawn(foe.kind ?? 'armored', { x: X - 80, y: Y, hp: 1e7, speed: 0, ward: null, ...foe });
      const { x } = b;
      const knocks = k.s.knocks;
      k.until(() => k.s.knocks > knocks, 5); // Везикула сперва выключает башню на 3 с
      t.disable(1e3);
      return { px: b.x - x, b };
    };
    k.start({ level: 15 });
    k.same('бронированную на', push({}).px, knockPx, 1e-6);
    k.same('мини-босса на', push({ kind: null, boss: 'rodLeader' }).px, knockPx * c.spray.bossKnockMul, 1e-6);
    // два Спрея бьют по очереди: счёт отбросов у бактерии общий
    const pair = (foe) => {
      k.clear();
      k.tower('spray', X, Y);
      k.tower('spray', X, Y - 10).disable(2.5);
      return k.spawn('armored', { x: X - 80, y: Y, hp: 1e7, ward: null, ...foe });
    };
    const target = pair({ speed: 0 });
    const steps = [];
    k.run(30, () => {
      const px = target.x - (X - 80);
      if (Math.abs(px) < 1e-9) return true;
      steps.push(px);
      k.move(target, X - 80);
      return steps.length < 6;
    });
    k.same('отбросов подряд от двух Спреев', steps.length, 6);
    k.all('каждый следующий слабее, пикселей', Object.fromEntries(steps.map((px, i) => [`${i + 1}-й`, [px, knockPx * c.spray.repeatMul ** i, 1e-6]])));
    const slow = pair({ x: X + 300, speed: 15 });
    k.yes('бактерия со скоростью 15 пикселей в секунду проходит мимо двух Спреев', k.until(() => slow.x < X - 200, 90) < 90, `дошла до ${k.show(slow.x - X)} от башен`);
    const wet = push({ speed: 40 }, { level: 2, picks: ['sprayWet'] }).b;
    const { wetSec, wetFactor } = spec('spray', 'sprayWet');
    k.same(`${mut('sprayWet')}: скорость ×`, k.speed(wet, 0.5) / 40, wetFactor, 0.02);
    k.same(`${mut('sprayWet')}: действует, с`, 0.5 + lasts(k, () => wet.slowed), wetSec, 0, 0.05);
    const ice = push({ speed: 40 }, { level: 4, picks: ['sprayIce'] }).b;
    k.same(`${mut('sprayIce')}: во льду, с`, k.still(ice), spec('spray', 'sprayIce').knockFreezeSec, 0, 0.04);
    const stunned = push({ speed: 40 }, { rank: 4 }).b;
    k.same('★4: стоит, с', k.still(stunned), c.ranks.byTower.spray[3].stunSec, 0, 0.04);
    const armor = (picks) => {
      const { b } = push({ kind: 'shielder' }, { level: 4, picks });
      const neighbour = k.dummy(b.x + 60, Y, { kind: 'regen' });
      k.frame();
      return { neighbour, damage: k.strike(neighbour, { damage: 10 }) };
    };
    k.same('рядом со Щитоносцем удар 10 снимает', armor([]).damage, 10 - c.shieldRules.armorAdd, 1e-6);
    const flushed = armor(['sprayFlush']);
    k.same(`${mut('sprayFlush')}: снимает`, flushed.damage, 10, 1e-6);
    k.same('щит погашен, с', lasts(k, () => k.strike(flushed.neighbour, { damage: 10 }) > 9.9), c.shieldRules.flushSec, 0, 0.06);
    k.start({ level: 15, tree: own('spray') });
    for (const kind of c.antibody.smallKinds) k.same(`${keyNode('spray')}: ${k.name('bacName', kind)} на`, push({ kind }).px, knockPx * c.keyNodes.spray.smallMul, 1e-6);
    k.same(`${keyNode('spray')}: бронированную на`, push({}).px, knockPx, 1e-6);
    k.same('VIII уровень на', push({}, { level: 8 }).px, knockPx * soft(8), 1e-6);
  });

  // ---------------------------------------------------------------- Капельница, Вакцина, Сорбент

  test(section, `${tower('drip')}: самая плотная группа, ${mut('dripSting')}, ${mut('dripDouble')}, ${keyNode('drip')}`, (k) => {
    k.start({ level: 15 });
    const { damage } = c.towers.drip;
    const group = (x, n) => Array.from({ length: n }, (_, i) => ({ x: x + i * 5 }));
    const crowd = [...group(X - 300, 3), ...group(X + 1500, 8), ...group(X + 300, 4)];
    const lost = volley(k, () => k.tower('drip'), crowd);
    k.all('ударов получили', { 'трое рядом с организмом': [lost.slice(0, 3).filter((d) => d > 0).length, 0], 'восемь в 1500 пикселях': [lost.slice(3, 11).filter((d) => Math.abs(d - damage) < 1e-6).length, 8], 'четверо рядом с башней': [lost.slice(11).filter((d) => d > 0).length, 0] });
    k.clear();
    const t = k.tower('drip', X, Y, { level: 4, picks: ['dripSting'] });
    const b = k.dummy(X + 100, Y);
    k.until(() => b.hp < b.maxHp, 3);
    t.disable(1e3);
    const sting = spec('drip', 'dripSting');
    k.all(`${mut('dripSting')}`, { 'удар любой башни ×': [k.strike(b), sting.acidMul, 1e-6], 'действует, с': [lasts(k, () => k.strike(b) > 1.01), sting.acidSec, 0, 0.04] });
    k.clear();
    k.tower('drip', X, Y, { level: 4, picks: ['dripDouble'] });
    const v = k.volleys([k.dummy(X + 100, Y)], 2, { gap: 0.1 });
    k.all(`${mut('dripDouble')}`, { 'второй удар через, с': [v[1].at - v[0].at, c.drip.doubleDelayMs / 1000, 0, 0.02], 'он такой же ×': [v[1].losses[0] / v[0].losses[0], 1, 1e-6] });
    const top = volley(k, () => k.tower('drip', X, Y, { rank: 8 }), [{ x: X + 70 }, { x: X + 100 }, { x: X + 130 }]); // капля падает на ту, что ближе к организму
    k.same('★8: центру во столько раз больше, чем соседу', top[0] / top[1], c.ranks.byTower.drip[7].centerMul, 1e-6);
    k.start({ level: 15, tree: own('drip') });
    const two = volley(k, () => k.tower('drip'), crowd);
    k.all(`${keyNode('drip')}: вторая капля`, { 'восемь ×': [two[3] / damage, 1, 1e-6], 'четверо ×': [two[11] / damage, 1, 1e-6], 'трое ×': [two[0], 0] });
  });

  test(section, `${tower('vaccine')}: память на вид`, (k) => {
    const { memoryKills, memoryMul } = c.vaccine;
    const kinds = Object.keys(c.types);
    /** Убить n кокков и ударить: во сколько раз удар по виду сильнее обычного. */
    const after = (n, kind, opts = {}, standing = true) => {
      k.s.vaccineKills = {};
      k.clear();
      const t = k.tower('vaccine', X, Y, opts);
      for (let i = 0; i < n; i++) k.s.killBacterium(k.dummy(X + 1500, Y, { hp: 1 }));
      if (!standing) k.s.removeTower(t);
      return k.strike(k.dummy(X + 1500, Y, { kind, ward: null }), { pierce: true });
    };
    k.start({ level: 15 });
    k.same(`после ${memoryKills - 1} кокков удар ×`, after(memoryKills - 1, 'coccus'), 1, 1e-6);
    k.same(`после ${memoryKills} кокков удар ×`, after(memoryKills, 'coccus'), memoryMul, 1e-6);
    k.same('по палочке ×', after(memoryKills, 'rod'), 1, 1e-6);
    k.same('Вакцину продали ×', after(memoryKills, 'coccus', {}, false), 1, 1e-6);
    const next = kinds[kinds.indexOf('coccus') + 1];
    k.same(`${mut('vaccineCross')}: по соседнему виду (${k.name('bacName', next)}) ×`, after(memoryKills, next, { level: 4, picks: ['vaccineCross'] }), memoryMul, 1e-6);
    k.start({ level: 15, tree: own('vaccine') });
    const { kills } = c.keyNodes.vaccine;
    k.all(`${keyNode('vaccine')}`, { [`после ${kills - 1} ×`]: [after(kills - 1, 'coccus'), 1, 1e-6], [`после ${kills} ×`]: [after(kills, 'coccus'), memoryMul, 1e-6] });
  });

  test(section, `${tower('sorbent')}: стягивание и его умения`, (k) => {
    k.start({ level: 15 });
    const { trapSec, range } = c.towers.sorbent;
    k.clear();
    k.tower('sorbent');
    const foes = [120, 40, -100].map((d) => k.dummy(X + d, Y));
    const boss = k.spawn(null, { boss: 'rodLeader', x: X + 60, y: Y, hp: 1e7, speed: 0 });
    const out = k.dummy(X + range + R + 3, Y);
    k.run(0.05);
    k.all('место после стягивания', { отставшая: [foes[0].x, X + 40, 0, 0.01], 'из середины пачки': [foes[1].x, X + 40, 0, 0.01], 'ближайшая к организму': [foes[2].x, X + 40, 0, 0.01], 'мини-босс не сдвинут': [boss.x, X + 60, 0, 0.01], 'за радиусом не сдвинута': [out.x, X + range + R + 3, 0, 0.01] });
    k.clear();
    k.tower('sorbent');
    const two = [120, -100].map((d) => k.dummy(X + d, Y));
    k.run(0.05);
    k.all('из двух — к той, что дальше от организма', { отставшая: [two[0].x, X + 120, 0, 0.01], ближайшая: [two[1].x, X + 120, 0, 0.01] });
    k.clear();
    k.tower('sorbent');
    const again = k.spawn('coccus', { x: X + 100, y: Y, hp: 1e9, speed: 5 });
    const stays = [1, 2, 3, 4].map(() => {
      k.until(() => again.held, 10);
      return lasts(k, () => again.held);
    });
    k.all('каждая следующая стоянка той же бактерии короче, с', Object.fromEntries(stays.map((sec, i) => [`${i + 1}-я`, [sec, trapSec * c.sorbent.repeatMul ** i, 0, 0.05]])));
    k.clear();
    k.tower('sorbent');
    const crowd = [140, 40, -60].map((d) => k.dummy(X + d, Y));
    const spots = [1, 2].map(() => {
      crowd.forEach((b, i) => k.move(b, X + [140, 40, -60][i]));
      const made = k.s.pullsMade;
      k.until(() => k.s.pullsMade > made, 10);
      return crowd.map((b) => Math.round(b.x - X)).join(', ');
    });
    k.same('отставшая, средняя, передняя после первого стягивания', spots[0], '40, 40, 40');
    k.same('после второго: назад ту же бактерию больше не тянет', spots[1], '40, 40, -60');
    /** Облако токсина и плёнка в радиусе: остались ли после стягивания. */
    const swept = (picks) => {
      k.clear();
      const maker = k.spawn('film', { x: X + 100, y: Y, hp: 1e7, speed: 0 });
      k.run(c.types.film.filmEverySec + 0.05);
      k.s.removeBacterium(maker);
      const film = k.s.films.length;
      k.s.killBacterium(k.spawn('toxin', { x: X + 150, y: Y + 40, hp: 1, speed: 0 }));
      const clouds = k.s.clouds.length;
      k.tower('sorbent', X, Y, { level: 4, picks });
      k.dummy(X + 60, Y);
      k.run(0.05);
      return { clouds: `${clouds} → ${k.s.clouds.length}`, films: `${film} → ${k.s.films.length}` };
    };
    const plain = swept([]);
    k.same('облако токсина в радиусе: было → стало', plain.clouds, '1 → 0');
    k.same('плёнка без модификации: было → стало', plain.films, '1 → 1');
    k.same(`${mut('sorbentCleanse')}: плёнка было → стало`, swept(['sorbentCleanse']).films, '1 → 0');

    const { spongeSec, spongeFactor } = spec('sorbent', 'sorbentSponge');
    k.clear();
    const t = k.tower('sorbent', X, Y, { level: 4, picks: ['sorbentSponge'] });
    const b = k.spawn('coccus', { x: X + 100, y: Y, hp: 1e7, speed: 40 });
    k.still(b);
    t.disable(1e3);
    k.same(`${mut('sorbentSponge')}: скорость после ×`, k.speed(b, 0.5) / 40, spongeFactor, 0.02);
    k.same(`${mut('sorbentSponge')}: действует, с`, 0.5 + lasts(k, () => b.slowed), spongeSec, 0, 0.06);

    const pulled = (rank) => {
      k.clear();
      const s = k.tower('sorbent', X, Y, { rank });
      const target = k.dummy(X + 100, Y);
      k.until(() => target.held, 1);
      s.disable(1e3);
      return target;
    };
    k.all('удар любой башни по стянутой ×', { '★7': [k.strike(pulled(7)), 1, 1e-6], '★8': [k.strike(pulled(8)), c.ranks.byTower.sorbent[7].pullDamageMul, 1e-6] });
    k.start({ level: 15, tree: own('sorbent') });
    const { damageMul, absorbSec } = c.keyNodes.sorbent;
    const target = pulled(0);
    k.same(`${keyNode('sorbent')}: удар ×`, k.strike(target), damageMul, 1e-6);
    k.same('действует, пока стоит, и ещё 2 с', lasts(k, () => k.strike(target) > 1.01), trapSec + absorbSec, 0, 0.05);
  });

  test(section, 'Сколько времени одна башня держит на месте одну бактерию', (k) => {
    const SEC = 120;
    /** Доля времени, которую медленная бактерия простояла рядом с башней, %. */
    const stands = (id, opts) => {
      k.clear();
      k.tower(id, X, Y, opts);
      const b = k.spawn('armored', { x: X + 50, hp: 1e9, speed: 10, ward: null });
      let { travel } = b;
      let at = k.s.elapsed;
      let sum = 0;
      k.run(SEC, () => {
        if (b.travel === travel) sum += k.s.elapsed - at;
        if (Math.abs(b.x - X) > 60) k.move(b, X + 50); // не уходит из радиуса
        travel = b.travel;
        at = k.s.elapsed;
      });
      return Math.round((100 * sum) / SEC);
    };
    for (const id of ['frost', 'patch', 'serum', 'sorbent']) {
      k.start({ level: 15 });
      const plain = [1, 2, 3, 4, 5, 6, 7, 8].map((level) => stands(id, { level }));
      const branch = Object.entries(c.meta.upgrades).filter(([, u]) => u.branch === id);
      k.start({ level: 15, tree: Object.fromEntries(branch.map(([node, u]) => [node, u.prices.length])) });
      const best = [1, 4, 5, 8].map((level) => stands(id, { level }));
      k.open(`${tower(id)}, % времени: уровни I–VIII без покупок`, plain.join(', '));
      k.open(`${tower(id)}, % времени: уровни I, IV, V, VIII, куплена вся ветка`, best.join(', '));
    }
  });

  /** Секунды между бактериями потока, в среднем mean. Неровно: ровный поток попадает в такт паузе башни, и удары достаются бактериям всё время в одном и том же месте круга. */
  const uneven = (count, mean) => Array.from({ length: count }, () => mean * (0.5 + Math.random()));

  test(section, 'Холод в потоке бактерий: сколько секунд льда достаётся одной за проход круга', (k) => {
    const gaps = uneven(120, 1.2); // один и тот же поток для всех сравниваемых башен
    /** Бактерии входят в круг по одной и проходят его насквозь; ответ — секунд во льду на одну прошедшую. */
    const ice = (opts) => {
      k.clear();
      const t = k.tower('frost', X, Y, opts);
      const edge = t.stats.range + c.types.splitter.radius;
      const speed = 54;
      let next = k.s.elapsed;
      let made = 0;
      let at = k.s.elapsed;
      const cold = new Map();
      const done = [];
      k.run(400, () => {
        const dt = k.s.elapsed - at;
        at = k.s.elapsed;
        for (const b of [...k.s.bacteria]) {
          if (b.frozen) cold.set(b, (cold.get(b) ?? 0) + dt);
          if (b.x < X - edge) {
            done.push(cold.get(b) ?? 0);
            k.s.removeBacterium(b);
          }
        }
        if (made < gaps.length && at >= next) {
          k.spawn('splitter', { x: X + edge, hp: 1e9, speed, ward: null });
          next += gaps[made++];
        }
        return done.length < gaps.length;
      });
      return done.reduce((a, b) => a + b, 0) / done.length;
    };
    const steps = [1, 2, 3, 4, 5, 6, 7, 8];
    const list = (levels, picks = []) => levels.map((level) => ice({ level, picks }));
    /** Ни один шаг не отнимает лёд: `got` не меньше `base` (5 % — удар не всегда приходится на самый вход в круг). */
    const keeps = (what, got, base, share = 0.95) => k.yes(what, got.every((sec, i) => sec >= base[i] * share), got.map((sec) => k.show(sec)).join('; '));
    k.start({ level: 15 });
    const plain = list(steps);
    keeps('слияние, уровни I–VIII без покупок: не меньше прошлого', plain, [0, ...plain]);
    const high = steps.slice(3);
    keeps(`уровни IV–VIII, модификация ${mut('frostFrequent')}: не меньше, чем без неё`, list(high, ['frostFrequent']), plain.slice(3));
    // с VI уровня её лёд длиннее, а удары реже, поэтому у краёв круга теряется до 10 % льда
    keeps(`уровни IV–VIII, модификация ${mut('frostDeep')}: не меньше 90 % от башни без неё`, list(high, ['frostDeep']), plain.slice(3), 0.9);
    k.start({ level: 15, tree: { frostRate: c.meta.upgrades.frostRate.prices.length } });
    keeps(`уровни I–VIII, узел «${k.name('upg', 'frostRate')}» куплен весь: не меньше, чем без него`, list(steps), plain);
  });

  test(section, 'Вторая капля Сиропа: сколько секунд бактерия идёт мимо башни', (k) => {
    /** Бактерии выходят через `gaps` секунд; ответ — секунд пути от X + 600 до X − 600 в среднем на одну (без луж при скорости 60 — 20). */
    const walk = (opts, gaps, speed) => {
      k.clear();
      k.tower('syrup', X, Y, opts);
      const born = new Map();
      const times = [];
      let next = k.s.elapsed;
      k.until(() => {
        const now = k.s.elapsed;
        for (const b of k.s.bacteria.filter((o) => o.x < X - 600)) {
          times.push(now - born.get(b));
          k.s.removeBacterium(b);
        }
        if (born.size < gaps.length && now >= next) {
          const wait = gaps[born.size];
          born.set(k.spawn('splitter', { x: X + 600, hp: 1e9, speed, ward: null }), now);
          next += wait;
        }
        return times.length === gaps.length;
      }, 400);
      return times.reduce((a, b) => a + b, 0) / times.length;
    };
    // у одной бактерии всё решает миг, когда высохла лужа: берём среднее по разным скоростям
    const SPEEDS = [45, 60, 75, 90, 105, 120];
    const pass = (opts, gaps) => (gaps.length > 1 ? walk(opts, gaps, 60) : SPEEDS.reduce((sum, speed) => sum + walk(opts, gaps, speed), 0) / SPEEDS.length);
    for (const [who, gaps] of [['одна', [1]], ['группа из 10', uneven(10, 0.5)], ['поток из 120', uneven(120, 1.2)]]) {
      for (const level of [1, 4, 8]) {
        k.start({ level: 15 });
        const plain = pass({ level }, gaps);
        const row = [];
        if (level > 1) row.push([mut('syrupTwin'), pass({ level, picks: ['syrupTwin'] }, gaps)]);
        k.start({ level: 15, tree: { syrupKey: 1 } });
        row.push([`«${k.name('upg', 'syrupKey')}»`, pass({ level }, gaps)]);
        // одинокой бактерии вторая капля может ничего не прибавить: она ложится для идущих следом
        const alone = gaps.length === 1;
        k.yes(`${who}, уровень ${level}: со второй каплей ${alone ? 'не быстрее' : 'дольше'}`, row.every(([, sec]) => (alone ? sec > plain * 0.995 : sec > plain)), [['без неё', plain], ...row].map(([name, sec]) => `${name} ${k.show(sec)}`).join('; '));
      }
    }
  });

  test(section, 'Слияние, модификация, ранг и покупка в древе не ухудшают башню', (k) => {
    const SEC = 60;
    const HALF = 600; // поток идёт от X + HALF до X − HALF: внутри умещаются и лужи Сиропа, и взрыв у края радиуса
    const GAPS = [0.9, 1.5, 1.1, 1.3]; // секунд между бактериями: неровно, чтобы поток не попадал в такт паузе башни
    const LESS = 0.95; // выстрелы не поспевают ровно к каждой бактерии: до 5 % — не потеря
    /** Польза башни в потоке: полученный бактериями урон × сколько их в среднем не пропущено дальше. Рядом стоит Таблетка IV, поэтому видны и прибавки соседям. */
    const worth = (id, opts) => {
      k.clear();
      k.tower(id, X, Y, opts);
      k.tower('pill', X, Y + 90, { level: 4 });
      let at = k.s.elapsed;
      let next = at;
      let made = 0;
      let hurt = 0;
      let inside = 0;
      k.run(SEC, () => {
        const now = k.s.elapsed;
        for (const b of k.s.bacteria.filter((o) => o.x < X - HALF)) {
          hurt += b.maxHp - b.hp;
          k.s.removeBacterium(b);
        }
        inside += k.s.bacteria.length * (now - at);
        at = now;
        if (now < next) return;
        k.spawn('splitter', { x: X + HALF, hp: 1e9, speed: 60, ward: null });
        next += GAPS[made++ % GAPS.length];
      });
      return inside * k.s.bacteria.reduce((sum, b) => sum + b.maxHp - b.hp, hurt);
    };
    const steps = [1, 2, 3, 4, 5, 6, 7, 8];
    const some = [1, 4, 6, 8];
    /** Строка: во сколько раз изменилась польза на каждом шаге; меньше LESS — башня стала хуже. */
    const compare = (id, what, ratios) => k.yes(`${tower(id)}: ${what}`, ratios.every((r) => r >= LESS), ratios.map((r) => k.show(r)).join('; '));
    for (const id of Object.keys(c.towers)) {
      if (c.towers[id].targeting === 'income') continue; // доход Пробиотика — раздел «монеты»
      k.start({ level: 15 });
      const plain = steps.map((level) => worth(id, { level }));
      compare(id, 'слияние, уровни II–VIII к прошлому', plain.slice(1).map((w, i) => w / plain[i]));
      const ranks = steps.map((rank) => worth(id, { level: 4, rank }));
      compare(id, 'на IV уровне ранги ★1–★8 к прошлому', ranks.map((w, i) => w / (i ? ranks[i - 1] : plain[3])));
      for (const { id: m } of c.mutations[id].flat()) compare(id, `на IV уровне ${mut(m)} к башне без модификаций`, [worth(id, { level: 4, picks: [m] }) / plain[3]]);
      for (const [node, u] of Object.entries(c.meta.upgrades)) {
        if (u.branch !== id || u.effect === 'price' || u.effect === 'link') continue;
        k.start({ level: 15, tree: { [node]: u.prices.length } });
        compare(id, `узел «${k.name('upg', node)}» куплен весь, уровни I, IV, VI, VIII`, some.map((level) => worth(id, { level }) / plain[level - 1]));
      }
    }
  });

  // ---------------------------------------------------------------- всё вместе

  test(section, 'Прибавки к удару перемножаются', (k) => {
    k.start({ level: 15, tree: { lampKey: 1, frostKey: 1 } });
    k.clear();
    const b = k.dummy(X, Y);
    k.tower('vaccine', X + 60, Y);
    k.tower('fizz', X - 60, Y, { level: 4, picks: ['fizzAcid'] });
    k.tower('lamp', X, Y + 60);
    k.tower('frost', X, Y - 60);
    k.run(0.8);
    const all = c.towers.vaccine.markMul * spec('fizz', 'fizzAcid').acidMul * c.keyNodes.lamp.damageMul * c.keyNodes.frost.damageMul;
    k.same('метка, кислота, прожектор и лёд: удар ×', k.strike(b), all, 1e-6);
  });

  test(section, 'Прибавку к урону всех башен получает каждая ранящая башня', (k) => {
    k.start({ level: 15 });
    const HURTING = Object.keys(c.towers).filter((id) => c.towers[id].damage > 0 || c.towers[id].dotPerSec > 0 || c.towers[id].trapDps > 0);
    const BOOSTS = {
      [mut('fizzAcid')]: [(b) => b.expose(1.5, 1), 1.5],
      'метка Вакцины': [(b) => b.mark(1, 1.25), 1.25],
      [keyNode('lamp')]: [(b) => b.spotlight(1.2, 1), 1.2],
      [keyNode('frost')]: [(b) => b.freeze(1e6, 0, c.keyNodes.frost.damageMul), c.keyNodes.frost.damageMul],
      'восьмая звезда Сыворотки': [(b) => b.hold(0.5, 1.2, 'serum'), 1.2],
      'восьмая звезда Сорбента': [(b) => b.hold(0.5, 1.2, 'sorbent'), 1.2],
      [keyNode('vaccine')]: [(b) => { while (k.s.vaccineMemory(b.kind) === 1) k.s.countVaccineKill(b.kind); }, c.vaccine.memoryMul],
    };
    const loss = (id, boost) => {
      k.clear();
      const b = k.dummy(X + 100, Y);
      b.sinceThaw = 1e9;
      k.s.vaccineKills = {};
      if (boost === BOOSTS[keyNode('vaccine')][0]) k.tower('vaccine', X + 900, Y);
      k.tower(id, X, Y, { aim: id === 'syringe' ? 0 : undefined });
      boost?.(b);
      k.run(6, () => void boost?.(b));
      return k.lost(b);
    };
    for (const id of HURTING) k.all(`${tower(id)}: урон ×`, Object.fromEntries(Object.entries(BOOSTS).map(([name, [boost, mul]]) => [name, [loss(id, boost) / loss(id), mul, 0.01]])));
  });

  test(section, 'Выключенная башня молчит, перезарядка идёт', (k) => {
    k.start({ level: 15 });
    k.clear();
    const t = k.tower('ampule');
    const b = k.dummy(X + 150, Y);
    k.until(() => b.hp < b.maxHp, 3);
    const pause = c.towers.ampule.cooldownMs / 1000;
    const { shots } = k.s;
    const from = k.s.elapsed;
    t.disable(pause + 2);
    k.until(() => k.s.shots > shots, 20);
    k.same('первый выстрел после выключения на 7,5 с, через', k.s.elapsed - from, pause + 2, 0, 0.05);
  });
})();
