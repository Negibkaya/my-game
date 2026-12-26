/** Герой «babah»: характеристики и способности (детерминированная боевая логика). */
import { rot } from '../ability-helpers.js';

export default {
  hp: 57,
  n: 'Бабах',
  t: 'Гоблин-бомбардир',
  c: '#ffb13c',
  c2: '#8fc046',
  role: 'Дальний бой · взрывы',
  hard: 1,
  kit: {
    A: {
      n: 'Картечь',
      i: 'pellets',
      cd: 0.75,
      w: 0.12,
      act: ['aimhold', 0.4],
      s: 'gun',
      rng: 7,
      d: 'Три дробины по {dmg} урону с короткой дистанцией.',
      ai: { k: 'aim', sp: 18, rng: 6 },
      fn: (w, u, a) => {
        for (const s of [-0.17, 0, 0.17])
          w.proj({ u, ...rot(a.dx, a.dz, s), look: 'pellet', sp: 18, r: 0.2, rng: 7, dmg: 1, h: { kb: 0.35 } });
        w.fx.burst(u.x + a.dx, 0.9, u.z + a.dz, '#ffcf6a', 10, { sp: 4, l: 0.25 });
      },
    },
    Q: {
      n: 'Три петарды',
      i: 'bomb',
      cd: 5.5,
      w: 0.18,
      act: ['throw', 0.5],
      s: 'throw',
      rng: 8,
      pt: 1,
      d: 'Цепочка из трёх бомб: каждая {dmg} урона и отброс.',
      ai: { k: 'area', delay: 0.7 },
      fn: (w, u, a) => {
        for (let i = 0; i < 3; i++) {
          const d = Math.max(1.5, a.d - 1.6 + i * 1.6),
            x = u.x + a.dx * d,
            z = u.z + a.dz * d,
            T = 0.45 + i * 0.14;
          w.fx.lob(u.x, u.z, x, z, T, 'bomb', '#ffb13c');
          w.area({ u, x, z, r: 1.5, delay: T, dmg: 2, kb: 2.6, tile: i === 1 ? 1 : 0, tr: 0.8, kind: 'fire' });
        }
      },
    },
    E: {
      n: 'Ракета-дура',
      i: 'rocket',
      cd: 8,
      w: 0.22,
      act: ['aimhold', 0.55],
      s: 'rocket',
      rng: 12,
      d: 'Самонаводится. Взрыв: {dmg} урона, оглушение 0,7 с, трещины.',
      ai: { k: 'aim', sp: 9 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'rocket',
          sp: 9,
          homing: 1.9,
          r: 0.3,
          rng: 13,
          on: () => {},
          end: p => w.area({ u: p.u, x: p.x, z: p.z, r: 1.7, dmg: 4, stun: 0.7, tile: 1, tr: 1.1, kind: 'fire' }),
        }),
    },
    F: {
      n: 'Ракетный прыжок',
      i: 'jump',
      cd: 7.5,
      w: 0.06,
      act: ['leap', 0.5],
      rng: 6.5,
      pt: 1,
      move: 1,
      s: 'boom',
      d: 'Взрыв под ногами ({dmg} урона, отброс) швыряет тебя к курсору.',
      ai: { k: 'move', near: 1 },
      fn: (w, u, a) => {
        w.area({ u, x: u.x, z: u.z, r: 2.1, dmg: 2, kb: 4, tile: 1, tr: 0.9, kind: 'fire' });
        w.leap(u, { x: a.x, z: a.z, h: 2.8, d: 0.55 });
      },
    },
    R: {
      n: 'Ковровая бомбардировка',
      i: 'barrage',
      cd: 19,
      w: 0.25,
      act: ['raise', 0.6],
      s: 'rocket',
      rng: 12,
      d: 'Восемь ракет вдоль линии. По {dmg} урона, и остров под ними рушится сразу.',
      ai: { k: 'aim', sp: 18, rng: 9 },
      fn: (w, u, a) => {
        const x = u.x,
          z = u.z;
        for (let i = 0; i < 8; i++) {
          const d = 2.6 + i * 1.35,
            s = (i % 2 ? 1 : -1) * 0.55,
            px = x + a.dx * d + a.dz * s,
            pz = z + a.dz * d - a.dx * s,
            T = 0.6 + i * 0.13;
          w.delay(Math.max(0, T - 0.5), () => w.fx.drop(px, pz, 0.5, 'rocket', '#ff6a3c'));
          w.area({ u, x: px, z: pz, r: 1.55, delay: T, dmg: 2, kb: 1.6, tile: 2, tr: 0.85, kind: 'fire' });
        }
      },
    },
  },
};
