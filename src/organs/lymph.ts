import { along, blob, blurOf, pad, plus, ramp, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** ЛИМФА: тёмная зелень со светящейся сетью сосудов и узлами; клетки — лимфоциты с большим ядром, дорожка — сосуд-бусы с клапанами. */
export const lymph: Organ = {
  wall: ['#12463a', '#2c7a62', 'rgba(205,255,230,0.18)'],
  shade: '0,22,18',
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.55, H * 0.5, 100, W * 0.55, H * 0.5, W * 0.65);
    g.addColorStop(0, '#1f5c4b');
    g.addColorStop(1, '#0a2622');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rnd = rng(88);
    const p: [number, number][] = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) p.push([x0 + (i + 0.2 + rnd() * 0.6) * ((W - x0) / 9), (j + 0.2 + rnd() * 0.6) * (H / 7)]);
    ctx.lineCap = 'round';
    for (const [w, st] of [
      [26, 'rgba(120,230,175,0.16)'],
      [9, 'rgba(190,255,220,0.34)'],
    ] as const) {
      ctx.strokeStyle = st;
      ctx.lineWidth = w;
      for (const a of p)
        for (const b of p) {
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (d < 40 || d > 262 || a[0] > b[0]) continue;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.18, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.18, b[0], b[1]);
          ctx.stroke();
        }
    }
    // лимфоузлы в разрезе
    for (const [u, v, R, rot] of [
      [0.07, 0.1, 150, 0.4],
      [0.9, 0.9, 190, -0.5],
      [0.14, 0.95, 130, 0.2],
      [0.93, 0.14, 130, 1.1],
      [0.42, 0.06, 105, 0],
    ] as const) {
      const x = x0 + (W - x0) * u;
      const y = H * v;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = 'rgba(0,20,15,0.7)';
      ctx.shadowBlur = blurOf(ctx, 26);
      blob(ctx, 0, 0, R, 2, 0.08, 1.2, 1.2, 0.85);
      ctx.fillStyle = '#4aa37e';
      ctx.fill();
      ctx.shadowBlur = 0;
      blob(ctx, 0, 0, R * 0.87, 2, 0.08, 1.2, 1.2, 0.85);
      ctx.fillStyle = '#2b7158';
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        const px = Math.cos(a) * R * 0.8;
        const py = Math.sin(a) * R * 0.56;
        ctx.fillStyle = '#7bd3a4';
        ctx.beginPath();
        ctx.arc(px, py, R * 0.15, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#c8f5d8';
        ctx.beginPath();
        ctx.arc(px, py, R * 0.075, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 29 + r * 307 + 17);
    const a = rnd() * TAU;
    const nx = x + Math.cos(a) * s * 0.045;
    const ny = y + Math.sin(a) * s * 0.045;
    pad(
      ctx,
      () => blob(ctx, x, y, s * 0.45, 9, 0.016, a),
      y,
      s,
      'rgba(214,240,232,0.92)',
      'rgba(150,200,192,0.92)',
      'rgba(245,255,250,0.75)',
      'rgba(0,18,14,0.6)',
    );
    ctx.fillStyle = ramp(ctx, 0, ny - s * 0.34, 0, ny + s * 0.34, '#a08fd6', '#7560b4');
    ctx.beginPath();
    ctx.arc(nx, ny, s * 0.345, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const b = a + (i / 7) * TAU;
      const q = s * (0.17 + rnd() * 0.08);
      ctx.fillStyle = 'rgba(70,46,132,0.42)';
      blob(ctx, nx + Math.cos(b) * q, ny + Math.sin(b) * q, s * (0.045 + rnd() * 0.035), 3, 0.2, b);
      ctx.fill();
    }
    plus(ctx, x, y, 'rgba(238,232,255,0.7)');
  },
  road(ctx, pw) {
    const step = 128;
    const bead = (k: number, st: string): void => {
      along(step, step / 2, (x, y, a) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = st;
        ctx.beginPath();
        ctx.ellipse(0, 0, step * 0.6, pw / 2 + k, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
    };
    roadShadow(ctx, pw + 20, '0,15,10', 0.85, 28, 8);
    strokeAll(ctx, pw + 20, '#3a8a6c');
    bead(27, '#3a8a6c');
    strokeAll(ctx, pw + 12, '#e4ffe9');
    bead(22, '#e4ffe9');
    strokeAll(ctx, pw + 2, '#8fe0b4');
    bead(13, '#8fe0b4');
    strokeAll(ctx, pw - 8, '#12453a');
    bead(3, '#12453a');
    strokeAll(ctx, pw * 0.5, '#1a574a');
    // створки клапанов: показывают ход
    ctx.lineCap = 'round';
    along(step, 0, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(214,255,228,0.72)';
      ctx.lineWidth = 6;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-12, k * (pw / 2 - 5));
        ctx.quadraticCurveTo(12, k * pw * 0.32, 20, k * 9);
        ctx.stroke();
      }
      ctx.restore();
    });
  },
};
