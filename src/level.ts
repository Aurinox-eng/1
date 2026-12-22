import { CONFIG } from './config';
import { LEVEL_WAVES, QA_OBSTACLES } from './debug';
import { buildEdge, tileCenter, unitCenter, type Edge, pointAt } from './pathing';

/** Сеть дорожек карты: узлы — точки (колонка, ряд) в единицах `map.pathUnit` (103 px), не в клетках под башню; колонка ≈ 18 — за правым краем (вход), около −1 — уже в организме (выход).
 *  Ребро — плавная кривая от узла к узлу; бактерии идут по рёбрам от входа к выходу, а на каждой развилке (узле, из которого выходит несколько рёбер) выбирают ребро случайно и поровну.
 *  startCenter — центр экрана при старте уровня (в тех же единицах). */
export interface MapSpec {
  cols: number;
  rows: number;
  /** Узлы: колонка, ряд и — третьим числом — куда в этой точке идёт дорожка, градусы (180 — влево, 0 — вправо, 90 — вниз, 270 — вверх); без третьего числа дорожка в узле горизонтальна («корни» и «Горло»). */
  nodes: Record<string, readonly [number, number, number?]>;
  edges: ReadonlyArray<readonly [string, string]>;
  startCenter: readonly [number, number];
  /** Направление в начале и в конце отдельных рёбер («откуда>куда»), градусы; null — как в узле. Так ветки отходят под прямым углом или сходятся под своим. */
  edgeDirs?: Record<string, readonly [number | null, number | null]>;
  /** Насколько круто поворачивает дорожка: 0 — прямые отрезки с острыми углами, 0,4 (если не задано) — плавные дуги, 0,56 — почти прямые грани со скруглёнными углами. */
  bend?: number;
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
  /** Кости (глава 13): каждая — клетки подряд в ряд или в столбец; строить нельзя, луч и свет не проходят (как зуб), рисуется одной костью. */
  bones?: ReadonlyArray<PlaqueSpec>;
  /** Извилины (глава 15): каждая — клетки подряд в ряд или в столбец; строить нельзя, луч и свет не проходят (как зуб), рисуется одной складкой. */
  gyri?: ReadonlyArray<PlaqueSpec>;
  /** Клапан (глава 14): два ребра (откуда, куда) — открыто всегда одно, меняются каждые `valveRules.everyWaves` волн. */
  valve?: readonly [readonly [string, string], readonly [string, string]];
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
  /** Где на ребре стоит пробка: доля его длины от начала; если не задано — сразу за развилкой (`Plug.ts`). */
  at?: number;
}
/** Один налёт на карте: клетки, которые он закрывает. */
export interface PlaqueSpec {
  cells: ReadonlyArray<readonly [number, number]>;
}

/** Узел карты: колонка и ряд (единицы `map.pathUnit`) и третьим числом — куда в этой точке идёт дорожка, градусы: 180 — влево, 0 — вправо, 90 — вниз, 270 — вверх. Без третьего числа — горизонтально влево. */
type MapNode = readonly [number, number, number?];
type Cells = ReadonlyArray<readonly [number, number]>;
/** Направление в начале и в конце одного ребра, градусы; null — как в узле. */
type EdgeDirs = Record<string, readonly [number | null, number | null]>;

/** Рёбра из цепочек узлов: 'A B C' — это A → B и B → C. */
const ways = (...chains: string[]): Array<readonly [string, string]> =>
  chains.flatMap((chain) => {
    const names = chain.split(' ');
    return names.slice(1).map((to, i) => [names[i], to] as const);
  });

// Карты уровней 2–30 (решение владельца 22 декабря 2026: у каждого органа свой рисунок и свои пути). У каждого органа — своя схема ходов, а не общий зигзаг с изгибом G1–G2 у выхода.
// Правило карт (docs/td-rules.md) прежнее: у каждого пути, включая закрытые пробкой, есть клетка, где под одной Таблеткой не меньше 700 px. Ещё одно условие: на последних 430 px
// пути дорожка не подходит к линии организма ближе 215 px — иначе крупный босс (радиус до 165 px) задел бы линию раньше, чем дошёл. Рисунки карт — `src/organs/`.

/** «Нос» (уровень 2): ноздри открыты снизу (A, B); дорожка поднимается к переносице и опускается аркой, арки разной высоты; первая арка вливается во вторую у J. */
const NOSE_NODES: Record<string, MapNode> = {
  A: [15.8, 14.85, 270], a1: [15.8, 3.6, 270], a2: [14.1, 1.9, 180], a3: [12.4, 3.6, 90], a4: [12.4, 6.8, 90], a5: [10.5, 8.7, 180],
  B: [8.6, 14.85, 270], J: [8.6, 6.8, 270], b1: [8.6, 4.4, 270], b2: [6.9, 2.7, 180], b3: [5.2, 4.4, 90], b4: [5.2, 8.0, 90],
  X: [-1, 10.2, 180],
};

/** «Рот» (уровни 3–4): две змейки между зубами — вдоль верхней (a) и нижней (b) челюсти; сходятся у глотки T. Входы: губы посередине (E) или по челюстям (A, B); M — язык. */
const MOUTH_NODES: Record<string, MapNode> = {
  E: [18.6, 7.0, 180], L: [16.8, 7.0, 180], A: [18.6, 1.9, 180], B: [18.6, 11.7, 180],
  a1: [14.6, 1.9, 180], a2: [12.8, 4.5, 180], a3: [11.0, 1.6, 180], a4: [9.2, 4.2, 180], a5: [7.4, 1.6, 180],
  b1: [14.9, 11.7, 180], b2: [13.1, 9.3, 180], b3: [11.3, 12.2, 180], b4: [9.5, 9.7, 180], b5: [7.7, 12.4, 180],
  M: [8.4, 6.9, 180], T: [4.2, 6.9, 180],
  X: [-1, 6.9, 180],
};
/** Зубы «Рта»: ряды по краю верхней и нижней челюсти и четыре зуба в изгибах змеек. */
const MOUTH_TEETH: Cells = [...Array.from({ length: 15 }, (_, i) => [8 + i, 0] as const), ...Array.from({ length: 15 }, (_, i) => [8 + i, 18] as const), [17, 2], [12, 2], [18, 16], [13, 17]];

/** «Ухо» (уровни 5–6): завиток раковины — от T дорожка огибает карту слева и снизу (t → l → w), петлёй q поворачивает назад к v и вторым завитком (l2 → t2 → r2 → w2) уходит вниз к выходу.
 *  Между витками 2–3 клетки: рядом с лучшей башней есть место для ещё трёх, иначе их не слить до IV. Две короткие ветки закрыты пробками: прямой ход e1 → T мимо изгиба у входа и w → v мимо петли. */
const EAR_NODES: Record<string, MapNode> = {
  A: [18.6, 1.2, 180], e1: [17.2, 1.2, 180], e2: [15.05, 4, 180], T: [13.81, 0.9, 180], t: [9.74, 0.8, 180], l: [4.28, 5.81, 90], w: [8.02, 10.69, 0], q: [12.2, 8.62, 270], v: [9.98, 7.25, 180],
  l2: [7.15, 5.45, 270], t2: [9.59, 4.14, 0], r2: [14.69, 8.26, 90], w2: [9.73, 13.04, 180],
  B: [18.6, 12.6, 180], m1: [17.25, 10.8, 270], m2: [16.77, 6.53, 270],
  X: [-1, 13.0, 180],
};
const EAR_WAYS = ways('A e1 e2 T t l w q v l2 t2 r2 w2 X', 'e1 T', 'w v');
/** Хрящ «Уха»: по клетке в каждом промежутке между витками. */
const EAR_CARTILAGE: Cells = [[16, 4], [9, 10], [16, 9], [16, 15]];

/** «Кожа» (уровни 7–8): порез проходит слои сверху вниз и обратно высокими шпильками w1 → w2 → w3 → w4; перемычка H срезает первую. Второй вход B — снизу, сразу к w2. */
const SKIN_NODES: Record<string, MapNode> = {
  A: [18.6, 1.7, 180], w1: [16, 1.7, 180], w2: [13.1, 12.2, 180], w3: [9.8, 1.9, 180], w4: [6.6, 11.6, 180], H: [13.1, 4.4, 180], G: [3.5, 4.6, 180],
  B: [18.6, 12.0, 180], V: [15.8, 12.0, 180],
  X: [-1, 4.4, 180],
};
const SKIN_WAYS = ways('A w1 w2 w3 w4 G X', 'w1 H w3');
/** Рубцы «Кожи»: между шпильками пореза. */
const SKIN_SCARS: Cells = [[8, 9], [14, 8], [17, 13], [21, 8]];
/** Темнота «Кожи»: полоса посередине карты. */
const SKIN_DARK = [[11, 0, 15, 18]] as const;

/** «Лёгкие» (уровни 9–10): бронхи A и B ветвятся (U1 → U2, D1 → D2), все ветки сходятся в трахее до K3; у организма трахея поднимается двумя коленами T1 → T6. Третий вход E — сама трахея. */
const LUNG_NODES: Record<string, MapNode> = {
  A: [18.6, 1.6, 180], U1: [14.8, 2.0, 180], U2: [10.8, 1.9, 180], B: [18.6, 12.6, 180], D1: [15.6, 12.2, 180], D2: [10.6, 12, 180], E: [18.6, 7.2, 180],
  K1: [13.4, 7.375, 180], K2: [11, 7.375, 180], K3: [8.6, 7.375, 180], T1: [4.5, 7.375, 180], T2: [3.1, 5.9, 270], T3: [4.5, 4.55, 0], T4: [5.5, 4.55, 0], T5: [6.85, 3.2, 270], T6: [5.5, 2, 180],
  X: [-1, 2, 180],
};
const LUNG_WAYS = ways('A U1 K2 K3 T1 T2 T3 T4 T5 T6 X', 'U1 U2 K3', 'B D1 K1 K2', 'D1 D2 K3');
/** Течение «Лёгких»: длинные бронхи. */
const LUNG_FLOW = [['U1', 'U2'], ['D1', 'D2']] as const;

/** «Желудок» (уровни 11–12): пищевод A входит сверху; у C путь делится на большую (f) и малую (i) кривизну, k — ход между ними; сходятся у привратника f4, дальше общий ход вверх и дуга двенадцатиперстной кишки d0 → d3. Второй вход B — справа на дно. */
const STOMACH_NODES: Record<string, MapNode> = {
  A: [11.6, -1.6, 90], C: [11.6, 1.8, 90], f1: [13.3, 3.5, 0], f2: [16.2, 6.6, 90], f3: [12.6, 12.4, 180], f4: [8.6, 12.4, 180], f5: [6.375, 10.0, 270],
  i1: [11.4, 5.2, 90], i2: [10.3, 9.4, 115], k: [13.2, 8.4, 180], d0: [6.375, 5.0, 270], d1: [4.375, 2.95, 180], d2: [2.375, 5.0, 90], d3: [2.375, 8.0, 90],
  B: [18.6, 12.4, 180],
  X: [-1, 11.0, 180],
};
const STOMACH_WAYS = ways('A C f1 f2 f3 f4 f5 d0 d1 d2 d3 X', 'C i1 i2 f4', 'f2 k i2');
/** Кислота «Желудка»: дно мешка. */
const STOMACH_ACID = [['f2', 'f3'], ['f3', 'f4']] as const;

/** «Кишечник» (уровни 13–14): кишка лежит горизонтальными петлями I1 → I6, перемычка S1 срезает правую петлю, внизу висит ещё одна петля L1 → L3. Второй вход B — снизу справа, к J. */
const GUT_NODES: Record<string, MapNode> = {
  A: [18.6, 1.9, 180], I1: [7.6, 1.7, 180], I2: [5.9, 3.4, 90], I3: [7.6, 5.1, 0], F: [10.4, 5.0, 0], I4: [13.8, 5.2, 0], I5: [15.5, 6.9, 90], I6: [13.8, 8.6, 180],
  S1: [12.1, 6.8, 90], J: [10.4, 8.5, 180], L1: [7.95, 10.4, 90], L2: [6.6, 11.8, 180], L3: [5.25, 10.4, 270], L4: [3.2, 8.4, 180],
  B: [18.6, 12.0, 180], Bm: [14.6, 11.6, 180],
  X: [-1, 8.2, 180],
};
const GUT_WAYS = ways('A I1 I2 I3 F I4 I5 I6 J L1 L2 L3 L4 X', 'F S1 J');
/** Ворсинки «Кишечника»: внутри петель; строить нельзя, луч и свет не проходят (как зубы главы 2). */
const GUT_VILLI: Cells = [[11, 5], [13, 9], [19, 10], [9, 14]];
/** Налёт «Кишечника»: внутри правой петли (3 клетки) и у нижней (2 клетки). */
const GUT_PLAQUE: ReadonlyArray<PlaqueSpec> = [{ cells: [[15, 5], [16, 5], [17, 5]] }, { cells: [[3, 13], [4, 13]] }];

/** «Мочевой пузырь» (уровни 15–16): у F дорожка делится под прямым углом и обходит круглый пузырь сверху (t → l) и снизу (b), сходится в шейке J; дальше уретра — длинный прямой ход u1 → u2 и дуга u3 → u5 вдоль края. Второй вход B — в верхнюю дугу. */
const BLADDER_NODES: Record<string, MapNode> = {
  A: [18.6, 7.15, 180], F: [15.9, 7.15, 180], t: [11.7, 2.75, 180], l: [7.46, 7.15, 90], b: [11.7, 11.55, 180], J: [5.9, 11.35, 180],
  u1: [4.48, 9.85, 270], u2: [4.48, 2.55, 270], u3: [3.255, 1.15, 180], u4: [2.03, 2.55, 90], u5: [2.03, 4.45, 90],
  B: [18.6, 0.95, 180],
  X: [-1, 7.25, 180],
};
const BLADDER_WAYS = ways('A F b J u1 u2 u3 u4 u5 X', 'F t l J');
const BLADDER_DIRS: EdgeDirs = { 'F>t': [270, null], 'F>b': [90, null] };
/** Течение «Мочевого пузыря»: начало обеих дуг. */
const BLADDER_FLOW = [['F', 't'], ['F', 'b']] as const;
/** Камни «Мочевого пузыря»: внутри круга и у верхней дуги. */
const BLADDER_STONES: ReadonlyArray<PlaqueSpec> = [{ cells: [[13, 13], [14, 13]] }, { cells: [[14, 2], [15, 2]] }];

/** «Почки» (уровни 17–18): вход A сверху, дорожка идёт по выпуклому краю коры c1 → c4, от неё лучами отходят четыре протока и сходятся в лоханке P; у организма — петля мочеточника k1 → k6. Второй вход B — к c4. */
const KIDNEY_NODES: Record<string, MapNode> = {
  A: [16.2, -1.6, 90], c1: [16.2, 2.2, 90], c2: [16.5, 5.4, 90], c3: [16.0, 8.8, 100], c4: [12.8, 12.2, 180], P: [8.6, 5.79, 180],
  k1: [3.6, 5.79, 180], k2: [2.39, 7, 90], k3: [3.6, 8.21, 0], k4: [5.4, 8.21, 0], k5: [6.9, 9.71, 90], k6: [5.4, 11.21, 180],
  B: [18.6, 12.2, 180],
  X: [-1, 9.9, 180],
};
const KIDNEY_WAYS = ways('A c1 c2 c3 c4 P k1 k2 k3 k4 k5 k6 X', 'c1 P', 'c2 P', 'c3 P');
const KIDNEY_DIRS: EdgeDirs = { 'c1>P': [168, 164], 'c2>P': [180, 180], 'c3>P': [196, 200], 'c4>P': [188, 232] };
/** Перегородки «Почек»: между лучами. */
const KIDNEY_SEPTA: ReadonlyArray<PlaqueSpec> = [{ cells: [[18, 9], [19, 9], [20, 9]] }, { cells: [[12, 12], [12, 13], [12, 14]] }];
/** Темнота «Почек»: нижний край коры. */
const KIDNEY_DARK = [[14, 11, 18, 15]] as const;

/** Долька «Печени» — правильный шестиугольник, сторона LOBULE; LIVER_ROW — ряд средней линии. */
const LOBULE = 2.2;
const LIVER_ROW = 5.75;
/** Узел на середине грани дольки с центром (cx, cy). Грани: 0 — справа снизу, 1 — низ, 2 — слева снизу, 3 — слева сверху, 4 — верх, 5 — справа сверху; dir — ход вдоль грани. */
const lobuleSide = ([cx, cy]: readonly [number, number], side: number, dir: number): MapNode => {
  const angle = (side * Math.PI) / 3 + Math.PI / 6;
  return [cx + Math.cos(angle) * LOBULE * 0.866, cy + Math.sin(angle) * LOBULE * 0.866, dir];
};
const LOBULE_MID = [11.6, LIVER_ROW] as const;
const LOBULE_LOW = [11.6, LIVER_ROW + 3.81] as const;
const LOBULE_TOP = [8.3, LIVER_ROW - 1.905] as const;
const LOBULE_OUT = [5.0, LIVER_ROW] as const;
/** «Печень» (уровни 19–20): дорожка идёт по граням шестиугольных долек. У K — верхний путь a1 → a6 и нижний b1 → b7; короткая грань mid между ними закрыта пробкой; сходятся у t1, дальше вокруг последней дольки. Второй вход B — в нижний путь. */
const LIVER_NODES: Record<string, MapNode> = {
  A: [18.6, LIVER_ROW, 180], K: [15.2, LIVER_ROW, 180],
  a1: lobuleSide(LOBULE_MID, 5, 240), a2: lobuleSide(LOBULE_MID, 4, 180), a3: lobuleSide(LOBULE_TOP, 5, 240), a4: lobuleSide(LOBULE_TOP, 4, 180), a5: lobuleSide(LOBULE_TOP, 3, 120), a6: lobuleSide(LOBULE_TOP, 2, 60),
  b1: lobuleSide(LOBULE_MID, 0, 120), b2: lobuleSide(LOBULE_LOW, 5, 60), b3: lobuleSide(LOBULE_LOW, 0, 120), b4: lobuleSide(LOBULE_LOW, 1, 180), b5: lobuleSide(LOBULE_LOW, 2, 240), b6: lobuleSide(LOBULE_LOW, 3, 300),
  b7: lobuleSide(LOBULE_MID, 2, 240), M: [8.3, LIVER_ROW, 180], mid: lobuleSide(LOBULE_MID, 1, 180),
  t1: lobuleSide(LOBULE_OUT, 0, 120), t2: lobuleSide(LOBULE_OUT, 1, 180), t3: lobuleSide(LOBULE_OUT, 2, 240), t4: lobuleSide(LOBULE_OUT, 3, 300), t5: [3.35, LIVER_ROW - 2.858, 240], t6: [1.7, LIVER_ROW - 3.81, 180],
  B: [18.6, LIVER_ROW + 3.81, 180], Bm: [14.9, LIVER_ROW + 3.81, 180],
  X: [-1, LIVER_ROW - 3.81, 180],
};
const LIVER_WAYS = ways('A K a1 a2 a3 a4 a5 a6 t1 t2 t3 t4 t5 t6 X', 'K b1 b2 b3 b4 b5 b6 b7 M t1', 'b1 mid b7');
/** Желчь «Печени» (зона «кислота»): низ нижней дольки. */
const LIVER_BILE = [['b3', 'b4'], ['b4', 'b5']] as const;
const LIVER_PLUGS: ReadonlyArray<PlugSpec> = [{ edge: ['b1', 'mid'], dna: true, at: 0.95 }];

/** «Кровь» (уровни 21–22): сосуд трижды расходится кольцом (p — развилка, t — верх, b — низ, q — слияние). Второй вход B — ко второму кольцу. */
const BLOOD_NODES: Record<string, MapNode> = {
  A: [18.6, 3.6, 180],
  p1: [16.0, 4.4, 180], t1: [14.2, 2.2, 180], b1: [14.2, 6.6, 180], q1: [12.4, 4.4, 180],
  p2: [10.0, 9.0, 180], t2: [8.2, 6.8, 180], b2: [8.2, 11.2, 180], q2: [6.4, 9.0, 180],
  p3: [4.6, 4.6, 180], t3: [2.9, 2.4, 180], b3: [2.9, 6.8, 180], q3: [1.2, 4.6, 180],
  B: [18.6, 11.8, 180], Bm: [13.4, 11.4, 180],
  X: [-1, 4.6, 180],
};
const BLOOD_WAYS = ways('A p1 t1 q1 p2 t2 q2 p3 t3 q3 X', 'p1 b1 q1', 'p2 b2 q2', 'p3 b3 q3');
/** Кольца расходятся и сходятся под прямым углом. */
const BLOOD_DIRS: EdgeDirs = Object.fromEntries([1, 2, 3].flatMap((n) => [[`p${n}>t${n}`, [270, null]], [`p${n}>b${n}`, [90, null]], [`t${n}>q${n}`, [null, 90]], [`b${n}>q${n}`, [null, 270]]]));
/** Течение «Крови»: верх первого кольца и низ второго. */
const BLOOD_FLOW = [['p1', 't1'], ['t1', 'q1'], ['p2', 'b2'], ['b2', 'q2']] as const;

/** «Лимфа» (уровни 23–24): у S сосуд делится и обвивает два лимфоузла почти полными петлями: верхняя свисает (h1 → … → h2), нижняя стоит (g2 → … → q2); верхний сосуд вливается в нижний у l2, дальше общий проток n4 → J2. Ветка q1 → q2 между петлями закрыта лимфоузлом. Второй вход B — в нижнюю петлю. */
const LYMPH_NODES: Record<string, MapNode> = {
  A: [18.6, 2.4, 180], S: [16.7, 2.4, 180],
  h1: [14.0, 1.8, 180], n1: [12.7, 3.0, 90], r1: [13.6, 5.3, 90], q1: [11.6, 7.3, 180], l1: [9.6, 5.3, 270], n2: [10.5, 3.0, 270], h2: [9.2, 1.8, 180],
  g1: [15.9, 6.6, 90], g2: [12.0, 12.4, 180], h3: [9.8, 12.4, 180], n3: [8.5, 11.2, 270], r2: [9.3, 8.9, 270], q2: [7.3, 6.9, 180], l2: [5.3, 8.9, 90], n4: [5.9, 11.0, 90], h4: [4.2, 12.7, 180],
  J: [2.0, 9.6, 270], J2: [2.0, 7.4, 270], B: [18.6, 12.4, 180],
  X: [-1, 4.4, 180],
};
const LYMPH_WAYS = ways('A S h1 n1 r1 q1 l1 n2 h2 l2', 'S g1 g2 h3 n3 r2 q2 l2 n4 h4 J J2 X', 'q1 q2');
/** Темнота «Лимфы»: изгиб нижнего сосуда. */
const LYMPH_DARK = [[14, 13, 18, 15]] as const;
const LYMPH_PLUGS: ReadonlyArray<PlugSpec> = [{ edge: ['q1', 'q2'], dna: true, lymph: true, at: 0.5 }];

/** «Кости и суставы» (уровни 25–26): трещина ломаной молнией — прямые отрезки и острые углы (`bend: 0`). Две развилки: s1 — верхняя ветка z1 → z2 и нижняя y1; у y1 — ещё ветка через y2. Сходятся в M. Второй вход B — к y2. */
const BONES_NODES: Record<string, MapNode> = {
  A: [18.6, 2.2], s1: [15.8, 3.0], z1: [7.0, 1.8], z2: [12.0, 5.6], M: [6.4, 6.2], y1: [13.7, 9.4], y2: [10.0, 12.2], t1: [1.95, 7.6], t2: [6.4, 11.6],
  B: [18.6, 12.4],
  X: [-1, 13.0],
};
const BONES_WAYS = ways('A s1 z1 z2 M t1 t2 X', 's1 y1 M', 'y1 y2 M');
/** Кости: лежачая между верхней и нижней ветками, стоячая внутри нижнего угла; ход Бурильщика идёт под ними. */
const BONES_BONES: ReadonlyArray<PlaqueSpec> = [{ cells: [[16, 6], [17, 6], [18, 6]] }, { cells: [[14, 13], [14, 14]] }];
const BONES_CARTILAGE: Cells = [[12, 6], [16, 10]];

/** «Сердце» (уровни 27–28): контур сердца — две доли сверху (u1 → u5), верхушка внизу (l1 → l3), посередине прямой путь m, левый край e; сходятся сверху в J, дальше нисходящая аорта — длинный прямой ход d1 → d2 и дуга d3 → d5 вдоль края. Клапан держит закрытым верхний или нижний путь. Второй вход B — к l2. */
const HEART_NODES: Record<string, MapNode> = {
  A: [18.6, 6.4, 180], S: [16.9, 6.4, 180],
  u1: [16.2, 4, 270], u2: [14.4, 1.9, 180], u3: [12.6, 4, 90], n: [11.8, 5, 180], u4: [11, 4, 270], u5: [9.2, 1.9, 180],
  l1: [15.4, 8.8, 125], l2: [11.8, 12.2, 180], l3: [8.4, 8.8, 240], m: [11.8, 7.4, 180], e: [7.46, 5, 270], J: [5.9, 1.9, 180],
  d1: [4.48, 3.4, 90], d2: [4.48, 10.7, 90], d3: [3.255, 12.1, 180], d4: [2.03, 10.7, 270], d5: [2.03, 8.8, 270],
  B: [18.6, 12.2, 180],
  X: [-1, 6, 180],
};
const HEART_WAYS = ways('A S u1 u2 u3 n u4 u5 J d1 d2 d3 d4 d5 X', 'S l1 l2 l3 e J', 'S m e');
const HEART_DIRS: EdgeDirs = { 'S>u1': [250, null], 'S>l1': [110, null] };
/** Течение «Сердца»: начало верхнего и нижнего путей. */
const HEART_FLOW = [['u1', 'u2'], ['l1', 'l2']] as const;
/** Клапан: у начала верхнего и нижнего путей. */
const HEART_VALVE = [['S', 'u1'], ['S', 'l1']] as const;

/** «Мозг» (уровни 29–30): два полушария с извилинами: верхнее a → i и нижнее p → w, между ними перемычка c → t (мозолистое тело); сходятся в M, дальше ствол k1 → k4. Второй вход B — сверху справа, в верхнее. */
const BRAIN_NODES: Record<string, MapNode> = {
  A: [18.6, 7.0, 180], S1: [17.2, 7.0, 180],
  a: [15.8, 5.0, 270], b: [14.3, 1.7, 180], c: [12.8, 3.5, 90], e: [11.3, 5.3, 180], f: [9.8, 3.5, 270], h: [8.4, 1.7, 180], i: [7.0, 3.5, 90],
  p: [15.8, 9.0, 90], r: [14.3, 12.3, 180], s: [12.8, 10.5, 270], t: [11.3, 8.7, 180], u: [9.8, 10.5, 90], v: [8.4, 12.3, 180], w: [7.0, 10.5, 270],
  M: [5.9, 7.0, 180], k1: [4.9, 5.4, 270], k2: [3.4, 3.6, 180], k3: [1.9, 5.4, 90], k4: [1.9, 8.2, 90],
  B: [18.6, 1.7, 180],
  X: [-1, 11.0, 180],
};
const BRAIN_WAYS = ways('A S1 a b c e f h i M k1 k2 k3 k4 X', 'S1 p r s t u v w M', 'c t');
/** Извилины «Мозга» (клетки поля): между ходами. */
const BRAIN_GYRI: ReadonlyArray<PlaqueSpec> = [{ cells: [[11, 8], [12, 8], [13, 8]] }, { cells: [[11, 5], [12, 5]] }, { cells: [[19, 12], [20, 12]] }];
/** Темнота «Мозга»: у нижнего полушария. */
const BRAIN_DARK = [[14, 13, 18, 14]] as const;

/** Перевод точки макета карт (docs/mockups/maps-levels-1-4.html: колонка и ряд клеток 77,25 px, колонка от края организма) в единицы `map.pathUnit`. */
const fromMockup = (col: number, row: number): readonly [number, number] => [col * 0.75 - 0.5, (row + 0.5) * 0.75 - 0.5];

/**
 * Карты — данные, а не код: другая карта — другие таблицы.
 *  roots — «корни» (уровни 2–10, пока у них нет своих карт): три «кончика» справа (входы) сходятся в каналы, между ветвями длинные петли, у организма «ствол», который расходится тремя «корешками» (выходами).
 *  throat — «Горло» уровня 1 (документ дизайна docs/redesign-2026-10-19.md, раздел 8; макет `?map=1`): два входа сходятся в одно горло, длинная S-кривая, у организма развилка на два выхода.
 *  nose … brain30 — карты уровней 2–30: у каждого органа своя схема ходов, у глав 2–15 — по две карты на общих узлах (второй уровень главы — ещё один вход).
 */
export const MAPS: Record<'roots' | 'throat' | 'nose' | 'mouth3' | 'mouth4' | 'ear5' | 'ear6' | 'skin7' | 'skin8' | 'lungs9' | 'lungs10' | 'stomach11' | 'stomach12' | 'intestine13' | 'intestine14' | 'bladder15' | 'bladder16' | 'kidney17' | 'kidney18' | 'liver19' | 'liver20' | 'blood21' | 'blood22' | 'lymph23' | 'lymph24' | 'bones25' | 'bones26' | 'heart27' | 'heart28' | 'brain29' | 'brain30', MapSpec> = {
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
  /** «Нос» уровня 2: два входа снизу (ноздри), первая арка вливается во вторую. */
  nose: {
    cols: 24,
    rows: 19,
    nodes: NOSE_NODES,
    edges: ways('A a1 a2 a3 a4 a5 J b1 b2 b3 b4 X', 'B J'),
    startCenter: [9.5, 6.0],
  },
  /** «Рот» уровня 3 (глава 2 «Рот и зубы»): один вход посередине (губы), за ним развилка на две змейки — вдоль верхней и нижней челюсти; язык посередине свободен под башни. */
  mouth3: {
    cols: 24,
    rows: 19,
    nodes: MOUTH_NODES,
    edges: ways('E L a1 a2 a3 a4 a5 T X', 'L b1 b2 b3 b4 b5 T'),
    startCenter: [8.5, 7.0],
    teeth: [...MOUTH_TEETH, [15, 6], [10, 6], [15, 13], [10, 13]],
    /** Налёт: на языке у глотки (3 клетки) и в изгибе нижней змейки (2 клетки). */
    plaque: [{ cells: [[3, 8], [4, 8], [5, 8]] }, { cells: [[10, 14], [10, 15]] }],
  },
  /** «Рот» уровня 4: та же карта, но входов два — по челюстям; с каждой змейки есть съезд на язык (M). Средний вход закрыт. */
  mouth4: {
    cols: 24,
    rows: 19,
    nodes: MOUTH_NODES,
    edges: ways('A a1 a2 a3 a4 a5 T X', 'B b1 b2 b3 b4 b5 T', 'a4 M T', 'b4 M'),
    startCenter: [7.5, 7.0],
    teeth: MOUTH_TEETH,
    /** Налёт: под языком у глотки (3 клетки) и над языком (2 клетки). */
    plaque: [{ cells: [[3, 11], [4, 11], [5, 11]] }, { cells: [[9, 7], [10, 7]] }],
  },
  /** «Ухо» уровня 5 (глава 3): один вход сверху, длинный ход улитки внутрь и обратно; две короткие ветки закрыты пробками (в первой — капсула ДНК). */
  ear5: {
    cols: 24,
    rows: 19,
    nodes: EAR_NODES,
    edges: EAR_WAYS,
    startCenter: [9.0, 7.0],
    cartilage: EAR_CARTILAGE,
    plugs: [{ edge: ['e1', 'T'], dna: true, at: 0.5 }, { edge: ['w', 'v'], at: 0.5 }],
  },
  /** «Ухо» уровня 6: та же карта, второй вход снизу справа поднимается к началу улитки. Капсула ДНК — во второй пробке. */
  ear6: {
    cols: 24,
    rows: 19,
    nodes: EAR_NODES,
    edges: [...EAR_WAYS, ...ways('B m1 m2 e2')],
    startCenter: [9.5, 6.5],
    cartilage: EAR_CARTILAGE,
    plugs: [{ edge: ['e1', 'T'], at: 0.5 }, { edge: ['w', 'v'], dna: true, at: 0.5 }],
  },
  /** «Кожа» уровня 7 (глава 4): один вход сверху, порез высокими шпильками с перемычкой; рубцы и полоса темноты посередине. */
  skin7: {
    cols: 24,
    rows: 19,
    nodes: SKIN_NODES,
    edges: SKIN_WAYS,
    startCenter: [10.5, 5.0],
    scars: SKIN_SCARS,
    dark: SKIN_DARK,
  },
  /** «Кожа» уровня 8: та же карта, второй вход снизу — к первой нижней шпильке. */
  skin8: {
    cols: 24,
    rows: 19,
    nodes: SKIN_NODES,
    edges: [...SKIN_WAYS, ...ways('B V w2')],
    startCenter: [10.5, 5.5],
    scars: SKIN_SCARS,
    dark: SKIN_DARK,
  },
  /** «Лёгкие» уровня 9 (глава 5): два входа — бронхи сверху и снизу, ветвятся и сходятся к трахее; на длинных бронхах — течение. */
  lungs9: {
    cols: 24,
    rows: 19,
    nodes: LUNG_NODES,
    edges: LUNG_WAYS,
    startCenter: [7.5, 6.5],
    flow: LUNG_FLOW,
  },
  /** «Лёгкие» уровня 10: та же карта, третий вход — трахея посередине. */
  lungs10: {
    cols: 24,
    rows: 19,
    nodes: LUNG_NODES,
    edges: [...LUNG_WAYS, ...ways('E K1')],
    startCenter: [7.5, 6.5],
    flow: LUNG_FLOW,
  },
  /** «Желудок» уровня 11 (глава 6): один вход сверху — пищевод; большая и малая кривизна, на дне кислота; над картой проплывает пищевой комок. */
  stomach11: {
    cols: 24,
    rows: 19,
    nodes: STOMACH_NODES,
    edges: STOMACH_WAYS,
    startCenter: [8.0, 7.5],
    acid: STOMACH_ACID,
    bolus: true,
  },
  /** «Желудок» уровня 12: та же карта, второй вход справа — сразу на дно мешка. */
  stomach12: {
    cols: 24,
    rows: 19,
    nodes: STOMACH_NODES,
    edges: [...STOMACH_WAYS, ...ways('B f3')],
    startCenter: [8.0, 8.0],
    acid: STOMACH_ACID,
    bolus: true,
  },
  /** «Кишечник» уровня 13 (глава 7): один вход сверху справа; кишка петлями с перемычкой; ворсинки (непроходимые клетки) и налёт. */
  intestine13: {
    cols: 24,
    rows: 19,
    nodes: GUT_NODES,
    edges: GUT_WAYS,
    startCenter: [9.5, 6.5],
    teeth: GUT_VILLI,
    villi: true,
    plaque: GUT_PLAQUE,
  },
  /** «Кишечник» уровня 14: та же карта, второй вход снизу справа — к последней петле. */
  intestine14: {
    cols: 24,
    rows: 19,
    nodes: GUT_NODES,
    edges: [...GUT_WAYS, ...ways('B Bm J')],
    startCenter: [9.5, 7.5],
    teeth: GUT_VILLI,
    villi: true,
    plaque: GUT_PLAQUE,
  },
  /** «Мочевой пузырь» уровня 15 (глава 8): один вход справа; две дуги вокруг пузыря с течением, камни (налёт с монетами). */
  bladder15: {
    cols: 24,
    rows: 19,
    nodes: BLADDER_NODES,
    edges: BLADDER_WAYS,
    startCenter: [6.5, 5.25],
    edgeDirs: BLADDER_DIRS,
    flow: BLADDER_FLOW,
    plaque: BLADDER_STONES,
    stones: true,
  },
  /** «Мочевой пузырь» уровня 16: та же карта, второй вход сверху справа — сразу в верхнюю дугу. */
  bladder16: {
    cols: 24,
    rows: 19,
    nodes: BLADDER_NODES,
    edges: [...BLADDER_WAYS, ...ways('B t')],
    startCenter: [7.0, 4.75],
    edgeDirs: BLADDER_DIRS,
    flow: BLADDER_FLOW,
    plaque: BLADDER_STONES,
    stones: true,
  },
  /** «Почки» уровня 17 (глава 9): один вход сверху; четыре протока лучами к лоханке, перегородки, темнота у нижнего края. */
  kidney17: {
    cols: 24,
    rows: 19,
    nodes: KIDNEY_NODES,
    edges: KIDNEY_WAYS,
    startCenter: [8.5, 6.5],
    edgeDirs: KIDNEY_DIRS,
    septa: KIDNEY_SEPTA,
    dark: KIDNEY_DARK,
  },
  /** «Почки» уровня 18: та же карта, второй вход снизу справа — к последнему протоку. */
  kidney18: {
    cols: 24,
    rows: 19,
    nodes: KIDNEY_NODES,
    edges: [...KIDNEY_WAYS, ...ways('B c4')],
    startCenter: [8.5, 6.5],
    edgeDirs: KIDNEY_DIRS,
    septa: KIDNEY_SEPTA,
    dark: KIDNEY_DARK,
  },
  /** «Печень» уровня 19 (глава 10): один вход справа; пути по граням долек, короткая грань под пробкой (в ней — капсула ДНК), внизу желчь. */
  liver19: {
    cols: 24,
    rows: 19,
    nodes: LIVER_NODES,
    edges: LIVER_WAYS,
    startCenter: [9.5, 6.5],
    bend: 0.56,
    acid: LIVER_BILE,
    bile: true,
    plugs: LIVER_PLUGS,
  },
  /** «Печень» уровня 20: та же карта, второй вход снизу справа — сразу в нижний путь. */
  liver20: {
    cols: 24,
    rows: 19,
    nodes: LIVER_NODES,
    edges: [...LIVER_WAYS, ...ways('B Bm b3')],
    startCenter: [9.5, 6.5],
    bend: 0.56,
    acid: LIVER_BILE,
    bile: true,
    plugs: LIVER_PLUGS,
  },
  /** «Кровь» уровня 21 (глава 11): один вход справа; три кольца, на первых двух — течение; над башнями проплывают эритроциты. */
  blood21: {
    cols: 24,
    rows: 19,
    nodes: BLOOD_NODES,
    edges: BLOOD_WAYS,
    startCenter: [8.5, 6.0],
    edgeDirs: BLOOD_DIRS,
    flow: BLOOD_FLOW,
    blood: true,
    rbc: true,
  },
  /** «Кровь» уровня 22: та же карта, второй вход снизу справа — ко второму кольцу; верх этого кольца закрыт тромбом до 25-й волны (условие «Тромб»). */
  blood22: {
    cols: 24,
    rows: 19,
    nodes: BLOOD_NODES,
    edges: [...BLOOD_WAYS, ...ways('B Bm p2')],
    startCenter: [8.5, 6.5],
    edgeDirs: BLOOD_DIRS,
    flow: BLOOD_FLOW,
    blood: true,
    rbc: true,
    plugs: [{ edge: ['p2', 't2'], thrombus: true, at: 0.5 }],
  },
  /** «Лимфа» уровня 23 (глава 12): один вход сверху справа; две петли вокруг лимфоузлов, ветка между ними закрыта лимфоузлом с капсулой ДНК; темнота у нижней петли. */
  lymph23: {
    cols: 24,
    rows: 19,
    nodes: LYMPH_NODES,
    edges: LYMPH_WAYS,
    startCenter: [9.0, 7.0],
    dark: LYMPH_DARK,
    plugs: LYMPH_PLUGS,
  },
  /** «Лимфа» уровня 24: та же карта, второй вход снизу справа — сразу в нижнюю петлю. */
  lymph24: {
    cols: 24,
    rows: 19,
    nodes: LYMPH_NODES,
    edges: [...LYMPH_WAYS, ...ways('B g2')],
    startCenter: [9.0, 7.0],
    dark: LYMPH_DARK,
    plugs: LYMPH_PLUGS,
  },
  /** «Кости и суставы» уровня 25 (глава 13): один вход справа, две развилки, кости между ветками. */
  bones25: {
    cols: 24,
    rows: 19,
    nodes: BONES_NODES,
    edges: BONES_WAYS,
    startCenter: [8.5, 8.0],
    bend: 0,
    bones: BONES_BONES,
    cartilage: BONES_CARTILAGE,
  },
  /** «Кости и суставы» уровня 26: та же карта, второй вход снизу справа — сразу в нижнюю ветку. */
  bones26: {
    cols: 24,
    rows: 19,
    nodes: BONES_NODES,
    edges: [...BONES_WAYS, ...ways('B y2')],
    startCenter: [8.5, 8.5],
    bend: 0,
    bones: BONES_BONES,
    cartilage: BONES_CARTILAGE,
  },
  /** «Сердце» уровня 27 (глава 14): один вход справа, три пути; клапан закрывает верхний или нижний, в их начале течение. */
  heart27: {
    cols: 24,
    rows: 19,
    nodes: HEART_NODES,
    edges: HEART_WAYS,
    startCenter: [8.5, 6.0],
    edgeDirs: HEART_DIRS,
    flow: HEART_FLOW,
    blood: true,
    valve: HEART_VALVE,
  },
  /** «Сердце» уровня 28: та же карта, второй вход снизу справа — сразу в нижний путь. */
  heart28: {
    cols: 24,
    rows: 19,
    nodes: HEART_NODES,
    edges: [...HEART_WAYS, ...ways('B l2')],
    startCenter: [9.0, 7.0],
    edgeDirs: HEART_DIRS,
    flow: HEART_FLOW,
    blood: true,
    valve: HEART_VALVE,
  },
  /** «Мозг» уровня 29 (глава 15): один вход справа, два полушария и ход между ними; извилины, темнота, эритроциты. */
  brain29: {
    cols: 24,
    rows: 19,
    nodes: BRAIN_NODES,
    edges: BRAIN_WAYS,
    startCenter: [9.0, 8.5],
    gyri: BRAIN_GYRI,
    dark: BRAIN_DARK,
    rbc: true,
  },
  /** «Мозг» уровня 30: та же карта, второй вход сверху справа — в верхнее полушарие. */
  brain30: {
    cols: 24,
    rows: 19,
    nodes: BRAIN_NODES,
    edges: [...BRAIN_WAYS, ...ways('B b')],
    startCenter: [9.0, 8.0],
    gyri: BRAIN_GYRI,
    dark: BRAIN_DARK,
    rbc: true,
  },
};

/** Какая карта у уровня: уровень 1 — «Горло», уровень 2 — «Нос», уровни 3–4 — «Рот», остальные пока «корни» (свои карты уровней 3–4 — после макетов, решение владельца 18 октября 2026).
 *  В режиме проверки без `&levelwaves` — всегда «корни»: прежний тестовый уровень, на котором построены проверки механик. */
export function mapOfLevel(level: number): keyof typeof MAPS {
  if (!LEVEL_WAVES) return 'roots';
  return level === 1 ? 'throat' : level === 2 ? 'nose' : level === 3 ? 'mouth3' : level === 4 ? 'mouth4' : level === 5 ? 'ear5' : level === 6 ? 'ear6' : level === 7 ? 'skin7' : level === 8 ? 'skin8' : level === 9 ? 'lungs9' : level === 10 ? 'lungs10' : level === 11 ? 'stomach11' : level === 12 ? 'stomach12' : level === 13 ? 'intestine13' : level === 14 ? 'intestine14' : level === 15 ? 'bladder15' : level === 16 ? 'bladder16' : level === 17 ? 'kidney17' : level === 18 ? 'kidney18' : level === 19 ? 'liver19' : level === 20 ? 'liver20' : level === 21 ? 'blood21' : level === 22 ? 'blood22' : level === 23 ? 'lymph23' : level === 24 ? 'lymph24' : level === 25 ? 'bones25' : level === 26 ? 'bones26' : level === 27 ? 'heart27' : level === 28 ? 'heart28' : level === 29 ? 'brain29' : level === 30 ? 'brain30' : 'roots';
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
/** Клетки костей (глава 13): входят в TOOTH_TILES (строить нельзя, луч и свет не проходят), рисуются костью. */
export let BONE_TILES: ReadonlySet<string> = new Set();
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

/**
 * Ход Бурильщика (глава 13) от развилки `node`: точка на ветке ниже по течению, где до организма остаётся меньше на долю `share` (доли — по порядку, первая подходящая).
 * Сначала — ветки не с самого короткого пути (соседние), среди них — ближайшая к развилке по прямой; длиннее maxPx и с выигрышем меньше minGainPx (срезанный путь минус время хода, в пикселях дорожки) — не подходит. null — рыть некуда.
 */
export function tunnelExit(node: string, rules: { cutShares: readonly number[]; maxPx: number; minGainPx: number; speedMul: number }): { edge: Edge; s: number } | null {
  const first = EDGES_FROM[node];
  if (!first || first.length === 0) return null;
  const from = first[0].pts[0];
  const reach = new Set<Edge>();
  const shortest = new Set<Edge>();
  const walk = (at: string): void => {
    for (const edge of EDGES_FROM[at] ?? []) {
      if (reach.has(edge)) continue;
      reach.add(edge);
      walk(edge.to);
    }
  };
  walk(node);
  const rest = (edge: Edge): number => edge.length + edge.remainingAtEnd;
  for (let next = EDGES_FROM[node]; next && next.length > 0; ) {
    const best = next.reduce((a, b) => (rest(b) < rest(a) ? b : a));
    if (shortest.has(best)) break;
    shortest.add(best);
    next = EDGES_FROM[best.to];
  }
  const total = Math.min(...first.map(rest));
  for (const share of rules.cutShares) {
    const target = total * (1 - share);
    let found: { edge: Edge; s: number } | null = null;
    let score = Infinity;
    for (const edge of reach) {
      const s = rest(edge) - target;
      if (s < 0 || s > edge.length) continue;
      const p = pointAt(edge, s);
      const straight = Math.hypot(p.x - from.x, p.y - from.y);
      if (straight > rules.maxPx || total - target - straight / rules.speedMul < rules.minGainPx) continue;
      const value = straight + (shortest.has(edge) ? 1e6 : 0);
      if (value < score) [found, score] = [{ edge, s }, value];
    }
    if (found) return found;
  }
  return null;
}

/** Пробка `index` разбита: её ветка открыта для бактерий (расстояния до организма пересчитываются). */
export function openPlug(index: number): void {
  const id = PLUG_EDGES[index];
  if (id === undefined || id < 0 || !CLOSED_EDGES.has(id)) return;
  linkEdges(new Set([...CLOSED_EDGES].filter((e) => e !== id)));
}

/** Рёбра клапана (номера в EDGES) и номер закрытого из них; карты без клапана — пусто. */
export let VALVE_EDGES: number[] = [];
export let VALVE_CLOSED = 0;

/** Клапан (глава 14): закрывает ребро номер `closed` (0 или 1), другое открывает; расстояния до организма пересчитываются. */
export function setValve(closed: number): void {
  VALVE_EDGES = (LEVEL.valve ?? []).map(([from, to]) => EDGES.findIndex((e) => e.from === from && e.to === to));
  if (VALVE_EDGES.length === 0) return;
  VALVE_CLOSED = closed;
  linkEdges(new Set([...[...CLOSED_EDGES].filter((id) => !VALVE_EDGES.includes(id)), VALVE_EDGES[closed]]));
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
  EDGES = LEVEL.edges.map(([from, to], i) => buildEdge(i, from, to, LEVEL.nodes[from], LEVEL.nodes[to], LEVEL.edgeDirs?.[`${from}>${to}`], LEVEL.bend));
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
  const obstacles = QA_OBSTACLES && id === 'roots' ? qaObstacles(path, blocked) : { teeth: [...(LEVEL.teeth ?? []), ...[...(LEVEL.bones ?? []), ...(LEVEL.gyri ?? [])].flatMap((p) => p.cells)], plaque: LEVEL.plaque ?? [] };
  // клетка с препятствием рисуется самим препятствием, а не штриховкой закрытой клетки
  for (const [c, r] of [...obstacles.teeth, ...obstacles.plaque.flatMap((p) => p.cells), ...(LEVEL.cartilage ?? []), ...(LEVEL.scars ?? []), ...septumCells()]) blocked.delete(cellKey(c, r));
  CARTILAGE_TILES = new Set([...(LEVEL.cartilage ?? []), ...(LEVEL.scars ?? []), ...septumCells()].map(([c, r]) => cellKey(c, r)));
  BONE_TILES = new Set([...(LEVEL.bones ?? []), ...(LEVEL.gyri ?? [])].flatMap((p) => p.cells).map(([c, r]) => cellKey(c, r)));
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

/** Сколько направлений у луча «Шприца»: тап по башне поворачивает её на 360 / AIM_STEPS градусов (16 → шаг 22,5°). */
export const AIM_STEPS = 16;
/** Четверть оборота в шагах направления: второй луч Шприца стоит под 90° к первому. */
export const AIM_QUARTER = AIM_STEPS / 4;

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
