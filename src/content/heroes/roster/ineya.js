/** Герой «ineya»: характеристики и способности (детерминированная боевая логика). */

export default {
  hp: 58,
  n: 'Инея',
  t: 'Хозяйка стужи',
  c: '#9fe6ff',
  c2: '#dff8ff',
  role: 'Дальний бой · строит лёд',
  hard: 2,
  kit: {
    A: {
      n: 'Льдинка',
      i: 'shard',
      cd: 0.6,
      w: 0.13,
      act: ['shoot', 0.42],
      s: 'ice',
      rng: 8.5,
      d: '{dmg} урона. Попадания способностями копят заряды; на 3 зарядах льдинка морозит.',
      ai: { k: 'aim', sp: 15 },
      fn: (w, u, a) => {
        const o = u.own || u,
          f = o.charge >= 3;
        if (f) o.charge = 0;
        w.proj({ u, dx: a.dx, dz: a.dz, look: 'shard', sp: 15, rng: 8.5, dmg: 1.5, h: f ? { frost: 3 } : {} });
      },
    },
    Q: {
      n: 'Морозный круг',
      i: 'snow',
      cd: 4.5,
      w: 0.15,
      act: ['cast', 0.5],
      s: 'ice',
      rng: 8.5,
      pt: 1,
      d: 'Через {dur} с: {dmg} урона и «Заморозка». Замороженных повторно — оглушает.',
      ai: { k: 'area', delay: 0.65 },
      fn: (w, u, a) => w.area({ u, x: a.x, z: a.z, r: 2, delay: 0.5, dmg: 3, frost: 3, kind: 'ice', each: () => (u.own || u).charge++ }),
    },
    E: {
      n: 'Ледяная тропа',
      i: 'bridge',
      cd: 10,
      w: 0.15,
      act: ['cast', 0.5],
      s: 'ice',
      rng: 8,
      d: 'Лёд на 6 с прямо над пропастью. Врагов на пути морозит, {dmg} урон.',
      ai: { k: 'aim', sp: 24, rng: 7 },
      fn: (w, u, a) => {
        w.every(8, 0.035, i => {
          const d = 1 + i * 1.05,
            x = u.x + a.dx * d,
            z = u.z + a.dz * d;
          w.arena.freeze(x, z, 1.15, 6);
          w.fx.burst(x, 0.3, z, '#dff8ff', 5, { sp: 2 });
        });
        w.line(u, u.x, u.z, a.dx, a.dz, 8, 0.9, { dmg: 1, frost: 3, each: () => (u.own || u).charge++ });
      },
    },
    F: {
      n: 'Волна стужи',
      i: 'icewave',
      cd: 8,
      w: 0.12,
      act: ['throw', 0.45],
      s: 'ice',
      rng: 9.5,
      d: 'Ледяной гребень: {dmg} урона, «Заморозка». Нажми ещё раз — перенесёшься к нему.',
      ai: { k: 'aim', sp: 12, esc: 1 },
      fn: (w, u, a) => {
        const p = w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'icewave',
          y: 0.1,
          sp: 12,
          r: 0.7,
          rng: 9.5,
          pierce: 1,
          thru: 1,
          dmg: 2,
          on: (t, p) => {
            w.hit(p.u, t, { dmg: 2, ab: true, frost: 3, dx: p.dx, dz: p.dz });
            (u.own || u).charge++;
          },
          end: () => {
            if (!u.own) delete u.recast.F;
          },
        });
        if (!u.own)
          u.recast.F = () => {
            w.teleport(u, p.x, p.z);
            w.endProj(p, true);
            w.fx.snd('blink', u.x, u.z);
          };
      },
    },
    R: {
      n: 'Зимний приговор',
      i: 'crystal',
      cd: 17,
      w: 0.35,
      act: ['raise', 0.8],
      s: 'ice',
      rng: 9.5,
      pt: 1,
      d: 'Ледяной шторм радиусом {rad}: {dmg} урона, «Заморозка» и ледяная корка вместо дыр.',
      ai: { k: 'area', delay: 1.1 },
      fn: (w, u, a) =>
        w.area({ u, x: a.x, z: a.z, r: 4.2, delay: 0.8, dmg: 4, frost: 4, kind: 'ice', done: () => w.arena.freeze(a.x, a.z, 3.8, 7) }),
    },
  },
};
