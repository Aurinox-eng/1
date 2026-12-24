import { DARK, ink, rng, type Organ } from './kit';

const plum = ink(330, 0.1);
const rose = ink(356, 0.14);

/** СЕРДЦЕ: мышца из закрученных волокон; места под башни — полосатые мышечные клетки. */
export const heart: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 100, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, plum(0.27));
    g.addColorStop(1, plum(0.16));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rnd = rng(73);
    const eyes: [number, number, number][] = [
      [x0 + (W - x0) * 0.64, H * 0.36, 1],
      [x0 + (W - x0) * 0.3, H * 0.7, -1],
    ];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 620; i++) {
      let x = x0 + rnd() * (W - x0);
      let y = rnd() * H;
      ctx.strokeStyle = rnd() < 0.55 ? rose(0.65, 0.08) : `rgba(${DARK},0.22)`;
      ctx.lineWidth = 7 + rnd() * 9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 9; k++) {
        let vx = 0.25;
        let vy = -0.5;
        for (const [ex, ey, spin] of eyes) {
          const dx = x - ex;
          const dy = y - ey;
          const d = Math.hypot(dx, dy) + 60;
          vx += (-dy / d) * spin * (500 / d);
          vy += (dx / d) * spin * (500 / d);
        }
        const l = Math.hypot(vx, vy);
        x += (vx / l) * 26;
        y += (vy / l) * 26;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  shape(ctx, x, y, s, c, r) {
    const w = s * 0.46;
    const h = s * 0.37;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((((c * 3 + r * 5) % 5) - 2) * 0.05);
    ctx.beginPath();
    ctx.moveTo(-w + 12, -h);
    ctx.quadraticCurveTo(0, -h - 4, w - 8, -h);
    for (let i = 0; i <= 4; i++) ctx.lineTo(w - (i % 2 ? 0 : 9), -h + ((i + 0.5) / 5) * 2 * h);
    ctx.lineTo(w - 8, h);
    ctx.quadraticCurveTo(0, h + 4, -w + 12, h);
    for (let i = 4; i >= 0; i--) ctx.lineTo(-w + (i % 2 ? 9 : 0), -h + ((i + 0.5) / 5) * 2 * h);
    ctx.closePath();
    ctx.restore();
  },
};
