import type { BossId, KindId } from '../config';
import { BOSSES } from './bugBosses';
import { huesOf, type Bug } from './bugBrush';
import { KINDS } from './bugKinds';
import type { Pen } from './pen';

/** Бактерии плоским рисунком: тёмное тело, светящийся край, прожилки и ворс — как у огромной бактерии заставки. Виды — `bugKinds.ts`, боссы — `bugBosses.ts`. */
export type BugId = KindId | BossId;
export const BUGS: Record<BugId, Bug> = { ...KINDS, ...BOSSES };

/** Один кадр: `t` — доля круга движения (0…1), `d` — плотность картинки (для размытия). */
export function paintBug(c: Pen, id: BugId, t: number, d: number): void {
  const { paint, color, r } = BUGS[id];
  paint(c, t, d, huesOf(color), r);
}
