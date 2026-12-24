import type Phaser from 'phaser';
import { FONT } from '../theme';
import { inLook } from './battleArt';
import uiC from './fonts/rubik-cyrillic-600-normal.woff2?url';
import uiCb from './fonts/rubik-cyrillic-700-normal.woff2?url';
import uiL from './fonts/rubik-latin-600-normal.woff2?url';
import uiLb from './fonts/rubik-latin-700-normal.woff2?url';
import titleC from './fonts/unbounded-cyrillic-800-normal.woff2?url';
import titleL from './fonts/unbounded-latin-800-normal.woff2?url';

/** Шрифты нового образа (лицензия SIL OFL 1.1, тексты — docs/licenses-look.md): Unbounded — крупные надписи, буквы скруглены, как пилюли; Rubik — остальное. */
export const TITLE_FONT = 'Unbounded, Arial, sans-serif';
export const UI_FONT = 'Rubik, Arial, sans-serif';

/** Шрифт надписей экрана: новый образ или прежний вид. */
export const fontOf = (scene: Phaser.Scene): string => (inLook(scene) ? UI_FONT : FONT);

const CYRILLIC = 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116';
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215';
const FACES: [family: string, weight: string, url: string, range: string][] = [
  ['Unbounded', '800', titleC, CYRILLIC],
  ['Unbounded', '800', titleL, LATIN],
  ['Rubik', '600', uiC, CYRILLIC],
  ['Rubik', '600', uiL, LATIN],
  ['Rubik', '700', uiCb, CYRILLIC],
  ['Rubik', '700', uiLb, LATIN],
];
/** Дольше этого шрифтов не ждём: игра откроется с запасным. */
const WAIT_MS = 3500;

export async function loadFonts(): Promise<void> {
  if (!('FontFace' in window)) return;
  const all = FACES.map(async ([family, weight, url, unicodeRange]) => {
    const face = new FontFace(family, `url(${url})`, { weight, unicodeRange });
    await face.load();
    document.fonts.add(face);
  });
  await Promise.race([Promise.allSettled(all), new Promise((done) => window.setTimeout(done, WAIT_MS))]);
}
