/** Герой «nerea»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { shot, toPt } from '../ability-helpers.js';

// Нерея — владычица приливов. Её вода делает врагов «Мокрыми» (u.wet), а мокрые вступают в реакции с чужой магией:
// огонь гаснет (пар), лёд замораживает с первого удара, шок оглушает на 1,4 с и бьёт на +1 (statuses.js, states.js).
// Вода на гексах (setHazard 'water') тормозит всех, кроме неё: в воде Нерея ускоряется и быстрее восстанавливает способности.
export default {
  n: 'Нерея',
  t: 'Владычица приливов',
  c: '#3fc8ff',
  c2: '#b8fff0',
  role: 'Дальний бой · вода и реакции',
  hard: 2,
  hp: 38,
  waterborn: 1,
  isNew: 1,
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,kb,spd',
    E: 'rad,dur',
    F: 'spd,dur',
    R: 'dmg,rad,kb,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.3, spd: 17 },
    Q: { dmg: 2, rad: 0.95, kb: 2.4, spd: 12 },
    E: { rad: 2.6, dur: 5 },
    F: { spd: 19, dur: 2 },
    R: { dmg: 3, rad: 6, kb: 4.5, dur: 1 },
  },
  kit: {
    A: {
      n: 'Брызги',
      i: 'drop',
      cd: 0.55,
      w: 0.13,
      act: ['cast', 0.42],
      s: 'shot',
      rng: 9,
      d: 'Водяной шар: {dmg} урон и «Мокрый» на 3 с. Мокрого шок оглушает дольше, лёд берёт с первого удара, огонь гаснет.',
      ai: { k: 'aim', sp: 17 },
      fn: shot({ look: 'orb', sp: 17, rng: 9, dmg: 1, r: 0.3, h: { wet: 3 } }),
    },
    Q: {
      n: 'Приливная волна',
      i: 'icewave',
      cd: 9,
      w: 0.22,
      act: ['slam', 0.6],
      s: 'cast',
      rng: 9,
      d: 'Прокатывает по земле волну, которая пробивает всех на пути: {dmg} урона, отброс и «Мокрый» на 4 с.',
      ai: { k: 'aim', sp: 12 },
      fn: shot({ look: 'icewave', c: '#3fc8ff', sp: 12, r: 0.95, rng: 9, dmg: 2, pierce: 1, y: 0.5, h: { kb: 2.4, wet: 4 } }),
    },
    E: {
      n: 'Омут',
      i: 'whirl',
      cd: 13,
      w: 0.18,
      act: ['slam', 0.55],
      s: 'cast',
      rng: 7,
      pt: 1,
      d: 'Водоворот на {dur} с, радиус {rad}: тянет врагов к центру, делает «Мокрыми» и замедляет. Выбраться можно, но не быстро.',
      ai: { k: 'area', delay: 0.3, rng: 6 },
      fn: (w, u, a) => {
        const o = w.zone({
          u,
          x: a.x,
          z: a.z,
          r: 2.6,
          t: 5,
          kind: 'tide',
          danger: 1,
          on: (t, dt) => {
            w.hit(u, t, { wet: 2.5, slow: [0.72, 0.5], quiet: 1 });
            const dx = o.x - t.x,
              dz = o.z - t.z,
              l = D.hypot(dx, dz) || 1;
            if (l > 0.5) w.push(t, dx / l, dz / l, 3.2 * dt);
          },
        });
      },
    },
    F: {
      n: 'Скольжение',
      i: 'dash',
      cd: 11,
      w: 0.08,
      act: ['leap', 0.4],
      rng: 6.5,
      pt: 1,
      move: 1,
      d: 'Скользишь по земле: плитки на пути заливает водой на 5 с. Ты ускоряешься на {dur} с, враги в воде — медленнее.',
      ai: { k: 'move', near: 1 },
      fn: (w, u, a) => {
        w.dash(u, {
          ...toPt(u, a, 19),
          trail: '#3fc8ff',
          step: () => {
            const t = w.arena.tileAt(u.x, u.z);
            if (t && t.state === 'solid' && !t.ice && t.hz !== 'water') w.arena.setHazard(t, 'water', 5);
          },
        });
        w.haste(u, 1.25, 2);
      },
    },
    R: {
      n: 'Цунами',
      i: 'wave',
      cd: 36,
      w: 0.5,
      act: ['raise', 0.75],
      s: 'cast',
      rng: 6,
      d: 'Через {dur} с вокруг тебя вздымается волна радиусом {rad}: {dmg} урона (+2 по мокрым), мощный отброс от тебя и «Мокрый» на 6 с. Остров заливает водой на 6 с.',
      ai: { k: 'self', r: 5.4 },
      fn: (w, u) => {
        const x = u.x,
          z = u.z;
        w.area({
          u,
          x,
          z,
          r: 6,
          delay: 1,
          dmg: 3,
          dmgFor: t => 3 + (t.wet > 0 ? 2 : 0),
          kb: 4.5,
          wet: 6,
          kind: 'water',
          c: '#3fc8ff',
          done: () => {
            for (const t of w.arena.tiles)
              if (t.state === 'solid' && !t.ice && D.hypot(t.x - x, t.z - z) < 4.6) w.arena.setHazard(t, 'water', 6);
            w.fx.shake(0.8, x, z);
          },
        });
      },
    },
  },
};
