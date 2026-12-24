import { MAP_ID } from '../level';
import type { OrganId } from '../organSigns';
import { bladder } from './bladder';
import { blood } from './blood';
import { bones } from './bones';
import { brain } from './brain';
import { ear } from './ear';
import { heart } from './heart';
import { intestine } from './intestine';
import { kidney } from './kidney';
import type { Organ } from './kit';
import { liver } from './liver';
import { lungs } from './lungs';
import { lymph } from './lymph';
import { mouth } from './mouth';
import { nose } from './nose';
import { skin } from './skin';
import { stomach } from './stomach';
import { throat } from './throat';

/** Рисунки карт по органам: ключ — имя карты в `MAPS` без номера уровня. У тестовой карты «корни» своего рисунка нет (`mapArt.paintMap`). */
const ORGANS: Partial<Record<string, Organ>> = {
  throat,
  nose,
  mouth,
  ear,
  skin,
  lungs,
  stomach,
  intestine,
  bladder,
  kidney,
  liver,
  blood,
  lymph,
  bones,
  heart,
  brain,
};

/** Орган текущей карты; у тестовой карты «корни» его нет. */
export const currentOrganId = (): OrganId | null => (currentOrgan() ? (MAP_ID.replace(/\d+$/, '') as OrganId) : null);
/** Рисунок органа текущей карты. */
export const currentOrgan = (): Organ | undefined => ORGANS[MAP_ID.replace(/\d+$/, '')];
/** Нарисована ли карта своим рисунком: тогда зоны и тени под препятствиями уже на ней, а картинкам препятствий не нужна тёмная клетка-основа. */
export const hasOrganArt = (): boolean => currentOrgan() !== undefined;
/** Есть ли у органа свой рисунок непроходимых клеток (тогда общий рисунок зуба не ставится). */
export const hasOwnBlocks = (): boolean => currentOrgan()?.block !== undefined;
/** Цвет тени органа («r,g,b») для клеток под целой пробкой. */
export const organShade = (): string | undefined => currentOrgan()?.shade;
