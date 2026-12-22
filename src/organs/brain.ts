import { along, arrows, hex, labyrinth, pad, plus, relief, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** МОЗГ: кора с извилинами во всю карту; клетки — бугорки коры, дорожка — борозда, по которой бежит импульс. */
export const brain: Organ = {
  wall: ['#3a2a52', '#665083', 'rgba(230,210,255,0.16)'],
  shade: '30,10,50',
  ground(ctx, W, H) {
    const cv = relief(labyrinth(9, 9, 4), hex('#5d3a63'), hex('#b98aa6'), hex('#e7c3cd'), 34);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.fillStyle = 'rgba(70,35,85,0.22)';
    ctx.fillRect(0, 0, W, H);
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 71 + r * 337 + 3);
    const a = Math.floor(rnd() * 4) * (Math.PI / 4);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bean = (): void => {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const q = (i / 40) * TAU;
        const rr = s * 0.455 * (1 - 0.13 * Math.pow(Math.abs(Math.sin(q)), 6));
        const px = Math.cos(q) * rr;
        const py = Math.sin(q) * rr * 0.94;
        const X = x + px * ca - py * sa;
        const Y = y + px * sa + py * ca;
        if (i === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.closePath();
    };
    pad(ctx, bean, y, s, '#dcb3c8', '#a27798', 'rgba(255,232,242,0.45)', 'rgba(40,14,52,0.65)');
    ctx.strokeStyle = 'rgba(110,55,100,0.45)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    for (const k of [-1, 1]) {
      ctx.moveTo(0, k * s * 0.33);
      ctx.quadraticCurveTo(k * s * 0.08, k * s * 0.24, k * s * 0.01, k * s * 0.15);
    }
    ctx.stroke();
    ctx.restore();
    plus(ctx, x, y, 'rgba(95,45,90,0.55)');
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 26, '30,5,45', 0.85, 34);
    strokeAll(ctx, pw + 26, '#7c4c78');
    strokeAll(ctx, pw + 10, '#4d2c57');
    strokeAll(ctx, pw, '#2c1838');
    strokeAll(ctx, pw * 0.55, '#352046');
    // нервный импульс: светлая нить с узелками
    roadShadow(ctx, 4, '127,232,255', 0.4, 12);
    strokeAll(ctx, 4, 'rgba(140,230,255,0.4)');
    along(110, 45, (x, y) => {
      for (const [r, alpha] of [
        [17, 0.1],
        [12, 0.18],
        [6, 0.85],
      ] as const) {
        ctx.fillStyle = `rgba(190,245,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    });
    arrows(ctx, 'rgba(235,220,255,0.5)');
  },
};
