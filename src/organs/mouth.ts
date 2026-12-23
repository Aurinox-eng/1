import { along, arrows, blob, blurOf, castShadow, css, hex, mix, pad, plus, rng, roadShadow, strokeAll, TAU, type Organ } from './kit';

/** РОТ: тёмная полость, две дуги дёсен, язык посередине. Клетки — сосочки, дорожка — влажная борозда. */
export const mouth: Organ = {
  wall: ['#5a1020', '#8a2236', 'rgba(255,170,180,0.16)'],
  shade: '40,0,14',
  ground(ctx, W, H, x0) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 120, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, '#5c1424');
    g.addColorStop(1, '#2c0812');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // глотка: складки нёбных дужек сужаются к организму
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.ellipse(x0 - 60, H * 0.5, 820 - k * 125, 860 - k * 118, 0, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x0 - 60, H * 0.5);
      ctx.closePath();
      ctx.fillStyle = css(mix(hex('#8c2a42'), hex('#1d050c'), k / 5));
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,150,165,0.16)';
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    // дёсны: две широкие дуги по верхней и нижней челюсти
    for (const top of [true, false]) {
      const arc = (k: number, style: string): void => {
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          const x = x0 + 380 + u * (W - x0 - 330);
          const bend = Math.sin(u * Math.PI);
          const y = top ? 560 - bend * 230 : H - 560 + bend * 230;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = k;
        ctx.strokeStyle = style;
        ctx.stroke();
      };
      for (let k = 540; k > 470; k -= 14) arc(k, 'rgba(0,0,0,0.08)');
      arc(470, '#9c3a4e');
      arc(430, '#c25a6e');
      arc(330, '#d2707f');
      arc(120, 'rgba(255,200,205,0.16)');
    }
    // язык
    const tongue = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(x0 + 520, H * 0.5);
      ctx.bezierCurveTo(x0 + 520, H * 0.5 - 250 * k, x0 + 900, H * 0.5 - 255 * k, x0 + 1150, H * 0.5 - 235 * k);
      ctx.bezierCurveTo(x0 + 1640, H * 0.5 - 215 * k, x0 + 1700, H * 0.5 - 90 * k, x0 + 1700, H * 0.5);
      ctx.bezierCurveTo(x0 + 1700, H * 0.5 + 90 * k, x0 + 1640, H * 0.5 + 215 * k, x0 + 1150, H * 0.5 + 235 * k);
      ctx.bezierCurveTo(x0 + 900, H * 0.5 + 255 * k, x0 + 520, H * 0.5 + 250 * k, x0 + 520, H * 0.5);
      ctx.closePath();
    };
    castShadow(ctx, () => tongue(1), '0,0,0', 0.6, 46, 14);
    tongue(1);
    ctx.fillStyle = '#a83c55';
    ctx.fill();
    const tg = ctx.createLinearGradient(0, H * 0.5 - 250, 0, H * 0.5 + 250);
    tg.addColorStop(0, '#e58796');
    tg.addColorStop(0.5, '#cf5f76');
    tg.addColorStop(1, '#b14861');
    tongue(0.95);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,20,45,0.5)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + 620, H * 0.5);
    ctx.bezierCurveTo(x0 + 900, H * 0.5 - 16, x0 + 1200, H * 0.5 + 16, x0 + 1580, H * 0.5);
    ctx.stroke();
    const rnd = rng(77);
    tongue(0.93);
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,205,210,0.22)' : 'rgba(120,20,50,0.18)';
      ctx.beginPath();
      ctx.arc(x0 + 520 + rnd() * 1190, H * 0.5 - 250 + rnd() * 500, 3 + rnd() * 4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
  cell(ctx, x, y, s) {
    const ph = (Math.round(x) * 7 + Math.round(y) * 3) % 11;
    pad(
      ctx,
      () => blob(ctx, x, y, s * 0.44, 5, 0.045, ph),
      y,
      s,
      'rgba(255,190,198,0.66)',
      'rgba(214,92,118,0.66)',
      'rgba(255,224,228,0.5)',
      'rgba(60,4,20,0.45)',
    );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + ph;
      ctx.fillStyle = 'rgba(150,34,64,0.3)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3, 5.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,225,230,0.4)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 0.3 - 1.5, y + Math.sin(a) * s * 0.3 - 2, 2.4, 0, TAU);
      ctx.fill();
    }
    plus(ctx, x, y, 'rgba(110,20,45,0.4)');
  },
  block(ctx, x, y, s) {
    // коренной зуб в десне
    ctx.save();
    ctx.fillStyle = '#a53c52';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.55, 0, TAU);
    ctx.fill();
    ctx.shadowColor = 'rgba(40,0,10,0.7)';
    ctx.shadowBlur = blurOf(ctx, 12);
    ctx.shadowOffsetY = 6;
    const g = ctx.createLinearGradient(0, y - s * 0.5, 0, y + s * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#f6eedb');
    g.addColorStop(1, '#cdbb98');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.44, y);
    ctx.bezierCurveTo(x - s * 0.52, y - s * 0.46, x - s * 0.2, y - s * 0.52, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.2, y - s * 0.52, x + s * 0.52, y - s * 0.46, x + s * 0.44, y);
    ctx.bezierCurveTo(x + s * 0.52, y + s * 0.46, x + s * 0.2, y + s * 0.52, x, y + s * 0.42);
    ctx.bezierCurveTo(x - s * 0.2, y + s * 0.52, x - s * 0.52, y + s * 0.46, x - s * 0.44, y);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(150,120,80,0.6)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.2, y - s * 0.06);
    ctx.quadraticCurveTo(x, y + s * 0.1, x + s * 0.2, y - s * 0.06);
    ctx.moveTo(x, y - s * 0.16);
    ctx.lineTo(x, y + s * 0.18);
    ctx.stroke();
  },
  road(ctx, pw) {
    roadShadow(ctx, pw + 22, '30,0,8', 0.8, 26);
    strokeAll(ctx, pw + 22, '#f0a0aa');
    strokeAll(ctx, pw + 8, '#8e2440');
    strokeAll(ctx, pw, '#5a0f26');
    strokeAll(ctx, pw * 0.6, '#6d1730');
    ctx.strokeStyle = 'rgba(255,220,225,0.3)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    along(150, 70, (x, y, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-22, -pw * 0.34);
      ctx.quadraticCurveTo(0, -pw * 0.4, 24, -pw * 0.34);
      ctx.stroke();
      ctx.restore();
    });
    arrows(ctx, 'rgba(255,215,220,0.4)');
  },
};
