import { along, arrows, ball, pad, plus, rimFree, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** УХО: тёмно-синяя глубина, золотая улитка и полукружные каналы, звуковые волны от входа; клетки — волосковые с пучком буквой V, дорожка — ход в ушной сере. */
export const ear: Organ = {
  wall: ['#5a3a12', '#a8742a', 'rgba(255,236,190,0.18)'],
  shade: '6,8,36',
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.55, H * 0.5, 100, W * 0.55, H * 0.5, W * 0.65);
    g.addColorStop(0, '#34508c');
    g.addColorStop(1, '#141d42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // звук: дуги от входа
    for (let k = 0; k < 17; k++) {
      ctx.strokeStyle = `rgba(150,215,255,${0.2 - k * 0.008})`;
      ctx.lineWidth = 14 - k * 0.4;
      ctx.beginPath();
      ctx.arc(W + 60, H * 0.53, 150 + k * 112, Math.PI * 0.6, Math.PI * 1.4);
      ctx.stroke();
    }
    const tube = (pts: [number, number, number][]): void => {
      ctx.lineCap = 'round';
      for (const [extra, st] of [
        [22, '#4a2f10'],
        [0, '#c9963f'],
        [-0.45, '#e9c06a'],
        [-0.8, '#fbe6ae'],
      ] as const)
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay, w] = pts[i - 1];
          const [bx, by] = pts[i];
          ctx.strokeStyle = st;
          ctx.lineWidth = Math.max(4, extra >= 0 ? w + extra : w * (1 + extra));
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
    };
    const snail = (cx: number, cy: number, R: number, turn: number): void => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 130; i++) {
        const u = i / 130;
        const a = turn + u * TAU * 2.7;
        const rr = R * (1 - u * 0.86);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R * 0.27 * (1 - u * 0.62)]);
      }
      tube(pts);
    };
    snail(x0 + (W - x0) * 0.86, H * 0.86, 250, -2.2);
    snail(x0 + (W - x0) * 0.1, H * 0.93, 130, 0.4);
    const loop = (cx: number, cy: number, rx: number, ry: number, rot: number): void => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * TAU;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        pts.push([cx + px * Math.cos(rot) - py * Math.sin(rot), cy + px * Math.sin(rot) + py * Math.cos(rot), 34]);
      }
      tube(pts);
    };
    loop(x0 + 170, 150, 130, 86, 0.5);
    loop(x0 + 310, 130, 120, 84, -0.6);
    loop(x0 + 230, 240, 140, 66, 0.05);
    loop(W - 130, 170, 120, 100, 0.3);
  },
  cell(ctx, x, y, s) {
    pad(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.445, 0, TAU);
      },
      y,
      s,
      'rgba(246,212,138,0.92)',
      'rgba(190,134,56,0.92)',
      'rgba(255,244,208,0.7)',
      'rgba(4,6,28,0.6)',
    );
    ctx.strokeStyle = 'rgba(120,72,20,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.36, 0, TAU);
    ctx.stroke();
    for (const row of [0, 1])
      for (let i = -4; i <= 4; i++) {
        const px = x + i * s * 0.066;
        const py = y + s * (0.27 - row * 0.085) - Math.abs(i) * s * 0.068;
        ctx.fillStyle = 'rgba(96,52,10,0.6)';
        ctx.beginPath();
        ctx.arc(px, py + 1.5, 4.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = row === 0 ? '#fff2cc' : '#f6d892';
        ctx.beginPath();
        ctx.arc(px, py - 0.5, 2.9, 0, TAU);
        ctx.fill();
      }
    plus(ctx, x, y - s * 0.09, 'rgba(100,56,12,0.5)');
  },
  road(ctx, pw) {
    const rnd = rng(29);
    roadShadow(ctx, pw + 42, '2,4,20', 0.85, 30, 8);
    strokeAll(ctx, pw + 42, '#5b3810');
    strokeAll(ctx, pw + 34, '#b9801f');
    strokeAll(ctx, pw + 24, '#e8b23c');
    strokeAll(ctx, pw + 12, '#f6d071');
    strokeAll(ctx, pw + 2, '#8a5616');
    strokeAll(ctx, pw - 6, '#2f1a0a');
    strokeAll(ctx, pw * 0.56, '#3d240f');
    // капли серы по краям
    along(66, 25, (x, y, a, _s, e) => {
      const side = rnd() < 0.5 ? -1 : 1;
      const R = 8 + rnd() * 11;
      const o = side * (pw / 2 + 9);
      if (!rimFree(x - Math.sin(a) * o, y + Math.cos(a) * o, e, pw / 2 + 16)) return;
      ball(ctx, x - Math.sin(a) * o, y + Math.cos(a) * o, R, '#fff0b8', '#e7ad33', '#a06a16');
    });
    arrows(ctx, 'rgba(255,230,165,0.55)');
  },
};
