import { CONFIG } from '/src/config.ts';
import { EDGES, ENTRANCE_EDGES, WORLD } from '/src/level.ts';
import { pointAt } from '/src/pathing.ts';
import { INK, disc, line, polar, rgba, mix, type Pen, type Point } from '/src/look/pen.ts';
import { membraneX } from '/src/look/fieldArt.ts';
import { ORGAN_LINES, type Grid } from './organLines.ts';

const STEP = 8, LANE = CONFIG.map.pathWidth / 2 + 2;
/** Средний цвет органа: дорожка и линии. */
export const MID: Record<string, number> = { throat: 0x7c97ea, nose: 0x57c6ea, mouth: 0xb9cdf2, ear: 0x6ea6ff, skin: 0xf0ae7a, lungs: 0x9c94ff, stomach: 0xb7c25a, intestine: 0x4fc9a4, bladder: 0xe8cf62, kidney: 0xff9a78, liver: 0xd58ba6, blood: 0xe65a86, lymph: 0xdcc98a, bones: 0xcfe3ea, heart: 0xff70b0, brain: 0xb98cf5 };
/** Вход заразы: точка и направление наружу. */
const door = (e: { pts: { x: number; y: number }[] }): [number, number, number, number] => { const [a, b] = [e.pts[0], e.pts[Math.min(3, e.pts.length - 1)]], l = Math.hypot(a.x - b.x, a.y - b.y); return [a.x, a.y, (a.x - b.x) / l, (a.y - b.y) / l]; };
function distance(pad: { x: number; y: number }): { grid: Grid } {
  const cols = Math.ceil((WORLD.w + pad.x * 2) / STEP) + 1, rows = Math.ceil((WORLD.h + pad.y * 2) / STEP) + 1, at = new Float32Array(cols * rows).fill(1e6), fx = new Float32Array(cols * rows), fy = new Float32Array(cols * rows);
  const offer = (i: number, c: number, r: number, x: number, y: number): void => { const d = Math.hypot(c * STEP - pad.x - x, r * STEP - pad.y - y); if (d >= at[i]) return; at[i] = d; fx[i] = x; fy[i] = y; };
  const put = (x: number, y: number): void => { const c = Math.round((x + pad.x) / STEP), r = Math.round((y + pad.y) / STEP); if (c >= 0 && r >= 0 && c < cols && r < rows) offer(r * cols + c, c, r, x, y); };
  for (const e of EDGES) for (let s = 0; s <= e.length; s += 3) { const p = pointAt(e, s); put(p.x, p.y); }
  for (const e of ENTRANCE_EDGES) { const [x0, y0, ux, uy] = door(e); for (let s = 0; s < 400; s += 4) put(x0 + ux * s, y0 + uy * s); }
  for (let n = 0; n < 2; n++) for (const dir of [1, -1]) for (let a = 0; a < rows; a++) { const r = dir > 0 ? a : rows - 1 - a; for (let b = 0; b < cols; b++) { const c = dir > 0 ? b : cols - 1 - b, i = r * cols + c; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const q = c + dc, w = r + dr; if (q < 0 || w < 0 || q >= cols || w >= rows) continue; const j = w * cols + q; if (at[j] < 1e5) offer(i, c, r, fx[j], fy[j]); } } }
  let from = at; for (let n = 0; n < 2; n++) for (const [step, count, lines, jump] of [[1, cols, rows, cols], [cols, rows, cols, 1]]) { const to = new Float32Array(from.length); for (let l = 0; l < lines; l++) { const base = l * jump, get = (i: number): number => from[base + Math.max(0, Math.min(count - 1, i)) * step]; let sum = 0; for (let i = -3; i <= 3; i++) sum += get(i); for (let i = 0; i < count; i++) { to[base + i * step] = sum / 7; sum += get(i + 4) - get(i - 3); } } from = to; }
  return { grid: { cols, rows, x: -pad.x, y: -pad.y, step: STEP, at: from } };
}
export function trace({ cols, rows, x: x0, y: y0, at }: Grid, level: number): Path2D {
  const p = new Path2D();
  for (let r = 0; r < rows - 1; r++) for (let q = 0; q < cols - 1; q++) { const i = r * cols + q, up = at[i] > level; if (at[i + 1] > level === up && at[i + cols + 1] > level === up && at[i + cols] > level === up) continue; const v = [at[i], at[i + 1], at[i + cols + 1], at[i + cols]], x = q * STEP + x0, y = r * STEP + y0, e: Point[] = []; for (let k = 0; k < 4; k++) { const a = v[k], b = v[(k + 1) % 4]; if (a > level === b > level) continue; const u = ((level - a) / (b - a)) * STEP; e.push(k === 0 ? [x + u, y] : k === 1 ? [x + STEP, y + u] : k === 2 ? [x + STEP - u, y + STEP] : [x, y + STEP - u]); } for (let k = 0; k + 1 < e.length; k += 2) { p.moveTo(...e[k]); p.lineTo(...e[k + 1]); } }
  return p;
}
export function paintLab(cv: HTMLCanvasElement, organ: string, K: number, view: [number, number, number, number]): void {
  const [vx, vy, vw, vh] = view, c = cv.getContext('2d')!; cv.width = vw * K; cv.height = vh * K; const set = (p: Pen): void => p.setTransform(K, 0, 0, K, -vx * K, -vy * K); set(c);
  const { grid } = distance({ x: 160, y: 60 }), mid = MID[organ]; let seed = 11; const roll = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 20; i++) roll();
  const d = (x: number, y: number): number => { const q = Math.max(0, Math.min(grid.cols - 1, Math.round((x - grid.x) / STEP))), r = Math.max(0, Math.min(grid.rows - 1, Math.round((y - grid.y) / STEP))); return grid.at[r * grid.cols + q]; };
  const W = WORLD.w, [body, calm, stir, germs] = [W * 0.17, W * 0.34, W * 0.66, W * 0.92], ease = (k: number): number => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
  const light = document.createElement('canvas'), mask = document.createElement('canvas'); light.width = mask.width = grid.cols; light.height = mask.height = grid.rows; const lc = light.getContext('2d')!, mc = mask.getContext('2d')!, li = lc.createImageData(grid.cols, grid.rows), mi = mc.createImageData(grid.cols, grid.rows);
  const tint = [(mid >> 16) / 255, ((mid >> 8) & 255) / 255, (mid & 255) / 255].map((v, i) => [9, 13, 30][i] * 0.55 + v * 15);
  for (let i = 0; i < grid.at.length; i++) { const x = grid.x + (i % grid.cols) * STEP, k = Math.max(0, 1 - grid.at[i] / 340) ** 1.5, n = (roll() - 0.5) * 1.6, warm = ease((calm - x) / (calm - body)), sick = ease((x - stir) / (germs - stir)), m = (ch: number): number => (tint[ch] + ([30, 18, 34][ch] - tint[ch]) * warm + ([2, 25, 32][ch] - tint[ch]) * sick) * k + n; li.data.set([7 + m(0), 10 + m(1), 26 + m(2), 255], i * 4); mi.data.set([255, 255, 255, 255 * (0.1 + 0.56 * ease(1 - (grid.at[i] - 50) / 300) ** 1.1)], i * 4); }
  lc.putImageData(li, 0, 0); mc.putImageData(mi, 0, 0); c.imageSmoothingQuality = 'high'; const big = [grid.x - STEP / 2, grid.y - STEP / 2, grid.cols * STEP, grid.rows * STEP] as const; c.drawImage(light, ...big);
  c.globalCompositeOperation = 'lighter'; for (const e of ENTRANCE_EDGES) { const [ex, ey, ux, uy] = door(e), [x, y] = [ex + ux * 90, ey + uy * 90], g = c.createRadialGradient(x, y, 0, x, y, 560); for (let q = 0; q <= 8; q++) g.addColorStop(q / 8, rgba(0x1f9d5c, (0.42 / Math.sqrt(ENTRANCE_EDGES.length / 2)) * (0.5 + 0.5 * Math.cos((q / 8) * Math.PI)) ** 1.6)); c.fillStyle = g; c.fillRect(x - 560, y - 560, 1120, 1120); } c.globalCompositeOperation = 'source-over';
  const across = (a: number, b: number, z: number, alpha = 1): CanvasGradient => { const g = c.createLinearGradient(-70, 0, W + 300, 0), q = (x: number): number => (x + 70) / (W + 370); for (const [x, col, al] of [[-70, a, 0], [150, a, 1], [body, a, 1], [calm, b, 1], [stir, b, 1], [germs, z, 1], [W + 40, z, 0.6], [W + 300, z, 0]] as const) g.addColorStop(q(x), rgba(col, al * alpha)); return g; };
  const layer = document.createElement('canvas'); layer.width = cv.width; layer.height = cv.height; const l = layer.getContext('2d')!; set(l); l.lineCap = 'round'; l.lineJoin = 'round'; ORGAN_LINES[organ](l, { far: grid, d, roll, trace }); l.globalCompositeOperation = 'source-in'; l.fillStyle = across(0xdca25e, mid, 0x4fcf94); l.fillRect(vx, vy, vw, vh); l.globalCompositeOperation = 'destination-in'; l.imageSmoothingQuality = 'high'; l.drawImage(mask, ...big);
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0); set(c);
  // дорожка
  const road = new Path2D(); for (const e of EDGES) e.pts.forEach((p, i) => (i ? road.lineTo(p.x, p.y) : road.moveTo(p.x, p.y))); for (const e of ENTRANCE_EDGES) { const [x, y, ux, uy] = door(e); road.moveTo(x, y); road.lineTo(x + ux * 420, y + uy * 420); } for (const e of EDGES.filter((q) => q.pts[q.pts.length - 1].x <= CONFIG.map.orgW + 4)) { const p = e.pts[e.pts.length - 1]; road.moveTo(p.x, p.y); road.lineTo(-200, p.y); }
  c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, a] of [[LANE * 2 + 34, 0.3], [LANE * 2 + 18, 0.5]]) { c.lineWidth = w; c.strokeStyle = rgba(0x0a0f26, a); c.stroke(road); }
  // организм
  c.beginPath(); c.moveTo(vx, -60); for (let y = -60; y <= WORLD.h + 60; y += 10) c.lineTo(membraneX(y), y); c.lineTo(vx, WORLD.h + 60); c.closePath(); const f = c.createLinearGradient(-60, 0, 150, 0); f.addColorStop(0, '#170e17'); f.addColorStop(0.6, '#2b1a1c'); f.addColorStop(1, '#47291f'); c.fillStyle = f; c.fill();
  for (const [w, s] of [[LANE * 2 + 2.2, across(0xf2bd68, mix(mid, 0xffffff, 0.08), 0x55e08a)], [LANE * 2 - 2.2, across(0x2c2030, mix(0x101738, mid, 0.07), 0x122e30)], [LANE * 2 - 26, across(0x392838, mix(0x151d46, mid, 0.13), 0x16393a)]] as const) { c.lineWidth = w; c.strokeStyle = s; c.stroke(road); }
  const holes = [...new Set(EDGES.filter((q) => q.pts[q.pts.length - 1].x <= CONFIG.map.orgW + 4).map((e) => Math.round(e.pts[e.pts.length - 1].y)))];
  for (let y = -50; y <= WORLD.h + 50; y += 12.4) { if (holes.some((h) => Math.abs(h - y) < LANE + 9)) continue; const x = membraneX(y), t = Math.atan2(-(y - WORLD.h / 2) / 2600, 1); for (const s of [-1, 1]) { const [hx, hy] = polar(t, s * 11.5, x, y); line(c, 1.4, rgba(0xf2a94a, 0.6), [hx, hy], [x, y]); disc(c, hx, hy, 4.8, s > 0 ? INK.gold : INK.goldMid); } }
}
