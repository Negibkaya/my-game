// 13 героев. Модель смотрит в +Z, правая рука — на стороне -X. Начало координат торса — таз, головы — шея,
// руки — плечо, предплечья — локоть (ладонь на y=-fl), бедра — тазобедренный сустав, голени — колено.
// Оружие с хватом (hold) моделируется вдоль +Z и крепится к торсу; руки дотягиваются до рукоятей через ИК.
// Поза оружия: [x, y, z, наклон (− вверх), поворот, крен, вес правой руки, вес левой руки].

import volta from './specs/volta.js';
import bazalt from './specs/bazalt.js';
import kvaks from './specs/kvaks.js';
import ineya from './specs/ineya.js';
import kitsu from './specs/kitsu.js';
import babah from './specs/babah.js';
import noks from './specs/noks.js';
import silfa from './specs/silfa.js';
import icarus from './specs/icarus.js';
import eon from './specs/eon.js';
import mortis from './specs/mortis.js';
import klats from './specs/klats.js';
import oro from './specs/oro.js';

// типовые ноги

// большие уши (гоблин, эльф)

// наплечник

export const SPEC = {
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
