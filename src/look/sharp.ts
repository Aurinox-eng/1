import Phaser from 'phaser';

/**
 * Чёткость на больших экранах. Игра считает координаты на экране 1280×720, и раньше холст был ровно такого размера: на окне 2880×1620 браузер растягивал готовый кадр в 2,25 раза и всё выглядело
 * мягким. Здесь холст плотнее (до MAX раз), а координаты игры, касания и вся разметка остаются прежними: на размер умножаются только область рисования и отсечение видеокарты.
 */
const MAX = 2.25;
/** Проверка скорости: раз в столько миллисекунд; ниже LOW кадров в секунду два раза подряд — холст становится реже. */
const CHECK_MS = 2500;
const LOW_FPS = 42;

export function sharpen(game: Phaser.Game): void {
  const renderer = game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const gl = renderer.gl;
  const { canvas } = game;
  const { width: W, height: H } = game.scale.baseSize;
  let density = 1;
  let onScreen = true;
  // Плотность умножается, только пока рисуется сам экран: у промежуточных картинок свой размер
  const bind = gl.bindFramebuffer.bind(gl);
  const viewport = gl.viewport.bind(gl);
  const scissor = gl.scissor.bind(gl);
  gl.bindFramebuffer = (target, buffer) => {
    onScreen = buffer === null;
    bind(target, buffer);
  };
  const scaled = (draw: (x: number, y: number, w: number, h: number) => void) => (x: number, y: number, w: number, h: number): void => {
    const k = onScreen ? density : 1;
    draw(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k));
  };
  gl.viewport = scaled(viewport);
  gl.scissor = scaled(scissor);
  // движок считает отсечение от нижнего края холста в единицах игры
  Object.defineProperty(gl, 'drawingBufferHeight', { configurable: true, get: () => Math.round(canvas.height / density) });
  Object.defineProperty(gl, 'drawingBufferWidth', { configurable: true, get: () => Math.round(canvas.width / density) });

  const forced = Number(new URLSearchParams(window.location.search).get('sharp')) || 0;
  let limit = MAX;
  const apply = (): void => {
    const shown = (game.scale.canvasBounds.width * (window.devicePixelRatio || 1)) / W;
    const next = forced || Phaser.Math.Clamp(Math.round(shown * 20) / 20, 1, limit);
    if (next === density && canvas.width === Math.round(W * density)) return;
    density = next;
    canvas.width = Math.round(W * density);
    canvas.height = Math.round(H * density);
    renderer.resize(W, H);
  };
  game.scale.on(Phaser.Scale.Events.RESIZE, apply);
  apply();

  if (forced) return;
  let slow = 0;
  window.setInterval(() => {
    if (document.hidden || density <= 1) return;
    slow = game.loop.actualFps < LOW_FPS ? slow + 1 : 0;
    if (slow < 2) return;
    slow = 0;
    limit = Math.max(1, density * 0.75);
    apply();
  }, CHECK_MS);
}
