import type { BacteriumKind } from './objects/Bacterium';
import type { TowerId } from './objects/Tower';

/**
 * Данные экрана «Альманах» (решение владельца 8 октября 2026, docs/expert-plan.md, раздел 3): у каждой башни — против кого сильна и слаба,
 * у каждой бактерии — какие башни её бьют. Тексты (одна короткая строка на запись) — в `src/i18n.ts`, ключи `almTower…` и `almBac…`.
 * Новая башня или бактерия = новая запись здесь и две строки текста (ru и en).
 */
export interface TowerEntry {
  strong: BacteriumKind[];
  weak: BacteriumKind[];
}

export const ALMANAC_TOWERS: Record<TowerId, TowerEntry> = {
  pill: { strong: ['coccus', 'rod', 'slick'], weak: [] },
  // «Слаба против» у Сиропа, Холода и Пластыря: все, на кого башня не действует (slowImmune, freezeImmune, trapImmune в config.ts), и Таран, который стирает лужу (список расхождений от 25 декабря 2026, п. 35)
  syrup: { strong: ['rod', 'runner', 'swarm', 'giant'], weak: ['slick', 'leaper', 'carrier', 'ram'] },
  fizz: { strong: ['swarm', 'splitter', 'brood'], weak: ['giant'] },
  syringe: { strong: ['armored', 'healer', 'giant'], weak: ['swarm'] },
  ampule: { strong: ['giant', 'armored', 'brood', 'regen'], weak: ['swarm', 'runner'] },
  antibiotic: { strong: ['regen', 'healer', 'brood', 'giant'], weak: ['swarm', 'runner', 'leaper'] },
  lamp: { strong: ['swarm', 'splitter', 'brood', 'stealth'], weak: ['armored', 'giant'] },
  // Витамин сам никого не бьёт: списки пустые, в альманахе у него только строка «Усиливает соседние башни» (пустые подписи не рисуются)
  vitamin: { strong: [], weak: [] },
  frost: { strong: ['swarm', 'runner', 'brood'], weak: ['slick', 'giant', 'carrier'] },
  patch: { strong: ['giant', 'armored', 'brood'], weak: ['leaper', 'slick', 'swarm', 'carrier', 'ram'] },
  // Сыворотка: мелких (рой, споры, кокки) поглощает, крупных держит; Спрей отбрасывает назад — против быстрых
  serum: { strong: ['swarm', 'spore', 'coccus'], weak: [] },
  spray: { strong: ['runner', 'leaper', 'swarm'], weak: [] },
  probiotic: { strong: [], weak: [] },
  drip: { strong: ['swarm', 'brood', 'splitter'], weak: ['runner'] },
  vaccine: { strong: ['giant', 'armored', 'regen'], weak: [] },
  sorbent: { strong: ['runner', 'leaper', 'toxin'], weak: [] },
};

/** Каких башен бактерия боится: лучше всех бьют её или помогают против неё (значки в строке бактерии). */
export const ALMANAC_BEATEN_BY: Record<BacteriumKind, TowerId[]> = {
  coccus: ['pill', 'fizz'],
  rod: ['pill', 'syrup'],
  swarm: ['fizz', 'lamp', 'frost', 'syrup'],
  runner: ['syrup', 'frost', 'pill'],
  splitter: ['fizz', 'lamp', 'pill'],
  armored: ['pill', 'syringe', 'ampule', 'patch'],
  healer: ['syringe', 'fizz', 'antibiotic'],
  spore: ['syringe', 'pill'],
  slick: ['pill', 'syringe'],
  regen: ['syringe', 'antibiotic', 'ampule'],
  commander: ['pill', 'syringe'],
  brood: ['fizz', 'lamp', 'frost', 'antibiotic', 'ampule', 'patch'],
  giant: ['syringe', 'ampule', 'patch', 'syrup', 'antibiotic'],
  leaper: ['pill', 'syringe'],
  phago: ['fizz', 'syringe', 'antibiotic'],
  stealth: ['lamp', 'syringe', 'ampule'],
  toxin: ['ampule', 'syringe'],
  // Лампы нет: она бьёт много раз подряд, и почти все её удары Привыкшая принимает вполсилы (тот же список, п. 34)
  mutant: ['ampule', 'syringe'],
  parasite: ['pill', 'lamp', 'frost'],
  film: ['fizz', 'syringe', 'lamp'],
  spitter: ['ampule', 'serum', 'syringe'],
  thief: ['syrup', 'pill', 'frost'],
  carrier: ['pill', 'syringe', 'ampule'],
  ram: ['syringe', 'ampule', 'frost'],
  merger: ['ampule', 'syringe', 'antibiotic'],
  popper: ['ampule', 'spray', 'syringe'],
  tracker: ['pill', 'ampule', 'syringe'],
  resistant: ['vitamin', 'pill', 'ampule'],
  diver: ['frost', 'patch', 'syrup'],
  shielder: ['antibiotic', 'ampule', 'spray'],
  driller: ['sorbent', 'patch', 'frost'],
  nester: ['fizz', 'drip', 'syringe'],
  egg: ['fizz', 'drip', 'syringe'],
  scavenger: ['ampule', 'vaccine', 'lamp'],
};
