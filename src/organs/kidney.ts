import { along, arrows, blob, castShadow, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** ПОЧКИ: разрез — бордовая кора, полосатые пирамиды сходятся к лоханке; клетки — клубочки сосудов, дорожка — золотой каналец. */
export const kidney: Organ = {
  wall: ['#5b1a2b', '#93384a', 'rgba(255,205,190,0.18)'],
  shade: '24,0,12',
  ground(ctx, W, H, x0) {
    const cx = x0 + 150;
    const cy = H * 0.5;
    ctx.fillStyle = '#5d1a2d';
    ctx.fillRect(0, 0, W, H);
    const rnd = rng(19);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(190,80,90,0.28)' : 'rgba(40,5,18,0.3)';
      ctx.beginPath();
      ctx.arc(x0 + rnd() * (W - x0), rnd() * H, 5 + rnd() * 10, 0, TAU);
      ctx.fill();
    }
    // пирамиды: полосы веером
    for (let n = -3; n <= 3; n++) {
      const mid = n * 0.275;
      const half = 0.115;
      const near = 420;
      const far = 1560 - Math.abs(n) * 60;
      const P = (a: number, d: number): [number, number] => [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      const pyramid = (): void => {
        ctx.beginPath();
        ctx.moveTo(...P(mid, near));
        ctx.lineTo(...P(mid - half, far));
        ctx.quadraticCurveTo(...P(mid, far + 110), ...P(mid + half, far));
        ctx.closePath();
      };
      castShadow(ctx, pyramid, '25,0,10', 0.7, 30);
      pyramid();
      ctx.fillStyle = '#a4475a';
      ctx.fill();
      for (let k = 0; k < 13; k++) {
        const a = mid - half + ((k + 0.5) / 13) * half * 2;
        ctx.strokeStyle = k % 2 ? 'rgba(232,140,140,0.5)' : 'rgba(90,20,45,0.5)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(...P(mid + (a - mid) * 0.12, near + 20));
        ctx.lineTo(...P(a, far + 10));
        ctx.stroke();
      }
    }
    // лоханка
    const pelvis = (): void => blob(ctx, cx, cy, 1, 7, 0.09, 0.4, 400, 470);
    castShadow(ctx, pelvis, '25,0,10', 0.6, 30);
    pelvis();
    ctx.fillStyle = '#d9a063';
    ctx.fill();
    blob(ctx, cx, cy, 1, 7, 0.09, 0.4, 340, 405);
    ctx.fillStyle = '#ecc489';
    ctx.fill();
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 37 + r * 149 + 9);
    const ph = rnd() * TAU;
    pad(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.45, 0, TAU);
      },
      y,
      s,
      'rgba(248,214,190,0.9)',
      'rgba(214,150,132,0.9)',
      'rgba(255,240,228,0.7)',
      'rgba(25,0,12,0.6)',
    );
    ctx.fillStyle = 'rgba(146,36,58,0.75)';
    blob(ctx, x, y, s * 0.33, 7, 0.07, ph);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, st] of [
      [9, 'rgba(120,20,44,0.8)'],
      [5.5, '#e2707a'],
    ] as const) {
      ctx.strokeStyle = st;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i <= 84; i++) {
        const a = (i / 84) * TAU * 2 + ph;
        const rr = s * (0.19 + 0.085 * Math.sin(a * 3.5));
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    plus(ctx, x, y, 'rgba(255,236,226,0.75)');
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 50, '20,0,10', 0.85, 30, 8);
    strokeAll(ctx, pw + 50, '#7d4a10');
    strokeAll(ctx, pw + 42, '#f2c24e'); // стенка канальца сложена из клеток с ядрами
    along(33, 10, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = '#a8701c';
      ctx.lineWidth = 3.5;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, k * (pw / 2 + 1));
        ctx.lineTo(0, k * (pw / 2 + 20));
        ctx.stroke();
        ctx.fillStyle = '#b06a1c';
        ctx.beginPath();
        ctx.arc(16, k * (pw / 2 + 11), 5.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    });
    strokeAll(ctx, pw + 3, '#a8701c');
    strokeAll(ctx, pw - 6, '#432706');
    strokeAll(ctx, pw * 0.56, '#54340b');
    arrows(ctx, 'rgba(255,236,170,0.6)');
  },
};
