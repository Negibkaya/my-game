/** Герой «icarus»: характеристики и способности (детерминированная боевая логика). */
import { rot } from '../ability-helpers.js';

export default {
  n: 'Икар',
  t: 'Пернатый феникс',
  c: '#ff9a5c',
  c2: '#ffd76a',
  role: 'Дальний бой · полёт и возрождение',
  hard: 3,
  speed: 1.04,
  hp: 35,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd,dur',
    Q: 'dmg,rad,spd',
    E: 'dmg,rad,kb,dur',
    F: 'dmg,rad,kb,spd',
    R: 'dmg,rad,kb,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.3, spd: 19, dur: 1.2 },
    Q: { dmg: 2.5, rad: 0.55, spd: 15 },
    E: { dmg: 1, rad: 2.7, kb: 4, dur: 1.5 },
    F: { dmg: 1, rad: 2.2, kb: 2.5, spd: 0.85 },
    R: { dmg: 2, rad: 3.4, kb: 3, dur: 3 },
  },
  kit: {
    A: {
      n: 'Пламенный взмах',
      i: 'firesword',
      cd: 0.6,
      w: 0.13,
      act: ['slash', 0.42],
      s: 'blade',
      rng: 8.5,
      d: 'Взмах огненным мечом пускает волну пламени: {dmg} урона и лёгкое замедление. Попадание ускоряет тебя.',
      ai: { k: 'aim', sp: 19 },
      fn: (w, u, a) => {
        w.fx.slash(u, u.face, 1.7, 2.3, '#ff8a2a');
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'firewave',
          sp: 19,
          r: 0.3,
          rng: 8.5,
          on: (t, p) => {
            w.hit(p.u, t, { dmg: 1, slow: [0.85, 0.8] });
            w.haste(u.own || u, 1.18, 1.2);
          },
        });
      },
    },
    Q: {
      n: 'Веер жар-птицы',
      i: 'fan',
      cd: 10,
      w: 0.18,
      act: ['throw', 0.5],
      s: 'fire',
      rng: 8,
      d: 'Три огненных гребня веером: первый по цели {dmg} урона, следующие по 0,5. Пробивают и поджигают.',
      ai: { k: 'aim', sp: 15 },
      fn: (w, u, a) => {
        const seen = new Set();
        for (const s of [-0.28, 0, 0.28])
          w.proj({
            u,
            ...rot(a.dx, a.dz, s),
            look: 'crescent',
            sp: 15,
            r: 0.55,
            rng: 8,
            pierce: 1,
            on: (t, p) => {
              const b = t.burn > 0;
              w.hit(p.u, t, { dmg: seen.has(t) ? 0.5 : 2.5, ab: true, slow: b ? [0.6, 1] : null });
              seen.add(t);
              t.burn = 3;
            },
          });
      },
    },
    E: {
      n: 'Солнечное крыло',
      i: 'shield',
      cd: 15,
      w: 0.02,
      act: ['raise', 0.4],
      s: 'reflect',
      rng: 2.6,
      d: '1,5 с отражает снаряды. Включаясь, отталкивает всех рядом ({dmg} урон) и ускоряет тебя.',
      ai: { k: 'self', r: 2.4, def: 1 },
      fn: (w, u) => {
        u.reflect = 1.5;
        w.area({ u, x: u.x, z: u.z, r: 2.7, dmg: 1, kb: 4, kind: 'wind', c: '#ffb35c' });
        w.haste(u.own || u, 1.2, 1.5);
      },
    },
    F: {
      n: 'Полёт',
      i: 'jump',
      cd: 14,
      w: 0.1,
      act: ['leap', 0.5],
      rng: 8,
      pt: 1,
      move: 1,
      s: 'wind',
      d: 'Взлетаешь и перелетаешь в точку через пропасть. Приземление: порыв ветра — {dmg} урон и отброс.',
      ai: { k: 'gap' },
      fn: (w, u, a) =>
        w.leap(u, { x: a.x, z: a.z, h: 3, d: 0.85, land: () => w.area({ u, x: u.x, z: u.z, r: 2.2, dmg: 1, kb: 2.5, kind: 'wind' }) }),
    },
    R: {
      n: 'Возрождение феникса',
      i: 'egg',
      cd: 42,
      w: 0.3,
      act: ['cast', 0.6],
      s: 'fire',
      rng: 0,
      d: '{dur} с сидишь в яйце феникса: неуязвим, но неподвижен. Вылупляешься со вспышкой: {dmg} урона, оглушение 0,6 с вокруг и +5 HP.',
      ai: { k: 'self', r: 6 },
      fn: (w, u) => {
        if (u.own) return;
        u.eggT = 3;
        w.channel(u, 3, {
          act: 'cast',
          mv: 0,
          inv: 1,
          acc: 0,
          tick: (dt, c) => {
            c.acc += dt;
            if (c.acc > 0.18) {
              c.acc = 0;
              w.fx.burst(u.x, 0.5, u.z, '#ffb35c', 2, { sp: 1, up: 2, g: -0.5 });
            }
          },
          stop: () => {
            u.eggT = 0;
          },
          end: () => {
            if (u.eggT <= 0) return;
            u.eggT = 0;
            w.area({ u, x: u.x, z: u.z, r: 3.4, dmg: 2, stun: 0.6, kb: 3, kind: 'fire', c: '#ff9a3c' });
            w.heal(u, 5);
            w.fx.burst(u.x, 1.2, u.z, '#ffd76a', 18, { sp: 5, up: 3 });
          },
        });
      },
    },
  },
};
