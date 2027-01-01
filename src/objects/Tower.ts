import Phaser from 'phaser';
import { CONFIG } from '../config';
import { aimAngle, AIM_QUARTER, AIM_STEPS, bestBeamDirection, cellKey, DARK_TILES, remainingNear, toothBlocks, toothCut, WORLD } from '../level';
import {
  artImage, bakeArt, bakeCanvasArt, glowCircle, glowRing, glowRR, ringImage, setArt, shArc, shBox, shCirc, shEll, shLine, shPath, shPoly, shQuad, shRot, shRR, shStar, squareBox,
  type ArtBox, type Pt,
} from '../art';
import { COLORS, PILL_EYES, TOWER_ART } from '../theme';
import { bakeStyled } from './styleGfx';
import { OWN_HIGH_PREVIEW } from '../debug';
import { accentAt, hasHighArt, HIGH_ACCENT, rankMarkKey, RANK_BOX, highBarrelKey, highBaseKey, highHaloKey, highTopKey, HALO_BOX } from './highTowerArt';
import { darken, isPilotTower, lighten, pilotBarrelKey, pilotBaseKey, pilotEyesKey, pilotPupilKey, pilotTopKey, PILL_EYE_POS, EYES_BOX, PUPIL_BOX, RECOIL_PX, RECOIL_SEC } from './pilotTowerArt';
import { computeStats, mutationOptions, rankOf, unlockedTiers, type TowerKey, type TowerStats } from '../towerStats';
import { wardBlocks } from '../ward';
import { settings } from '../settings';
import type { Bacterium } from './Bacterium';
import { HIT_SHARE } from './Projectile';
import { conditionRangeMul } from '../conditions';
import { slimeMarkImage } from './chapter3Art';
import { hasLook } from '../look/battleArt';
import { blockImage } from '../look/blockArt';
import { TowerLook } from '../look/towerLook';

export type TowerId = TowerKey;

/** Как далеко от центра башни вылетает снаряд (длина ствола), пикселей. */
const MUZZLE: Record<TowerId, number> = { pill: 40, syrup: 36, fizz: 34, syringe: 56, ampule: 54, antibiotic: 44, lamp: 40, vitamin: 0, frost: 0, patch: 0, serum: 40, spray: 44, probiotic: 0, drip: 34, vaccine: 0, sorbent: 0 };
/** На сколько пикселей дальше дуло с каждым следующим уровнем (стволы 2–4 уровней длиннее: снаряд вылетает из конца ствола). */
const MUZZLE_PER_LEVEL: Record<TowerId, number> = { pill: 7, syrup: 8, fizz: 6, syringe: 9, ampule: 8, antibiotic: 6, lamp: 6, vitamin: 0, frost: 0, patch: 0, serum: 4, spray: 4, probiotic: 0, drip: 3, vaccine: 0, sorbent: 0 };

/** Рамка рисунка ствола (ствол смотрит вправо; центр башни — 0,0): вмещает самые длинные и широкие стволы уровней 2–4 со свечением. */
const BARREL_BOX: ArtBox = { x: -50, y: -50, w: 148, h: 100 };
/** Рамка основания (с шипами и лужами уровня 4). */
const BASE_BOX = squareBox(50);
/** Рамка верхней части (втулка, кольцо со свечением и точки уровня под башней). */
const TOP_BOX: ArtBox = { x: -54, y: -54, w: 108, h: 118 };
/** Рамка стрелок поворота луча. */
const TURN_BOX = squareBox(58);
/** Пунктир направления луча рисуется картинкой обычной плотности: он длинный (до края карты), а точки в нём простые. */
const AIM_DENSITY = 1;

const A = TOWER_ART;

/** Виды стрельбы, у которых выбор цели учитывает жёсткие свойства (решение владельца 24 октября 2026, сообщение 2, п. 2.3). */
const WARD_AWARE = new Set<string>(['radius', 'snipe', 'area']);
/** Способы стрельбы, у которых цель, которую удар не ранит, идёт последней: выбирается, только если других нет (яд, конус Лампы). */
const WARD_LAST = new Set<string>(['poison', 'cone']);
/** Холостые выстрелы не чаще, секунд. */
const BLANK_SEC = 0.7;

/**
 * Уровни V–VIII со своими рисунками (Таблетка, Сироп, Шприц; решение владельца 25 октября 2026, сообщение 2, п. 3; `highTowerArt.ts`); у остальных семи — свой ствол V–VIII (`hasOwnHighBarrel`).
 * В игре слияние идёт до предела уровня игры (`levels.limits`; на уровне 1 — до V), в `main` — с PR №51 (4 ноября 2026); лист `?qa&artsheet=l` и стресс-сцена `?qa&stress=high` — для проверки рисунков.
 */
function isHighArt(id: TowerId, level: number, legacy: boolean): boolean {
  return !legacy && level >= 5 && hasHighArt(id);
}
/** Основание, верх и ореол V–VIII — у всех башен (остальные семь: решение владельца 28 октября 2026, сообщение 2, п. 2; ствол у них — свой, `hasOwnHighBarrel`). */
function isHighFrame(level: number, legacy: boolean): boolean {
  return !legacy && level >= 5;
}
/**
 * Свой ствол V–VIII у остальных семи башен (вариант Б, сообщение 3 от 28 октября 2026, п. 3; `drawBarrelHigh`). В игре — у всех семи башен («да» по листам l3–l5, сообщение 4 от 28 октября 2026, п. 2;
 * Шипучка и Пластырь после поправок — «да» по листу `?qa&artsheet=l6`, сообщение 1 от 29 октября 2026, п. 3).
 */
const OWN_HIGH_IN_GAME: ReadonlySet<TowerId> = new Set<TowerId>(['fizz', 'ampule', 'antibiotic', 'lamp', 'vitamin', 'frost', 'patch', 'serum', 'spray', 'probiotic', 'drip', 'vaccine', 'sorbent']);
function hasOwnHighBarrel(id: TowerId, level: number, legacy: boolean): boolean {
  return (OWN_HIGH_PREVIEW || OWN_HIGH_IN_GAME.has(id)) && !legacy && level >= 5 && !hasHighArt(id);
}
function highLevel(level: number): number {
  return Math.max(5, Math.min(8, Math.round(level)));
}

/**
 * Светлая заклёпка вместо тёмной втулки с бликом в центре башен не в стиле пилота (на значке читалась как глаз; решение владельца 28 октября 2026, сообщение 1, п. 6.2).
 * В игре — с 28 октября 2026 («да» владельца по листу `?qa&artsheet=l`, сообщение 2, п. 2); `false` — тёмная втулка (лист «было»).
 */
const HUB_RIVET = true;
/** Цвет светлой заклёпки; им же — сопло Шипучки IV–VIII (решение владельца 28 октября 2026, сообщение 4, п. 2.2). */
const NOZZLE_LIGHT = 0xe9f1ff;

/** Ограничение уровня рисунка: у башни 4 вида рисунков (уровни слияния 1–4). */
function artLevel(level: number): 1 | 2 | 3 | 4 {
  return Math.max(1, Math.min(4, Math.round(level))) as 1 | 2 | 3 | 4;
}

/** Ствол башни уровня level (он повернут вправо; потом поворачивается на цель) — готовая картинка. */
function barrelImage(scene: Phaser.Scene, id: TowerId, level: number, legacy = false): Phaser.GameObjects.Image {
  return artImage(scene, barrelTexture(scene, id, level, legacy), BARREL_BOX);
}

/**
 * Пилот этапа 8: Таблетка 1 и 4 уровня и Сироп 1 уровня рисуются заново (pilotTowerArt.ts, Canvas 2D); legacy — прежний рисунок тех же башен (до утверждения стиля, лист образцов `?qa&artsheet`).
 */
function barrelTexture(scene: Phaser.Scene, id: TowerId, level: number, legacy = false): string {
  if (isHighArt(id, level, legacy)) return highBarrelKey(scene, id, highLevel(level), BARREL_BOX);
  if (hasOwnHighBarrel(id, level, legacy)) return bakeStyled(scene, `tower-barrel-high-${id}-${highLevel(level)}`, BARREL_BOX, (g) => drawBarrelHigh(g, id, highLevel(level)));
  const lv = artLevel(level);
  if (!legacy && isPilotTower(id, lv)) return pilotBarrelKey(scene, id, lv, BARREL_BOX);
  // Остальные башни и уровни: прежние команды рисования выполняются в новом стиле (styleGfx.ts): объём, переход цвета, мягкие тени
  if (!legacy) return bakeStyled(scene, `tower-barrel-styled-${id}-${lv}`, BARREL_BOX, (g) => drawBarrel(g, id, lv));
  const suffix = isPilotTower(id, lv) ? '-old' : '';
  return bakeArt(scene, `tower-barrel-${id}-${lv}${suffix}`, BARREL_BOX, (g) => drawBarrel(g, id, lv));
}

/** Рисует ствол башни командами Graphics (один раз, в картинку). */
function drawBarrel(g: Phaser.GameObjects.Graphics, id: TowerId, lv: number): void {
  if (id === 'pill') drawPill(g, lv);
  else if (id === 'syrup') drawSyrup(g, lv);
  else if (id === 'fizz') drawFizz(g, lv);
  else if (id === 'ampule') drawAmpule(g, lv);
  else if (id === 'antibiotic') drawAntibiotic(g, lv);
  else if (id === 'lamp') drawLamp(g, lv);
  else if (id === 'vitamin') drawVitamin(g, lv);
  else if (id === 'frost') drawFrost(g, lv);
  else if (id === 'patch') drawPatch(g, lv);
  else if (id === 'serum') drawSerum(g, lv);
  else if (id === 'spray') drawSpray(g, lv);
  else if (id === 'probiotic') drawProbiotic(g, lv);
  else if (id === 'drip') drawDrip(g, lv);
  else if (id === 'vaccine') drawVaccine(g, lv);
  else if (id === 'sorbent') drawSorbent(g, lv);
  else drawSyringe(g, lv);
}

type Gfx = Phaser.GameObjects.Graphics;

/** Капсула таблетки: белая, с цветной половиной от позиции split и бликом. */
function capsule(g: Gfx, x: number, y: number, w: number, h: number, split: number, blue: number = COLORS.pillBlue, edge: number = COLORS.pillEdge): void {
  shRR(g, x, y, w, h, h / 2, COLORS.pill);
  g.fillStyle(blue, 1).fillRoundedRect(split, y, x + w - split, h, { tl: 0, bl: 0, tr: h / 2, br: h / 2 });
  shRR(g, x, y, w, h, h / 2, null, edge, 2);
  shRR(g, x + h * 0.4, y + 3, Math.max(6, split - x - h * 0.8), 3.5, 2, 0xffffff, null, 0, 0.6);
}

function drawPill(g: Gfx, lv: number): void {
  if (lv <= 1) {
    // Таблетка: белая капсула с голубой половиной
    g.fillStyle(COLORS.pill, 1).fillRoundedRect(-6, -13, 46, 26, 13);
    g.lineStyle(2, COLORS.pillEdge, 1).strokeRoundedRect(-6, -13, 46, 26, 13);
    g.fillStyle(COLORS.pillBlue, 1).fillRoundedRect(17, -13, 23, 26, { tl: 0, bl: 0, tr: 13, br: 13 });
    return;
  }
  if (lv === 2) {
    // спаренные стволы на скобе
    shRR(g, -17, -21, 14, 42, 5, A.bracket, COLORS.towerEdge, 2);
    capsule(g, -4, -21, 46, 18, 20);
    capsule(g, -4, 3, 46, 18, 20);
    shRR(g, 8, -24, 8, 48, 3, COLORS.pillEdge, A.rivet, 1.5);
    return;
  }
  if (lv === 3) {
    // три ствола, стабилизаторы, пояса
    for (const s of [-1, 1]) shPoly(g, [[-2, s * 20], [-22, s * 31], [-12, s * 12]], COLORS.pillBlue, A.pillSeam, 2);
    shRR(g, -19, -25, 14, 50, 5, A.bracket, COLORS.towerEdge, 2);
    capsule(g, -4, -9, 56, 18, 26);
    capsule(g, -2, -25, 42, 14, 18);
    capsule(g, -2, 11, 42, 14, 18);
    for (const x of [8, 22]) shRR(g, x, -27, 6, 54, 2, COLORS.pillEdge, A.rivet, 1.5);
    shRR(g, 44, -9, 4, 18, 2, A.skyBlue);
    return;
  }
  // уровень 4: бронепластины, три ствола, светящееся ядро и вспышка
  for (const s of [-1, 1]) shPoly(g, [[-2, s * 20], [-24, s * 36], [-20, s * 24], [-34, s * 30], [-12, s * 12]], A.plate, COLORS.goldEdge, 2);
  shRR(g, -21, -28, 16, 56, 6, A.steelDark, COLORS.gold, 2);
  capsule(g, -2, -29, 46, 15, 20, COLORS.pillBlue, COLORS.goldEdge);
  capsule(g, -2, 14, 46, 15, 20, COLORS.pillBlue, COLORS.goldEdge);
  glowRR(g, -8, -12, 66, 24, 12, COLORS.needle, 10, 0.4);
  capsule(g, -8, -12, 66, 24, 32, COLORS.pillBlue, COLORS.goldEdge);
  glowRR(g, 34, -5, 20, 10, 5, COLORS.needle, 12, 0.5);
  shRR(g, 34, -5, 20, 10, 5, COLORS.needle);
  for (const x of [4, 17, 30]) {
    shRR(g, x, -15, 7, 30, 3, A.plateLight, COLORS.goldEdge, 2);
    shRR(g, x + 2, -11, 3, 22, 1, COLORS.gold);
  }
  // дульная вспышка
  shCirc(g, 64, 0, 17, COLORS.needle, null, 0, 0.12);
  shCirc(g, 64, 0, 14, COLORS.needle, null, 0, 0.2);
  shCirc(g, 64, 0, 10, COLORS.needle, null, 0, 0.3);
  shCirc(g, 64, 0, 6, 0xffffff, null, 0, 0.7);
  shStar(g, 64, 0, 11, 0xffffff);
  for (const s of [-1, 1]) shCirc(g, 43, s * 21.5, 4, COLORS.needle);
}

/** Капля по точке p0 с «пузом» к c1 и обратно (контур, а не заливка по формуле). */
function dropPts(p0: Pt, c1: Pt, p1: Pt, c2: Pt): Pt[] {
  return [p0, ...shQuad(p0, c1, p1), ...shQuad(p1, c2, p0)];
}

function drawSyrup(g: Gfx, lv: number): void {
  const dark = COLORS.syrupDark;
  const brown = A.syrupBrown;
  if (lv <= 1) {
    // Сироп: оранжевая бутылочка с тёмной горловиной
    g.fillStyle(COLORS.syrupDark, 1).fillRoundedRect(24, -9, 16, 18, 4);
    g.fillStyle(COLORS.syrup, 1).fillRoundedRect(-10, -16, 38, 32, 11);
    g.lineStyle(2, COLORS.syrupDark, 1).strokeRoundedRect(-10, -16, 38, 32, 11);
    g.fillStyle(0xffffff, 0.55).fillRoundedRect(-2, -10, 18, 5, 2);
    return;
  }
  if (lv === 2) {
    // шире, этикетка, воронка и капля
    shPoly(g, [[30, -9], [44, -9], [52, -16], [52, 16], [44, 9], [30, 9]], dark, brown, 1.5);
    shRR(g, 49, -17, 5, 34, 2, A.syrupLight, dark, 1.5);
    shRR(g, -13, -19, 44, 38, 13, COLORS.syrup);
    g.fillStyle(A.label, 1).fillRect(4, -19, 14, 38);
    shRR(g, -13, -19, 44, 38, 13, null, dark, 2);
    shPoly(g, dropPts([11, -8], [17, 0], [11, 5], [5, 0]), COLORS.syrup, dark, 1.2);
    shRR(g, -8, -13, 10, 3.5, 2, 0xffffff, null, 0, 0.6);
    shPoly(g, dropPts([58, 2], [64, 12], [58, 15], [52, 12]), COLORS.syrup, dark, 1.5);
    return;
  }
  if (lv === 3) {
    // бак с манометром, ремни, брызги веером
    shRR(g, -30, -24, 22, 48, 7, dark, brown, 2);
    for (const y of [-12, 0, 12]) shLine(g, -30, y, -8, y, A.syrupLight, 2.5);
    shCirc(g, -19, 0, 6.5, A.label, brown, 1.5);
    shLine(g, -19, 0, -15, -3.5, A.gaugeRed, 1.8);
    shRR(g, -10, -4, 14, 8, 2, dark, brown, 1.5);
    shPoly(g, [[34, -10], [46, -10], [56, -17], [56, 17], [46, 10], [34, 10]], dark, brown, 1.5);
    shRR(g, -6, -18, 40, 36, 12, COLORS.syrup, dark, 2);
    for (const x of [10, 22]) shRR(g, x, -19.5, 5, 39, 2, dark);
    shRR(g, -1, -9, 8, 18, 3, A.label, dark, 1.2);
    shRR(g, 0, -13, 8, 3.5, 2, 0xffffff, null, 0, 0.6);
    shRR(g, 52, -18, 5, 36, 2, A.syrupLight, dark, 1.5);
    for (const [x, y, r] of [[63, -10, 3], [66, 0, 3.4], [63, 10, 3]]) shCirc(g, x, y, r, COLORS.syrup, dark, 1.2);
    return;
  }
  // уровень 4: круглая колба с пузырями, золотые баки, три сопла
  for (const s of [-1, 1]) {
    const y = s > 0 ? 4 : -28;
    glowRR(g, -34, y, 26, 24, 7, A.glowOrange, 12, 0.45);
    shRR(g, -34, y, 26, 24, 7, A.tankGold, COLORS.gold, 2);
    shLine(g, -34, y + 8, -8, y + 8, COLORS.gold, 2);
    shLine(g, -34, y + 16, -8, y + 16, COLORS.gold, 2);
  }
  shRR(g, -8, -4, 14, 8, 2, dark, COLORS.gold, 1.5);
  // три сопла веером
  for (const deg of [-30, 0, 30]) {
    const a = (deg * Math.PI) / 180;
    shPoly(g, shRot(shBox(0, -4.5, 24, 9), 26, 0, a), dark, brown, 1.5);
    shPoly(g, shRot(shBox(20, -6, 6, 12), 26, 0, a), COLORS.gold, COLORS.goldEdge, 1.5);
    const [cx, cy] = shRot([[33, 0]], 26, 0, a)[0];
    shCirc(g, cx, cy, 3, A.syrupSoft, dark, 1);
  }
  glowCircle(g, 6, 0, 22, A.glowOrange, 12, 0.5);
  shCirc(g, 6, 0, 22, COLORS.syrup, dark, 3);
  // жидкость с волной (полосками, обрезанными по кругу колбы)
  const wave = (x: number): number => {
    const t = x < 6 ? (x + 20) / 26 : (x - 6) / 24;
    const u = 1 - t;
    return x < 6 ? 2 * u * u - 12 * t * u + 2 * t * t : 2 * u * u + 20 * t * u + 2 * t * t;
  };
  g.fillStyle(A.syrupSoft, 1);
  for (let x = -14; x < 26; x += 1) {
    const dy = Math.sqrt(Math.max(0, 20 * 20 - (x + 0.5 - 6) ** 2));
    const top = Math.max(wave(x), -dy);
    if (top < dy) g.fillRect(x, top, 1.3, dy - top);
  }
  for (const [x, y, r] of [[-4, 9, 3], [8, 12, 2.4], [14, 6, 3.2], [2, 15, 1.8]]) shCirc(g, x, y, r, 0xffffff, null, 0, 0.75);
  shArc(g, 6, 0, 22, Math.PI * 1.08, Math.PI * 1.55, 0xffffff, 3.5, 0.7);
  shArc(g, 6, 0, 22, -0.5, 0.5, COLORS.gold, 3);
  // пробка и пар сзади-сверху
  shRR(g, -4, -28, 14, 7, 3, COLORS.gold, COLORS.goldEdge, 1.5);
  for (const [x, y, r] of [[-8, -34, 3.5], [2, -38, 2.6]]) shCirc(g, x, y, r, 0xffffff, null, 0, 0.45);
}

function drawFizz(g: Gfx, lv: number): void {
  const pink = COLORS.fizz;
  const dk = COLORS.fizzDark;
  const bubbles = (list: readonly (readonly [number, number, number])[]): void => {
    for (const [x, y, r] of list) shCirc(g, x, y, r, 0xffffff, null, 0, 0.88);
  };
  if (lv <= 1) {
    // Шипучка: розовая круглая таблетка с пузырьками и тёмным жерлом
    g.fillStyle(COLORS.fizz, 1).fillCircle(10, 0, 20);
    g.lineStyle(3, COLORS.fizzDark, 1).strokeCircle(10, 0, 20);
    g.fillStyle(COLORS.fizzDark, 1).fillCircle(27, 0, 8);
    g.fillStyle(0xffffff, 0.85).fillCircle(4, -9, 4).fillCircle(10, 7, 3).fillCircle(-3, 3, 2.5);
    return;
  }
  if (lv === 2) {
    // раструб и бороздка
    shPoly(g, [[20, -10], [40, -18], [40, 18], [20, 10]], dk, A.fizzBrown, 1.5);
    shCirc(g, 4, 0, 21, pink, dk, 3);
    shLine(g, 4, -21, 4, 21, dk, 2.5, 0.8);
    shRR(g, 38, -20, 7, 40, 3, A.fizzLight, dk, 2);
    shEll(g, 43, 0, 2.5, 14, A.fizzHole);
    bubbles([[-4, -10, 4.2], [12, 8, 3.2], [-2, 10, 2.6], [10, -12, 2.4]]);
    shCirc(g, 53, -9, 3.2, 0xffffff, null, 0, 0.8);
    shCirc(g, 56, 6, 2.4, 0xffffff, null, 0, 0.8);
    return;
  }
  if (lv === 3) {
    // две таблетки, болты, горящий раструб, запал
    shPath(g, [[-14, -14], ...shQuad([-14, -14], [-18, -28], [-26, -24], 5), ...shQuad([-26, -24], [-30, -22], [-26, -30], 5)], 0xe8f1ff, 2.5);
    glowCircle(g, -26, -31, 7, A.glowOrange, 6, 0.35);
    shStar(g, -26, -31, 7, COLORS.hit);
    shCirc(g, -8, 0, 17, pink, dk, 3);
    shRR(g, 4, -24, 7, 48, 3, A.bolt, A.rivet, 1.5);
    for (const y of [-18, 18]) shCirc(g, 7.5, y, 2, A.rivet);
    shPoly(g, [[30, -11], [46, -22], [46, 22], [30, 11]], dk, A.fizzBrown, 1.5);
    shCirc(g, 14, 0, 21, pink, dk, 3);
    shRR(g, 8, -29, 8, 7, 2, A.clamp, dk, 1.5);
    shRR(g, 8, 22, 8, 7, 2, A.clamp, dk, 1.5);
    shRR(g, 44, -23, 7, 46, 3, A.fizzLight, dk, 2);
    shEll(g, 48, 0, 3, 16, A.fizzHole);
    glowRR(g, 45, -14, 6, 28, 3, 0xff9f43, 12, 0.5);
    shEll(g, 48, 0, 3, 14, A.fire);
    shEll(g, 48, 0, 2.4, 10, 0xff9f43);
    shEll(g, 48, 0, 1.6, 5, COLORS.hit);
    bubbles([[8, -9, 4], [18, 8, 3], [6, 7, 2.4]]);
    shCirc(g, -10, -5, 3.4, 0xffffff, null, 0, 0.88);
    return;
  }
  // уровень 4: бомба с шипами, светящиеся трещины, кислотная пена
  for (const s of [-1, 1]) {
    for (const k of [1, 2]) shPoly(g, shRot([[16, -7], [34, 0], [16, 7]], 6, 0, s * k * 0.62), dk, A.fizzLight, 1.5);
  }
  glowRR(g, 28, -16, 9, 32, 4, COLORS.acid, 12, 0.45);
  shRR(g, 28, -16, 9, 32, 4, dk, A.fizzLight, 2);
  // шар с «объёмом»: светлее вверху слева
  shCirc(g, 6, 0, 24, A.fizzShade, dk, 3.5);
  shCirc(g, 6, 0, 21, pink);
  shCirc(g, 1, -6, 15, A.fizzBright, null, 0, 0.55);
  // светящиеся трещины
  const cracks: Pt[][] = [
    [[-14, -12], [-6, -4], [-10, 4], [0, 10], [-2, 22]],
    [[-6, -4], [4, -12], [8, -24]],
    [[0, 10], [12, 8], [20, 16]],
  ];
  for (const c of cracks) shPath(g, c, COLORS.acid, 7, 0.14);
  for (const c of cracks) shPath(g, c, COLORS.acid, 2.4);
  for (const [x, y] of [[-8, -16], [-10, 14], [14, -18]]) shCirc(g, x, y, 2.2, A.bolt, A.rivet, 1);
  // кислотное жерло и пена
  shCirc(g, 36, 0, 22, COLORS.acid, null, 0, 0.1);
  shCirc(g, 36, 0, 17, COLORS.acid, null, 0, 0.2);
  shCirc(g, 36, 0, 12, COLORS.acid, null, 0, 0.3);
  // сопло светлое, как заклёпка: тёмное сопло с бликом читалось как глаз (решение владельца 28 октября 2026, сообщение 4, п. 2.2)
  shCirc(g, 33, 0, 8, NOZZLE_LIGHT, COLORS.acid, 2);
  for (const [x, y, r] of [[46, -10, 5.5], [52, 4, 4.5], [47, 12, 3.4], [56, -4, 3]]) {
    shCirc(g, x, y, r, 0xffffff, COLORS.acid, 1.5, 0.9);
  }
  shStar(g, -16, -22, 8, COLORS.hit);
}

function drawSyringe(g: Gfx, lv: number): void {
  const E = COLORS.syringeEdge;
  const W = COLORS.syringe;
  const N = COLORS.needle;
  const needle = (x0: number, x1: number, w: number): void => shPoly(g, [[x0, -w], [x1, 0], [x0, w]], W, E, 1.5);
  const ticks = (x0: number, n: number, step: number, y0: number, y1: number): void => {
    for (let i = 0; i < n; i++) shLine(g, x0 + i * step, y0, x0 + i * step, y1, A.rivet, i % 2 ? 1.2 : 1.8);
  };
  if (lv <= 1) {
    // Шприц: светлый корпус с бирюзовой жидкостью, поршень сзади, игла спереди
    g.fillStyle(COLORS.syringe, 1).fillRoundedRect(-10, -9, 52, 18, 6);
    g.lineStyle(2, COLORS.syringeEdge, 1).strokeRoundedRect(-10, -9, 52, 18, 6);
    g.fillStyle(COLORS.needle, 1).fillRoundedRect(2, -5, 26, 10, 3);
    g.fillStyle(COLORS.syringeEdge, 1).fillRect(-18, -3, 9, 6).fillRoundedRect(-23, -11, 5, 22, 2);
    g.fillStyle(COLORS.syringe, 1).fillRect(42, -1.5, 10, 3);
    return;
  }
  if (lv === 2) {
    // длиннее, шкала, упор для пальцев
    shRR(g, -28, -9, 5, 18, 2, E);
    g.fillStyle(E, 1).fillRect(-23, -3, 12, 6);
    shRR(g, -14, -16, 5, 32, 2, E, A.rivet, 1);
    shRR(g, -10, -10, 54, 20, 6, W, E, 2);
    shRR(g, 0, -6, 36, 12, 3, N);
    ticks(2, 6, 7, -10, -5.5);
    shRR(g, 42, -5, 8, 10, 2, A.syringeMetal, E, 1);
    needle(50, 62, 2);
    return;
  }
  if (lv === 3) {
    // катушки, прицел, стабилизаторы, тормоз на конце
    for (const s of [-1, 1]) shPoly(g, [[-10, s * 10], [-26, s * 26], [-4, s * 12]], E, A.rivet, 2);
    shRR(g, -30, -10, 5, 20, 2, E);
    g.fillStyle(E, 1).fillRect(-25, -3, 14, 6);
    shRR(g, -14, -17, 5, 34, 2, E, A.rivet, 1);
    shRR(g, 4, -23, 24, 8, 3, A.scope, E, 1.5);
    shCirc(g, 29, -19, 4.5, N, 0xffffff, 1.2);
    shLine(g, 14, -15, 14, -11, E, 2);
    shRR(g, -10, -12, 54, 24, 7, W, E, 2);
    shRR(g, 0, -7, 38, 14, 4, N);
    ticks(2, 6, 7, -12, -8);
    for (const x of [8, 20, 32]) {
      glowRR(g, x, -15, 4, 30, 2, N, 8, 0.4);
      shRR(g, x, -15, 4, 30, 2, A.syringeWhite, N, 1.8);
    }
    shRR(g, 42, -6, 8, 12, 2, A.syringeMetal, E, 1);
    shRR(g, 49, -8, 7, 16, 2, E, A.rivet, 1.5);
    needle(56, 66, 2.4);
    return;
  }
  // уровень 4: рельсотрон — светящееся ядро, три катушки, боковые иглы, кристалл на острие
  for (const s of [-1, 1]) shPoly(g, [[-8, s * 11], [-18, s * 30], [-34, s * 30], [-22, s * 16], [-4, s * 13]], A.syringeWhite, N, 2);
  glowRing(g, -32, 0, 8, 3.5, N, 8, 0.45);
  shCirc(g, -32, 0, 8, null, N, 3.5);
  shRR(g, -26, -6, 14, 3, 1, E);
  shRR(g, -26, 3, 14, 3, 1, E);
  shRR(g, -14, -19, 5, 38, 2, E, A.rivet, 1);
  shRR(g, 2, -26, 28, 9, 3, A.scope, E, 1.5);
  glowCircle(g, 32, -21.5, 5.5, N, 8, 0.5);
  shCirc(g, 32, -21.5, 5.5, N, 0xffffff, 1.5);
  // корпус-стекло и светящаяся жидкость
  shRR(g, -10, -14, 56, 28, 8, W, E, 2);
  glowRR(g, -4, -7, 46, 14, 7, N, 12, 0.5);
  shRR(g, -4, -7, 46, 14, 7, N);
  shRR(g, -3, -6.5, 44, 6, 3, A.liquidLight, null, 0, 0.7);
  shRR(g, -3, 2, 44, 5, 2.5, A.liquidDark, null, 0, 0.55);
  // катушки
  for (const x of [4, 16, 28]) {
    glowRR(g, x, -19, 6, 38, 3, N, 8, 0.3);
    shRR(g, x, -19, 6, 38, 3, A.syringeWhite, N, 2);
    shRR(g, x + 1.5, -15, 3, 30, 1, COLORS.gold);
  }
  // боковые иглы
  for (const s of [-1, 1]) {
    shRR(g, 36, s * 17 - 2, 20, 4, 2, W, E, 1.2);
    shPoly(g, [[56, s * 17 - 2], [66, s * 17], [56, s * 17 + 2]], W, E, 1);
  }
  shRR(g, 44, -7, 10, 14, 3, A.syringeMetal, E, 1);
  needle(54, 70, 2.6);
  // кристалл на острие
  glowCircle(g, 75, 0, 9, N, 14, 0.55);
  shPoly(g, [[66, 0], [74, -6], [84, 0], [74, 6]], N, 0xffffff, 1.5);
  shPoly(g, [[70, 0], [74, -3], [78, 0], [74, 3]], 0xffffff, null, 0, 0.8);
}

/** Одна ампула, лежащая горизонтально: тело со стеклом и жидкостью, узкое горлышко и запаянный кончик. x — левый край тела, y — середина; bodyW, bodyH — тело, neck — длина горлышка. */
function ampoule(g: Gfx, x: number, y: number, bodyW: number, bodyH: number, neck: number, liquid: number = A.ampuleLiquid, edge: number = COLORS.ampuleEdge): void {
  const nh = Math.max(5, bodyH * 0.34);
  shRR(g, x + bodyW - 6, y - nh / 2, neck + 6, nh, nh / 2.5, COLORS.ampule, edge, 2);
  shPoly(g, [[x + bodyW + neck - 2, y - nh / 2], [x + bodyW + neck + nh * 1.1, y], [x + bodyW + neck - 2, y + nh / 2]], COLORS.ampule, edge, 1.5);
  shRR(g, x, y - bodyH / 2, bodyW, bodyH, bodyH / 2.2, COLORS.ampule, edge, 2);
  shRR(g, x + 4, y - bodyH / 2 + 4, bodyW - 8, bodyH - 8, Math.max(2, bodyH / 3), liquid);
  shRR(g, x + 4, y - bodyH / 2 + 4, bodyW - 8, Math.max(2, (bodyH - 8) * 0.38), 2, A.ampuleLiquidLight, null, 0, 0.55);
  shRR(g, x + bodyW * 0.18, y - bodyH / 2 + 2.5, bodyW * 0.4, 2.5, 1.2, 0xffffff, null, 0, 0.8);
}

function drawAmpule(g: Gfx, lv: number): void {
  if (lv <= 1) {
    // Ампула: голубая стеклянная колба с узким горлышком
    ampoule(g, -12, 0, 38, 26, 20);
    return;
  }
  if (lv === 2) {
    // две ампулы на скобе
    shRR(g, -16, -22, 9, 44, 4, A.bracket, COLORS.towerEdge, 2);
    ampoule(g, -10, -11, 36, 18, 22);
    ampoule(g, -10, 11, 36, 18, 22);
    shRR(g, 8, -24, 6, 48, 2, A.steel, A.rivet, 1.5);
    return;
  }
  if (lv === 3) {
    // три ампулы в обойме: большая посередине, две малые по бокам; хвост-стабилизатор
    for (const s of [-1, 1]) shPoly(g, [[-4, s * 18], [-24, s * 30], [-12, s * 12]], A.steelDark, A.rivet, 2);
    shRR(g, -20, -27, 12, 54, 5, A.bracket, COLORS.towerEdge, 2);
    ampoule(g, -10, 0, 46, 22, 28);
    ampoule(g, -6, -19, 36, 14, 22, A.ampuleLiquid);
    ampoule(g, -6, 19, 36, 14, 22, A.ampuleLiquid);
    for (const x of [6, 22]) shRR(g, x, -29, 5, 58, 2, A.steel, A.rivet, 1.5);
    shRR(g, 4, -11, 30, 5, 2, A.ampuleGold, COLORS.goldEdge, 1.2);
    return;
  }
  // уровень 4: золочёный снайперский ствол с оптикой и светящейся ампулой-патронником
  glowRR(g, -26, -14, 36, 28, 12, A.ampuleLiquid, 12, 0.4);
  ampoule(g, -26, 0, 36, 26, 8, A.ampuleLiquid, COLORS.goldEdge);
  shRR(g, -2, -9, 80, 18, 5, COLORS.gold, COLORS.goldEdge, 2);
  shRR(g, 6, -6, 66, 4, 2, 0xfff0b0, null, 0, 0.8);
  for (const x of [14, 34, 54]) shRR(g, x, -11, 5, 22, 2, A.ampuleGold, COLORS.goldEdge, 1.5);
  // дульный тормоз
  shRR(g, 74, -13, 14, 26, 4, A.steelDark, COLORS.gold, 2);
  for (const x of [77, 82]) shLine(g, x, -11, x, 11, COLORS.gold, 2);
  // оптика
  shRR(g, 4, -28, 36, 11, 5, A.scope, COLORS.gold, 2);
  shLine(g, 14, -18, 14, -9, COLORS.goldEdge, 3);
  shLine(g, 30, -18, 30, -9, COLORS.goldEdge, 3);
  glowCircle(g, 40, -22.5, 7, A.ampuleLens, 10, 0.55);
  shCirc(g, 40, -22.5, 7, A.ampuleLens, 0xffffff, 1.8);
  shCirc(g, 38, -24.5, 2.2, 0xffffff, null, 0, 0.85);
  // вспышка у дула
  shCirc(g, 90, 0, 8, A.ampuleLens, null, 0, 0.2);
  shCirc(g, 90, 0, 5, 0xffffff, null, 0, 0.5);
  shStar(g, 90, 0, 7, 0xffffff);
}

/** Горизонтальная зелёная капсула: x — левый край, y — середина; делится пополам, посередине белый крест (cross — размер креста, 0 — без креста). */
function greenCapsule(g: Gfx, x: number, y: number, w: number, h: number, cross: number): void {
  shRR(g, x, y - h / 2, w, h, h / 2, COLORS.antibiotic, COLORS.antibioticEdge, 2);
  g.fillStyle(A.capsuleDark, 1).fillRoundedRect(x + w / 2, y - h / 2, w / 2, h, { tl: 0, bl: 0, tr: h / 2, br: h / 2 });
  shRR(g, x, y - h / 2, w, h, h / 2, null, COLORS.antibioticEdge, 2);
  shRR(g, x + h * 0.4, y - h / 2 + 3, Math.max(6, w / 2 - h * 0.7), 3, 1.5, 0xffffff, null, 0, 0.6);
  if (cross > 0) {
    const cx = x + w / 2;
    shRR(g, cx - cross * 0.2, y - cross / 2, cross * 0.4, cross, 1, 0xffffff);
    shRR(g, cx - cross / 2, y - cross * 0.2, cross, cross * 0.4, 1, 0xffffff);
  }
}

function drawAntibiotic(g: Gfx, lv: number): void {
  const L = A.capsuleLight;
  const D = A.capsuleDark;
  if (lv <= 1) {
    // Антибиотик: зелёная капсула с белым крестом
    greenCapsule(g, -8, 0, 48, 26, 16);
    return;
  }
  if (lv === 2) {
    // двойная капсула на скобе
    shRR(g, -16, -21, 12, 42, 5, A.bracket, COLORS.towerEdge, 2);
    greenCapsule(g, -4, -11, 46, 18, 11);
    greenCapsule(g, -4, 11, 46, 18, 11);
    shRR(g, 8, -24, 6, 48, 2, D, A.rivet, 1.5);
    return;
  }
  if (lv === 3) {
    // капельница: пузырь с раствором сзади, трубки, капсула и капельница на конце
    shRR(g, -34, -25, 20, 22, 7, A.label, D, 2);
    shRR(g, -32, -14, 16, 9, 4, COLORS.antibiotic);
    shPath(g, [[-24, -3], ...shQuad([-24, -3], [-20, 12], [-6, 8], 6)], D, 2.5);
    shPath(g, [[-24, 3], ...shQuad([-24, 3], [-22, 20], [-4, 14], 6)], D, 2.5);
    greenCapsule(g, -6, 0, 52, 26, 15);
    shRR(g, 8, -16, 6, 32, 2, A.steel, A.rivet, 1.5);
    shRR(g, 36, -16, 6, 32, 2, A.steel, A.rivet, 1.5);
    // капельница
    shRR(g, 44, -6, 10, 12, 3, A.syringeWhite, D, 1.5);
    shPoly(g, [[54, -3], [64, 0], [54, 3]], A.syringeWhite, D, 1.2);
    shPoly(g, dropPts([68, 0], [72, 6], [68, 9], [64, 6]), COLORS.antibiotic, D, 1.2);
    return;
  }
  // уровень 4: светящиеся двойная капсула и капельница, зелёные пузыри
  glowRR(g, -4, -26, 56, 52, 12, COLORS.antibiotic, 14, 0.4);
  shRR(g, -34, -27, 22, 24, 8, A.label, D, 2);
  shRR(g, -32, -15, 18, 10, 4, L);
  glowRR(g, -32, -15, 18, 10, 4, L, 6, 0.4);
  shPath(g, [[-24, -3], ...shQuad([-24, -3], [-20, 12], [-6, 10], 6)], D, 3);
  shPath(g, [[-24, 4], ...shQuad([-24, 4], [-22, 22], [-4, 18], 6)], D, 3);
  shRR(g, -16, -27, 12, 54, 5, A.steelDark, COLORS.gold, 2);
  greenCapsule(g, -2, -14, 54, 20, 12);
  greenCapsule(g, -2, 14, 54, 20, 12);
  glowRR(g, -6, -10, 66, 20, 10, L, 10, 0.4);
  greenCapsule(g, -6, 0, 66, 20, 13);
  for (const x of [8, 22, 36]) shRR(g, x, -26, 5, 52, 2, A.syringeWhite, COLORS.gold, 1.5);
  shRR(g, 58, -6, 10, 12, 3, A.syringeWhite, COLORS.gold, 1.5);
  shPoly(g, [[68, -3], [80, 0], [68, 3]], A.syringeWhite, COLORS.gold, 1.2);
  glowCircle(g, 85, 0, 7, L, 10, 0.55);
  shPoly(g, dropPts([84, 0], [90, 6], [84, 10], [78, 6]), L, 0xffffff, 1.2);
  for (const [x, y, r] of [[-14, 24, 4], [6, 30, 3], [40, -30, 3.4], [26, 29, 2.4], [52, 24, 3]]) shCirc(g, x, y, r, A.capsuleBubble, COLORS.antibiotic, 1.2, 0.9);
}

/** Лампа: отражатель-«рупор», расширяющийся вперёд, с линзой и светящейся лампочкой; уровни добавляют рёбра, боковые лампы и золото. Смотрит вправо, поворачивается на цель. */
function drawLamp(g: Gfx, lv: number): void {
  const Y = COLORS.lamp;
  const YE = COLORS.lampEdge;
  const YL = COLORS.lampLight;
  const B = A.lampBody;
  const BD = A.lampBodyDark;
  // отражатель: x0 — задняя кромка, x1 — передняя, h0/h1 — полувысота сзади/спереди, oy — сдвиг по вертикали
  const reflector = (x0: number, x1: number, h0: number, h1: number, oy: number, fill: number, edge: number): void =>
    shPoly(g, [[x0, oy - h0], [x1, oy - h1], [x1, oy + h1], [x0, oy + h0]], fill, edge, 2);
  const lens = (x: number, oy: number, ry: number, glow: number): void => {
    glowCircle(g, x, oy, ry * 0.9, A.lampGlow, 10, glow);
    shEll(g, x, oy, 4, ry, YL, YE, 2);
  };
  if (lv <= 1) {
    // Лампа: стальной рупор с линзой и лампочкой, сзади колпачок
    shRR(g, -16, -7, 11, 14, 3, BD, A.rivet, 1.5);
    reflector(-6, 28, 9, 18, 0, B, BD);
    shCirc(g, 14, 0, 6, Y, YE, 1.5);
    lens(28, 0, 18, 0.35);
    return;
  }
  if (lv === 2) {
    // шире, рёбра жёсткости, скоба сзади, ручка
    shRR(g, -24, -14, 12, 28, 5, A.bracket, COLORS.towerEdge, 2);
    shRR(g, -14, -5, 8, 10, 2, BD, A.rivet, 1.5);
    reflector(-8, 36, 11, 22, 0, B, BD);
    for (const x of [4, 16, 28]) shLine(g, x, -11 - (x + 8) * 0.25, x, 11 + (x + 8) * 0.25, A.rivet, 2.2);
    shCirc(g, 16, 0, 7, Y, YE, 1.5);
    lens(36, 0, 22, 0.4);
    return;
  }
  if (lv === 3) {
    // три лампы: большая посередине и две малые по бокам; охлаждающие рёбра сзади
    for (const x of [-30, -24, -18]) shRR(g, x, -17, 4, 34, 2, A.steel, A.rivet, 1.2);
    shRR(g, -14, -20, 10, 40, 4, A.bracket, COLORS.towerEdge, 2);
    for (const s of [-1, 1]) {
      reflector(-4, 26, 6, 12, s * 28, B, BD);
      shCirc(g, 12, s * 28, 4, Y, YE, 1.2);
      lens(26, s * 28, 12, 0.3);
      shLine(g, -4, s * 22, -4, s * 14, A.rivet, 2.5);
    }
    reflector(-8, 40, 12, 24, 0, B, BD);
    for (const x of [6, 20]) shLine(g, x, -12 - (x + 8) * 0.25, x, 12 + (x + 8) * 0.25, A.rivet, 2.2);
    shCirc(g, 18, 0, 8, Y, YE, 1.5);
    lens(40, 0, 24, 0.45);
    return;
  }
  // уровень 4: золочёный прожектор — лучи света впереди, светящаяся линза и звезда
  for (const s of [-1, 1]) {
    reflector(-4, 28, 6, 13, s * 30, A.steelDark, COLORS.gold);
    lens(28, s * 30, 13, 0.4);
  }
  for (const x of [-30, -24, -18]) shRR(g, x, -19, 4, 38, 2, A.steelDark, COLORS.gold, 1.2);
  shRR(g, -14, -22, 10, 44, 4, A.steelDark, COLORS.gold, 2);
  glowRR(g, -8, -18, 50, 36, 10, A.lampGlow, 14, 0.35);
  reflector(-8, 42, 13, 26, 0, COLORS.gold, COLORS.goldEdge);
  for (const x of [6, 20, 32]) shRR(g, x - 1.5, -14 - (x + 8) * 0.25, 3, 28 + (x + 8) * 0.5, 1, A.steelDark, COLORS.goldEdge, 1);
  shCirc(g, 20, 0, 9, YL, COLORS.goldEdge, 1.5);
  glowCircle(g, 20, 0, 9, A.lampGlow, 10, 0.6);
  lens(42, 0, 26, 0.6);
  // лучи света веером перед линзой
  shPoly(g, [[46, 0], [96, -30], [96, 30]], Y, null, 0, 0.1);
  shPoly(g, [[46, 0], [92, -18], [92, 18]], Y, null, 0, 0.14);
  shPoly(g, [[46, 0], [86, -8], [86, 8]], YL, null, 0, 0.2);
  shCirc(g, 50, 0, 9, YL, null, 0, 0.35);
  shStar(g, 48, 0, 12, 0xffffff);
}

/** Одна витаминная таблетка (круглая, оранжевая): блик и белый крест; arm — длина луча креста. */
function vitaminTablet(g: Gfx, cx: number, cy: number, r: number, edge: number = COLORS.vitaminEdge): void {
  shCirc(g, cx, cy, r, COLORS.vitamin, edge, 2.5);
  shCirc(g, cx, cy, r * 0.62, A.vitaminLight, null, 0, 0.5);
  // крест с длинными лучами: центр закрыт втулкой башни, поэтому лучи должны выходить за неё
  const arm = r * 0.84;
  shRR(g, cx - arm * 0.17, cy - arm, arm * 0.34, arm * 2, 2, 0xffffff);
  shRR(g, cx - arm, cy - arm * 0.17, arm * 2, arm * 0.34, 2, 0xffffff);
  shCirc(g, cx - r * 0.4, cy - r * 0.46, r * 0.16, 0xffffff, null, 0, 0.7);
}

/** Витамин: оранжевая таблетка с крестом (усилитель — симметричный значок, не поворачивается); уровни добавляют листики, скрещённые капсулы, золото и искры. */
function drawVitamin(g: Gfx, lv: number): void {
  const capsule = (angle: number, fill: number, edge: number): void =>
    shPoly(g, shRot([[-31, -4], [-25, -10], [25, -10], [31, -4], [31, 4], [25, 10], [-25, 10], [-31, 4]], 0, 0, angle), fill, edge, 2);
  if (lv <= 1) {
    vitaminTablet(g, 0, 0, 21);
    return;
  }
  if (lv === 2) {
    // четыре зелёных листика по сторонам
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      shPoly(g, shRot([[24, 0], [33, -6], [42, 0], [33, 6]], 0, 0, a), A.vitaminGreen, A.capsuleDark, 1.5);
    }
    vitaminTablet(g, 0, 0, 22);
    return;
  }
  if (lv === 3) {
    // две скрещённые капсулы под таблеткой и пузырьки
    capsule(Math.PI / 4, COLORS.vitamin, COLORS.vitaminEdge);
    capsule(-Math.PI / 4, A.vitaminLight, COLORS.vitaminEdge);
    for (const [x, y, r] of [[-34, 0, 4], [34, 0, 4], [0, -36, 3.4], [0, 36, 3.4]]) shCirc(g, x, y, r, A.vitaminGreen, A.capsuleDark, 1.2);
    vitaminTablet(g, 0, 0, 20);
    return;
  }
  // уровень 4: золотые капсулы, светящееся кольцо и восемь искр
  glowRing(g, 0, 0, 30, 3, A.lampGlow, 12, 0.5);
  capsule(Math.PI / 4, COLORS.gold, COLORS.goldEdge);
  capsule(-Math.PI / 4, A.vitaminLight, COLORS.goldEdge);
  shCirc(g, 0, 0, 30, null, COLORS.gold, 2.5);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    shStar(g, Math.cos(a) * 40, Math.sin(a) * 40, i % 2 === 0 ? 7 : 5, 0xffffff);
  }
  glowCircle(g, 0, 0, 22, COLORS.vitamin, 12, 0.5);
  vitaminTablet(g, 0, 0, 22, COLORS.goldEdge);
}

/** Снежинка: три диаметра длиной 2R под углами 0°, 60°, 120° (от rot) с боковыми «ёлочками»; edge — тёмная обводка под линиями (null — без неё). */
function snowflake(g: Gfx, R: number, lw: number, color: number, edge: number | null, rot = 0): void {
  const draw = (width: number, c: number): void => {
    for (let k = 0; k < 6; k++) {
      const a = rot + (k * Math.PI) / 3;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      shLine(g, 0, 0, ux * R, uy * R, c, width);
      for (const side of [-1, 1]) {
        const b = a + side * 0.85;
        shLine(g, ux * R * 0.62, uy * R * 0.62, ux * R * 0.62 + Math.cos(b) * R * 0.3, uy * R * 0.62 + Math.sin(b) * R * 0.3, c, width * 0.8);
      }
    }
  };
  if (edge !== null) draw(lw + 2.5, edge);
  draw(lw, color);
}

/** Правильный шестиугольник радиуса r (вершина смотрит вправо), повёрнутый на rot. */
function hexagon(r: number, rot = 0): Pt[] {
  return Array.from({ length: 6 }, (_, i) => [Math.cos(rot + (i * Math.PI) / 3) * r, Math.sin(rot + (i * Math.PI) / 3) * r] as Pt);
}

/** Холод: ледяной кристалл-снежинка (симметричный, на цель поворачивается без вреда); уровни добавляют осколки льда, вторую снежинку, золото и искры. */
function drawFrost(g: Gfx, lv: number): void {
  const F = COLORS.frost;
  const FE = COLORS.frostEdge;
  const FL = COLORS.frostLight;
  const shards = (inner: number, outer: number, wid: number, fill: number, edge: number, rot = Math.PI / 6): void => {
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      shPoly(g, shRot([[inner, -wid], [outer, 0], [inner, wid]], 0, 0, a), fill, edge, 1.5);
    }
  };
  if (lv <= 1) {
    // Холод: голубой шестигранный кристалл со снежинкой
    glowCircle(g, 0, 0, 16, F, 8, 0.35);
    shPoly(g, hexagon(17), F, FE, 2.5);
    snowflake(g, 24, 3, FL, FE);
    shCirc(g, 0, 0, 5.5, 0xffffff, FE, 1.5);
    return;
  }
  if (lv === 2) {
    // шесть осколков льда вокруг и большая снежинка
    shards(22, 38, 6, A.frostShard, FE);
    shPoly(g, hexagon(19), F, FE, 2.5);
    snowflake(g, 28, 3.2, FL, FE);
    shCirc(g, 0, 0, 6, 0xffffff, FE, 1.5);
    for (let i = 0; i < 6; i++) shCirc(g, Math.cos(i * Math.PI / 3) * 30, Math.sin(i * Math.PI / 3) * 30, 2.4, 0xffffff);
    return;
  }
  if (lv === 3) {
    // две снежинки (одна повёрнута), длинные осколки, снежинки-точки
    glowCircle(g, 0, 0, 24, F, 10, 0.3);
    shards(24, 46, 7, A.frostShard, FE);
    shards(22, 34, 5, F, FE, 0);
    shPoly(g, hexagon(21), F, A.frostDeep, 2.5);
    snowflake(g, 34, 3.4, FL, FE);
    snowflake(g, 22, 2.6, 0xffffff, null, Math.PI / 6);
    shCirc(g, 0, 0, 7, 0xffffff, FE, 2);
    for (let i = 0; i < 6; i++) shCirc(g, Math.cos(i * Math.PI / 3 + 0.5) * 42, Math.sin(i * Math.PI / 3 + 0.5) * 42, 2.6, 0xffffff, FE, 1);
    return;
  }
  // уровень 4: золочёный ледяной цветок — светящееся кольцо, золотые и ледяные шипы, большая снежинка, искры
  glowRing(g, 0, 0, 36, 3, F, 14, 0.55);
  shards(26, 56, 7.5, A.frostShard, COLORS.gold);
  shards(24, 44, 6, COLORS.gold, COLORS.goldEdge, 0);
  glowCircle(g, 0, 0, 24, F, 12, 0.4);
  shPoly(g, hexagon(23), A.frostMid, COLORS.gold, 3);
  shPoly(g, hexagon(15, Math.PI / 6), F, null, 0, 0.6);
  snowflake(g, 40, 3.6, 0xffffff, A.frostDeep);
  snowflake(g, 24, 2.6, FL, A.frostDeep, Math.PI / 6);
  glowCircle(g, 0, 0, 7, 0xffffff, 6, 0.5);
  shCirc(g, 0, 0, 8, 0xffffff, COLORS.gold, 2);
  for (let i = 0; i < 6; i++) shStar(g, Math.cos(i * Math.PI / 3 + Math.PI / 6) * 52, Math.sin(i * Math.PI / 3 + Math.PI / 6) * 52, i % 2 === 0 ? 7 : 5, 0xffffff);
}

/** Полоса пластыря длиной len и толщиной th, повёрнутая на angle вокруг (cx, cy): телесная липучка с дырочками. */
function plasterStrip(g: Gfx, cx: number, cy: number, len: number, th: number, angle: number, fill: number = COLORS.patch, edge: number = COLORS.patchEdge): void {
  shPoly(g, shRot(shBox(-len / 2, -th / 2, len, th), cx, cy, angle), fill, edge, 2);
  for (const sx of [-1, 1]) {
    for (const dy of [-0.26, 0.26]) {
      const [[x, y]] = shRot([[sx * len * 0.37, dy * th]], cx, cy, angle);
      shCirc(g, x, y, Math.max(1.4, th * 0.07), A.patchHole);
    }
  }
}

/** Марлевая прокладка (светлый квадрат) с красным крестиком, повёрнутая на angle вокруг (cx, cy). */
function gauzePad(g: Gfx, cx: number, cy: number, size: number, angle: number, edge: number = COLORS.patchEdge, cross: number = A.patchRed): void {
  shPoly(g, shRot(shBox(-size / 2, -size / 2, size, size), cx, cy, angle), COLORS.patchPad, edge, 1.8);
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const [[x0, y0], [x1, y1]] = shRot([[-dx * size * 0.24, -dy * size * 0.24], [dx * size * 0.24, dy * size * 0.24]], cx, cy, angle);
    shLine(g, x0, y0, x1, y1, cross, Math.max(2, size * 0.1));
  }
}

/** Пластырь: телесная липучка с марлевой прокладкой; уровни добавляют вторую и третью полосы, рулон бинта, золото и красное свечение. Смотрит на цель, как остальные. */
function drawPatch(g: Gfx, lv: number): void {
  const E = COLORS.patchEdge;
  if (lv <= 1) {
    // Пластырь: одна полоса и прокладка
    plasterStrip(g, 14, 0, 60, 26, 0);
    gauzePad(g, 14, 0, 20, 0);
    return;
  }
  if (lv === 2) {
    // две полосы крест-накрест
    plasterStrip(g, 14, 0, 62, 24, -0.42);
    plasterStrip(g, 14, 0, 62, 24, 0.42);
    gauzePad(g, 14, 0, 22, 0);
    return;
  }
  if (lv === 3) {
    // три полосы веером и рулон бинта сзади
    shCirc(g, -26, 0, 15, COLORS.patchPad, E, 2.5);
    shCirc(g, -26, 0, 9, null, E, 1.6);
    shCirc(g, -26, 0, 4, COLORS.patchPad, E, 1.2); // центр рулона светлый: тёмная точка читалась как глаз (решение владельца 28 октября 2026, сообщение 2, п. 2)
    plasterStrip(g, 20, 0, 66, 22, -0.62);
    plasterStrip(g, 20, 0, 66, 22, 0.62);
    plasterStrip(g, 20, 0, 70, 24, 0);
    gauzePad(g, 20, 0, 24, 0);
    return;
  }
  // уровень 4: золочёные полосы, золотой рулон, светящаяся красная метка и искры
  glowCircle(g, 18, 0, 34, A.patchRed, 14, 0.25);
  shCirc(g, -28, 0, 17, COLORS.gold, COLORS.goldEdge, 2.5);
  shCirc(g, -28, 0, 11, COLORS.patchPad, COLORS.goldEdge, 1.8);
  shCirc(g, -28, 0, 5, COLORS.patchPad, COLORS.goldEdge, 1.2); // центр рулона светлый (сообщение 2 от 28 октября 2026, п. 2)
  for (const ang of [-0.78, 0.78, -0.3, 0.3]) plasterStrip(g, 22, 0, 74, 22, ang, A.patchStrip, COLORS.goldEdge);
  plasterStrip(g, 22, 0, 80, 26, 0, COLORS.patch, COLORS.gold);
  gauzePad(g, 22, 0, 28, 0, COLORS.gold);
  glowCircle(g, 22, 0, 8, A.patchRed, 8, 0.45);
  for (const [x, y, r] of [[58, -22, 7], [60, 20, 5], [-4, -32, 5]]) shStar(g, x, y, r, 0xffffff);
}

// ---------------------------------------------------------------- Сыворотка и Спрей (этап 7, пачка 1)

/** Антитело — знак «Y» (ствол назад, две ветви вперёд) в точке (cx, cy), размер s, повёрнуто на angle; тёмная обводка под линиями. */
function antibodyMark(g: Gfx, cx: number, cy: number, s: number, angle: number, color: number, edge: number): void {
  const pts = shRot([[-s * 0.55, 0], [0, 0], [s * 0.5, -s * 0.45], [s * 0.5, s * 0.45]], cx, cy, angle);
  const [a, b, c, d] = pts;
  for (const [w, col] of [[Math.max(3, s * 0.3) + 2.4, edge], [Math.max(3, s * 0.3), color]] as [number, number][]) {
    shLine(g, a[0], a[1], b[0], b[1], col, w);
    shLine(g, b[0], b[1], c[0], c[1], col, w);
    shLine(g, b[0], b[1], d[0], d[1], col, w);
  }
}

/** Флакон сыворотки: стеклянная колба вдоль оси angle от (cx, cy), длина len, ширина w; задняя часть — крышка, передняя — жидкость со знаком антитела. */
function serumVial(g: Gfx, cx: number, cy: number, len: number, w: number, angle: number, cap: number = A.serumCap, edge: number = COLORS.serumEdge, mark: number = 0xffffff): void {
  shPoly(g, shRot(shBox(-len / 2, -w / 2, len, w), cx, cy, angle), A.serumGlass, edge, 2);
  shPoly(g, shRot(shBox(-len * 0.18, -w / 2 + 3, len * 0.64, w - 6), cx, cy, angle), COLORS.serum, null, 0);
  shPoly(g, shRot(shBox(-len / 2 - 6, -w / 2 - 2, 12, w + 4), cx, cy, angle), cap, edge, 2);
  const [[mx, my]] = shRot([[len * 0.14, 0]], cx, cy, angle);
  antibodyMark(g, mx, my, w * 0.62, angle, mark, edge);
  const [[hx, hy], [hx2, hy2]] = shRot([[-len * 0.12, -w / 2 + 4], [len * 0.4, -w / 2 + 4]], cx, cy, angle);
  shLine(g, hx, hy, hx2, hy2, 0xffffff, 2, 0.55);
}

/** Сыворотка: флакон с антителами; уровни добавляют второй и третий флакон, кольцо антител, золото и свечение. */
function drawSerum(g: Gfx, lv: number): void {
  const E = COLORS.serumEdge;
  if (lv <= 1) {
    serumVial(g, 12, 0, 56, 24, 0);
    return;
  }
  if (lv === 2) {
    shRR(g, -22, -24, 10, 48, 4, A.bracket, COLORS.towerEdge, 2);
    serumVial(g, 14, -12, 54, 20, 0);
    serumVial(g, 14, 12, 54, 20, 0);
    return;
  }
  if (lv === 3) {
    glowCircle(g, 16, 0, 26, COLORS.serum, 10, 0.25);
    serumVial(g, 14, 0, 58, 20, -0.5);
    serumVial(g, 14, 0, 58, 20, 0.5);
    serumVial(g, 18, 0, 62, 24, 0);
    for (const [x, y] of [[-24, -22], [-24, 22]]) antibodyMark(g, x, y, 10, Math.PI, COLORS.serumLight, E);
    return;
  }
  // уровень 4: золотые крышки, светящаяся жидкость, антитела по кругу и искры
  glowCircle(g, 18, 0, 34, COLORS.serum, 14, 0.35);
  serumVial(g, 14, 0, 60, 20, -0.62, COLORS.gold, COLORS.goldEdge);
  serumVial(g, 14, 0, 60, 20, 0.62, COLORS.gold, COLORS.goldEdge);
  serumVial(g, 20, 0, 66, 26, 0, COLORS.gold, COLORS.goldEdge, COLORS.gold);
  for (const [x, y, a] of [[-26, -26, Math.PI * 1.25], [-26, 26, Math.PI * 0.75], [-34, 0, Math.PI]]) antibodyMark(g, x, y, 11, a, COLORS.serumLight, COLORS.goldEdge);
  for (const [x, y, r] of [[58, -20, 6], [60, 18, 5]]) shStar(g, x, y, r, 0xffffff);
}

/** Сопло спрея вдоль оси angle от (cx, cy): головка и тонкий наконечник; tip — цвет наконечника. */
function sprayNozzle(g: Gfx, cx: number, cy: number, angle: number, len = 26, tip: number = A.rivet, edge: number = COLORS.sprayEdge): void {
  shPoly(g, shRot(shBox(0, -7, len, 14), cx, cy, angle), COLORS.spray, edge, 2);
  shPoly(g, shRot(shBox(len, -4, 9, 8), cx, cy, angle), tip, edge, 1.6);
}

/** Облачко брызг впереди сопла (точки) — от (cx, cy) по оси angle. */
function sprayMist(g: Gfx, cx: number, cy: number, angle: number, color: number = A.sprayMist): void {
  for (const [d, off, r] of [[8, 0, 3], [15, -5, 2.4], [15, 5, 2.4], [22, 0, 2.2]] as const) {
    const [[x, y]] = shRot([[d, off]], cx, cy, angle);
    shCirc(g, x, y, r, color, null, 0, 0.85);
  }
}

/** Баллон спрея: круглый бак сзади (центр (x, 0), радиус r) с поясом. */
function sprayTank(g: Gfx, x: number, r: number, band: number = COLORS.sprayEdge, fill: number = A.sprayBody): void {
  shCirc(g, x, 0, r, fill, COLORS.sprayEdge, 2.5);
  shArc(g, x, 0, r - 5, Math.PI * 0.6, Math.PI * 1.4, band, 3.5);
  shArc(g, x, 0, r - 4, Math.PI * 1.15, Math.PI * 1.4, 0xffffff, 3, 0.4);
}

/** Спрей: баллон с соплом и облачком брызг; уровни добавляют второе и третье сопло, золото и свечение. */
function drawSpray(g: Gfx, lv: number): void {
  if (lv <= 1) {
    sprayTank(g, -12, 18);
    sprayNozzle(g, 4, 0, 0);
    sprayMist(g, 40, 0, 0);
    return;
  }
  if (lv === 2) {
    sprayTank(g, -14, 20);
    sprayNozzle(g, 2, -9, 0, 28);
    sprayNozzle(g, 2, 9, 0, 28);
    sprayMist(g, 41, -9, 0);
    sprayMist(g, 41, 9, 0);
    return;
  }
  if (lv === 3) {
    sprayTank(g, -16, 22, COLORS.spray);
    sprayNozzle(g, 2, 0, -0.45, 28);
    sprayNozzle(g, 2, 0, 0.45, 28);
    sprayNozzle(g, 4, 0, 0, 32);
    sprayMist(g, 47, 0, 0);
    return;
  }
  // уровень 4: золотой пояс бака, золотые наконечники, светящиеся брызги и искры
  glowCircle(g, 30, 0, 30, COLORS.spray, 14, 0.3);
  sprayTank(g, -18, 24, COLORS.gold);
  sprayNozzle(g, 2, 0, -0.55, 30, COLORS.gold, COLORS.goldEdge);
  sprayNozzle(g, 2, 0, 0.55, 30, COLORS.gold, COLORS.goldEdge);
  sprayNozzle(g, 4, 0, 0, 36, COLORS.gold, COLORS.goldEdge);
  sprayMist(g, 51, 0, 0, 0xffffff);
  for (const [x, y, r] of [[56, -24, 6], [58, 22, 5]]) shStar(g, x, y, r, 0xffffff);
}

// ---------------------------------------------------------------- Пробиотик и Капельница (этап 7, пачка 2)

/** Полезная палочка (лактобактерия) — короткая скруглённая полоска в точке (cx, cy), повёрнутая на angle. Лица нет. */
function goodRod(g: Gfx, cx: number, cy: number, len: number, angle: number, fill: number = A.probioticRod, edge: number = COLORS.probioticEdge): void {
  shPoly(g, shRot(shBox(-len / 2, -3.2, len, 6.4), cx, cy, angle), fill, edge, 1.4);
}

/** Банка пробиотика: круглая банка (центр (cx, cy), радиус r) с крышкой сзади и палочками внутри. */
function probioticJar(g: Gfx, cx: number, cy: number, r: number, lid: number = COLORS.probiotic, edge: number = COLORS.probioticEdge): void {
  shRR(g, cx - r - 9, cy - r * 0.8, 10, r * 1.6, 3, lid, edge, 2);
  shCirc(g, cx, cy, r, A.probioticJar, edge, 2.2);
  goodRod(g, cx - r * 0.3, cy - r * 0.3, r * 0.7, 0.5);
  goodRod(g, cx + r * 0.25, cy + r * 0.2, r * 0.7, -0.4);
  goodRod(g, cx + r * 0.15, cy - r * 0.45, r * 0.5, 1.4);
  shArc(g, cx, cy, r - 3, Math.PI * 1.15, Math.PI * 1.45, 0xffffff, 2.5, 0.6);
}

/** Пробиотик: банка с полезными палочками; уровни добавляют вторую и третью банку, листья, золото и свечение. Не стреляет. */
function drawProbiotic(g: Gfx, lv: number): void {
  if (lv <= 1) {
    probioticJar(g, 6, 0, 20);
    return;
  }
  if (lv === 2) {
    probioticJar(g, -6, -12, 15);
    probioticJar(g, 14, 10, 17);
    return;
  }
  if (lv === 3) {
    glowCircle(g, 4, 0, 26, COLORS.probiotic, 10, 0.25);
    probioticJar(g, -10, -14, 14);
    probioticJar(g, -10, 16, 14);
    probioticJar(g, 16, 0, 19);
    return;
  }
  // уровень 4: золотые крышки, свечение и искры
  glowCircle(g, 4, 0, 34, COLORS.probiotic, 14, 0.35);
  probioticJar(g, -12, -16, 15, COLORS.gold, COLORS.goldEdge);
  probioticJar(g, -12, 18, 15, COLORS.gold, COLORS.goldEdge);
  probioticJar(g, 18, 0, 21, COLORS.gold, COLORS.goldEdge);
  for (const [x, y, r] of [[44, -22, 6], [46, 20, 5]]) shStar(g, x, y, r, 0xffffff);
}

/** Флакон вакцины: стеклянный флакон (центр (cx, cy), масштаб s) с крышкой сзади, жидкостью и белым медицинским крестом на этикетке. */
function vaccineVial(g: Gfx, cx: number, cy: number, s: number, cap: number = COLORS.vaccineEdge, edge: number = COLORS.vaccineEdge, liquid: number = COLORS.vaccine): void {
  shRR(g, cx - 24 * s, cy - 8 * s, 9 * s, 16 * s, 3 * s, cap, edge, 1.6);
  shRR(g, cx - 17 * s, cy - 14 * s, 34 * s, 28 * s, 9 * s, A.vaccineGlass, edge, 2);
  shRR(g, cx - 13 * s, cy - 10 * s, 26 * s, 20 * s, 6 * s, liquid, null, 0);
  shRR(g, cx - 2 * s, cy - 7.5 * s, 4 * s, 15 * s, 1.2 * s, 0xffffff, null, 0);
  shRR(g, cx - 7.5 * s, cy - 2 * s, 15 * s, 4 * s, 1.2 * s, 0xffffff, null, 0);
  shArc(g, cx, cy, 11 * s, Math.PI * 1.1, Math.PI * 1.4, 0xffffff, 2, 0.55);
}

/** Вакцина: флакон с крестом; уровни добавляют второй и третий флакон, золото и свечение. Не бьёт: метит. */
function drawVaccine(g: Gfx, lv: number): void {
  if (lv <= 1) {
    vaccineVial(g, 4, 0, 1);
    return;
  }
  if (lv === 2) {
    vaccineVial(g, 0, -12, 0.78);
    vaccineVial(g, 4, 12, 0.85);
    return;
  }
  if (lv === 3) {
    glowCircle(g, 6, 0, 26, COLORS.vaccine, 10, 0.25);
    vaccineVial(g, -6, -16, 0.7);
    vaccineVial(g, -6, 16, 0.7);
    vaccineVial(g, 14, 0, 0.9);
    return;
  }
  // уровень 4: золотые крышки, свечение и искры
  glowCircle(g, 6, 0, 32, COLORS.vaccine, 14, 0.35);
  vaccineVial(g, -8, -17, 0.72, COLORS.gold, COLORS.goldEdge);
  vaccineVial(g, -8, 17, 0.72, COLORS.gold, COLORS.goldEdge);
  vaccineVial(g, 14, 0, 1, COLORS.gold, COLORS.goldEdge);
  for (const [x, y, r] of [[42, -22, 6], [44, 20, 5]]) shStar(g, x, y, r, 0xffffff);
}

/** Таблетка сорбента: тёмная шестигранная таблетка (центр (cx, cy), радиус r) с крупинками и четырьмя светлыми стрелками внутрь — тянет к себе. */
function sorbentTab(g: Gfx, cx: number, cy: number, r: number, arrow: number = A.sorbentArrow, edge: number = COLORS.sorbentEdge): void {
  const hex: [number, number][] = [];
  for (let i = 0; i < 6; i++) hex.push([cx + Math.cos((i * Math.PI) / 3) * r, cy + Math.sin((i * Math.PI) / 3) * r]);
  shPoly(g, hex, A.sorbentCoal, edge, 2.2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const tip: [number, number] = [cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3];
    const back = r * 0.74;
    const side = 0.34;
    shPoly(g, [[cx + Math.cos(a - side) * back, cy + Math.sin(a - side) * back], tip, [cx + Math.cos(a + side) * back, cy + Math.sin(a + side) * back]], arrow, edge, 1.2);
  }
  for (const [dx, dy] of [[-0.5, 0.05], [0.15, -0.55], [0.2, 0.5]]) shRR(g, cx + dx * r - 1.6, cy + dy * r - 1.6, 3.2, 3.2, 1, 0x6b7180, null, 0);
}

/** Сорбент: тёмная таблетка со стрелками внутрь; уровни добавляют вторую и третью таблетку, золото и свечение. Не бьёт: стягивает. */
function drawSorbent(g: Gfx, lv: number): void {
  if (lv <= 1) {
    sorbentTab(g, 4, 0, 21);
    return;
  }
  if (lv === 2) {
    sorbentTab(g, -6, -12, 15);
    sorbentTab(g, 12, 10, 17);
    return;
  }
  if (lv === 3) {
    glowCircle(g, 4, 0, 26, COLORS.sorbent, 10, 0.25);
    sorbentTab(g, -10, -15, 14);
    sorbentTab(g, -10, 15, 14);
    sorbentTab(g, 15, 0, 18);
    return;
  }
  // уровень 4: золотые стрелки, свечение и искры
  glowCircle(g, 4, 0, 34, COLORS.sorbent, 14, 0.35);
  sorbentTab(g, -12, -16, 15, A.sorbentArrow, COLORS.goldEdge);
  sorbentTab(g, -12, 18, 15, A.sorbentArrow, COLORS.goldEdge);
  sorbentTab(g, 17, 0, 21, A.sorbentArrow, COLORS.goldEdge);
  for (const [x, y, r] of [[44, -22, 6], [46, 20, 5]]) shStar(g, x, y, r, 0xffffff);
}

/** Пакет капельницы: мягкий пакет (сзади) с жидкостью, трубка и капельная камера с каплей впереди (по оси x). */
function dripSet(g: Gfx, cx: number, cy: number, s: number, liquid: number = COLORS.drip, edge: number = COLORS.dripEdge, cap: number = A.dripTube): void {
  shRR(g, cx - 22 * s, cy - 16 * s, 26 * s, 32 * s, 8 * s, A.dripBag, edge, 2);
  shRR(g, cx - 19 * s, cy - 6 * s, 20 * s, 19 * s, 6 * s, liquid, null, 0);
  shRR(g, cx + 4 * s, cy - 2.5 * s, 12 * s, 5 * s, 2 * s, cap, edge, 1.4);
  shRR(g, cx + 16 * s, cy - 7 * s, 14 * s, 14 * s, 5 * s, A.dripBag, edge, 1.8);
  // капля в камере — вытянутая (круглая точка в круге читалась как глаз)
  shRR(g, cx + 22.5 * s, cy - 4.5 * s, 5 * s, 9 * s, 2.5 * s, liquid, edge, 1.2);
  shArc(g, cx - 9 * s, cy, 12 * s, Math.PI * 1.1, Math.PI * 1.45, 0xffffff, 2.2, 0.55);
}

/** Капельница: пакет с трубкой и каплей; уровни добавляют второй пакет, третий, золото и свечение. */
function drawDrip(g: Gfx, lv: number): void {
  if (lv <= 1) {
    dripSet(g, 0, 0, 1);
    return;
  }
  if (lv === 2) {
    dripSet(g, -2, -12, 0.8);
    dripSet(g, -2, 12, 0.8);
    return;
  }
  if (lv === 3) {
    glowCircle(g, 22, 0, 22, COLORS.drip, 10, 0.25);
    dripSet(g, -8, -16, 0.72);
    dripSet(g, -8, 16, 0.72);
    dripSet(g, 4, 0, 0.95);
    return;
  }
  glowCircle(g, 22, 0, 30, COLORS.drip, 14, 0.35);
  dripSet(g, -10, -18, 0.72, COLORS.drip, COLORS.goldEdge, COLORS.gold);
  dripSet(g, -10, 18, 0.72, COLORS.drip, COLORS.goldEdge, COLORS.gold);
  dripSet(g, 4, 0, 1.05, COLORS.drip, COLORS.goldEdge, COLORS.gold);
  for (const [x, y, r] of [[48, -22, 6], [50, 20, 5]]) shStar(g, x, y, r, 0xffffff);
}

// ---------------------------------------------------------------- стволы V–VIII остальных семи башен

/**
 * Свои стволы V–VIII у Шипучки, Ампулы, Антибиотика, Лампы, Витамина, Холода и Пластыря (вариант Б, решение владельца 28 октября 2026, сообщение 3, п. 3): как у Таблетки,
 * Сиропа и Шприца, ствол меняется на каждом уровне. Основа — ствол IV; знаки нарастают: V — второй заряд (вторая бомба, второй патронник, капельницы, лента на рулоне…),
 * VI — крылья, рёбра или лишние лучи, VII — светящиеся кольца цвета уровня, VIII — золото и радужные акценты. Дуло там же, где у IV. Лиц нет.
 */
function drawBarrelHigh(g: Gfx, id: TowerId, lv: number): void {
  const c = HIGH_ACCENT[lv];
  const acc = (i: number): number => accentAt(lv, i);
  /** Светящееся кольцо-катушка цвета уровня (с VII): вертикальный эллипс. */
  const coil = (x: number, y: number, rx: number, ry: number): void => {
    shEll(g, x, y, rx + 2, ry + 2, c, null, 0, 0.22);
    shEll(g, x, y, rx, ry, null, c, 2.6);
  };
  /** Золотой зубец короны (VIII): треугольник остриём наружу от (x, y) в направлении angle. */
  const crown = (x: number, y: number, angle: number, size = 7): void =>
    shPoly(g, shRot([[0, -size * 0.55], [size * 1.3, 0], [0, size * 0.55]], x, y, angle), COLORS.gold, COLORS.goldEdge, 1.4);
  if (id === 'fizz') {
    const pink = COLORS.fizz;
    const dk = COLORS.fizzDark;
    // VI: боковые баллоны с пеной
    if (lv >= 6) {
      for (const s of [-1, 1]) {
        shRR(g, -16, s * 31 - 7, 36, 14, 7, pink, dk, 2);
        shRR(g, 18, s * 31 - 5, 6, 10, 2, c, darken(c, 0.5), 1.5);
        shCirc(g, 30, s * 33, 3.4, 0xffffff, c, 1.2, 0.9);
      }
    }
    // V: вторая (задняя) бомба на перемычке цвета уровня
    shRR(g, -26, -6, 22, 12, 4, c, darken(c, 0.5), 2);
    shCirc(g, -30, 0, 15, A.fizzShade, dk, 3);
    shCirc(g, -30, 0, 12.5, pink);
    shCirc(g, -33, -4, 7, A.fizzBright, null, 0, 0.55);
    for (const [x, y] of [[-34, 6], [-26, -7]]) shCirc(g, x, y, 2, A.bolt, A.rivet, 1);
    // шипы основной бомбы: два на сторону у V, три с VI
    const spikes = lv >= 6 ? [1, 2, 3] : [1, 2];
    for (const s of [-1, 1]) {
      for (const k of spikes) shPoly(g, shRot([[16, -7], [34, 0], [16, 7]], 6, 0, s * k * (lv >= 6 ? 0.5 : 0.62)), dk, lv >= 7 ? c : A.fizzLight, 1.5);
    }
    glowRR(g, 28, -16, 9, 32, 4, lv >= 7 ? c : COLORS.acid, 12, 0.45);
    shRR(g, 28, -16, 9, 32, 4, dk, c, 2);
    shCirc(g, 6, 0, 24, A.fizzShade, dk, 3.5);
    shCirc(g, 6, 0, 21, pink);
    shCirc(g, 1, -6, 15, A.fizzBright, null, 0, 0.55);
    // кольцо цвета уровня вокруг бомбы
    shCirc(g, 6, 0, 26.5, null, c, 2.4);
    const cracks: Pt[][] = [
      [[-14, -12], [-6, -4], [-10, 4], [0, 10], [-2, 22]],
      [[-6, -4], [4, -12], [8, -24]],
      [[0, 10], [12, 8], [20, 16]],
    ];
    cracks.forEach((cr, i) => {
      const col = lv === 8 ? acc(i * 2) : COLORS.acid;
      shPath(g, cr, col, 7, 0.14);
      shPath(g, cr, col, 2.4);
    });
    // жерло и пена
    shCirc(g, 36, 0, 22, COLORS.acid, null, 0, 0.1);
    shCirc(g, 36, 0, 17, COLORS.acid, null, 0, 0.2);
    shCirc(g, 33, 0, 8, NOZZLE_LIGHT, COLORS.acid, 2); // сопло светлое, как у IV
    // VII: светящиеся кольца у жерла
    if (lv >= 7) {
      coil(42, 0, 3.6, 15);
      coil(50, 0, 3, 11);
    }
    for (const [x, y, r] of [[46, -10, 5.5], [52, 4, 4.5], [47, 12, 3.4], [56, -4, 3]]) shCirc(g, x, y, r, 0xffffff, COLORS.acid, 1.5, 0.9);
    // VIII: золотая корона задней бомбы
    if (lv === 8) for (let i = 0; i < 5; i++) crown(-30 + Math.cos(Math.PI * 0.6 + i * 0.4) * 15, Math.sin(Math.PI * 0.6 + i * 0.4) * 15, Math.PI * 0.6 + i * 0.4);
    shStar(g, -16, -22, 8, COLORS.hit);
    return;
  }
  if (id === 'ampule') {
    // VI: стабилизаторы-крылья сзади
    if (lv >= 6) {
      for (const s of [-1, 1]) shPoly(g, [[-18, s * 10], [-44, s * (lv >= 7 ? 40 : 34)], [-36, s * 16], [-44, s * 20], [-24, s * 4]], c, darken(c, 0.5), 2);
    }
    // V: два патронника вместо одного
    for (const y of [-9, 9]) {
      glowRR(g, -28, y - 9, 34, 18, 8, A.ampuleLiquid, 10, 0.35);
      ampoule(g, -28, y, 32, 17, 6, A.ampuleLiquid, COLORS.goldEdge);
    }
    shRR(g, -6, -13, 7, 26, 3, A.steelDark, c, 2);
    shRR(g, -2, -9, 80, 18, 5, COLORS.gold, COLORS.goldEdge, 2);
    shRR(g, 6, -6, 66, 4, 2, 0xfff0b0, null, 0, 0.8);
    // пояса цвета уровня на стволе (у VIII — радужные)
    [14, 34, 54].forEach((x, i) => shRR(g, x, -11, 5, 22, 2, acc(i), darken(acc(i), 0.5), 1.5));
    // VII: светящиеся катушки вокруг ствола
    if (lv >= 7) for (const x of [24, 44, 64]) coil(x, 0, 3.4, 13);
    // дульный тормоз: с VI — с прорезями цвета уровня
    shRR(g, 74, -13, 14, 26, 4, A.steelDark, COLORS.gold, 2);
    for (const x of [77, 82]) shLine(g, x, -11, x, 11, lv >= 6 ? c : COLORS.gold, 2);
    // оптика: линза цвета уровня
    shRR(g, 4, -28, 36, 11, 5, A.scope, COLORS.gold, 2);
    shLine(g, 14, -18, 14, -9, COLORS.goldEdge, 3);
    shLine(g, 30, -18, 30, -9, COLORS.goldEdge, 3);
    glowCircle(g, 40, -22.5, 7, c, 10, 0.6);
    shCirc(g, 40, -22.5, 7, c, 0xffffff, 1.8);
    shCirc(g, 38, -24.5, 2.2, 0xffffff, null, 0, 0.85);
    // VIII: золотая корона на оптике
    if (lv === 8) for (const x of [10, 18, 26]) crown(x, -28, -Math.PI / 2, 6);
    shCirc(g, 90, 0, 8, c, null, 0, 0.25);
    shCirc(g, 90, 0, 5, 0xffffff, null, 0, 0.5);
    shStar(g, 90, 0, 7, 0xffffff);
    return;
  }
  if (id === 'antibiotic') {
    const L = A.capsuleLight;
    const D = A.capsuleDark;
    glowRR(g, -4, -26, 56, 52, 12, lv >= 7 ? c : COLORS.antibiotic, 14, 0.4);
    // V: два пакета с раствором (сверху и снизу) и трубки цвета уровня
    for (const s of [-1, 1]) {
      const y0 = s < 0 ? -30 : 6;
      shRR(g, -42, y0, 22, 24, 8, A.label, D, 2);
      shRR(g, -40, y0 + 12, 18, 10, 4, L);
      shRR(g, -35, s < 0 ? -34 : 28, 8, 5, 2, c, darken(c, 0.5), 1.2);
      shPath(g, [[-24, s * 6], ...shQuad([-24, s * 6], [-18, s * 16], [-6, s * 14], 6)], c, 3);
    }
    shRR(g, -16, -27, 12, 54, 5, A.steelDark, c, 2);
    greenCapsule(g, -2, -14, 54, 20, 12);
    greenCapsule(g, -2, 14, 54, 20, 12);
    glowRR(g, -6, -10, 66, 20, 10, L, 10, 0.4);
    greenCapsule(g, -6, 0, 66, 20, 13);
    [8, 22, 36].forEach((x, i) => shRR(g, x, -26, 5, 52, 2, A.syringeWhite, lv === 8 ? acc(i) : c, 1.5));
    // VI: изогнутые трубки с раствором цвета уровня снаружи (от пакетов к носику)
    if (lv >= 6) {
      for (const s of [-1, 1]) {
        const arc: Pt[] = [[-30, s * 26], ...shQuad([-30, s * 26], [10, s * 62], [56, s * 20], 10)];
        shPath(g, arc, darken(c, 0.5), 6.5);
        shPath(g, arc, c, 3.6);
        shCirc(g, 10, s * 43, 3, 0xffffff, null, 0, 0.8);
      }
    }
    // V: капельницы на концах боковых капсул
    {
      for (const s of [-1, 1]) {
        shRR(g, 52, s * 14 - 4, 7, 8, 2, A.syringeWhite, c, 1.2);
        shPoly(g, [[59, s * 14 - 2], [66, s * 14], [59, s * 14 + 2]], A.syringeWhite, c, 1);
        shPoly(g, dropPts([69, s * 14], [72, s * 14 + 4], [69, s * 14 + 6], [66, s * 14 + 4]), L, 0xffffff, 1);
      }
    }
    // VII: светящиеся кольца вокруг средней капсулы
    if (lv >= 7) for (const x of [16, 44]) coil(x, 0, 3.2, 13);
    shRR(g, 58, -6, 10, 12, 3, A.syringeWhite, COLORS.gold, 1.5);
    shPoly(g, [[68, -3], [80, 0], [68, 3]], A.syringeWhite, COLORS.gold, 1.2);
    glowCircle(g, 85, 0, 7, c, 10, 0.55);
    shPoly(g, dropPts([84, 0], [90, 6], [84, 10], [78, 6]), L, 0xffffff, 1.2);
    // VIII: золотые зубцы на пакетах
    if (lv === 8) for (const s of [-1, 1]) for (const x of [-38, -31, -24]) crown(x, s < 0 ? -30 : 30, s * Math.PI / 2, 5);
    [[-14, 34, 4], [6, 32, 3], [40, -32, 3.4], [26, 31, 2.4], [52, 26, 3]].forEach(([x, y, r], i) => shCirc(g, x, y, r, A.capsuleBubble, lv === 8 ? acc(i) : c, 1.2, 0.9));
    return;
  }
  if (id === 'lamp') {
    const Y = COLORS.lamp;
    const YE = COLORS.lampEdge;
    const YL = COLORS.lampLight;
    const reflector = (x0: number, x1: number, h0: number, h1: number, oy: number, fill: number, edge: number): void =>
      shPoly(g, [[x0, oy - h0], [x1, oy - h1], [x1, oy + h1], [x0, oy + h0]], fill, edge, 2);
    const lens = (x: number, oy: number, ry: number, glow: number): void => {
      glowCircle(g, x, oy, ry * 0.9, A.lampGlow, 10, glow);
      shEll(g, x, oy, 4, ry, YL, YE, 2);
    };
    // VI: рёбра охлаждения сзади цвета уровня
    if (lv >= 6) for (const x of [-46, -40]) shRR(g, x, -24, 4, 48, 2, c, darken(c, 0.5), 1.2);
    // V: боковые прожекторы с кромкой цвета уровня и третий — снизу-сзади (сдвоенный ряд)
    for (const s of [-1, 1]) {
      reflector(-6, 30, 7, 15, s * 32, A.steelDark, c);
      lens(30, s * 32, 15, 0.45);
      shLine(g, 34, s * 32, 60, s * 40, c, 3, 0.35);
    }
    for (const x of [-34, -28, -22]) shRR(g, x, -19, 4, 38, 2, A.steelDark, COLORS.gold, 1.2);
    shRR(g, -16, -22, 10, 44, 4, A.steelDark, c, 2);
    glowRR(g, -8, -18, 50, 36, 10, lv >= 7 ? c : A.lampGlow, 14, 0.35);
    reflector(-8, 42, 13, 26, 0, COLORS.gold, COLORS.goldEdge);
    // пояс цвета уровня на большом отражателе
    shPoly(g, [[10, -18], [16, -20], [16, 20], [10, 18]], c, darken(c, 0.5), 1.5);
    for (const x of [24, 34]) shRR(g, x - 1.5, -14 - (x + 8) * 0.25, 3, 28 + (x + 8) * 0.5, 1, A.steelDark, COLORS.goldEdge, 1);
    // VII: светящиеся кольца на отражателе
    if (lv >= 7) coil(30, 0, 3.6, 21);
    shCirc(g, 20, 0, 9, YL, COLORS.goldEdge, 1.5);
    glowCircle(g, 20, 0, 9, A.lampGlow, 10, 0.6);
    lens(42, 0, 26, 0.6);
    // лучи: шире с уровнем; у VIII — радужные кромки
    const spread = 30 + (lv - 4) * 3;
    shPoly(g, [[46, 0], [96, -spread], [96, spread]], Y, null, 0, 0.1);
    shPoly(g, [[46, 0], [92, -18], [92, 18]], c, null, 0, 0.16);
    shPoly(g, [[46, 0], [86, -8], [86, 8]], YL, null, 0, 0.22);
    if (lv === 8) [-1, 1].forEach((s, i) => shLine(g, 50, s * 2, 96, s * spread, acc(i * 3 + 1), 2.4, 0.7));
    shCirc(g, 50, 0, 9, YL, null, 0, 0.35);
    shStar(g, 48, 0, 12 + (lv - 5), 0xffffff);
    // VIII: золотая корона на заднем колпаке
    if (lv === 8) for (const y of [-16, -6, 6, 16]) crown(-16, y, Math.PI, 6);
    return;
  }
  if (id === 'vitamin') {
    const capsule = (angle: number, fill: number, edge: number, len = 31): void =>
      shPoly(g, shRot([[-len, -4], [-len + 6, -10], [len - 6, -10], [len, -4], [len, 4], [len - 6, 10], [-len + 6, 10], [-len, 4]], 0, 0, angle), fill, edge, 2);
    glowRing(g, 0, 0, 30, 3, c, 12, 0.5);
    // VI: листья цвета уровня между капсулами
    if (lv >= 6) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 8;
        shPoly(g, shRot([[30, 0], [38, -6], [47, 0], [38, 6]], 0, 0, a), lv === 8 ? acc(i) : c, darken(c, 0.5), 1.5);
        shPoly(g, shRot([[30, 0], [38, -6], [47, 0], [38, 6]], 0, 0, a + Math.PI / 4), A.vitaminGreen, A.capsuleDark, 1.5);
      }
    }
    // V: четыре капсулы звездой (вторая пара — прямо, цвета уровня)
    capsule(0, c, darken(c, 0.5), 47);
    capsule(Math.PI / 2, lighten(c, 0.3), darken(c, 0.5), 47);
    capsule(Math.PI / 4, COLORS.gold, COLORS.goldEdge);
    capsule(-Math.PI / 4, A.vitaminLight, COLORS.goldEdge);
    shCirc(g, 0, 0, 30, null, COLORS.gold, 2.5);
    // VII: светящаяся орбита с бусинами
    if (lv >= 7) {
      glowRing(g, 0, 0, 42, 2, c, 8, 0.4);
      shCirc(g, 0, 0, 42, null, c, 2);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        shCirc(g, Math.cos(a) * 42, Math.sin(a) * 42, 3.4, lv === 8 ? acc(i) : c, 0xffffff, 1);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      shStar(g, Math.cos(a) * 40, Math.sin(a) * 40, i % 2 === 0 ? 7 : 5, 0xffffff);
    }
    glowCircle(g, 0, 0, 22, COLORS.vitamin, 12, 0.5);
    vitaminTablet(g, 0, 0, 22, COLORS.goldEdge);
    // VIII: золотая корона по кругу таблетки
    if (lv === 8) for (let i = 0; i < 8; i++) crown(Math.cos(i * Math.PI / 4 + Math.PI / 8) * 23, Math.sin(i * Math.PI / 4 + Math.PI / 8) * 23, i * Math.PI / 4 + Math.PI / 8, 5);
    return;
  }
  if (id === 'frost') {
    const F = COLORS.frost;
    const FL = COLORS.frostLight;
    const shards = (inner: number, outer: number, wid: number, fill: number, edge: number, rot: number, n = 6): void => {
      for (let i = 0; i < n; i++) {
        const a = rot + (i * 2 * Math.PI) / n;
        shPoly(g, shRot([[inner, -wid], [outer, 0], [inner, wid]], 0, 0, a), fill, edge, 1.5);
      }
    };
    glowRing(g, 0, 0, 36, 3, lv >= 7 ? c : F, 14, 0.55);
    // VI: двенадцать тонких игл цвета уровня
    if (lv >= 6) shards(30, 48, 3.2, c, darken(c, 0.5), 0, 12);
    // V: второй ряд осколков (между золотыми), острия цвета уровня
    shards(26, 50, 7.5, A.frostShard, c, Math.PI / 6);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      shCirc(g, Math.cos(a) * 46, Math.sin(a) * 46, 2.6, lv === 8 ? acc(i) : c, 0xffffff, 1);
    }
    shards(24, 42, 6, COLORS.gold, COLORS.goldEdge, 0);
    // V: шесть кристаллов цвета уровня за кольцом, напротив золотых осколков
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      shPoly(g, shRot([[38, 0], [44, -5], [50, 0], [44, 5]], 0, 0, a), lv === 8 ? acc(i) : c, 0xffffff, 1.4);
    }
    glowCircle(g, 0, 0, 24, F, 12, 0.4);
    shPoly(g, hexagon(23), A.frostMid, lv >= 7 ? c : COLORS.gold, 3);
    // VII: светящийся шестиугольник цвета уровня
    if (lv >= 7) {
      shPoly(g, hexagon(31, Math.PI / 6), null, c, 2.4);
      shPoly(g, hexagon(33, Math.PI / 6), null, c, 5, 0.2);
    }
    shPoly(g, hexagon(15, Math.PI / 6), F, null, 0, 0.6);
    snowflake(g, 40, 3.6, 0xffffff, A.frostDeep);
    snowflake(g, 24, 2.6, FL, A.frostDeep, Math.PI / 6);
    glowCircle(g, 0, 0, 7, 0xffffff, 6, 0.5);
    shCirc(g, 0, 0, 8, 0xffffff, COLORS.gold, 2);
    // VIII: золотая корона между лучами снежинки
    if (lv === 8) for (let i = 0; i < 6; i++) crown(Math.cos(i * Math.PI / 3 + Math.PI / 6) * 18, Math.sin(i * Math.PI / 3 + Math.PI / 6) * 18, i * Math.PI / 3 + Math.PI / 6, 5);
    return;
  }
  if (id === 'serum') {
    // основа — ствол IV; V: пояса цвета уровня на флаконах; VI: два флакона-крыла сзади; VII: светящиеся кольца; VIII: золотая корона из антител
    glowCircle(g, 18, 0, 34, lv >= 7 ? c : COLORS.serum, 14, 0.35);
    if (lv >= 6) for (const s of [-1, 1]) serumVial(g, -20, s * 30, 34, 16, s * 0.35, lv === 8 ? acc(s + 1) : c, COLORS.goldEdge);
    serumVial(g, 14, 0, 60, 20, -0.62, COLORS.gold, COLORS.goldEdge);
    serumVial(g, 14, 0, 60, 20, 0.62, COLORS.gold, COLORS.goldEdge);
    serumVial(g, 20, 0, 66, 26, 0, COLORS.gold, COLORS.goldEdge, COLORS.gold);
    for (const x of [4, 38]) shLine(g, x, -12, x, 12, c, 3.5);
    if (lv >= 7) for (const x of [-4, 46]) coil(x, 0, 3, 16);
    const ring = lv === 8 ? 6 : 3;
    for (let i = 0; i < ring; i++) {
      const a = Math.PI + (i - (ring - 1) / 2) * 0.42;
      antibodyMark(g, Math.cos(a) * 32, Math.sin(a) * 32, 11, a, lv === 8 ? acc(i) : COLORS.serumLight, COLORS.goldEdge);
    }
    if (lv === 8) for (let i = 0; i < 5; i++) crown(Math.cos(Math.PI * 0.6 + i * 0.2) * 44, Math.sin(Math.PI * 0.6 + i * 0.2) * 44, Math.PI * 0.6 + i * 0.2, 5);
    for (const [x, y, r] of [[58, -22, 7], [60, 20, 5]]) shStar(g, x, y, r, 0xffffff);
    return;
  }
  if (id === 'spray') {
    // основа — ствол IV; V: пояс бака цвета уровня; VI: два малых бака-крыла; VII: светящиеся кольца на соплах; VIII: золотая корона на баке
    glowCircle(g, 30, 0, 30, lv >= 7 ? c : COLORS.spray, 14, 0.3);
    if (lv >= 6) for (const s of [-1, 1]) {
      shCirc(g, -24, s * 30, 11, A.sprayBody, COLORS.sprayEdge, 2);
      shArc(g, -24, s * 30, 7, Math.PI * 0.6, Math.PI * 1.4, lv === 8 ? acc(s + 1) : c, 3);
    }
    sprayTank(g, -18, 24, c);
    sprayNozzle(g, 2, 0, -0.55, 30, COLORS.gold, COLORS.goldEdge);
    sprayNozzle(g, 2, 0, 0.55, 30, COLORS.gold, COLORS.goldEdge);
    sprayNozzle(g, 4, 0, 0, 36, COLORS.gold, COLORS.goldEdge);
    if (lv >= 7) coil(20, 0, 3, 11);
    sprayMist(g, 51, 0, 0, lv >= 7 ? c : 0xffffff);
    if (lv === 8) for (let i = 0; i < 5; i++) crown(-18 + Math.cos(Math.PI * 0.6 + i * 0.2) * 24, Math.sin(Math.PI * 0.6 + i * 0.2) * 24, Math.PI * 0.6 + i * 0.2, 5);
    for (const [x, y, r] of [[56, -24, 6], [58, 22, 5]]) shStar(g, x, y, r, 0xffffff);
    return;
  }
  if (id === 'probiotic') {
    // основа — IV; V: пояса крышек цвета уровня; VI: две малые банки-крылья; VII: светящиеся кольца; VIII: золотая корона и радужные палочки
    glowCircle(g, 4, 0, 34, lv >= 7 ? c : COLORS.probiotic, 14, 0.35);
    if (lv >= 6) for (const s of [-1, 1]) probioticJar(g, -30, s * 30, 10, lv === 8 ? acc(s + 1) : c, COLORS.goldEdge);
    probioticJar(g, -12, -16, 15, c, COLORS.goldEdge);
    probioticJar(g, -12, 18, 15, c, COLORS.goldEdge);
    probioticJar(g, 18, 0, 21, COLORS.gold, COLORS.goldEdge);
    if (lv >= 7) coil(18, 0, 3, 24);
    if (lv === 8) {
      for (let i = 0; i < 4; i++) goodRod(g, 36 + (i % 2) * 6, -12 + i * 8, 9, 0.6, acc(i), COLORS.goldEdge);
      for (let i = 0; i < 5; i++) crown(18 + Math.cos(Math.PI * 1.6 + i * 0.2) * 22, Math.sin(Math.PI * 1.6 + i * 0.2) * 22, Math.PI * 1.6 + i * 0.2, 5);
    }
    for (const [x, y, r] of [[44, -24, 6], [46, 22, 5]]) shStar(g, x, y, r, 0xffffff);
    return;
  }
  if (id === 'drip') {
    // основа — IV; V: колпачки цвета уровня; VI: два малых пакета-крыла; VII: светящиеся кольца на камере; VIII: золотая корона
    glowCircle(g, 22, 0, 30, lv >= 7 ? c : COLORS.drip, 14, 0.35);
    if (lv >= 6) for (const s of [-1, 1]) dripSet(g, -30, s * 30, 0.5, lv === 8 ? acc(s + 1) : c, COLORS.goldEdge, COLORS.gold);
    dripSet(g, -10, -18, 0.72, COLORS.drip, COLORS.goldEdge, c);
    dripSet(g, -10, 18, 0.72, COLORS.drip, COLORS.goldEdge, c);
    dripSet(g, 4, 0, 1.05, COLORS.drip, COLORS.goldEdge, COLORS.gold);
    if (lv >= 7) coil(29, 0, 3, 11);
    if (lv === 8) for (let i = 0; i < 5; i++) crown(-6 + Math.cos(Math.PI * 0.6 + i * 0.2) * 22, Math.sin(Math.PI * 0.6 + i * 0.2) * 22, Math.PI * 0.6 + i * 0.2, 5);
    for (const [x, y, r] of [[48, -24, 6], [50, 22, 5]]) shStar(g, x, y, r, 0xffffff);
    return;
  }
  if (id === 'vaccine') {
    // основа — IV; V: крышки цвета уровня; VI: два малых флакона-крыла; VII: светящиеся кольца; VIII: золотая корона
    glowCircle(g, 6, 0, 32, lv >= 7 ? c : COLORS.vaccine, 14, 0.35);
    if (lv >= 6) for (const s of [-1, 1]) vaccineVial(g, -30, s * 30, 0.48, lv === 8 ? acc(s + 1) : c, COLORS.goldEdge);
    vaccineVial(g, -8, -17, 0.72, c, COLORS.goldEdge);
    vaccineVial(g, -8, 17, 0.72, c, COLORS.goldEdge);
    vaccineVial(g, 14, 0, 1, COLORS.gold, COLORS.goldEdge);
    if (lv >= 7) coil(14, 0, 3, 22);
    if (lv === 8) for (let i = 0; i < 5; i++) crown(14 + Math.cos(Math.PI * 1.6 + i * 0.2) * 22, Math.sin(Math.PI * 1.6 + i * 0.2) * 22, Math.PI * 1.6 + i * 0.2, 5);
    for (const [x, y, r] of [[44, -24, 6], [46, 22, 5]]) shStar(g, x, y, r, 0xffffff);
    return;
  }
  if (id === 'sorbent') {
    // основа — IV; V: стрелки цвета уровня; VI: две малые таблетки-крылья; VII: светящиеся кольца; VIII: золотая корона
    glowCircle(g, 4, 0, 34, lv >= 7 ? c : COLORS.sorbent, 14, 0.35);
    if (lv >= 6) for (const s of [-1, 1]) sorbentTab(g, -30, s * 30, 10, lv === 8 ? acc(s + 1) : c, COLORS.goldEdge);
    sorbentTab(g, -12, -16, 15, c, COLORS.goldEdge);
    sorbentTab(g, -12, 18, 15, c, COLORS.goldEdge);
    sorbentTab(g, 17, 0, 21, A.sorbentArrow, COLORS.goldEdge);
    if (lv >= 7) coil(17, 0, 3, 24);
    if (lv === 8) for (let i = 0; i < 5; i++) crown(17 + Math.cos(Math.PI * 1.6 + i * 0.2) * 22, Math.sin(Math.PI * 1.6 + i * 0.2) * 22, Math.PI * 1.6 + i * 0.2, 5);
    for (const [x, y, r] of [[44, -24, 6], [46, 22, 5]]) shStar(g, x, y, r, 0xffffff);
    return;
  }
  // Пластырь
  glowCircle(g, 18, 0, 34, lv >= 7 ? c : A.patchRed, 14, 0.25);
  // рулон один, как у IV (два рулона один над другим читались как пара глаз — решение владельца 28 октября 2026, сообщение 4, п. 2.1); V: лента цвета уровня на рулоне
  shCirc(g, -28, 0, 17, COLORS.gold, COLORS.goldEdge, 2.5);
  shArc(g, -28, 0, 14, Math.PI * 0.55, Math.PI * 1.45, c, 4);
  shCirc(g, -28, 0, 11, COLORS.patchPad, c, 1.8);
  shCirc(g, -28, 0, 5, COLORS.patchPad, COLORS.goldEdge, 1.2);
  // VI: шесть полос веером вместо четырёх
  const fan = lv >= 6 ? [-0.95, 0.95, -0.62, 0.62, -0.3, 0.3] : [-0.78, 0.78, -0.3, 0.3];
  fan.forEach((ang, i) => plasterStrip(g, 22, 0, 74, 22, ang, A.patchStrip, lv === 8 ? acc(i) : c));
  plasterStrip(g, 22, 0, 80, 26, 0, COLORS.patch, COLORS.gold);
  // VII: светящиеся кольца на главной полосе
  if (lv >= 7) for (const x of [-6, 50]) coil(x, 0, 3, 15);
  gauzePad(g, 22, 0, 28, 0, COLORS.gold, lv >= 7 ? c : A.patchRed);
  glowCircle(g, 22, 0, 8, lv >= 7 ? c : A.patchRed, 8, 0.45);
  // VIII: золотая корона на рулонах
  if (lv === 8) for (let i = 0; i < 5; i++) crown(-28 + Math.cos(Math.PI * 0.6 + i * 0.2) * 17, Math.sin(Math.PI * 0.6 + i * 0.2) * 17, Math.PI * 0.6 + i * 0.2, 5);
  for (const [x, y, r] of [[58, -22, 7], [60, 20, 5], [-6, -38, 5]]) shStar(g, x, y, r, 0xffffff);
}

/** Основание башни (неподвижное, не вращается): диск, у уровней 2–4 — свои пояса, болты, шкалы; у 4-го — шипы и лужи по краю. */
function drawBase(g: Gfx, id: TowerId, lv: number): void {
  if (id === 'syrup' && lv === 4) {
    // лужи-«капли» по краю
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      glowCircle(g, Math.cos(a) * 34, Math.sin(a) * 34, 6.5, A.glowOrange, 8, 0.3);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      shCirc(g, Math.cos(a) * 34, Math.sin(a) * 34, 6.5, COLORS.syrup, COLORS.syrupDark, 1.5);
    }
  }
  if (id === 'fizz' && lv === 4) {
    // шипы мины
    for (let i = 0; i < 8; i++) {
      const a = ((22.5 + 45 * i) * Math.PI) / 180;
      if (Math.abs(Math.sin(a)) > 0.9 && Math.sin(a) > 0) continue;
      shPoly(g, shRot([[30, -7], [45, 0], [30, 7]], 0, 0, a), COLORS.fizzDark, A.fizzLight, 1.5);
    }
  }
  shCirc(g, 0, 0, 36, COLORS.tower, COLORS.towerEdge, 3);
  const at = (i: number, n: number, off: number, r: number): Pt => [Math.cos((i * Math.PI * 2) / n + off) * r, Math.sin((i * Math.PI * 2) / n + off) * r];
  if (id === 'pill') {
    if (lv === 2) shCirc(g, 0, 0, 29, null, A.steel, 3);
    if (lv === 3) {
      shCirc(g, 0, 0, 29, null, A.steel, 3);
      shCirc(g, 0, 0, 22, null, A.steelDark, 2);
      for (let i = 0; i < 6; i++) {
        const [x, y] = at(i, 6, 0.5, 29);
        shCirc(g, x, y, 2.4, COLORS.pillBlue);
      }
    }
    if (lv === 4) {
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4 + 0.08;
        shArc(g, 0, 0, 27, a0, a0 + 0.62, 0x9fd0ff, 12, 0.15);
        shArc(g, 0, 0, 27, a0, a0 + 0.62, A.plate, 8);
        shArc(g, 0, 0, 31.2, a0, a0 + 0.62, COLORS.gold, 1.5);
      }
    }
  } else if (id === 'syrup') {
    if (lv >= 2) shCirc(g, 0, 0, 29, null, lv >= 4 ? A.glowOrange : COLORS.syrupDark, 3);
    if (lv === 3) {
      for (let i = 0; i < 6; i++) {
        const [x, y] = at(i, 6, 0.3, 29);
        shCirc(g, x, y, 3.6, COLORS.syrup, COLORS.syrupDark, 1.2);
      }
    }
    if (lv === 4) {
      shCirc(g, 0, 0, 22, null, COLORS.gold, 2);
      for (let i = 0; i < 8; i++) {
        const [x, y] = at(i, 8, 0, 22);
        shCirc(g, x, y, 2.4, COLORS.gold);
      }
    }
  } else if (id === 'fizz') {
    if (lv === 2) {
      shCirc(g, 0, 0, 29, null, A.steel, 3);
      shCirc(g, -20, 20, 3.4, COLORS.fizz, null, 0, 0.8);
      shCirc(g, 18, -22, 2.6, COLORS.fizz, null, 0, 0.8);
      shCirc(g, -26, -10, 2.2, COLORS.fizz, null, 0, 0.8);
    }
    if (lv >= 3) {
      shCirc(g, 0, 0, 29, null, A.steel, 3);
      for (let i = 0; i < 8; i++) {
        const [x, y] = at(i, 8, 0.2, 29);
        shCirc(g, x, y, 2.6, lv === 4 ? COLORS.acid : A.bolt, A.boltEdge, 1);
      }
    }
  } else if (id === 'ampule') {
    // ампула: тонкие кольца; выше — капли жидкости, на 4-м — золото и голубое свечение
    if (lv >= 2) shCirc(g, 0, 0, 29, null, lv >= 4 ? COLORS.gold : A.steel, 3);
    if (lv === 3) {
      for (let i = 0; i < 6; i++) {
        const [x, y] = at(i, 6, 0.4, 29);
        shCirc(g, x, y, 3, A.ampuleLiquid, COLORS.ampuleEdge, 1.2);
      }
    }
    if (lv === 4) {
      glowRing(g, 0, 0, 23, 3, A.ampuleLiquid, 10, 0.5);
      shCirc(g, 0, 0, 23, null, A.ampuleLiquid, 3);
      for (let i = 0; i < 8; i++) {
        const [x, y] = at(i, 8, 0, 29);
        shCirc(g, x, y, 2.4, COLORS.gold, COLORS.goldEdge, 1);
      }
    }
  } else if (id === 'antibiotic') {
    // антибиотик: зелёные кольца и пузырьки; на 4-м — светящееся кольцо с крестиками
    if (lv >= 2) shCirc(g, 0, 0, 29, null, lv >= 4 ? A.capsuleLight : A.capsuleDark, 3);
    if (lv === 3) {
      for (let i = 0; i < 6; i++) {
        const [x, y] = at(i, 6, 0.3, 29);
        shCirc(g, x, y, 3.4, A.capsuleBubble, COLORS.antibiotic, 1.2);
      }
    }
    if (lv === 4) {
      glowRing(g, 0, 0, 23, 3, COLORS.antibiotic, 10, 0.5);
      shCirc(g, 0, 0, 23, null, COLORS.antibiotic, 3);
      for (let i = 0; i < 4; i++) {
        const [x, y] = at(i, 4, Math.PI / 4, 23);
        shRR(g, x - 1.5, y - 5, 3, 10, 1, 0xffffff);
        shRR(g, x - 5, y - 1.5, 10, 3, 1, 0xffffff);
      }
    }
  } else if (id === 'lamp' || id === 'vitamin' || id === 'frost' || id === 'patch' || id === 'serum' || id === 'spray' || id === 'probiotic' || id === 'drip' || id === 'vaccine' || id === 'sorbent') {
    // лампа, витамин, холод, пластырь, сыворотка и спрей: кольцо цвета башни; выше — точки, на 4-м — светящееся кольцо и золотые точки
    const main = { lamp: COLORS.lamp, vitamin: COLORS.vitamin, frost: COLORS.frost, patch: COLORS.patch, serum: COLORS.serum, spray: COLORS.spray, probiotic: COLORS.probiotic, drip: COLORS.drip, vaccine: COLORS.vaccine, sorbent: COLORS.sorbent }[id];
    const dark = { lamp: COLORS.lampEdge, vitamin: COLORS.vitaminEdge, frost: COLORS.frostEdge, patch: COLORS.patchEdge, serum: COLORS.serumEdge, spray: COLORS.sprayEdge, probiotic: COLORS.probioticEdge, drip: COLORS.dripEdge, vaccine: COLORS.vaccineEdge, sorbent: COLORS.sorbentEdge }[id];
    if (lv >= 2) shCirc(g, 0, 0, 29, null, lv >= 4 ? COLORS.gold : dark, 3);
    if (lv === 3) {
      for (let i = 0; i < 6; i++) {
        const [x, y] = at(i, 6, 0.35, 29);
        shCirc(g, x, y, 3, main, dark, 1.2);
      }
    }
    if (lv === 4) {
      glowRing(g, 0, 0, 23, 3, main, 10, 0.5);
      shCirc(g, 0, 0, 23, null, main, 3);
      for (let i = 0; i < 8; i++) {
        const [x, y] = at(i, 8, 0, 29);
        shCirc(g, x, y, 2.4, COLORS.gold, COLORS.goldEdge, 1);
      }
    }
  } else {
    // шприц: шкала по кругу
    if (lv >= 2) {
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        const l = i % 6 === 0 ? 7 : 4;
        shLine(g, Math.cos(a) * (32 - l), Math.sin(a) * (32 - l), Math.cos(a) * 32, Math.sin(a) * 32, A.rivet, 1.6);
      }
    }
    if (lv === 3) g.lineStyle(2.5, COLORS.needle, 0.55).strokeCircle(0, 0, 25);
    if (lv === 4) {
      glowRing(g, 0, 0, 25, 3, COLORS.needle, 10, 0.5);
      shCirc(g, 0, 0, 25, null, COLORS.needle, 3);
      for (let i = 0; i < 4; i++) {
        const [x, y] = at(i, 4, Math.PI / 4, 25);
        shStar(g, x, y, 5, 0xffffff);
      }
    }
  }
}

/** Запас к полуширине луча при выборе лучшего направления: бактерии идут не ровно по оси луча, а по ширине дорожки, пикселей. */
const BEAM_COVER_MARGIN = 22;

/** Лучшее направление луча для башни с такой строкой таблицы в этой точке: номер 0…AIM_STEPS-1 (где под лучом больше всего дорожки). */
export function defaultAim(cfg: { beamLengthPx: number; beamHalfWidthPx: number }, x: number, y: number): number {
  return bestBeamDirection(x, y, cfg.beamLengthPx, cfg.beamHalfWidthPx + BEAM_COVER_MARGIN);
}

/** До какого расстояния от точки (x, y) в направлении angle тянется луч: не дальше длины луча, края карты и первого зуба на линии, пикселей. */
export function beamReach(x: number, y: number, angle: number, length: number): number {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let reach = length;
  if (ux > 1e-6) reach = Math.min(reach, (WORLD.w - x) / ux);
  else if (ux < -1e-6) reach = Math.min(reach, (0 - x) / ux);
  if (uy > 1e-6) reach = Math.min(reach, (WORLD.h - y) / uy);
  else if (uy < -1e-6) reach = Math.min(reach, (0 - y) / uy);
  // зуб (глава 2) луч не пропускает
  reach = toothCut(x, y, angle, reach);
  return Math.max(0, reach);
}

/** Рисует тонкую пунктирную линию «куда смотрит луч»: вправо от начала координат, длиной length; к концу бледнеет. */
export function drawAimLine(g: Phaser.GameObjects.Graphics, length: number, alpha = 0.55): void {
  g.clear();
  paintAimLine(g, length, alpha);
}

/** Точки пунктира направления луча (без очистки рисунка). */
function paintAimLine(g: Phaser.GameObjects.Graphics, length: number, alpha = 0.55): void {
  for (let d = 52; d < length; d += 26) {
    g.fillStyle(COLORS.needle, alpha * (1 - (d / length) * 0.7)).fillCircle(d, 0, 3.2);
  }
}

/** Пунктир направления луча длиной length — готовая картинка (одна на длину, округлённую до пикселя); начало картинки — центр башни. */
function aimLineImage(scene: Phaser.Scene, image: Phaser.GameObjects.Image | null, length: number): Phaser.GameObjects.Image {
  const len = Math.max(1, Math.round(length));
  const box: ArtBox = { x: 0, y: -4, w: len + 4, h: 8 };
  const key = bakeArt(scene, `tower-aim-${len}`, box, (g) => paintAimLine(g, len), AIM_DENSITY);
  if (!image) return artImage(scene, key, box);
  setArt(image, key, box);
  return image;
}

/** Свечение под башней, усиленной в древе (первая волна): мягкий золотой круг, рисуется один раз. */
function boughtGlowImage(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const r = CONFIG.feedback.boughtGlowRadius;
  const rgb = [COLORS.gold >> 16, (COLORS.gold >> 8) & 255, COLORS.gold & 255].join(',');
  const box = squareBox(r);
  const key = bakeCanvasArt(scene, `bought-glow-${r}`, box, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
    g.addColorStop(0, `rgba(${rgb},0.95)`);
    g.addColorStop(0.55, `rgba(${rgb},0.75)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  });
  return artImage(scene, key, box);
}

/** Две изогнутые стрелки по бокам башни с лучом: левая — «повернуть против часовой», правая — «по часовой» (тап по левой/правой половине башни). */
function turnArrowsImage(scene: Phaser.Scene): Phaser.GameObjects.Image {
  return artImage(scene, bakeArt(scene, 'tower-turn', TURN_BOX, drawTurnArrows), TURN_BOX);
}

function drawTurnArrows(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3.5, COLORS.needle, 0.85).fillStyle(COLORS.needle, 0.85);
  const radius = 46;
  // dir: 1 — стрелка по часовой стрелке (справа), -1 — против (слева); center — угол середины дуги, градусы
  for (const [dir, center] of [[1, 0], [-1, 180]] as const) {
    const from = ((center - 38 * dir) * Math.PI) / 180;
    const to = ((center + 38 * dir) * Math.PI) / 180;
    g.beginPath();
    g.arc(0, 0, radius, from, to, dir < 0);
    g.strokePath();
    // наконечник в конце дуги: по касательной в сторону движения
    const px = Math.cos(to) * radius;
    const py = Math.sin(to) * radius;
    const tx = -Math.sin(to) * dir;
    const ty = Math.cos(to) * dir;
    const nx = Math.cos(to);
    const ny = Math.sin(to);
    g.fillTriangle(px + tx * 9, py + ty * 9, px + nx * 6, py + ny * 6, px - nx * 6, py - ny * 6);
  }
}

/** Цвет кольца башни по уровню: 1 — обычное, дальше серебро, золото, фиолетовый. */
const LEVEL_COLORS = [COLORS.towerEdge, 0xdfe6f5, 0xffd84d, 0xc78bff];

/** Верхняя неподвижная часть башни id уровня level — одна картинка: втулка над стволом, ядро 4-го уровня, кольцо и точки уровня под башней. */
function topTexture(scene: Phaser.Scene, id: TowerId, level: number, legacy = false, rivet = HUB_RIVET): string {
  if (isHighFrame(level, legacy)) return highTopKey(scene, id, highLevel(level), TOP_BOX);
  const lv = artLevel(level);
  const pilot = !legacy && isPilotTower(id, lv);
  if (pilot && id === 'pill' && lv === 4) return pilotTopKey(scene, TOP_BOX); // Таблетка 4 уровня: купол под глазами, кольцо и точки уровня — Canvas 2D
  const suffix = legacy && isPilotTower(id, lv) ? '-old' : '';
  const baker = (key: string, draw: (g: Phaser.GameObjects.Graphics) => void): string => (legacy ? bakeArt(scene, key, TOP_BOX, draw) : bakeStyled(scene, key, TOP_BOX, draw));
  const riv = rivet && !legacy;
  return baker(`tower-top-${legacy ? '' : 'styled-'}${id}-${lv}${suffix}${riv ? '-rivet' : ''}`, (g) => {
    // Пилот: тёмной втулки нет — вместо неё маленькая светлая заклёпка (у таблеток между глазами); с заклёпкой (HUB_RIVET, лист) — у всех башен
    if (pilot || id === 'pill' || riv) {
      shCirc(g, 0, 0, 2.6, lv >= 2 && lv < 4 ? LEVEL_COLORS[lv - 1] : 0xe9f1ff, COLORS.towerEdge, 1.2);
    } else {
      shCirc(g, 0, 0, 9, COLORS.background, COLORS.towerEdge, 2);
    }
    if (lv === 4) {
      const core = { pill: COLORS.gold, syrup: COLORS.gold, fizz: COLORS.acid, syringe: COLORS.needle, ampule: A.ampuleLiquid, antibiotic: COLORS.antibiotic, lamp: COLORS.lamp, vitamin: COLORS.vitamin, frost: COLORS.frost, patch: COLORS.patch, serum: COLORS.serum, spray: COLORS.spray, probiotic: COLORS.probiotic, drip: COLORS.drip, vaccine: COLORS.vaccine, sorbent: COLORS.sorbent }[id];
      if (id === 'pill') {
        // золотая корона вокруг втулки
        for (let i = 0; i < 8; i++) shPoly(g, shRot([[9, -4], [20, 0], [9, 4]], 0, 0, (i * Math.PI) / 4), COLORS.gold, COLORS.goldEdge, 1.2);
      }
      glowCircle(g, 0, 0, 5, core, 10, 0.5);
      shCirc(g, 0, 0, 5, core, 0xffffff, 1.5);
    } else if (lv >= 2 && id !== 'pill' && !riv) {
      shCirc(g, 0, 0, 4, LEVEL_COLORS[lv - 1]);
    }
    if (lv <= 1) return;
    const color = LEVEL_COLORS[lv - 1];
    if (lv === 4) glowRing(g, 0, 0, 40, 4, color, 8, 0.5);
    g.lineStyle(4, color, 0.95).strokeCircle(0, 0, 40);
    for (let i = 0; i < lv; i++) {
      const dx = (i - (lv - 1) / 2) * 13;
      g.fillStyle(color, 1).fillCircle(dx, 46, 5);
      g.lineStyle(1.5, 0x0b1020, 1).strokeCircle(dx, 46, 5);
    }
  });
}

function baseTexture(scene: Phaser.Scene, id: TowerId, level: number, legacy = false): string {
  if (isHighFrame(level, legacy)) return highBaseKey(scene, id, highLevel(level), BASE_BOX);
  const lv = artLevel(level);
  if (!legacy && isPilotTower(id, lv)) return pilotBaseKey(scene, id, lv, BASE_BOX);
  if (!legacy) return bakeStyled(scene, `tower-base-styled-${id}-${lv}`, BASE_BOX, (g) => drawBase(g, id, lv));
  const suffix = isPilotTower(id, lv) ? '-old' : '';
  return bakeArt(scene, `tower-base-${id}-${lv}${suffix}`, BASE_BOX, (g) => drawBase(g, id, lv));
}

/** Картинки башни: основание, ствол (в контейнере — он поворачивается на цель) и верхняя часть; уровень 1–4 — свой рисунок каждой части. */
interface TowerArt {
  base: Phaser.GameObjects.Image;
  barrel: Phaser.GameObjects.Container;
  barrelImg: Phaser.GameObjects.Image;
  top: Phaser.GameObjects.Image;
  /** Прежний рисунок пилотных башен (лист образцов). */
  legacy: boolean;
  /** Глаза Таблетки (пилот): белки и два зрачка, зрачки смотрят на цель; null у остальных башен и при выключенных глазах (theme.PILL_EYES). */
  eyes: Phaser.GameObjects.Image | null;
  pupils: Phaser.GameObjects.Image[];
  /** Светлая заклёпка вместо тёмной втулки (`HUB_RIVET`; лист образцов — всегда). */
  rivet: boolean;
  /** Свечение за стволом у V–VIII башен без своего ствола V–VIII (картинка ствола, залитая цветом уровня). */
  barrelGlow: Phaser.GameObjects.Image;
  /** Ореол уровней VII–VIII: готовая картинка под основанием, вращается целиком (без перерисовки); null — у остальных уровней и башен. */
  halo: Phaser.GameObjects.Image | null;
  /** Башня нового вида: знак лекарства на круглой плашке (null — прежний рисунок). */
  look: TowerLook | null;
}

/** Основание, ствол и верхняя часть башни в контейнере. */
function buildTowerArt(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, id: TowerId, level = 1, legacy = false, eyes: boolean = PILL_EYES, rivet = HUB_RIVET): TowerArt {
  if (hasLook(scene)) {
    const look = new TowerLook(scene, parent, id, level);
    return { base: look.base, barrel: look.barrel, barrelImg: look.weapon, barrelGlow: look.glow, top: look.shade, legacy: false, eyes: null, pupils: [], rivet, halo: null, look };
  }
  const base = artImage(scene, baseTexture(scene, id, level, legacy), BASE_BOX);
  const barrelImg = barrelImage(scene, id, level, legacy);
  // свечение цвета уровня за стволом IV (V–VIII башен без своего ствола): та же картинка, залитая цветом и чуть крупнее
  const barrelGlow = barrelImage(scene, id, level, legacy).setVisible(false);
  const barrel = scene.add.container(0, 0, [barrelGlow, barrelImg]);
  const top = artImage(scene, topTexture(scene, id, level, legacy, rivet), TOP_BOX);
  parent.add([base, barrel, top]);
  const art: TowerArt = { base, barrel, barrelImg, barrelGlow, top, legacy, eyes: null, pupils: [], rivet, halo: null, look: null };
  setBarrelGlow(scene, art, id, level);
  setHalo(scene, parent, art, level);
  // Глаза Таблетки: два белка на верхнем слое (не вращаются) и два зрачка, которые смотрят на цель; видны на уровнях пилота
  if (id === 'pill' && eyes && !legacy) {
    art.eyes = artImage(scene, pilotEyesKey(scene, 1), EYES_BOX);
    art.pupils = [artImage(scene, pilotPupilKey(scene, 1), PUPIL_BOX), artImage(scene, pilotPupilKey(scene, 1), PUPIL_BOX)];
    parent.add([art.eyes, ...art.pupils]);
    setEyesLevel(scene, art, artLevel(level));
  }
  return art;
}

/** Свечение цвета уровня за стволом IV (V–VIII у башен без своего ствола V–VIII). */
function setBarrelGlow(scene: Phaser.Scene, art: TowerArt, id: TowerId, level: number): void {
  const on = isHighFrame(level, art.legacy) && !hasHighArt(id) && !hasOwnHighBarrel(id, level, art.legacy);
  art.barrelGlow.setVisible(on);
  if (!on) return;
  setArt(art.barrelGlow, barrelTexture(scene, id, level, art.legacy), BARREL_BOX);
  art.barrelGlow.setScale(art.barrelGlow.scaleX * 1.12).setTintFill(HIGH_ACCENT[highLevel(level)]).setAlpha(0.55);
}

/** Ставит или убирает ореол башни уровня VII–VIII (картинка под основанием). */
function setHalo(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, art: TowerArt, level: number): void {
  if (!isHighFrame(level, art.legacy) || level < 7) {
    art.halo?.setVisible(false);
    return;
  }
  const key = highHaloKey(scene, highLevel(level));
  if (!art.halo) {
    art.halo = artImage(scene, key, HALO_BOX);
    parent.addAt(art.halo, 0);
  } else {
    setArt(art.halo, key, HALO_BOX);
  }
  art.halo.setVisible(true);
}

/** Показывает глаза Таблетки на всех уровнях и ставит их размер по уровню. */
function setEyesLevel(scene: Phaser.Scene, art: TowerArt, lv: number): void {
  if (!art.eyes) return;
  art.eyes.setVisible(true);
  for (const p of art.pupils) p.setVisible(true);
  setArt(art.eyes, pilotEyesKey(scene, lv), EYES_BOX);
  const e = PILL_EYE_POS[lv];
  art.pupils.forEach((p, i) => {
    setArt(p, pilotPupilKey(scene, lv), PUPIL_BOX);
    p.setPosition((i === 0 ? -1 : 1) * e.x, 0);
  });
}

/** Зрачки смотрят в сторону angle (радианы): сдвиг от центра белка на `look` пикселей. */
function lookPupils(art: TowerArt, lv: number, angle: number): void {
  if (!art.eyes || !art.eyes.visible) return;
  const e = PILL_EYE_POS[lv];
  if (!e) return;
  art.pupils.forEach((p, i) => p.setPosition((i === 0 ? -1 : 1) * e.x + Math.cos(angle) * e.look, Math.sin(angle) * e.look));
}

/** Меняет все картинки башни на рисунки уровня level. */
function setTowerArtLevel(scene: Phaser.Scene, art: TowerArt, id: TowerId, level: number): void {
  if (art.look) {
    art.look.setLevel(level);
    return;
  }
  setArt(art.base, baseTexture(scene, id, level, art.legacy), BASE_BOX);
  setArt(art.barrelImg, barrelTexture(scene, id, level, art.legacy), BARREL_BOX);
  setArt(art.top, topTexture(scene, id, level, art.legacy, art.rivet), TOP_BOX);
  if (art.base.parentContainer) setHalo(scene, art.base.parentContainer, art, level);
  setBarrelGlow(scene, art, id, level);
  setEyesLevel(scene, art, artLevel(level));
}

/** Рисует башню (основание и ствол) в контейнере; возвращает ствол — он поворачивается на цель. level (1–4) — уровень слияния, по умолчанию 1. */
export function createTowerArt(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, id: TowerId = 'pill', level = 1): Phaser.GameObjects.Container {
  return buildTowerArt(scene, parent, id, level).barrel;
}

/** Лекарство башни без основания — готовая картинка рисунка уровня I (экран «Улучшения» ставит её в ромб древа). */
export function medicineArt(scene: Phaser.Scene, id: TowerId): HTMLCanvasElement {
  return scene.textures.get(barrelTexture(scene, id, 1)).getSourceImage() as HTMLCanvasElement;
}

/**
 * Башня для листа образцов режима проверки (`?qa&artsheet`): legacy — прежний рисунок пилотных башен (до утверждения стиля), eyes — глаза у Таблетки независимо от theme.PILL_EYES.
 * В игре не используется.
 */
export function createTowerArtSample(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, id: TowerId, level: number, legacy: boolean, eyes: boolean, rivet = HUB_RIVET): Phaser.GameObjects.Container {
  return buildTowerArt(scene, parent, id, level, legacy, eyes, rivet).barrel;
}

/** Свет Лампы в плоском бою: ровный клин, к концу гаснет, по краям две тонкие нити. */
function lightConeArt(scene: Phaser.Scene, len: number, deg: number, box: ArtBox): string {
  return bakeCanvasArt(scene, `cone-light-${len}-${deg}`, box, (ctx) => {
    const half = (deg * Math.PI) / 360;
    const fade = (alpha: number): CanvasGradient => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
      for (const [at, k] of [[0, 1], [0.45, 0.62], [1, 0]]) g.addColorStop(at, `rgba(255,226,140,${alpha * k})`);
      return g;
    };
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, len, -half, half);
    ctx.closePath();
    ctx.fillStyle = fade(0.42);
    ctx.fill();
    ctx.strokeStyle = fade(0.95);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(half) * len, s * Math.sin(half) * len);
    }
    ctx.stroke();
  }, 1.5);
}

/** Конус света Лампы: готовая картинка (одна на длину и угол); вершина — в центре башни, смотрит вправо. */
function coneArt(scene: Phaser.Scene, range: number, deg: number): { key: string; box: ArtBox } {
  const len = Math.max(10, Math.round(range));
  const d = Math.max(4, Math.round(deg));
  const half = (d * Math.PI) / 360;
  const ymax = Math.ceil(len * Math.sin(Math.min(half, Math.PI / 2))) + 3;
  const box: ArtBox = { x: -3, y: -ymax, w: len + 6, h: ymax * 2 };
  if (hasLook(scene)) return { key: lightConeArt(scene, len, d, box), box };
  const key = bakeArt(scene, `cone-${len}-${d}`, box, (g) => {
    // слои света: ближе к лампе ярче (вложенные сектора)
    for (const [share, alpha] of [[1, 0.12], [0.78, 0.1], [0.56, 0.1], [0.34, 0.1]] as const) {
      const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
      for (let i = 0; i <= 14; i++) {
        const a = -half + (2 * half * i) / 14;
        pts.push({ x: Math.cos(a) * len * share, y: Math.sin(a) * len * share });
      }
      g.fillStyle(COLORS.lampLight, alpha).fillPoints(pts, true);
    }
    g.lineStyle(2, COLORS.lampLight, 0.5);
    for (const s of [-1, 1]) g.lineBetween(0, 0, Math.cos(half) * len, s * Math.sin(half) * len);
    g.lineStyle(2.5, COLORS.lampLight, 0.3).beginPath();
    g.arc(0, 0, len, -half, half);
    g.strokePath();
  });
  return { key, box };
}

/** Сколько тиков конуса башня делает за один кадр, самое большее (защита от лавины при очень длинном кадре). */
const MAX_CONE_TICKS = 8;

/**
 * Башня: стоит в клетке и сама стреляет. Способ стрельбы задан в таблице `towers` (config.ts): `targeting` — как бьёт
 * (по радиусу, по площади, лужей на дорожку, лучом), `side` — куда смотрит (любых в радиусе, только «вперёд» или только «назад»).
 * Выбор цели здесь: из бактерий в радиусе и с нужной стороны берётся та, которой до организма ближе всего по дорожкам (мутация «Охотник» —
 * самая прочная). У луча цели нет: башня смотрит туда, куда её повернул игрок (тап по половине выбранной башни — шаг 22,5°), и стреляет, когда на линии кто-то есть.
 * Что делает сам выстрел (снаряд, взрыв, лужа, очередь луча), решает сцена. Спора может «заглушить» башню: она на несколько
 * секунд темнеет и не стреляет.
 *
 * Уровень (слияние) и мутации меняют числа: все они берутся из `stats` (см. `towerStats.ts`), а не из строки таблицы.
 */
export class Tower {
  /** Строка таблицы башен (числа уровня 1): цена, способ стрельбы. */
  readonly cfg: (typeof CONFIG.towers)[TowerId];
  /** Итоговые числа башни с учётом уровня и мутаций. */
  stats: TowerStats;
  /** Уровень башни (1…MAX_TOWER_LEVEL) и все её мутации: свои и принесённые слиянием (одна и та же может повторяться — см. `mutationStack`). */
  level = 1;
  picks: string[] = [];
  /** Опыт башни в партии (план docs/tower-levels-xp-plan-2026-10-24.md, раздел 2): очки за бактерий, погибших в её зоне; при слиянии складывается. */
  xp = 0;
  /** Ранг опыта ★0–★8 (`ranks.thresholds`, не выше предела уровня игры): сцена пересчитывает его после начисления опыта (`updateRank`). */
  rank = 0;
  /** Сколько выстрелов сделала башня (для «каждого N-го выстрела» умения ранга Таблетки). */
  shotCount = 0;
  /** Пробиотик: сколько раз башня уже принесла монеты (для «Закваски» и «Микрофлоры»). */
  payouts = 0;
  /** Знак ранга: одна звезда с цифрой справа вверху башни (план, раздел 5; лист `?qa&artsheet=l`); нет до ★1. */
  private rankMark: Phaser.GameObjects.Image | null = null;
  /** Сколько порогов мутаций эта башня уже прошла выбором (свой выбор на уровнях 2 и 4; мутации, пришедшие со слиянием, порогов не закрывают). */
  private tiersDone = 0;
  /** Расстояние от башни до организма по дорожкам (по ближайшей к ней точке сети), пикселей: по нему считается «вперёд/назад». */
  readonly remaining: number;
  /** Пауза до следующего выстрела, секунды игрового времени. */
  private cooldown = 0;
  /** Отдача пилотных стволов: сколько секунд ещё идёт (0 — ствол на месте). */
  private recoilLeft = 0;
  /** На сколько пауза «перетекла» за ноль в последнем шаге игры (секунды паузы): следующая пауза после выстрела на столько короче, поэтому скорострельность не зависит от длины шага
   *  (а значит, от скорости игры ×1/×3/×5 и от кадров в секунду). Не копится, пока башне некуда стрелять: считается только на шаге, где пауза дошла до нуля. */
  private overshoot = 0;
  /** Через сколько секунд башня может снова выстрелить вхолостую. */
  private blankWait = 0;
  /** Сколько секунд башня ещё заглушена (0 — работает). */
  private disabledFor = 0;
  /** Куда смотрит луч: номер направления 0…AIM_STEPS-1 (только у башен с лучом). */
  aim = 0;
  /** Множитель паузы от ауры Витамина рядом (1 — нет; меньше — быстрее): сцена выставляет его каждый кадр. */
  auraMul = 1;
  /** Множитель урона от «Сильного усиления» Витамина рядом (1 — нет): сцена выставляет его каждый кадр (решение владельца 28 октября 2026, сообщение 3, п. 5). */
  auraDamageMul = 1;
  private boosted: { mul: number; from: TowerStats; stats: TowerStats } | null = null;

  /** Числа выстрела: с «Сильным усилением» рядом — урон, яд и ловушка сильнее (копия чисел пересчитывается, только когда меняется множитель или числа башни). */
  get fireStats(): TowerStats {
    const mul = this.auraDamageMul;
    if (mul === 1) return this.stats;
    if (!this.boosted || this.boosted.mul !== mul || this.boosted.from !== this.stats) {
      const s = this.stats;
      this.boosted = { mul, from: s, stats: { ...s, damage: s.damage * mul, dotPerSec: s.dotPerSec * mul, trapDps: s.trapDps * mul, poisonPerSec: s.poisonPerSec * mul } };
    }
    return this.boosted.stats;
  }
  /** Множитель паузы от паразита, присосавшегося к башне (1 — нет; 1,5 — пауза в полтора раза длиннее): сцена выставляет его каждый кадр. */
  latchMul = 1;
  /** Куда смотрит башня на цель, радианы (по нему считается попадание в конус Лампы). */
  lookAngle = 0;
  /** Сколько тиков конуса надо применить за этот кадр (читает сцена, когда башня «выстрелила») и только что ли включился конус (сцена играет звук). */
  coneTicks = 0;
  coneFresh = false;
  /** Башня в облаке токсина: не стреляет (сцена выставляет каждый кадр). */
  private suppressed = false;
  /** Башня в ауре Витамина с ключом «Иммунитет»: спора её не глушит, облако токсина не мешает (сцена выставляет каждый кадр). */
  immune = false;
  private coneClock = 0;
  private coneOn = false;
  private cone: Phaser.GameObjects.Image | null = null;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly barrel: Phaser.GameObjects.Container;
  private readonly container: Phaser.GameObjects.Container;
  private aimLine: Phaser.GameObjects.Image | null = null;
  private aimLine2: Phaser.GameObjects.Image | null = null;
  /** Картинки башни (основание, ствол, верх) — свои на каждый уровень слияния. */
  private readonly art: TowerArt;
  private readonly mergeTween: Phaser.Tweens.Tween;
  private readonly badgeTween: Phaser.Tweens.Tween;
  private readonly selectRing: Phaser.GameObjects.Graphics;
  private readonly mergeRing: Phaser.GameObjects.Image;
  private readonly badge: Phaser.GameObjects.Container;
  /** Свечение усиленной в древе башни, пока горит (читает и снимок режима проверки). */
  boughtGlow: Phaser.GameObjects.Image | null = null;
  private readonly scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    readonly id: TowerId,
    readonly col: number,
    readonly row: number,
    readonly x: number,
    readonly y: number,
  ) {
    this.scene = scene;
    this.cfg = CONFIG.towers[id];
    this.plainStats = computeStats(id, 1, []);
    const k0 = conditionRangeMul() * this.darkMul();
    this.stats = k0 === 1 ? this.plainStats : { ...this.plainStats, range: this.plainStats.range * k0, beamLengthPx: this.plainStats.beamLengthPx * k0 };
    this.remaining = remainingNear(x, y);
    this.container = scene.add.container(x, y);
    if (this.isBeam) {
      // Сразу смотрит туда, где под лучом больше всего дорожки; игрок потом повернёт тапом
      this.aim = defaultAim(this.stats, x, y);
      this.aimLine = aimLineImage(scene, null, 1);
      this.container.add(this.aimLine);
    }
    this.selectRing = scene.add.graphics().setVisible(false);
    this.container.add(this.selectRing);
    const art = buildTowerArt(scene, this.container, id);
    this.barrel = art.barrel;
    this.art = art;
    if (this.isCone) {
      // Конус света лежит в контейнере ствола (поворачивается вместе с ним) под рисунком лампы; виден, только пока есть цель
      const { key, box } = coneArt(scene, this.stats.range, this.stats.coneDeg);
      this.cone = artImage(scene, key, box).setVisible(false);
      if (art.look) this.cone.setBlendMode(Phaser.BlendModes.ADD);
      this.barrel.addAt(this.cone, 0);
    }
    // Красное кольцо — башня заглушена
    this.ring = ringImage(scene, 0, 0, 44, 5, COLORS.loseLine).setVisible(false);
    this.container.add(this.ring);
    // Зелёное мигающее кольцо — башню можно слить с выбранной
    this.mergeRing = ringImage(scene, 0, 0, 49, 5, COLORS.merge).setVisible(false);
    this.container.add(this.mergeRing);
    // Мигание колец и «!» идёт, только пока они видны (иначе 40 башен крутили бы 80 невидимых анимаций каждый кадр)
    this.mergeTween = scene.tweens.add({ targets: this.mergeRing, alpha: { from: 1, to: 0.35 }, duration: 380, yoyo: true, repeat: -1, paused: true });
    // Золотой «!» — можно выбрать мутацию
    const badgeBg = scene.add.circle(0, 0, 13, COLORS.gold, 1).setStrokeStyle(3, COLORS.goldEdge, 1);
    const badgeText = scene.add.text(0, 0, '!', { fontFamily: 'Arial', fontSize: '20px', fontStyle: 'bold', color: '#3a2a00' }).setOrigin(0.5);
    this.badge = scene.add.container(32, -34, [badgeBg, badgeText]).setVisible(false);
    this.container.add(this.badge);
    this.badgeTween = scene.tweens.add({ targets: this.badge, scale: { from: 0.85, to: 1.2 }, duration: 420, yoyo: true, repeat: -1, paused: true });
    if (this.aimLine) {
      // линия — под основанием башни; стрелки поворота (влево/вправо на 22,5°) — над ней
      this.container.sendToBack(this.aimLine);
      this.container.add(turnArrowsImage(scene));
      this.applyAim();
    }
    this.refreshVisuals();
    layer.add(this.container);
    // Появление: башня «вырастает» из клетки
    this.container.setScale(0.6);
    scene.tweens.add({ targets: this.container, scale: 1, duration: 180, ease: 'Back.easeOut' });
  }

  /** Бьёт ли башня лучом (тогда её направление задаёт игрок). */
  get isBeam(): boolean {
    return this.cfg.targeting === 'beam';
  }

  /** Бьёт ли башня конусом света (Лампа). */
  get isCone(): boolean {
    return this.cfg.targeting === 'cone';
  }

  /** Усиливает ли башня соседей аурой (Витамин): сама не стреляет. */
  get isAura(): boolean {
    return this.cfg.targeting === 'aura';
  }

  /** Приносит ли башня монеты в начале волны (Пробиотик): сама не стреляет. */
  get isIncome(): boolean {
    return this.cfg.targeting === 'income';
  }

  /** Угол луча, радианы. */
  get aimRad(): number {
    return aimAngle(this.aim);
  }

  /** Какой порог мутации ждёт выбора (0 — первый, 1 — второй) или null, если выбирать нечего. */
  get pendingTier(): number | null {
    // порог без вариантов (у этой башни на нём выбора нет) проходится молча
    while (this.tiersDone < unlockedTiers(this.level) && mutationOptions(this.id, this.tiersDone).length === 0) this.tiersDone++;
    return this.tiersDone < unlockedTiers(this.level) ? this.tiersDone : null;
  }

  /** Режим проверки (стресс-сцена `?qa&stress=high`): показать рисунок уровня `level` (1–8) без изменения уровня и чисел башни. */
  qaShowArtLevel(level: number): void {
    setTowerArtLevel(this.scene, this.art, this.id, level);
  }

  /** Слияние: башня становится уровнем выше и получает мутации сливаемой башни `extraPicks` (свои остаются; решение владельца 8 октября 2026), пауза до выстрела не сбрасывается. */
  upgrade(extraPicks: readonly string[] = [], extraXp = 0): void {
    this.level++;
    this.xp += extraXp;
    this.picks.push(...extraPicks);
    this.recompute();
    this.scene.tweens.add({ targets: this.container, scale: { from: 1.35, to: 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  /** Выбрать мутацию на текущем пороге (index — 0 или 1 из двух вариантов). Возвращает false, если выбирать нечего. */
  pickMutation(index: number): boolean {
    const tier = this.pendingTier;
    if (tier === null) return false;
    const spec = mutationOptions(this.id, tier)[index];
    if (!spec) return false;
    this.picks.push(spec.id);
    this.tiersDone++;
    this.recompute();
    this.scene.tweens.add({ targets: this.container, scale: { from: 1.2, to: 1 }, duration: 220, ease: 'Quad.easeOut' });
    return true;
  }

  /** Пересчитать ранг по опыту (`cap` — предел ранга уровня игры): при новом ранге — числа башни и знак ★. Возвращает true, если ранг вырос. */
  updateRank(cap: number): boolean {
    const r = rankOf(this.xp, cap);
    if (r === this.rank) return false;
    const up = r > this.rank;
    this.rank = r;
    this.recompute();
    return up;
  }

  private recompute(): void {
    this.plainStats = computeStats(this.id, this.level, this.picks, this.rank);
    this.applyRange();
    this.refreshVisuals();
  }

  /** Числа башни без условия уровня и слизи (полная дальность). */
  private plainStats: TowerStats;
  /** Зона «темнота» (глава 4): башня в такой клетке видит ближе в `darkness.rangeMul` раз. */
  private darkMul(): number {
    return DARK_TILES.has(cellKey(this.col, this.row)) ? CONFIG.darkness.rangeMul : 1;
  }

  /** Сколько ещё секунд на башне слизь Плевуна (дальность × `spit.rangeMul`). */
  private slimeLeft = 0;
  private slimeMark: Phaser.GameObjects.Image | null = null;

  /** Дальность (радиус и длина луча) с условием уровня («Заложенность») и слизью Плевуна; конус Лампы и линия луча перерисовываются. */
  private applyRange(): void {
    const k = conditionRangeMul() * this.darkMul() * (this.slimeLeft > 0 ? CONFIG.spit.rangeMul : 1);
    const p = this.plainStats;
    this.stats = k === 1 ? p : { ...p, range: p.range * k, beamLengthPx: p.beamLengthPx * k };
    if (this.cone) {
      const { key, box } = coneArt(this.scene, this.stats.range, this.stats.coneDeg);
      setArt(this.cone, key, box);
    }
    if (this.isBeam) this.applyAim();
  }

  /** Плевок попал: дальность × `spit.rangeMul` на seconds секунд (повторный продлевает, не складывается); на башне — потёки слизи. */
  slime(seconds: number): void {
    const fresh = this.slimeLeft <= 0;
    this.slimeLeft = Math.max(this.slimeLeft, seconds);
    if (!fresh) return;
    if (!this.slimeMark) {
      this.slimeMark = hasLook(this.scene) ? blockImage(this.scene, 'slime', 31) : slimeMarkImage(this.scene, 30);
      this.container.add(this.slimeMark);
    }
    this.slimeMark.setVisible(true);
    this.applyRange();
  }

  /** Слизь на башне сейчас. */
  get slimed(): boolean {
    return this.slimeLeft > 0;
  }

  /** Отсчёт слизи (сцена — каждый кадр): кончилась — дальность возвращается. */
  stepSlime(dt: number): void {
    if (this.slimeLeft <= 0) return;
    this.slimeLeft -= dt;
    if (this.slimeLeft > 0) return;
    this.slimeLeft = 0;
    this.slimeMark?.setVisible(false);
    this.applyRange();
  }

  /** Метки на башне: кольцо цвета уровня, точки уровня под башней, «!» при невыбранной мутации. */
  private refreshVisuals(): void {
    setTowerArtLevel(this.scene, this.art, this.id, this.level);
    if (this.rank > 0) {
      if (!this.rankMark) {
        this.rankMark = this.scene.add.image(30, -22, rankMarkKey(this.scene, this.rank));
        // под «!» мутации: оба знака справа вверху, «!» — временный и сверху
        this.container.addAt(this.rankMark, this.container.getIndex(this.badge));
      } else {
        this.rankMark.setTexture(rankMarkKey(this.scene, this.rank));
      }
      this.rankMark.setDisplaySize(RANK_BOX.w, RANK_BOX.h).setVisible(true);
    } else {
      this.rankMark?.setVisible(false);
    }
    const badge = this.pendingTier !== null;
    this.badge.setVisible(badge);
    if (badge) this.badgeTween.resume();
    else this.badgeTween.pause();
    if (this.selectRing.visible) this.drawSelectRing();
  }

  private drawSelectRing(): void {
    this.selectRing.clear();
    // только золотое кольцо: голубой радиус стрельбы виден лишь пока башня ставится (решение владельца 25 октября 2026, сообщение 5, п. 3.4)
    if (this.art.look) this.selectRing.lineStyle(7, COLORS.gold, 0.22).strokeCircle(0, 0, 41).lineStyle(2.5, COLORS.gold, 1).strokeCircle(0, 0, 41);
    else this.selectRing.lineStyle(5, COLORS.gold, 1).strokeCircle(0, 0, 46);
  }

  /** Башня выбрана игроком: золотое кольцо. */
  setSelected(on: boolean): void {
    this.selectRing.setVisible(on);
    if (on) this.drawSelectRing();
  }

  /** Подсветка «ветку этой башни усилили в древе»: золотое свечение под башней ровно `feedback.boughtGlowMs`, один раз, без мигания (решение владельца 22 декабря 2026, п. 2, вариант В). */
  glowBought(): void {
    if (this.boughtGlow) return;
    const { boughtGlowMs, boughtGlowFadeMs } = CONFIG.feedback;
    const glow = boughtGlowImage(this.scene).setAlpha(0);
    this.boughtGlow = glow;
    this.container.addAt(glow, 0);
    this.scene.tweens.add({
      targets: glow,
      alpha: 1,
      duration: boughtGlowFadeMs,
      hold: Math.max(0, boughtGlowMs - 2 * boughtGlowFadeMs),
      yoyo: true,
      onComplete: () => {
        glow.destroy();
        this.boughtGlow = null;
      },
    });
  }

  /** Подсветка «с этой башней можно слить». */
  setMergeCandidate(on: boolean): void {
    this.mergeRing.setVisible(on);
    // режим «Без вспышек и тряски» (этап 8, п. 3): кольцо не мигает, горит ровно
    if (on && !settings.calm) this.mergeTween.resume();
    else this.mergeTween.pause();
    if (on && settings.calm) this.mergeRing.setAlpha(1);
  }

  /** Повернуть луч на один шаг (22,5°): dir 1 — по часовой стрелке, -1 — против. Для башен без луча ничего не делает. */
  rotateAim(dir: 1 | -1 = 1): void {
    if (!this.isBeam) return;
    this.aim = (this.aim + dir + AIM_STEPS) % AIM_STEPS;
    this.applyAim();
    this.scene.tweens.add({ targets: this.container, scale: { from: 1.12, to: 1 }, duration: 140, ease: 'Quad.easeOut' });
  }

  private applyAim(): void {
    const angle = this.aimRad;
    this.barrel.setRotation(angle);
    if (this.aimLine) {
      this.aimLine = aimLineImage(this.scene, this.aimLine, beamReach(this.x, this.y, angle, this.stats.beamLengthPx));
      this.aimLine.setRotation(angle);
    }
    if (this.stats.secondBeam) {
      const angle2 = aimAngle(this.aim + AIM_QUARTER);
      const fresh = !this.aimLine2;
      this.aimLine2 = aimLineImage(this.scene, this.aimLine2, beamReach(this.x, this.y, angle2, this.stats.beamLengthPx));
      if (fresh) {
        this.container.add(this.aimLine2);
        this.container.sendToBack(this.aimLine2);
      }
      this.aimLine2.setRotation(angle2);
    }
  }

  /** Направления лучей (номера): основной и, если есть мутация «Второй луч», второй — под 90° к первому. */
  beamDirections(): number[] {
    return this.stats.secondBeam ? [this.aim, (this.aim + AIM_QUARTER) % AIM_STEPS] : [this.aim];
  }

  /** Кого сейчас задевает луч (оба луча, если их два): бактерии на линии от башни по направлению луча (до длины луча или края карты). */
  beamHits(bacteria: readonly Bacterium[]): Bacterium[] {
    const { beamLengthPx, beamHalfWidthPx } = this.stats;
    const lines = this.beamDirections().map((d) => {
      const angle = aimAngle(d);
      // за зубом (глава 2) луч не бьёт
      return { ux: Math.cos(angle), uy: Math.sin(angle), length: toothCut(this.x, this.y, angle, beamLengthPx + 400) };
    });
    const hits: Bacterium[] = [];
    for (const b of bacteria) {
      if (b.hp <= 0) continue;
      const dx = b.x - this.x;
      const dy = b.y - this.y;
      for (const { ux, uy, length } of lines) {
        const along = dx * ux + dy * uy;
        if (along < 0 || along > beamLengthPx + b.radius || along > length) continue;
        if (Math.abs(-dx * uy + dy * ux) > beamHalfWidthPx + b.radius * 0.7) continue;
        hits.push(b);
        break;
      }
    }
    return hits;
  }

  /**
   * В зоне ли башни бактерия `b` (для опыта: проверка в момент гибели, поэтому HP не смотрим): радиус стрельбы плюс радиус бактерии; у Шприца — линия луча (оба луча при «Втором луче»),
   * у Лампы — конус, у Пробиотика — радиус соседства (`range`); у Витамина зоны нет (он получает долю опыта башен в ауре).
   */
  inXpZone(b: Bacterium): boolean {
    if (this.isAura) return false;
    const dx = b.x - this.x;
    const dy = b.y - this.y;
    if (this.isBeam) {
      const { beamLengthPx, beamHalfWidthPx } = this.stats;
      for (const d of this.beamDirections()) {
        const angle = aimAngle(d);
        const ux = Math.cos(angle);
        const uy = Math.sin(angle);
        const along = dx * ux + dy * uy;
        if (along < 0 || along > beamLengthPx + b.radius) continue;
        if (Math.abs(-dx * uy + dy * ux) <= beamHalfWidthPx + b.radius * 0.7) return true;
      }
      return false;
    }
    const dist = Math.hypot(dx, dy);
    if (this.isCone) {
      const { range, coneDeg } = this.stats;
      if (dist > range + b.radius * 0.5) return false;
      if (dist <= b.radius * 0.7) return true;
      let diff = Math.atan2(dy, dx) - this.lookAngle;
      diff = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)));
      return diff <= (coneDeg * Math.PI) / 360 + Math.asin(Math.min(1, (b.radius * 0.7) / dist));
    }
    return dist <= this.stats.range + b.radius;
  }

  get isDisabled(): boolean {
    return this.disabledFor > 0;
  }

  /** Повернуть ствол к точке (x, y) — удар по налёту (глава 2); у луча направление задаёт игрок, его башня не поворачивает. */
  faceTo(x: number, y: number): void {
    if (this.isBeam || this.isAura || this.isIncome) return;
    const angle = Math.atan2(y - this.y, x - this.x);
    this.lookAngle = angle;
    this.barrel.setRotation(angle);
    lookPupils(this.art, artLevel(this.level), angle);
  }

  /** Заглушить башню на seconds секунд (если уже заглушена дольше — не сокращаем). */
  disable(seconds: number): void {
    this.disabledFor = Math.max(this.disabledFor, seconds);
    this.applyAlpha();
    this.ring.setVisible(true);
  }

  /** Башня в облаке токсина (или вышла из него): стрелять нельзя; на картинке бледнеет. */
  setSuppressed(on: boolean): void {
    if (this.suppressed === on) return;
    this.suppressed = on;
    this.applyAlpha();
  }

  get isSuppressed(): boolean {
    return this.suppressed;
  }

  /** Работает ли башня: не заглушена спорой и не в облаке (Витамин в таком состоянии не усиливает). */
  get isWorking(): boolean {
    return this.disabledFor <= 0 && !this.suppressed;
  }

  /** Прозрачность картинки башни: заглушена спорой — сильнее, в облаке — слабее. */
  private applyAlpha(): void {
    this.container.setAlpha(this.disabledFor > 0 ? 0.4 : this.suppressed ? 0.6 : 1);
  }

  private setConeOn(on: boolean): void {
    if (this.coneOn === on) return;
    this.coneOn = on;
    this.cone?.setVisible(on);
    if (on) this.coneFresh = true;
  }

  /** Кого сейчас задевает конус: бактерии не дальше длины конуса (плюс радиус бактерии) и в пределах угла (с поправкой на размер бактерии). */
  coneHits(bacteria: readonly Bacterium[]): Bacterium[] {
    const { range, coneDeg } = this.stats;
    const half = (coneDeg * Math.PI) / 360;
    const hits: Bacterium[] = [];
    for (const b of bacteria) {
      if (b.hp <= 0) continue;
      const dx = b.x - this.x;
      const dy = b.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + b.radius * 0.5) continue;
      if (dist > b.radius * 0.7) {
        let diff = Math.atan2(dy, dx) - this.lookAngle;
        diff = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)));
        if (diff > half + Math.asin(Math.min(1, (b.radius * 0.7) / dist))) continue;
      }
      // свет через зуб (глава 2) не проходит
      if (toothBlocks(this.x, this.y, b.x, b.y)) continue;
      hits.push(b);
    }
    return hits;
  }

  /**
   * Выбирает цель и стреляет, когда прошла пауза. `fire` делает сам выстрел и отвечает, состоялся ли он (лужу, например,
   * не бросают, если на этом месте уже есть лужа): пауза начинается только после состоявшегося выстрела.
   * С мутацией «Двойной выстрел» башня бьёт ещё `extraTargets` целей за тот же выстрел.
   */
  /**
   * Выстрел состоялся (зовёт сцена рядом с отзвуком выстрела): у стволов запускает отдачу. Возвращает true, если у башни есть ствол, из которого стреляют
   * (сцена тогда пускает облачко у дула); у Лампы (постоянный конус), Витамина, Холода и Пластыря ствола-«стрелка» нет.
   */
  kick(): boolean {
    this.art.look?.kick();
    if (this.art.legacy || MUZZLE[this.id] <= 0 || this.id === 'lamp') return false;
    this.recoilLeft = RECOIL_SEC;
    return true;
  }

  update(dt: number, bacteria: readonly Bacterium[], fire: (target: Bacterium, muzzleX: number, muzzleY: number) => boolean, blank?: (target: Bacterium, muzzleX: number, muzzleY: number) => void): void {
    // Ореол уровней VII–VIII: готовая картинка вращается (медленно по часовой стрелке), без перерисовки
    if (this.art.halo?.visible) this.art.halo.rotation += dt * 0.4;
    this.art.look?.step(dt);
    // Отдача: ствол отъезжает назад по своей оси на RECOIL_PX и возвращается за RECOIL_SEC (ручной таймер, без анимаций Phaser)
    if (this.recoilLeft > 0) {
      this.recoilLeft = Math.max(0, this.recoilLeft - dt);
      this.art.barrelImg.x = -RECOIL_PX * Math.sin(Math.PI * (1 - this.recoilLeft / RECOIL_SEC));
    }
    // Аура Витамина рядом: пауза короче в auraMul раз (время идёт быстрее); присосавшийся паразит: длиннее в latchMul раз
    const before = this.cooldown;
    this.cooldown = before - dt / (this.auraMul * this.latchMul);
    if (this.cooldown < 0) {
      this.overshoot = before > 0 ? -this.cooldown : 0;
      this.cooldown = 0;
    } else {
      this.overshoot = 0;
    }
    if (this.disabledFor > 0) {
      this.disabledFor -= dt;
      this.setConeOn(false);
      if (this.disabledFor <= 0) {
        this.disabledFor = 0;
        this.applyAlpha();
        this.ring.setVisible(false);
      }
      return;
    }
    // В облаке токсина башня не стреляет (Витамин не усиливает, Лампа гасит конус)
    if (this.suppressed) {
      this.setConeOn(false);
      this.coneClock = 0;
      return;
    }
    if (this.isAura || this.isIncome) return;
    const muzzle = this.muzzle;
    if (this.isCone) {
      this.updateCone(dt, bacteria, fire, muzzle);
      return;
    }
    if (this.isBeam) {
      // Луч: цель — любой на линии; башня смотрит туда, куда повернул игрок
      if (this.cooldown > 0) return;
      const hits = this.beamHits(bacteria);
      if (hits.length === 0) return;
      const angle = this.aimRad;
      if (fire(hits[0], this.x + Math.cos(angle) * muzzle, this.y + Math.sin(angle) * muzzle)) this.rearm();
      return;
    }
    const targets = this.pickTargets(bacteria);
    if (targets.length === 0) {
      if (blank) this.fireBlank(dt, bacteria, blank);
      return;
    }
    const angle = Math.atan2(targets[0].y - this.y, targets[0].x - this.x);
    this.lookAngle = angle;
    this.barrel.setRotation(angle);
    lookPupils(this.art, artLevel(this.level), angle);
    if (this.cooldown > 0) return;
    const shoot = (target: Bacterium): boolean => {
      const a = Math.atan2(target.y - this.y, target.x - this.x);
      return fire(target, this.x + Math.cos(a) * muzzle, this.y + Math.sin(a) * muzzle);
    };
    if (!shoot(targets[0])) return;
    this.rearm();
    for (let i = 1; i < targets.length; i++) shoot(targets[i]);
  }

  /**
   * Рядом только те, кого удар этой башни не ранит: раз в паузу она стреляет вхолостую, снаряд отскакивает (src/look/blank.ts).
   * Настоящий выстрел остаётся готовым: появится другая цель, и башня выстрелит сразу.
   */
  private fireBlank(dt: number, bacteria: readonly Bacterium[], blank: (target: Bacterium, muzzleX: number, muzzleY: number) => void): void {
    if (!WARD_AWARE.has(this.cfg.targeting)) return;
    this.blankWait -= dt;
    const target = this.candidates(bacteria, false).find((b) => wardBlocks(b, this.stats));
    if (!target) return;
    const angle = Math.atan2(target.y - this.y, target.x - this.x);
    this.lookAngle = angle;
    this.barrel.setRotation(angle);
    if (this.cooldown > 0 || this.blankWait > 0) return;
    this.blankWait = Math.max(BLANK_SEC, this.stats.cooldownMs / 1000);
    blank(target, this.x + Math.cos(angle) * this.muzzle, this.y + Math.sin(angle) * this.muzzle);
  }

  /** Пауза после состоявшегося выстрела: полная пауза минус то, на сколько прошлый шаг игры «проскочил» нулевую отметку. */
  private rearm(): void {
    this.cooldown = Math.max(0, this.stats.cooldownMs / 1000 - this.overshoot);
    this.overshoot = 0;
  }

  /** Лампа: смотрит на ближайшую к организму бактерию в радиусе, включает конус и по таймеру отдаёт сцене тики (каждый тик — урон всем в конусе). */
  private updateCone(dt: number, bacteria: readonly Bacterium[], fire: (target: Bacterium, muzzleX: number, muzzleY: number) => boolean, muzzle: number): void {
    const target = this.pickTargets(bacteria)[0];
    if (!target) {
      this.setConeOn(false);
      this.coneClock = 0;
      return;
    }
    this.lookAngle = Math.atan2(target.y - this.y, target.x - this.x);
    this.barrel.setRotation(this.lookAngle);
    this.setConeOn(true);
    const period = Math.max(0.02, this.stats.cooldownMs / 1000);
    this.coneClock += dt / (this.auraMul * this.latchMul);
    const ticks = Math.min(MAX_CONE_TICKS, Math.floor(this.coneClock / period));
    if (ticks <= 0) return;
    this.coneClock = Math.min(this.coneClock - ticks * period, period);
    this.coneTicks = ticks;
    fire(target, this.x + Math.cos(this.lookAngle) * muzzle, this.y + Math.sin(this.lookAngle) * muzzle);
  }

  /** Бактерии в радиусе башни (центр не дальше радиуса стрельбы плюс радиус самой бактерии, нужная сторона от башни; скрытную башня видит только на доле радиуса), по приоритету.
   *  `affectable` — только те, на кого выстрел подействует (Холод не берёт замёрзших и тех, кто не замерзает; Пластырь — приклеенных и тех, кто не липнет). */
  private candidates(bacteria: readonly Bacterium[], affectable: boolean): Bacterium[] {
    const { range, side, toughest, targeting } = this.stats;
    const found: Bacterium[] = [];
    for (const b of bacteria) {
      // Дальше полного радиуса башня не видит никого: быстрый отсев до точной проверки, она ниже (запас в пиксель — на округление)
      const [dx, dy, out] = [b.x - this.x, b.y - this.y, range + b.radius + 1];
      if (dx * dx + dy * dy > out * out) continue;
      if (b.hp <= 0 || b.hidden) continue;
      // Скрытную башня видит только на доле радиуса (b.stealth); конус Лампы видит полностью; подсвеченную Лампой (b.lit) видят на полном радиусе
      const reach = b.stealth > 0 && targeting !== 'cone' && !b.lit ? range * b.stealth : range;
      if (Math.hypot(b.x - this.x, b.y - this.y) > reach + b.radius) continue;
      // Лампа не смотрит на бактерию за зубом (свет через зуб не проходит)
      if (targeting === 'cone' && toothBlocks(this.x, this.y, b.x, b.y)) continue;
      if (side === 'forward' && !(b.remaining > this.remaining)) continue;
      if (side === 'back' && !(b.remaining < this.remaining)) continue;
      if (affectable && !this.canAffect(b)) continue;
      found.push(b);
    }
    // ближайшая к организму первой; «Охотник» — сначала самая прочная (по полному HP); «снайпер» (Ампула) — самая прочная по текущему HP
    if (targeting === 'snipe') found.sort((a, b) => b.hp - a.hp || a.remaining - b.remaining);
    else found.sort((a, b) => (toughest ? b.maxHp - a.maxHp || a.remaining - b.remaining : a.remaining - b.remaining));
    // яд Антибиотика и направление Лампы: цель, которую удар не ранит, — только если других нет (решение владельца 28 октября 2026, сообщение 1, п. 7.1, находки аудита MASTER-0039, 0040)
    if (affectable && WARD_LAST.has(targeting)) {
      // яд — сначала цели без яда или с ядом, который кончится раньше следующего укола (находка аудита MASTER-0043, решение владельца 28 октября 2026, сообщение 2, п. 5)
      const pause = this.stats.cooldownMs / 1000;
      const rank = (b: Bacterium): number => (wardBlocks(b, this.stats) ? 2 : 0) + (targeting === 'poison' && b.poisonLeft >= pause ? 1 : 0);
      if (found.some((b) => rank(b) > 0)) return found.map((b, i) => ({ b, i, r: rank(b) })).sort((x, y) => x.r - y.r || x.i - y.i).map((x) => x.b);
    }
    return found;
  }

  /** Подействует ли выстрел на бактерию: Холод — если она может замёрзнуть (не заморожена, вид замерзает, окно после оттаивания прошло); Пластырь — если может прилипнуть и ещё не приклеена; остальные башни бьют всех. */
  private canAffect(b: Bacterium): boolean {
    if (this.cfg.targeting === 'freeze') return b.freezable;
    if (this.cfg.targeting === 'trap') return !b.trapped && CONFIG.types[b.kind].trapImmune === 0 && b.canStop(this.stats.trapSec);
    // «по радиусу», «снайпер» и «по площади» не выбирают цель, которую удар не ранит (жёсткое свойство уровня), вовсе — и когда других целей в зоне нет, выстрела нет; лужа Сиропа ложится и под бегуна, которого ещё не замедлили
    if (WARD_AWARE.has(this.cfg.targeting)) return !wardBlocks(b, this.stats) && !this.capsuleOnArrival(b);
    return true;
  }

  /** Как далеко от центра башни вылетает снаряд, пикселей; у V–VIII дуло там же, где у IV. */
  private get muzzle(): number {
    return MUZZLE[this.id] + (Math.min(this.level, 4) - 1) * MUZZLE_PER_LEVEL[this.id];
  }

  /** Сколько секунд снаряд летит до бактерии, которая идёт ему навстречу: путь — от дула до места попадания (`HIT_SHARE`). */
  private flightSec(b: Bacterium): number {
    const path = Math.hypot(b.x - this.x, b.y - this.y) - this.muzzle - b.radius * HIT_SHARE;
    return Math.max(0, path) / (this.stats.projectileSpeed + b.pace);
  }

  /** Капсула Матки роя или Каверны ещё будет держаться, когда снаряд долетит: цель неуязвима, выстрел пропал бы впустую
   *  (решение владельца 28 октября 2026, сообщение 1, п. 7.1, находка аудита MASTER-0041 — для Ампулы; Таблетка и Шипучка — поручение владельца 25 декабря 2026). */
  private capsuleOnArrival(b: Bacterium): boolean {
    return b.capsuleSec > 0 && b.capsuleSec > this.flightSec(b);
  }

  /** Бактерии, до которых можно достать, по приоритету; не больше 1 + extraTargets. */
  private pickTargets(bacteria: readonly Bacterium[]): Bacterium[] {
    return this.candidates(bacteria, true).slice(0, 1 + this.stats.extraTargets);
  }

  /** Все бактерии в радиусе башни (для заморозки Холода: замерзают все, а не одна цель). */
  inRange(bacteria: readonly Bacterium[]): Bacterium[] {
    return this.candidates(bacteria, false);
  }

  destroy(): void {
    this.mergeTween.remove();
    this.badgeTween.remove();
    this.scene.tweens.killTweensOf([this.mergeRing, this.badge, this.container, ...(this.boughtGlow ? [this.boughtGlow] : [])]);
    this.container.destroy();
  }
}
