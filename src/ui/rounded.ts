import Phaser from 'phaser';

/** Отрезков на скруглённый угол: глазу хватает и на плотном холсте. У движка их сто, и каждый кадр он заново делит фигуру на треугольники. */
const CORNER = 7;

/** Точки скруглённого прямоугольника: (x, y) — левый верхний угол. */
function points(x: number, y: number, w: number, h: number, r: number): Phaser.Math.Vector2[] {
  const k = Math.min(r, w / 2, h / 2);
  const corners = [[x + w - k, y + k, -90], [x + w - k, y + h - k, 0], [x + k, y + h - k, 90], [x + k, y + k, 180]];
  return corners.flatMap(([cx, cy, from]) =>
    Array.from({ length: CORNER + 1 }, (_, i) => {
      const a = Phaser.Math.DegToRad(from + (90 * i) / CORNER);
      return new Phaser.Math.Vector2(cx + k * Math.cos(a), cy + k * Math.sin(a));
    }),
  );
}

/** Залить скруглённый прямоугольник: замена `fillRoundedRect` для фигур, которые видны весь бой. */
export const fillRounded = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number): Phaser.GameObjects.Graphics => g.fillPoints(points(x, y, w, h, r), true);
/** Обвести скруглённый прямоугольник: замена `strokeRoundedRect`. */
export const strokeRounded = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number): Phaser.GameObjects.Graphics => g.strokePoints(points(x, y, w, h, r), true, true);
