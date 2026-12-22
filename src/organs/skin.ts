import { WORLD } from '../level';
import { along, arrows, ball, castShadow, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** КОЖА: срез по слоям — роговой слой, эпидермис, дерма, жир; волосы. Клетки свои в каждом слое, дорожка — порез. */
const SKIN_EDGES = [0.17, 0.36, 0.7];
const skinWave = (k: number, x: number, H: number): number => H * SKIN_EDGES[k] + Math.sin(x / 150 + k * 2) * 20 + Math.sin(x / 61 + k) * 9;
export const skin: Organ = {
  wall: ['#7a3b2c', '#b06a4c', 'rgba(255,230,200,0.16)'],
  shade: '74,30,12',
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
    band(-1, grad(0, H * 0.18, '#e9d2b4', '#cfa983'));
    const rnd = rng(31);
    // чешуйки рогового слоя
    for (let i = 0; i < 150; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H * 0.17;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,244,222,0.4)' : 'rgba(150,104,70,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, 40 + rnd() * 50, 6 + rnd() * 7, (rnd() - 0.5) * 0.25, 0, TAU);
      ctx.fill();
    }
    castShadow(ctx, () => edge(0), '90,40,20', 0.5, 20);
    band(0, grad(H * 0.17, H * 0.36, '#c98a68', '#b06a52'));
    for (let row = 0; row < 7; row++)
      for (let x = x0 + (row % 2) * 27; x < W; x += 54) {
        const y = H * 0.19 + row * 42;
        if (y < skinWave(0, x, H) + 22 || y > skinWave(1, x, H) - 14) continue;
        ctx.fillStyle = 'rgba(235,175,140,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 23, 17, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(110,45,35,0.4)';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, TAU);
        ctx.fill();
      }
    castShadow(ctx, () => edge(1), '90,20,20', 0.5, 24);
    band(1, grad(H * 0.36, H * 0.7, '#b9605f', '#96414c'));
    // волокна дермы
    ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = H * 0.4 + rnd() * H * 0.29;
      ctx.strokeStyle = rnd() < 0.7 ? 'rgba(255,190,180,0.2)' : 'rgba(90,20,40,0.22)';
      ctx.lineWidth = 4 + rnd() * 6;
      ctx.beginPath();
      ctx.moveTo(x - 90, y);
      ctx.bezierCurveTo(x - 30, y - 34, x + 30, y + 34, x + 90, y + (rnd() - 0.5) * 24);
      ctx.stroke();
    }
    castShadow(ctx, () => edge(2), '80,20,20', 0.5, 24);
    band(2, grad(H * 0.7, H, '#d99a3e', '#b06f22'));
    // жировые дольки
    for (let i = 0; i < 230; i++) {
      const x = x0 + rnd() * (W - x0);
      const r = 26 + rnd() * 34;
      const y = H * 0.72 + rnd() * H * 0.3;
      if (y < skinWave(2, x, H) + r * 0.8) continue;
      ball(ctx, x, y, r, 'rgba(255,232,150,0.75)', 'rgba(240,184,84,0.6)', 'rgba(176,108,30,0.75)');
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
      ctx.strokeStyle = 'rgba(120,50,45,0.85)';
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(x + lean, -20);
      ctx.quadraticCurveTo(x, H * 0.3, x - lean * 0.4, yb);
      ctx.stroke();
      ball(ctx, x - lean * 0.4, yb + 8, 32, '#d9837a', '#9d4348', '#5e1f2a');
      ctx.strokeStyle = '#3a2018';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(x + lean, -20);
      ctx.quadraticCurveTo(x, H * 0.3, x - lean * 0.4, yb);
      ctx.stroke();
    }
  },
  cell(ctx, x, y, s) {
    const H = WORLD.h;
    const shadow = 'rgba(60,20,10,0.42)';
    if (y < skinWave(0, x, H)) {
      // роговой слой: плоская чешуйка
      const flake = (): void => {
        ctx.beginPath();
        ctx.moveTo(x - s * 0.47, y);
        ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.36, x, y - s * 0.33);
        ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.36, x + s * 0.47, y);
        ctx.quadraticCurveTo(x + s * 0.3, y + s * 0.36, x, y + s * 0.33);
        ctx.quadraticCurveTo(x - s * 0.3, y + s * 0.36, x - s * 0.47, y);
        ctx.closePath();
      };
      pad(ctx, flake, y, s * 0.76, '#fff3dc', '#dcb98f', 'rgba(140,92,56,0.6)', shadow);
      plus(ctx, x, y, 'rgba(120,76,44,0.4)');
    } else if (y < skinWave(1, x, H)) {
      // эпидермис: многоугольная клетка с ядром
      const hexagon = (): void => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + Math.PI / 6;
          const px = x + Math.cos(a) * s * 0.49;
          const py = y + Math.sin(a) * s * 0.49;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      pad(ctx, hexagon, y, s, '#f3c3a0', '#d08f6c', 'rgba(122,56,40,0.7)', shadow);
      ctx.fillStyle = 'rgba(140,60,50,0.4)';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, TAU);
      ctx.fill();
      plus(ctx, x, y, 'rgba(255,235,220,0.55)');
    } else if (y < skinWave(2, x, H)) {
      // дерма: вытянутые волокна
      const fibre = (): void => {
        ctx.beginPath();
        ctx.ellipse(x, y, s * 0.46, s * 0.37, -0.12, 0, TAU);
      };
      pad(ctx, fibre, y, s * 0.87, '#ee9b93', '#c0606a', 'rgba(150,50,66,0.45)', shadow);
      ctx.strokeStyle = 'rgba(255,205,198,0.6)';
      for (const d of [-0.16, 0.16]) {
        ctx.beginPath();
        ctx.ellipse(x, y + s * d, s * 0.32, s * 0.08, -0.12, 0, Math.PI, d < 0);
        ctx.stroke();
      }
      plus(ctx, x, y, 'rgba(110,24,44,0.4)');
    } else {
      // жировая клетка с бликом
      const drop = (): void => {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.46, 0, TAU);
      };
      pad(ctx, drop, y, s, '#ffe9a4', '#eab652', 'rgba(150,90,20,0.6)', 'rgba(90,45,5,0.4)');
      ctx.strokeStyle = 'rgba(255,250,215,0.6)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.35, Math.PI * 1.1, Math.PI * 1.5);
      ctx.stroke();
      plus(ctx, x, y, 'rgba(130,78,16,0.45)');
    }
  },
  road(ctx, pw) {
    const rnd = rng(5); // рваные края раны
    roadShadow(ctx, pw + 18, '60,0,0', 0.7, 22);
    strokeAll(ctx, pw + 18, '#e58f82');
    along(20, 4, (x, y, a) => {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = '#e58f82';
        ctx.beginPath();
        ctx.arc((rnd() - 0.5) * 8, side * (pw / 2 + 4 + rnd() * 7), 9 + rnd() * 7, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    });
    strokeAll(ctx, pw + 2, '#a32a30');
    strokeAll(ctx, pw - 10, '#7a151d');
    along(24, 8, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = `rgba(${rnd() < 0.5 ? '190,45,48' : '70,6,14'},0.35)`;
      ctx.beginPath();
      ctx.ellipse(0, (rnd() - 0.5) * pw * 0.7, 10 + rnd() * 12, 5 + rnd() * 6, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
    arrows(ctx, 'rgba(255,220,205,0.45)');
  },
};
