/** Кисть плоского рисунка боя: простые фигуры для Canvas 2D и общая палитра. Весь рисунок запекается в картинки один раз. */
export type Pen = CanvasRenderingContext2D;
export type Point = readonly [x: number, y: number];
export const TAU = Math.PI * 2;

/** Палитра боя: наше — белая эмаль, тёмно-синее и золото, как у древа и кнопок меню. */
export const INK = {
  night: '#060918',
  deep: '#0c1230',
  plate: '#1b2a5c',
  plateEdge: '#0a1130',
  steel: '#7d93d8',
  steelDeep: '#34447e',
  white: '#f5f8ff',
  shade: '#c2cdec',
  dark: '#070b1c',
  gold: '#ffcf7a',
  goldMid: '#e0a243',
  goldDeep: '#8a5a1e',
} as const;

/** Цвет 0xRRGGBB с прозрачностью. */
export const rgba = (color: number, alpha: number): string => `rgba(${color >> 16},${(color >> 8) & 255},${color & 255},${alpha})`;

/** Смесь двух цветов: 0 — первый, 1 — второй. */
export function mix(a: number, b: number, k: number): number {
  const at = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (at(16) << 16) | (at(8) << 8) | at(0);
}

export function circle(c: Pen, x: number, y: number, r: number, from = 0, to = TAU): void {
  c.beginPath();
  c.arc(x, y, r, from, to);
}
export function disc(c: Pen, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  circle(c, x, y, r);
  c.fill();
}
export function ring(c: Pen, x: number, y: number, r: number, width: number, stroke: string | CanvasGradient, from = 0, to = TAU): void {
  c.lineWidth = width;
  c.strokeStyle = stroke;
  circle(c, x, y, r, from, to);
  c.stroke();
}
export function box(c: Pen, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
export function poly(c: Pen, points: readonly Point[]): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}
export function line(c: Pen, width: number, stroke: string | CanvasGradient, ...points: Point[]): void {
  c.lineWidth = width;
  c.strokeStyle = stroke;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}
/** Рисунок в своих осях: сдвиг, поворот, масштаб. */
export function inside(c: Pen, x: number, y: number, turn: number, size: number, draw: () => void): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  draw();
  c.restore();
}
/** Точка на окружности. */
export const polar = (angle: number, r: number, x = 0, y = 0): Point => [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
