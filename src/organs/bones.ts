import { along, arrows, blob, hex, labyrinth, pad, plus, relief, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** КОСТИ: светлая губчатая кость с порами; клетки — костные кольца вокруг канала, дорожка — трещина с рваными краями. */
export const bones: Organ = {
  wall: ['#6f5a3c', '#a68a5e', 'rgba(255,248,225,0.22)'],
  shade: '104,62,32',
  ground(ctx, W, H) {
    const cv = relief(labyrinth(8, 8, 27, 0.2), hex('#8f4a3a'), hex('#d8c398'), hex('#f5ecd2'), 46);
    ctx.drawImage(cv, 0, 0, W, H);
    ctx.fillStyle = 'rgba(240,226,190,0.2)';
    ctx.fillRect(0, 0, W, H);
  },
  cell(ctx, x, y, s, c, r) {
    const rnd = rng(c * 61 + r * 173 + 13);
    pad(ctx, () => blob(ctx, x, y, s * 0.455, 5, 0.022, rnd() * TAU), y, s, '#fffaea', '#e6d6ae', 'rgba(122,92,50,0.55)', 'rgba(70,40,20,0.5)');
    for (const k of [0.36, 0.27, 0.18]) {
      ctx.strokeStyle = 'rgba(150,116,66,0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, s * k, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(92,60,30,0.55)';
      const n = Math.round(k * 26);
      const ph = rnd() * TAU;
      for (let i = 0; i < n; i++) {
        const a = ph + (i / n) * TAU;
        ctx.save();
        ctx.translate(x + Math.cos(a) * s * (k + 0.045), y + Math.sin(a) * s * (k + 0.045));
        ctx.rotate(a + Math.PI / 2);
        ctx.fillRect(-3.4, -1.2, 6.8, 2.4);
        ctx.restore();
      }
    }
    ctx.fillStyle = 'rgba(166,64,48,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.11, 0, TAU);
    ctx.fill();
    plus(ctx, x, y, 'rgba(90,40,24,0.6)');
  },
  road(ctx, pw) {
    const rnd = rng(43);
    const teeth = (half: number, lo: number, hi: number, st: string, seed: number): void => {
      const q = rng(seed);
      ctx.fillStyle = st;
      along(25, 5, (x, y, a) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        for (const k of [-1, 1]) {
          const h = lo + q() * (hi - lo);
          const sh = (q() - 0.5) * 20;
          ctx.beginPath();
          ctx.moveTo(-17, k * (half - 4));
          ctx.lineTo(sh, k * (half + h));
          ctx.lineTo(17, k * (half - 4));
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });
    };
    // мелкие трещины в стороны
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    along(150, 70, (x, y, a) => {
      const side = rnd() < 0.5 ? -1 : 1;
      let b = a + side * (Math.PI / 2 + (rnd() - 0.5) * 0.9);
      let px = x + Math.cos(b) * pw * 0.5;
      let py = y + Math.sin(b) * pw * 0.5;
      ctx.strokeStyle = 'rgba(70,46,36,0.75)';
      for (let i = 0; i < 4; i++) {
        ctx.lineWidth = 9 - i * 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        b += (rnd() - 0.5) * 1.5;
        px += Math.cos(b) * 26;
        py += Math.sin(b) * 26;
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    });
    roadShadow(ctx, pw + 18, '60,35,20', 0.7, 20);
    strokeAll(ctx, pw + 18, '#a58a5c');
    teeth(pw / 2 + 9, 2, 17, '#a58a5c', 5);
    strokeAll(ctx, pw + 2, '#5b4a48');
    teeth(pw / 2 + 1, 1, 13, '#5b4a48', 6);
    strokeAll(ctx, pw - 10, '#26242f');
    teeth(pw / 2 - 5, 0, 9, '#26242f', 8);
    strokeAll(ctx, pw * 0.5, '#312f3d');
    arrows(ctx, 'rgba(238,228,205,0.5)');
  },
};
