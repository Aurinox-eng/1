import Phaser from 'phaser';

/** Поправки к движку Phaser 3.90, которые нужны с первого кадра. Вызываются сразу после создания игры (`main.ts`). */

/**
 * Ошибка в одном кадре не останавливает игру. Движок ставит следующий кадр в очередь только после удачного, поэтому без защиты любая ошибка навсегда оставляла
 * застывший экран. Сама ошибка не прячется: она выходит в консоль страницы (по ней падают проверки), та же ошибка подряд второй раз не выводится.
 */
export function keepRunning(game: Phaser.Game): void {
  const step = game.step.bind(game);
  let last = '';
  game.step = (time, delta) => {
    try {
      step(time, delta);
    } catch (error) {
      const text = String((error as Error | undefined)?.stack ?? error);
      if (text === last) return;
      last = text;
      window.setTimeout(() => {
        throw error;
      });
    }
  };
}

/**
 * У каждой картинки-холста движок хранит копию всех её пикселей (для `getPixel` и `setPixel`). Игре она не нужна, а места занимает столько же, сколько сами картинки:
 * около 60 МБ в позднем бою. На телефоне браузер закрывает страницу, которой не хватило памяти.
 */
export function dropPixelCopies(game: Phaser.Game): void {
  game.textures.on(Phaser.Textures.Events.ADD, (_key: string, texture: Phaser.Textures.Texture) => {
    if (texture instanceof Phaser.Textures.CanvasTexture) Object.assign(texture, { imageData: null, data: null, pixels: null, buffer: null });
  });
}
