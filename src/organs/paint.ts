import { CONFIG } from '../config';
import { t } from '../i18n';
import { ACID_EDGES, BLOCKED_TILES, CARTILAGE_TILES, DARK_TILES, FLOW_EDGES, LEVEL, PATH_TILES, TOOTH_TILES, WORLD, cellKey } from '../level';
import { FONT, MAP_COLORS } from '../theme';
import { currentOrgan, currentOrganId } from './index';
import { DARK, TAU, along, ribbon, rng, type Ctx, type Organ } from './kit';
import { spaceLook, type SpaceLook } from './space';

/** Кусок карты, который рисуется на свою текстуру, пикселей мира. */
export interface MapPiece {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Художник карты: фон готовится один раз, потом рисуются куски; done() освобождает память фона. */
export interface OrganPainter {
  paint(ctx: Ctx, piece: MapPiece): void;
  done(): void;
}

/** Художник текущей карты; null — у карты нет своего рисунка (тестовая карта «корни»). */
export function organPainter(): OrganPainter | null {
  const organ = currentOrgan();
  if (!organ) return null;
  const look = spaceLook(currentOrganId()!);
  const ground = groundPicture(organ, look);
  return {
    paint: (ctx, piece) => paintPiece(ctx, organ, ground, piece, look),
    done: () => {
      ground.width = 0;
      ground.height = 0;
    },
  };
}

/** Фон органа на всю карту, один пиксель на пиксель мира: он мягкий, вчетверо рисовать его на каждый кусок незачем. */
function groundPicture(organ: Organ, look: SpaceLook | null): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(WORLD.w);
  cv.height = Math.ceil(WORLD.h);
  const ctx = cv.getContext('2d')!;
  ctx.save();
  if (look) look.ground(ctx, WORLD.w, WORLD.h, CONFIG.map.orgW, organ);
  else organ.ground(ctx, WORLD.w, WORLD.h, CONFIG.map.orgW);
  ctx.restore();
  if (!look) farShade(ctx, organ.shade);
  return cv;
}

function paintPiece(ctx: Ctx, organ: Organ, ground: HTMLCanvasElement, piece: MapPiece, look: SpaceLook | null): void {
  const { orgW, tile, pathWidth } = CONFIG.map;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ground, 0, 0, WORLD.w, WORLD.h);
  for (let c = 0; c < LEVEL.cols; c++) {
    for (let r = 0; r < LEVEL.rows; r++) {
      const key = cellKey(c, r);
      if (PATH_TILES.has(key) || BLOCKED_TILES.has(key)) continue;
      const x = orgW + tile * (c + 0.5);
      const y = tile * (r + 0.5);
      if (x < piece.x - tile || x > piece.x + piece.w + tile || y < piece.y - tile || y > piece.y + piece.h + tile) continue;
      ctx.save();
      if (TOOTH_TILES.has(key) && organ.block) organ.block(ctx, x, y, tile);
      else if (TOOTH_TILES.has(key) || CARTILAGE_TILES.has(key)) bed(ctx, x, y, tile, organ.shade);
      else if (look) look.cell(ctx, organ, x, y, tile, c, r);
      else organ.cell(ctx, x, y, tile, c, r);
      ctx.restore();
    }
  }
  ctx.save();
  if (look) look.road(ctx, organ, pathWidth);
  else organ.road(ctx, pathWidth);
  ctx.restore();
  ctx.save();
  if (FLOW_EDGES.size > 0) flowZone(ctx, pathWidth);
  if (ACID_EDGES.size > 0) acidZone(ctx, pathWidth);
  ctx.restore();
  if (DARK_TILES.size > 0) darkZone(ctx);
  if (piece.x < orgW) {
    if (look?.wall) look.wall(ctx, orgW, WORLD.h);
    else organism(ctx, organ);
  }
}

/** Дальние места, куда башню не поставить: мягкая тень цвета органа вместо заштрихованных клеток. */
function farShade(ctx: Ctx, shade: string): void {
  const { orgW } = CONFIG.map;
  ctx.save();
  ctx.beginPath();
  ctx.rect(orgW, 0, WORLD.w - orgW, WORLD.h);
  ctx.clip();
  tileMask(ctx, 1, (m) => {
    m.fillStyle = `rgba(${shade},0.45)`;
    return (key) => BLOCKED_TILES.has(key);
  });
  ctx.restore();
}

/** Темнота (башня в этих клетках видит ближе): гасит всю зону и затягивает её фиолетовой дымкой, край мягкий. Дымка нужна: карта и так тёмная, одним затемнением зону не показать. */
function darkZone(ctx: Ctx): void {
  const { orgW } = CONFIG.map;
  const veil = (rgb: string, alpha: number): void => {
    ctx.globalAlpha = alpha;
    tileMask(ctx, 10, (m) => {
      m.fillStyle = `rgb(${rgb})`;
      m.shadowColor = m.fillStyle;
      m.shadowBlur = 9;
      return (key) => DARK_TILES.has(key);
    });
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(orgW, 0, WORLD.w - orgW, WORLD.h);
  ctx.clip();
  veil(DARK, 0.46);
  veil('104,84,176', 0.15);
  ctx.restore();
}

/** Поле клеток с запасом MASK_PAD по краям (крайние клетки продолжаются за карту), k точек на клетку, растянутое на карту со сглаживанием: так край зоны получается мягким. */
const MASK_PAD = 2;
function tileMask(ctx: Ctx, k: number, prepare: (m: Ctx, w: number, h: number) => (key: string) => boolean): void {
  const { orgW, tile } = CONFIG.map;
  const { cols, rows } = LEVEL;
  const mask = document.createElement('canvas');
  mask.width = (cols + 2 * MASK_PAD) * k;
  mask.height = (rows + 2 * MASK_PAD) * k;
  const m = mask.getContext('2d')!;
  const inside = prepare(m, mask.width, mask.height);
  const clamp = (v: number, max: number): number => Math.min(max, Math.max(0, v));
  for (let c = -MASK_PAD; c < cols + MASK_PAD; c++) {
    for (let r = -MASK_PAD; r < rows + MASK_PAD; r++) {
      if (inside(cellKey(clamp(c, cols - 1), clamp(r, rows - 1)))) m.fillRect((c + MASK_PAD) * k, (r + MASK_PAD) * k, k, k);
    }
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mask, orgW - MASK_PAD * tile, -MASK_PAD * tile, (cols + 2 * MASK_PAD) * tile, (rows + 2 * MASK_PAD) * tile);
}

/** Мягкая тень под непроходимым препятствием вместо клетки под башню. */
function bed(ctx: Ctx, x: number, y: number, s: number, shade: string): void {
  const g = ctx.createRadialGradient(x, y, s * 0.2, x, y, s * 0.62);
  g.addColorStop(0, `rgba(${shade},0.6)`);
  g.addColorStop(1, `rgba(${shade},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.62, 0, TAU);
  ctx.fill();
}

/** Рисует в точке дорожки, повернувшись по ходу. */
function turned(ctx: Ctx, x: number, y: number, angle: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  draw();
  ctx.restore();
}

/** Течение: полупрозрачная лента, струи и двойные стрелки по ходу; в крови — красноватая. */
function flowZone(ctx: Ctx, pw: number): void {
  const tone = LEVEL.blood ? '226,128,116' : '142,190,214';
  const rnd = rng(37);
  const inZone = (edge: number): boolean => FLOW_EDGES.has(edge);
  ribbon(ctx, inZone, pw - 4, tone, 0.13);
  ribbon(ctx, inZone, pw * 0.5, tone, 0.08);
  ctx.lineCap = 'round';
  along(38, 16, (x, y, a, _s, edge) => {
    if (!inZone(edge)) return;
    turned(ctx, x, y, a, () => {
      const o = (rnd() - 0.5) * pw * 0.74;
      ctx.strokeStyle = `rgba(${tone},${0.16 + rnd() * 0.2})`;
      ctx.lineWidth = 3 + rnd() * 2;
      ctx.beginPath();
      ctx.moveTo(-24, o);
      ctx.lineTo(20, o);
      ctx.stroke();
    });
  });
  along(96, 48, (x, y, a, _s, edge) => {
    if (!inZone(edge)) return;
    turned(ctx, x, y, a, () => {
      ctx.strokeStyle = `rgba(${tone},0.62)`;
      ctx.lineWidth = 5.5;
      for (const k of [-10, 9]) {
        ctx.beginPath();
        ctx.moveTo(k - 7, -17);
        ctx.lineTo(k + 8, 0);
        ctx.lineTo(k - 7, 17);
        ctx.stroke();
      }
    });
  });
}

/** Кислота (желчь): тёмная болотно-зелёная (жёлтая) лента, потёки и пузырьки. */
function acidZone(ctx: Ctx, pw: number): void {
  const [base, dark, light] = LEVEL.bile ? ['138,122,30', '64,54,8', '204,190,104'] : ['98,120,38', '42,54,10', '176,196,112'];
  const rnd = rng(53);
  const inZone = (edge: number): boolean => ACID_EDGES.has(edge);
  ribbon(ctx, inZone, pw - 4, dark, 0.55);
  ribbon(ctx, inZone, pw - 14, base, 0.5);
  along(30, 12, (x, y, a, _s, edge) => {
    if (!inZone(edge)) return;
    turned(ctx, x, y, a, () => {
      ctx.fillStyle = `rgba(${base},0.55)`;
      ctx.beginPath();
      ctx.ellipse(0, (rnd() - 0.5) * pw * 0.62, 15 + rnd() * 12, 6 + rnd() * 6, 0, 0, TAU);
      ctx.fill();
    });
  });
  along(34, 20, (x, y, a, _s, edge) => {
    if (!inZone(edge)) return;
    const o = (rnd() - 0.5) * pw * 0.72;
    ctx.fillStyle = `rgba(${light},0.22)`;
    ctx.strokeStyle = `rgba(${light},0.6)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 4 + rnd() * 7, 0, TAU);
    ctx.fill();
    ctx.stroke();
  });
}

/** Организм слева: стенка цвета органа с прожилками; красная линия и надпись — общие для всех карт. */
function organism(ctx: Ctx, organ: Organ): void {
  const { orgW } = CONFIG.map;
  const H = WORLD.h;
  const wall = ctx.createLinearGradient(0, 0, orgW, 0);
  wall.addColorStop(0, organ.wall[0]);
  wall.addColorStop(1, organ.wall[1]);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, orgW, H);
  ctx.strokeStyle = organ.wall[2];
  ctx.lineWidth = 6;
  for (let k = 0; k < 7; k++) {
    ctx.beginPath();
    for (let y = 0; y <= H; y += 20) {
      const x = 22 + (k % 3) * 38 + Math.sin(y / 70 + k * 1.7) * 14;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = MAP_COLORS.loseLine;
  ctx.shadowBlur = 20;
  ctx.fillStyle = MAP_COLORS.loseLine;
  ctx.fillRect(orgW - 3, 0, 6, H);
  ctx.restore();
  ctx.save();
  ctx.translate(orgW / 2 - 4, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = MAP_COLORS.organismText;
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(t('organism').toUpperCase(), 0, 0);
  ctx.restore();
}
