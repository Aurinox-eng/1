import { WORLD } from '../level';
import { ball, castShadow, DARK, ink, rng, TAU, type Organ } from './kit';

const horn = ink(80, 0.07);
const clay = ink(58, 0.11);
const derma = ink(345, 0.08);
const amber = ink(74, 0.1);

/** КОЖА: срез по слоям — роговой слой, эпидермис, дерма, жир; волосы. Места под башни в каждом слое свои. */
const SKIN_EDGES = [0.17, 0.36, 0.7];
const skinWave = (k: number, x: number, H: number): number => H * SKIN_EDGES[k] + Math.sin(x / 150 + k * 2) * 20 + Math.sin(x / 61 + k) * 9;
export const skin: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    // верхний край слоя; −1 — роговой слой, он начинается с края карты
    const edge = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(0, k < 0 ? 0 : skinWave(k, 0, H));
      if (k < 0) ctx.lineTo(W, 0);
      else for (let x = 0; x <= W + 16; x += 16) ctx.lineTo(x, skinWave(k, x, H));
    };
    const band = (k: number, fill: string | CanvasGradient): void => {
      edge(k);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const grad = (y0: number, y1: number, a: string, b: string): CanvasGradient => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      return g;
    };
    band(-1, grad(0, H * 0.18, horn(0.33), horn(0.27)));
    const rnd = rng(31);
    // чешуйки рогового слоя
    for (let i = 0; i < 150; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H * 0.17;
      ctx.fillStyle = rnd() < 0.5 ? horn(0.7, 0.1) : horn(0.12, 0.3);
      ctx.beginPath();
      ctx.ellipse(x, y, 40 + rnd() * 50, 6 + rnd() * 7, (rnd() - 0.5) * 0.25, 0, TAU);
      ctx.fill();
    }
    castShadow(ctx, () => edge(0), DARK, 0.5, 20);
    band(0, grad(H * 0.17, H * 0.36, clay(0.27), clay(0.23)));
    for (let row = 0; row < 7; row++)
      for (let x = x0 + (row % 2) * 27; x < W; x += 54) {
        const y = H * 0.19 + row * 42;
        if (y < skinWave(0, x, H) + 22 || y > skinWave(1, x, H) - 14) continue;
        ctx.fillStyle = clay(0.6, 0.12);
        ctx.beginPath();
        ctx.ellipse(x, y, 23, 17, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(${DARK},0.35)`;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, TAU);
        ctx.fill();
      }
    castShadow(ctx, () => edge(1), DARK, 0.5, 24);
    band(1, grad(H * 0.36, H * 0.7, derma(0.25), derma(0.21)));
    // волокна дермы
    ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = H * 0.4 + rnd() * H * 0.29;
      ctx.strokeStyle = rnd() < 0.7 ? derma(0.65, 0.1) : `rgba(${DARK},0.25)`;
      ctx.lineWidth = 4 + rnd() * 6;
      ctx.beginPath();
      ctx.moveTo(x - 90, y);
      ctx.bezierCurveTo(x - 30, y - 34, x + 30, y + 34, x + 90, y + (rnd() - 0.5) * 24);
      ctx.stroke();
    }
    castShadow(ctx, () => edge(2), DARK, 0.5, 24);
    band(2, grad(H * 0.7, H, amber(0.24), amber(0.19)));
    // жировые дольки
    for (let i = 0; i < 230; i++) {
      const x = x0 + rnd() * (W - x0);
      const r = 26 + rnd() * 34;
      const y = H * 0.72 + rnd() * H * 0.3;
      if (y < skinWave(2, x, H) + r * 0.8) continue;
      ball(ctx, x, y, r, amber(0.42, 0.7), amber(0.32, 0.6), amber(0.2, 0.75));
    }
    // волосы и луковицы
    for (const [hx, lean] of [
      [0.2, 30],
      [0.44, -26],
      [0.66, 34],
      [0.9, -20],
    ] as const) {
      const x = x0 + (W - x0) * hx;
      const yb = H * 0.62;
      ctx.strokeStyle = derma(0.17, 0.85);
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(x + lean, -20);
      ctx.quadraticCurveTo(x, H * 0.3, x - lean * 0.4, yb);
      ctx.stroke();
      ball(ctx, x - lean * 0.4, yb + 8, 32, derma(0.42), derma(0.3), derma(0.18));
      ctx.strokeStyle = clay(0.1);
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(x + lean, -20);
      ctx.quadraticCurveTo(x, H * 0.3, x - lean * 0.4, yb);
      ctx.stroke();
    }
  },
  shape(ctx, x, y, s) {
    const H = WORLD.h;
    ctx.beginPath();
    if (y < skinWave(0, x, H)) {
      // роговой слой: плоская чешуйка
      ctx.moveTo(x - s * 0.47, y);
      ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.36, x, y - s * 0.33);
      ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.36, x + s * 0.47, y);
      ctx.quadraticCurveTo(x + s * 0.3, y + s * 0.36, x, y + s * 0.33);
      ctx.quadraticCurveTo(x - s * 0.3, y + s * 0.36, x - s * 0.47, y);
      ctx.closePath();
    } else if (y < skinWave(1, x, H)) {
      // эпидермис: шестиугольная клетка
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.PI / 6;
        ctx.lineTo(x + Math.cos(a) * s * 0.49, y + Math.sin(a) * s * 0.49);
      }
      ctx.closePath();
    } else if (y < skinWave(2, x, H)) {
      // дерма: вытянутое волокно
      ctx.ellipse(x, y, s * 0.46, s * 0.37, -0.12, 0, TAU);
    } else {
      // подкожный слой: круглая жировая клетка
      ctx.arc(x, y, s * 0.46, 0, TAU);
    }
  },
};
