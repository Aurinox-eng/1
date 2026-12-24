import { paintRim, paintRoads, paintTilts } from './atomArt';
import { COLOR, CORE_HUE, disc, ELLIPSE, paintHaze, putMedallion, radial, TAU, TILTS, type C2, type Hue } from './atomParts';

/** Рисунки главного меню в виде древа улучшений (Canvas 2D, рисуются один раз): орбиты вокруг солнца, золотые дороги к разделам, медальоны разделов. */

/** Раскладка вокруг солнца, пикселей экрана: солнце, орбита открытых башен, обод с делениями, длинная полуось наклонных орбит и расстояние до разделов. */
export const MENU = { sun: 86, ring: 160, rim: 232, reach: 306, wing: 344 } as const;
/** Медальон раздела и круг созвездия вокруг него. */
export const SECTION = { r: 54, ring: 94 } as const;

/** Орбиты, обод и дороги. Начало координат — солнце. */
export function paintMenuMap(c: C2): void {
  paintTilts(c, MENU.reach, 1);
  paintRim(c, MENU.rim, 1);
  c.strokeStyle = COLOR.bronze;
  for (const [r, width, alpha] of [[MENU.ring, 1.6, 0.8], [MENU.ring + 6, 0.9, 0.4]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    disc(c, 0, 0, r);
    c.stroke();
  }
  c.globalAlpha = 1;
  paintRoads(c, [-1, 1].map((side) => ({ points: [[0, 0], [side * MENU.wing, 0]], state: 'bought', bond: true, alpha: 1 })), 1);
}

export type SectionId = 'tree' | 'book';
const SECTIONS: Record<SectionId, { hue: Hue; icon: (c: C2, r: number) => void }> = {
  tree: { hue: CORE_HUE, icon: paintTreeIcon },
  book: { hue: ['#e6f2ff', '#7db8ff', '#2a62c4'], icon: paintBookIcon },
};

/** Раздел меню: туманность, круг с делениями и медальон со значком. Начало координат — середина медальона. */
export function paintSection(c: C2, id: SectionId): void {
  const { hue, icon } = SECTIONS[id];
  paintHaze(c, SECTION.ring * 1.6, hue, 1, id === 'tree' ? 0.6 : 2.2);
  c.strokeStyle = COLOR.bronze;
  c.lineWidth = 1.2;
  c.globalAlpha = 0.75;
  disc(c, 0, 0, SECTION.ring);
  c.stroke();
  c.globalAlpha = 0.5;
  c.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (i * TAU) / 72;
    const to = SECTION.ring - (i % 6 ? 4 : 8);
    c.moveTo(Math.cos(a) * SECTION.ring, Math.sin(a) * SECTION.ring);
    c.lineTo(Math.cos(a) * to, Math.sin(a) * to);
  }
  c.stroke();
  c.globalAlpha = 1;
  putMedallion(c, 0, 0, SECTION.r, 1, 'bought', hue, `menu-${id}`, icon);
}

/** Древо: солнце и три орбиты со спутниками. */
function paintTreeIcon(c: C2, glass: number): void {
  const r = glass * 0.76;
  c.strokeStyle = COLOR.cream;
  c.lineWidth = glass * 0.05;
  for (const tilt of TILTS) {
    c.beginPath();
    c.ellipse(0, 0, r, r * ELLIPSE * 1.35, (tilt * Math.PI) / 180, 0, TAU);
    c.stroke();
  }
  c.fillStyle = COLOR.cream;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    disc(c, Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, glass * 0.075);
    c.fill();
  }
  c.fillStyle = radial(c, 0, 0, glass * 0.24, [[0, '#ffffff'], [0.45, '#ffe08a'], [1, '#ff9a2e']]);
  disc(c, 0, 0, glass * 0.22);
  c.fill();
}

/** Раскрытая книга. */
function paintBookIcon(c: C2, glass: number): void {
  const r = glass * 0.66;
  c.lineJoin = c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -r * 0.62);
    c.quadraticCurveTo(s * r * 0.5, -r * 0.96, s * r, -r * 0.7);
    c.lineTo(s * r, r * 0.6);
    c.quadraticCurveTo(s * r * 0.5, r * 0.34, 0, r * 0.68);
    c.closePath();
    const page = c.createLinearGradient(0, 0, s * r, 0);
    page.addColorStop(0, '#b9a679');
    page.addColorStop(0.3, COLOR.cream);
    page.addColorStop(1, '#e8d9ad');
    c.fillStyle = page;
    c.fill();
    c.lineWidth = r * 0.09;
    c.strokeStyle = '#3a2508';
    c.stroke();
    c.lineWidth = r * 0.075;
    c.strokeStyle = 'rgba(74,48,14,0.75)';
    for (let i = 0; i < 3; i++) {
      const y = -r * 0.34 + i * r * 0.3;
      c.beginPath();
      c.moveTo(s * r * 0.24, y - r * 0.05);
      c.quadraticCurveTo(s * r * 0.5, y - r * 0.17, s * r * (i === 2 ? 0.58 : 0.76), y - r * (i === 2 ? 0.14 : 0.1));
      c.stroke();
    }
  }
}
