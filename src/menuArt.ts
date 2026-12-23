import { COLOR, disc, ELLIPSE, paintDisc, paintRhomb, paintScale, paintSpace, paintTilts, radial, TAU, TILTS, type C2 } from './atomParts';

/** Рисунки главного меню в языке «Атома»: поле с орбитами, связи ядра с разделами и значки разделов (Canvas 2D, рисуются один раз). */

/** Поле меню на весь экран: круг со шкалой вокруг (x, y), кольцо открытых башен, наклонные орбиты и связи к разделам слева и справа. */
export function paintMenuField(c: C2, w: number, h: number, at: { x: number; y: number; rim: number; ring: number; reach: number; nucleus: number }): void {
  paintSpace(c, w, h);
  c.translate(at.x, at.y);
  paintDisc(c, at.rim, 1, '#132b66', '#1e4392');
  paintScale(c, at.rim, 1);
  c.fillStyle = radial(c, 0, 0, at.ring, [[0, 'rgba(92,150,255,0.5)'], [0.6, 'rgba(72,128,240,0.3)'], [1, 'rgba(58,112,226,0.12)']]);
  disc(c, 0, 0, at.ring);
  c.fill();
  c.lineWidth = 1.8;
  c.strokeStyle = 'rgba(127,176,255,0.55)';
  disc(c, 0, 0, at.ring);
  c.stroke();
  paintTilts(c, at.reach, 1);
  c.lineCap = 'round';
  for (const [width, alpha] of [[12, 0.14], [4.5, 1]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.strokeStyle = COLOR.gold;
    c.beginPath();
    for (const s of [-1, 1]) {
      c.moveTo(s * at.nucleus, 0);
      c.lineTo(s * at.reach, 0);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** Раздел меню: ромб с половиной диагонали `half`, внутри — значок. */
export function paintSection(c: C2, half: number, icon: 'tree' | 'book'): void {
  paintRhomb(c, half, 1.25, icon === 'tree' ? 'bought' : 'idle');
  if (icon === 'tree') paintAtomIcon(c, half * 0.62);
  else paintBook(c, half * 0.5);
}

/** Атом: ядро и три орбиты. */
function paintAtomIcon(c: C2, r: number): void {
  c.lineWidth = r * 0.085;
  c.strokeStyle = '#e6f0ff';
  for (const tilt of TILTS) {
    c.beginPath();
    c.ellipse(0, 0, r, r * ELLIPSE * 1.25, (tilt * Math.PI) / 180, 0, TAU);
    c.stroke();
  }
  // по электрону на орбиту, через равные углы
  c.fillStyle = '#9fd0ff';
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    disc(c, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.1);
    c.fill();
  }
  c.fillStyle = radial(c, 0, 0, r * 0.3, [[0, '#fff3b8'], [0.5, '#ffd84f'], [1, '#d99512']], -r * 0.08, -r * 0.1);
  disc(c, 0, 0, r * 0.28);
  c.fill();
}

/** Раскрытая книга. */
function paintBook(c: C2, r: number): void {
  const page = (s: number, inset: number): void => {
    c.beginPath();
    c.moveTo(0, -r * 0.62 + inset);
    c.quadraticCurveTo(s * r * 0.5, -r * 0.98 + inset, s * (r * 1.02 - inset), -r * 0.72 + inset);
    c.lineTo(s * (r * 1.02 - inset), r * 0.6 - inset);
    c.quadraticCurveTo(s * r * 0.5, r * 0.34 - inset, 0, r * 0.7 - inset);
    c.closePath();
  };
  c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    page(s, -r * 0.1);
    c.fillStyle = '#3f6fc4';
    c.fill();
  }
  for (const s of [-1, 1]) {
    page(s, r * 0.03);
    const g = c.createLinearGradient(0, 0, s * r, 0);
    g.addColorStop(0, '#b9cff4');
    g.addColorStop(0.35, '#f4f8ff');
    g.addColorStop(1, '#dbe8ff');
    c.fillStyle = g;
    c.fill();
  }
  c.lineCap = 'round';
  c.lineWidth = r * 0.075;
  c.strokeStyle = '#6d8fce';
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const y = -r * 0.36 + i * r * 0.3;
      c.beginPath();
      c.moveTo(s * r * 0.24, y - r * 0.05);
      c.quadraticCurveTo(s * r * 0.5, y - r * 0.17, s * r * (i === 2 ? 0.6 : 0.8), y - r * (i === 2 ? 0.14 : 0.1));
      c.stroke();
    }
  c.beginPath();
  c.moveTo(0, -r * 0.58);
  c.lineTo(0, r * 0.66);
  c.lineWidth = r * 0.06;
  c.strokeStyle = '#34599f';
  c.stroke();
}
