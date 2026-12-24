import { blob, castShadow, DARK, ink, inkRgb, labyrinth, ramp, relief, rng, TAU, type Organ } from './kit';

const moss = ink(122, 0.17);

/** ЖЕЛУДОК: мешок в складках, внутри болотное озеро кислоты с пузырями; места под башни — ямки слизистой. */
export const stomach: Organ = {
  shade: DARK,
  ground(ctx, W, H, x0) {
    const cv = relief(labyrinth(11, 7, 8, 0, 1.9, 0.7), inkRgb(322, 0.14, 0.15), inkRgb(325, 0.13, 0.23), inkRgb(328, 0.12, 0.29), 15);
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
    castShadow(ctx, () => lake(0), DARK, 0.7, 44);
    lake(0);
    ctx.fillStyle = moss(0.2);
    ctx.fill();
    lake(14);
    ctx.fillStyle = ramp(ctx, 0, 0, 0, H, moss(0.32), moss(0.27), moss(0.22));
    ctx.fill();
    lake(14);
    ctx.strokeStyle = moss(0.72, 0.4);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.save();
    lake(20);
    ctx.clip();
    for (let i = 0; i < 26; i++) {
      const y = H * 0.1 + rnd() * H * 0.82;
      const x = x0 + rnd() * (W - x0);
      ctx.strokeStyle = moss(0.7, 0.14);
      ctx.lineWidth = 4;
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
      ctx.fillStyle = moss(0.6, 0.1);
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = moss(0.78, 0.26);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = moss(0.9, 0.3);
      ctx.beginPath();
      ctx.arc(x - R * 0.35, y - R * 0.38, R * 0.18 + 1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
  shape(ctx, x, y, s, c, r) {
    blob(ctx, x, y, s * 0.44, 6, 0.04, (c * 5 + r * 11) % 7);
  },
};
