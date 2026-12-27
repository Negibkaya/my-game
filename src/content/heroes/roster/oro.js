/** Герой «oro»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { shot } from '../ability-helpers.js';

export default {
  n: 'Оро',
  t: 'Монах пустоты',
  c: '#c48cff',
  c2: '#ff8a5c',
  role: 'Дальний бой · гравитация',
  hard: 3,
  hp: 42,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,kb,dur',
    E: 'dmg,rad,spd',
    F: 'dmg,rad,spd',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.38, spd: 15 },
    Q: { dmg: 4, rad: 2, kb: 1, dur: 0.9 },
    E: { dmg: 2, rad: 0.5, spd: 13 },
    F: { dmg: 2, rad: 0.45, spd: 17 },
    R: { dmg: 4, rad: 5, dur: 2.2 },
  },
  kit: {
    A: {
      n: 'Сгусток',
      i: 'orbs',
      cd: 0.6,
      w: 0.13,
      act: ['shoot', 0.42],
      s: 'void',
      rng: 8.5,
      d: '{dmg} урона, большой шар.',
      ai: { k: 'aim', sp: 15 },
      fn: shot({ look: 'orb', sp: 15, r: 0.38, rng: 8.5, dmg: 1 }),
    },
    Q: {
      n: 'Падающая звезда',
      i: 'meteor',
      cd: 10,
      w: 0.15,
      act: ['raise', 0.5],
      s: 'void',
      rng: 9.5,
      pt: 1,
      d: 'Через {dur} с метеорит бьёт в точку: {dmg} урона и трещины.',
      ai: { k: 'area', delay: 1.1 },
      fn: (w, u, a) => {
        w.fx.drop(a.x, a.z, 1, 'meteor', '#ff8a5c');
        w.area({ u, x: a.x, z: a.z, r: 2, delay: 0.9, dmg: 4, kb: 1, tile: 1, kind: 'fire', c: '#ff8a5c' });
      },
    },
    E: {
      n: 'Невесомость',
      i: 'lift',
      cd: 13,
      w: 0.15,
      act: ['cast', 0.45],
      s: 'void',
      rng: 9,
      d: 'Первый задетый враг взмывает в воздух на 1,1 с, а упав, получает ещё {dmg} урона.',
      ai: { k: 'aim', sp: 13 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'big',
          sp: 13,
          r: 0.5,
          rng: 9,
          on: (t, p) => {
            if (!w.hit(p.u, t, { dmg: 2, ab: true, stun: 1.1 }) || t.dead) return;
            t.lift = t.liftMax = 1.1;
            t.liftEnd = () => {
              w.hit(p.u, t, { dmg: 2, ab: true });
              w.fx.dust(t.x, t.z, 12);
            };
          },
        }),
    },
    F: {
      n: 'Рокировка',
      i: 'swap',
      cd: 12,
      w: 0.1,
      act: ['thrust', 0.4],
      move: 1,
      s: 'void',
      rng: 9.5,
      d: 'Снаряд меняет тебя местами с врагом. Никого не задев, переносит тебя в конец пути.',
      ai: { k: 'aim', sp: 17, edge: 1 },
      fn: (w, u, a) => {
        let hit = 0;
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'orb',
          c: '#ff8a5c',
          sp: 17,
          r: 0.45,
          rng: 9,
          thru: 1,
          noRefl: 1,
          on: t => {
            if (u.dead) return;
            hit = 1;
            w.hit(u, t, { dmg: 2, ab: true });
            if (t.dead || t.falling) return;
            const x = t.x,
              z = t.z,
              y = u.y;
            const f = u.falling;
            w.teleport(t, u.x, u.z);
            if (f) {
              t.y = y;
              t.falling = true;
            }
            w.teleport(u, x, z);
          },
          end: p => {
            if (!hit && !u.dead && !u.own && u.stun <= 0) w.teleport(u, p.x, p.z);
          },
        });
      },
    },
    R: {
      n: 'Сингулярность',
      i: 'blackhole',
      cd: 40,
      w: 0.35,
      act: ['raise', 0.8],
      s: 'void',
      rng: 8,
      pt: 1,
      d: 'Чёрная дыра на {dur} с втягивает всех в радиусе {rad}, потом схлопывается вместе с куском острова.',
      ai: { k: 'area', delay: 0.5 },
      fn: (w, u, a) => {
        let q = 0;
        w.zone({
          u,
          x: a.x,
          z: a.z,
          r: 5,
          t: 2.2,
          kind: 'hole',
          danger: 1,
          on: (t, dt) => {
            if (t.leap || t.invuln > 0) return;
            const dx = a.x - t.x,
              dz = a.z - t.z,
              d = D.hypot(dx, dz) || 1,
              f = 5.4 * (1.15 - d / 7) * Math.min(1, d);
            t.x += (dx / d) * f * dt;
            t.z += (dz / d) * f * dt;
            t.lastBy = u;
            t.lastT = w.time;
          },
          step: dt => {
            q += dt;
            if (q > 0.99) {
              q = 0;
              for (const t of w.foes(u)) if (D.hypot(t.x - a.x, t.z - a.z) < 5) w.hit(u, t, { dmg: 1, dot: 1, quiet: 1 });
            }
          },
          end: () => w.area({ u, x: a.x, z: a.z, r: 2.4, dmg: 4, tile: 2, tr: 1.9, kind: 'void' }),
        });
      },
    },
  },
};
