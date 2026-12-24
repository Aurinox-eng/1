import { WORLD } from '../level';
import { along, arrows, DARK, halo, ink, ramp, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

const plum = ink(330, 0.1);
const rose = ink(356, 0.14);
const venous = ink(258, 0.17);
const mixed = ink(305, 0.16);

/** Наклон клетки мышцы: у каждого места свой. */
const leanOf = (c: number, r: number): number => (((c * 3 + r * 5) % 5) - 2) * 0.05;

/** СЕРДЦЕ: мышца из закрученных волокон; клетки — полосатые мышечные, дорожка — кровь от синей у входа к алой у организма. */
export const heart: Organ = {
  wall: [plum(0.15), plum(0.23), rose(0.74, 0.14)],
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
    ctx.rotate(leanOf(c, r));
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
  detail(ctx, x, y, s, c, r) {
    const w = s * 0.46;
    const h = s * 0.37;
    this.shape(ctx, x, y, s, c, r);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(leanOf(c, r));
    ctx.strokeStyle = `rgba(${DARK},0.2)`;
    ctx.lineWidth = 3.5;
    for (let k = -w + 14; k < w; k += 8.5) {
      ctx.beginPath();
      ctx.moveTo(k, -h - 4);
      ctx.lineTo(k, h + 4);
      ctx.stroke();
    }
    ctx.fillStyle = rose(0.65, 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.2, s * 0.145, 0, 0, TAU);
    ctx.fill();
  },
  road(ctx, pw) {
    const W = WORLD.w;
    const tone = (light: number): CanvasGradient => ramp(ctx, W, 0, 150, 0, venous(light), venous(light), mixed(light), rose(light), rose(light));
    roadShadow(ctx, pw + 36, halo(320), 0.26, 32);
    strokeAll(ctx, pw + 36, tone(0.17));
    strokeAll(ctx, pw + 30, tone(0.37));
    strokeAll(ctx, pw + 16, tone(0.25));
    strokeAll(ctx, pw + 4, tone(0.72));
    strokeAll(ctx, pw - 2, tone(0.13));
    strokeAll(ctx, pw * 0.58, tone(0.175));
    const rnd = rng(14);
    along(44, 18, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.translate(0, (rnd() - 0.5) * pw * 0.62);
      ctx.rotate(rnd() * TAU);
      ctx.scale(1, 0.5 + rnd() * 0.5);
      ctx.fillStyle = rose(0.85, 0.07);
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
    arrows(ctx, rose(0.94, 0.42));
  },
};
