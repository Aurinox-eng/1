import { ATOM, type AtomLayout, type AtomNode } from './atomLayout';
import { LABEL, nodeRadius, type AtomLabel } from './atomArt';
import { STAR_R } from './atomParts';

/**
 * Подписи древа «Атом»: имена башен и улучшений у их узлов. Место ищется вплотную к узлу, потом снаружи атома с выноской; подпись, которой негде встать, не выводится.
 * Все размеры — в пикселях экрана от ядра: подпись одного размера при любом масштабе.
 */

/** Кому нужна подпись: узел, у которого она стоит, и текст. */
export interface LabelWish {
  node: AtomNode;
  text: string;
  /** Имя башни — под её ромбом, крупнее значит важнее: такие подписи ставятся первыми. */
  tower: boolean;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Не шире этого, пикселей: длинное имя — в две строки. */
const WRAP = 190;
const hits = (a: Box, b: Box): boolean => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
/** Насколько прямоугольник `w`×`h` выступает от своего центра в сторону (ux, uy). */
const support = (w: number, h: number, ux: number, uy: number): number => Math.min(Math.abs(ux) > 1e-3 ? w / 2 / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-3 ? h / 2 / Math.abs(uy) : Infinity);

function wrap(text: string, measure: (s: string) => number): string[] {
  if (measure(text) <= WRAP) return [text];
  const words = text.split(' ');
  let best = [text];
  let least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const w = Math.max(...lines.map(measure));
    if (w < least) [best, least] = [lines, w];
  }
  return best;
}

/** `half` — половина ширины и высоты окна, когда в нём виден весь атом: подпись за краем окна не ставится. */
export function placeLabels(wishes: LabelWish[], layout: AtomLayout, nodes: AtomNode[], stars: AtomNode[], zoom: number, half: { w: number; h: number } | null, measure: (s: string) => number): AtomLabel[] {
  const taken: Box[] = nodes.map((n) => {
    const r = (n.r === ATOM.tower ? n.r * zoom : nodeRadius(n.r, zoom)) + 3;
    return { x: n.x * zoom, y: n.y * zoom, w: r * 2, h: r * 2 };
  });
  for (const n of stars) taken.push({ x: n.x * zoom, y: n.y * zoom - nodeRadius(n.r, zoom) - STAR_R - 5, w: STAR_R * 2 + 6, h: STAR_R * 2 + 6 });
  const collar = (ATOM.core + 17) * zoom;
  taken.push({ x: 0, y: 0, w: collar * 2, h: collar * 2 });
  // атомы, показанные без своего ромба среди узлов (Таблетка)
  const discs = layout.towers.map((t) => ({ x: Math.cos(t.angle) * t.dist * zoom, y: Math.sin(t.angle) * t.dist * zoom, r: t.radius * zoom }));
  for (const d of discs) taken.push({ x: d.x, y: d.y, w: ATOM.tower * 2 * zoom, h: ATOM.tower * 2 * zoom });
  const out: AtomLabel[] = [];
  for (const { node, text, tower } of wishes) {
    const lines = wrap(text, measure);
    const w = Math.max(...lines.map(measure)) + 6;
    const h = lines.length * LABEL.line + 2;
    const ax = node.x * zoom;
    const ay = node.y * zoom;
    const cx = node.cx * zoom;
    const cy = node.cy * zoom;
    const r = tower ? ATOM.tower * zoom : nodeRadius(node.r, zoom);
    const inside = (b: Box): boolean => half === null || (Math.abs(b.x) + b.w / 2 <= half.w && Math.abs(b.y) + b.h / 2 <= half.h);
    const free = (b: Box, far: boolean): boolean => inside(b) && !taken.some((q) => hits(b, q)) && !(far && discs.some((d) => (d.x !== cx || d.y !== cy) && Math.hypot(Math.max(0, Math.abs(d.x - b.x) - w / 2), Math.max(0, Math.abs(d.y - b.y) - h / 2)) < d.r));
    const spots: { box: Box; far: boolean }[] = [];
    if (tower) {
      // под ромбом или над ним, при тесноте чуть в сторону; потом сбоку
      for (const uy of [1, -1]) for (const shift of [0, 0.16, -0.16, 0.32, -0.32]) spots.push({ box: { x: ax + shift * w, y: ay + uy * (r + 4 + h / 2), w, h }, far: false });
      for (const ux of [1, -1]) spots.push({ box: { x: ax + ux * (r + 6 + w / 2), y: ay, w, h }, far: false });
    } else {
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
        const ux = Math.cos(node.a + turn);
        const uy = Math.sin(node.a + turn);
        const d = r + 6 + support(w, h, ux, uy);
        spots.push({ box: { x: ax + ux * d, y: ay + uy * d, w, h }, far: false });
      }
      // снаружи своего атома, с выноской
      const home = discs.find((d) => d.x === cx && d.y === cy);
      const edge = home ? home.r : layout.coreRadius * zoom;
      for (const turn of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
        const ux = Math.cos(node.a + turn);
        const uy = Math.sin(node.a + turn);
        const d = edge + 2 + support(w, h, ux, uy);
        spots.push({ box: { x: cx + ux * d, y: cy + uy * d, w, h }, far: true });
      }
    }
    // выноска: от края узла к ближнему краю подписи; через другой узел или чужую подпись она не проходит
    const lead = (b: Box): [number, number, number, number] => {
      const [ex, ey] = [Math.max(b.x - w / 2, Math.min(b.x + w / 2, ax)), Math.max(b.y - h / 2, Math.min(b.y + h / 2, ay))];
      const d = Math.hypot(ex - ax, ey - ay) || 1;
      return [ax + ((ex - ax) / d) * (r + 3), ay + ((ey - ay) / d) * (r + 3), ex, ey];
    };
    const clear = (b: Box): boolean => {
      const [x0, y0, x1, y1] = lead(b);
      return Array.from({ length: 9 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / 9, y: y0 + ((y1 - y0) * i) / 9, w: 2, h: 2 })).every((q) => !taken.some((o) => (o.x !== ax || o.y !== ay) && hits(q, o)));
    };
    const spot = spots.find(({ box, far }) => free(box, far) && (!far || clear(box)));
    if (!spot) continue;
    taken.push(spot.box);
    const gap = Math.hypot(Math.max(0, Math.abs(spot.box.x - ax) - w / 2), Math.max(0, Math.abs(spot.box.y - ay) - h / 2));
    const [x0, y0, x1, y1] = lead(spot.box);
    out.push({ ...spot.box, key: node.key, lines, accent: tower, lead: gap > r + 16 ? [x0, y0, x1, y1] : null });
  }
  return out;
}
