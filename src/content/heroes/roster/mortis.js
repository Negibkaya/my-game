/** Герой «mortis»: характеристики и способности (детерминированная боевая логика). */
import { toPt } from '../ability-helpers.js';
import * as D from '../../../shared/dmath.js';

export default {
  n: 'Мортис',
  t: 'Костяной король',
  c: '#6dffb4',
  c2: '#e2b13c',
  role: 'Ближний бой · живучесть',
  hard: 1,
  speed: 0.95,
  hp: 47,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,kb',
    Q: 'dmg,rad,kb,spd',
    E: 'dmg,rad,dur',
    F: 'dmg,kb,spd',
    R: 'dmg,rad',
  },
  base: {
    A: { dmg: 1, rad: 3, kb: 0.9 },
    Q: { dmg: 1, rad: 0.4, kb: 0.8, spd: 8 },
    E: { dmg: 2, rad: 2.1, dur: 2.4 },
    F: { dmg: 2, kb: 3, spd: 16 },
    R: { dmg: 5, rad: 1.25 },
  },
  kit: {
    A: {
      n: 'Жатва',
      i: 'sword',
      cd: 0.8,
      w: 0.22,
      act: ['slash', 0.56],
      s: 'swing',
      rng: 3,
      d: 'Широкий взмах: {dmg} урон, +1 HP за взмах, если задел врага.',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        let healed = false;
        w.cone(u, {
          ...a,
          rng: 3,
          arc: 2.2,
          dmg: 1,
          kb: 0.9,
          each: () => {
            if (!healed) {
              healed = true;
              w.heal(u, 1);
            }
          },
        });
      },
    },
    Q: {
      n: 'Костяной отряд',
      i: 'skull',
      cd: 10,
      w: 0.22,
      act: ['raise', 0.55],
      s: 'bone',
      rng: 10,
      d: 'Три скелета бегут и наводятся: по {dmg} урона и замедление.',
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
            homing: 1.6,
            r: 0.4,
            rng: 10,
            dmg: 1,
            h: { ab: true, slow: [0.6, 1.2], kb: 0.8 },
          });
      },
    },
    E: {
      n: 'Костяная клетка',
      i: 'cage',
      cd: 14,
      w: 0.2,
      act: ['slam', 0.6],
      s: 'bone',
      rng: 7,
      pt: 1,
      d: 'Кольцо мертвых рук на {dur} с: запирает всех внутри, не пускает снаряды. Через 0,5 с — {dmg} урона в центре.',
      ai: { k: 'area', delay: 0.5, rng: 6 },
      fn: (w, u, a) => {
        const seen = new Set(),
          R = 2.4;
        for (let i = 0; i < 6; i++) {
          const p = i * 1.0472,
            q = p + 1.0472;
          w.wall({
            u,
            x1: a.x + D.sin(p) * R,
            z1: a.z + D.cos(p) * R,
            x2: a.x + D.sin(q) * R,
            z2: a.z + D.cos(q) * R,
            t: 2.4,
            block: 1,
            hit: seen,
            kind: 'hands',
          });
        }
        w.area({ u, x: a.x, z: a.z, r: 2.1, delay: 0.5, dmg: 2, kind: 'rock', c: '#6dffb4' });
      },
    },
    F: {
      n: 'Таран',
      i: 'dash',
      cd: 12,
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
      cd: 38,
      w: 0.75,
      act: ['slam', 1.25],
      mv: 0,
      s: 'rock',
      rng: 10,
      d: 'Рассекает остров: {dmg} урона + 1 за каждые 6 HP, которых врагу не хватает, оглушение 1,2 с. Каждая жертва лечит на 4.',
      ai: { k: 'aim', sp: 60, rng: 9, lead: 0.8 },
      tele: [10, 1.1],
      fn: (w, u, a) => {
        w.line(u, u.x, u.z, a.dx, a.dz, 10, 1.25, {
          dmg: 5,
          stun: 1.2,
          each: t => {
            const m = Math.min(5, Math.floor((t.max - t.hp) / 6));
            if (m > 0 && !t.dead) w.hit(u, t, { dmg: m, quiet: 1 });
            w.heal(u, 4);
          },
        });
        w.arena.damageLine(u.x + a.dx * 1.6, u.z + a.dz * 1.6, a.dx, a.dz, 9, 0.62, 2);
        w.arena.damageLine(u.x + a.dx * 1.2, u.z + a.dz * 1.2, a.dx, a.dz, 9, 1.4, 1);
        w.fx.cleave(u.x, u.z, a.dx, a.dz, 10, '#6dffb4');
        w.fx.shake(1, u.x, u.z);
      },
    },
  },
};
