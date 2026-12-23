import { css, hex, mix, ramp, TAU, type Ctx, type Rgb } from './organs/kit';
import { FONT } from './theme';

/** Рисунки главного меню: название игры буквами-леденцами и затемнение под столбцом кнопок. Рисуются один раз в картинку. */

const INK: Rgb = [14, 8, 26];
const WHITE: Rgb = [255, 255, 255];

/** Слово из толстых округлых букв: каждая чуть повёрнута и сдвинута, снизу у них есть толщина. (x, y) — левый край и середина строки, `top` и `low` — цвета букв сверху и снизу. */
function chunkyWord(ctx: Ctx, word: string, x: number, y: number, size: number, top: string, low: string): number {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const gap = size * 0.09;
  const letters = [...word].map((ch, i) => ({ ch, w: ctx.measureText(ch).width, turn: ((i * 7) % 5 - 2) * 0.022, dy: ((i * 3) % 4 - 1.5) * size * 0.022, x: 0 }));
  let at = x;
  for (const l of letters) {
    l.x = at + l.w / 2;
    at += l.w + gap;
  }
  const each = (draw: (ch: string) => void): void => {
    for (const l of letters) {
      ctx.save();
      ctx.translate(l.x, y + l.dy);
      ctx.rotate(l.turn);
      draw(l.ch);
      ctx.restore();
    }
  };
  const depth = size * 0.09;
  const side = css(mix(hex(low), INK, 0.62));
  // тень и общий тёмный контур под всеми буквами
  each((ch) => {
    ctx.lineWidth = size * 0.34;
    ctx.strokeStyle = css(INK, 0.35);
    ctx.strokeText(ch, 0, depth + size * 0.08);
  });
  each((ch) => {
    ctx.lineWidth = size * 0.27;
    ctx.strokeStyle = css(INK);
    ctx.strokeText(ch, 0, depth);
    ctx.strokeText(ch, 0, 0);
  });
  // толщина букв
  each((ch) => {
    ctx.lineWidth = size * 0.12;
    ctx.strokeStyle = side;
    for (let d = depth; d > 0; d -= 2) ctx.strokeText(ch, 0, d);
  });
  each((ch) => {
    const face = ramp(ctx, 0, -size * 0.42, 0, size * 0.42, top, css(mix(hex(top), hex(low), 0.5)), low);
    ctx.lineWidth = size * 0.12;
    ctx.strokeStyle = face;
    ctx.strokeText(ch, 0, 0);
    ctx.fillStyle = face;
    ctx.fillText(ch, 0, 0);
    // блик по верхней кромке: тонкая светлая обводка внутри буквы
    ctx.save();
    ctx.translate(-size * 0.012, -size * 0.03);
    ctx.lineWidth = size * 0.03;
    ctx.strokeStyle = ramp(ctx, 0, -size * 0.42, 0, size * 0.1, css(WHITE, 0.95), css(WHITE, 0));
    ctx.strokeText(ch, 0, 0);
    ctx.restore();
  });
  return at - gap;
}
/** Ширина слова той же раскладки. */
function chunkyWidth(ctx: Ctx, word: string, size: number): number {
  ctx.font = `bold ${size}px ${FONT}`;
  return [...word].reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + size * 0.09 * ([...word].length - 1);
}

/** Капсула с надписью внутри: белая и синяя половины. */
function wordCapsule(ctx: Ctx, cx: number, cy: number, w: number, h: number, word: string): void {
  const body = (grow: number): void => {
    ctx.beginPath();
    ctx.roundRect(cx - w / 2 - grow, cy - h / 2 - grow, w + grow * 2, h + grow * 2, h / 2 + grow);
  };
  body(7);
  ctx.fillStyle = css(INK);
  ctx.fill();
  body(0);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = ramp(ctx, 0, cy - h / 2, 0, cy + h / 2, '#ffffff', '#dfe8f7', '#9fb0d2');
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.fillStyle = ramp(ctx, 0, cy - h / 2, 0, cy + h / 2, '#8cc6ff', '#2f7fe8', '#174a9c');
  ctx.fillRect(cx, cy - h / 2, w / 2, h);
  ctx.fillStyle = 'rgba(12,30,80,0.5)';
  ctx.fillRect(cx - 2, cy - h / 2, 4, h);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2 + h * 0.3, cy - h * 0.38, w - h * 0.6, h * 0.2, h * 0.1);
  ctx.fill();
  ctx.restore();
  ctx.font = `bold ${h * 0.66}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = h * 0.2;
  ctx.strokeStyle = css(INK);
  ctx.strokeText(word, cx, cy + h * 0.03);
  ctx.fillStyle = '#fff7d6';
  ctx.fillText(word, cx, cy + h * 0.03);
}

/** Размер картинки названия, пикселей экрана игры. */
export const LOGO = { w: 560, h: 226 };
/** Название: первое слово, капсула со словом посередине, последнее слово. Слова — из перевода `gameTitle`. */
export function paintLogo(ctx: Ctx, title: string): void {
  const words = title.toUpperCase().split(' ');
  const [first, mid, last] = [words[0], words.slice(1, -1).join(' '), words[words.length - 1]];
  const fit = (word: string, size: number): number => Math.min(size, (size * (LOGO.w - 44)) / chunkyWidth(ctx, word, size));
  const s1 = fit(first, 96);
  const s2 = fit(last, 88);
  chunkyWord(ctx, last, 22, 172, s2, '#d9ff8a', '#2fae3e');
  const end = chunkyWord(ctx, first, 22, 56, s1, '#ffffff', '#5fb2ff');
  const w = Math.max(96, 30 + mid.length * 21);
  void end;
  ctx.save();
  ctx.translate(LOGO.w / 2 - 20, 114);
  ctx.rotate(-0.045);
  wordCapsule(ctx, 0, 0, w, 40, mid.toLowerCase());
  ctx.restore();
}

/** Затемнение под столбцом кнопок: цвет — тень органа («r,g,b»), вправо тает; снизу и сверху — мягкая рамка кадра. */
export function paintVeil(ctx: Ctx, w: number, h: number, shade: string): void {
  const [r, g, b] = shade.split(',').map(Number);
  const c = `${Math.round(r * 0.5 + 5)},${Math.round(g * 0.5 + 3)},${Math.round(b * 0.5 + 12)}`;
  ctx.fillStyle = ramp(ctx, 0, 0, w * 0.62, 0, `rgba(${c},0.94)`, `rgba(${c},0.9)`, `rgba(${c},0.8)`, `rgba(${c},0.36)`, `rgba(${c},0)`);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ramp(ctx, 0, 0, 0, h, 'rgba(6,3,14,0.5)', 'rgba(6,3,14,0)', 'rgba(6,3,14,0)', 'rgba(6,3,14,0)', 'rgba(6,3,14,0.55)');
  ctx.fillRect(0, 0, w, h);
}

/** Капля-снаряд (белая: цвет — оттенком картинки). */
export function paintShot(ctx: Ctx, r: number): void {
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2);
  glow.addColorStop(0, 'rgba(255,255,255,0.8)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
}
