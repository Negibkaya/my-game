/** Герой «kitsu»: характеристики и способности (детерминированная боевая логика). */
import { toPt } from '../ability-helpers.js';

export default {
  hp: 65,
  n: 'Кицу',
  t: 'Огненная лиса',
  c: '#ff8a2f',
  c2: '#ffe27a',
  role: 'Ближний бой · комбо',
  hard: 3,
  speed: 1.05,
  kit: {
    A: {
      n: 'Пламенный кулак',
      i: 'fist',
      cd: 0.42,
      w: 0.09,
      act: ['punch', 0.32],
      s: 'swing',
      rng: 2.3,
      n4: 1,
      d: '{dmg} урона. По горящим целям — двойной.',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        for (const t of w.foes(u)) t._b = t.burn > 0;
        const f = w.cone(u, {
          ...a,
          rng: 2.3,
          arc: 1.3,
          dmg: 1.5,
          kb: 0.5,
          each: t => {
            if (t._b && !t.dead) w.hit(u, t, { dmg: 1.5, quiet: 1 });
          },
        });
        if (f) w.fx.shake(0.08, u.x, u.z);
      },
    },
    Q: {
      n: 'Огненный серп',
      i: 'crescent',
      cd: 4,
      w: 0.12,
      act: ['slash', 0.42],
      s: 'fire',
      rng: 7.5,
      d: 'Волна огня: {dmg} урона, поджигает. Горящих сильно замедляет.',
      ai: { k: 'aim', sp: 15 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'crescent',
          sp: 15,
          r: 0.75,
          rng: 7.5,
          pierce: 1,
          on: (t, p) => {
            const b = t.burn > 0;
            w.hit(p.u, t, { dmg: 2, ab: true, dx: p.dx, dz: p.dz, slow: b ? [0.4, 1.6] : null });
            t.burn = 3.5;
          },
        }),
    },
    E: {
      n: 'Огненная бола',
      i: 'bola',
      cd: 7,
      w: 0.15,
      act: ['throw', 0.48],
      s: 'fire',
      rng: 8.5,
      d: 'Связывает ноги на 0,9 с и поджигает. Горящим ещё и {dmg*6} урона.',
      ai: { k: 'aim', sp: 14 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'bola',
          sp: 14,
          r: 0.5,
          rng: 8.5,
          on: (t, p) => {
            w.hit(p.u, t, { dmg: t.burn > 0 ? 3 : 0.5, root: 0.9, ab: true });
            t.burn = 3.5;
          },
        }),
    },
    F: {
      n: 'Лисий рывок',
      i: 'dash',
      cd: 5.5,
      w: 0.05,
      act: ['leap', 0.3],
      rng: 5.2,
      pt: 1,
      move: 1,
      s: 'fire',
      d: 'Проносится насквозь и поджигает. Горящих оглушает на 0,8 с.',
      ai: { k: 'gap', line: 1, thru: 1 },
      fn: (w, u, a) =>
        w.dash(u, {
          ...toPt(u, a, 22),
          trail: '#ff8a2f',
          on: t => {
            w.hit(u, t, { dmg: 1, ab: true, stun: t.burn > 0 ? 0.8 : 0 });
            t.burn = 3.5;
          },
        }),
    },
    R: {
      n: 'Огненный двойник',
      i: 'clone',
      cd: 19,
      w: 0.15,
      act: ['raise', 0.5],
      rng: 6,
      pt: 1,
      s: 'fire',
      d: 'Копия в точке на {dur} с: повторяет каждую твою атаку и способность.',
      ai: { k: 'area', delay: 0.1, rng: 5 },
      fn: (w, u, a) => {
        if (!u.own) w.spawnClone(u, a.x, a.z, 7);
      },
    },
  },
};
