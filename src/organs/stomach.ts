import { arrows, blob, castShadow, hex, labyrinth, pad, plus, ramp, relief, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** ЖЕЛУДОК: мешок в складках, внутри жёлто-зелёное озеро кислоты с пузырями; клетки — ямки слизистой, дорожка — складчатая борозда. */
export const stomach: Organ = {
  wall: ['#7b2f42', '#b95c6c', 'rgba(255,215,215,0.18)'],
  shade: '46,22,34',
  ground(ctx, W, H, x0) {
    const cv = relief(labyrinth(11, 7, 8, 0, 1.9, 0.7), hex('#7a2c42'), hex('#c06476'), hex('#eda3a8'), 30);
    ctx.drawImage(cv, 0, 0, W, H);
    const rnd = rng(55);
    const lake = (d: number): void => {
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = x0 + (W - x0) * 0.47 + Math.sign(ca) * Math.pow(Math.abs(ca), 0.62) * (870 - d);
        const py = H * 0.5 + Math.sign(sa) * Math.pow(Math.abs(sa), 0.62) * (585 - d) + Math.sin(a * 9) * 17;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    castShadow(ctx, () => lake(0), '60,5,25', 0.8, 44);
    lake(0);
    ctx.fillStyle = '#5f7a16';
    ctx.fill();
    lake(14);
    ctx.fillStyle = ramp(ctx, 0, 0, 0, H, '#dfe56a', '#b7cf3e', '#8fb02a');
    ctx.fill();
    lake(14);
    ctx.strokeStyle = 'rgba(250,255,190,0.65)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.save();
    lake(20);
    ctx.clip();
    for (let i = 0; i < 26; i++) {
      const y = H * 0.1 + rnd() * H * 0.82;
      const x = x0 + rnd() * (W - x0);
      ctx.strokeStyle = 'rgba(248,255,190,0.32)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 90, y);
      ctx.bezierCurveTo(x - 40, y - 20, x + 40, y + 20, x + 90, y);
      ctx.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const x = x0 + rnd() * (W - x0);
      const y = rnd() * H;
      const R = 7 + rnd() * rnd() * 36;
      ctx.fillStyle = 'rgba(240,252,160,0.3)';
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,225,0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(x - R * 0.35, y - R * 0.38, R * 0.18 + 1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
  cell(ctx, x, y, s, c, r) {
    const ph = (c * 5 + r * 11) % 7;
    pad(ctx, () => blob(ctx, x, y, s * 0.44, 6, 0.04, ph), y, s, '#f3b0ac', '#cc7280', 'rgba(255,228,224,0.65)', 'rgba(60,70,0,0.45)');
    ctx.strokeStyle = 'rgba(150,56,78,0.32)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + ph;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.25, y + Math.sin(a) * s * 0.25);
      ctx.lineTo(x + Math.cos(a) * s * 0.36, y + Math.sin(a) * s * 0.36);
      ctx.stroke();
    }
    ctx.fillStyle = '#e79aa0';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.215, s * 0.19, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(110,34,60,0.82)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1.5, s * 0.17, s * 0.145, 0, 0, TAU);
    ctx.fill();
    plus(ctx, x, y + 1.5, 'rgba(255,214,214,0.6)');
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 62, '50,50,0', 0.7, 28, 8);
    strokeAll(ctx, pw + 62, '#8a3550');
    strokeAll(ctx, pw + 54, '#dd8791');
    strokeAll(ctx, pw + 40, '#a94c62');
    strokeAll(ctx, pw + 32, '#e89aa0');
    strokeAll(ctx, pw + 16, '#a94c62');
    strokeAll(ctx, pw + 9, '#dc858f');
    strokeAll(ctx, pw, '#702a45');
    strokeAll(ctx, pw - 8, '#3a1429');
    strokeAll(ctx, pw * 0.55, '#491b34');
    arrows(ctx, 'rgba(255,214,218,0.5)');
  },
};
