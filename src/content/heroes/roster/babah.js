/** Герой «babah»: характеристики и способности (детерминированная боевая логика). */
import { rot } from '../ability-helpers.js';
import * as D from '../../../shared/dmath.js';

export default {
  n: 'Бабах',
  t: 'Гоблин-бомбардир',
  c: '#ffb13c',
  c2: '#8fc046',
  role: 'Дальний бой · взрывы',
  hard: 1,
  hp: 40,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,kb,dur',
    E: 'dmg,rad,spd',
    F: 'dmg,rad,kb,spd',
    R: 'dmg,rad,kb',
  },
  base: {
    A: { dmg: 1, rad: 0.22, spd: 18 },
    Q: { dmg: 2, rad: 1.6, kb: 2.6, dur: 0.45 },
    E: { dmg: 2, rad: 1.8, spd: 9 },
    F: { dmg: 1, rad: 2.1, kb: 4, spd: 0.55 },
    R: { dmg: 7, rad: 3.8, kb: 5.5 },
  },
  kit: {
    A: {
      n: 'Картечь',
      i: 'pellets',
      cd: 0.65,
      w: 0.12,
      act: ['aimhold', 0.4],
      s: 'gun',
      rng: 7,
      d: 'Три дробины веером — каждая по {dmg} урона. Короткая дистанция.',
      ai: { k: 'aim', sp: 18, rng: 6 },
      fn: (w, u, a) => {
        for (const s of [-0.24, 0, 0.24])
          w.proj({
            u,
            ...rot(a.dx, a.dz, s),
            look: 'pellet',
            sp: 18,
            r: 0.22,
            rng: 7,
            on: (t, p) => {
              w.hit(p.u, t, { dmg: 1, kb: 0.8, dx: p.dx, dz: p.dz });
            },
          });
        w.fx.burst(u.x + a.dx, 0.9, u.z + a.dz, '#ffcf6a', 10, { sp: 4, l: 0.25 });
      },
    },
    Q: {
      n: 'Три петарды',
      i: 'bomb',
      cd: 10,
      w: 0.18,
      act: ['throw', 0.5],
      s: 'throw',
      rng: 8,
      pt: 1,
      d: 'Цепочка из трёх бомб: первая по цели — {dmg} урона, следующие по 1. Отброс.',
      ai: { k: 'area', delay: 0.7 },
      fn: (w, u, a) => {
        const dealt = new Set();
        for (let i = 0; i < 3; i++) {
          const d = Math.max(1.5, a.d - 1.6 + i * 1.6),
            x = u.x + a.dx * d,
            z = u.z + a.dz * d,
            T = 0.45 + i * 0.14;
          w.fx.lob(u.x, u.z, x, z, T, 'bomb', '#ffb13c', u); // u — владельец для скина, на симуляцию не влияет
          w.area({
            u,
            x,
            z,
            r: 1.6,
            delay: T,
            dmg: 2,
            dmgFor: t => (dealt.has(t) ? 1 : 2), // первая петарда по цели — 2, следующие по 1
            kb: 2.6,
            tile: i === 1 ? 1 : 0,
            tr: 0.8,
            kind: 'fire',
            each: t => dealt.add(t),
          });
        }
      },
    },
    E: {
      n: 'Ракета-дура',
      i: 'rocket',
      cd: 13,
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
          end: p => w.area({ u: p.u, x: p.x, z: p.z, r: 1.8, dmg: 2, stun: 0.8, tile: 1, tr: 1.1, kind: 'fire' }),
        }),
    },
    F: {
      n: 'Ракетный прыжок',
      i: 'jump',
      cd: 13,
      w: 0.06,
      act: ['leap', 0.5],
      rng: 6.5,
      pt: 1,
      move: 1,
      s: 'boom',
      d: 'Взрыв под ногами ({dmg} урона, отброс) швыряет тебя к курсору.',
      ai: { k: 'move', near: 1 },
      fn: (w, u, a) => {
        w.area({ u, x: u.x, z: u.z, r: 2.1, dmg: 1, kb: 4, tile: 1, tr: 0.9, kind: 'fire' });
        w.leap(u, { x: a.x, z: a.z, h: 2.8, d: 0.55 });
      },
    },
    R: {
      n: 'Царь-бомба',
      i: 'megabomb',
      cd: 38,
      w: 0.35,
      act: ['throw', 0.8],
      s: 'throw',
      rng: 9,
      pt: 1,
      d: 'Огромная бомба тикает 1,8 с и сносит кусок острова: {dmg} урона, дикий отброс. Потом разлетаются 5 малых бомб.',
      ai: { k: 'area', delay: 1.8 },
      fn: (w, u, a) => {
        const { x, z } = a;
        w.fx.lob(u.x, u.z, x, z, 0.6, 'bomb', '#ffb13c', u);
        w.delay(0.6, () => w.fx.megaBomb(x, z, 1.2, u));
        w.area({
          u,
          x,
          z,
          r: 3.8,
          delay: 1.8,
          dmg: 7,
          kb: 5.5,
          tile: 2,
          tr: 2.1,
          kind: 'fire',
          done: () => {
            w.fx.shake(1, x, z);
            const off = w.rnd() * 6.28;
            for (let i = 0; i < 5; i++) {
              const g = off + i * 1.2566,
                px = x + D.sin(g) * 4.2,
                pz = z + D.cos(g) * 4.2;
              w.fx.lob(x, z, px, pz, 0.6, 'bomb', '#ffb13c', u);
              w.area({ u, x: px, z: pz, r: 1.4, delay: 0.6, dmg: 1, kb: 2, tile: 1, tr: 0.8, kind: 'fire' });
            }
          },
        });
      },
    },
  },
};
