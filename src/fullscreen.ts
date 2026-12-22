/**
 * Полный экран (решение владельца 22 декабря 2026, сообщение N, п. 6): кнопка «На весь экран» в окне «Настройки».
 * На Яндекс Играх — `ysdk.screen.fullscreen`, в остальных сборках — `requestFullscreen` браузера (у Safari до 16.4 — с приставкой `webkit`).
 * Браузер разрешает переход только по нажатию игрока, поэтому `toggleFullscreen` вызывается прямо из обработчика отпускания (`pointerup`: касание засчитывается, когда палец поднят).
 */
import { sdkFullscreen } from './sdk';

interface PrefixedDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
}
interface PrefixedElement extends HTMLElement {
  webkitRequestFullscreen?: () => void;
}

const doc = document as PrefixedDocument;
const root = document.documentElement as PrefixedElement;

/** Можно ли включить полный экран: нет — кнопка не показывается (например, Safari на iPhone или рамка страницы без разрешения). */
export function fullscreenAvailable(): boolean {
  if (sdkFullscreen()) return true;
  if (typeof root.requestFullscreen === 'function') return doc.fullscreenEnabled;
  return typeof root.webkitRequestFullscreen === 'function' && doc.webkitFullscreenEnabled === true;
}

export function fullscreenOn(): boolean {
  const platform = sdkFullscreen();
  if (platform) return platform.status === 'on';
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/** Включает полный экран или возвращает обычный; отказ браузера ничего не меняет. */
export async function toggleFullscreen(): Promise<void> {
  const platform = sdkFullscreen();
  try {
    if (platform) await (fullscreenOn() ? platform.exit() : platform.request());
    else if (fullscreenOn()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
    else await (root.requestFullscreen ? root.requestFullscreen() : root.webkitRequestFullscreen?.());
  } catch {
    /* браузер отказал: экран остаётся прежним */
  }
}

const EVENTS = ['fullscreenchange', 'webkitfullscreenchange'];

/** Подписка на смену режима (в том числе клавишей Esc или кнопкой браузера); возвращает отписку. */
export function onFullscreenChange(listener: () => void): () => void {
  for (const name of EVENTS) document.addEventListener(name, listener);
  return () => {
    for (const name of EVENTS) document.removeEventListener(name, listener);
  };
}
