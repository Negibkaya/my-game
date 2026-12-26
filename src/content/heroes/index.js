// 13 героев. fn(w, u, a): w — мир, u — кастер, a — прицел {x,z,dx,dz,d}.
// pt — точка прицеливания ограничена дальностью rng; w — замах (сек); act — анимация; ai — подсказка ботам.

import { NIM_HEROES } from './nimba/kits.js';
import volta from './roster/volta.js';
import bazalt from './roster/bazalt.js';
import kvaks from './roster/kvaks.js';
import ineya from './roster/ineya.js';
import kitsu from './roster/kitsu.js';
import babah from './roster/babah.js';
import noks from './roster/noks.js';
import silfa from './roster/silfa.js';
import icarus from './roster/icarus.js';
import eon from './roster/eon.js';
import mortis from './roster/mortis.js';
import klats from './roster/klats.js';
import oro from './roster/oro.js';

export const HEROES = {
  volta,
  bazalt,
  kvaks,
  ineya,
  kitsu,
  babah,
  noks,
  silfa,
  icarus,
  eon,
  mortis,
  klats,
  oro,
};
Object.assign(HEROES, NIM_HEROES); // до общего темпа: новые герои получают те же HP и множители перезарядки
// общий темп: атаки и способности реже, а HP больше — раунд живёт ~2 минуты и решает пропасть, а не DPS
for (const h of Object.values(HEROES)) {
  h.hp = 40;
  for (const k in h.kit) {
    const a = h.kit[k];
    a.cd = k === 'A' ? +(a.cd * 2.3).toFixed(2) : Math.round(a.cd * 2.4 * 2) / 2;
  }
}
export const HERO_IDS = Object.keys(HEROES);
export { BLINK } from './blink.js';
