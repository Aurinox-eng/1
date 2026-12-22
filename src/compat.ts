/**
 * Недостающее в старых браузерах из списка площадки (п. 1.20 требований Яндекс Игр). Подключается первым в `main.ts`.
 *
 * `CanvasRenderingContext2D.roundRect` есть только с Safari 16, Chrome 99 и Firefox 112; рисунки глав 2, 5, 7 и 9 вызывают его при создании картинок —
 * без замены старый iPhone останавливался бы с ошибкой на первом таком рисунке.
 */
const proto = CanvasRenderingContext2D.prototype;

if (typeof proto.roundRect !== 'function') {
  proto.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radii: number | DOMPointInit | Iterable<number | DOMPointInit> = 0): void {
    const list = (typeof radii === 'number' ? [radii] : [...(radii as Iterable<number>)]).map(Number);
    // порядок углов — как в стандарте: левый верхний, правый верхний, правый нижний, левый нижний
    const [a, b = a, c = a, d = b] = list;
    // радиусы больше стороны уменьшаются вместе
    const k = Math.min(1, w / Math.max(a + b, c + d, 1e-9), h / Math.max(a + d, b + c, 1e-9));
    const [tl, tr, br, bl] = [a * k, b * k, c * k, d * k];
    this.moveTo(x + tl, y);
    this.arcTo(x + w, y, x + w, y + h, tr);
    this.arcTo(x + w, y + h, x, y + h, br);
    this.arcTo(x, y + h, x, y, bl);
    this.arcTo(x, y, x + w, y, tl);
    this.closePath();
  };
}

export {};
