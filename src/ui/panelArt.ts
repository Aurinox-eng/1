import Phaser from 'phaser';
import { inLook } from '../look/battleArt';
import { glassPlate } from '../look/glassUi';

/** Панели боя: тёмное стекло в бронзовой раме со срезанными углами — как кнопки и окна остальных экранов (`skin.ts`). Размеры — в пикселях экрана игры. */

/** Полоса, углубление под числом, карточка башни (обычная, выбранная, закрытая), металл рам: тень, бронза, золото. */
export const GLASS = { bar: 0x0a0e1a, well: 0x04060c, card: 0x182039, armed: 0x22355f, shut: 0x0e121e, dim: 0x45402f, bronze: 0x94804f, gold: 0xe9bd68 } as const;

/** Замок: корпус, дужка и скважина. (x, y) — середина рисунка, `k` — во сколько раз он крупнее замка на карточке закрытой башни (18 px в ширину), `hole` — цвет подложки под ним. */
export function padlock(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, color: number, hole: number): void {
  g.lineStyle(3 * k, color, 1);
  g.beginPath();
  g.arc(x, y - 3 * k, 6 * k, Math.PI, 0, false);
  g.strokePath();
  g.fillStyle(color, 1).fillRoundedRect(x - 9 * k, y - 3 * k, 18 * k, 14 * k, 3 * k);
  g.fillStyle(hole, 1).fillCircle(x, y + 4 * k, 2.4 * k);
}

/** Пластина со срезанными углами: (x, y) — левый верхний угол, `cut` — катет среза; линия рамы ложится внутрь края. */
export function cutPlate(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, cut: number, look: { fill: number; alpha?: number; line?: number; width?: number }): void {
  if (inLook(g.scene)) {
    glassPlate(g, x, y, w, h, cut, look);
    return;
  }
  const { fill, alpha = 1, line, width = 2 } = look;
  const shape = (inset: number): Phaser.Types.Math.Vector2Like[] => {
    const k = Math.max(0, cut - inset * 0.59);
    const [l, t, r, b] = [x + inset, y + inset, x + w - inset, y + h - inset];
    return [[l + k, t], [r - k, t], [r, t + k], [r, b - k], [r - k, b], [l + k, b], [l, b - k], [l, t + k]].map(([px, py]) => ({ x: px, y: py }));
  };
  g.fillStyle(fill, alpha).fillPoints(shape(0) as Phaser.Math.Vector2[], true);
  if (line !== undefined) g.lineStyle(width, line, 1).strokePoints(shape(width / 2) as Phaser.Math.Vector2[], true, true);
}

/** Плашка под сообщением: полупрозрачная, центр в (cx, cy). */
export function drawPlate(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, alpha = 0.82): void {
  g.clear();
  cutPlate(g, cx - w / 2, cy - h / 2, w, h, 12, { fill: GLASS.bar, alpha, line: GLASS.bronze, width: 1.6 });
}
