import { along, arrows, labyrinth, plus, ramp, rng, roadShadow, strokeAll, TAU, tissue, type Organ } from './kit';

/** МОЧЕВОЙ ПУЗЫРЬ: светлая вода с бликами; клетки — пузыри, дорожка — глубокое течение с пеной по краям. */
export const bladder: Organ = {
  wall: ['#1c5f73', '#3f97a8', 'rgba(225,252,255,0.2)'],
  shade: '0,66,104',
  ground(ctx, W, H) {
    ctx.fillStyle = ramp(ctx, 0, 0, W * 0.4, H, '#a9ecec', '#63c8d2', '#3da3b8');
    ctx.fillRect(0, 0, W, H);
    // солнечная сетка на воде
    const cv = ripples();
    ctx.globalAlpha = 0.75;
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
  cell(ctx, x, y, s) {
    const R = s * 0.45;
    ctx.fillStyle = 'rgba(0,70,100,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 7, R, R * 0.96, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(x, y, R * 0.2, x, y, R);
    g.addColorStop(0, 'rgba(236,254,255,0.5)');
    g.addColorStop(0.72, 'rgba(196,244,250,0.62)');
    g.addColorStop(1, 'rgba(250,255,255,0.92)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,110,140,0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, R * 0.74, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, R * 0.76, Math.PI * 0.2, Math.PI * 0.32);
    ctx.stroke();
    plus(ctx, x, y, 'rgba(12,90,120,0.42)');
  },
  road(ctx, pw) {
    const rnd = rng(61);
    roadShadow(ctx, pw + 22, '0,50,80', 0.7, 26);
    strokeAll(ctx, pw + 22, '#d8f6fb');
    along(23, 6, (x, y, a) => {
      for (const side of [-1, 1]) {
        const o = side * (pw / 2 + 2 + rnd() * 16);
        ctx.fillStyle = rnd() < 0.7 ? '#f4fdff' : '#bfeaf3';
        ctx.beginPath();
        ctx.arc(x - Math.sin(a) * o, y + Math.cos(a) * o, 5 + rnd() * 9, 0, TAU);
        ctx.fill();
      }
    });
    strokeAll(ctx, pw + 2, '#5ab6cc');
    strokeAll(ctx, pw - 8, '#0c3d5e');
    strokeAll(ctx, pw * 0.6, '#114c73');
    ctx.lineCap = 'round';
    along(37, 12, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(150,226,250,0.3)';
      ctx.lineWidth = 4;
      const o = (rnd() - 0.5) * pw * 0.7;
      ctx.beginPath();
      ctx.moveTo(-20, o);
      ctx.quadraticCurveTo(0, o + 5, 20, o);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, 'rgba(225,250,255,0.6)');
  },
};
/** Блики на воде: светлые линии там, где сглаженный шум меняет знак. */
function ripples(): HTMLCanvasElement {
  const f = labyrinth(15, 2, 6);
  let top = 0;
  for (const v of f) top = Math.max(top, Math.abs(v));
  return tissue((i, data, at) => {
    const k = Math.max(0, 1 - Math.abs(f[i] / top) * 5.5);
    data[at] = 240;
    data[at + 1] = 255;
    data[at + 2] = 255;
    data[at + 3] = k * k * 215;
  });
}
