/** Герой «bazalt»: характеристики и способности (детерминированная боевая логика). */

export default {
  n: 'Базальт',
  t: 'Рука горы',
  c: '#ffab4d',
  c2: '#8a8f9c',
  role: 'Ближний бой · ломает остров',
  hard: 1,
  speed: 0.98,
  hp: 46,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,kb',
    Q: 'dmg,rad,kb,spd',
    E: 'dmg,rad,kb',
    F: 'dmg,rad,spd',
    R: 'dmg,rad',
  },
  base: {
    A: { dmg: 1, rad: 2.5, kb: 1.3 },
    Q: { dmg: 3, rad: 0.75, kb: 4.6, spd: 13 },
    E: { dmg: 2, rad: 4.6, kb: 4 },
    F: { dmg: 2, rad: 2.3, spd: 0.55 },
    R: { dmg: 4, rad: 4.6 },
  },
  kit: {
    A: {
      n: 'Каменный кулак',
      i: 'fist',
      cd: 0.7,
      w: 0.18,
      act: ['punch', 0.5],
      s: 'swing',
      rng: 2.5,
      d: '{dmg} урон. Первый удар после способности — мощный отброс и замедление.',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        w.cone(u, { ...a, rng: 2.5, arc: 1.5, dmg: 1, kb: u.charged ? 3.4 : 1.1, slow: u.charged ? [0.55, 1.2] : null });
        if (u.charged) w.fx.shake(0.25, u.x, u.z);
        u.charged = false;
      },
    },
    Q: {
      n: 'Разлом',
      i: 'wave',
      cd: 13,
      w: 0.28,
      act: ['slam', 0.6],
      s: 'rock',
      rng: 9,
      d: 'Каменная волна: {dmg} урона, сильный отброс, плитки под ней трескаются.',
      ai: { k: 'aim', sp: 13 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          x: u.x + a.dx,
          z: u.z + a.dz,
          look: 'rockwave',
          y: 0.1,
          r: 0.75,
          sp: 13,
          rng: 8.5,
          pierce: 1,
          dmg: 3,
          h: { kb: 4.6, ab: true },
          step: p => {
            if (p.go - (p.l || 0) > 0.8) {
              p.l = p.go;
              w.arena.damage(p.x, p.z, 0.55, 1);
              w.fx.dust(p.x, p.z, 3);
            }
          },
        }),
    },
    E: {
      n: 'Притяжение',
      i: 'pull',
      cd: 12,
      w: 0.25,
      act: ['raise', 0.55],
      rng: 4.6,
      d: 'Тянет к себе всех в радиусе {rad} и наносит {dmg} урона.',
      ai: { k: 'self', r: 4.4, min: 1.8 },
      fn: (w, u) => w.area({ u, x: u.x, z: u.z, r: 4.6, dmg: 2, pull: 4, kind: 'pull' }),
    },
    F: {
      n: 'Горный прыжок',
      i: 'jump',
      cd: 10,
      w: 0.12,
      act: ['leap', 0.7],
      rng: 7,
      pt: 1,
      move: 1,
      s: 'jump',
      d: 'Прыжок в точку: {dmg} урона и оглушение на 0,9 с.',
      ai: { k: 'gap' },
      fn: (w, u, a) =>
        w.leap(u, {
          x: a.x,
          z: a.z,
          h: 2.6,
          d: 0.55,
          land: () => {
            u.act = { n: 'slam', t: 0.1, w: 0.1, d: 0.5 };
            w.area({ u, x: u.x, z: u.z, r: 2.3, dmg: 2, stun: 0.9, tile: 1, tr: 1.1, kind: 'rock' });
          },
        }),
    },
    R: {
      n: 'Эхо бездны',
      i: 'quake',
      cd: 34,
      w: 0.55,
      act: ['slam', 1],
      s: 'rock',
      rng: 5,
      d: 'Все треснувшие плитки в радиусе 8 обрушиваются. Рядом стоящие: {dmg} урона и оглушение.',
      ai: { k: 'self', r: 4.4 },
      fn: (w, u) => {
        const cx = u.x,
          cz = u.z;
        w.area({ u, x: cx, z: cz, r: 4.6, dmg: 4, stun: 1.1, kind: 'rock' });
        const me = w.arena.tileAt(cx, cz),
          hp = me?.hp;
        if (me) me.hp = w.arena.tileHp || 2;
        w.arena.shatterCracked(cx, cz, 8);
        if (me && me.state === 'solid') me.hp = hp;
        w.fx.shake(1, cx, cz);
      },
    },
  },
};
