// fn(w, u, a): w — мир, u — кастер, a — прицел {x,z,dx,dz,d}.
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
import nerea from './roster/nerea.js';
import atlant from './roster/atlant.js';
import rys from './roster/rys.js';
import kar from './roster/kar.js';
import muho from './roster/muho.js';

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
Object.assign(HEROES, NIM_HEROES); // до общего темпа: Нимба получает тот же множитель перезарядки
// «Прилив»: пять новых героев (новые состояния: мокрый, щит и стойкость, кровотечение, страх и слепота, яд и хрупкость) — в конце списка
Object.assign(HEROES, { nerea, atlant, rys, kar, muho });
// Темп боя: обычная атака у всех наносит 1 урон, способности заданы реальными секундами (8–15 с, ульты 34–42 с).
// HP зависит от роли (ближнему бою нужно дойти до цели) и задаётся в файле героя.
for (const h of Object.values(HEROES)) {
  // в файлах героев кд атаки — «замах к замаху»; общий темп обычных атак: 0,65 + 1,3×кд, но не медленнее 1,48 с
  h.kit.A.cd = +Math.min(1.48, 0.65 + h.kit.A.cd * 1.3).toFixed(2);
}
export const HERO_IDS = Object.keys(HEROES);
export { BLINK } from './blink.js';
