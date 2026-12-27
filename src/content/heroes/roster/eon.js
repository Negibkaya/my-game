/** Герой «eon»: характеристики и способности (детерминированная боевая логика). */
import { toPt, shot } from '../ability-helpers.js';

export default {
  n: 'Эон',
  t: 'Хранитель минут',
  c: '#ffc65c',
  c2: '#ffe9b0',
  role: 'Дальний бой · время',
  hard: 3,
  hp: 33,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,spd',
    E: 'dmg,rad,kb',
    F: 'spd',
    R: 'rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.3, spd: 15 },
    Q: { dmg: 3, rad: 0.65, spd: 9 },
    E: { dmg: 1, rad: 3.8, kb: 1 },
    F: { spd: 30 },
    R: { rad: 3.5, dur: 2.2 },
  },
  kit: {
    A: {
      n: 'Тик-так',
      i: 'clock',
      cd: 0.6,
      w: 0.13,
      act: ['shoot', 0.42],
      s: 'tick',
      rng: 8.5,
      d: '{dmg} урон. Каждое попадание сокращает все твои перезарядки на 0,6 с.',
      ai: { k: 'aim', sp: 15 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'orb',
          sp: 15,
          rng: 8.5,
          on: (t, p) => {
            if (w.hit(p.u, t, { dmg: 1 })) for (const k of ['Q', 'E', 'F', 'R', 'B']) (u.own || u).cd[k] -= 0.6;
          },
        }),
    },
    Q: {
      n: 'Сфера парадокса',
      i: 'sphere',
      cd: 10,
      w: 0.2,
      act: ['cast', 0.5],
      s: 'time',
      rng: 9,
      d: 'Медленный шар: {dmg} урона и обездвиживание на 1 с.',
      ai: { k: 'aim', sp: 9 },
      fn: shot({ look: 'big', sp: 9, r: 0.65, rng: 9.5, dmg: 3, h: { root: 1, ab: true } }),
    },
    E: {
      n: 'Секунда тишины',
      i: 'silence',
      cd: 12,
      w: 0.15,
      act: ['cast', 0.5],
      s: 'time',
      rng: 3.8,
      d: 'Все в радиусе {rad} теряют способности на 1,5 с. {dmg} урон.',
      ai: { k: 'self', r: 3.4 },
      fn: (w, u) => w.area({ u, x: u.x, z: u.z, r: 3.8, dmg: 1, sil: 1.5, kb: 1, kind: 'time' }),
    },
    F: {
      n: 'Отмотка',
      i: 'rewind',
      cd: 13,
      w: 0.05,
      act: ['leap', 0.4],
      rng: 6.5,
      pt: 1,
      move: 1,
      s: 'time',
      d: 'Скачок в точку. Возвращает урон, полученный за последние 2,5 с.',
      ai: { k: 'move', hurt: 1 },
      fn: (w, u, a) => {
        let h = 0;
        for (const e of u.hist) if (w.time - e.t < 2.5) h += e.d;
        u.hist = [];
        w.dash(u, { ...toPt(u, a, 30), ghost: 1, trail: '#ffc65c' });
        if (h) w.heal(u, h);
      },
    },
    R: {
      n: 'Стоп-время',
      i: 'hourglass',
      cd: 38,
      w: 0.3,
      act: ['raise', 0.7],
      rng: 7.5,
      pt: 1,
      s: 'time',
      d: 'Купол радиусом {rad} на {dur} с: враги и их снаряды внутри застывают.',
      ai: { k: 'area', delay: 0.35 },
      fn: (w, u, a) =>
        w.zone({
          u,
          x: a.x,
          z: a.z,
          r: 3.5,
          t: 2.2,
          kind: 'chrono',
          freezeProj: 1,
          danger: 1,
          on: t => {
            if (!t.leap && t.invuln <= 0) {
              t.stun = Math.max(t.stun, 0.12);
              t.vx = t.vz = 0;
              t.dash = null;
              w.interrupt(t);
              t.lastBy = u;
              t.lastT = w.time;
              t.chrono = w.time + 0.1;
            }
          },
        }),
    },
  },
};
