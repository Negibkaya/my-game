// 18 героев (13 + Нимба в своём пакете + «Прилив»: Нерея, Атлант, Рысь, Кар, Мухомор). Модель смотрит в +Z, правая рука — на стороне -X. Начало координат торса — таз, головы — шея,
// руки — плечо, предплечья — локоть (ладонь на y=-fl), бедра — тазобедренный сустав, голени — колено.
// Оружие с хватом (hold) моделируется вдоль +Z и крепится к торсу; руки дотягиваются до рукоятей через ИК.
// Поза оружия: [x, y, z, наклон (− вверх), поворот, крен, вес правой руки, вес левой руки].

import volta from './specs/volta.js';
import bazalt from './specs/bazalt.js';
import kvaks from './specs/kvaks.js';
import ineya from './specs/ineya.js';
import kitsu from './specs/kitsu.js';
import babah from './specs/babah.js';
import babahStars from './specs/babah-stars.js';
import noks from './specs/noks.js';
import silfa from './specs/silfa.js';
import icarus from './specs/icarus.js';
import eon from './specs/eon.js';
import mortis from './specs/mortis.js';
import klats from './specs/klats.js';
import oro from './specs/oro.js';
import nerea from './specs/nerea.js';
import nereaAbyss from './specs/nerea-abyss.js';
import atlant from './specs/atlant.js';
import rys from './specs/rys.js';
import kar from './specs/kar.js';
import muho from './specs/muho.js';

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
  'babah@stars': babahStars, // аркана «Звёздный канонир»
  noks,
  silfa,
  icarus,
  eon,
  mortis,
  klats,
  oro,
  nerea,
  'nerea@abyss': nereaAbyss, // скины лежат под ключом `герой@скин` (content/skins.js)
  atlant,
  rys,
  kar,
  muho,
};
