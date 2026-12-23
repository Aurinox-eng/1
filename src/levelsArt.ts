import { COLOR, disc, glowStamp, nodeStamp, paintDisc, paintNucleus, paintScale, paintSpace, paintTilts, radial, starPath, TAU, type C2, type NodeState } from './atomParts';

/** Выбор уровня в языке «Атома»: 30 уровней — узлы на трёх орбитах, путь идёт от ядра наружу по часовой стрелке (Canvas 2D, перерисовывается только при выборе уровня). */

/** Орбиты: радиус и сколько на ней уровней (6 + 10 + 14 = 30). На каждой орбите узлы стоят через равные углы, зеркально относительно вертикали. */
const ORBITS = [{ r: 102, n: 6 }, { r: 181, n: 10 }, { r: 260, n: 14 }];
/** Край поля, длина наклонных орбит, ядро, узел открытого и закрытого уровня, пикселей экрана. */
export const LEVELS = { rim: 303, reach: 330, core: 38, open: 32, closed: 26 } as const;
/** Звёзды уровня сидят на нижнем краю узла: радиус звезды и углы от низа. */
const STAR = { r: 10.5, angles: [-42, 0, 42] };

export interface LevelDot {
  level: number;
  /** Место от ядра, угол и орбита. */
  x: number;
  y: number;
  a: number;
  orbit: number;
  r: number;
  state: NodeState;
  stars: number;
}

/** Места уровней 1…count; `state` и `stars` — пройден, открыт или закрыт и сколько звёзд. */
export function levelDots(count: number, state: (level: number) => NodeState, stars: (level: number) => number): LevelDot[] {
  const dots: LevelDot[] = [];
  for (const { r, n } of ORBITS)
    for (let i = 0; i < n && dots.length < count; i++) {
      const level = dots.length + 1;
      const a = -Math.PI / 2 + ((i + 0.5) * TAU) / n;
      const s = state(level);
      dots.push({ level, x: Math.cos(a) * r, y: Math.sin(a) * r, a, orbit: r, r: s === 'idle' ? LEVELS.closed : LEVELS.open, state: s, stars: stars(level) });
    }
  return dots;
}

/** Путь от уровня к следующему: по орбите, а между орбитами — плавной дугой наружу. */
function step(c: C2, from: LevelDot, to: LevelDot): void {
  const turn = (to.a - from.a + TAU) % TAU;
  c.beginPath();
  if (from.orbit === to.orbit) {
    c.arc(0, 0, from.orbit, from.a, from.a + turn);
    return;
  }
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    const r = from.orbit + (to.orbit - from.orbit) * k * k * (3 - 2 * k);
    c.lineTo(Math.cos(from.a + turn * k) * r, Math.sin(from.a + turn * k) * r);
  }
}

/** Звезда: заработанная — золотая, остальные — тёмные; тёмный ободок отделяет её от узла. */
export function paintStar(c: C2, x: number, y: number, r: number, earned: boolean): void {
  c.lineJoin = 'round';
  starPath(c, x, y, r);
  c.lineWidth = r * 0.5;
  c.strokeStyle = '#0a1536';
  c.stroke();
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, earned ? '#fff0a8' : '#3a5286');
  g.addColorStop(1, earned ? '#ffb92e' : '#273b69');
  c.fillStyle = g;
  c.fill();
}

/** Замок закрытого уровня: `s` — ширина корпуса. */
export function paintLock(c: C2, x: number, y: number, s: number, color: string): void {
  c.lineWidth = s * 0.17;
  c.lineCap = 'butt';
  c.strokeStyle = color;
  c.beginPath();
  c.moveTo(x - s * 0.28, y);
  c.lineTo(x - s * 0.28, y - s * 0.22);
  c.arc(x, y - s * 0.22, s * 0.28, Math.PI, 0);
  c.lineTo(x + s * 0.28, y);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x - s / 2, y - s * 0.06, s, s * 0.72, s * 0.13);
  c.fill();
}

const NUMBER: Record<NodeState, string> = { bought: '#3a2700', ready: '#ffffff', idle: '#a9c4f2' };

/** Рисует атом уровней. Начало координат — ядро. */
export function paintLevels(c: C2, w: number, h: number, dots: LevelDot[], chosen: number, font: string): void {
  paintSpace(c, w, h);
  c.translate(w / 2, h / 2);
  paintDisc(c, LEVELS.rim, 1, '#142d6a', '#1e4392');
  paintScale(c, LEVELS.rim, 1);
  c.fillStyle = radial(c, 0, 0, ORBITS[0].r + 60, [[0, 'rgba(92,150,255,0.45)'], [1, 'rgba(58,112,226,0)']]);
  disc(c, 0, 0, ORBITS[0].r + 60);
  c.fill();
  paintTilts(c, LEVELS.reach, 1);
  c.lineWidth = 1.6;
  c.strokeStyle = 'rgba(127,176,255,0.4)';
  for (const { r } of ORBITS) {
    disc(c, 0, 0, r);
    c.stroke();
  }
  paintNucleus(c, LEVELS.core, 1, LEVELS.core * 2.2);
  const active = dots[chosen - 1];
  if (active.state === 'idle') paintLock(c, 0, -3, 30, '#3a2700');
  else {
    c.beginPath();
    c.moveTo(-10, -17);
    c.lineTo(19, 0);
    c.lineTo(-10, 17);
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = 6;
    c.fillStyle = c.strokeStyle = '#3a2700';
    c.stroke();
    c.fill();
  }
  // путь: пройденное — золотом, к уровню, который можно пройти, — зелёным
  c.lineCap = 'round';
  const line = (i: number): NodeState => (dots[i].state === 'bought' ? dots[i + 1].state : 'idle');
  for (const pass of ['idle', 'glow', 'line'] as const)
    for (let i = 0; i + 1 < dots.length; i++) {
      const state = line(i);
      if ((state === 'idle') !== (pass === 'idle')) continue;
      step(c, dots[i], dots[i + 1]);
      c.strokeStyle = state === 'idle' ? COLOR.line : state === 'ready' ? COLOR.ready : COLOR.gold;
      c.globalAlpha = pass === 'idle' ? 0.45 : pass === 'glow' ? 0.18 : 1;
      c.lineWidth = pass === 'idle' ? 2.5 : pass === 'glow' ? 12 : 4.5;
      c.stroke();
    }
  c.globalAlpha = 1;
  const put = (art: HTMLCanvasElement, d: LevelDot): void => c.drawImage(art, d.x - art.width / 2, d.y - art.height / 2);
  for (const d of dots) if (d.state !== 'idle') put(glowStamp(d.state, d.r), d);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const d of dots) {
    put(nodeStamp(d.state, false, d.r), d);
    if (d.level === chosen) {
      c.lineWidth = 3.5;
      c.strokeStyle = '#ffffff';
      disc(c, d.x, d.y, d.r * 1.24 + 2);
      c.stroke();
    }
    const open = d.state !== 'idle';
    c.font = `800 ${open ? 29 : 24}px ${font}`;
    c.fillStyle = NUMBER[d.state];
    c.fillText(String(d.level), d.x, d.y + (open ? -2 : 1));
    if (!open) continue;
    STAR.angles.forEach((deg, i) => {
      const q = (deg * Math.PI) / 180;
      paintStar(c, d.x + Math.sin(q) * (d.r + 1), d.y + Math.cos(q) * (d.r + 1), STAR.r, i < d.stars);
    });
  }
}

/** Уровень на эмблеме: номер, состояние, звёзды (null — не показывать), сколько в нём волн и сколько пройдено. */
export interface EmblemLevel {
  level: number;
  state: NodeState;
  stars: number | null;
  waves: number;
  cleared: number;
}

/** Эмблема уровня (карточка, пауза, конец партии): узел с номером, вокруг орбита из волн — пройденные золотом, на ней три звезды. `r` — радиус орбиты, начало координат — центр. */
export function paintLevelEmblem(c: C2, r: number, d: EmblemLevel, font: string): void {
  const { waves, cleared, stars } = d;
  c.fillStyle = radial(c, 0, 0, r * 1.5, [[0, 'rgba(92,150,255,0.42)'], [0.6, 'rgba(58,112,226,0.18)'], [1, 'rgba(50,100,210,0)']]);
  disc(c, 0, 0, r * 1.5);
  c.fill();
  paintTilts(c, r * 1.62, 1);
  // свет узла — под орбитой волн, чтобы не красить золото; слабее, чем на поле уровней
  const ball = Math.round(r * 0.56);
  const glow = glowStamp(d.state, ball);
  c.globalAlpha = 0.55;
  c.drawImage(glow, -glow.width / 2, -glow.height / 2);
  c.globalAlpha = 1;
  c.lineCap = 'butt';
  c.lineWidth = 9;
  for (let i = 0; i < waves; i++) {
    const at = (k: number): number => -Math.PI / 2 + ((i + k) * TAU) / waves;
    c.strokeStyle = i < cleared ? COLOR.gold : '#29437f';
    c.beginPath();
    c.arc(0, 0, r, at(0.14), at(0.86));
    c.stroke();
  }
  const art = nodeStamp(d.state, false, ball);
  c.drawImage(art, -art.width / 2, -art.height / 2);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (d.state === 'idle') return paintLock(c, 0, -5, ball * 0.8, NUMBER.idle);
  c.font = `800 ${Math.round(ball * 0.95)}px ${font}`;
  c.fillStyle = NUMBER[d.state];
  c.fillText(String(d.level), 0, 2);
  if (stars === null) return;
  [-46, 0, 46].forEach((deg, i) => {
    const q = (deg * Math.PI) / 180;
    paintStar(c, Math.sin(q) * r, -Math.cos(q) * r, r * 0.27, i < stars);
  });
}
