/** Герой «klats»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { rot } from '../ability-helpers.js';

export default {
  n: 'Клац',
  t: 'Паровой паук',
  c: '#ff6a55',
  c2: '#58e0ff',
  role: 'Дальний бой · порталы',
  hard: 2,
  speed: 0.97,
  hp: 39,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad',
    E: '',
    F: 'dmg,rad,kb',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.28, spd: 11 },
    Q: { dmg: 4, rad: 0.5 },
    E: {},
    F: { dmg: 2, rad: 2.7, kb: 4 },
    R: { dmg: 1.2, rad: 0.55, dur: 2.4 },
  },
  kit: {
    A: {
      n: 'Умные ракеты',
      i: 'missile',
      cd: 0.65,
      w: 0.1,
      act: ['shoot', 0.38],
      s: 'rocket',
      rng: 9,
      d: '{dmg} урон, сами находят ближайшего врага.',
      ai: { k: 'aim', sp: 11 },
      fn: (w, u, a) =>
        w.proj({ u, ...rot(a.dx, a.dz, (w.rnd() - 0.5) * 0.3), look: 'rocket', sp: 11, homing: 3.4, r: 0.28, rng: 10, dmg: 1 }),
    },
    Q: {
      n: 'Лазер',
      i: 'laser',
      cd: 12,
      w: 0.22,
      act: ['cast', 0.45],
      s: 'laser',
      rng: 10,
      d: 'Мгновенный луч: {dmg} урона, цель не может атаковать 2 с.',
      ai: { k: 'aim', sp: 60, lead: 0.22 },
      tele: [10, 0.35],
      fn: (w, u, a) => {
        w.fx.beam(u.x + a.dx * 0.5, u.z + a.dz * 0.5, u.x + a.dx * 10, u.z + a.dz * 10, '#ff5f4d', 0.22, 0.28);
        w.line(u, u.x, u.z, a.dx, a.dz, 10, 0.5, { dmg: 4, disarm: 2 });
      },
    },
    E: {
      n: 'Пара порталов',
      i: 'portal',
      cd: 14,
      w: 0.1,
      act: ['cast', 0.45],
      rng: 8,
      pt: 1,
      move: 1,
      s: 'blink',
      d: 'Портал под собой и в точке на 6 с. Ты сразу выходишь на той стороне. Работает на всех и на снаряды.',
      ai: { k: 'move' },
      fn: (w, u, a) => {
        if (u.own) return;
        const o = { a: { x: u.x, z: u.z }, b: { x: a.x, z: a.z }, t: 6, own: u };
        o.v = w.fx.portal(o);
        w.portals.push(o);
        u.portT = 1;
        w.teleport(u, a.x, a.z);
      },
    },
    F: {
      n: 'Магнитный щит',
      i: 'shield',
      cd: 9,
      w: 0.02,
      act: ['raise', 0.4],
      s: 'reflect',
      rng: 2.6,
      d: '1,5 с отражает снаряды. Включаясь, отталкивает всех рядом ({dmg} урон).',
      ai: { k: 'self', r: 2.4, def: 1 },
      fn: (w, u) => {
        u.reflect = 1.5;
        w.area({ u, x: u.x, z: u.z, r: 2.7, dmg: 2, kb: 4, kind: 'wind', c: '#58e0ff' });
      },
    },
    R: {
      n: 'Луч распада',
      i: 'deathray',
      cd: 36,
      w: 0.3,
      act: ['cast', 0.6],
      s: 'laser',
      rng: 9,
      d: '{dur} с непрерывного луча за курсором: {dmg} урон каждые 0,25 с, пол под ним плавится.',
      ai: { k: 'aim', sp: 40, rng: 7.5 },
      fn: (w, u) => {
        let ang = u.face,
          acc = 0;
        const v = w.fx.ray(u);
        w.channel(u, 2.4, {
          act: 'cast',
          mv: 0.35,
          stop: () => v.end(),
          end: () => v.end(),
          tick: dt => {
            let d = D.atan2(u.ax - u.x, u.az - u.z) - ang;
            d = D.atan2(D.sin(d), D.cos(d));
            ang += Math.max(-1.7 * dt, Math.min(1.7 * dt, d));
            u.face = ang;
            const dx = D.sin(ang),
              dz = D.cos(ang);
            v.update(dt, u.x, u.z, dx, dz, 9);
            acc += dt;
            if (acc > 0.25) {
              acc = 0;
              w.line(u, u.x, u.z, dx, dz, 9, 0.55, { dmg: 1.2, slow: [0.7, 0.4], quiet: 1 });
              w.arena.damageLine(u.x + dx * 6.8, u.z + dz * 6.8, dx, dz, 2, 0.5, 1);
            }
          },
        });
      },
    },
  },
};
