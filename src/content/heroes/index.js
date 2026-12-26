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
// Темп боя: обычная атака у всех наносит 1 урон, способности заданы реальными секундами (8–15 с, ульты 34–42 с).
// HP зависит от роли: ближнему бою нужно дойти до цели.
const HP = { bazalt: 46, kvaks: 47, mortis: 47, kitsu: 40, klats: 39, eon: 33, icarus: 35, silfa: 34, noks: 38, volta: 36, babah: 40, ineya: 39, nimMasks: 38, oro: 42 };
for (const [id, h] of Object.entries(HEROES)) {
  h.hp = HP[id] || 36;
  // в файлах героев кд атаки — «замах к замаху»; 1,9 — общий темп обычных атак
  h.kit.A.cd = +(h.kit.A.cd * 1.9).toFixed(2);
}
export const HERO_IDS = Object.keys(HEROES);
export { BLINK } from './blink.js';
