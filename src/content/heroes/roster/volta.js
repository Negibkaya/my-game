/** Герой «volta»: характеристики и способности (детерминированная боевая логика). */
import { segCross } from '../../../core/world/world.js';
import { shot } from '../ability-helpers.js';

export default {
  hp: 55,
  n: 'Вольта',
  t: 'Буревестница',
  c: '#7fd8ff',
  c2: '#ffe27a',
  role: 'Дальний бой · контроль',
  hard: 2,
  kit: {
    A: {
      n: 'Разряд',
      i: 'bolt',
      cd: 0.55,
      w: 0.13,
      act: ['thrust', 0.42],
      s: 'zap',
      rng: 9,
      d: 'Снаряд на {dmg} урон. Вешает «Шок»: следующая способность по цели оглушит её.',
      ai: { k: 'aim', sp: 17 },
      fn: shot({ look: 'spark', sp: 17, rng: 9, dmg: 1, h: { shock: 3 } }),
    },
    Q: {
      n: 'Удар молнии',
      i: 'storm',
      cd: 4,
      w: 0.15,
      act: ['raise', 0.5],
      rng: 9,
      pt: 1,
      d: 'Через {dur} с молния бьёт в точку: {dmg} урона, плитки трескаются.',
      ai: { k: 'area', delay: 0.65 },
      fn: (w, u, a) => w.area({ u, x: a.x, z: a.z, r: 1.75, delay: 0.5, dmg: 3, tile: 1, tr: 1, kind: 'bolt' }),
    },
    E: {
      n: 'Грозовая стена',
      i: 'wall',
      cd: 9,
      w: 0.15,
      act: ['cast', 0.5],
      rng: 3,
      pt: 1,
      d: 'Стена на {dur} с. «Разряд» сквозь неё летит дальше и бьёт больнее, а тебя она ускоряет.',
      ai: { k: 'aim', sp: 30, rng: 8 },
      fn: (w, u, a) => {
        const x = u.x + a.dx * 2,
          z = u.z + a.dz * 2;
        w.wall({ u, x1: x - a.dz * 3, z1: z + a.dx * 3, x2: x + a.dz * 3, z2: z - a.dx * 3, t: 5, boost: 1, kind: 'storm' });
        w.haste(u, 1.3, 1.5);
      },
    },
    F: {
      n: 'Громовой скачок',
      i: 'blinkbolt',
      cd: 8,
      w: 0.08,
      act: ['leap', 0.4],
      rng: 7,
      pt: 1,
      move: 1,
      s: 'zap',
      d: 'Телепорт в точку. Если путь пересекает стену, молния бьёт всех на линии на {dmg} урона.',
      ai: { k: 'move' },
      fn: (w, u, a) => {
        const x = u.x,
          z = u.z,
          c = w.walls.some(l => l.own === (u.own || u) && l.boost && segCross(x, z, a.x, a.z, l));
        w.teleport(u, a.x, a.z);
        w.fx.bolt(x, 1, z, a.x, 1, a.z, '#8fe9ff', 0.1);
        if (c) {
          w.line(u, x, z, a.dx, a.dz, a.d, 0.9, { dmg: 3 });
          w.fx.bolt(x, 1.2, z, a.x, 1.2, a.z, '#ffe27a', 0.22);
        }
      },
    },
    R: {
      n: 'Гнев бури',
      i: 'sunburst',
      cd: 17,
      w: 0.1,
      act: ['raise', 0.6],
      rng: 11,
      pt: 1,
      d: 'Исчезаешь на {dur} с, став неуязвимой, и обрушиваешься в точку: {dmg} урона, «Шок», отброс.',
      ai: { k: 'area', delay: 1.1 },
      fn: (w, u, a) => {
        w.area({
          u,
          x: a.x,
          z: a.z,
          r: 3.1,
          delay: 1,
          dmg: 4,
          kb: 3,
          shock: 3,
          tile: 1,
          kind: 'bolt',
          done: () => {
            if (!u.dead) w.teleport(u, a.x, a.z);
            u.hidden = 0;
          },
        });
        u.hidden = 1;
        w.channel(u, 1, {
          inv: 1,
          stop: () => {
            u.hidden = 0;
          },
          end: () => {
            u.hidden = 0;
          },
        });
      },
    },
  },
};
