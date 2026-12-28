import Phaser from 'phaser';

/** То, что нужно знать о рисунке, чтобы понять, докуда он достаёт. У Graphics и частиц размеров нет. */
type Sized = Phaser.GameObjects.GameObject & { x: number; y: number; visible: boolean } & Partial<Pick<Phaser.GameObjects.Image, 'displayWidth' | 'displayHeight' | 'originX' | 'originY'>>;

/** Круг вокруг точки, в которой стоит рисунок, за который он не выходит: радиус в пикселях того слоя, где он лежит. У рисунка без размеров — бесконечность. */
function reachOf(item: Sized): number {
  if (item.type === 'Container') {
    const { list, scaleX, scaleY } = item as unknown as Phaser.GameObjects.Container;
    let reach = 0;
    for (const child of list as Sized[]) {
      if (!child.visible) continue;
      const { x, y } = child;
      const far = Math.sqrt(x * x + y * y) + reachOf(child);
      if (far > reach) reach = far;
    }
    return reach * Math.max(Math.abs(scaleX), Math.abs(scaleY));
  }
  const { originX, originY, displayWidth, displayHeight } = item;
  if (originX === undefined || originY === undefined || displayWidth === undefined || displayHeight === undefined) return Infinity;
  const w = displayWidth * (originX > 0.5 ? originX : 1 - originX);
  const h = displayHeight * (originY > 0.5 ? originY : 1 - originY);
  return Math.sqrt(w * w + h * h);
}

/** Запас, пикселей: обводка фигур выходит за их размер. */
const SPARE = 6;

/**
 * Рисунки за краем экрана не рисуются (28 декабря 2026, `docs/performance.md`): карта больше экрана, и при обычном приближении за краем стоит от трети до трёх
 * четвертей бактерий. Движок сам этого не проверяет. Отсев идёт перед каждым кадром, уже после движения карты; что хоть краем попадает на экран, остаётся.
 * Видимость (`visible`) не трогаем, ей распоряжается сама игра.
 * @param world контейнер мира, в нём слои, в слоях рисунки в координатах мира
 */
export function skipOffScreen(scene: Phaser.Scene, world: Phaser.GameObjects.Container): void {
  const camera = scene.cameras.main;
  const sort = (): void => {
    const { x, y, scaleX: zoom } = world;
    const [left, top, right, bottom] = [-x / zoom, -y / zoom, (camera.width - x) / zoom, (camera.height - y) / zoom];
    for (const layer of world.list as Phaser.GameObjects.Container[]) {
      for (const item of layer.list as Sized[]) {
        if (!item.visible) continue;
        const away = Math.max(left - item.x, item.x - right, top - item.y, item.y - bottom);
        item.cameraFilter = away > 0 && away > reachOf(item) + SPARE ? camera.id : 0;
      }
    }
  };
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, sort);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, sort));
}
