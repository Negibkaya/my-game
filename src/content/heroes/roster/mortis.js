/** Герой «mortis»: характеристики и способности (детерминированная боевая логика). */
import { toPt } from '../ability-helpers.js';

export default {
  hp: 62,
  n: 'Мортис',
  t: 'Костяной король',
  c: '#6dffb4',
  c2: '#e2b13c',
  role: 'Ближний бой · живучесть',
  hard: 1,
  speed: 0.95,
  kit: {
    A: {
      n: 'Жатва',
      i: 'sword',
      cd: 0.8,
      w: 0.22,
      act: ['slash', 0.56],
      s: 'swing',
      rng: 3,
      d: 'Широкий взмах: {dmg} урона, +1 HP за каждого задетого.',
      ai: { k: 'melee' },
      fn: (w, u, a) => w.cone(u, { ...a, rng: 3, arc: 2.2, dmg: 2, kb: 0.7, each: () => w.heal(u, 1) }),
    },
    Q: {
      n: 'Костяной отряд',
      i: 'skull',
      cd: 6,
      w: 0.22,
      act: ['raise', 0.55],
      s: 'bone',
      rng: 10,
      d: 'Три скелета бегут вперёд: по {dmg} урона и замедление.',
      ai: { k: 'aim', sp: 8, rng: 8 },
      fn: (w, u, a) => {
        for (const s of [-1, 0, 1])
          w.proj({
            u,
            dx: a.dx,
            dz: a.dz,
            x: u.x + a.dx * (1.1 - Math.abs(s) * 0.3) + a.dz * s * 1.1,
            z: u.z + a.dz * (1.1 - Math.abs(s) * 0.3) - a.dx * s * 1.1,
            look: 'skel',
            y: 0.25,
            sp: 8,
            homing: 0.9,
            r: 0.4,
            rng: 10,
            dmg: 1.5,
            h: { ab: true, slow: [0.6, 1.2], kb: 0.8 },
          });
      },
    },
    E: {
      n: 'Стена мертвецов',
      i: 'hands',
      cd: 9,
      w: 0.2,
      act: ['slam', 0.6],
      s: 'bone',
      rng: 6,
      pt: 1,
      d: 'Руки из земли на {dur} с: не пропускают врагов и снаряды, хватают за ноги.',
      ai: { k: 'aim', sp: 20, rng: 5.5 },
      fn: (w, u, a) => {
        const x = a.x,
          z = a.z;
        w.wall({
          u,
          x1: x - a.dz * 2.8,
          z1: z + a.dx * 2.8,
          x2: x + a.dz * 2.8,
          z2: z - a.dx * 2.8,
          t: 4,
          block: 1,
          hit: new Set(),
          kind: 'hands',
        });
      },
    },
    F: {
      n: 'Таран',
      i: 'dash',
      cd: 8,
      w: 0.15,
      act: ['thrust', 0.4],
      rng: 6,
      pt: 1,
      move: 1,
      d: 'Рывок с мечом наперевес: {dmg} урона и отброс всем на пути.',
      ai: { k: 'gap', line: 1 },
      fn: (w, u, a) =>
        w.dash(u, { ...toPt(u, a, 16), trail: '#6dffb4', on: t => w.hit(u, t, { dmg: 2, kb: 3, ab: true, dx: a.dx, dz: a.dz }) }),
    },
    R: {
      n: 'Казнь',
      i: 'execute',
      cd: 18,
      w: 0.75,
      act: ['slam', 1.25],
      mv: 0,
      s: 'rock',
      rng: 10,
      d: 'Удар рассекает остров: {dmg} урона, оглушение 1,2 с, полоса плиток падает в бездну.',
      ai: { k: 'aim', sp: 60, rng: 9, lead: 0.8 },
      tele: [10, 1.1],
      fn: (w, u, a) => {
        w.line(u, u.x, u.z, a.dx, a.dz, 10, 1.25, { dmg: 5, stun: 1.2 });
        w.arena.damageLine(u.x + a.dx * 1.6, u.z + a.dz * 1.6, a.dx, a.dz, 9, 0.62, 2);
        w.arena.damageLine(u.x + a.dx * 1.2, u.z + a.dz * 1.2, a.dx, a.dz, 9, 1.4, 1);
        w.fx.cleave(u.x, u.z, a.dx, a.dz, 10, '#6dffb4');
        w.fx.shake(1, u.x, u.z);
      },
    },
  },
};
