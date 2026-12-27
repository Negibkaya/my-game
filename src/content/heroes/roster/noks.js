import { rot } from '../ability-helpers.js';
/** Герой «noks»: характеристики и способности (детерминированная боевая логика). */

export default {
  n: 'Нокс',
  t: 'Клинок луны',
  c: '#b388ff',
  c2: '#e8e4f5',
  role: 'Ассасин · невидимость',
  hard: 3,
  speed: 1.1,
  hp: 38,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,spd',
    E: 'dmg,rad',
    F: 'spd',
    R: 'dur',
  },
  base: {
    A: { dmg: 1, rad: 0.42, spd: 16 },
    Q: { dmg: 4, rad: 0.3, spd: 19 },
    E: { dmg: 5, rad: 2.8 },
    F: { spd: 0.3 },
    R: { dur: 4 },
  },
  kit: {
    A: {
      n: 'Лунный чакрам',
      i: 'glaive',
      cd: 0.5,
      w: 0.1,
      act: ['throw', 0.4],
      s: 'blade',
      rng: 7,
      n4: 1,
      d: 'Летит и возвращается: {dmg} урон за каждое попадание — туда и обратно. Из невидимости накладывает немоту. Пока он в воздухе — атаковать нечем.',
      ai: { k: 'aim', sp: 16 },
      fn: (w, u, a) => {
        const o = u;
        o.cd.A = 9;
        o.atkN = 0;
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'glaive',
          spin: 1,
          sp: 16,
          r: 0.42,
          rng: 6.8,
          pierce: 1,
          boom: 1,
          thru: 1,
          on: (t, p) => {
            w.hit(p.u, t, { dmg: 1, sil: o.invis > 0 ? 1.2 : 0 });
          },
          end: () => {
            o.cd.A = 0.15;
          },
        });
      },
    },
    Q: {
      n: 'Веер кинжалов',
      i: 'daggers',
      cd: 9,
      w: 0.12,
      act: ['throw', 0.4],
      s: 'blade',
      rng: 9,
      d: 'Три кинжала конусом 30°: первый по цели — {dmg} урона, каждый следующий +1,5. Замедляет на 35%.',
      ai: { k: 'aim', sp: 19 },
      fn: (w, u, a) => {
        const seen = new Set();
        for (const s of [-0.262, 0, 0.262])
          w.proj({
            u,
            ...rot(a.dx, a.dz, s),
            look: 'dagger',
            sp: 19,
            r: 0.3,
            rng: 9,
            on: (t, p) => {
              const first = !seen.has(t);
              seen.add(t);
              w.hit(p.u, t, { dmg: first ? 4 : 1.5, ab: true, slow: [0.65, 1.5], dx: p.dx, dz: p.dz });
            },
          });
      },
    },
    E: {
      n: 'Веер клинков',
      i: 'fan',
      cd: 10,
      w: 0.1,
      act: ['spin', 0.5],
      s: 'blade',
      rng: 2.7,
      d: 'Удар вокруг себя: {dmg} урона.',
      ai: { k: 'self', r: 2.4 },
      fn: (w, u) => {
        w.area({ u, x: u.x, z: u.z, r: 2.8, dmg: 5, boomFx: false });
        w.fx.slash(u, u.face, 2.7, 6.28, '#b388ff');
      },
    },
    F: {
      n: 'Теневой прыжок',
      i: 'jump',
      cd: 11,
      w: 0.04,
      act: ['spin', 0.45],
      rng: 5.5,
      pt: 1,
      move: 1,
      s: 'jump',
      d: 'Быстрое сальто в точку, даже через пропасть.',
      ai: { k: 'move', gap: 1 },
      fn: (w, u, a) => w.leap(u, { x: a.x, z: a.z, h: 1.7, d: 0.3 }),
    },
    R: {
      n: 'Новолуние',
      i: 'moon',
      cd: 36,
      w: 0.1,
      act: ['raise', 0.4],
      rng: 0,
      s: 'shadow',
      d: '{dur} с невидимости и +35% скорости. Чакрам накладывает немоту.',
      ai: { k: 'self', r: 9 },
      fn: (w, u) => {
        if (u.own) return;
        u.invis = 4;
        w.haste(u, 1.35, 4);
        w.fx.burst(u.x, 0.8, u.z, '#6a4bb0', 30, { sp: 4, add: 0, sz: 0.6 });
      },
    },
  },
};
