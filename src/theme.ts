import type Phaser from 'phaser';
import type { CONFIG } from './config';
import { PILL_EYES_OFF } from './debug';

/**
 * Размеры надписей по плану MASTER-0025 (решение владельца 28 октября 2026, сообщение 2, п. 4; в игре — сообщение 3, п. 2): основной текст не меньше 22 px игры, второстепенный — не меньше 20.
 * `fs(прежний, нынешний)` — размер шрифта, пикселей игры (прежний оставлен для сравнения; `BIG_TEXT` false — прежние размеры).
 */
export const BIG_TEXT = true;
export const fs = (now: number, plan: number): number => (BIG_TEXT ? plan : now);

/**
 * Наименьший размер надписи на экране игры, пикселей (этап 8, п. 1, вариант А — решение владельца 20 ноября 2026, сообщение 1, п. 6): на телефоне 844 × 390 экран игры уменьшен в
 * 390 / 720 = 0,54 раза, 21 px игры ≈ 11,4 точки — не меньше 11 pt. Действующий размер — шрифт × масштаб надписи: сжимать надпись мельче нельзя, длинная строка переносится.
 */
export const MIN_FONT = 21;
/** Мелкие надписи (числа в карточке башни, подписи карточек списка, кнопка «Начать волну», строки Альманаха), пикселей: ровно нижний предел. */
export const SMALL_FONT = MIN_FONT;

/**
 * Уместить надпись в ширину `maxW` (пикселей экрана игры при масштабе 1): сначала сжатие, но не мельче `MIN_FONT`; не хватает — перенос по словам (строки по центру, если `center`).
 * Слово длиннее строки сжимается до ширины, как раньше (редкий случай; в проверке `fonts` его видно).
 */
export function fitText(text: Phaser.GameObjects.Text, maxW: number, center = true): void {
  // перенос сбрасывается, только если он был: каждый вызов setWordWrapWidth и setAlign заново рисует картинку надписи
  if (text.style.wordWrapWidth !== null) text.setWordWrapWidth(null);
  text.setScale(1);
  if (text.width <= maxW) return;
  const raw = text.style.fontSize;
  const size = typeof raw === 'number' ? raw : parseFloat(raw);
  const least = Math.min(1, MIN_FONT / size);
  if (maxW / text.width >= least) {
    text.setScale(maxW / text.width);
    return;
  }
  text.setWordWrapWidth(maxW / least);
  if (center && text.style.align !== 'center') text.setAlign('center');
  text.setScale(Math.max(least, Math.min(1, maxW / text.width)));
}

/** Перенос по словам не шире `width` ровными строками: берётся наименьшая ширина, при которой строк столько же, и последняя строка не остаётся из одного слова. */
export function evenWrap(text: Phaser.GameObjects.Text, width: number): void {
  const count = (w: number): number => text.basicWordWrap(text.text, text.context, w).split('\n').length;
  const lines = count(width);
  let w = width;
  while (lines > 1 && w > width / 2 && count(w - 10) === lines) w -= 10;
  text.setWordWrapWidth(w);
}

type Kind = keyof typeof CONFIG.types;

/** Цвета и шрифт (внешний вид). Баланс игры здесь не меняется — он в config.ts. */
export const COLORS = {
  background: 0x12203a,
  loseLine: 0xff4d5e,
  /** Вспышка «Щита у линии»: бактерия погашена, жизнь цела. */
  shield: 0x6fd3ff,
  /**
   * Цвета типов бактерий: тело, оболочка (у бронированной — толстая), трещины.
   * Тип должен читаться с первого взгляда: кокк — зелёный, палочка — синяя, делящаяся — ярко-оранжевая,
   * бронированная — фиолетовая, спора — красная.
   */
  kinds: {
    coccus: { body: 0x7bdc7b, shell: 0x2f8f3a, crack: 0x1b5a25 },
    rod: { body: 0x74b8ff, shell: 0x2a62b8, crack: 0x143a78 },
    splitter: { body: 0xff7a00, shell: 0xb84a00, crack: 0x6a2800 },
    armored: { body: 0xb99af0, shell: 0x5b3596, crack: 0x2a1650 },
    spore: { body: 0xff7a7a, shell: 0xb02a2a, crack: 0x6a1010 },
    /** Рой — бирюзовый; бегун — малиновый (оранжевую взяла делящаяся: жёлтая была похожа на монету); лекарь — белый с розовым. */
    swarm: { body: 0x5fe0c8, shell: 0x1f8f7c, crack: 0x0f5a4e },
    runner: { body: 0xf06bd6, shell: 0xa3238f, crack: 0x5a0e4c },
    healer: { body: 0xfff0f5, shell: 0xe05a8a, crack: 0x8a2a50 },
    /** Слизень — лаймовый; регенератор — тёмно-зелёный; командир — тёмно-синий; матка — бежевая; гигант — тёмно-бордовый. */
    slick: { body: 0xc4ee45, shell: 0x7ea516, crack: 0x4a6008 },
    regen: { body: 0x2fbf78, shell: 0x137a47, crack: 0x084a2a },
    commander: { body: 0x4a5aa8, shell: 0x222f6e, crack: 0x10184a },
    brood: { body: 0xecd2a8, shell: 0xa4713f, crack: 0x5c3a18 },
    giant: { body: 0x8a2a3a, shell: 0x3c0e18, crack: 0x1c0408 },
    /** Прыгун — лимонно-жёлтый; поглотитель — светло-розовый с тёмным ртом. */
    leaper: { body: 0xf2e04a, shell: 0x9a8a10, crack: 0x5a4c06 },
    phago: { body: 0xffc4d6, shell: 0xc0507a, crack: 0x6a2040 },
    /** Скрытная — тёмно-серая (рисуется полупрозрачной) с бледным ободком; токсин — болотно-зелёный с жёлтыми пузырями. */
    stealth: { body: 0x4a525c, shell: 0xc4d0dc, crack: 0x1c2026 },
    toxin: { body: 0x7a9a2a, shell: 0x3e5a14, crack: 0x1f2e08 },
    /** Мутант — фиолетовый с радужными пятнами; паразит — болотно-коричневый с присоской-щупальцем. */
    mutant: { body: 0xa24fd8, shell: 0x56208a, crack: 0x2a0c4a },
    parasite: { body: 0x9a7240, shell: 0x4c3416, crack: 0x261a08 },
    /** Плёнка (глава 2) — молочно-бирюзовая, мягкий ободок (лист главы 2 принят 3 ноября 2026, сообщение 1, п. 3). */
    film: { body: 0x92cfd2, shell: 0x6eb2b8, crack: 0x2e6a70 },
    /** Плевун (глава 3) — оливковый с бледным горловым мешком (лист главы 3, `src/objects/chapter3Art.ts`). */
    spitter: { body: 0xa9b84c, shell: 0x66761f, crack: 0x3a4410 },
    /** Воришка (глава 4) — серо-зелёная с мешочком (лист главы 4, `src/objects/chapter4Art.ts`). */
    thief: { body: 0x93ad74, shell: 0x3f5a2c, crack: 0x23361a },
    /** Носитель (глава 5) — бледно-голубой с прозрачной капсулой ДНК (лист главы 5, `src/objects/chapter5Art.ts`). */
    carrier: { body: 0xcfe6f2, shell: 0x4f7c96, crack: 0x2a4a5e },
    /** Таран (глава 6) — серо-бурый с пластиной-лбом (лист главы 6, `src/objects/chapter6Art.ts`). */
    ram: { body: 0xb98d6c, shell: 0x5c3d2a, crack: 0x3a2618 },
    /** Сливающаяся (глава 7) — коралловая со светлыми швами слияния (лист главы 7, `src/objects/chapter7Art.ts`). */
    merger: { body: 0xff8f73, shell: 0x8a3424, crack: 0x5a1f14 },
    /** Подрывник (глава 8) — янтарный со вздутиями (лист главы 8, `src/objects/chapter8Art.ts`). */
    popper: { body: 0xffbf4a, shell: 0x8a5410, crack: 0x5a360a },
    /** Следопыт (глава 9) — зелёный с антенной и стрелкой (лист главы 9, `src/objects/chapter9Art.ts`). */
    tracker: { body: 0x7fd39c, shell: 0x1f5a3a, crack: 0x1f5a3a },
    resistant: { body: 0x9fb4c8, shell: 0x3e5468, crack: 0x3e5468 },
    diver: { body: 0x4cc4b8, shell: 0x135a56, crack: 0x135a56 },
    /** Щитоносец (глава 12) — золотистый с тёмно-синим щитом (лист главы 12, `src/objects/chapter12Art.ts`). */
    shielder: { body: 0xe8c860, shell: 0x2c3a72, crack: 0x1a2148 },
    /** Бурильщик (глава 13) — землисто-бурый с буром (лист главы 13, `src/objects/chapter13Art.ts`). */
    driller: { body: 0xb98a5c, shell: 0x4c3018, crack: 0x2a1808 },
    /** Наседка и её яйцо (глава 14; лист главы 14, `src/objects/chapter14Art.ts`). */
    nester: { body: 0xf0c4b0, shell: 0x8a5a4c, crack: 0x5a3428 },
    egg: { body: 0xfff4dc, shell: 0x8a6a4c, crack: 0x4a2c18 },
    /** Падальщик (глава 15; лист главы 15, `src/objects/chapter15Art.ts`). */
    scavenger: { body: 0x9aa07c, shell: 0x3c4030, crack: 0x20241a },
  } satisfies Record<Kind, { body: number; shell: number; crack: number }>,
  /** Крест лекаря, аура лекаря, лужа сиропа и луч шприца. */
  cross: 0xe0457a,
  aura: 0x7dffb0,
  /** Кольцо-аура командира (ускорение) и звезда на нём, пятна на яйцах матки, шипы гиганта. */
  haste: 0xff6b4a,
  /** Кислота Шипучки (кольцо на бактерии) и яд лужи Сиропа. */
  acid: 0xb6ff3c,
  /** Яд «Антибиотика» (кольцо на отравленной бактерии) и вспышка «поглощено» у поглотителя. */
  poison: 0x6fe07a,
  absorb: 0xffd0e0,
  /** Подсветка башен, с которыми можно слить выбранную. */
  merge: 0x5dff9a,
  star: 0xffd84d,
  egg: 0xfff4dc,
  spike: 0xd9b3a0,
  puddle: 0x9a5412,
  /** Перегородка «перетяжки» у делящейся. */
  septum: 0x8a6510,
  /** Таблетка (снаряд и ствол башни): белая половина и голубая. */
  pill: 0xffffff,
  pillEdge: 0xd0d6e4,
  pillBlue: 0x74b8ff,
  hit: 0xfff3a3,
  heart: 0xff4d6d,
  heartLost: 0x2b3a5c,
  gold: 0xffd84d,
  goldEdge: 0xb8901a,
  /** Правая панель и её кнопки. */
  panel: 0x0d162b,
  panelLine: 0x33578f,
  barBack: 0x22355a,
  slot: 0x121d36,
  slotOn: 0x1c3a6a,
  slotLine: 0x26385e,
  locked: 0x4a5c82,
  button: 0x1c2c50,
  /** Башня. */
  tower: 0x2c4a7c,
  towerEdge: 0x8fb0e6,
  /** Сироп (оранжевый: замедление), шипучка (розовая: взрыв), шприц (светлый с бирюзовой иглой: пробивание). */
  syrup: 0xff9f43,
  /** Кольцо вокруг замедленной бактерии (светло-голубое: оранжевое сливалось с оранжевой делящейся). */
  slowRing: 0xcfeeff,
  /** Кольцо жёсткого свойства («оберега»): сейчас бактерию этим не ранить. */
  wardRing: 0x9aa3ad,
  syrupDark: 0xc96a12,
  fizz: 0xff5fa8,
  fizzDark: 0xb02a6a,
  syringe: 0xe8f1ff,
  syringeEdge: 0x9fb4d8,
  needle: 0x5fe3ff,
  /** Ампула (стеклянная, голубая: точный дальний выстрел) и антибиотик (зелёная капсула: яд). */
  ampule: 0xbfe9ff,
  ampuleEdge: 0x2a78b8,
  antibiotic: 0x3fbf6a,
  antibioticEdge: 0x1d7a3e,
  /** Лампа (тёплый жёлтый свет конуса) и витамин (оранжевая таблетка-усилитель). */
  lamp: 0xffe27a,
  lampEdge: 0xa8780c,
  lampLight: 0xfff3a0,
  vitamin: 0xff9f43,
  vitaminEdge: 0xb85a10,
  /** Облако токсина: заливка, обводка и пузыри. */
  cloud: 0x9bbd2a,
  cloudEdge: 0xd2e257,
  cloudBubble: 0xf2e04a,
  /** Бледный ободок и светлая точка скрытной бактерии. */
  stealthRim: 0xdde6ee,
  /** Холод (ледяной кристалл: заморозка) и пластырь (телесная липучка: ловушка). */
  frost: 0x9fe6ff,
  frostEdge: 0x3a8ec0,
  frostLight: 0xe6fbff,
  patch: 0xf2c48a,
  patchEdge: 0xa8703a,
  patchPad: 0xfff6e6,
  /** Сыворотка (флакон с антителами) и Спрей (баллон со струёй) — этап 7, пачка 1. */
  serum: 0xc9a7ff,
  serumEdge: 0x6a4fb0,
  serumLight: 0xf0e6ff,
  spray: 0x9fe05a,
  sprayEdge: 0x4c7a1c,
  sprayLight: 0xe8ffd0,
  /** Пробиотик (банка с полезными палочками) и Капельница (пакет и капельная камера) — этап 7, пачка 2. */
  probiotic: 0xff9ad5,
  probioticEdge: 0xa0457a,
  drip: 0x8ab4ff,
  dripEdge: 0x3a5fb0,
  vaccine: 0x5fe0c8,
  vaccineEdge: 0x1f7a6a,
  sorbent: 0x8a93a8,
  sorbentEdge: 0x2c303a,
  /** Лёд на замороженной бактерии, нить паразита к башне, радужные пятна мутанта. */
  ice: 0xcff3ff,
  iceEdge: 0xffffff,
  thread: 0xb98a4a,
  mutantA: 0x5fe3ff,
  mutantB: 0xff6bd6,
  mutantC: 0xc4ee45,
  /** «Призрак» башни и её радиус при выборе клетки. */
  ghost: 0x74b8ff,
  ghostEdge: 0x9fd0ff,
} as const;

/** Дополнительные цвета рисунков башен уровней слияния 2–4 (оттенки и детали; основные цвета башен — в COLORS). */
export const TOWER_ART = {
  steel: 0x4a72b0,
  steelDark: 0x3b5f98,
  bracket: 0x3f65a3,
  rivet: 0x6f8cc2,
  plate: 0xeef3fb,
  plateLight: 0xf4f7fc,
  skyBlue: 0x4aa0ff,
  pillSeam: 0x3b6aa6,
  glowOrange: 0xffb04d,
  syrupBrown: 0x7a3f08,
  syrupLight: 0xffb866,
  syrupSoft: 0xffc67d,
  label: 0xfff3d6,
  gaugeRed: 0xc0392b,
  tankGold: 0xe28a2a,
  fizzBrown: 0x7a1745,
  fizzLight: 0xff8cc4,
  fizzHole: 0x4a0a2a,
  fizzBright: 0xff9ccb,
  fizzShade: 0xd63b8a,
  bolt: 0xcfd8ea,
  boltEdge: 0x5a6f98,
  clamp: 0x3f2a44,
  fire: 0xe04a1a,
  acidDark: 0x2a4a0a,
  acidLight: 0xf0ffaa,
  syringeMetal: 0x7a93bf,
  scope: 0x3a5890,
  syringeWhite: 0xf4f9ff,
  liquidLight: 0xd8ffff,
  liquidDark: 0x25b8e0,
  crystalDark: 0x1fa8d0,
  ampuleLiquid: 0x3aa8ff,
  ampuleLiquidLight: 0x9fdcff,
  ampuleGold: 0xe8c25a,
  ampuleLens: 0x7fe9ff,
  capsuleLight: 0x8df0a8,
  capsuleDark: 0x1d7a3e,
  capsuleBubble: 0xc8ffd8,
  lampBody: 0x56637a,
  lampBodyDark: 0x2e3648,
  lampGlow: 0xffd84d,
  vitaminLight: 0xffd29a,
  vitaminGreen: 0x7be07b,
  vitaminDark: 0xd06a14,
  frostDeep: 0x2a6a9a,
  frostMid: 0x5ab8e8,
  frostShard: 0xc8f2ff,
  patchStrip: 0xe0a868,
  patchHole: 0xb07a40,
  patchRed: 0xe0453a,
  serumGlass: 0xe9f1ff,
  serumCap: 0x8a7fb8,
  sprayBody: 0x4e9a8a,
  sprayMist: 0xd8fff0,
  probioticJar: 0xfff4fa,
  probioticRod: 0x7ad06a,
  dripBag: 0xeef4ff,
  dripTube: 0xc8d4e8,
  vaccineGlass: 0xeafffb,
  sorbentCoal: 0x3b3f4a,
  sorbentArrow: 0xd6dcec,
} as const;

/** Цвет метки «запомненный вид башни» у мутанта (по id башни). */
export const TOWER_MARK: Record<string, number> = {
  pill: 0xffffff,
  syrup: 0xff9f43,
  fizz: 0xff5fa8,
  syringe: 0x5fe3ff,
  ampule: 0x3aa8ff,
  antibiotic: 0x3fbf6a,
  lamp: 0xffe27a,
  vitamin: 0xff7a1a,
  frost: 0x9fe6ff,
  patch: 0xf2c48a,
  serum: 0xc9a7ff,
  spray: 0x9fe05a,
  probiotic: 0xff9ad5,
  drip: 0x8ab4ff,
  vaccine: 0x5fe0c8,
  sorbent: 0x8a93a8,
};

/** Цвета карты в формате CSS (карта рисуется один раз в текстуры обычным canvas). */
export const MAP_COLORS = {
  background: '#12203a',
  tissue: '#1d3760',
  tissueLine: '#33578f',
  lane: '#0b1528',
  laneOuter: '#24406b',
  organismFrom: '#3a1a26',
  organismTo: '#5c2436',
  loseLine: '#c24656',
  organismText: '#d9a0aa',
} as const;

export const TEXT_COLORS = {
  main: '#ffffff',
  accent: '#ffd84d',
  stroke: '#0b1020',
  dim: '#4a5c82',
  soft: '#9fb3d9',
  bad: '#ff6b7a',
} as const;

export const FONT = 'Arial, "Segoe UI", Roboto, sans-serif';

/**
 * Глаза у Таблеток (пилот этапа 8): одна константа. true — с глазами, false — без (по умолчанию с 25 октября 2026). В режиме проверки `?qa&pilleyes=0` глаза выключаются адресом (снимки «без глаз»).
 * Вид, не баланс.
 */
const PILL_EYES_DEFAULT = false; // решение владельца 25 октября 2026: глаз нет ни у кого (у бактерий — `EYES_DRAWN` в `src/objects/styleArt.ts`)
export const PILL_EYES: boolean = PILL_EYES_DEFAULT && !PILL_EYES_OFF;
