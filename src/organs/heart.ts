import { WORLD } from '../level';
import { along, arrows, pad, plus, ramp, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** СЕРДЦЕ: мышца из закрученных волокон; клетки — полосатые мышечные, дорожка — кровь от синей у входа к алой у организма. */
export const heart: Organ = {
  wall: ['#6a0a18', '#b01e2e', 'rgba(255,190,190,0.2)'],
  shade: '44,0,14',
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 100, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, '#a82436');
    g.addColorStop(1, '#5a0d1c');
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
      ctx.strokeStyle = rnd() < 0.55 ? 'rgba(246,130,120,0.26)' : 'rgba(60,0,16,0.3)';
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
  cell(ctx, x, y, s, c, r) {
    const w = s * 0.46;
    const h = s * 0.37;
    const lean = (((c * 3 + r * 5) % 5) - 2) * 0.05;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    const body = (): void => {
      ctx.beginPath();
      ctx.moveTo(-w + 12, -h);
      ctx.quadraticCurveTo(0, -h - 4, w - 8, -h);
      for (let i = 0; i <= 4; i++) ctx.lineTo(w - (i % 2 ? 0 : 9), -h + ((i + 0.5) / 5) * 2 * h);
      ctx.lineTo(w - 8, h);
      ctx.quadraticCurveTo(0, h + 4, -w + 12, h);
      for (let i = 4; i >= 0; i--) ctx.lineTo(-w + (i % 2 ? 9 : 0), -h + ((i + 0.5) / 5) * 2 * h);
      ctx.closePath();
    };
    pad(ctx, body, 0, s, 'rgba(250,150,140,0.94)', 'rgba(206,72,82,0.94)', 'rgba(255,220,214,0.6)', 'rgba(40,0,10,0.6)');
    ctx.save();
    body();
    ctx.clip();
    ctx.strokeStyle = 'rgba(140,20,42,0.36)';
    ctx.lineWidth = 3.5;
    for (let k = -w + 14; k < w; k += 8.5) {
      ctx.beginPath();
      ctx.moveTo(k, -h - 4);
      ctx.lineTo(k, h + 4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,212,206,0.62)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.2, s * 0.145, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    plus(ctx, x, y, 'rgba(140,16,40,0.6)');
  },
  road(ctx, pw) {
    const W = WORLD.w;
    const tone = (a: string, b: string, c: string): CanvasGradient => ramp(ctx, W, 0, 150, 0, a, a, b, c, c);
    roadShadow(ctx, pw + 44, '30,0,10', 0.85, 30, 8);
    strokeAll(ctx, pw + 44, tone('#1c2c66', '#50205c', '#7a1018'));
    strokeAll(ctx, pw + 36, tone('#7fb0ff', '#c58ae0', '#ff9486'));
    strokeAll(ctx, pw + 22, tone('#3f74dc', '#8a4ab8', '#ea4a44'));
    strokeAll(ctx, pw + 6, tone('#22418f', '#5c2a80', '#a81c22'));
    strokeAll(ctx, pw - 4, tone('#101f52', '#2e1450', '#54090f'));
    strokeAll(ctx, pw * 0.58, tone('#182b6a', '#3d1b64', '#6e1016'));
    const rnd = rng(14);
    along(44, 18, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.translate(0, (rnd() - 0.5) * pw * 0.62);
      ctx.rotate(rnd() * TAU);
      ctx.scale(1, 0.5 + rnd() * 0.5);
      ctx.fillStyle = 'rgba(255,200,215,0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
    arrows(ctx, 'rgba(255,232,236,0.6)');
  },
};
