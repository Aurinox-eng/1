/**
 * Клетки образца по графу карты (решение владельца 6 ноября 2026, сообщение 1, п. 1.1): не клетками вручную, а правилом по сети дорожек, чтобы оно работало на любой карте
 * («Нос» — два канала, «Рот» уровня 4 — два входа, следующие карты). Те же 12 групп, что у образца рецензента на «Горле» (REVIEW_GROUPS в qa/bot.mjs): pillA/B, fizzA–E, syrupA–C,
 * syringeA/B. На «Горле» образец остаётся клетками рецензента (это его записанная оборона); правило — для остальных карт.
 *
 * Правило:
 *  1. Пути — все маршруты от входа до организма по рёбрам графа; доля бактерий на пути — вход поровну, на каждой развилке поровну (как у игры и `makeGraphGeometry`).
 *  2. Оборона (Таблетки) — у спуска каждого канала: клетка «держит» путь, если в радиусе Таблетки лежит не меньше HOLD_SHARE × радиуса длины этого пути (≈ 1,6 радиуса —
 *     дуга, а не краешек). Клетки обороны выбираются жадно: каждая следующая держит больше всего ещё не закрытых путей (с весом доли бактерий); так у карты с общей горловиной
 *     («Горло», «Рот») — одна клетка, у «Носа» — по клетке на канал. pillA — клетка с наибольшей долей бактерий, pillB — вторая; если клетка обороны одна, pillB — вторая точка
 *     той же обороны не ближе SPREAD_PX (два круга по 150 px не пересекаются: спора не глушит обе разом).
 *  3. Шипучки — рядом с обороной своего канала (fizzA — у pillA, fizzB — у pillB), но не ближе MIN_GAP_PX к Таблеткам: башни не в одном круге 150 px; fizzC–E — лучшие клетки
 *     по охвату путей (с весом и скидкой за уже накрытое) не ближе MIN_GAP_PX к остальным.
 *  4. Сиропы — лужа на каждом пути до схождения: у каждой клетки обороны свой Сироп — клетка, лужа из которой ложится на пути этой обороны там, где их достаёт Таблетка
 *     (бегуна ранят только в луже, решение 20 октября 2026); syrupA — у pillA, syrupB — у pillB (или вторая лужа на пути pillA), syrupC — третий канал или лужа выше по путям.
 *  5. Шприцы — линия луча через карту (16 направлений) с наибольшей длиной путей под лучом с весом доли бактерий; луч обрывается на зубе (глава 2); syringeB — вторая линия со
 *     скидкой за уже накрытое первым лучом.
 *  7. Канал группы (для правки бота К1, решение владельца 22 ноября 2026, сообщение 1, п. 2.3): номер клетки обороны (anchors), пути которой группа бьёт; Таблетки pillA/pillB — канал
 *     своей обороны; остальные — по длине путей канала в радиусе башни (у Шприца — под лучом): группа в канале, если на пути других каналов приходится не больше CHANNEL_SIDE_SHARE
 *     этой длины; иначе (бьёт несколько каналов — Ампула, луч поперёк каналов) или ничего не бьёт — null (общая). Клетки и лучи этот шаг не меняет.
 * Возвращает { groups: {ключ: { cell: [c, r], aim? }}, anchors: [...], routes: [...], notes: {ключ: строка — какой путь закрывает}, channels: {ключ: номер клетки обороны или null},
 * channelLen: {ключ: [длина путей каждого канала в охвате группы, px]} (кроме Таблеток обороны) }.
 */

/** Доля радиуса: клетка «держит» путь, если длина пути в радиусе Таблетки ≥ HOLD_SHARE × радиус. */
export const HOLD_SHARE = 1.6;
/** Вторая точка обороны — не ближе, пикселей (2 × радиус глушения спор 150 px). */
export const SPREAD_PX = 300;
/** Шипучка и Сироп — не ближе к Таблеткам и друг к другу, пикселей (две клетки): не все башни в одном круге 150 px. */
export const MIN_GAP_PX = 150;
/** Скидка за уже накрытое (охват Шипучек C–E и второго луча). */
const OVERLAP = 0.4;
/**
 * Канал группы (шаг 7): длина путей другого канала в охвате группы (доля от длины путей главного), при которой группа ещё считается башней одного канала. На «Носе» луч syringeA
 * (7,17) идёт вдоль нижнего канала и задевает верхний (437 и 69 px, 16 %) — нижний; Ампула (1512 и 1444 px), Шипучки D, E (76 %, 74 %) бьют оба канала — общие.
 */
export const CHANNEL_SIDE_SHARE = 0.25;
/** Сколько направлений у луча Шприца (как AIM_STEPS в src/level.ts). */
export const AIM_STEPS = 16;
/** Первый Шприц: сколько разных мест бот может попробовать на карте и насколько они удалены друг от друга, клеток. */
const FIRST_BEAM_PLACES = 4;
const FIRST_BEAM_GAP = 5;

export function graphLayout({ graph, map, cols, rows, ranges, beam, toothRadius = 0.42, firstBeam = 0, occupied = [] }) {
  const tile = map.tile;
  const center = (c, r) => ({ x: map.orgW + tile * (c + 0.5), y: tile * (r + 0.5) });
  const taken = new Set([...(graph.pathCells ?? []), ...(graph.blockedCells ?? []), ...(graph.teethCells ?? [])].map(([c, r]) => `${c},${r}`));
  const cells = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (!taken.has(`${c},${r}`)) cells.push({ col: c, row: r, ...center(c, r) });
  const teeth = (graph.teethCells ?? []).map(([c, r]) => center(c, r));

  // отрезки дорожки
  const byId = new Map(graph.edges.map((e) => [e.id, e]));
  const outOf = {};
  for (const e of graph.edges) (outOf[e.from] ??= []).push(e.id);
  const segs = [];
  const segsOfEdge = new Map();
  for (const e of graph.edges) {
    const list = [];
    for (let i = 0; i < e.pts.length - 1; i++) {
      const [ax, ay] = e.pts[i];
      const [bx, by] = e.pts[i + 1];
      list.push(segs.length);
      segs.push({ x: (ax + bx) / 2, y: (ay + by) / 2, len: Math.hypot(bx - ax, by - ay), edge: e.id, w: 0 });
    }
    segsOfEdge.set(e.id, list);
  }
  // пути и их доли
  const routes = [];
  const walk = (id, acc, w) => {
    const next = outOf[byId.get(id).to] ?? [];
    if (!next.length) {
      routes.push({ edges: [...acc, id], w });
      return;
    }
    for (const n of next) walk(n, [...acc, id], w / next.length);
  };
  for (const id of graph.entrances) walk(id, [], 1 / graph.entrances.length);
  routes.forEach((rt, i) => {
    rt.idx = i;
    rt.segs = new Set(rt.edges.flatMap((id) => segsOfEdge.get(id)));
  });
  for (const rt of routes) for (const si of rt.segs) segs[si].w += rt.w; // доля бактерий на отрезке (сумма по путям, проходящим через него)

  const near = (p, R) => {
    const list = [];
    for (let i = 0; i < segs.length; i++) if (Math.hypot(segs[i].x - p.x, segs[i].y - p.y) <= R) list.push(i);
    return list;
  };
  const covRoute = (list, rt) => list.reduce((s, si) => s + (rt.segs.has(si) ? segs[si].len : 0), 0);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const keyOf = (c) => `${c.col},${c.row}`;
  const used = new Set();
  const farFrom = (c, list, gap) => list.every((o) => dist(c, o) >= gap);

  // 2. оборона
  const Rp = ranges.pill;
  const hold = HOLD_SHARE * Rp;
  const pillLists = cells.map((c) => near(c, Rp));
  const anchors = [];
  const open = new Set(routes.map((rt) => rt.idx));
  while (open.size) {
    let best = null;
    cells.forEach((c, ci) => {
      if (anchors.some((a) => a.cell === c)) return;
      let score = 0;
      let all = 0;
      const holds = [];
      for (const rt of routes) {
        const v = covRoute(pillLists[ci], rt);
        all += rt.w * v;
        if (open.has(rt.idx) && v >= hold) {
          score += rt.w * v;
          holds.push(rt.idx);
        }
      }
      if (score > 0 && (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && all > best.all))) best = { cell: c, ci, score, all, holds };
    });
    if (!best) {
      // ни одна клетка не держит оставшиеся пути дугой — берётся клетка с наибольшим охватом этих путей
      cells.forEach((c, ci) => {
        let score = 0;
        const holds = [];
        for (const rt of routes) {
          if (!open.has(rt.idx)) continue;
          const v = covRoute(pillLists[ci], rt);
          if (v > 0) holds.push(rt.idx);
          score += rt.w * v;
        }
        if (score > 0 && (!best || score > best.score)) best = { cell: c, ci, score, all: score, holds };
      });
      if (!best) break;
    }
    for (const i of best.holds) open.delete(i);
    anchors.push({ cell: best.cell, routes: best.holds, w: best.holds.reduce((s, i) => s + routes[i].w, 0) });
  }
  anchors.sort((a, b) => b.w - a.w);
  const groups = {};
  const notes = {};
  const routeName = (ids) => ids.map((i) => `путь ${i + 1}`).join(', ');
  const put = (key, c, note, aim) => {
    used.add(keyOf(c));
    groups[key] = aim === undefined ? { cell: [c.col, c.row] } : { cell: [c.col, c.row], aim };
    notes[key] = note;
  };
  const a1 = anchors[0];
  put('pillA', a1.cell, `оборона: ${routeName(a1.routes)} (доля бактерий ${Math.round(a1.w * 100)} %)`);
  let a2 = anchors[1] ?? null;
  if (a2) put('pillB', a2.cell, `оборона второго канала: ${routeName(a2.routes)} (доля ${Math.round(a2.w * 100)} %)`);
  else {
    // одна горловина: вторая точка той же обороны не ближе SPREAD_PX
    let best = null;
    cells.forEach((c, ci) => {
      if (used.has(keyOf(c)) || dist(c, a1.cell) < SPREAD_PX) return;
      const v = routes.reduce((s, rt) => s + rt.w * covRoute(pillLists[ci], rt), 0);
      if (v > 0 && (!best || v > best.v)) best = { c, v };
    });
    if (best) {
      a2 = { cell: best.c, routes: a1.routes, w: a1.w, spare: true };
      put('pillB', best.c, `вторая точка обороны (не ближе ${SPREAD_PX} px к первой): ${routeName(a1.routes)}`);
    }
  }
  const defense = [a1, a2].filter(Boolean);

  // 3. Шипучки
  const Rf = ranges.fizz;
  const fizzLists = cells.map((c) => near(c, Rf));
  const covered = new Int32Array(segs.length);
  const mark = (list) => list.forEach((si) => covered[si]++);
  cells.forEach((c, ci) => {
    if (defense.some((d) => d.cell === c)) mark(pillLists[ci]);
  });
  const pillCells = defense.map((d) => d.cell);
  const fizzFor = (anchor) => {
    const rts = anchor.routes.map((i) => routes[i]);
    let best = null;
    cells.forEach((c, ci) => {
      if (used.has(keyOf(c)) || !farFrom(c, pillCells, MIN_GAP_PX) || dist(c, anchor.cell) > 2.2 * Rp) return;
      const v = rts.reduce((s, rt) => s + rt.w * covRoute(fizzLists[ci], rt), 0);
      if (v > 0 && (!best || v > best.v)) best = { c, ci, v };
    });
    return best;
  };
  const fizzCells = [];
  for (const [key, anchor] of [['fizzA', defense[0]], ['fizzB', defense[1]]]) {
    if (!anchor) continue;
    const f = fizzFor(anchor);
    if (!f) continue;
    put(key, f.c, `рядом с обороной (${routeName(anchor.routes)}), не ближе ${MIN_GAP_PX} px к Таблеткам`);
    fizzCells.push(f.c);
    mark(fizzLists[f.ci]);
  }
  for (const key of ['fizzC', 'fizzD', 'fizzE']) {
    let best = null;
    cells.forEach((c, ci) => {
      if (used.has(keyOf(c)) || !farFrom(c, [...pillCells, ...fizzCells], MIN_GAP_PX)) return;
      const v = fizzLists[ci].reduce((s, si) => s + segs[si].len * segs[si].w * Math.pow(OVERLAP, covered[si]), 0);
      if (v > 0 && (!best || v > best.v)) best = { c, ci, v };
    });
    if (!best) continue;
    const rts = routes.filter((rt) => covRoute(fizzLists[best.ci], rt) > 0).map((rt) => rt.idx);
    put(key, best.c, `добор урона: ${routeName(rts)} (лучший охват с учётом уже накрытого)`);
    fizzCells.push(best.c);
    mark(fizzLists[best.ci]);
  }

  // 4. Сиропы: лужа там, где пути обороны достаёт Таблетка
  const Rs = ranges.syrup;
  const syrupLists = cells.map((c) => near(c, Rs));
  const syrupCells = [];
  const puddled = new Int32Array(segs.length);
  const syrupFor = (anchor, upstream = false) => {
    const rts = anchor.routes.map((i) => routes[i]);
    const inPill = new Set(near(anchor.cell, Rp));
    let best = null;
    cells.forEach((c, ci) => {
      if (used.has(keyOf(c)) || !farFrom(c, [...pillCells, ...syrupCells], MIN_GAP_PX / 2)) return;
      let v = 0;
      for (const si of syrupLists[ci]) {
        if (!rts.some((rt) => rt.segs.has(si))) continue;
        if (!upstream && !inPill.has(si)) continue;
        v += segs[si].len * segs[si].w * Math.pow(OVERLAP, puddled[si]);
      }
      if (v > 0 && (!best || v > best.v)) best = { c, ci, v };
    });
    return best;
  };
  const syrupPlan = [['syrupA', defense[0], false], ['syrupB', anchors[1] ?? defense[0], !anchors[1]], ['syrupC', anchors[2] ?? defense[0], !anchors[2]]];
  for (const [key, anchor, upstream] of syrupPlan) {
    if (!anchor) continue;
    const s = syrupFor(anchor, upstream);
    if (!s) continue;
    put(key, s.c, upstream ? `вторая лужа на путях (${routeName(anchor.routes)})` : `лужа в зоне Таблеток: ${routeName(anchor.routes)} (бегуна ранят только в луже)`);
    syrupCells.push(s.c);
    syrupLists[s.ci].forEach((si) => puddled[si]++);
  }

  // 5. Шприцы: луч через карту, обрывается на зубе
  const dirs = Array.from({ length: AIM_STEPS }, (_, i) => [Math.cos((i * 2 * Math.PI) / AIM_STEPS), Math.sin((i * 2 * Math.PI) / AIM_STEPS)]);
  const toothR = toothRadius * tile;
  const rayList = (c, d) => {
    const [dx, dy] = dirs[d];
    let reach = beam.length;
    for (const t of teeth) {
      const px = t.x - c.x;
      const py = t.y - c.y;
      const along = px * dx + py * dy;
      const perp = Math.abs(-px * dy + py * dx);
      if (along > 0 && perp <= toothR) reach = Math.min(reach, along - Math.sqrt(toothR * toothR - perp * perp));
    }
    const list = [];
    for (let i = 0; i < segs.length; i++) {
      const px = segs[i].x - c.x;
      const py = segs[i].y - c.y;
      const along = px * dx + py * dy;
      if (along >= 0 && along <= reach && Math.abs(-px * dy + py * dx) <= beam.halfWidth) list.push(i);
    }
    return list;
  };
  const beamed = new Int32Array(segs.length);
  const beamLists = {}; // отрезки под лучом каждого Шприца (шаг 7)
  let firstBeams = 0; // сколько мест первого Шприца нашлось
  for (const key of ['syringeA', 'syringeB']) {
    let best = null;
    const options = [];
    for (const c of cells) {
      if (used.has(keyOf(c))) continue;
      if (key === 'syringeA' && occupied.some(([col, row]) => col === c.col && row === c.row)) continue;
      for (let d = 0; d < AIM_STEPS; d++) {
        const list = rayList(c, d);
        // первый Шприц — главный урон начала партии: длина путей под лучом умножается на долю бактерий, которые под лучом проходят (луч вдоль одной ветки пропускал остальные — уровень 24)
        const passing = key === 'syringeA' ? routes.reduce((s, rt) => s + (list.some((si) => rt.segs.has(si)) ? rt.w : 0), 0) : 1;
        const v = passing * list.reduce((s, si) => s + segs[si].len * segs[si].w * Math.pow(OVERLAP, beamed[si]), 0);
        if (v > 0) options.push({ c, d, v, list });
        if (v > 0 && (!best || v > best.v)) best = { c, d, v, list };
      }
    }
    if (best && key === 'syringeA') {
      // места первого Шприца по порядку: лучшее, затем лучшее из тех, что не ближе FIRST_BEAM_GAP клеток к уже названным; бот берёт место номер firstBeam
      const places = [best];
      options.sort((p, q) => q.v - p.v);
      while (places.length < FIRST_BEAM_PLACES) {
        const next = options.find((o) => places.every((q) => dist(o.c, q.c) >= FIRST_BEAM_GAP * tile));
        if (!next) break;
        places.push(next);
      }
      firstBeams = places.length;
      best = places[Math.min(firstBeam, places.length - 1)];
    }
    if (!best) continue;
    const rts = routes.filter((rt) => best.list.some((si) => rt.segs.has(si))).map((rt) => rt.idx);
    put(key, best.c, `луч поперёк путей: ${routeName(rts)}`, best.d);
    best.list.forEach((si) => beamed[si]++);
    beamLists[key] = best.list;
  }
  // 6. Новые башни уровней 2+ (решение владельца 8 ноября 2026, сообщение 1, п. 3.4): клетка — наибольшая длина путей в радиусе башни с весом доли бактерий (без скидки за накрытое:
  //    Ампула бьёт самую прочную бактерию на полкарты, ей важен охват путей, а не соседи); при равенстве — ближе к главной обороне (pillA).
  for (const [key, type] of [['ampuleA', 'ampule']]) {
    const R = ranges[type];
    if (!R) continue;
    let best = null;
    for (const c of cells) {
      if (used.has(keyOf(c))) continue;
      const v = near(c, R).reduce((s, si) => s + segs[si].len * segs[si].w, 0);
      const d = dist(c, a1.cell);
      if (v > 0 && (!best || v > best.v + 1e-6 || (Math.abs(v - best.v) <= 1e-6 && d < best.d))) best = { c, v, d };
    }
    if (!best) continue;
    const rts = routes.filter((rt) => covRoute(near(best.c, R), rt) > 0).map((rt) => rt.idx);
    put(key, best.c, `${type === 'ampule' ? 'Ампула' : type}: наибольший охват путей в радиусе ${Math.round(R)} px (${routeName(rts)}), ближе к главной обороне`);
  }
  // 6б. Правка Б1 (решение владельца 25 ноября 2026, сообщение 1, п. 4.2): Антибиотик, Лампа, Витамин, Холод, Пластырь. Отрезки каждого пути — по порядку от входа к организму;
  //     зона Таблеток обороны — отрезки её путей в радиусе Таблеток; «выше по пути» — до первого отрезка зоны, «ниже» — после него.
  const order = routes.map((rt) => rt.edges.flatMap((id) => segsOfEdge.get(id)));
  const zoneOf = (anchor) => {
    const inPill = new Set(near(anchor.cell, Rp));
    const up = new Set();
    const zone = new Map(); // отрезок зоны → место в зоне по пути (0 — вход в зону, 1 — выход к организму)
    for (const i of anchor.routes) {
      const list = order[i];
      const idx = list.map((si, k) => (inPill.has(si) ? k : -1)).filter((k) => k >= 0);
      if (!idx.length) continue;
      const first = idx[0];
      const last = idx[idx.length - 1];
      for (let k = 0; k < first; k++) up.add(list[k]);
      for (const k of idx) zone.set(list[k], Math.max(zone.get(list[k]) ?? 0, last > first ? (k - first) / (last - first) : 1));
    }
    return { up, zone };
  };
  const pickCell = (anchor, value, maxDist = Infinity) => {
    let best = null;
    for (const c of cells) {
      if (used.has(keyOf(c)) || dist(c, anchor.cell) > maxDist) continue;
      const v = value(c);
      const d = dist(c, anchor.cell);
      if (v > 0 && (!best || v > best.v + 1e-6 || (Math.abs(v - best.v) <= 1e-6 && d < best.d))) best = { c, v, d };
    }
    return best;
  };
  // Антибиотик (яд 6 с, броню не учитывает) — на каждом канале выше Таблеток по пути: наибольшая длина путей канала в его радиусе выше зоны Таблеток (яд действует, пока бактерия идёт
  // к Таблеткам), не дальше 2,5 радиуса Таблетки от обороны; при равенстве — ближе к Таблеткам (claude/antibiotic-edit2, `70e6a66`, — для одной обороны).
  if (ranges.antibiotic) {
    anchors.slice(0, 2).forEach((anchor, i) => {
      const { up } = zoneOf(anchor);
      const best = pickCell(anchor, (c) => near(c, ranges.antibiotic).reduce((s, si) => s + (up.has(si) ? segs[si].len * segs[si].w : 0), 0), 2.5 * Rp);
      if (best) put(i ? 'antibioticB' : 'antibioticA', best.c, `Антибиотик: выше Таблеток по пути (${routeName(anchor.routes)}) — яд до их зоны`);
    });
  }
  const zone1 = zoneOf(a1);
  const inZone = (R, weight) => (c) => near(c, R).reduce((s, si) => s + (zone1.zone.has(si) ? segs[si].len * segs[si].w * weight(zone1.zone.get(si)) : 0), 0);
  // Лампа (подсветка скрытных; подсвеченных видят все башни) — над зоной Таблеток главной обороны: наибольшая длина путей зоны в её радиусе
  if (ranges.lamp) {
    const best = pickCell(a1, inZone(ranges.lamp, () => 1));
    if (best) put('lampA', best.c, `Лампа: свет над зоной Таблеток (${routeName(a1.routes)})`);
  }
  // Витамин (аура: башни в радиусе стреляют чаще; сам не бьёт) — клетка, у которой в радиусе больше всего стреляющих групп главной обороны (Таблетки — за две), при равенстве — ближе к Таблеткам
  if (ranges.vitamin) {
    const shooters = Object.entries(groups).filter(([key]) => !/^syrup/.test(key) && !/^vitamin/.test(key)).map(([key, g]) => ({ w: key === 'pillA' ? 2 : 1, p: center(g.cell[0], g.cell[1]) }));
    const best = pickCell(a1, (c) => shooters.reduce((s, g) => s + (dist(c, g.p) <= ranges.vitamin ? g.w : 0), 0));
    if (best) put('vitaminA', best.c, `Витамин: в радиусе ${Math.round(ranges.vitamin)} px — ${best.v} (Таблетки за две) стреляющих групп главной обороны`);
  }
  // Холод (замораживает всех в радиусе на 1,5 с; слизни не мёрзнут) — бактерии стоят там, где по ним бьют: наибольшая длина путей зоны Таблеток главной обороны в его радиусе
  if (ranges.frost) {
    const best = pickCell(a1, inZone(ranges.frost, () => 1));
    if (best) put('frostA', best.c, `Холод: заморозка в зоне Таблеток (${routeName(a1.routes)})`);
  }
  // Пластырь (приклеивает ближайшую к организму бактерию в радиусе на 3 с) — у выхода зоны Таблеток: длина путей зоны в его радиусе с весом от 0,5 у входа в зону до 1,5 у выхода,
  // чтобы приклеенная бактерия оставалась под Таблетками, а не дальше по пути
  if (ranges.patch) {
    const best = pickCell(a1, inZone(ranges.patch, (pos) => 0.5 + pos));
    if (best) put('patchA', best.c, `Пластырь: у выхода зоны Таблеток (${routeName(a1.routes)})`);
  }
  // 6в. Поздние башни (fx:late6, замер 28 декабря 2026). Вакцина (метит всех в радиусе) — над зоной Таблеток главной обороны. Капельница бьёт по всей карте: ей важна только аура Витамина
  if (ranges.vaccine) {
    const best = pickCell(a1, inZone(ranges.vaccine, () => 1));
    if (best) put('vaccineA', best.c, `Вакцина: метка в зоне Таблеток (${routeName(a1.routes)})`);
  }
  if (ranges.drip) {
    const vit = groups.vitaminA ? center(groups.vitaminA.cell[0], groups.vitaminA.cell[1]) : null;
    for (const key of ['dripA', 'dripB']) {
      const best = pickCell(a1, (c) => (vit && dist(c, vit) <= ranges.vitamin ? 2 : 1));
      if (best) put(key, best.c, vit && dist(best.c, vit) <= ranges.vitamin ? 'Капельница: в ауре Витамина' : 'Капельница: свободная клетка у главной обороны');
    }
  }
  // 7. Каналы групп (правка бота К1): длина путей каждого канала в охвате группы
  const anchorSegs = anchors.map((a) => new Set(a.routes.flatMap((i) => [...routes[i].segs])));
  const channels = {};
  const channelLen = {};
  for (const [key, g] of Object.entries(groups)) {
    if (key === 'pillA') channels[key] = 0;
    else if (key === 'pillB') channels[key] = anchors[1] ? 1 : 0;
    else {
      const type = key.replace(/[A-Z]$/, '');
      const list = type === 'syringe' ? (beamLists[key] ?? []) : ranges[type] ? near(center(g.cell[0], g.cell[1]), ranges[type]) : [];
      const len = anchorSegs.map((set) => list.reduce((s, si) => s + (set.has(si) ? segs[si].len : 0), 0));
      channelLen[key] = len.map(Math.round);
      const top = len.indexOf(Math.max(...len));
      channels[key] = len[top] > 0 && len.every((v, i) => i === top || v <= CHANNEL_SIDE_SHARE * len[top]) ? top : null;
    }
  }
  return {
    firstBeams,
    groups,
    notes,
    channels,
    channelLen,
    anchors: anchors.map((a) => ({ cell: [a.cell.col, a.cell.row], routes: a.routes, w: a.w })),
    routes: routes.map((rt) => ({ edges: rt.edges, w: rt.w })),
  };
}
