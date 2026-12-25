import type { TowerKey } from '../towerStats';
import { INK, TAU, box, circle, disc, inside, line, polar, poly, rgba, ring, type Pen, type Point } from './pen';
import { DRUG } from './towerSigns';

/** Мелочи боя и панели плоским рисунком: снаряды, лужа, пластырь, антитело, монета, сердце. Начало координат — середина предмета, снаряд летит вправо. */

function tinyCapsule(c: Pen, w: number, h: number, color: string): void {
  c.save();
  box(c, -w / 2, -h / 2, w, h, h / 2);
  c.clip();
  c.fillStyle = INK.white;
  c.fillRect(-w / 2, -h / 2, w / 2, h);
  c.fillStyle = color;
  c.fillRect(0, -h / 2, w / 2, h);
  c.fillStyle = 'rgba(10,18,60,0.2)';
  c.fillRect(-w / 2, h * 0.14, w, h);
  c.restore();
}

/** Снаряд башни; остальные стреляют капсулой своего цвета. */
export function paintShot(c: Pen, id: TowerKey): void {
  const color = rgba(DRUG[id], 1);
  if (id === 'syrup') {
    c.fillStyle = color;
    c.beginPath();
    c.arc(1.5, 0, 6.4, -Math.PI / 2, Math.PI / 2);
    c.quadraticCurveTo(-6, 5, -12, 0);
    c.quadraticCurveTo(-6, -5, 1.5, -6.4);
    c.fill();
    disc(c, 3, -2.2, 1.7, 'rgba(255,255,255,0.85)');
  } else if (id === 'fizz') {
    disc(c, 0, 0, 9.5, color);
    disc(c, 0, 0, 7, '#ffd6e5');
    c.lineCap = 'round';
    line(c, 1.8, color, [-3.6, 0], [3.6, 0]);
    for (const [x, y, r] of [[-13, -5, 2.4], [-15, 3.5, 1.8], [-10.5, 8, 1.5]] as const) ring(c, x, y, r, 1.3, INK.white);
  } else if (id === 'ampule') {
    poly(c, [[-13, -3.4], [7, -3.4], [19, 0], [7, 3.4], [-13, 3.4]]);
    c.fillStyle = INK.white;
    c.fill();
    c.fillStyle = color;
    c.fillRect(-13, -3.4, 14, 6.8);
  } else tinyCapsule(c, 21, 9.4, color);
}

/** Лужа сиропа (или едкая) радиуса r: ровное пятно, у края гуще, с бликом и пузырями. */
export function paintPuddle(c: Pen, r: number, acid: boolean): void {
  const [color, deep] = acid ? [0xb4ec4a, 0x3f6d12] : [0xffb04a, 0x8a4408];
  const at = (a: number, k: number): Point => polar(a, r * k * (1 + 0.026 * Math.sin(a * 3 + 0.6) + 0.02 * Math.sin(a * 5 + 2)));
  const edge = (k: number): void => poly(c, Array.from({ length: 72 }, (_, i) => at((i * TAU) / 72, k)));
  edge(0.95);
  const fill = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [q, alpha] of [[0, 0.3], [0.62, 0.4], [1, 0.78]]) fill.addColorStop(q, rgba(deep, alpha));
  c.fillStyle = fill;
  c.fill();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = 2.2;
  c.strokeStyle = rgba(color, 1);
  c.stroke();
  // блик вдоль верхнего края
  for (const [from, to] of [[-2.55, -1.75], [-1.62, -1.5]]) line(c, 2.2, 'rgba(255,255,255,0.55)', ...Array.from({ length: 9 }, (_, i) => at(from + ((to - from) * i) / 8, 0.8)));
  for (const [a, d, q] of [[0.4, 0.5, 0.075], [2.1, 0.62, 0.05], [3.6, 0.3, 0.095], [5.6, 0.62, 0.055], [1.2, 0.24, 0.045]] as const) ring(c, ...polar(a, d * r), q * r, 1.6, rgba(color, 0.85));
}

/** Пластырь на дорожке длиной len. */
export function paintPlaster(c: Pen, len: number): void {
  const h = len * 0.36;
  c.fillStyle = rgba(DRUG.patch, 1);
  box(c, -len / 2, -h / 2, len, h, h / 2);
  c.fill();
  c.fillStyle = 'rgba(80,30,20,0.16)';
  box(c, -len / 2 + 2, h * 0.08, len - 4, h * 0.42, h * 0.2);
  c.fill();
  for (const s of [-1, 1]) for (const x of [0.4, 0.3]) for (const y of [-0.2, 0.2]) disc(c, s * x * len, y * h, len * 0.013, 'rgba(120,64,44,0.8)');
  c.fillStyle = INK.white;
  box(c, -len * 0.19, -h * 0.38, len * 0.38, h * 0.76, len * 0.04);
  c.fill();
}

/** Антитело: «Y» по ходу движения. */
export function paintAntibody(c: Pen): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    line(c, 4, INK.white, [-11, 0], [0, 0], [9.5, s * 8.5]);
    line(c, 4, rgba(DRUG.serum, 1), [5, s * 4.5], [9.5, s * 8.5]);
  }
}

/** Лёд вокруг замороженной бактерии: прозрачный шестигранник с тонкими гранями, тело видно насквозь. */
export function paintIce(c: Pen, r: number): void {
  const at = (i: number, k: number): Point => polar((i * TAU) / 6 + 0.26, r * k);
  const six = [0, 1, 2, 3, 4, 5];
  poly(c, six.map((i) => at(i, 1)));
  const g = c.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
  g.addColorStop(0, 'rgba(150,220,255,0.08)');
  g.addColorStop(1, 'rgba(150,220,255,0.34)');
  c.fillStyle = g;
  c.fill();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = 2.2;
  c.strokeStyle = 'rgba(214,242,255,0.95)';
  c.stroke();
  for (const i of six) line(c, 1.3, 'rgba(214,242,255,0.6)', at(i, 1), at(i, 0.74));
  poly(c, six.map((i) => at(i, 0.74)));
  c.lineWidth = 1.3;
  c.strokeStyle = 'rgba(214,242,255,0.45)';
  c.stroke();
  line(c, 2.4, 'rgba(255,255,255,0.9)', polar(-2.3, r * 0.82), polar(-1.98, r * 0.8));
}

/** Монета: золотой кружок с капсулой. */
export function paintCoin(c: Pen, r: number): void {
  disc(c, 0, 0, r, INK.goldMid);
  disc(c, 0, -r * 0.07, r * 0.88, INK.gold);
  ring(c, 0, -r * 0.03, r * 0.66, r * 0.11, 'rgba(150,92,24,0.75)');
  inside(c, 0, -r * 0.03, -Math.PI / 4, 1, () => {
    c.fillStyle = 'rgba(150,92,24,0.9)';
    box(c, -r * 0.4, -r * 0.17, r * 0.8, r * 0.34, r * 0.17);
    c.fill();
  });
}

/** Сердце жизней. */
export function paintHeart(c: Pen, r: number): void {
  const shape = (): void => {
    c.beginPath();
    c.moveTo(0, r * 0.95);
    c.bezierCurveTo(-r * 1.55, -r * 0.1, -r * 0.9, -r * 1.25, 0, -r * 0.48);
    c.bezierCurveTo(r * 0.9, -r * 1.25, r * 1.55, -r * 0.1, 0, r * 0.95);
    c.closePath();
  };
  shape();
  c.fillStyle = '#ff4d6a';
  c.fill();
  c.save();
  shape();
  c.clip();
  c.fillStyle = 'rgba(90,0,40,0.28)';
  c.beginPath();
  c.ellipse(r * 0.3, r * 0.7, r * 1.3, r * 0.75, -0.5, 0, TAU);
  c.fill();
  c.restore();
}

/** Вспышка выстрела у дула: короткий тонкий клин. */
export function paintSpark(c: Pen): void {
  const g = c.createLinearGradient(0, 0, 30, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  const points: Point[] = [[0, -3.4], [30, 0], [0, 3.4]];
  poly(c, points);
  c.fill();
  circle(c, 0, 0, 3.4);
  c.fill();
}
