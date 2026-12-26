/** Герой «noks»: характеристики и способности (детерминированная боевая логика). */

export default {
  hp: 58,
  n: 'Нокс',
  t: 'Клинок луны',
  c: '#b388ff',
  c2: '#e8e4f5',
  role: 'Ассасин · невидимость',
  hard: 3,
  speed: 1.06,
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
      d: 'Летит и возвращается: {dmg} урона в каждую сторону. Пока он в воздухе — атаковать нечем.',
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
          on: (t, p) => w.hit(p.u, t, { dmg: o.invis > 0 ? 3 : 1.5, sil: o.invis > 0 ? 1.5 : 0 }),
          end: () => {
            o.cd.A = 0.35;
          },
        });
      },
    },
    Q: {
      n: 'Парализующий кинжал',
      i: 'dagger',
      cd: 5,
      w: 0.1,
      act: ['shoot', 0.36],
      s: 'blade',
      rng: 9,
      d: '{dmg} урон, −50% скорости на 2 с. Два следующих твоих удара сильнее на 1,5.',
      ai: { k: 'aim', sp: 19 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'dagger',
          sp: 19,
          r: 0.3,
          rng: 9,
          on: (t, p) => {
            if (w.hit(p.u, t, { dmg: 1, ab: true, slow: [0.5, 2] })) t.mark = { by: p.own, n: 2, t: w.time + 4 };
          },
        }),
    },
    E: {
      n: 'Веер клинков',
      i: 'fan',
      cd: 5,
      w: 0.1,
      act: ['spin', 0.5],
      s: 'blade',
      rng: 2.7,
      d: 'Удар вокруг себя: {dmg} урона.',
      ai: { k: 'self', r: 2.4 },
      fn: (w, u) => {
        w.area({ u, x: u.x, z: u.z, r: 2.7, dmg: 4, boomFx: false });
        w.fx.slash(u, u.face, 2.7, 6.28, '#b388ff');
      },
    },
    F: {
      n: 'Теневой прыжок',
      i: 'jump',
      cd: 5.5,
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
      cd: 18,
      w: 0.1,
      act: ['raise', 0.4],
      rng: 0,
      s: 'shadow',
      d: '{dur} с невидимости и +35% скорости. Чакрам бьёт сильнее и накладывает немоту.',
      ai: { k: 'self', r: 9 },
      fn: (w, u) => {
        if (u.own) return;
        u.invis = 5;
        w.haste(u, 1.35, 5);
        w.fx.burst(u.x, 0.8, u.z, '#6a4bb0', 30, { sp: 4, add: 0, sz: 0.6 });
      },
    },
  },
};
