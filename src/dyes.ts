import { css, hex, mix, type Rgb } from './organs/kit';

/**
 * Свой цвет каждой башни на экранах интерфейса: клетка древа «Улучшения», карточка в списке партии, чашка в Альманахе, вспышки на главном меню. Это цвет вида башни, сдвинутый там,
 * где соседние клетки древа были бы похожи. `body` и `defense` — клетки древа «Организм» и «Защита». Новой башне нужна строка здесь.
 */
export interface Dye {
  base: Rgb;
  dark: Rgb;
}
const dye = (base: string, dark: string): Dye => ({ base: hex(base), dark: hex(dark) });

export const DYES: Record<string, Dye> = {
  body: dye('#ff6468', '#560c1c'),
  defense: dye('#f4e6d2', '#4c3b46'),
  pill: dye('#5fa9ff', '#12305f'),
  syrup: dye('#e8892c', '#4c2106'),
  fizz: dye('#ff5a9e', '#5c1038'),
  syringe: dye('#35d6ee', '#083f52'),
  ampule: dye('#9db0ff', '#232c6c'),
  lamp: dye('#ffd84a', '#5c4204'),
  antibiotic: dye('#45c870', '#0c3f20'),
  vitamin: dye('#ff9a2a', '#63280a'),
  frost: dye('#bdeeff', '#1d5377'),
  patch: dye('#f0c190', '#5c3616'),
  serum: dye('#c3a0ff', '#3a2374'),
  spray: dye('#a6e04c', '#33520c'),
  probiotic: dye('#ffa0dc', '#5e2450'),
  drip: dye('#6f9dff', '#1a2f70'),
  vaccine: dye('#4fdcc0', '#0c4a40'),
  sorbent: dye('#98a2b8', '#23262f'),
};

/** Цвет клетки строкой: `light` от 0 к 1 — светлее, от 0 к −1 — темнее. */
export const dyeCss = (sector: string, light = 0, a = 1): string => css(mix(DYES[sector].base, light >= 0 ? [255, 255, 255] : DYES[sector].dark, Math.abs(light)), a);

const toNumber = (c: Rgb): number => (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
/** Чашка башни в Альманахе: цвет среды и борта. */
export const dyeDish = (tower: string): { tone: number; rim: number } => ({ tone: toNumber(mix(DYES[tower].dark, DYES[tower].base, 0.3)), rim: toNumber(mix(DYES[tower].base, DYES[tower].dark, 0.12)) });
