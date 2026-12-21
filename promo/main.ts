import { SpriteMaker } from './sprites';
import { PICTURES } from './pictures';

/** Рисует промокартинки для каталога (`npm run dev` → http://localhost:5173/promo/; в игровую сборку не входит). Рисунок вдвое крупнее и уменьшается – края ровнее. */
const SUPER = 2;
const maker = await SpriteMaker.create();
const only = new URLSearchParams(location.search).get('only');
for (const [name, p] of Object.entries(PICTURES)) {
  if (only && !name.startsWith(only)) continue;
  const big = document.createElement('canvas');
  big.width = p.w * SUPER;
  big.height = p.h * SUPER;
  const ctx = big.getContext('2d')!;
  ctx.scale(SUPER, SUPER);
  ctx.imageSmoothingQuality = 'high';
  await p.draw(ctx, maker);
  const out = document.createElement('canvas');
  out.width = p.w;
  out.height = p.h;
  const o = out.getContext('2d')!;
  o.imageSmoothingQuality = 'high';
  o.drawImage(big, 0, 0, p.w, p.h);
  out.id = name;
  document.getElementById('out')!.append(out);
}
document.title = 'done';
