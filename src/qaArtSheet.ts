import Phaser from 'phaser';
import { CONFIG } from './config';
import { ART_SHEET_PAGE } from './debug';
import { t, type TextKey } from './i18n';
import { bacteriumSample, extentOf, type BacteriumKind } from './objects/Bacterium';
import { ringImage } from './art';
import { BOSS_TINT, drawBossDecor } from './objects/bossDecor';
import { rankMarkKey, RANK_BOX } from './objects/highTowerArt';
import { createTowerArtSample, type TowerId } from './objects/Tower';
import { antibodyImage } from './objects/Antibody';
import { COLORS, MAP_COLORS } from './theme';
import { cartilageImage, ch3BodyImage, lockedCellImage, plugImage, slimeMarkImage, spitBlobImage, SPITTER_RADIUS, type Ch3Body } from './objects/chapter3Art';
import { CH4_COLORS, ch4BodyImage, darknessTileImage, scarImage, stolenCoinImage, THIEF_RADIUS, type Ch4Body } from './objects/chapter4Art';
import { CARRIER_RADIUS, CH5_COLORS, ch5BodyImage, dnaDropImage, flowTileImage, type Ch5Body } from './objects/chapter5Art';
import { acidTileImage, bolusImage, CH6_COLORS, ch6BodyImage, RAM_RADIUS, type Ch6Body } from './objects/chapter6Art';
import { CH7_COLORS, ch7BodyImage, MERGER_RADIUS, mergedScale, villiImage } from './objects/chapter7Art';
import { blastRingImage, CH8_COLORS, ch8BodyImage, POPPER_RADIUS, stoneImage } from './objects/chapter8Art';
import { CH9_COLORS, ch9BodyImage, septumImage, trailImage, TRACKER_RADIUS } from './objects/chapter9Art';
import { bileTileImage, CH10_COLORS, ch10BodyImage, RESISTANT_RADIUS } from './objects/chapter10Art';
import { bloodCurrentTileImage, CH11_COLORS, ch11BodyImage, DIVER_RADIUS, rbcSchoolImage } from './objects/chapter11Art';
import { armorAuraImage, CH12_COLORS, ch12BodyImage, lymphNodeImage, SHIELDER_RADIUS } from './objects/chapter12Art';
import { boneImage, CH13_COLORS, ch13BodyImage, ch13Reach, DRILLER_RADIUS, tunnelMoundImage, tunnelMouthImage, type Ch13Body } from './objects/chapter13Art';
import { CH14_COLORS, ch14BodyImage, ch14Reach, EGG_RADIUS, eggImage, NESTER_RADIUS, pulseRingImage, valveImage, type Ch14Body } from './objects/chapter14Art';
import { CH15_COLORS, ch15BodyImage, ch15Reach, fedRingImage, gyrusImage, SCAVENGER_RADIUS, type Ch15Body } from './objects/chapter15Art';
import { CH2_COLORS, ch2BodyImage, conditionIconImage, filmPatchImage, FILM_RADIUS, plaqueObstacleImage, shadowHaloImage, toothImage } from './objects/chapter2Art';

const KINDS = Object.keys(CONFIG.types) as BacteriumKind[];
const TOWERS: TowerId[] = ['pill', 'syrup', 'fizz', 'syringe', 'ampule', 'antibiotic', 'lamp', 'vitamin', 'frost', 'patch', 'serum', 'spray'];

/**
 * Лист образцов пилота этапа 8 (только режим проверки, `?qa&artsheet`; в игровую сборку не попадает, как qaTools.ts): новый и прежний рисунок рядом.
 * Слева — новое: кокк, бронированная и Гигант при полной прочности, половине и 1 HP; кокк в размере роя (радиус 14); Таблетка 1 и 4 уровня с глазами и без, Сироп 1 уровня.
 * Справа — прежние рисунки тех же видов (функции рисования остаются до утверждения стиля). Снимок листа — qa/art-shots.mjs, сцена s.
 */
export class ArtSheetScene extends Phaser.Scene {
  constructor() {
    super('ArtSheet');
  }

  create(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, 0x14264a);
    if (ART_SHEET_PAGE === 'b1' || ART_SHEET_PAGE === 'b2') {
      this.bacteriaPage(ART_SHEET_PAGE === 'b1' ? KINDS.slice(0, 10) : KINDS.slice(10));
      return;
    }
    if (ART_SHEET_PAGE === 'f1') {
      this.facesKindsPage();
      return;
    }
    if (ART_SHEET_PAGE === 'f2') {
      this.facesBossesPage();
      return;
    }
    if (ART_SHEET_PAGE === 'f3') {
      this.bossTwinsPage();
      return;
    }
    if (ART_SHEET_PAGE === 'l') {
      this.levelsPage();
      return;
    }
    if (ART_SHEET_PAGE === 'l2') {
      this.levelsPage2();
      return;
    }
    if (['l3', 'l4', 'l5', 'l6'].includes(ART_SHEET_PAGE)) {
      // l6 — Шипучка и Пластырь после поправок (сообщение 4 от 28 октября 2026, п. 2)
      this.ownBarrelPage(ART_SHEET_PAGE === 'l3' ? ['fizz', 'ampule', 'antibiotic'] : ART_SHEET_PAGE === 'l4' ? ['lamp', 'vitamin'] : ART_SHEET_PAGE === 'l5' ? ['frost', 'patch'] : ['fizz', 'patch']);
      return;
    }
    if (ART_SHEET_PAGE === 's7') {
      // этап 7, пачка 1: Сыворотка и Спрей, уровни I–VIII (решение владельца 4 декабря 2026, сообщение 2, п. 3.1: лист — в отчёте)
      this.newTowersPage(['serum', 'spray'], 1);
      return;
    }
    if (ART_SHEET_PAGE === 's7c') {
      // этап 7, пачка 3: Вакцина и Сорбент, уровни I–VIII
      this.newTowersPage(['vaccine', 'sorbent'], 3);
      return;
    }
    if (ART_SHEET_PAGE === 's7b') {
      // этап 7, пачка 2: Пробиотик и Капельница, уровни I–VIII
      this.newTowersPage(['probiotic', 'drip'], 2);
      return;
    }
    if (ART_SHEET_PAGE === 'c2') {
      this.chapter2Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c2s') {
      this.chapter2Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c3') {
      this.chapter3Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c3s') {
      this.chapter3Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c4') {
      this.chapter4Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c4s') {
      this.chapter4Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c5') {
      this.chapter5Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c5s') {
      this.chapter5Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c6') {
      this.chapter6Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c6s') {
      this.chapter6Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c7') {
      this.chapter7Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c7s') {
      this.chapter7Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c8') {
      this.chapter8Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c8s') {
      this.chapter8Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c9') {
      this.chapter9Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c9s') {
      this.chapter9Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c10') {
      this.chapter10Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c10s') {
      this.chapter10Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c15') {
      this.chapter15Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c15s') {
      this.chapter15Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c14') {
      this.chapter14Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c14s') {
      this.chapter14Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c13') {
      this.chapter13Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c13s') {
      this.chapter13Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c12') {
      this.chapter12Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c12s') {
      this.chapter12Scene();
      return;
    }
    if (ART_SHEET_PAGE === 'c11') {
      this.chapter11Page();
      return;
    }
    if (ART_SHEET_PAGE === 'c11s') {
      this.chapter11Scene();
      return;
    }
    if (ART_SHEET_PAGE === 't1' || ART_SHEET_PAGE === 't2') {
      this.towersPage(ART_SHEET_PAGE === 't1' ? TOWERS.slice(0, 5) : TOWERS.slice(5));
      return;
    }
    // два фона-«панели» с карты: новое и прежнее
    this.add.rectangle(W * 0.28, H / 2, W * 0.5, H - 20, 0x1d3a6a, 0.55);
    this.add.rectangle(W * 0.78, H / 2, W * 0.42, H - 20, 0x1d3a6a, 0.35);
    const label = (x: number, y: number, text: string, size = 15): void => {
      this.add.text(x, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color: '#cfe0ff' }).setOrigin(0.5, 0.5);
    };
    label(W * 0.28, 18, 'НОВЫЙ РИСУНОК (пилот этапа 8)', 17);
    label(W * 0.78, 18, 'ПРЕЖНИЙ РИСУНОК', 17);

    const cols = [{ x: 110, old: false }, { x: 300, old: false }, { x: 490, old: false }, { x: 760, old: true }, { x: 930, old: true }, { x: 1100, old: true }];
    const states = ['полное HP', 'половина', '1 HP'];
    cols.forEach((c, i) => label(c.x, 40, states[i % 3], 14));
    const rows: { kind: BacteriumKind; y: number }[] = [
      { kind: 'coccus', y: 108 },
      { kind: 'armored', y: 222 },
      { kind: 'giant', y: 368 },
    ];
    for (const row of rows) {
      const maxHp = CONFIG.types[row.kind].hp;
      const hps = row.kind === 'coccus' ? [maxHp, 1.5, 1] : [maxHp, Math.max(1, maxHp / 2), 1];
      label(34, row.y - 62 > 56 ? row.y - 62 : 62, row.kind, 12);
      cols.forEach((c, i) => {
        const sample = bacteriumSample(this, row.kind, hps[i % 3], maxHp, c.old);
        sample.setPosition(c.x, row.y);
      });
    }

    // кокк в размере роя (радиус 14): читается ли лицо в мелком размере; рядом упрощённое лицо для мелкого размера (глаза крупнее, зрачки и обводка толще, без румянца, рот — одна дуга);
    // справа от каждого — тот же рисунок крупнее ×3 для рассмотрения; прежний рисунок — справа
    const swarmScale = 14 / CONFIG.types.coccus.radius;
    label(70, 464, 'кокк, радиус 14', 12);
    label(195, 464, 'упрощённое лицо, радиус 14', 12);
    label(345, 464, 'кокк, крупнее', 12);
    label(500, 464, 'упрощённое лицо, крупнее', 12);
    for (const [x, old, small, zoom] of [[70, false, false, 1], [195, false, true, 1], [345, false, false, 2.6], [500, false, true, 2.6], [760, true, false, 1]] as const) {
      const sample = bacteriumSample(this, 'coccus', 2, 2, old, small);
      sample.setPosition(x, zoom > 1 ? 510 : 500).setScale(swarmScale * zoom);
    }
    label(760, 464, 'прежний рисунок, радиус 14', 12);

    // башни: новые с глазами и без, Сироп; справа прежние
    label(W * 0.28, 556, 'Таблетка 1 ур. (глаза / без), Таблетка 4 ур. (глаза / без), Сироп 1 ур.', 14);
    label(W * 0.78, 556, 'Таблетка 1 ур., Таблетка 4 ур., Сироп 1 ур.', 14);
    const towers: { x: number; id: TowerId; level: number; legacy: boolean; eyes: boolean }[] = [
      { x: 75, id: 'pill', level: 1, legacy: false, eyes: true },
      { x: 200, id: 'pill', level: 1, legacy: false, eyes: false },
      { x: 345, id: 'pill', level: 4, legacy: false, eyes: true },
      { x: 480, id: 'pill', level: 4, legacy: false, eyes: false },
      { x: 600, id: 'syrup', level: 1, legacy: false, eyes: false },
      { x: 760, id: 'pill', level: 1, legacy: true, eyes: false },
      { x: 930, id: 'pill', level: 4, legacy: true, eyes: false },
      { x: 1100, id: 'syrup', level: 1, legacy: true, eyes: false },
    ];
    for (const t of towers) {
      const holder = this.add.container(t.x, 640);
      createTowerArtSample(this, holder, t.id, t.level, t.legacy, t.eyes);
    }
    // цвет фона панели как у карты — для оценки контраста; подпись версии
    this.add.text(W - 8, H - 8, COLORS.background.toString(16), { fontFamily: 'Arial', fontSize: '1px', color: '#14264a' }).setOrigin(1, 1);
  }

  /** Страница бактерий: по виду — полное HP и 1 HP (трещины); пять видов в ряд, два ряда; Гигант и бронированная уменьшены до 0,7 (подписано). */
  private bacteriaPage(kinds: BacteriumKind[]): void {
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    kinds.forEach((kind, i) => {
      const cx = (i % 5) * cellW + cellW / 2;
      const cy = i < 5 ? 190 : 530;
      const maxHp = CONFIG.types[kind].hp;
      const big = CONFIG.types[kind].radius > 40;
      const scale = big ? 0.7 : 1;
      const label = this.add.text(cx, cy - 150, kind + (big ? ' (×0,7)' : ''), { fontFamily: 'Arial', fontSize: '15px', color: '#cfe0ff' });
      label.setOrigin(0.5, 0.5);
      [maxHp, 1].forEach((hp, j) => {
        const sample = bacteriumSample(this, kind, hp, maxHp);
        sample.setPosition(cx + (j === 0 ? -62 : 62), cy).setScale(scale);
      });
    });
  }

  /** Заголовок страницы «было / стало». */
  private facesHeader(text: string): void {
    this.add.text(CONFIG.screen.width / 2, 16, text, { fontFamily: 'Arial', fontSize: '17px', color: '#cfe0ff' }).setOrigin(0.5, 0.5);
  }

  /**
   * Страница `f1` (решение владельца 26 октября 2026, сообщение 4, п. 2.3): 19 видов «было / стало» — слева нынешний рисунок (рот, румянец, брови, зубы), справа без черт лица,
   * только знаки вида. Пять видов в ряд, четыре ряда; крупные виды уменьшены, чтобы влезли в клетку (одинаково слева и справа).
   */
  private facesKindsPage(): void {
    this.facesHeader(`БЕЗ ЛИЦ: ${KINDS.length} видов — слева было, справа стало`);
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const cellH = 172;
    KINDS.forEach((kind, i) => {
      const cx = (i % 5) * cellW + cellW / 2;
      const cy = 44 + Math.floor(i / 5) * cellH + cellH / 2;
      this.add.rectangle(cx, cy, cellW - 8, cellH - 8, 0x1d3a6a, 0.45);
      this.add.text(cx, cy - cellH / 2 + 14, t(`bacName${kind.charAt(0).toUpperCase()}${kind.slice(1)}` as TextKey), { fontFamily: 'Arial', fontSize: '14px', color: '#cfe0ff' }).setOrigin(0.5, 0.5);
      const scale = Math.min(1, 54 / extentOf(kind));
      const maxHp = CONFIG.types[kind].hp;
      (['open', 'signs'] as const).forEach((face, j) => {
        bacteriumSample(this, kind, maxHp, maxHp, false, false, face).setPosition(cx + (j === 0 ? -60 : 60), cy + 10).setScale(scale);
      });
    });
  }

  /**
   * Страница `f2`: 10 боссов «было / стало» — тело вида-основы ×`bossRules.scale` с кольцом цвета босса, как в бою; уменьшено, чтобы влезло в клетку (подпись — имя босса).
   */
  private facesBossesPage(): void {
    this.facesHeader('БЕЗ ЛИЦ: 10 боссов — слева было, справа стало');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const cellH = 336;
    const ids = (Object.keys(CONFIG.bosses) as (keyof typeof CONFIG.bosses)[]).slice(0, 10); // «было / стало» — 10 боссов на 26 октября 2026; боссы главы 2 — на листе c2
    ids.forEach((id, i) => {
      const boss = CONFIG.bosses[id];
      const kind = boss.base as BacteriumKind;
      const cx = (i % 5) * cellW + cellW / 2;
      const cy = 44 + Math.floor(i / 5) * cellH + cellH / 2;
      this.add.rectangle(cx, cy, cellW - 8, cellH - 8, 0x1d3a6a, 0.45);
      this.add.text(cx, cy - cellH / 2 + 16, t(`boss${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey), { fontFamily: 'Arial', fontSize: '14px', color: '#cfe0ff' }).setOrigin(0.5, 0.5);
      const scale = CONFIG.bossRules.scale;
      const r = CONFIG.types[kind].radius;
      const fit = Math.min(1, 64 / (Math.max(r, extentOf(kind)) * scale + 10));
      (['open', 'signs'] as const).forEach((face, j) => {
        const holder = this.add.container(cx, cy + (j === 0 ? -60 : 88));
        holder.add(bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, face).setScale(scale));
        holder.add(ringImage(this, 0, 0, r * scale + 10, 6, boss.color, 0.95));
        holder.setScale(fit);
        this.add.text(cx - cellW / 2 + 10, cy + (j === 0 ? -60 : 88), j === 0 ? 'было' : 'стало', { fontFamily: 'Arial', fontSize: '12px', color: '#9fb4d8' }).setOrigin(0, 0.5);
      });
    });
  }

  /**
   * Страница `f3` (решение владельца 26 октября 2026, сообщение 6, п. 4): боссы-двойники — Матка роя и Мать спор (тело Матки), Споровик и Глушитель (тело споры).
   * Сверху — как сейчас (одно тело, отличается только цвет кольца), снизу — свой цвет тела и свой отличительный элемент (`src/objects/bossDecor.ts`). Пары стоят рядом.
   */
  private bossTwinsPage(): void {
    this.facesHeader('БОССЫ-ДВОЙНИКИ: сверху как сейчас, снизу — свой цвет и свой знак');
    const W = CONFIG.screen.width;
    const ids = ['swarmQueen', 'sporeMother', 'sporeling', 'silencer'] as const;
    const cellW = W / 4;
    ids.forEach((id, i) => {
      const boss = CONFIG.bosses[id];
      const kind = boss.base as BacteriumKind;
      const cx = i * cellW + cellW / 2;
      this.add.rectangle(cx, 380, cellW - 10, 660, i < 2 ? 0x1d3a6a : 0x24305a, 0.45);
      this.add.text(cx, 64, t(`boss${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey), { fontFamily: 'Arial', fontSize: '18px', color: '#cfe0ff' }).setOrigin(0.5, 0.5);
      const scale = CONFIG.bossRules.scale;
      const r = CONFIG.types[kind].radius;
      const fit = Math.min(1, 118 / (Math.max(r, extentOf(kind)) * scale * 1.35 + 10));
      ([false, true] as const).forEach((after, j) => {
        const y = j === 0 ? 220 : 530;
        const holder = this.add.container(cx, y);
        const body = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setScale(scale);
        if (after && BOSS_TINT[id] !== undefined) for (const part of body.list as Phaser.GameObjects.Image[]) part.setTint(BOSS_TINT[id]!);
        holder.add(body);
        if (after) {
          const g = this.add.graphics();
          drawBossDecor(g, id, r);
          g.setScale(scale);
          holder.add(g);
        }
        holder.add(ringImage(this, 0, 0, r * scale + 10, 6, boss.color, 0.95));
        holder.setScale(fit);
        this.add.text(cx, y + 150, after ? 'стало' : 'было', { fontFamily: 'Arial', fontSize: '14px', color: '#9fb4d8' }).setOrigin(0.5, 0.5);
      });
    });
  }

  /**
   * Лист V–VIII в нынешнем стиле (`?qa&artsheet=l`; решение владельца 28 октября 2026, сообщение 1, п. 6): Таблетка, Сироп и Шприц, уровни I–VIII в ряд, без лиц, со светлой заклёпкой в центре;
   * ниже — тёмная втулка «было» и светлая заклёпка «стало» у остальных башен (уровень III) и знаки рангов ★1–★8. Размер телефона — снимок листа на экране 844×390.
   */
  private levelsPage(): void {
    const W = CONFIG.screen.width;
    const label = (x: number, y: number, text: string, size = 14, align = 0.5): void => {
      this.add.text(x, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color: '#cfe0ff' }).setOrigin(align, 0.5);
    };
    label(W / 2, 14, 'Уровни I–VIII без лиц, светлая заклёпка вместо тёмной втулки, знаки рангов', 16);
    const x0 = 190;
    const dx = 136;
    const rows: { id: TowerId; y: number; name: string }[] = [
      { id: 'pill', y: 100, name: 'Таблетка' },
      { id: 'syrup', y: 212, name: 'Сироп' },
      { id: 'syringe', y: 324, name: 'Шприц' },
    ];
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
    ROMAN.forEach((r, i) => label(x0 + i * dx, 38, r, 15));
    for (const row of rows) {
      label(16, row.y, row.name, 15, 0);
      for (let lv = 1; lv <= 8; lv++) createTowerArtSample(this, this.add.container(x0 + (lv - 1) * dx, row.y), row.id, lv, false, false, true);
    }
    // втулка «было» → заклёпка «стало» у башен не в стиле пилота, уровень III: два ряда пар
    label(16, 404, 'Центр башни, уровень III: было → стало', 13, 0);
    const others = TOWERS.filter((id) => id !== 'pill');
    const perRow = 5;
    const pairW = (W - 40) / perRow;
    others.forEach((id, i) => {
      const cx = 20 + pairW * ((i % perRow) + 0.5) + (i >= perRow ? pairW / 2 : 0);
      const cy = i < perRow ? 462 : 566;
      ([false, true] as const).forEach((rivet, j) => {
        const holder = this.add.container(cx + (j === 0 ? -42 : 42), cy).setScale(0.82);
        createTowerArtSample(this, holder, id, 3, false, false, rivet);
      });
      label(cx, cy + 46, `${id}: было → стало`, 11);
    });
    // знаки рангов ★1–★8: крупно и в размере на башне
    label(16, 664, 'Знаки рангов', 13, 0);
    for (let r = 1; r <= 8; r++) {
      this.add.image(x0 + (r - 1) * dx - 22, 664, rankMarkKey(this, r)).setDisplaySize(RANK_BOX.w * 1.6, RANK_BOX.h * 1.6);
      this.add.image(x0 + (r - 1) * dx + 24, 664, rankMarkKey(this, r)).setDisplaySize(RANK_BOX.w * 0.75, RANK_BOX.h * 0.75);
    }
  }

  /**
   * Лист V–VIII остальных семи башен (`?qa&artsheet=l2`; решение владельца 28 октября 2026, сообщение 2, п. 2): уровни IV–VIII в ряд — основание, верх и ореол по общей схеме,
   * ствол IV со свечением цвета уровня, эмблема VIII — своя у башни.
   */
  private levelsPage2(): void {
    const W = CONFIG.screen.width;
    const label = (x: number, y: number, text: string, size = 14, align = 0.5): void => {
      this.add.text(x, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color: '#cfe0ff' }).setOrigin(align, 0.5);
    };
    label(W / 2, 14, 'Уровни IV–VIII остальных башен: знаки уровня, свечение ствола, эмблема VIII', 16);
    const ids: TowerId[] = ['fizz', 'ampule', 'antibiotic', 'lamp', 'vitamin', 'frost', 'patch'];
    const x0 = 270;
    const dx = 190;
    ['IV', 'V', 'VI', 'VII', 'VIII'].forEach((r, i) => label(x0 + i * dx, 36, r, 15));
    ids.forEach((id, row) => {
      const y = 98 + row * 94;
      label(20, y, t(`tower${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey), 15, 0);
      for (let lv = 4; lv <= 8; lv++) createTowerArtSample(this, this.add.container(x0 + (lv - 4) * dx, y).setScale(0.8), id, lv, false, false, true);
    });
  }

  /**
   * Свои стволы V–VIII (`?qa&artsheet=l3` — Шипучка, Ампула, Антибиотик; `l4` — Лампа, Витамин; `l5` — Холод, Пластырь; вариант Б, решение владельца 28 октября 2026, сообщение 3, п. 3):
   * уровни IV–VIII в ряд, крупно; ниже каждого ряда — тот же ствол в размере на поле.
   */
  private ownBarrelPage(ids: TowerId[]): void {
    const W = CONFIG.screen.width;
    const label = (x: number, y: number, text: string, size = 14, align = 0.5): void => {
      this.add.text(x, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color: '#cfe0ff' }).setOrigin(align, 0.5);
    };
    label(W / 2, 14, 'Свой ствол на каждом уровне V–VIII (IV — для сравнения)', 16);
    const x0 = 290;
    const dx = 220;
    ['IV', 'V', 'VI', 'VII', 'VIII'].forEach((r, i) => label(x0 + i * dx, 38, r, 15));
    const rowH = ids.length === 3 ? 226 : 320;
    ids.forEach((id, row) => {
      const y = 70 + rowH / 2 + row * rowH - (ids.length === 3 ? 30 : 40);
      label(20, y, t(`tower${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey), 16, 0);
      for (let lv = 4; lv <= 8; lv++) {
        createTowerArtSample(this, this.add.container(x0 + (lv - 4) * dx, y).setScale(ids.length === 3 ? 1.2 : 1.45), id, lv, false, false, true);
        createTowerArtSample(this, this.add.container(x0 + (lv - 4) * dx + (ids.length === 3 ? 0 : 0), y + (ids.length === 3 ? 84 : 118)).setScale(0.45), id, lv, false, false, true);
      }
    });
  }

  /** Новые башни этапа 7: уровни I–VIII в ряд (крупно и в размере игры), под Сывороткой — антитело. */
  private newTowersPage(ids: TowerId[], batch: number): void {
    const W = CONFIG.screen.width;
    const label = (x: number, y: number, text: string, size = 14, align = 0.5): void => {
      this.add.text(x, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color: '#cfe0ff' }).setOrigin(align, 0.5);
    };
    label(W / 2, 14, `Этап 7, пачка ${batch}: уровни I–VIII`, 16);
    const x0 = 200;
    const dx = 142;
    ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].forEach((r, i) => label(x0 + i * dx, 40, r, 15));
    ids.forEach((id, row) => {
      const y = 150 + row * 300;
      label(16, y, t(`tower${id.charAt(0).toUpperCase()}${id.slice(1)}` as TextKey), 16, 0);
      for (let lv = 1; lv <= 8; lv++) {
        createTowerArtSample(this, this.add.container(x0 + (lv - 1) * dx, y).setScale(1.05), id, lv, false, false, true);
        createTowerArtSample(this, this.add.container(x0 + (lv - 1) * dx, y + 112).setScale(0.45), id, lv, false, false, true);
      }
    });
    if (batch !== 1) return;
    // антитело Сыворотки (в размере игры и крупно)
    antibodyImage(this).setPosition(60, 262);
    const big = antibodyImage(this).setPosition(110, 262);
    big.setScale(big.scaleX * 2.2);
  }

  /** Страница башен: пять видов, уровни 1–4 в ряд. */
  private towersPage(ids: TowerId[]): void {
    ids.forEach((id, i) => {
      const cy = 80 + i * 138;
      this.add.text(30, cy, id, { fontFamily: 'Arial', fontSize: '15px', color: '#cfe0ff' }).setOrigin(0, 0.5);
      for (let lv = 1; lv <= 4; lv++) {
        const holder = this.add.container(260 + (lv - 1) * 240, cy);
        createTowerArtSample(this, holder, id, lv, false, true);
      }
    });
  }

  /** Подпись листа главы 2. */
  private ch2Label(x: number, y: number, text: string, size = 14, color = '#cfe0ff'): void {
    this.add.text(x, y, text, { fontFamily: 'Arial', fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5, 0.5);
  }

  /** Мини-босс «Тень»: тело скрытной ×`bossRules.scale`, дымчато-фиолетовое и полупрозрачное, без блика (поправка 3.2 сообщения 1 от 2 ноября 2026), с рваным дымным ореолом. */
  private shadowBoss(holder: Phaser.GameObjects.Container): void {
    const scale = CONFIG.bossRules.scale;
    const r = CONFIG.types.stealth.radius;
    holder.add(shadowHaloImage(this, r).setScale(scale));
    holder.add(ch2BodyImage(this, 'shadow', r * scale).setAlpha(0.72));
    holder.add(ringImage(this, 0, 0, r * scale + 10, 6, 0xc9b6ff, 0.95));
  }

  /** Отрезок дорожки длиной len (горизонтальный, центр — x, y) в цветах карты. */
  private laneStrip(x: number, y: number, len: number): void {
    const w = CONFIG.map.pathWidth;
    this.add.rectangle(x, y, len + 12, w + 12, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color).setAlpha(0.9);
    this.add.rectangle(x, y, len, w, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
  }

  /**
   * Лист главы 2 «Рот и зубы» (`?qa&artsheet=c2`; план `docs/content-plan-2026-10-26.md`, пп. 1, 2, 4, 5; финальный босс — `docs/levels30-enemies-plan-2026-10-26.md`, п. 8.4):
   * вид «Плёнка» (полная прочность и 1 HP) и плёнка на дорожке; мини-боссы «Зубной камень» (было «Налёт», отменено 2 ноября 2026) и «Тень», босс «Кариес» (×`bossRules.scale`, уменьшены, чтобы влезли); зуб и налёт на карте (налёт — целый,
   * треть и две трети разбиты); значки условий уровней 3 и 4 — в бою (без текста) и на экране выбора уровня (со строкой). Без глаз и черт лица.
   */
  private chapter2Page(): void {
    this.facesHeader('ГЛАВА 2 «РОТ И ЗУБЫ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    const scale = CONFIG.bossRules.scale;
    // 1. Плёнка: полная прочность и 1 HP
    this.ch2Label(cellW / 2, rowY - 108, 'Плёнка (новый вид)');
    ch2BodyImage(this, 'film', FILM_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch2BodyImage(this, 'film', FILM_RADIUS, FILM_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полная', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. плёнка на дорожке: обычная (4 с) и широкая — мини-босса Зубной камень (8 с)
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Плёнка на дорожке');
    this.laneStrip(c2, rowY - 38, cellW - 24);
    filmPatchImage(this, 150, 66).setPosition(c2, rowY - 38);
    ch2BodyImage(this, 'film', FILM_RADIUS).setPosition(c2 + 40, rowY - 38);
    this.laneStrip(c2, rowY + 64, cellW - 24);
    filmPatchImage(this, 210, 82, true).setPosition(c2, rowY + 64);
    this.ch2Label(c2, rowY + 12, 'вид, 4 с', 12, '#9fb4d8');
    this.ch2Label(c2, rowY + 114, 'шире — Зубной камень, 8 с', 12, '#9fb4d8');
    // 3–5. мини-боссы и босс
    const fitBoss = (r: number): number => Math.min(1, 92 / (r * scale * 1.3 + 10));
    const plaque = this.add.container(cellW * 2.5, rowY + 10);
    plaque.add(ch2BodyImage(this, 'tartar', FILM_RADIUS * scale));
    plaque.add(ringImage(this, 0, 0, FILM_RADIUS * scale + 10, 6, 0xe8dc8a, 0.95));
    plaque.setScale(fitBoss(FILM_RADIUS));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Зубной камень (мини-босс Плёнки)');
    const shadow = this.add.container(cellW * 3.5, rowY + 10);
    this.shadowBoss(shadow);
    shadow.setScale(fitBoss(CONFIG.types.stealth.radius) * 0.92);
    this.ch2Label(cellW * 3.5, rowY - 108, 'Тень (мини-босс Скрытной)');
    const caries = this.add.container(cellW * 4.5, rowY + 10);
    caries.add(ch2BodyImage(this, 'caries', FILM_RADIUS * scale));
    caries.add(ringImage(this, 0, 0, FILM_RADIUS * scale + 10, 6, CH2_COLORS.cariesRing, 0.95));
    caries.setScale(fitBoss(FILM_RADIUS));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Кариес (босс главы 2)');

    // препятствия: зуб и налёт (3 стадии) на клетках карты
    const tile = CONFIG.map.tile;
    const size = tile - 6;
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    this.ch2Label(110, obY - 64, 'Зуб (непроходимый)');
    toothImage(this, size).setPosition(70, obY);
    toothImage(this, size).setPosition(70 + tile, obY);
    const stages = ['Налёт: целый', 'треть разбита', 'две трети разбиты'] as const;
    stages.forEach((name, i) => {
      const x = 400 + i * 300;
      plaqueObstacleImage(this, 3, size, tile, i as 0 | 1 | 2).setPosition(x, obY);
      this.ch2Label(x, obY - 64, name);
    });
    this.ch2Label(W / 2, obY + 66, 'на зубе строить нельзя, луч и свет через него не проходят; налёт закрывает 2–3 клетки, башни разбивают его за 60 ударов — клетки открываются', 12, '#9fb4d8');

    // значки условий уровней 3 и 4: в бою — без текста; на экране выбора уровня — со строкой (тексты — из плана, в игру после «да»)
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(170, cy - 56, 'в бою (значок без текста)');
    conditionIconImage(this, 'sweet', 22).setPosition(120, cy + 4);
    conditionIconImage(this, 'nosell', 22).setPosition(220, cy + 4);
    this.ch2Label(760, cy - 56, 'экран выбора уровня (значок и строка)');
    const rows: [number, 'sweet' | 'nosell', string][] = [
      [cy - 14, 'sweet', 'Уровень 3 · «Сладкое»: бактерии быстрее на 10 %, награда +20 %'],
      [cy + 38, 'nosell', 'Уровень 4 · «Без продажи»: башни нельзя продать'],
    ];
    for (const [y, id, text] of rows) {
      conditionIconImage(this, id, 20).setPosition(470, y);
      this.add.text(500, y, text, { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    }
  }

  /**
   * Плотная поздняя сцена главы 2 (`?qa&artsheet=c2s`): две дорожки, клетки с зубами и налётом, башни V–VIII, толпа нынешних видов вместе с Плёнкой, плёнкой на дорожке,
   * мини-боссами Зубной камень и Тень и боссом Кариес — читаются ли новые рисунки в толпе (как снимок «плотной поздней сцены» для листа; в бой — после «да»).
   */
  private chapter2Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    // клетки ткани (ряды дорожек — без клеток)
    const g = this.add.graphics();
    for (let c = 0; c < Math.ceil(W / tile); c++) {
      for (let r = 0; r < Math.ceil(H / tile); r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    // препятствия (масштаб сцены 0,8 — как клетки)
    const k = 0.8;
    for (const [c, r] of [[3, 2], [10, 5], [16, 9]]) toothImage(this, CONFIG.map.tile - 6).setPosition(...at(c, r)).setScale(k);
    plaqueObstacleImage(this, 3, CONFIG.map.tile - 6, CONFIG.map.tile, 0).setPosition(...at(7, 2)).setScale(k);
    plaqueObstacleImage(this, 3, CONFIG.map.tile - 6, CONFIG.map.tile, 1).setPosition(...at(4, 9)).setScale(k);
    // башни у дорожек
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [18, 8, 'pill', 6],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    // плёнка на дорожках
    filmPatchImage(this, 150, 66).setPosition(330, laneY[0]).setScale(0.8);
    filmPatchImage(this, 150, 66).setPosition(860, laneY[0]).setScale(0.8);
    filmPatchImage(this, 210, 82, true).setPosition(560, laneY[1]).setScale(0.8);
    // толпа
    let seed = 3;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'coccus', 'rod', 'swarm', 'swarm', 'swarm', 'armored', 'runner', 'stealth', 'stealth', 'coccus', 'swarm', 'splitter', 'healer', 'stealth', 'coccus', 'swarm', 'rod'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod' || kind === 'runner') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[300, laneY[0] - 8], [370, laneY[0] + 12], [880, laneY[0]], [640, laneY[1] + 10], [200, laneY[1]]]) ch2BodyImage(this, 'film', FILM_RADIUS).setPosition(x, y).setScale(0.8);
    const plaque = this.add.container(520, laneY[1]);
    plaque.add(ch2BodyImage(this, 'tartar', FILM_RADIUS * CONFIG.bossRules.scale));
    plaque.add(ringImage(this, 0, 0, FILM_RADIUS * CONFIG.bossRules.scale + 10, 6, 0xe8dc8a, 0.95));
    plaque.setScale(0.8);
    const shadow = this.add.container(1040, laneY[0]);
    this.shadowBoss(shadow);
    shadow.setScale(0.8);
    const caries = this.add.container(1100, laneY[1]);
    caries.add(ch2BodyImage(this, 'caries', FILM_RADIUS * CONFIG.bossRules.scale));
    caries.add(ringImage(this, 0, 0, FILM_RADIUS * CONFIG.bossRules.scale + 10, 6, CH2_COLORS.cariesRing, 0.95));
    caries.setScale(0.8);
    conditionIconImage(this, 'sweet', 22).setPosition(W - 40, 36);
  }
  /** Босс главы 3 для листа: тело ×`bossRules.scale` и кольцо цвета босса — как в бою (Bacterium: кольцо `boss.color`). */
  private ch3Boss(x: number, y: number, which: Exclude<Ch3Body, 'spitter'>, fit: number): Phaser.GameObjects.Container {
    const spec = CONFIG.bosses[which];
    const r = CONFIG.types[spec.base].radius * CONFIG.bossRules.scale;
    const holder = this.add.container(x, y);
    holder.add(ch3BodyImage(this, which, r));
    holder.add(ringImage(this, 0, 0, r + 10, 6, spec.color, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /**
   * Лист главы 3 «Ухо» (`?qa&artsheet=c3`; план `docs/levels30-enemies-plan-2026-10-26.md`, п. 7; состав — `docs/chapter3-build-2026-12-05.md`):
   * вид «Плевун» (полная прочность и 1 HP), плевок и башня под слизью; мини-боссы «Живучий» и «Мортира», босс «Отит»; хрящ, пробка (целая, треть и две трети разбиты; с капсулой ДНК и без)
   * и закрытые пробкой клетки; значки условий уровней 5 и 6. Без глаз и черт лица.
   */
  private chapter3Page(): void {
    this.facesHeader('ГЛАВА 3 «УХО»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Плевун
    this.ch2Label(cellW / 2, rowY - 108, 'Плевун (новый вид)');
    ch3BodyImage(this, 'spitter', SPITTER_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch3BodyImage(this, 'spitter', SPITTER_RADIUS, SPITTER_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полная', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. плевок и башня под слизью
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Плевок и башня под слизью');
    spitBlobImage(this, 9).setPosition(c2 - 70, rowY - 30);
    spitBlobImage(this, 9).setPosition(c2 - 40, rowY - 10);
    const tw = this.add.container(c2 + 40, rowY + 10);
    createTowerArtSample(this, tw, 'pill', 3, false, false);
    tw.add(slimeMarkImage(this, 30));
    this.ch2Label(c2, rowY + 96, 'видит ближе на 30 %, 4 с', 12, '#9fb4d8');
    // 3–5. мини-боссы и босс
    const fit = (which: Exclude<Ch3Body, 'spitter'>): number => Math.min(1, 92 / (CONFIG.types[CONFIG.bosses[which].base].radius * CONFIG.bossRules.scale * 1.3 + 10));
    this.ch3Boss(cellW * 2.5, rowY + 10, 'hardy', fit('hardy'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Живучий (мини-босс Регенерирующей)');
    this.ch3Boss(cellW * 3.5, rowY + 10, 'mortar', fit('mortar'));
    this.ch2Label(cellW * 3.5, rowY - 108, 'Мортира (мини-босс Плевуна)');
    this.ch3Boss(cellW * 4.5, rowY + 10, 'otitis', fit('otitis'));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Отит (босс главы 3)');

    // препятствия: хрящ, пробка (3 стадии, с капсулой и без), закрытые пробкой клетки
    const tile = CONFIG.map.tile;
    const size = tile - 6;
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    this.ch2Label(110, obY - 64, 'Хрящ (непроходимый)');
    cartilageImage(this, size).setPosition(70, obY);
    cartilageImage(this, size).setPosition(70 + tile, obY);
    const stages = ['Пробка с капсулой: целая', 'треть разбита', 'две трети разбиты'] as const;
    stages.forEach((name, i) => {
      const x = 330 + i * 190;
      this.laneStrip(x, obY, 150);
      plugImage(this, CONFIG.map.pathWidth * 1.55, i as 0 | 1 | 2, true).setPosition(x, obY);
      this.ch2Label(x, obY - 64, name);
    });
    this.laneStrip(950, obY, 150);
    plugImage(this, CONFIG.map.pathWidth * 1.55, 0, false).setPosition(950, obY);
    this.ch2Label(950, obY - 64, 'Пробка без капсулы');
    this.ch2Label(1140, obY - 64, 'Клетки за пробкой');
    lockedCellImage(this, size).setPosition(1100, obY);
    lockedCellImage(this, size).setPosition(1100 + tile, obY);
    this.ch2Label(W / 2, obY + 76, 'на хряще строить нельзя; пробка закрывает короткую ветку прохода, башни разбивают её за 100 ударов — ветка и клетки за ней открываются, капсула даёт ДНК', 12, '#9fb4d8');

    // значки условий уровней 5 и 6
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(170, cy - 56, 'в бою (значок без текста)');
    conditionIconImage(this, 'congestion', 22).setPosition(120, cy + 4);
    conditionIconImage(this, 'reserve', 22).setPosition(220, cy + 4);
    this.ch2Label(760, cy - 56, 'экран выбора уровня (значок и строка)');
    const rows: [number, 'congestion' | 'reserve', string][] = [
      [cy - 14, 'congestion', `Уровень 5 · ${t('condCongestion', { range: Math.round((1 - CONFIG.conditions.congestion.rangeMul) * 100), reward: Math.round((CONFIG.conditions.congestion.rewardMul - 1) * 100) })}`],
      [cy + 38, 'reserve', `Уровень 6 · ${t('condReserve', { n: CONFIG.conditions.reserve.maxTowers })}`],
    ];
    for (const [y, id, text] of rows) {
      conditionIconImage(this, id, 20).setPosition(470, y);
      this.add.text(500, y, text, { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    }
  }

  /**
   * Плотная поздняя сцена главы 3 (`?qa&artsheet=c3s`): две дорожки, хрящ и пробка, башни V–VIII (две под слизью), плевки в полёте, толпа видов вместе с Плевуном,
   * мини-боссы Живучий и Мортира и босс Отит — читаются ли новые рисунки в толпе.
   */
  private chapter3Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    for (let c = 0; c < Math.ceil(W / tile); c++) {
      for (let r = 0; r < Math.ceil(H / tile); r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    const k = 0.8;
    for (const [c, r] of [[3, 2], [10, 5], [16, 9]]) cartilageImage(this, CONFIG.map.tile - 6).setPosition(...at(c, r)).setScale(k);
    plugImage(this, CONFIG.map.pathWidth * 1.55, 1, true).setPosition(at(15, 3)[0], laneY[0]).setScale(k);
    for (const [c, r] of [[14, 2], [15, 2], [16, 2]]) lockedCellImage(this, CONFIG.map.tile - 6).setPosition(...at(c, r)).setScale(k);
    const towers: [number, number, TowerId, number, boolean][] = [
      [1, 2, 'pill', 6, false], [12, 2, 'lamp', 5, true], [5, 4, 'syringe', 5, false], [14, 4, 'fizz', 7, false], [2, 6, 'ampule', 4, true], [6, 6, 'pill', 8, false], [11, 8, 'syrup', 5, false], [18, 8, 'pill', 6, false],
    ];
    for (const [c, r, id, lv, slimed] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      if (slimed) holder.add(slimeMarkImage(this, 30));
      holder.setScale(0.8);
    }
    spitBlobImage(this, 9).setPosition(...at(12, 3)).setScale(k);
    spitBlobImage(this, 9).setPosition(at(2, 6)[0] + 40, laneY[1] - 30).setScale(k);
    let seed = 5;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'regen', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'regen', 'coccus', 'swarm', 'splitter', 'healer', 'stealth', 'coccus', 'regen', 'rod'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[260, laneY[0] - 8], [420, laneY[1] + 12], [780, laneY[0]], [690, laneY[1] + 6], [180, laneY[1]]]) ch3BodyImage(this, 'spitter', SPITTER_RADIUS).setPosition(x, y).setScale(0.8);
    this.ch3Boss(520, laneY[1], 'hardy', 0.8);
    this.ch3Boss(980, laneY[0], 'mortar', 0.8);
    this.ch3Boss(1120, laneY[1], 'otitis', 0.8);
    conditionIconImage(this, 'congestion', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 4 для листа: тело ×`bossRules.scale` (Генерал — от Командира, Казначей и Нарыв — от Воришки) и кольцо цвета босса — как в бою. */
  private ch4Boss(x: number, y: number, which: Exclude<Ch4Body, 'thief'>, fit: number): Phaser.GameObjects.Container {
    const base = which === 'general' ? CONFIG.types.commander.radius : THIEF_RADIUS;
    const r = base * CONFIG.bossRules.scale * (which === 'abscess' ? 1.25 : 1);
    const ring = which === 'general' ? CH4_COLORS.generalRing : which === 'treasurer' ? CH4_COLORS.treasurerRing : CH4_COLORS.abscessRing;
    const holder = this.add.container(x, y);
    holder.add(ch4BodyImage(this, which, r));
    holder.add(ringImage(this, 0, 0, r + 10, 6, ring, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 4 на листе (до масштаба). */
  private ch4BossRadius(which: Exclude<Ch4Body, 'thief'>): number {
    const base = which === 'general' ? CONFIG.types.commander.radius : THIEF_RADIUS;
    return base * CONFIG.bossRules.scale * (which === 'abscess' ? 1.25 : 1);
  }

  /**
   * Лист главы 4 «Кожа» (`?qa&artsheet=c4`; состав — `docs/chapter4-build-2026-12-09.md`): вид «Воришка» (полная прочность и 1 HP) и кража монет;
   * мини-боссы «Генерал» (Командир) и «Казначей» (Воришка), босс «Нарыв»; рубец; зона «темнота» с башней и её дальностью; условия уровней 7 и 8. Без глаз и черт лица.
   */
  private chapter4Page(): void {
    this.facesHeader('ГЛАВА 4 «КОЖА»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Воришка
    this.ch2Label(cellW / 2, rowY - 108, 'Воришка (новый вид)');
    ch4BodyImage(this, 'thief', THIEF_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch4BodyImage(this, 'thief', THIEF_RADIUS, THIEF_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полная', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. кража у выхода
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Дошла до выхода: уносит монеты');
    this.laneStrip(c2, rowY, cellW - 30);
    ch4BodyImage(this, 'thief', THIEF_RADIUS).setPosition(c2 - 30, rowY);
    stolenCoinImage(this, 9).setPosition(c2 - 30, rowY - 44);
    stolenCoinImage(this, 9).setPosition(c2 - 10, rowY - 60);
    stolenCoinImage(this, 9).setPosition(c2 + 12, rowY - 46);
    this.ch2Label(c2, rowY + 96, '−20 % монет вместо жизни', 12, '#9fb4d8');
    // 3–5. мини-боссы и босс
    const fit = (which: Exclude<Ch4Body, 'thief'>): number => Math.min(1, 92 / (this.ch4BossRadius(which) * 1.5 + 10));
    this.ch4Boss(cellW * 2.5, rowY + 10, 'general', fit('general'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Генерал (мини-босс Командира)');
    this.ch4Boss(cellW * 3.5, rowY + 10, 'treasurer', fit('treasurer'));
    this.ch2Label(cellW * 3.5, rowY - 108, 'Казначей (мини-босс Воришки)');
    this.ch4Boss(cellW * 4.5, rowY + 10, 'abscess', fit('abscess'));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Нарыв (босс главы 4)');

    // препятствия: рубец; зона «темнота» с башней и её дальностью
    const tile = CONFIG.map.tile;
    const size = tile - 6;
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    this.ch2Label(130, obY - 64, 'Рубец (непроходимый)');
    scarImage(this, size).setPosition(80, obY);
    scarImage(this, size).setPosition(80 + tile, obY);
    this.ch2Label(640, obY - 64, 'Зона «темнота»: башни видят на 30 % ближе');
    const g = this.add.graphics();
    for (let c = 0; c < 9; c++) {
      const x = 380 + c * tile;
      g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, obY - size / 2, size, size, 10);
      g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, obY - size / 2, size, size, 10);
    }
    for (let c = 4; c < 9; c++) darknessTileImage(this, tile).setPosition(380 + c * tile, obY);
    const light = this.add.container(380 + tile, obY);
    createTowerArtSample(this, light, 'pill', 3, false, false);
    const dark = this.add.container(380 + 6 * tile, obY);
    createTowerArtSample(this, dark, 'pill', 3, false, false);
    const range = CONFIG.towers.pill.range;
    this.add.circle(380 + tile, obY, range * 0.35, 0xffffff, 0).setStrokeStyle(2, 0xbfe4ff, 0.7);
    this.add.circle(380 + 6 * tile, obY, range * 0.35 * 0.7, 0xffffff, 0).setStrokeStyle(2, 0xbfe4ff, 0.7);
    this.ch2Label(W / 2, obY + 76, 'на рубце строить нельзя; в темноте круг дальности башни меньше (на листе — в треть масштаба)', 12, '#9fb4d8');

    // условия уровней 7 и 8 (значки — со следующей пачкой, строки — по контент-плану, п. 5)
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (строка условия)');
    this.add.text(220, cy - 14, 'Уровень 7 · «Отёк»: постройка дороже на 20 %, награда +25 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    this.add.text(220, cy + 38, 'Уровень 8 · «Корка»: броня бактерий ×1,5, стартовые монеты +100', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 4 (`?qa&artsheet=c4s`): две дорожки, рубцы, зона темноты на правой трети, башни V–VIII, толпа видов вместе с Воришками и Командиром,
   * мини-боссы Генерал и Казначей и босс Нарыв — читаются ли новые рисунки в толпе и в темноте.
   */
  private chapter4Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    const k = 0.8;
    for (const [c, r] of [[3, 2], [9, 5], [7, 8]]) scarImage(this, CONFIG.map.tile - 6).setPosition(...at(c, r)).setScale(k);
    const darkFrom = Math.floor(cols * 0.66);
    for (let c = darkFrom; c < cols; c++) for (let r = 0; r < rows; r++) darknessTileImage(this, tile).setPosition(...at(c, r));
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [18, 8, 'pill', 6], [20, 4, 'antibiotic', 5],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'commander', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'regen', 'coccus', 'swarm', 'splitter', 'healer', 'commander', 'coccus', 'spitter', 'rod'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[240, laneY[0] - 8], [440, laneY[1] + 12], [800, laneY[0]], [930, laneY[1] + 6], [1180, laneY[0] + 4]]) ch4BodyImage(this, 'thief', THIEF_RADIUS).setPosition(x, y).setScale(0.8);
    this.ch4Boss(540, laneY[1], 'general', 0.8);
    this.ch4Boss(1000, laneY[0], 'treasurer', 0.8);
    this.ch4Boss(1120, laneY[1], 'abscess', 0.8);
  }

  /** Босс главы 5 для листа: тело ×`bossRules.scale` от Носителя (Каверна — от Матки, крупнее в 1,25 раза) и кольцо цвета босса — как в бою. */
  private ch5Boss(x: number, y: number, which: Exclude<Ch5Body, 'carrier'>, fit: number): Phaser.GameObjects.Container {
    const r = this.ch5BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch5BodyImage(this, which, r));
    holder.add(ringImage(this, 0, 0, r + 10, 6, which === 'chest' ? CH5_COLORS.chestRing : CH5_COLORS.cavityRing, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 5 на листе (до масштаба). */
  private ch5BossRadius(which: Exclude<Ch5Body, 'carrier'>): number {
    return which === 'chest' ? CARRIER_RADIUS * CONFIG.bossRules.scale : CONFIG.types.brood.radius * CONFIG.bossRules.scale * 1.25;
  }

  /**
   * Лист главы 5 «Лёгкие» (`?qa&artsheet=c5`; состав — `docs/chapter5-build-2026-12-13.md`): вид «Носитель» (полная прочность и 1 HP) и капсула ДНК от убитого;
   * мини-босс «Сундук» (Носитель), босс «Каверна» (с капсулой — фаза неуязвимости); зона «течение» на дорожке; значки условий уровней 9 и 10. Без глаз и черт лица.
   */
  private chapter5Page(): void {
    this.facesHeader('ГЛАВА 5 «ЛЁГКИЕ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Носитель
    this.ch2Label(cellW / 2, rowY - 108, 'Носитель (новый вид)');
    ch5BodyImage(this, 'carrier', CARRIER_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch5BodyImage(this, 'carrier', CARRIER_RADIUS, CARRIER_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полная', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. убит — капсула ДНК
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Убит: остаётся капсула ДНК');
    this.laneStrip(c2, rowY, cellW - 30);
    dnaDropImage(this, 30).setPosition(c2, rowY);
    this.ch2Label(c2, rowY + 96, 'жизни не отнимает; ушёл — ничего', 12, '#9fb4d8');
    // 3. Сундук
    const fit = (which: Exclude<Ch5Body, 'carrier'>): number => Math.min(1, 92 / (this.ch5BossRadius(which) * 1.4 + 10));
    this.ch5Boss(cellW * 2.5, rowY + 10, 'chest', fit('chest'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Сундук (мини-босс Носителя)');
    this.ch2Label(cellW * 2.5, rowY + 96, 'капсула втрое больше', 12, '#9fb4d8');
    // 4. Каверна
    this.ch5Boss(cellW * 3.5, rowY + 10, 'cavity', fit('cavity'));
    this.ch2Label(cellW * 3.5, rowY - 108, 'Каверна (босс главы 5)');
    // 5. Каверна в капсуле (фаза 2: неуязвима 3 с) — как капсула Матки роя
    const cap = this.ch5Boss(cellW * 4.5, rowY + 10, 'cavity', fit('cavity'));
    cap.add(this.add.circle(0, 0, this.ch5BossRadius('cavity') + 18, 0x9fdcff, 0.4).setStrokeStyle(5, 0xe6f6ff, 0.95));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Каверна в капсуле (неуязвима)');

    // зона «течение» на дорожке
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    this.ch2Label(W / 2, obY - 64, 'Зона «течение»: на участке дорожки бактерии быстрее ×1,3 (стрелки — к организму)');
    const tile = CONFIG.map.tile;
    this.laneStrip(W / 2, obY, W - 120);
    for (let c = 0; c < 6; c++) flowTileImage(this, tile).setPosition(W / 2 - 2.5 * tile + c * tile, obY);
    for (const [x, kind] of [[W / 2 - 3.2 * tile, 'coccus'], [W / 2 - 1.2 * tile, 'rod'], [W / 2 + 0.9 * tile, 'swarm'], [W / 2 + 3.5 * tile, 'brood']] as [number, BacteriumKind][]) {
      const b = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, obY);
      if (kind === 'rod') b.setRotation(Math.PI / 2);
    }
    ch5BodyImage(this, 'carrier', CARRIER_RADIUS).setPosition(W / 2 + 2.2 * tile, obY);

    // условия уровней 9 и 10
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'sneeze', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 9 · «Чих»: раз в 20 с бактерий сдувает вперёд', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'breath', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 10 · «Глубокий вдох»: каждая 10-я волна вдвое больше, монет вдвое больше', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 5 (`?qa&artsheet=c5s`): две дорожки, зоны течения, башни V–VIII, толпа видов с Матками и Носителями,
   * мини-босс Сундук и босс Каверна — читаются ли новые рисунки в толпе.
   */
  private chapter5Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (const [c0, r] of [[4, 3], [13, 7]]) for (let c = c0; c < c0 + 5; c++) flowTileImage(this, tile).setPosition(...at(c, r));
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [18, 8, 'pill', 6], [20, 4, 'antibiotic', 5],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 11;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'brood', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'regen', 'coccus', 'swarm', 'splitter', 'brood', 'commander', 'coccus', 'spitter', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[300, laneY[0] - 6], [760, laneY[1] + 10], [1180, laneY[0] + 4]]) ch5BodyImage(this, 'carrier', CARRIER_RADIUS).setPosition(x, y).setScale(0.8);
    dnaDropImage(this, 24).setPosition(620, laneY[0] + 4);
    this.ch5Boss(520, laneY[1], 'chest', 0.8);
    this.ch5Boss(1060, laneY[1], 'cavity', 0.8);
    conditionIconImage(this, 'sneeze', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 6 для листа: тело ×`bossRules.scale` от вида (Бульдозер — Таран, Ядовитое облако — Токсин; Кислотник — от Токсина, крупнее в 1,25 раза) и кольцо цвета босса. */
  private ch6Boss(x: number, y: number, which: Exclude<Ch6Body, 'ram'>, fit: number): Phaser.GameObjects.Container {
    const r = this.ch6BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch6BodyImage(this, which, r));
    const ring = which === 'bulldozer' ? CH6_COLORS.bulldozerRing : which === 'toxicCloud' ? CH6_COLORS.toxicCloudRing : CH6_COLORS.acidifierRing;
    holder.add(ringImage(this, 0, 0, r + 10, 6, ring, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 6 на листе (до масштаба). */
  private ch6BossRadius(which: Exclude<Ch6Body, 'ram'>): number {
    if (which === 'bulldozer') return RAM_RADIUS * CONFIG.bossRules.scale;
    const base = CONFIG.types.toxin.radius * CONFIG.bossRules.scale;
    return which === 'toxicCloud' ? base : base * 1.25;
  }

  /** Лужа сиропа для листа (как в бою: карамельное пятно с пузырьками); alpha — бледнее, когда стёрта. */
  private sheetPuddle(x: number, y: number, r: number, alpha: number): void {
    const g = this.add.graphics({ x, y });
    g.fillStyle(COLORS.puddle, 0.42 * alpha).fillCircle(0, 0, r);
    g.fillStyle(0xd9902f, 0.24 * alpha).fillCircle(-r * 0.15, -r * 0.1, r * 0.7);
    g.lineStyle(3, 0xb8782a, 0.95 * alpha).strokeCircle(0, 0, r);
  }

  /**
   * Лист главы 6 «Желудок» (`?qa&artsheet=c6`; состав — `docs/chapter6-build-2026-12-15.md`): вид «Таран» (полная прочность и 1 HP) и стёртая им лужа;
   * мини-боссы «Бульдозер» и «Ядовитое облако», босс «Кислотник»; зона «кислота» и пищевой комок над башней; значки условий уровней 11 и 12. Без глаз и черт лица.
   */
  private chapter6Page(): void {
    this.facesHeader('ГЛАВА 6 «ЖЕЛУДОК»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Таран
    this.ch2Label(cellW / 2, rowY - 108, 'Таран (новый вид)');
    ch6BodyImage(this, 'ram', RAM_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch6BodyImage(this, 'ram', RAM_RADIUS, RAM_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полная', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. Таран стирает лужу
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Таран прошёл — лужа стёрта');
    this.laneStrip(c2, rowY, cellW - 30);
    this.sheetPuddle(c2 - 62, rowY, 40, 1);
    this.sheetPuddle(c2 + 52, rowY, 40, 0.25);
    ch6BodyImage(this, 'ram', RAM_RADIUS).setPosition(c2, rowY);
    this.ch2Label(c2, rowY + 96, 'и рвёт Пластырь; Холод держит', 12, '#9fb4d8');
    // 3–5. Бульдозер, Ядовитое облако, Кислотник
    const fit = (which: Exclude<Ch6Body, 'ram'>): number => Math.min(1, 92 / (this.ch6BossRadius(which) * 1.4 + 10));
    this.ch6Boss(cellW * 2.5, rowY + 10, 'bulldozer', fit('bulldozer'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Бульдозер (мини-босс Тарана)');
    this.ch2Label(cellW * 2.5, rowY + 96, 'стирает лужи в 100 px', 12, '#9fb4d8');
    this.ch6Boss(cellW * 3.5 - 14, rowY + 10, 'toxicCloud', fit('toxicCloud'));
    this.ch2Label(cellW * 3.5, rowY - 108, 'Ядовитое облако (мини-босс Токсина)');
    this.ch2Label(cellW * 3.5, rowY + 96, 'облако на ходу раз в 6 с', 12, '#9fb4d8');
    this.ch6Boss(cellW * 4.5, rowY + 10, 'acidifier', fit('acidifier'));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Кислотник (босс главы 6)');

    // препятствия: зона «кислота» и пищевой комок
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    this.ch2Label(W * 0.3, obY - 64, 'Зона «кислота»: бактерии медленнее ×0,8, лужи вдвое короче');
    const tile = CONFIG.map.tile;
    const ax = W * 0.3;
    this.laneStrip(ax, obY, W * 0.55);
    for (let c = 0; c < 4; c++) acidTileImage(this, tile).setPosition(ax - 1.5 * tile + c * tile, obY);
    for (const [x, kind] of [[ax - 2.6 * tile, 'coccus'], [ax - 0.6 * tile, 'toxin'], [ax + 1.2 * tile, 'rod'], [ax + 3.2 * tile, 'swarm']] as [number, BacteriumKind][]) {
      const b = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, obY);
      if (kind === 'rod') b.setRotation(Math.PI / 2);
    }
    ch6BodyImage(this, 'ram', RAM_RADIUS).setPosition(ax + 0.4 * tile, obY);
    this.ch2Label(W * 0.8, obY - 64, 'Пищевой комок: заслоняет выстрелы 3 с');
    const bx = W * 0.8;
    const holder = this.add.container(bx - 40, obY + 10);
    createTowerArtSample(this, holder, 'pill', 3, false, false);
    bolusImage(this, 62).setPosition(bx - 20, obY + 4);
    this.ch2Label(bx, obY + 82, 'постройку и тапы не загораживает', 12, '#9fb4d8');

    // условия уровней 11 и 12
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'acidic', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 11 · «Кислая среда»: лужи вдвое короче', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'hunger', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 12 · «Голод»: награда −20 %, стартовые монеты +200', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 6 (`?qa&artsheet=c6s`): две дорожки, зоны кислоты, лужи, башни V–VIII, толпа видов с Токсинами и Таранами,
   * пищевой комок над башнями, мини-боссы Бульдозер и Ядовитое облако, босс Кислотник — читаются ли новые рисунки в толпе.
   */
  private chapter6Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (const [c0, r] of [[6, 3], [15, 7]]) for (let c = c0; c < c0 + 4; c++) acidTileImage(this, tile).setPosition(...at(c, r));
    this.sheetPuddle(...at(3, 3), 30, 1);
    this.sheetPuddle(...at(10, 7), 30, 1);
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [18, 8, 'pill', 6], [20, 4, 'antibiotic', 5],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    bolusImage(this, 54).setPosition(...at(14, 5));
    let seed = 13;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'toxin', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'toxin', 'coccus', 'swarm', 'splitter', 'brood', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[300, laneY[0] - 6], [760, laneY[1] + 10], [1180, laneY[0] + 4]]) ch6BodyImage(this, 'ram', RAM_RADIUS).setPosition(x, y).setScale(0.8);
    this.ch6Boss(470, laneY[1], 'bulldozer', 0.8);
    this.ch6Boss(880, laneY[0], 'toxicCloud', 0.8);
    this.ch6Boss(1090, laneY[1], 'acidifier', 0.8);
    conditionIconImage(this, 'acidic', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 7 для листа: Ком — Сливающаяся ×`bossRules.scale`, Обжора — Поглотитель ×`bossRules.scale`, Слиток — от Сливающейся, крупнее в 1,25 раза; кольцо цвета босса. */
  private ch7Boss(x: number, y: number, which: 'lump' | 'glutton' | 'ingot', fit: number): Phaser.GameObjects.Container {
    const r = this.ch7BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch7BodyImage(this, which, r));
    const ring = which === 'lump' ? CH7_COLORS.lumpRing : which === 'glutton' ? CH7_COLORS.gluttonRing : CH7_COLORS.ingotRing;
    holder.add(ringImage(this, 0, 0, r + 10, 6, ring, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 7 на листе (до масштаба). */
  private ch7BossRadius(which: 'lump' | 'glutton' | 'ingot'): number {
    if (which === 'glutton') return CONFIG.types.phago.radius * CONFIG.bossRules.scale;
    const base = MERGER_RADIUS * CONFIG.bossRules.scale;
    return which === 'lump' ? base : base * 1.25;
  }

  /**
   * Лист главы 7 «Кишечник» (`?qa&artsheet=c7`; состав — `docs/chapter7-build-2026-12-16.md`): вид «Сливающаяся» (одна, слитая из двух и из трёх, 1 HP);
   * мини-боссы «Ком» и «Обжора», босс «Слиток»; ворсинки и налёт на дорожке; значки условий уровней 13 и 14. Без глаз и черт лица.
   */
  private chapter7Page(): void {
    this.facesHeader('ГЛАВА 7 «КИШЕЧНИК»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Сливающаяся: одна и 1 HP
    this.ch2Label(cellW / 2, rowY - 108, 'Сливающаяся (новый вид)');
    ch7BodyImage(this, 'merger', MERGER_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch7BodyImage(this, 'merger', MERGER_RADIUS, MERGER_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полная', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. слитые из двух и трёх
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Слились: из двух и из трёх');
    ch7BodyImage(this, 'merger2', MERGER_RADIUS * mergedScale(2)).setPosition(c2 - 52, rowY);
    ch7BodyImage(this, 'merger3', MERGER_RADIUS * mergedScale(3)).setPosition(c2 + 50, rowY);
    this.ch2Label(c2, rowY + 96, 'прочность — сумма, не больше трёх', 12, '#9fb4d8');
    // 3–5. Ком, Обжора, Слиток
    const fit = (which: 'lump' | 'glutton' | 'ingot'): number => Math.min(1, 92 / (this.ch7BossRadius(which) * 1.3 + 10));
    this.ch7Boss(cellW * 2.5, rowY + 10, 'lump', fit('lump'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Ком (мини-босс Сливающейся)');
    this.ch2Label(cellW * 2.5, rowY + 96, 'вбирает бактерий, которых касается', 12, '#9fb4d8');
    this.ch7Boss(cellW * 3.5, rowY + 10, 'glutton', fit('glutton'));
    this.ch2Label(cellW * 3.5, rowY - 108, 'Обжора (мини-босс Поглотителя)');
    this.ch2Label(cellW * 3.5, rowY + 96, 'поглощает каждый второй удар', 12, '#9fb4d8');
    this.ch7Boss(cellW * 4.5, rowY + 10, 'ingot', fit('ingot'));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Слиток (босс главы 7)');

    // препятствия: ворсинки и налёт
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.22, obY - 64, 'Ворсинки: строить нельзя, луч и свет не проходят');
    for (let c = 0; c < 3; c++) villiImage(this, tile).setPosition(W * 0.22 - tile + c * tile, obY + 6);
    this.ch2Label(W * 0.68, obY - 64, 'Налёт (как в главе 2): башни разбивают за 60 ударов');
    const ax = W * 0.64;
    this.laneStrip(ax, obY + 6, W * 0.4);
    for (const [x, kind] of [[ax - 2.4 * tile, 'coccus'], [ax - 0.2 * tile, 'phago'], [ax + 2.2 * tile, 'swarm']] as [number, BacteriumKind][]) {
      bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, obY + 6);
    }
    ch7BodyImage(this, 'merger', MERGER_RADIUS).setPosition(ax - 1.4 * tile, obY + 6);
    ch7BodyImage(this, 'merger', MERGER_RADIUS).setPosition(ax - 1.4 * tile + 40, obY + 6);
    ch7BodyImage(this, 'merger2', MERGER_RADIUS * mergedScale(2)).setPosition(ax + 1.2 * tile, obY + 6);
    plaqueObstacleImage(this, 1, tile - 8, tile, 1).setPosition(W * 0.92, obY + 6);
    this.ch2Label(ax, obY + 82, 'две встретились — одна крупная', 12, '#9fb4d8');

    // условия уровней 13 и 14
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'flora', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 13 · «Флора»: прочность бактерий +15 %, Пробиотик приносит вдвое больше', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'peristalsis', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 14 · «Перистальтика»: бактерии быстрее на 15 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 7 (`?qa&artsheet=c7s`): две дорожки, ворсинки, башни V–VIII, толпа видов со Сливающимися (одиночными и слитыми) и Поглотителями,
   * мини-боссы Ком и Обжора, босс Слиток — читаются ли новые рисунки в толпе.
   */
  private chapter7Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const villi = new Set(['4,1', '5,1', '9,5', '10,5', '17,9', '18,9', '22,5']);
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r) || villi.has(`${c},${r}`)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (const key of villi) {
      const [c, r] = key.split(',').map(Number);
      villiImage(this, tile).setPosition(...at(c, r));
    }
    this.sheetPuddle(...at(3, 3), 30, 1);
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [20, 4, 'antibiotic', 5], [16, 2, 'probiotic', 4],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 17;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'phago', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'phago', 'coccus', 'swarm', 'splitter', 'toxin', 'commander', 'coccus', 'phago', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    ch7BodyImage(this, 'merger', MERGER_RADIUS).setPosition(250, laneY[0] - 4).setScale(0.8);
    ch7BodyImage(this, 'merger2', MERGER_RADIUS * mergedScale(2)).setPosition(700, laneY[1] + 8).setScale(0.8);
    ch7BodyImage(this, 'merger3', MERGER_RADIUS * mergedScale(3)).setPosition(1170, laneY[0] + 4).setScale(0.8);
    this.ch7Boss(470, laneY[1], 'lump', 0.8);
    this.ch7Boss(880, laneY[0], 'glutton', 0.8);
    this.ch7Boss(1060, laneY[1], 'ingot', 0.8);
    conditionIconImage(this, 'peristalsis', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 8 для листа: Фугас — Подрывник ×`bossRules.scale`, Пиявка — Паразит ×`bossRules.scale`, Присосок — от Паразита, крупнее в 1,25 раза; кольцо цвета босса. */
  private ch8Boss(x: number, y: number, which: 'fougasse' | 'leech' | 'sucker', fit: number): Phaser.GameObjects.Container {
    const r = this.ch8BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch8BodyImage(this, which, r));
    const ring = which === 'fougasse' ? CH8_COLORS.fougasseRing : which === 'leech' ? CH8_COLORS.leechRing : CH8_COLORS.suckerRing;
    holder.add(ringImage(this, 0, 0, r + 10, 6, ring, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 8 на листе (до масштаба). */
  private ch8BossRadius(which: 'fougasse' | 'leech' | 'sucker'): number {
    if (which === 'fougasse') return POPPER_RADIUS * CONFIG.bossRules.scale;
    const base = CONFIG.types.parasite.radius * CONFIG.bossRules.scale;
    return which === 'leech' ? base : base * 1.25;
  }

  /**
   * Лист главы 8 «Мочевой пузырь» (`?qa&artsheet=c8`; состав — `docs/chapter8-build-2026-12-17.md`): вид «Подрывник» (полный, 1 HP, толчок при гибели);
   * мини-боссы «Фугас» и «Пиявка», босс «Присосок»; камень (целый, в трещинах, почти разбит) и течение; значки условий уровней 15 и 16. Без глаз и черт лица.
   */
  private chapter8Page(): void {
    this.facesHeader('ГЛАВА 8 «МОЧЕВОЙ ПУЗЫРЬ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Подрывник: полный и 1 HP
    this.ch2Label(cellW / 2, rowY - 108, 'Подрывник (новый вид)');
    ch8BodyImage(this, 'popper', POPPER_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch8BodyImage(this, 'popper', POPPER_RADIUS, POPPER_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полный', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. толчок при гибели
    const c2 = cellW * 1.5;
    this.ch2Label(c2, rowY - 108, 'Гибель: толкает соседей вперёд');
    blastRingImage(this, 70).setPosition(c2, rowY);
    for (const [dx, dy, kind] of [[-62, -18, 'coccus'], [58, 10, 'rod'], [6, 54, 'swarm']] as [number, number, BacteriumKind][]) {
      const b = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(c2 + dx, rowY + dy).setScale(0.7);
      if (kind === 'rod') b.setRotation(Math.PI / 2);
    }
    this.add.text(c2 + 82, rowY - 30, '→', { fontFamily: 'Arial', fontSize: '28px', color: '#ffd27a' }).setOrigin(0.5);
    this.ch2Label(c2, rowY + 96, 'на 80 px по дорожке', 12, '#9fb4d8');
    // 3–5. Фугас, Пиявка, Присосок
    const fit = (which: 'fougasse' | 'leech' | 'sucker'): number => Math.min(1, 92 / (this.ch8BossRadius(which) * (which === 'fougasse' ? 1.3 : 1.75) + 10));
    this.ch8Boss(cellW * 2.5, rowY + 10, 'fougasse', fit('fougasse'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Фугас (мини-босс Подрывника)');
    this.ch2Label(cellW * 2.5, rowY + 96, 'толчок на 160 px', 12, '#9fb4d8');
    this.ch8Boss(cellW * 3.5, rowY + 10, 'leech', fit('leech'));
    this.ch2Label(cellW * 3.5, rowY - 108, 'Пиявка (мини-босс Паразита)');
    this.ch2Label(cellW * 3.5, rowY + 96, 'присасывается к двум башням', 12, '#9fb4d8');
    this.ch8Boss(cellW * 4.5, rowY + 10, 'sucker', fit('sucker'));
    this.ch2Label(cellW * 4.5, rowY - 108, 'Присосок (босс главы 8)');

    // препятствия: камень (три стадии) и течение
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.3, obY - 64, 'Камень: башни разбивают, внутри — монеты');
    for (const [i, stage] of [[0, 0], [1, 1], [2, 2]] as [number, 0 | 1 | 2][]) stoneImage(this, 2, tile - 8, tile, stage).setPosition(W * 0.08 + i * tile * 2.6, obY + 6);
    this.ch2Label(W * 0.08, obY + 72, 'целый', 12, '#9fb4d8');
    this.ch2Label(W * 0.08 + tile * 2.6, obY + 72, 'в трещинах', 12, '#9fb4d8');
    this.ch2Label(W * 0.08 + tile * 5.2, obY + 72, 'почти разбит', 12, '#9fb4d8');
    this.ch2Label(W * 0.78, obY - 64, 'Течение (как в главе 5): бактерии быстрее');
    for (let c = 0; c < 5; c++) flowTileImage(this, tile).setPosition(W * 0.78 - 2 * tile + c * tile, obY + 6);
    ch8BodyImage(this, 'popper', POPPER_RADIUS).setPosition(W * 0.78 - tile, obY + 6);
    bacteriumSample(this, 'parasite', CONFIG.types.parasite.hp, CONFIG.types.parasite.hp, false, false, 'signs').setPosition(W * 0.78 + tile, obY + 6);

    // условия уровней 15 и 16
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'flush', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 15 · «Промывание»: волны выходят плотными пачками', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'resistance', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 16 · «Резистентность»: Антибиотик бьёт вдвое слабее', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 8 (`?qa&artsheet=c8s`): две дорожки, течение и камни, башни V–VIII, толпа видов с Подрывниками и Паразитами,
   * мини-боссы Фугас и Пиявка, босс Присосок — читаются ли новые рисунки в толпе.
   */
  private chapter8Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    const stones = new Set(['8,5', '9,5', '20,1', '21,1']);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r) || stones.has(`${c},${r}`)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (const [c0, r] of [[3, 3], [14, 7]]) for (let c = c0; c < c0 + 5; c++) flowTileImage(this, tile).setPosition(...at(c, r));
    stoneImage(this, 2, size, tile, 0).setPosition(at(8, 5)[0] + tile / 2, at(8, 5)[1]);
    stoneImage(this, 2, size, tile, 1).setPosition(at(20, 1)[0] + tile / 2, at(20, 1)[1]);
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'probiotic', 4],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 23;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'parasite', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'parasite', 'coccus', 'swarm', 'splitter', 'phago', 'commander', 'coccus', 'parasite', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[250, laneY[0] - 4], [700, laneY[1] + 8], [1170, laneY[0] + 4]]) ch8BodyImage(this, 'popper', POPPER_RADIUS).setPosition(x, y).setScale(0.8);
    blastRingImage(this, 60).setPosition(700, laneY[1] + 8).setScale(0.8);
    this.ch8Boss(470, laneY[1], 'fougasse', 0.8);
    this.ch8Boss(880, laneY[0], 'leech', 0.8);
    this.ch8Boss(1060, laneY[1], 'sucker', 0.8);
    conditionIconImage(this, 'flush', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 9 для листа: Проводник — Следопыт ×`bossRules.scale`, Лабиринт — от Следопыта, крупнее в 1,25 раза; кольцо цвета босса. */
  private ch9Boss(x: number, y: number, which: 'guide' | 'labyrinth', fit: number): Phaser.GameObjects.Container {
    const r = this.ch9BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch9BodyImage(this, which, r));
    holder.add(ringImage(this, 0, 0, r + 10, 6, which === 'guide' ? CH9_COLORS.guideRing : CH9_COLORS.labyrinthRing, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 9 на листе (до масштаба). */
  private ch9BossRadius(which: 'guide' | 'labyrinth'): number {
    const base = TRACKER_RADIUS * CONFIG.bossRules.scale;
    return which === 'guide' ? base : base * 1.25;
  }

  /** Развилка для листа главы 9: ствол слева, две ветки вправо (верхняя и нижняя); w — ширина дорожки. */
  private ch9Fork(x0: number, y0: number, len: number, spread: number, w: number): void {
    const g = this.add.graphics();
    for (const [color, width] of [[Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color, w + 8], [Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color, w]] as [number, number][]) {
      g.lineStyle(width, color, 1);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + len * 0.45, y0);
      g.lineTo(x0 + len, y0 - spread);
      g.moveTo(x0 + len * 0.45, y0);
      g.lineTo(x0 + len, y0 + spread);
      g.strokePath();
    }
  }

  /**
   * Лист главы 9 «Почки» (`?qa&artsheet=c9`; состав — `docs/chapter9-build-2026-12-18.md`): вид «Следопыт» (полный, 1 HP); на развилке выбирает ветку без башен,
   * соседи идут за ним (пунктир); мини-босс «Проводник», босс «Лабиринт»; перегородка и темнота; значки условий уровней 17 и 18. Без глаз и черт лица.
   */
  private chapter9Page(): void {
    this.facesHeader('ГЛАВА 9 «ПОЧКИ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 3; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    // 1. Следопыт: полный и 1 HP
    this.ch2Label(cellW / 2, rowY - 108, 'Следопыт (новый вид)');
    ch9BodyImage(this, 'tracker', TRACKER_RADIUS).setPosition(cellW / 2 - 54, rowY);
    ch9BodyImage(this, 'tracker', TRACKER_RADIUS, TRACKER_RADIUS * 0.08).setPosition(cellW / 2 + 54, rowY);
    this.ch2Label(cellW / 2 - 54, rowY + 62, 'полный', 12, '#9fb4d8');
    this.ch2Label(cellW / 2 + 54, rowY + 62, '1 HP', 12, '#9fb4d8');
    // 2. развилка: ветка с башней и ветка без; Следопыт уводит соседей на пустую
    const x0 = cellW + 14;
    this.ch2Label(cellW * 1.5, rowY - 108, 'Развилка: уводит на ветку без башен');
    this.ch9Fork(x0, rowY + 10, cellW - 30, 62, 26);
    const holder = this.add.container(x0 + cellW - 52, rowY - 72);
    createTowerArtSample(this, holder, 'pill', 3, false, false);
    holder.setScale(0.5);
    const tx = x0 + (cellW - 30) * 0.68;
    const ty = rowY + 10 + 62 * 0.42;
    ch9BodyImage(this, 'tracker', TRACKER_RADIUS).setPosition(tx, ty).setScale(0.8);
    for (const [dx, dy, kind] of [[-46, -14, 'coccus'], [-78, -18, 'rod'], [-44, 18, 'swarm']] as [number, number, BacteriumKind][]) {
      const b = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(tx + dx, ty + dy).setScale(0.6);
      if (kind === 'rod') b.setRotation(Math.PI / 2);
      const len = Math.hypot(dx, dy) - 22;
      trailImage(this, len).setPosition(tx + dx, ty + dy).setRotation(Math.atan2(-dy, -dx));
    }
    this.ch2Label(cellW * 1.5, rowY + 96, 'соседи в 120 px идут за ним', 12, '#9fb4d8');
    // 3. Проводник, 4–5. Лабиринт
    const fit = (which: 'guide' | 'labyrinth'): number => Math.min(1, 92 / (this.ch9BossRadius(which) * 1.7 + 10));
    this.ch9Boss(cellW * 2.5, rowY + 10, 'guide', fit('guide'));
    this.ch2Label(cellW * 2.5, rowY - 108, 'Проводник (мини-босс Следопыта)');
    this.ch2Label(cellW * 2.5, rowY + 96, 'ведёт всех в 200 px', 12, '#9fb4d8');
    this.add.rectangle(cellW * 4, rowY, cellW * 2 - 8, 250, 0x1d3a6a, 0.45);
    this.ch9Boss(cellW * 4, rowY + 10, 'labyrinth', fit('labyrinth'));
    this.ch2Label(cellW * 4, rowY - 108, 'Лабиринт (босс главы 9)');
    this.ch2Label(cellW * 4, rowY + 96, 'ветка без башен → ведёт всех в 200 px → ускорение', 12, '#9fb4d8');

    // препятствия: перегородка и темнота
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.3, obY - 64, 'Перегородка: непроходимая, режет карту на отсеки');
    septumImage(this, 4, tile - 8, tile).setPosition(W * 0.22, obY + 6);
    septumImage(this, 2, tile - 8, tile, true).setPosition(W * 0.47, obY + 6);
    this.ch2Label(W * 0.78, obY - 64, 'Темнота (как в главе 4): башни видят ближе');
    for (let c = 0; c < 5; c++) darknessTileImage(this, tile).setPosition(W * 0.78 - 2 * tile + c * tile, obY + 6);
    ch9BodyImage(this, 'tracker', TRACKER_RADIUS).setPosition(W * 0.78 - tile, obY + 6);
    bacteriumSample(this, 'coccus', CONFIG.types.coccus.hp, CONFIG.types.coccus.hp, false, false, 'signs').setPosition(W * 0.78 + tile, obY + 6);

    // условия уровней 17 и 18
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'filter', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 17 · «Фильтр»: рой и споры не отнимают жизни, крупные — на 1 больше', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'dehydration', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 18 · «Обезвоживание»: паузы между волнами короче на 30 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 9 (`?qa&artsheet=c9s`): две дорожки, перегородки и темнота, башни V–VIII, толпа видов со Следопытами,
   * мини-босс Проводник, босс Лабиринт — читаются ли новые рисунки в толпе.
   */
  private chapter9Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    const walls = new Set(['9,5', '10,5', '11,5', '18,0', '18,1']);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r) || walls.has(`${c},${r}`)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (const [c0, r0] of [[2, 6], [13, 2]]) for (let c = c0; c < c0 + 4; c++) for (let r = r0; r < r0 + 3; r++) darknessTileImage(this, tile).setPosition(...at(c, r));
    septumImage(this, 3, size, tile).setPosition(at(10, 5)[0], at(10, 5)[1]);
    septumImage(this, 2, size, tile, true).setPosition(at(18, 0)[0], at(18, 0)[1] + tile / 2);
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'pill', 8], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'probiotic', 4],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 29;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'parasite', 'rod', 'swarm', 'swarm', 'armored', 'film', 'stealth', 'parasite', 'coccus', 'swarm', 'splitter', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[250, laneY[0] - 4], [700, laneY[1] + 8], [1170, laneY[0] + 4]]) ch9BodyImage(this, 'tracker', TRACKER_RADIUS).setPosition(x, y).setScale(0.8);
    ch8BodyImage(this, 'popper', POPPER_RADIUS).setPosition(560, laneY[0] + 6).setScale(0.8);
    this.ch9Boss(470, laneY[1], 'guide', 0.8);
    this.ch9Boss(960, laneY[1], 'labyrinth', 0.8);
    conditionIconImage(this, 'filter', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 10 на листе: тело и кольцо босса; fit — масштаб. */
  private ch10Boss(x: number, y: number, which: 'shell' | 'chameleon' | 'turncoat', fit: number, layersN = 0): Phaser.GameObjects.Container {
    const r = this.ch10BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch10BodyImage(this, which, r, r * 0.2, layersN));
    const ring = which === 'shell' ? CH10_COLORS.shellRing : which === 'chameleon' ? CH10_COLORS.chameleonRing : CH10_COLORS.turncoatRing;
    holder.add(ringImage(this, 0, 0, r * (which === 'shell' ? 1.35 : 1.05) + 8, 6, ring, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 10 на листе (до масштаба): мини-боссы — вид × bossRules.scale, Перевёртыш — ещё ×1,25. */
  private ch10BossRadius(which: 'shell' | 'chameleon' | 'turncoat'): number {
    const scale = CONFIG.bossRules.scale;
    if (which === 'shell') return RESISTANT_RADIUS * scale;
    if (which === 'chameleon') return CONFIG.types.mutant.radius * scale * 0.8;
    return RESISTANT_RADIUS * scale * 1.25;
  }

  /**
   * Лист главы 10 «Печень» (`?qa&artsheet=c10`; состав — `docs/chapter10-build-2026-12-20.md`): вид «Резистентная» — слоёв оболочки столько, сколько раз её вид
   * уже привык к башне (0–3); возвращается Мутант; мини-боссы «Панцирь» и «Хамелеон», босс «Перевёртыш»; желчный проток и пробка; значки условий уровней 19 и 20. Без глаз и черт лица.
   */
  private chapter10Page(): void {
    this.facesHeader('ГЛАВА 10 «ПЕЧЕНЬ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 2; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    this.add.rectangle(cellW * 3.5, rowY, cellW * 3 - 8, 250, 0x1d3a6a, 0.45);
    // 1. Резистентная: слои 0–3 (сколько раз вид привык к башне) и 1 HP
    this.ch2Label(cellW / 2, rowY - 108, 'Резистентная (новый вид)');
    const xs = [cellW / 2 - 60, cellW / 2, cellW / 2 + 62];
    for (let n = 0; n < 3; n++) {
      ch10BodyImage(this, 'resistant', RESISTANT_RADIUS, RESISTANT_RADIUS * 0.2, n).setPosition(xs[n], rowY - 22);
      this.ch2Label(xs[n], rowY + 22, `слоёв ${n}`, 11, '#9fb4d8');
    }
    ch10BodyImage(this, 'resistant', RESISTANT_RADIUS, RESISTANT_RADIUS * 0.2, 3).setPosition(cellW / 2 - 34, rowY + 66);
    this.ch2Label(cellW / 2 - 34, rowY + 104, 'слоёв 3', 11, '#9fb4d8');
    ch10BodyImage(this, 'resistant', RESISTANT_RADIUS, RESISTANT_RADIUS * 0.08, 1).setPosition(cellW / 2 + 40, rowY + 66);
    this.ch2Label(cellW / 2 + 40, rowY + 104, '1 HP', 11, '#9fb4d8');
    // 2. Мутант (возвращается) и Хамелеон
    this.ch2Label(cellW * 1.5, rowY - 108, 'Мутант (возвращается)');
    bacteriumSample(this, 'mutant', CONFIG.types.mutant.hp, CONFIG.types.mutant.hp, false, false, 'signs').setPosition(cellW * 1.5 - 50, rowY - 30).setScale(0.9);
    this.ch10Boss(cellW * 1.5 + 34, rowY + 26, 'chameleon', Math.min(1, 62 / (this.ch10BossRadius('chameleon') + 12)));
    this.ch2Label(cellW * 1.5, rowY + 108, 'Хамелеон (мини-босс Мутанта)', 12, '#9fb4d8');
    // 3. Панцирь и Перевёртыш
    const fit = (which: 'shell' | 'turncoat'): number => Math.min(1, 92 / (this.ch10BossRadius(which) * 1.35 + 10));
    this.ch10Boss(cellW * 2.75, rowY + 10, 'shell', fit('shell'), 1);
    this.ch2Label(cellW * 2.75, rowY - 108, 'Панцирь (мини-босс Резистентной)');
    this.ch2Label(cellW * 2.75, rowY + 104, 'привыкает вдвое быстрее', 12, '#9fb4d8');
    this.ch10Boss(cellW * 4.1, rowY + 10, 'turncoat', fit('turncoat'));
    this.ch2Label(cellW * 4.1, rowY - 108, 'Перевёртыш (босс главы 10)');
    this.ch2Label(cellW * 4.1, rowY + 104, 'слабее удар последней башни → двух → лечится', 12, '#9fb4d8');

    // препятствия: желчный проток и пробка
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.3, obY - 64, 'Желчный проток (как «кислота»): медленнее, лужи Сиропа короче');
    const g = this.add.graphics();
    g.fillStyle(Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color, 1).fillRect(W * 0.3 - 2.5 * tile - 4, obY + 6 - tile / 2 - 4, tile * 5 + 8, tile + 8);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color, 1).fillRect(W * 0.3 - 2.5 * tile, obY + 6 - tile / 2, tile * 5, tile);
    for (let c = 0; c < 5; c++) bileTileImage(this, tile).setPosition(W * 0.3 - 2 * tile + c * tile, obY + 6);
    ch10BodyImage(this, 'resistant', RESISTANT_RADIUS, RESISTANT_RADIUS * 0.2, 1).setPosition(W * 0.3 - tile, obY + 6);
    bacteriumSample(this, 'coccus', CONFIG.types.coccus.hp, CONFIG.types.coccus.hp, false, false, 'signs').setPosition(W * 0.3 + tile, obY + 6);
    this.ch2Label(W * 0.78, obY - 64, 'Пробка (как в главе 3): закрывает короткую ветку');
    plugImage(this, tile - 8, 0, false).setPosition(W * 0.78 - tile * 1.2, obY + 6);
    plugImage(this, tile - 8, 1, true).setPosition(W * 0.78, obY + 6);
    plugImage(this, tile - 8, 2, false).setPosition(W * 0.78 + tile * 1.2, obY + 6);

    // условия уровней 19 и 20
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'detox', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 19 · «Детокс»: яд Антибиотика вдвое сильнее, бактерии лечатся 0,5 % в секунду', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'exacerbation', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 20 · «Обострение»: с 40-й волны волны идут вдвое чаще', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 10 (`?qa&artsheet=c10s`): две дорожки, желчный проток и пробка, башни V–VIII, толпа видов с Резистентными (разные слои) и Мутантами,
   * мини-боссы Панцирь и Хамелеон, босс Перевёртыш — читаются ли новые рисунки в толпе.
   */
  private chapter10Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r) || (c === 9 && r === 5)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (let c = 4; c < 10; c++) bileTileImage(this, tile).setPosition(...at(c, 7));
    for (let c = 14; c < 18; c++) bileTileImage(this, tile).setPosition(...at(c, 3));
    plugImage(this, size, 1, true).setPosition(...at(9, 5));
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'vitamin', 6], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'drip', 4],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 31;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'mutant', 'rod', 'swarm', 'swarm', 'armored', 'tracker', 'stealth', 'parasite', 'coccus', 'swarm', 'mutant', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y, n] of [[250, laneY[0] - 4, 0], [700, laneY[1] + 8, 2], [1170, laneY[0] + 4, 1], [880, laneY[0] - 6, 3]]) ch10BodyImage(this, 'resistant', RESISTANT_RADIUS, RESISTANT_RADIUS * 0.2, n).setPosition(x, y).setScale(0.8);
    this.ch10Boss(420, laneY[1], 'shell', 0.8, 1);
    this.ch10Boss(560, laneY[0], 'chameleon', 0.8);
    this.ch10Boss(990, laneY[1], 'turncoat', 0.8);
    conditionIconImage(this, 'detox', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 11 на листе: тело и кольцо босса; fit — масштаб; alpha — ныряние (полупрозрачный). */
  private ch11Boss(x: number, y: number, which: 'deep' | 'clot', fit: number, alpha = 1): Phaser.GameObjects.Container {
    const r = this.ch11BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch11BodyImage(this, which, r, r * 0.2));
    holder.add(ringImage(this, 0, 0, r * (which === 'deep' ? 1.4 : 1.1) + 8, 6, which === 'deep' ? CH11_COLORS.deepRing : CH11_COLORS.clotRing, 0.95));
    holder.setScale(fit).setAlpha(alpha);
    return holder;
  }

  /** Радиус босса главы 11 на листе (до масштаба): Глубинная — вид × bossRules.scale, Сгусток — ещё ×1,25. */
  private ch11BossRadius(which: 'deep' | 'clot'): number {
    const scale = CONFIG.bossRules.scale;
    return which === 'deep' ? DIVER_RADIUS * scale : DIVER_RADIUS * scale * 1.25;
  }

  /**
   * Лист главы 11 «Кровь» (`?qa&artsheet=c11`; состав — `docs/chapter11-build-2026-12-20.md`): вид «Ныряльщица» (обычная и в ткани — полупрозрачная),
   * мини-босс «Глубинная», босс «Сгусток»; эритроциты и течение; значки условий уровней 21 и 22. Без глаз и черт лица.
   */
  private chapter11Page(): void {
    this.facesHeader('ГЛАВА 11 «КРОВЬ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 2; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    this.add.rectangle(cellW * 3.5, rowY, cellW * 3 - 8, 250, 0x1d3a6a, 0.45);
    // 1. Ныряльщица: на дорожке, в ткани (полупрозрачная), 1 HP
    this.ch2Label(cellW / 2, rowY - 108, 'Ныряльщица (новый вид)');
    ch11BodyImage(this, 'diver', DIVER_RADIUS).setPosition(cellW / 2 - 44, rowY - 22);
    this.ch2Label(cellW / 2 - 44, rowY + 22, 'на дорожке', 11, '#9fb4d8');
    ch11BodyImage(this, 'diver', DIVER_RADIUS).setPosition(cellW / 2 + 44, rowY - 22).setAlpha(0.35);
    this.ch2Label(cellW / 2 + 44, rowY + 22, 'в ткани (2 с)', 11, '#9fb4d8');
    ch11BodyImage(this, 'diver', DIVER_RADIUS, DIVER_RADIUS * 0.08).setPosition(cellW / 2, rowY + 66);
    this.ch2Label(cellW / 2, rowY + 104, '1 HP', 11, '#9fb4d8');
    // 2. Глубинная: на дорожке и в ткани
    this.ch2Label(cellW * 1.5, rowY - 108, 'Глубинная (мини-босс)');
    const fitD = Math.min(1, 64 / (this.ch11BossRadius('deep') * 1.4 + 10));
    this.ch11Boss(cellW * 1.5, rowY - 28, 'deep', fitD);
    this.ch11Boss(cellW * 1.5, rowY + 58, 'deep', fitD * 0.55, 0.35);
    this.ch2Label(cellW * 1.5, rowY + 108, 'ныряет на 3 с каждые 5 с', 12, '#9fb4d8');
    // 3. Сгусток: на дорожке и в ткани
    const fitC = Math.min(1, 92 / (this.ch11BossRadius('clot') * 1.1 + 10));
    this.ch11Boss(cellW * 2.9, rowY + 10, 'clot', fitC);
    this.ch11Boss(cellW * 4.1, rowY + 10, 'clot', fitC, 0.35);
    this.ch2Label(cellW * 3.5, rowY - 108, 'Сгусток (босс главы 11): на дорожке и в ткани');
    this.ch2Label(cellW * 3.5, rowY + 104, 'ныряет → выпускает Ныряльщиц → быстрее', 12, '#9fb4d8');

    // препятствия: эритроциты и течение
    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.3, obY - 64, 'Течение: бактерии быстрее ×1,3');
    const g = this.add.graphics();
    g.fillStyle(Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color, 1).fillRect(W * 0.3 - 2.5 * tile - 4, obY + 6 - tile / 2 - 4, tile * 5 + 8, tile + 8);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color, 1).fillRect(W * 0.3 - 2.5 * tile, obY + 6 - tile / 2, tile * 5, tile);
    for (let c = 0; c < 5; c++) bloodCurrentTileImage(this, tile).setPosition(W * 0.3 - 2 * tile + c * tile, obY + 6);
    ch11BodyImage(this, 'diver', DIVER_RADIUS).setPosition(W * 0.3 - tile, obY + 6);
    bacteriumSample(this, 'coccus', CONFIG.types.coccus.hp, CONFIG.types.coccus.hp, false, false, 'signs').setPosition(W * 0.3 + tile, obY + 6);
    this.ch2Label(W * 0.78, obY - 64, 'Эритроциты: стайкой проплывают над башнями, 2 с заслоняют выстрелы');
    const cell = tile - 8;
    for (const dx of [-1, 0, 1]) this.add.rectangle(W * 0.78 + dx * tile, obY + 6, cell, cell, 0x24457a).setStrokeStyle(1.5, 0x33578f);
    const holder = this.add.container(W * 0.78, obY + 6);
    createTowerArtSample(this, holder, 'pill', 4, false, false);
    rbcSchoolImage(this, 70).setPosition(W * 0.78 + 10, obY + 2);

    // условия уровней 21 и 22
    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'heat', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 21 · «Жар»: бактерии и башни быстрее на 15 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'thrombus', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 22 · «Тромб»: одна ветка закрыта до 25-й волны', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /**
   * Плотная поздняя сцена главы 11 (`?qa&artsheet=c11s`): две дорожки, течение, стайка эритроцитов над башнями, башни V–VIII, толпа видов с Ныряльщицами
   * (часть в ткани), Резистентными и Мутантами, мини-босс Глубинная, босс Сгусток — читаются ли новые рисунки в толпе.
   */
  private chapter11Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (let c = 4; c < 10; c++) bloodCurrentTileImage(this, tile).setPosition(...at(c, 7));
    for (let c = 14; c < 18; c++) bloodCurrentTileImage(this, tile).setPosition(...at(c, 3));
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'vitamin', 6], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'drip', 4], [9, 5, 'frost', 6],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    rbcSchoolImage(this, 60).setPosition(...at(14, 4));
    let seed = 47;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'mutant', 'rod', 'swarm', 'swarm', 'armored', 'tracker', 'stealth', 'parasite', 'coccus', 'swarm', 'mutant', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y, a] of [[250, laneY[0] - 4, 1], [700, laneY[1] + 8, 0.35], [1170, laneY[0] + 4, 1], [880, laneY[0] - 6, 0.35], [330, laneY[1] - 6, 1]]) ch11BodyImage(this, 'diver', DIVER_RADIUS).setPosition(x, y).setScale(0.8).setAlpha(a);
    ch10BodyImage(this, 'resistant', RESISTANT_RADIUS, RESISTANT_RADIUS * 0.2, 2).setPosition(620, laneY[1] - 4).setScale(0.8);
    this.ch11Boss(460, laneY[0], 'deep', 0.8);
    this.ch11Boss(990, laneY[1], 'clot', 0.8);
    conditionIconImage(this, 'heat', 22).setPosition(W - 40, 36);
  }

  /** Босс главы 12 на листе: тело и кольцо босса; fit — масштаб. */
  private ch12Boss(x: number, y: number, which: 'bastion' | 'citadel' | 'citadelBare', fit: number): Phaser.GameObjects.Container {
    const r = this.ch12BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ch12BodyImage(this, which, r, r * 0.2));
    holder.add(ringImage(this, 0, 0, r * (which === 'citadel' ? 1.34 : 1.2) + 8, 6, which === 'bastion' ? CH12_COLORS.bastionRing : CH12_COLORS.citadelRing, 0.95));
    holder.setScale(fit);
    return holder;
  }

  /** Радиус босса главы 12 на листе (до масштаба): Бастион — вид × bossRules.scale, Цитадель — ещё ×1,25. */
  private ch12BossRadius(which: 'bastion' | 'citadel' | 'citadelBare'): number {
    return SHIELDER_RADIUS * CONFIG.bossRules.scale * (which === 'bastion' ? 1 : 1.25);
  }

  /**
   * Лист главы 12 «Лимфа» (`?qa&artsheet=c12`; состав — `docs/chapter12-build-2026-12-22.md`): вид «Щитоносец» с аурой брони, мини-босс «Бастион»,
   * босс «Цитадель» (со стеной и без неё), лимфоузел (три ступени), темнота; значки условий уровней 23 и 24. Без глаз и черт лица.
   */
  private chapter12Page(): void {
    this.facesHeader('ГЛАВА 12 «ЛИМФА»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 2; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    this.add.rectangle(cellW * 3.5, rowY, cellW * 3 - 8, 250, 0x1d3a6a, 0.45);
    this.ch2Label(cellW / 2, rowY - 108, 'Щитоносец (новый вид)');
    armorAuraImage(this, 140).setPosition(cellW / 2, rowY - 14).setScale(0.52);
    ch12BodyImage(this, 'shielder', SHIELDER_RADIUS).setPosition(cellW / 2, rowY - 14);
    ch12BodyImage(this, 'shielder', SHIELDER_RADIUS, SHIELDER_RADIUS * 0.08).setPosition(cellW / 2 + 92, rowY + 82);
    this.ch2Label(cellW / 2 + 58, rowY + 100, '1 HP', 11, '#9fb4d8');
    this.ch2Label(cellW / 2 - 40, rowY + 104, 'соседям в кольце: броня +3', 11, '#9fb4d8');
    this.ch2Label(cellW * 1.5, rowY - 108, 'Бастион (мини-босс)');
    this.ch12Boss(cellW * 1.5, rowY, 'bastion', Math.min(1, 80 / (this.ch12BossRadius('bastion') * 1.2 + 10)));
    this.ch2Label(cellW * 1.5, rowY + 104, 'соседям: броня +6', 12, '#9fb4d8');
    const fitC = Math.min(1, 92 / (this.ch12BossRadius('citadel') * 1.34 + 10));
    this.ch12Boss(cellW * 2.9, rowY + 4, 'citadel', fitC);
    this.ch12Boss(cellW * 4.1, rowY + 4, 'citadelBare', fitC);
    this.ch2Label(cellW * 3.5, rowY - 108, 'Цитадель (босс главы 12): со стеной и после её сброса');
    this.ch2Label(cellW * 3.5, rowY + 108, 'броня 12 → броня соседям +6 → сбрасывает броню и ускоряется', 12, '#9fb4d8');

    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.3, obY - 64, 'Лимфоузел: закрывает ветку; целый, повреждён, почти разбит');
    ([0, 1, 2] as const).forEach((stage, i) => lymphNodeImage(this, 96, stage, true).setPosition(W * 0.3 + (i - 1) * 140, obY + 16));
    this.ch2Label(W * 0.78, obY - 64, 'Темнота: башня видит ближе (как в главах 4 и 9)');
    for (const dx of [-1, 0, 1]) {
      this.add.rectangle(W * 0.78 + dx * tile, obY + 10, tile - 8, tile - 8, 0x24457a).setStrokeStyle(1.5, 0x33578f);
      darknessTileImage(this, tile).setPosition(W * 0.78 + dx * tile, obY + 10);
    }
    const holder = this.add.container(W * 0.78, obY + 10);
    createTowerArtSample(this, holder, 'antibiotic', 4, false, false);

    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'lymphnodes', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 23 · «Лимфоузлы»: мини-боссы прочнее на 30 %, ДНК за первую победу над ними вдвое', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'immune', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 24 · «Иммунный ответ»: жизней +5, монет за бактерий −20 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /** Плотная поздняя сцена главы 12 (`?qa&artsheet=c12s`): темнота, лимфоузел на дорожке, башни V–VIII, толпа с Щитоносцами и их кольцами, Бастион и Цитадель. */
  private chapter12Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (let c = 0; c < 7; c++) for (let r = 8; r < 11; r++) darknessTileImage(this, tile).setPosition(...at(c, r));
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'vitamin', 6], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'drip', 4], [9, 5, 'frost', 6],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    lymphNodeImage(this, 96, 1, true).setPosition(...at(8, 7));
    let seed = 47;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'mutant', 'rod', 'swarm', 'swarm', 'armored', 'tracker', 'stealth', 'parasite', 'coccus', 'swarm', 'mutant', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[300, laneY[0] - 4], [760, laneY[1] + 8], [1190, laneY[0] + 4]]) {
      armorAuraImage(this, 140).setPosition(x, y).setScale(0.8);
      ch12BodyImage(this, 'shielder', SHIELDER_RADIUS).setPosition(x, y).setScale(0.8);
    }
    ch11BodyImage(this, 'diver', DIVER_RADIUS).setPosition(620, laneY[1] - 4).setScale(0.8);
    this.ch12Boss(520, laneY[0], 'bastion', 0.8);
    this.ch12Boss(1020, laneY[1], 'citadel', 0.8);
    conditionIconImage(this, 'lymphnodes', 22).setPosition(W - 40, 36);
  }

  /** Радиус босса главы 13 на листе (до масштаба): Крот — вид × bossRules.scale, Костолом — ещё ×1,25. */
  private ch13BossRadius(which: Exclude<Ch13Body, 'driller'>): number {
    return DRILLER_RADIUS * CONFIG.bossRules.scale * (which === 'mole' ? 1 : 1.25);
  }

  /** Босс главы 13 на листе: тело и кольцо босса; fit — масштаб. */
  private ch13Boss(x: number, y: number, which: Exclude<Ch13Body, 'driller'>, fit: number): Phaser.GameObjects.Container {
    const r = this.ch13BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ringImage(this, 0, 0, r * 1.2 + 8, 6, which === 'mole' ? CH13_COLORS.moleRing : CH13_COLORS.bonebreakerRing, 0.95));
    holder.add(ch13BodyImage(this, which, r, r * 0.2));
    holder.setScale(fit);
    return holder;
  }

  /** Ход главы 13: устья на концах и кочки между ними; k — масштаб. */
  private ch13Tunnel(x1: number, y1: number, x2: number, y2: number, k = 1): void {
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / (30 * k)));
    for (let i = 1; i < n; i++) tunnelMoundImage(this, 11).setPosition(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n).setScale(k);
    tunnelMouthImage(this, 22).setPosition(x1, y1).setScale(k);
    tunnelMouthImage(this, 22).setPosition(x2, y2).setScale(k);
  }

  /**
   * Лист главы 13 «Кости и суставы» (`?qa&artsheet=c13`; состав — `docs/chapter13-build-2026-12-22.md`): вид «Бурильщик», мини-босс «Крот»,
   * босс «Костолом» (обычный и в костном панцире), ход, кость; значки условий уровней 25 и 26. Без глаз и черт лица.
   */
  private chapter13Page(): void {
    this.facesHeader('ГЛАВА 13 «КОСТИ И СУСТАВЫ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 2; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    this.add.rectangle(cellW * 3.5, rowY, cellW * 3 - 8, 250, 0x1d3a6a, 0.45);
    this.ch2Label(cellW / 2, rowY - 108, 'Бурильщик (новый вид)');
    ch13BodyImage(this, 'driller', DRILLER_RADIUS).setPosition(cellW / 2 + 48, rowY).setScale(1.7);
    ch13BodyImage(this, 'driller', DRILLER_RADIUS).setPosition(cellW / 2 - 62, rowY - 26);
    ch13BodyImage(this, 'driller', DRILLER_RADIUS, DRILLER_RADIUS * 0.08).setPosition(cellW / 2 - 62, rowY + 34);
    this.ch2Label(cellW / 2 - 62, rowY + 70, '1 HP', 11, '#9fb4d8');
    this.ch2Label(cellW / 2, rowY + 104, 'на развилке прорывает ход и срезает путь', 11, '#9fb4d8');
    this.ch2Label(cellW * 1.5, rowY - 108, 'Крот (мини-босс)');
    this.ch13Boss(cellW * 1.5 + 8, rowY, 'mole', Math.min(1, 92 / (this.ch13BossRadius('mole') * ch13Reach('mole'))));
    this.ch2Label(cellW * 1.5, rowY + 104, 'прорывает ход на каждой развилке', 12, '#9fb4d8');
    const fitB = Math.min(1, 98 / (this.ch13BossRadius('bonebreaker') * ch13Reach('bonebreaker')));
    this.ch13Boss(cellW * 2.9, rowY, 'bonebreaker', fitB);
    this.ch13Boss(cellW * 4.1, rowY, 'bonebreakerArmored', fitB);
    this.ch2Label(cellW * 3.5, rowY - 108, 'Костолом (босс главы 13): обычный и в костном панцире');
    this.ch2Label(cellW * 3.5, rowY + 108, 'прорывает ходы → броня 10 → выпускает Бурильщиков и ускоряется', 12, '#9fb4d8');

    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    this.ch2Label(W * 0.25, obY - 64, 'Кость: строить нельзя, луч и свет не проходят');
    boneImage(this, 3, tile - 8, tile).setPosition(W * 0.17, obY + 16);
    boneImage(this, 2, tile - 8, tile, true).setPosition(W * 0.36, obY + 20).setScale(0.62);
    this.ch2Label(W * 0.72, obY - 64, 'Ход: закрывается за Бурильщиком, другие бактерии им не идут');
    this.ch13Tunnel(W * 0.54, obY + 46, W * 0.88, obY - 10);
    ch13BodyImage(this, 'driller', DRILLER_RADIUS).setPosition(W * 0.54 - 34, obY + 51).setRotation(-0.16);

    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'fragility', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 25 · «Ломкость»: Холод держит вдвое дольше, бактерии быстрее на 10 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'fracture', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 26 · «Перелом»: стартовых монет вдвое меньше', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /** Плотная поздняя сцена главы 13 (`?qa&artsheet=c13s`): кости, ход между дорожками, башни V–VIII, толпа с Бурильщиками, Крот и Костолом. */
  private chapter13Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    boneImage(this, 3, tile - 6, tile).setPosition(...at(9, 9));
    boneImage(this, 2, tile - 6, tile, true).setPosition((3 + 0.5) * tile, 6 * tile);
    this.ch13Tunnel(870, laneY[0], 640, laneY[1], 0.8);
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'vitamin', 6], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'drip', 4], [9, 5, 'frost', 6],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 53;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'mutant', 'rod', 'swarm', 'swarm', 'armored', 'tracker', 'stealth', 'parasite', 'coccus', 'swarm', 'mutant', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[300, laneY[0] - 4], [600, laneY[1] + 4], [1190, laneY[0] + 4]]) ch13BodyImage(this, 'driller', DRILLER_RADIUS).setPosition(x, y).setScale(0.8);
    ch12BodyImage(this, 'shielder', SHIELDER_RADIUS).setPosition(760, laneY[1] - 4).setScale(0.8);
    this.ch13Boss(500, laneY[0], 'mole', 0.8);
    this.ch13Boss(1020, laneY[1], 'bonebreaker', 0.8);
    conditionIconImage(this, 'fragility', 22).setPosition(W - 40, 36);
  }

  /** Радиус босса главы 14 на листе (до масштаба): Кладка — вид × bossRules.scale, Колосс и Мотор — крупнее. */
  private ch14BossRadius(which: Exclude<Ch14Body, 'nester'>): number {
    return which === 'clutch' ? NESTER_RADIUS * CONFIG.bossRules.scale : which === 'colossus' ? 92 : 78;
  }

  /** Босс главы 14 на листе: тело и кольцо босса; fit — масштаб. */
  private ch14Boss(x: number, y: number, which: Exclude<Ch14Body, 'nester'>, fit: number): Phaser.GameObjects.Container {
    const r = this.ch14BossRadius(which);
    const holder = this.add.container(x, y);
    const ring = which === 'clutch' ? CH14_COLORS.clutchRing : which === 'colossus' ? CH14_COLORS.colossusRing : CH14_COLORS.motorRing;
    holder.add(ringImage(this, 0, 0, r * 1.2 + 8, 6, ring, 0.95));
    holder.add(ch14BodyImage(this, which, r, r * 0.2));
    holder.setScale(fit);
    return holder;
  }

  /**
   * Лист главы 14 «Сердце» (`?qa&artsheet=c14`; состав — `docs/chapter14-build-2026-12-22.md`): вид «Наседка» с яйцом, мини-боссы «Кладка» и «Колосс»,
   * босс «Мотор» (обычный и в обручах), клапан; значки условий уровней 27 и 28. Без глаз и черт лица.
   */
  private chapter14Page(): void {
    this.facesHeader('ГЛАВА 14 «СЕРДЦЕ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    this.ch2Label(cellW / 2, rowY - 108, 'Наседка (новый вид)');
    ch14BodyImage(this, 'nester', NESTER_RADIUS).setPosition(cellW / 2 + 48, rowY).setScale(1.7);
    ch14BodyImage(this, 'nester', NESTER_RADIUS).setPosition(cellW / 2 - 66, rowY - 34);
    ch14BodyImage(this, 'nester', NESTER_RADIUS, NESTER_RADIUS * 0.08).setPosition(cellW / 2 - 66, rowY + 40);
    this.ch2Label(cellW / 2 - 66, rowY + 80, '1 HP', 11, '#9fb4d8');
    this.ch2Label(cellW / 2, rowY + 104, 'кладёт на дорожку яйца', 12, '#9fb4d8');
    const bosses: [Exclude<Ch14Body, 'nester'>, string, string][] = [
      ['clutch', 'Кладка (мини-босс)', 'кладёт по 3 яйца'],
      ['colossus', 'Колосс (мини-босс)', 'сотрясение глушит башни рядом'],
      ['motor', 'Мотор (босс главы 14)', 'удар: все бактерии ускоряются'],
      ['motorArmored', 'Мотор: броня', 'броня 10, затем удары чаще'],
    ];
    bosses.forEach(([which, name, note], i) => {
      const x = cellW * (i + 1.5);
      this.ch2Label(x, rowY - 108, name);
      this.ch14Boss(x, rowY + 2, which, Math.min(1, 84 / (this.ch14BossRadius(which) * ch14Reach(which) * 0.92)));
      this.ch2Label(x, rowY + 108, note, 12, '#9fb4d8');
    });

    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const laneW = CONFIG.map.pathWidth;
    this.ch2Label(W * 0.2, obY - 64, 'Яйцо: лежит на дорожке, целое через 6 с даёт 3 кокков');
    this.add.rectangle(W * 0.2, obY + 20, W * 0.34, laneW, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    eggImage(this, EGG_RADIUS).setPosition(W * 0.1, obY + 20);
    eggImage(this, EGG_RADIUS, true).setPosition(W * 0.17, obY + 20);
    for (const [dx, dy] of [[0, -12], [26, 10], [50, -6]]) bacteriumSample(this, 'coccus', 1, 1, false, false, 'signs').setPosition(W * 0.25 + dx, obY + 20 + dy);
    this.ch2Label(W * 0.7, obY - 64, 'Клапан: каждые 5 волн закрывает одну ветку и открывает другую');
    for (const [x, closed, text] of [[W * 0.57, false, 'открыт'], [W * 0.83, true, 'закрыт']] as [number, boolean, string][]) {
      this.add.rectangle(x, obY + 14, W * 0.2, laneW, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
      valveImage(this, laneW, closed).setPosition(x, obY + 14);
      this.ch2Label(x, obY + 72, text, 12, '#9fb4d8');
    }

    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'arrhythmia', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 27 · «Аритмия»: паузы между волнами случайные', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'tachycardia', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 28 · «Тахикардия»: бактерии быстрее на 20 %, монет больше на 20 %', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /** Плотная поздняя сцена главы 14 (`?qa&artsheet=c14s`): клапаны, яйца, башни V–VIII, толпа с Наседками, Кладка, Колосс и Мотор. */
  private chapter14Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    valveImage(this, CONFIG.map.pathWidth * 0.8, true).setPosition(700, laneY[0]);
    valveImage(this, CONFIG.map.pathWidth * 0.8, false).setPosition(860, laneY[1]);
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'vitamin', 6], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'drip', 4], [9, 5, 'frost', 6],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 53;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'mutant', 'rod', 'swarm', 'swarm', 'armored', 'tracker', 'stealth', 'parasite', 'coccus', 'swarm', 'mutant', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y] of [[250, laneY[0] - 4], [620, laneY[1] + 4], [1190, laneY[0] + 4]]) ch14BodyImage(this, 'nester', NESTER_RADIUS).setPosition(x, y).setScale(0.8);
    for (const [x, y, c] of [[300, laneY[0] + 8, 0], [668, laneY[1] - 6, 1], [400, laneY[0] - 10, 0], [436, laneY[0] + 12, 0], [420, laneY[0] - 2, 1]]) eggImage(this, EGG_RADIUS, c === 1).setPosition(x, y).setScale(0.8);
    this.ch14Boss(490, laneY[0], 'clutch', 0.8);
    pulseRingImage(this, 200, CH14_COLORS.colossusRing).setPosition(320, laneY[1]).setScale(0.8);
    this.ch14Boss(320, laneY[1], 'colossus', 0.6);
    this.ch14Boss(1030, laneY[1], 'motor', 0.8);
    conditionIconImage(this, 'arrhythmia', 22).setPosition(W - 40, 36);
  }

  /** Радиус босса главы 15 на листе (до масштаба): Стервятник — вид × bossRules.scale, Разум — крупнее. */
  private ch15BossRadius(which: Exclude<Ch15Body, 'scavenger'>): number {
    return which === 'vulture' ? SCAVENGER_RADIUS * CONFIG.bossRules.scale : 82;
  }

  /** Босс главы 15 на листе: тело и кольцо босса; fit — масштаб. */
  private ch15Boss(x: number, y: number, which: Exclude<Ch15Body, 'scavenger'>, fit: number): Phaser.GameObjects.Container {
    const r = this.ch15BossRadius(which);
    const holder = this.add.container(x, y);
    holder.add(ringImage(this, 0, 0, r * 1.2 + 8, 6, which === 'vulture' ? CH15_COLORS.vultureRing : CH15_COLORS.mindRing, 0.95));
    holder.add(ch15BodyImage(this, which, r, r * 0.2));
    holder.setScale(fit);
    return holder;
  }

  /**
   * Лист главы 15 «Мозг» (`?qa&artsheet=c15`; состав — `docs/chapter15-build-2026-12-22.md`): вид «Падальщик» (обычный и окрепший), мини-босс «Стервятник»,
   * босс «Разум» (обычный, окрепший, глушит, ныряет), извилина и темнота; значки условий уровней 29 и 30. Без глаз и черт лица.
   */
  private chapter15Page(): void {
    this.facesHeader('ГЛАВА 15 «МОЗГ»: лист образцов');
    const W = CONFIG.screen.width;
    const cellW = W / 5;
    const rowY = 175;
    for (let i = 0; i < 5; i++) this.add.rectangle(i * cellW + cellW / 2, rowY, cellW - 8, 250, 0x1d3a6a, 0.45);
    this.ch2Label(cellW / 2, rowY - 108, 'Падальщик (новый вид)');
    ch15BodyImage(this, 'scavenger', SCAVENGER_RADIUS).setPosition(cellW / 2 - 72, rowY - 40);
    ch15BodyImage(this, 'scavenger', SCAVENGER_RADIUS, SCAVENGER_RADIUS * 0.08).setPosition(cellW / 2 - 72, rowY + 36);
    this.ch2Label(cellW / 2 - 72, rowY + 74, '1 HP', 11, '#9fb4d8');
    ch15BodyImage(this, 'scavenger', SCAVENGER_RADIUS).setPosition(cellW / 2 + 44, rowY - 8).setScale(1.35);
    fedRingImage(this, SCAVENGER_RADIUS).setPosition(cellW / 2 + 44, rowY - 8).setScale(1.35);
    this.ch2Label(cellW / 2 + 44, rowY + 82, 'окреп', 11, '#9fb4d8');
    this.ch2Label(cellW / 2, rowY + 104, 'крепнет, когда рядом гибнут', 12, '#9fb4d8');
    const bosses: [Exclude<Ch15Body, 'scavenger'>, string, string, number, number][] = [
      ['vulture', 'Стервятник (мини-босс)', 'крепнет от гибели на всём поле', 1, 1],
      ['mind', 'Разум (босс главы 15)', 'растёт от каждой гибели', 1, 1],
      ['mindCharged', 'Разум: разряды', 'глушит башни рядом', 1, 1],
      ['mind', 'Разум: в ткани', 'ныряет и лечится', 1, 0.38],
    ];
    bosses.forEach(([which, name, note, k, alpha], i) => {
      const x = cellW * (i + 1.5);
      this.ch2Label(x, rowY - 108, name);
      this.ch15Boss(x, rowY + 2, which, k * Math.min(1, 84 / (this.ch15BossRadius(which) * Math.max(1.3, ch15Reach(which) * 0.92)))).setAlpha(alpha);
      this.ch2Label(x, rowY + 108, note, 12, '#9fb4d8');
    });

    const obY = 418;
    this.add.rectangle(W / 2, obY + 8, W - 8, 170, 0x14264a, 1).setStrokeStyle(1, 0x33578f, 0.6);
    const tile = CONFIG.map.tile;
    const size = tile - 6;
    const cellsAt = (x: number, n: number): void => {
      const g = this.add.graphics();
      for (let i = 0; i < n; i++) {
        const cx = x + (i - (n - 1) / 2) * tile;
        g.fillStyle(0x24457a, 1).fillRoundedRect(cx - size / 2, obY + 24 - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(cx - size / 2, obY + 24 - size / 2, size, size, 10);
      }
    };
    this.ch2Label(W * 0.28, obY - 64, 'Извилина: строить нельзя, луч и свет не проходят');
    cellsAt(W * 0.12, 1);
    gyrusImage(this, 1, size, tile).setPosition(W * 0.12, obY + 24);
    cellsAt(W * 0.34, 3);
    gyrusImage(this, 3, size, tile).setPosition(W * 0.34, obY + 24);
    this.ch2Label(W * 0.76, obY - 64, 'Темнота (есть с главы 4): башня в ней видит ближе');
    cellsAt(W * 0.76, 3);
    for (const i of [-1, 0, 1]) darknessTileImage(this, tile).setPosition(W * 0.76 + i * tile, obY + 24);

    const cy = 620;
    this.add.rectangle(W / 2, cy, W - 8, 150, 0x1d3a6a, 0.45);
    this.ch2Label(W / 2, cy - 56, 'экран выбора уровня (значок и строка условия)');
    conditionIconImage(this, 'barrier', 22).setPosition(190, cy - 14);
    this.add.text(220, cy - 14, 'Уровень 29 · «Барьер»: первые 10 волн башни бьют вдвое слабее', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
    conditionIconImage(this, 'migraine', 22).setPosition(190, cy + 38);
    this.add.text(220, cy + 38, 'Уровень 30 · «Мигрень»: раз в 60 с все башни глушатся на 2 с', { fontFamily: 'Arial', fontSize: '18px', color: '#e8f0ff' }).setOrigin(0, 0.5);
  }

  /** Плотная поздняя сцена главы 15 (`?qa&artsheet=c15s`): извилины, темнота, башни V–VIII, толпа с Падальщиками, Стервятник и Разум. */
  private chapter15Scene(): void {
    const W = CONFIG.screen.width;
    const H = CONFIG.screen.height;
    this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(MAP_COLORS.background).color);
    const tile = CONFIG.map.tile * 0.8;
    const size = tile - 5;
    const laneRows = [3, 7];
    const laneY = laneRows.map((r) => (r + 0.5) * tile);
    const at = (c: number, r: number): [number, number] => [(c + 0.5) * tile, (r + 0.5) * tile];
    const g = this.add.graphics();
    const cols = Math.ceil(W / tile);
    const rows = Math.ceil(H / tile);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (laneRows.includes(r)) continue;
        const [x, y] = at(c, r);
        g.fillStyle(0x24457a, 1).fillRoundedRect(x - size / 2, y - size / 2, size, size, 10);
        g.lineStyle(1.5, 0x33578f, 1).strokeRoundedRect(x - size / 2, y - size / 2, size, size, 10);
      }
    }
    for (const ly of laneY) {
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8 + 10, Phaser.Display.Color.HexStringToColor(MAP_COLORS.laneOuter).color);
      this.add.rectangle(W / 2, ly, W, CONFIG.map.pathWidth * 0.8, Phaser.Display.Color.HexStringToColor(MAP_COLORS.lane).color);
    }
    for (const [c, r] of [[3, 5], [4, 5], [3, 6], [4, 6]]) darknessTileImage(this, tile).setPosition(...at(c, r));
    gyrusImage(this, 3, size, tile).setPosition(...at(9, 1));
    gyrusImage(this, 2, size, tile).setPosition(at(13, 6)[0] + tile / 2, at(13, 6)[1]);
    gyrusImage(this, 1, size, tile).setPosition(...at(18, 5));
    const towers: [number, number, TowerId, number][] = [
      [1, 2, 'pill', 6], [12, 2, 'lamp', 5], [5, 4, 'syringe', 5], [14, 4, 'fizz', 7], [2, 6, 'ampule', 4], [6, 6, 'vitamin', 6], [11, 8, 'syrup', 5], [19, 8, 'pill', 6], [17, 4, 'antibiotic', 5], [16, 2, 'drip', 4], [9, 5, 'frost', 6],
    ];
    for (const [c, r, id, lv] of towers) {
      const holder = this.add.container(...at(c, r));
      createTowerArtSample(this, holder, id, lv, false, false);
      holder.setScale(0.8);
    }
    let seed = 53;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const crowd: BacteriumKind[] = ['coccus', 'mutant', 'rod', 'swarm', 'swarm', 'armored', 'tracker', 'stealth', 'parasite', 'coccus', 'swarm', 'mutant', 'regen', 'commander', 'coccus', 'toxin', 'rod', 'swarm'];
    crowd.forEach((kind, i) => {
      const lane = laneY[i % 2];
      const x = 60 + (i / crowd.length) * (W - 120) + (rnd() - 0.5) * 30;
      const y = lane + (rnd() - 0.5) * 34;
      const s = bacteriumSample(this, kind, CONFIG.types[kind].hp, CONFIG.types[kind].hp, false, false, 'signs').setPosition(x, y).setScale(0.8);
      if (kind === 'rod') s.setRotation(Math.PI / 2);
      if (kind === 'stealth') s.setAlpha(0.62);
    });
    for (const [x, y, fed] of [[250, laneY[0] - 4, 1], [620, laneY[1] + 4, 0], [1190, laneY[0] + 4, 0]]) {
      ch15BodyImage(this, 'scavenger', SCAVENGER_RADIUS).setPosition(x, y).setScale(fed ? 0.96 : 0.8);
      if (fed) fedRingImage(this, SCAVENGER_RADIUS).setPosition(x, y).setScale(0.96);
    }
    this.ch15Boss(490, laneY[0], 'vulture', 0.8);
    pulseRingImage(this, 150, CH15_COLORS.mindRing).setPosition(1030, laneY[1]).setScale(0.8);
    this.ch15Boss(1030, laneY[1], 'mindCharged', 0.8);
    conditionIconImage(this, 'barrier', 22).setPosition(W - 40, 36);
  }
}
