/** Герой «kvaks»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { toPt } from '../ability-helpers.js';

export default {
  n: 'Квакс',
  t: 'Болотный рыболов',
  c: '#9fe05a',
  c2: '#e3b95c',
  role: 'Ближний бой · крюк',
  hard: 2,
  speed: 1,
  hp: 47,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad',
    Q: 'dmg,rad,spd',
    E: 'dmg,rad',
    F: 'dmg,kb,spd',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 2.9 },
    Q: { dmg: 4, rad: 0.42, spd: 18 },
    E: { dmg: 3, rad: 3.7 },
    F: { dmg: 3, kb: 5, spd: 15 },
    R: { dmg: 0.6, rad: 3.8, dur: 5 },
  },
  kit: {
    A: {
      n: 'Оплеуха веслом',
      i: 'paddle',
      cd: 0.65,
      w: 0.16,
      act: ['slash', 0.48],
      s: 'swing',
      rng: 2.6,
      d: '{dmg} урон широким взмахом и замедление. Каждый 3-й взмах лечит на 1.',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        u.swings = (u.swings || 0) + 1;
        w.cone(u, { ...a, rng: 2.9, arc: 2, dmg: 1, slow: [0.6, 1.1], kb: 0.7, each: () => u.swings % 3 === 0 && w.heal(u, 1) });
      },
    },
    Q: {
      n: 'Якорь-крюк',
      i: 'hook',
      cd: 10,
      w: 0.3,
      act: ['throw', 0.65],
      s: 'chain',
      rng: 10.5,
      d: 'Бросает якорь: первый задетый враг получает {dmg} урона и летит к тебе.',
      ai: { k: 'aim', sp: 18 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'hook',
          sp: 18,
          r: 0.42,
          rng: 10.5,
          chain: 1,
          on: (t, p) => {
            const o = p.u;
            if (!w.hit(o, t, { dmg: 4, ab: true, stun: 0.4 }) || t.dead) return;
            const dx = o.x - t.x,
              dz = o.z - t.z,
              d = D.hypot(dx, dz) || 1;
            w.dash(t, { dx: dx / d, dz: dz / d, dist: Math.max(0, d - 1.3), sp: 19, forced: 1, ghost: 1 });
            w.fx.bolt(o.x, 1, o.z, t.x, 1, t.z, '#aab6ca', 0.06, 0.35);
          },
        }),
    },
    E: {
      n: 'Глотка',
      i: 'tongue',
      cd: 11,
      w: 0.16,
      act: ['cast', 0.45],
      s: 'slurp',
      rng: 3.8,
      d: 'Язык-хлыст: {dmg} урона и +3 HP за каждого задетого.',
      ai: { k: 'self', r: 3.3 },
      fn: (w, u, a) => {
        w.fx.beam(u.x, u.z, u.x + a.dx * 3.6, u.z + a.dz * 3.6, '#ff8fa8', 0.22, 0.2);
        w.cone(u, { ...a, rng: 3.7, arc: 1.2, dmg: 3, ab: true, c: '#ff8fa8', each: () => w.heal(u, 3) });
      },
    },
    F: {
      n: 'Плюх!',
      i: 'dash',
      cd: 8,
      w: 0.1,
      act: ['leap', 0.4],
      rng: 6,
      pt: 1,
      move: 1,
      d: 'Рывок пузом. Останавливается о врага: {dmg} урона и мощный отброс.',
      ai: { k: 'gap', line: 1 },
      fn: (w, u, a) =>
        w.dash(u, {
          ...toPt(u, a, 15),
          stop: 1,
          trail: '#9fe05a',
          on: t => {
            w.hit(u, t, { dmg: 3, kb: 5, ab: true, dx: a.dx, dz: a.dz });
            w.fx.boom(t.x, t.z, 1.2, '#9fe05a');
          },
        }),
    },
    R: {
      n: 'Болотная хмарь',
      i: 'cloud',
      cd: 34,
      w: 0.2,
      act: ['raise', 0.6],
      rng: 3.8,
      d: '{dur} с облака яда вокруг: −45% скорости, {dmg} урона каждые 0,5 с, способности бьют на 1 сильнее.',
      ai: { k: 'self', r: 3.6 },
      fn: (w, u) =>
        w.zone({
          u,
          x: u.x,
          z: u.z,
          r: 3.8,
          t: 5,
          follow: u,
          kind: 'rot',
          danger: 1,
          on: (t, dt) => {
            t.slowM = 0.55;
            t.slowT = 0.25;
            t.rotT = 0.3;
            t.rotBy = u.own || u;
            t.rotA = (t.rotA || 0) + dt;
            if (t.rotA > 0.5) {
              t.rotA = 0;
              w.hit(u, t, { dmg: 0.6, dot: 1, quiet: 1 });
            }
          },
        }),
    },
  },
};
