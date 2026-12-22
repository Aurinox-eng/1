import { CONFIG } from './config';
import { LEVEL_WAVES, QA_OBSTACLES } from './debug';
import { buildEdge, tileCenter, unitCenter, type Edge } from './pathing';

/** Сеть дорожек карты: узлы — точки (колонка, ряд) в единицах `map.pathUnit` (103 px), не в клетках под башню; колонка ≈ 18 — за правым краем (вход), около −1 — уже в организме (выход).
 *  Ребро — плавная кривая от узла к узлу; бактерии идут по рёбрам только влево, а на каждой развилке (узле, из которого выходит несколько рёбер) выбирают ребро случайно и поровну.
 *  startCenter — центр экрана при старте уровня (в тех же единицах). */
export interface MapSpec {
  cols: number;
  rows: number;
  nodes: Record<string, readonly [number, number]>;
  edges: ReadonlyArray<readonly [string, string]>;
  startCenter: readonly [number, number];
  /** Зубы (глава 2) — непроходимые препятствия: клетки (колонка, ряд) сетки под башни. */
  teeth?: ReadonlyArray<readonly [number, number]>;
  /** Налёт (главы 2 и 7) — разрушаемые препятствия: у каждого 2–3 клетки (колонка, ряд) подряд. */
  plaque?: ReadonlyArray<PlaqueSpec>;
  /** Хрящ (главы 3 и 13) — непроходимое препятствие: клетки (колонка, ряд) сетки под башни, строить нельзя; луч и свет проходят (в главе 3). */
  cartilage?: ReadonlyArray<readonly [number, number]>;
  /** Пробки (главы 3 и 10) — разрушаемые препятствия на короткой ветке дорожки: пока пробка цела, ветка закрыта для бактерий, а клетки, которые достают только её, — для постройки. */
  plugs?: ReadonlyArray<PlugSpec>;
  /** Рубец (глава 4) — непроходимое препятствие: клетки (колонка, ряд) сетки под башни, строить нельзя (как хрящ). */
  scars?: ReadonlyArray<readonly [number, number]>;
  /** Зона «темнота» (главы 4, 9, 12, 15): прямоугольники клеток [колонка от, ряд от, колонка до, ряд до] включительно; башня в зоне видит ближе (`darkness.rangeMul`). */
  dark?: ReadonlyArray<readonly [number, number, number, number]>;
  /** Зона «течение» (глава 5): рёбра (из узла, в узел), на которых бактерии идут быстрее (`flow.speedMul`); зона — клетки дорожки у этих рёбер. */
  flow?: ReadonlyArray<readonly [string, string]>;
  /** Зона «кислота» (глава 6): рёбра (из узла, в узел), на которых бактерии идут медленнее (`acid.speedMul`), а лужи Сиропа живут меньше (`acid.puddleSecMul`); зона — клетки дорожки у этих рёбер. */
  acid?: ReadonlyArray<readonly [string, string]>;
  /** Пищевой комок (глава 6): над картой проплывает комок и на время заслоняет выстрелы башен под собой (`bolus`). */
  bolus?: boolean;
  /** Ворсинки (глава 7): клетки `teeth` рисуются ворсинками — то же непроходимое препятствие, что зуб (строить нельзя, луч и свет не проходят). */
  villi?: boolean;
  /** Камни (глава 8): налёт карты (`plaque`) рисуется камнями; разбитый камень даёт монетный приз (`obstacles.stonePrize`). */
  stones?: boolean;
  /** Перегородки (глава 9) — непроходимое препятствие, как хрящ: строить нельзя, выстрелы проходят; одна перегородка — клетки (колонка, ряд) подряд в ряд или в столбец. */
  septa?: ReadonlyArray<PlaqueSpec>;
  /** Желчный проток (глава 10): зона `acid` рисуется потёками желчи — действует так же, как кислота. */
  bile?: boolean;
  /** Кровь (глава 11): зона `flow` рисуется красными струями — действует так же, как течение главы 5. */
  blood?: boolean;
  /** Эритроциты (глава 11): над картой проплывает стайка и на время заслоняет выстрелы башен под собой (`rbc`; механика пищевого комка). */
  rbc?: boolean;
}
/** Пробка на карте: ребро (из узла, в узел), которое она закрывает; dna — в пробке редкая капсула ДНК (`obstacles.plugDna`). */
export interface PlugSpec {
  edge: readonly [string, string];
  dna?: boolean;
  /** Тромб (глава 11, условие «Тромб» уровня 22): башни его не бьют, ветка открывается сама с волны `conditions.thrombus.untilWave`; без условия ветка открыта с начала. */
  thrombus?: boolean;
  /** Лимфоузел (глава 12): большой, башни разбивают его, как пробку, за `obstacles.lymphHits` ударов. */
  lymph?: boolean;
}
/** Один налёт на карте: клетки, которые он закрывает. */
export interface PlaqueSpec {
  cells: ReadonlyArray<readonly [number, number]>;
}

/** Узлы карты «Рот» (уровни 3–4): входы (A, E, B), развилка у губ (L), челюсти (U — верхняя, D — нижняя), язык (M), глотка (T), изгиб глотки (G1, G2) и выход (X).
 *  Изгиб глотки T–G1–G2–X — по правилу карт (решение владельца 18 ноября 2026, сообщение 1, п. 5; docs/td-rules.md): для каждого пути есть клетка, где одна бактерия проходит под Таблеткой ≥ 700 px (qa/map-check.mjs). */
const MOUTH_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 2.2], E: [18.6, 7.0], B: [18.6, 11.8],
  L: [15.6, 7.0],
  U1: [13.3, 2.6], M1: [12.8, 7.0], D1: [13.3, 11.4], // спуски с челюстей на язык (уровень 4) — правее дуг зубов, чтобы дорожка не ложилась на зуб
  U2: [7.2, 2.4], M2: [7.4, 7.0], D2: [7.2, 11.6],
  T: [5.0, 7.0],
  G1: [3.5, 4.8], G2: [1.6, 9.2], // изгиб глотки: вверх, вниз и к выходу
  X: [-1, 7.0],
};
/** Зубы карты «Рот»: две дуги по четыре — между верхней челюстью и языком и между языком и нижней челюстью (клетки сетки под башни). */
const MOUTH_TEETH: ReadonlyArray<readonly [number, number]> = [[10, 6], [12, 5], [14, 5], [16, 6], [10, 12], [12, 13], [14, 13], [16, 12]];

/**
 * Узлы карты «Ухо» (глава 3, уровни 5–6; план docs/levels30-enemies-plan-2026-10-26.md, п. 7): входы справа — раковина (A — завиток сверху, E — середина, B — мочка снизу),
 * C — раковина (уровень 5), L — у мочки (уровень 6), слуховой проход — длинная S-кривая K1 → K2 → K3 → D (барабанная перепонка) → X (выход).
 * Короткие ветки K1 → K3 и K2 → D закрыты пробками (серой); разбита — ветка открыта и срезает изгиб прохода.
 */
const EAR_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 1.8], E: [18.6, 7.0], B: [18.6, 12.2],
  C: [15.0, 7.0], L: [13.6, 11.6],
  K1: [12.4, 2.6], K2: [9.4, 11.0], K3: [6.8, 3.0],
  D: [5.0, 8.6],
  G1: [3.3, 4.6], G2: [1.5, 9.4], // изгиб у выхода (за перепонкой): вверх, вниз и к выходу — по правилу карт для каждого пути есть клетка ≥ 700 px под Таблеткой
  X: [-1, 7.0],
};
/** Хрящ карты «Ухо»: клетки (колонка, ряд) сетки под башни — у изгибов слухового прохода; на хрящ башню не поставить. */
const EAR_CARTILAGE: ReadonlyArray<readonly [number, number]> = [[5, 11], [13, 11], [13, 12], [17, 6]];
/** Общий хвост карты «Ухо»: перепонка D → изгиб G1–G2 → выход. */
const EAR_TAIL: ReadonlyArray<readonly [string, string]> = [['D', 'G1'], ['G1', 'G2'], ['G2', 'X']];

/**
 * Узлы карты «Кожа» (глава 4, уровни 7–8; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter4-build-2026-12-09.md): входы справа (A — сверху, E — середина, B — снизу),
 * V — у нижнего входа (уровень 8); дорожка-«порез» зигзагом W1 → W2 → W3 → W4, перемычка W1 → H → W3 срезает нижнюю петлю; изгиб у выхода G1–G2 — по правилу карт.
 */
const SKIN_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 1.8], E: [18.6, 7.0], B: [18.6, 12.2],
  V: [15.2, 11.4],
  W1: [14.6, 3.0], H: [11.8, 6.4], W2: [11.0, 11.4], W3: [7.6, 3.0], W4: [5.2, 10.2],
  G1: [3.3, 4.6], G2: [1.5, 9.4],
  X: [-1, 7.0],
};
/** Рубцы карты «Кожа»: клетки (колонка, ряд) у изгибов пореза; строить нельзя. */
const SKIN_SCARS: ReadonlyArray<readonly [number, number]> = [[6, 9], [13, 13], [17, 9], [20, 3]];
/** Зона «темнота» карты «Кожа»: полоса клеток посередине карты (под перемычкой и нижней петлёй). */
const SKIN_DARK: ReadonlyArray<readonly [number, number, number, number]> = [[11, 0, 15, 18]];
/** Общая часть карты «Кожа»: зигзаг пореза, перемычка и изгиб у выхода. */
const SKIN_BODY: ReadonlyArray<readonly [string, string]> = [['W1', 'W2'], ['W1', 'H'], ['H', 'W3'], ['W2', 'W3'], ['W3', 'W4'], ['W4', 'G1'], ['G1', 'G2'], ['G2', 'X']];

/**
 * Узлы карты «Лёгкие» (глава 5, уровни 9–10; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter5-build-2026-12-13.md): входы справа — бронхи (A — верхний, B — нижний),
 * E — трахея посередине (уровень 10); бронхи ветвятся: верхний U1 → U2, нижний D1 → D2, перемычки U1 → K и D1 → K к середине; ветви сходятся в M; изгиб у выхода G1–G2 — по правилу карт.
 */
const LUNG_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 1.8], E: [18.6, 7.0], B: [18.6, 12.2],
  U1: [14.6, 2.4], U2: [9.6, 2.8], D1: [14.6, 11.6], D2: [9.6, 11.2],
  K: [11.6, 7.0], M: [6.4, 7.0],
  G1: [3.3, 4.6], G2: [1.5, 9.4],
  X: [-1, 7.0],
};
/** Общая часть карты «Лёгкие»: ветви бронхов, перемычки к середине, слияние и изгиб у выхода. */
const LUNG_BODY: ReadonlyArray<readonly [string, string]> = [['U1', 'U2'], ['D1', 'D2'], ['U1', 'K'], ['D1', 'K'], ['U2', 'M'], ['K', 'M'], ['D2', 'M'], ['M', 'G1'], ['G1', 'G2'], ['G2', 'X']];
/** Зона «течение» карты «Лёгкие»: длинные прямые ветви бронхов. */
const LUNG_FLOW: ReadonlyArray<readonly [string, string]> = [['U1', 'U2'], ['D1', 'D2']];

/**
 * Узлы карты «Желудок» (глава 6, уровни 11–12; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter6-build-2026-12-15.md): вход сверху справа — пищевод (A),
 * B — второй вход снизу (уровень 12); мешок: верх (малая кривизна) Q1 → Q2, правая стенка вниз Q1 → R1, дно (большая кривизна) R1 → R2, перемычка через середину Q1 → K → R2;
 * всё сходится к привратнику P; изгиб у выхода G1–G2 — по правилу карт.
 */
const STOMACH_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 1.8], B: [18.6, 12.2],
  Q1: [14.8, 2.8], Q2: [9.6, 2.2], R1: [14.4, 10.8], R2: [9.4, 11.8],
  K: [11.6, 7.0], P: [5.8, 7.0],
  G1: [3.3, 4.6], G2: [1.5, 9.4],
  X: [-1, 7.0],
};
/** Общая часть карты «Желудок»: стенки мешка, перемычка, привратник и изгиб у выхода. */
const STOMACH_BODY: ReadonlyArray<readonly [string, string]> = [['Q1', 'Q2'], ['Q1', 'R1'], ['Q1', 'K'], ['K', 'R2'], ['R1', 'R2'], ['Q2', 'P'], ['R2', 'P'], ['P', 'G1'], ['G1', 'G2'], ['G2', 'X']];
/** Зона «кислота» карты «Желудок»: дно мешка. */
const STOMACH_ACID: ReadonlyArray<readonly [string, string]> = [['R1', 'R2'], ['R2', 'P']];

/**
 * Узлы карты «Кишечник» (глава 7, уровни 13–14; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter7-build-2026-12-16.md): вход сверху справа (A),
 * B — второй вход снизу справа (уровень 14); длинная извилистая кишка петлями: верхний ход I1 → I2, петля вправо I2 → I3 → I4, нижний ход I4 → I5, подъём I5 → I6;
 * короткая перемычка I2 → I6 срезает петлю; изгиб у выхода G1–G2 — по правилу карт.
 */
const GUT_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 1.8], B: [18.6, 12.2],
  I1: [12.4, 2.0], I2: [10.8, 5.8], I3: [15.8, 6.6], I4: [15.6, 10.6], I5: [10.0, 11.8], I6: [6.8, 7.2],
  G1: [3.3, 4.6], G2: [1.5, 9.4],
  X: [-1, 7.0],
};
/** Общая часть карты «Кишечник»: петли кишки, перемычка и изгиб у выхода. */
const GUT_BODY: ReadonlyArray<readonly [string, string]> = [['I1', 'I2'], ['I2', 'I3'], ['I3', 'I4'], ['I4', 'I5'], ['I5', 'I6'], ['I2', 'I6'], ['I6', 'G1'], ['G1', 'G2'], ['G2', 'X']];

/** Ворсинки карты «Кишечник»: клетки (колонка, ряд) сетки под башни внутри петель кишки; строить нельзя, луч и свет не проходят (как зубы главы 2). */
const GUT_VILLI: ReadonlyArray<readonly [number, number]> = [[18, 5], [14, 11], [7, 11], [2, 7]];
/** Налёт карты «Кишечник»: внутри нижней петли (3 клетки) и над подъёмом к выходу (2 клетки); башни разбивают его ударами (как в главе 2). */
const GUT_PLAQUE: ReadonlyArray<PlaqueSpec> = [{ cells: [[16, 10], [17, 10], [18, 10]] }, { cells: [[4, 5], [5, 5]] }];

/**
 * Узлы карты «Мочевой пузырь» (глава 8, уровни 15–16; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter8-build-2026-12-17.md): вход сверху справа (A),
 * B — второй вход снизу справа (уровень 16); у T1 дорожка расходится и огибает пузырь двумя дугами: верхняя T1 → U1 → U2, нижняя T1 → L1 → L2 → L3; дуги сходятся в шейке N;
 * изгиб у выхода G1–G2 — по правилу карт.
 */
const BLADDER_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 2.0], B: [18.6, 12.0],
  T1: [14.6, 2.6], U1: [10.0, 1.6], U2: [7.4, 3.4], L1: [15.4, 7.2], L2: [12.2, 10.8], L3: [8.2, 10.6],
  N: [6.0, 7.0], G1: [3.3, 4.4], G2: [1.5, 9.6],
  X: [-1, 7.0],
};
/** Общая часть карты «Мочевой пузырь»: две дуги вокруг пузыря, шейка и изгиб у выхода. */
const BLADDER_BODY: ReadonlyArray<readonly [string, string]> = [['T1', 'U1'], ['U1', 'U2'], ['U2', 'N'], ['T1', 'L1'], ['L1', 'L2'], ['L2', 'L3'], ['L3', 'N'], ['N', 'G1'], ['G1', 'G2'], ['G2', 'X']];
/** Зона «течение» карты «Мочевой пузырь»: начало обеих дуг. */
const BLADDER_FLOW: ReadonlyArray<readonly [string, string]> = [['T1', 'L1'], ['U1', 'U2']];
/** Камни карты «Мочевой пузырь»: два камня по 2 клетки внутри пузыря; башни разбивают их ударами, разбитый даёт монеты. */
const BLADDER_STONES: ReadonlyArray<PlaqueSpec> = [{ cells: [[10, 6], [11, 6]] }, { cells: [[12, 8], [13, 8]] }];

/** Перевод точки макета карт (docs/mockups/maps-levels-1-4.html: колонка и ряд клеток 77,25 px, колонка от края организма) в единицы `map.pathUnit`. */
/**
 * Узлы карты «Почки» (глава 9, уровни 17–18; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter9-build-2026-12-18.md): вход сверху справа (A),
 * B — второй вход снизу справа (уровень 18, сразу к нижней доле). Много развилок (для Следопыта): у K1 — верхняя и нижняя доли, в каждой доле ещё по развилке на две ветки
 * (U1 → Ua | Ub → M1, D1 → Da | Db → M2); доли сходятся в лоханке P; изгиб у выхода G1–G2 — по правилу карт.
 */
const KIDNEY_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 2.0], B: [18.6, 12.0],
  K1: [15.6, 6.5], U1: [13.0, 3.0], D1: [13.0, 10.2], Ua: [10.4, 1.4], Ub: [10.0, 4.8], M1: [7.6, 3.2], Da: [10.0, 8.6], Db: [10.4, 12.0], M2: [7.6, 10.4],
  P: [5.4, 6.8], G1: [3.3, 4.4], G2: [1.5, 9.6],
  X: [-1, 7.0],
};
/** Общая часть карты «Почки»: две доли с развилками, лоханка и изгиб у выхода. */
const KIDNEY_BODY: ReadonlyArray<readonly [string, string]> = [
  ['K1', 'U1'], ['K1', 'D1'], ['U1', 'Ua'], ['U1', 'Ub'], ['Ua', 'M1'], ['Ub', 'M1'], ['D1', 'Da'], ['D1', 'Db'], ['Da', 'M2'], ['Db', 'M2'], ['M1', 'P'], ['M2', 'P'], ['P', 'G1'], ['G1', 'G2'], ['G2', 'X'],
];
/** Перегородки карты «Почки»: между долями (ряд) и внутри верхней доли (столбец). */
const KIDNEY_SEPTA: ReadonlyArray<PlaqueSpec> = [{ cells: [[11, 9], [12, 9], [13, 9], [14, 9]] }, { cells: [[14, 3], [14, 4]] }];
/** Темнота карты «Почки»: нижняя доля. */
const KIDNEY_DARK: ReadonlyArray<readonly [number, number, number, number]> = [[11, 11, 15, 15]];

/**
 * Узлы карты «Печень» (глава 10, уровни 19–20; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter10-build-2026-12-20.md): вход сверху справа (A),
 * B — второй вход снизу справа (уровень 20, сразу в нижний путь). У H1 три пути: верхняя доля H1 → R1 → R2, нижний путь вдоль желчного протока H1 → L1 → L2 → L3
 * и короткий средний H1 → M, закрытый пробкой; все сходятся в воротах печени P; изгиб у выхода G1–G2 — по правилу карт.
 */
const LIVER_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 2.0], B: [18.6, 12.0],
  H1: [15.4, 3.2], R1: [11.6, 1.6], R2: [7.8, 3.0], M: [10.8, 6.2], L1: [14.4, 7.8], L2: [10.8, 10.0], L3: [7.4, 10.8],
  P: [5.4, 6.8], G1: [3.3, 4.4], G2: [1.5, 9.6],
  X: [-1, 7.0],
};
/** Общая часть карты «Печень»: три пути, ворота и изгиб у выхода. */
const LIVER_BODY: ReadonlyArray<readonly [string, string]> = [
  ['H1', 'R1'], ['R1', 'R2'], ['R2', 'P'], ['H1', 'L1'], ['L1', 'L2'], ['L2', 'L3'], ['L3', 'P'], ['H1', 'M'], ['M', 'P'], ['P', 'G1'], ['G1', 'G2'], ['G2', 'X'],
];
/** Желчный проток (зона «кислота») карты «Печень»: конец нижнего пути. */
const LIVER_BILE: ReadonlyArray<readonly [string, string]> = [['L2', 'L3'], ['L3', 'P']];

/**
 * Узлы карты «Кровь» (глава 11, уровни 21–22; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter11-build-2026-12-20.md): вход сверху справа (A),
 * B — второй вход снизу справа (уровень 22, сразу в нижний сосуд). У V1 три пути: верхний сосуд V1 → U1 → U2, нижний V1 → W1 → W2 → W3 и короткий средний V1 → C
 * (на уровне 22 его закрывает тромб до 25-й волны); все сходятся в узле J; изгиб у выхода G1–G2 — по правилу карт.
 */
const BLOOD_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 3.0], B: [18.6, 12.4],
  V1: [15.0, 4.0], U1: [11.4, 2.0], U2: [7.6, 3.4], C: [11.0, 7.0], W1: [14.6, 11.2], W2: [10.4, 12.2], W3: [7.0, 10.8],
  J: [5.2, 7.0], G1: [3.3, 4.4], G2: [1.5, 9.6],
  X: [-1, 7.0],
};
/** Общая часть карты «Кровь»: три пути, слияние и изгиб у выхода. */
const BLOOD_BODY: ReadonlyArray<readonly [string, string]> = [
  ['V1', 'U1'], ['U1', 'U2'], ['U2', 'J'], ['V1', 'C'], ['C', 'J'], ['V1', 'W1'], ['W1', 'W2'], ['W2', 'W3'], ['W3', 'J'], ['J', 'G1'], ['G1', 'G2'], ['G2', 'X'],
];
/** Течение в крови: середины верхнего и нижнего сосудов. */
const BLOOD_FLOW: ReadonlyArray<readonly [string, string]> = [['U1', 'U2'], ['W2', 'W3']];

/**
 * Узлы карты «Лимфа» (глава 12, уровни 23–24; план docs/levels30-enemies-plan-2026-10-26.md, п. 7; состав — docs/chapter12-build-2026-12-22.md): вход сверху справа (A),
 * B — второй вход снизу справа (уровень 24, сразу в нижний проток). У S1 два пути: верхний S1 → T1 → T2 и нижний S1 → D1 → D2 → D3; от D1 отходит короткая ветка
 * D1 → C → T2 — её закрывает лимфоузел; пути сходятся в узле J; изгиб у выхода G1–G2 — по правилу карт.
 */
const LYMPH_NODES: Record<string, readonly [number, number]> = {
  A: [18.6, 2.6], B: [18.6, 11.8],
  S1: [15.6, 4.2], T1: [11.8, 1.8], T2: [8.0, 4.4], D1: [14.4, 8.2], C: [10.8, 6.9], D2: [12.2, 11.8], D3: [7.8, 11.0],
  J: [5.2, 7.2], G1: [3.3, 4.4], G2: [1.5, 9.6],
  X: [-1, 7.0],
};
/** Общая часть карты «Лимфа»: два протока, ветка за лимфоузлом, слияние и изгиб у выхода. */
const LYMPH_BODY: ReadonlyArray<readonly [string, string]> = [
  ['S1', 'T1'], ['T1', 'T2'], ['T2', 'J'], ['S1', 'D1'], ['D1', 'D2'], ['D2', 'D3'], ['D3', 'J'], ['D1', 'C'], ['C', 'T2'], ['J', 'G1'], ['G1', 'G2'], ['G2', 'X'],
];
/** Темнота карты «Лимфа»: изгиб нижнего протока. */
const LYMPH_DARK: ReadonlyArray<readonly [number, number, number, number]> = [[11, 12, 15, 14]];

const fromMockup = (col: number, row: number): readonly [number, number] => [col * 0.75 - 0.5, (row + 0.5) * 0.75 - 0.5];

/**
 * Карты — данные, а не код: другая карта — другие таблицы.
 *  roots — «корни» (уровни 2–10, пока у них нет своих карт): три «кончика» справа (входы) сходятся в каналы, между ветвями длинные петли, у организма «ствол», который расходится тремя «корешками» (выходами).
 *  throat — «Горло» уровня 1 (документ дизайна docs/redesign-2026-10-19.md, раздел 8; макет `?map=1`): два входа сходятся в одно горло, длинная S-кривая, у организма развилка на два выхода.
 *  nose — «Нос» уровня 2 (план docs/level2-plan-2026-10-23.md, раздел 2.5; макет `?map=2`): два входа, два канала до организма, перемычка из верхнего канала в нижний; три маршрута, верхний канал получает 25 % бактерий, нижний — 75 %.
 *   У спусков каналов — изгибы (узлы UD и LD; решение владельца 18 ноября 2026, сообщение 1, п. 3): по правилу карт (docs/td-rules.md) для каждого пути есть клетка, где одна бактерия проходит под Таблеткой ≥ 700 px (qa/map-check.mjs).
 */
export const MAPS: Record<'roots' | 'throat' | 'nose' | 'mouth3' | 'mouth4' | 'ear5' | 'ear6' | 'skin7' | 'skin8' | 'lungs9' | 'lungs10' | 'stomach11' | 'stomach12' | 'intestine13' | 'intestine14' | 'bladder15' | 'bladder16' | 'kidney17' | 'kidney18' | 'liver19' | 'liver20' | 'blood21' | 'blood22' | 'lymph23' | 'lymph24', MapSpec> = {
  roots: {
    cols: 24,
    rows: 19,
    nodes: {
      T1: [18.6, 2.4], T2: [18.6, 7.0], T3: [18.6, 11.6], // кончики корня справа — входы
      K1: [14.2, 3.2], K2: [15.6, 7.0], K3: [13.6, 10.8],
      Mu: [11.4, 5.0], Ml: [11.0, 9.0],
      Ru: [9.8, 2.2], Rl: [9.2, 11.8],
      Nu: [6.6, 4.8], Nl: [6.2, 9.3],
      Z: [4.0, 7.0], // «ствол» у организма
      X1: [-1, 3.4], X2: [-1, 7.0], X3: [-1, 10.6], // корешки к организму — выходы
    },
    edges: [
      ['T1', 'K1'], ['T2', 'K2'], ['T3', 'K3'],
      ['K1', 'Mu'], ['K1', 'Ru'], ['K2', 'Mu'], ['K2', 'Ml'], ['K3', 'Ml'], ['K3', 'Rl'],
      ['Mu', 'Nu'], ['Ru', 'Nu'], ['Ml', 'Nl'], ['Rl', 'Nl'],
      ['Nu', 'Z'], ['Nl', 'Z'],
      ['Z', 'X1'], ['Z', 'X2'], ['Z', 'X3'],
    ],
    /** У «ствола» (узла Z), через который идут все бактерии. Решение владельца 15 октября 2026 (docs/tester-feedback-plan-2026-10-15.md, пункт 1): «ствол» на экране около x = 434,
     *  все клетки, достающие всех бактерий, в окне, а плашка «◀ Организм» его не закрывает. */
    startCenter: [6.0, 7],
  },
  throat: {
    cols: 24,
    rows: 19,
    nodes: {
      A: fromMockup(24.6, 4), B: fromMockup(24.6, 14), // два входа справа
      M: fromMockup(16, 9), // слияние — место первой обороны
      S1: fromMockup(11, 4), S2: fromMockup(7, 13), // S-кривая
      F: fromMockup(4, 9), // развилка у организма
      X1: fromMockup(-0.5, 4.5), X2: fromMockup(-0.5, 13.5), // выходы
    },
    edges: [['A', 'M'], ['B', 'M'], ['M', 'S1'], ['S1', 'S2'], ['S2', 'F'], ['F', 'X1'], ['F', 'X2']],
    /** Между слиянием и развилкой: в окне и слияние, и S-кривая. */
    startCenter: [8.0, 6.6],
  },
  nose: {
    cols: 24,
    rows: 19,
    nodes: {
      A: fromMockup(24.6, 3.5), B: fromMockup(24.6, 15.5), // два входа справа
      U1: fromMockup(17, 3.5), L1: fromMockup(17, 15.5), // начало каналов; из U1 бактерия идёт в верхний или нижний канал (перемычка U1–LB)
      UB: fromMockup(12, 4.5), LB: fromMockup(12, 14.5),
      UD: fromMockup(8.5, 8.2), LD: fromMockup(8.5, 10.8), // изгибы у спусков каналов
      U2: fromMockup(5.5, 3.5), L2: fromMockup(5.5, 15.5), // концы каналов у организма
      X: fromMockup(-0.5, 9.5), // выход — один, оба канала сходятся только здесь
    },
    edges: [['A', 'U1'], ['B', 'L1'], ['U1', 'UB'], ['L1', 'LB'], ['U1', 'LB'], ['UB', 'UD'], ['UD', 'U2'], ['LB', 'LD'], ['LD', 'L2'], ['U2', 'X'], ['L2', 'X']],
    /** У концов каналов: в окне и оба конца каналов, и выход. */
    startCenter: [6.5, 7.0],
  },
  /** «Рот» уровня 3 (глава 2 «Рот и зубы»): один вход посередине (губы), за ним развилка на три пути — вдоль верхней челюсти, по языку и вдоль нижней челюсти; у глотки пути сходятся в один выход.
   *  Зубы — две дуги между путями (луч и свет через зуб не проходят), налёт — у дуг. */
  mouth3: {
    cols: 24,
    rows: 19,
    nodes: MOUTH_NODES,
    edges: [['E', 'L'], ['L', 'U1'], ['L', 'M1'], ['L', 'D1'], ['U1', 'U2'], ['M1', 'M2'], ['D1', 'D2'], ['U2', 'T'], ['M2', 'T'], ['D2', 'T'], ['T', 'G1'], ['G1', 'G2'], ['G2', 'X']],
    startCenter: [6.5, 7.0],
    teeth: MOUTH_TEETH,
    /** Налёт: у глотки над языком (3 клетки, над изгибом глотки) и у нижней дуги зубов (2 клетки). */
    plaque: [{ cells: [[1, 6], [2, 6], [3, 6]] }, { cells: [[12, 11], [13, 11]] }],
  },
  /** «Рот» уровня 4: та же карта, но входов два — сверху и снизу справа (по челюстям); с каждой челюсти есть съезд на язык. Средний вход закрыт. */
  mouth4: {
    cols: 24,
    rows: 19,
    nodes: MOUTH_NODES,
    edges: [['A', 'U1'], ['B', 'D1'], ['U1', 'U2'], ['U1', 'M1'], ['D1', 'M1'], ['D1', 'D2'], ['M1', 'M2'], ['U2', 'T'], ['M2', 'T'], ['D2', 'T'], ['T', 'G1'], ['G1', 'G2'], ['G2', 'X']],
    startCenter: [6.5, 7.0],
    teeth: MOUTH_TEETH,
    /** Налёт: у глотки под языком (3 клетки, под изгибом глотки) и у верхней дуги зубов (2 клетки) — зеркально уровню 3. */
    plaque: [{ cells: [[2, 14], [3, 14], [4, 14]] }, { cells: [[12, 7], [13, 7]] }],
  },
  /** «Ухо» уровня 5 (глава 3): один вход посередине (раковина), за ним длинный слуховой проход S-кривой; две короткие ветки закрыты пробками (в первой — капсула ДНК). */
  ear5: {
    cols: 24,
    rows: 19,
    nodes: EAR_NODES,
    edges: [['E', 'C'], ['C', 'K1'], ['K1', 'K2'], ['K2', 'K3'], ['K3', 'D'], ...EAR_TAIL, ['K1', 'K3'], ['K2', 'D']],
    startCenter: [7.5, 7.0],
    cartilage: EAR_CARTILAGE,
    plugs: [{ edge: ['K1', 'K3'], dna: true }, { edge: ['K2', 'D'] }],
  },
  /** «Ухо» уровня 6: та же карта, входов два — сверху (завиток) и снизу (мочка); верхний вход идёт в начало прохода, нижний — к его нижнему изгибу. Капсула ДНК — во второй пробке. */
  ear6: {
    cols: 24,
    rows: 19,
    nodes: EAR_NODES,
    edges: [['A', 'K1'], ['B', 'L'], ['L', 'K2'], ['K1', 'K2'], ['K2', 'K3'], ['K3', 'D'], ...EAR_TAIL, ['K1', 'K3'], ['K2', 'D']],
    startCenter: [7.5, 7.0],
    cartilage: EAR_CARTILAGE,
    plugs: [{ edge: ['K1', 'K3'] }, { edge: ['K2', 'D'], dna: true }],
  },
  /** «Кожа» уровня 7 (глава 4): один вход посередине, порез зигзагом с перемычкой; рубцы и полоса темноты посередине. */
  skin7: {
    cols: 24,
    rows: 19,
    nodes: SKIN_NODES,
    edges: [['E', 'W1'], ...SKIN_BODY],
    startCenter: [7.5, 7.0],
    scars: SKIN_SCARS,
    dark: SKIN_DARK,
  },
  /** «Кожа» уровня 8: та же карта, входов два — сверху (к началу пореза) и снизу (через V к нижней петле). */
  skin8: {
    cols: 24,
    rows: 19,
    nodes: SKIN_NODES,
    edges: [['A', 'W1'], ['B', 'V'], ['V', 'W2'], ...SKIN_BODY],
    startCenter: [7.5, 7.0],
    scars: SKIN_SCARS,
    dark: SKIN_DARK,
  },
  /** «Лёгкие» уровня 9 (глава 5): два входа — бронхи сверху и снизу, ветвятся и сходятся к выходу; на длинных ветвях бронхов — течение. */
  lungs9: {
    cols: 24,
    rows: 19,
    nodes: LUNG_NODES,
    edges: [['A', 'U1'], ['B', 'D1'], ...LUNG_BODY],
    startCenter: [7.5, 7.0],
    flow: LUNG_FLOW,
  },
  /** «Лёгкие» уровня 10: та же карта, третий вход — трахея посередине, сразу к перемычкам (узел K). */
  lungs10: {
    cols: 24,
    rows: 19,
    nodes: LUNG_NODES,
    edges: [['A', 'U1'], ['E', 'K'], ['B', 'D1'], ...LUNG_BODY],
    startCenter: [7.5, 7.0],
    flow: LUNG_FLOW,
  },
  /** «Желудок» уровня 11 (глава 6): один вход — пищевод сверху справа; мешок с тремя путями (верх, перемычка, дно с кислотой) к привратнику; над картой проплывает пищевой комок. */
  stomach11: {
    cols: 24,
    rows: 19,
    nodes: STOMACH_NODES,
    edges: [['A', 'Q1'], ...STOMACH_BODY],
    startCenter: [7.5, 7.0],
    acid: STOMACH_ACID,
    bolus: true,
  },
  /** «Желудок» уровня 12: та же карта, второй вход снизу справа — сразу на дно мешка (узел R1). */
  stomach12: {
    cols: 24,
    rows: 19,
    nodes: STOMACH_NODES,
    edges: [['A', 'Q1'], ['B', 'R1'], ...STOMACH_BODY],
    startCenter: [7.5, 7.0],
    acid: STOMACH_ACID,
    bolus: true,
  },
  /** «Кишечник» уровня 13 (глава 7): один вход сверху справа; кишка петлями с перемычкой; ворсинки (непроходимые клетки) и налёт. */
  intestine13: {
    cols: 24,
    rows: 19,
    nodes: GUT_NODES,
    edges: [['A', 'I1'], ...GUT_BODY],
    startCenter: [7.5, 7.0],
    teeth: GUT_VILLI,
    villi: true,
    plaque: GUT_PLAQUE,
  },
  /** «Кишечник» уровня 14: та же карта, второй вход снизу справа — сразу в нижний ход (узел I4). */
  intestine14: {
    cols: 24,
    rows: 19,
    nodes: GUT_NODES,
    edges: [['A', 'I1'], ['B', 'I4'], ...GUT_BODY],
    startCenter: [7.5, 7.0],
    teeth: GUT_VILLI,
    villi: true,
    plaque: GUT_PLAQUE,
  },
  /** «Мочевой пузырь» уровня 15 (глава 8): один вход сверху справа; две дуги вокруг пузыря; течение в начале дуг, камни внутри. */
  bladder15: {
    cols: 24,
    rows: 19,
    nodes: BLADDER_NODES,
    edges: [['A', 'T1'], ...BLADDER_BODY],
    startCenter: [9.0, 6.5],
    flow: BLADDER_FLOW,
    plaque: BLADDER_STONES,
    stones: true,
  },
  /** «Мочевой пузырь» уровня 16: та же карта, второй вход снизу справа — сразу в нижнюю дугу (узел L2). */
  bladder16: {
    cols: 24,
    rows: 19,
    nodes: BLADDER_NODES,
    edges: [['A', 'T1'], ['B', 'L2'], ...BLADDER_BODY],
    startCenter: [9.0, 6.5],
    flow: BLADDER_FLOW,
    plaque: BLADDER_STONES,
    stones: true,
  },
  /** «Почки» уровня 17 (глава 9): один вход сверху справа; доли с развилками, перегородки, темнота в нижней доле. */
  kidney17: {
    cols: 24,
    rows: 19,
    nodes: KIDNEY_NODES,
    edges: [['A', 'K1'], ...KIDNEY_BODY],
    startCenter: [9.0, 6.5],
    septa: KIDNEY_SEPTA,
    dark: KIDNEY_DARK,
  },
  /** «Почки» уровня 18: та же карта, второй вход снизу справа — сразу к развилке нижней доли (узел D1). */
  kidney18: {
    cols: 24,
    rows: 19,
    nodes: KIDNEY_NODES,
    edges: [['A', 'K1'], ['B', 'D1'], ...KIDNEY_BODY],
    startCenter: [9.0, 6.5],
    septa: KIDNEY_SEPTA,
    dark: KIDNEY_DARK,
  },
  /** «Печень» уровня 19 (глава 10): один вход сверху справа; три пути — верхняя доля, нижний вдоль желчного протока и короткий средний под пробкой (в ней — капсула ДНК). */
  liver19: {
    cols: 24,
    rows: 19,
    nodes: LIVER_NODES,
    edges: [['A', 'H1'], ...LIVER_BODY],
    startCenter: [9.0, 6.5],
    acid: LIVER_BILE,
    bile: true,
    plugs: [{ edge: ['H1', 'M'], dna: true }],
  },
  /** «Печень» уровня 20: та же карта, второй вход снизу справа — сразу в нижний путь (узел L1). */
  liver20: {
    cols: 24,
    rows: 19,
    nodes: LIVER_NODES,
    edges: [['A', 'H1'], ['B', 'L1'], ...LIVER_BODY],
    startCenter: [9.0, 6.5],
    acid: LIVER_BILE,
    bile: true,
    plugs: [{ edge: ['H1', 'M'], dna: true }],
  },
  /** «Кровь» уровня 21 (глава 11): один вход сверху справа; три пути — верхний и нижний сосуды с течением и короткий средний; над башнями проплывают эритроциты. */
  blood21: {
    cols: 24,
    rows: 19,
    nodes: BLOOD_NODES,
    edges: [['A', 'V1'], ...BLOOD_BODY],
    startCenter: [9.0, 7.0],
    flow: BLOOD_FLOW,
    blood: true,
    rbc: true,
  },
  /** «Кровь» уровня 22: та же карта, второй вход снизу справа — сразу в нижний сосуд (узел W1); короткий средний путь закрыт тромбом до 25-й волны (условие «Тромб»). */
  blood22: {
    cols: 24,
    rows: 19,
    nodes: BLOOD_NODES,
    edges: [['A', 'V1'], ['B', 'W1'], ...BLOOD_BODY],
    startCenter: [9.0, 7.0],
    flow: BLOOD_FLOW,
    blood: true,
    rbc: true,
    plugs: [{ edge: ['V1', 'C'], thrombus: true }],
  },
  /** «Лимфа» уровня 23 (глава 12): один вход сверху справа; два протока, короткая ветка между ними закрыта лимфоузлом с капсулой ДНК; темнота у изгиба нижнего протока. */
  lymph23: {
    cols: 24,
    rows: 19,
    nodes: LYMPH_NODES,
    edges: [['A', 'S1'], ...LYMPH_BODY],
    startCenter: [9.0, 7.0],
    dark: LYMPH_DARK,
    plugs: [{ edge: ['D1', 'C'], dna: true, lymph: true }],
  },
  /** «Лимфа» уровня 24: та же карта, второй вход снизу справа — сразу в нижний проток (узел D2). */
  lymph24: {
    cols: 24,
    rows: 19,
    nodes: LYMPH_NODES,
    edges: [['A', 'S1'], ['B', 'D2'], ...LYMPH_BODY],
    startCenter: [9.0, 7.0],
    dark: LYMPH_DARK,
    plugs: [{ edge: ['D1', 'C'], dna: true, lymph: true }],
  },
};

/** Какая карта у уровня: уровень 1 — «Горло», уровень 2 — «Нос», уровни 3–4 — «Рот», остальные пока «корни» (свои карты уровней 3–4 — после макетов, решение владельца 18 октября 2026).
 *  В режиме проверки без `&levelwaves` — всегда «корни»: прежний тестовый уровень, на котором построены проверки механик. */
export function mapOfLevel(level: number): keyof typeof MAPS {
  if (!LEVEL_WAVES) return 'roots';
  return level === 1 ? 'throat' : level === 2 ? 'nose' : level === 3 ? 'mouth3' : level === 4 ? 'mouth4' : level === 5 ? 'ear5' : level === 6 ? 'ear6' : level === 7 ? 'skin7' : level === 8 ? 'skin8' : level === 9 ? 'lungs9' : level === 10 ? 'lungs10' : level === 11 ? 'stomach11' : level === 12 ? 'stomach12' : level === 13 ? 'intestine13' : level === 14 ? 'intestine14' : level === 15 ? 'bladder15' : level === 16 ? 'bladder16' : level === 17 ? 'kidney17' : level === 18 ? 'kidney18' : level === 19 ? 'liver19' : level === 20 ? 'liver20' : level === 21 ? 'blood21' : level === 22 ? 'blood22' : level === 23 ? 'lymph23' : level === 24 ? 'lymph24' : 'roots';
}

/** Карта, по которой сейчас идёт партия (меняется `useLevelMap` перед стартом уровня); все таблицы ниже пересчитываются вместе с ней. */
export let MAP_ID: keyof typeof MAPS = 'roots';
export let LEVEL: MapSpec = MAPS.roots;

/** Размер мира в пикселях: зона организма слева + сетка клеток (у всех карт 24 × 19 клеток). */
export const WORLD = {
  w: CONFIG.map.orgW + 24 * CONFIG.map.tile,
  h: 19 * CONFIG.map.tile,
};

/** Готовые рёбра (в том же порядке, что и LEVEL.edges), включая закрытые пробкой (рисуются, но бактерии по ним не ходят). */
export let EDGES: Edge[] = [];
/** Открытые рёбра, выходящие из узла (закрытые пробкой не входят, пока она цела). */
export let EDGES_FROM: Record<string, Edge[]> = {};
/** Открытые рёбра, входящие в узел (отброс Спрея и антитела Сыворотки идут по дорожке назад). */
export let EDGES_TO: Record<string, Edge[]> = {};
/** Номера рёбер, закрытых целой пробкой (глава 3). */
export let CLOSED_EDGES: ReadonlySet<number> = new Set();
/** Рёбра-входы: те, что начинаются в узле, в который ничего не входит (кончики справа). */
export let ENTRANCE_EDGES: Edge[] = [];

export const cellKey = (col: number, row: number): string => `${col},${row}`;

/**
 * «Расстояние до организма по дорожкам» для точки мира: берётся ближайшая к ней точка сети дорожек и считается, сколько
 * пикселей от неё до организма по самому короткому пути. По этому числу башни отличают «вперёд» (бактериям до организма
 * дальше, чем башне — они ещё не дошли) от «назад» (ближе — уже прошли).
 */
export function remainingNear(x: number, y: number): number {
  let best = Infinity;
  let bestRemaining = 0;
  for (const edge of EDGES) {
    for (let i = 0; i < edge.pts.length; i++) {
      const d = Math.hypot(edge.pts[i].x - x, edge.pts[i].y - y);
      if (d < best) {
        best = d;
        bestRemaining = edge.length - edge.cum[i] + edge.remainingAtEnd;
      }
    }
  }
  return bestRemaining;
}

/** Клетки, задетые дорожкой (центр клетки ближе к дорожке, чем полширины дорожки + 0,55 клетки): башни там ставить нельзя.
 *  Запас 0,55 клетки (≈ 42 px при клетке 77,25) = полкаймы дорожки + радиус основания башни + зазор, поэтому башня не заходит на полосу. */
export let PATH_TILES: ReadonlySet<string> = new Set();

/**
 * Закрытые клетки: не на дорожке, но дальше `CONFIG.map.buildMaxDistPx` от неё — башня там ничего бы не достала.
 * Рисуются тёмными (штриховка), ставить башни нельзя.
 */
export let BLOCKED_TILES: ReadonlySet<string> = new Set();

/** Клетки с зубом (`MapSpec.teeth`): строить нельзя, луч и свет через зуб не проходят. */
export let TOOTH_TILES: ReadonlySet<string> = new Set();
/** Центры зубов, пикселей мира (для луча и света). */
export let TOOTH_CENTERS: ReadonlyArray<{ x: number; y: number }> = [];
/** Налёт на карте (`MapSpec.plaque`); какой ещё цел — знает сцена. */
export let PLAQUES: ReadonlyArray<PlaqueSpec> = [];

/** Клетки с хрящом (`MapSpec.cartilage`, глава 3): строить нельзя. */
export let CARTILAGE_TILES: ReadonlySet<string> = new Set();
/** Клетки с рубцом (`MapSpec.scars`, глава 4): входят и в CARTILAGE_TILES (строить нельзя), рисуются рубцом. */
export let SCAR_TILES: ReadonlySet<string> = new Set();
/** Клетки перегородок (глава 9): входят в CARTILAGE_TILES (строить нельзя), рисуются перегородкой. */
export let SEPTUM_TILES: ReadonlySet<string> = new Set();
/** Все клетки перегородок текущей карты. */
function septumCells(): ReadonlyArray<readonly [number, number]> {
  return (LEVEL.septa ?? []).flatMap((p) => p.cells);
}
/** Клетки зоны «темнота» (`MapSpec.dark`): башня в такой клетке видит ближе. */
export let DARK_TILES: ReadonlySet<string> = new Set();
/** Клетки зоны «течение» (`MapSpec.flow`): клетки дорожки, ближайшее ребро которых — ребро течения; бактерия на такой клетке идёт быстрее. */
export let FLOW_TILES: ReadonlySet<string> = new Set();
/** Номера рёбер течения (в EDGES): бактерия на таком ребре идёт быстрее (клетки FLOW_TILES — рисунок зоны). */
export let FLOW_EDGES: ReadonlySet<number> = new Set();
/** Клетки зоны «кислота» (`MapSpec.acid`): клетки дорожки, ближайшее ребро которых — ребро кислоты; лужа Сиропа на такой клетке живёт меньше. */
export let ACID_TILES: ReadonlySet<string> = new Set();
/** Номера рёбер кислоты (в EDGES): бактерия на таком ребре идёт медленнее. */
export let ACID_EDGES: ReadonlySet<number> = new Set();
/** Ребро каждой пробки карты (номер в EDGES, по порядку `LEVEL.plugs`). */
export let PLUG_EDGES: number[] = [];
/** Клетки, которые достают только ветку пробки (по порядку `LEVEL.plugs`): под постройку — после того, как пробка разбита. */
export let PLUG_LOCKED: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [];

/** Связывает рёбра (открытые — в EDGES_FROM и EDGES_TO), находит входы и пересчитывает расстояния до организма по открытым рёбрам. `closed` — номера рёбер под целой пробкой. */
function linkEdges(closed: ReadonlySet<number>): void {
  CLOSED_EDGES = closed;
  EDGES_FROM = {};
  EDGES_TO = {};
  const incoming = new Set<string>();
  for (const edge of EDGES) {
    incoming.add(edge.to);
    if (closed.has(edge.id)) continue;
    (EDGES_FROM[edge.from] ??= []).push(edge);
    (EDGES_TO[edge.to] ??= []).push(edge);
  }
  ENTRANCE_EDGES = EDGES.filter((edge) => !incoming.has(edge.from));
  // Сколько пикселей от узла до организма по самому короткому открытому пути (нужно башням: «ближе всех к организму»)
  const remainingFromNode: Record<string, number> = {};
  const nodeRemaining = (node: string): number => {
    if (node in remainingFromNode) return remainingFromNode[node];
    const next = EDGES_FROM[node];
    const value = next ? Math.min(...next.map((edge) => edge.length + nodeRemaining(edge.to))) : 0;
    remainingFromNode[node] = value;
    return value;
  };
  for (const edge of EDGES) edge.remainingAtEnd = nodeRemaining(edge.to);
}

/** Пробка `index` разбита: её ветка открыта для бактерий (расстояния до организма пересчитываются). */
export function openPlug(index: number): void {
  const id = PLUG_EDGES[index];
  if (id === undefined || id < 0 || !CLOSED_EDGES.has(id)) return;
  linkEdges(new Set([...CLOSED_EDGES].filter((e) => e !== id)));
}

/** Все пробки карты снова целы (новая партия на той же карте). */
export function closePlugs(): void {
  linkEdges(new Set(PLUG_EDGES.filter((id) => id >= 0)));
}

/** Переключает карту на карту уровня `level` и пересчитывает рёбра, входы, расстояния до организма и закрытые клетки (если карта та же — ничего не делает). */
export function useLevelMap(level: number): void {
  const id = mapOfLevel(level);
  if (id === MAP_ID && EDGES.length > 0) return;
  MAP_ID = id;
  LEVEL = MAPS[id];
  EDGES = LEVEL.edges.map(([from, to], i) => buildEdge(i, from, to, LEVEL.nodes[from], LEVEL.nodes[to]));
  PLUG_EDGES = (LEVEL.plugs ?? []).map((plug) => EDGES.find((e) => e.from === plug.edge[0] && e.to === plug.edge[1])?.id ?? -1);
  linkEdges(new Set(PLUG_EDGES.filter((id) => id >= 0)));
  const { pathWidth, tile, buildMaxDistPx } = CONFIG.map;
  const limit = pathWidth / 2 + 0.55 * tile;
  const path = new Set<string>();
  const blocked = new Set<string>();
  const plugLocked: [number, number][][] = PLUG_EDGES.map(() => []);
  // течение — клетки, по которым проходит сама полоса дорожки (центр клетки ближе полуклетки + полдорожки)
  const flowEdges = new Set((LEVEL.flow ?? []).map(([a, b]) => EDGES.find((e) => e.from === a && e.to === b)?.id ?? -1));
  const flowLimit = pathWidth / 2 + 0.2 * tile;
  const flow = new Set<string>();
  const acidEdges = new Set((LEVEL.acid ?? []).map(([a, b]) => EDGES.find((e) => e.from === a && e.to === b)?.id ?? -1));
  const acid = new Set<string>();
  for (let col = 0; col < LEVEL.cols; col++) {
    for (let row = 0; row < LEVEL.rows; row++) {
      const center = tileCenter(col, row);
      let nearest = Infinity;
      let nearestOpen = Infinity;
      let nearestClosed = -1;
      let nearestClosedD = Infinity;
      let nearestEdge = -1;
      for (const edge of EDGES) {
        let d = Infinity;
        for (const p of edge.pts) d = Math.min(d, Math.hypot(p.x - center.x, p.y - center.y));
        if (d < nearest) nearestEdge = edge.id;
        nearest = Math.min(nearest, d);
        if (!CLOSED_EDGES.has(edge.id)) nearestOpen = Math.min(nearestOpen, d);
        else if (d < nearestClosedD) [nearestClosed, nearestClosedD] = [edge.id, d];
      }
      const key = cellKey(col, row);
      if (nearest < limit) path.add(key);
      if (nearest < flowLimit && flowEdges.has(nearestEdge)) flow.add(key);
      else if (nearest < flowLimit && acidEdges.has(nearestEdge)) acid.add(key);
      else if (nearest > buildMaxDistPx) blocked.add(key);
      // клетка достаёт только закрытую ветку: под постройку — после того, как пробка разбита
      else if (nearestOpen > buildMaxDistPx && nearestClosed >= 0) plugLocked[PLUG_EDGES.indexOf(nearestClosed)]?.push([col, row]);
    }
  }
  PATH_TILES = path;
  FLOW_TILES = flow;
  FLOW_EDGES = new Set([...flowEdges].filter((id) => id >= 0));
  ACID_TILES = acid;
  ACID_EDGES = new Set([...acidEdges].filter((id) => id >= 0));
  PLUG_LOCKED = plugLocked;
  const obstacles = QA_OBSTACLES && id === 'roots' ? qaObstacles(path, blocked) : { teeth: LEVEL.teeth ?? [], plaque: LEVEL.plaque ?? [] };
  // клетка с препятствием рисуется самим препятствием, а не штриховкой закрытой клетки
  for (const [c, r] of [...obstacles.teeth, ...obstacles.plaque.flatMap((p) => p.cells), ...(LEVEL.cartilage ?? []), ...(LEVEL.scars ?? []), ...septumCells()]) blocked.delete(cellKey(c, r));
  CARTILAGE_TILES = new Set([...(LEVEL.cartilage ?? []), ...(LEVEL.scars ?? []), ...septumCells()].map(([c, r]) => cellKey(c, r)));
  SEPTUM_TILES = new Set(septumCells().map(([c, r]) => cellKey(c, r)));
  SCAR_TILES = new Set((LEVEL.scars ?? []).map(([c, r]) => cellKey(c, r)));
  const dark = new Set<string>();
  for (const [c0, r0, c1, r1] of LEVEL.dark ?? []) for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) dark.add(cellKey(c, r));
  DARK_TILES = dark;
  BLOCKED_TILES = blocked;
  TOOTH_TILES = new Set(obstacles.teeth.map(([c, r]) => cellKey(c, r)));
  TOOTH_CENTERS = obstacles.teeth.map(([c, r]) => tileCenter(c, r));
  PLAQUES = obstacles.plaque;
}

/**
 * Только режим проверки (`?qa&obstacles`): препятствия главы 2 на тестовой карте «корни» — три зуба (свободные клетки, ближайшие к узлам Nu, Nl и K2) и два налёта
 * (3 и 2 клетки в ряд, ближайшие к узлам Mu и Rl). Клетки подбираются по свободным, поэтому не попадают на дорожку.
 */
function qaObstacles(path: ReadonlySet<string>, blocked: ReadonlySet<string>): { teeth: [number, number][]; plaque: PlaqueSpec[] } {
  const taken = new Set<string>();
  const free = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < LEVEL.cols && r < LEVEL.rows && !path.has(cellKey(c, r)) && !blocked.has(cellKey(c, r)) && !taken.has(cellKey(c, r));
  const run = (node: string, len: number): [number, number][] => {
    const at = unitCenter(LEVEL.nodes[node][0], LEVEL.nodes[node][1]);
    let best: [number, number][] = [];
    let bestD = Infinity;
    for (let c = 0; c + len <= LEVEL.cols; c++) {
      for (let r = 0; r < LEVEL.rows; r++) {
        const cells: [number, number][] = Array.from({ length: len }, (_, i) => [c + i, r]);
        if (!cells.every(([cc, rr]) => free(cc, rr))) continue;
        const mid = tileCenter(c + (len - 1) / 2, r);
        const d = Math.hypot(mid.x - at.x, mid.y - at.y);
        if (d < bestD) [best, bestD] = [cells, d];
      }
    }
    for (const [c, r] of best) taken.add(cellKey(c, r));
    return best;
  };
  const teeth = ['Nu', 'Nl', 'K2'].map((node) => run(node, 1)[0]).filter((cell) => cell !== undefined);
  return { teeth, plaque: [{ cells: run('Mu', 3) }, { cells: run('Rl', 2) }] };
}

/** На каком расстоянии от точки (x, y) в направлении angle луч упирается в зуб (не дальше length), пикселей. */
export function toothCut(x: number, y: number, angle: number, length: number): number {
  const r = CONFIG.obstacles.toothRadius * CONFIG.map.tile;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let cut = length;
  for (const t of TOOTH_CENTERS) {
    const along = (t.x - x) * ux + (t.y - y) * uy;
    if (along < 0) continue;
    const off = Math.abs(-(t.x - x) * uy + (t.y - y) * ux);
    if (off >= r) continue;
    cut = Math.min(cut, Math.max(0, along - Math.sqrt(r * r - off * off)));
  }
  return cut;
}

/** Закрывает ли зуб прямую от (x0, y0) до (x1, y1): свет Лампы до бактерии за зубом не доходит. */
export function toothBlocks(x0: number, y0: number, x1: number, y1: number): boolean {
  if (TOOTH_CENTERS.length === 0) return false;
  const len = Math.hypot(x1 - x0, y1 - y0);
  return len > 0 && toothCut(x0, y0, Math.atan2(y1 - y0, x1 - x0), len) < len;
}

useLevelMap(1);

/** Сколько направлений у луча «Шприца»: тап по башне поворачивает её на 360 / AIM_STEPS градусов (8 → шаг 45°). */
export const AIM_STEPS = 8;

/** Угол направления луча с номером `index` (0 — вправо, дальше по часовой стрелке, как на экране), радианы. */
export function aimAngle(index: number): number {
  return ((index % AIM_STEPS) / AIM_STEPS) * Math.PI * 2;
}

/**
 * Сколько пикселей дорожек накрывает луч из точки (x, y) в направлении angle: луч — полоса длины `length` и полуширины
 * `halfWidth`; считаются кусочки дорожек (их середины), попавшие в полосу. Чем больше, тем больше бактерий пройдёт «под лучом».
 */
export function beamCoverage(x: number, y: number, angle: number, length: number, halfWidth: number): number {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let total = 0;
  for (const edge of EDGES) {
    for (let i = 1; i < edge.pts.length; i++) {
      const mx = (edge.pts[i].x + edge.pts[i - 1].x) / 2 - x;
      const my = (edge.pts[i].y + edge.pts[i - 1].y) / 2 - y;
      const along = mx * ux + my * uy;
      if (along < 0 || along > length) continue;
      if (Math.abs(-mx * uy + my * ux) > halfWidth) continue;
      total += edge.cum[i] - edge.cum[i - 1];
    }
  }
  return total;
}

/** Лучшее направление луча (номер 0…AIM_STEPS-1) из точки: то, где под лучом больше всего дорожки. Так новая башня сразу смотрит с толком. */
export function bestBeamDirection(x: number, y: number, length: number, halfWidth: number): number {
  let best = 0;
  let bestValue = -1;
  for (let i = 0; i < AIM_STEPS; i++) {
    const value = beamCoverage(x, y, aimAngle(i), length, halfWidth);
    if (value > bestValue) {
      bestValue = value;
      best = i;
    }
  }
  return best;
}

/** Клетка под точкой мира или null, если точка вне сетки (например, в зоне организма). */
export function worldToCell(x: number, y: number): [number, number] | null {
  const { orgW, tile } = CONFIG.map;
  const col = Math.floor((x - orgW) / tile);
  const row = Math.floor(y / tile);
  if (col < 0 || col >= LEVEL.cols || row < 0 || row >= LEVEL.rows) return null;
  return [col, row];
}
