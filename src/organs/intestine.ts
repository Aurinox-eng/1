import { along, arrows, blob, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** КИШЕЧНИК: тёмная полость с петлями вдали; дорожка — сама кишка с перетяжками; клетки — ворсинки. */
export const intestine: Organ = {
  wall: ['#5b2418', '#8f4630', 'rgba(255,205,170,0.16)'],
  shade: '15,3,2',
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 100, W * 0.5, H * 0.5, W * 0.65);
    g.addColorStop(0, '#5a2a22');
    g.addColorStop(1, '#27100e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // дальние петли
    const rnd = rng(21);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < 9; k++) {
      const y0 = -40 + k * 190;
      const wave = (w: number, st: string): void => {
        ctx.beginPath();
        for (let i = 0; i <= 70; i++) {
          const x = x0 - 60 + (i / 70) * (W - x0 + 120);
          const y = y0 + Math.sin(x / 118 + k * 1.9) * 78 + Math.sin(x / 47 + k) * 12;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineWidth = w;
        ctx.strokeStyle = st;
        ctx.stroke();
      };
      wave(132, 'rgba(30,8,8,0.8)');
      wave(112, '#7d3f35');
      wave(80, '#8f4f44');
      wave(30, 'rgba(235,165,145,0.2)');
      void rnd;
    }
    ctx.fillStyle = 'rgba(35,12,10,0.3)';
    ctx.fillRect(0, 0, W, H);
  },
  cell(ctx, x, y, s, c, r) {
    const ph = (c * 7 + r * 13) % 6;
    pad(ctx, () => blob(ctx, x, y, s * 0.435, 8, 0.085, ph), y, s, '#e2958a', '#a9544f', 'rgba(255,214,204,0.45)', 'rgba(20,4,2,0.55)');
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - ph / 8 + (Math.PI * 1.5) / 8;
      ctx.strokeStyle = 'rgba(120,36,36,0.38)';
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.24, y + Math.sin(a) * s * 0.24);
      ctx.lineTo(x + Math.cos(a) * s * 0.38, y + Math.sin(a) * s * 0.38);
      ctx.stroke();
    }
    blob(ctx, x, y, s * 0.2, 8, 0.05, ph);
    ctx.fillStyle = 'rgba(255,205,192,0.28)';
    ctx.fill();
    plus(ctx, x, y, 'rgba(110,38,20,0.5)');
  },
  road(ctx, pw) {
    const step = 74;
    const half = pw / 2; // перетяжки: бугры стенки через равные промежутки
    const lobes = (k: number, st: (x: number, y: number) => string | CanvasGradient): void =>
      along(step, step / 2, (x, y, a) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = st(x, y);
        ctx.beginPath();
        ctx.ellipse(0, 0, step * 0.68 + k, half + 36 + k, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
    roadShadow(ctx, pw + 30, '10,0,0', 0.85, 30, 10);
    strokeAll(ctx, pw + 30, '#7d3026');
    lobes(5, () => '#7d3026');
    strokeAll(ctx, pw + 26, '#d9806c');
    lobes(0, () => '#e08d78');
    along(step, step / 2, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      for (const k of [-1, 1]) {
        ctx.fillStyle = k < 0 ? 'rgba(255,214,196,0.55)' : 'rgba(255,190,170,0.28)';
        ctx.beginPath();
        ctx.ellipse(-4, k * (half + 20), step * 0.36, 8, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    });
    strokeAll(ctx, pw + 6, '#9c4236');
    strokeAll(ctx, pw - 4, '#5f1f1c');
    strokeAll(ctx, pw * 0.55, '#6f2824');
    along(step, 0, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(222,130,112,0.42)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-3, k * (half - 5));
        ctx.quadraticCurveTo(9, k * half * 0.6, 3, k * half * 0.32);
        ctx.stroke();
      }
      ctx.restore();
    });
    arrows(ctx, 'rgba(255,215,195,0.45)');
  },
};
