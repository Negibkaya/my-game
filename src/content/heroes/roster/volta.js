/** Герой «volta»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { shot } from '../ability-helpers.js';

export default {
  n: 'Вольта',
  t: 'Буревестница',
  c: '#7fd8ff',
  c2: '#ffe27a',
  role: 'Дальний бой · контроль',
  hard: 2,
  hp: 36,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,dur',
    E: '',
    F: 'dmg,rad,kb',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.3, spd: 17 },
    Q: { dmg: 4, rad: 1.85, dur: 0.5 },
    E: {},
    F: { dmg: 2, rad: 2.2, kb: 2 },
    R: { dmg: 1.5, rad: 2.8, dur: 3 },
  },
  kit: {
    A: {
      n: 'Разряд',
      i: 'bolt',
      cd: 0.55,
      w: 0.13,
      act: ['thrust', 0.42],
      s: 'zap',
      rng: 9,
      d: 'Снаряд на {dmg} урон. Вешает «Шок»: следующая способность по цели оглушит её.',
      ai: { k: 'aim', sp: 17 },
      fn: shot({ look: 'spark', sp: 17, rng: 9, dmg: 1, h: { shock: 3 } }),
    },
    Q: {
      n: 'Удар молнии',
      i: 'storm',
      cd: 8,
      w: 0.15,
      act: ['raise', 0.5],
      rng: 9,
      pt: 1,
      d: 'Через {dur} с молния бьёт в точку: {dmg} урона, плитки трескаются.',
      ai: { k: 'area', delay: 0.65 },
      fn: (w, u, a) => w.area({ u, x: a.x, z: a.z, r: 1.85, delay: 0.5, dmg: 4, tile: 1, tr: 1, kind: 'bolt' }),
    },
    E: {
      n: 'Башня Tesla',
      i: 'tesla',
      cd: 14,
      w: 0.15,
      act: ['cast', 0.5],
      s: 'zap',
      rng: 6,
      pt: 1,
      d: 'Ставит катушку (10 HP, 10 с). Раз в 1,4 с микростанит и отталкивает врагов в радиусе 3,2. Урона не наносит. Враг может её сломать.',
      ai: { k: 'area', delay: 0.2, rng: 5 },
      fn: (w, u, a) => {
        if (!u.own) w.spawnTesla(u, a.x, a.z);
      },
    },
    F: {
      n: 'Гнев бури',
      i: 'sunburst',
      cd: 13,
      w: 0.06,
      act: ['leap', 0.4],
      rng: 7,
      pt: 1,
      move: 1,
      s: 'zap',
      d: 'Растворяешься в разряде (неуязвима) и бьёшь в точку: {dmg} урона, «Шок», отброс.',
      ai: { k: 'gap' },
      fn: (w, u, a) => {
        w.area({
          u,
          x: a.x,
          z: a.z,
          r: 2.2,
          delay: 0.55,
          dmg: 2,
          kb: 2,
          shock: 3,
          kind: 'bolt',
          done: () => {
            if (!u.dead) w.teleport(u, a.x, a.z);
            u.hidden = 0;
          },
        });
        u.hidden = 1;
        w.channel(u, 0.5, {
          inv: 1,
          stop: () => {
            u.hidden = 0;
          },
          end: () => {
            u.hidden = 0;
          },
        });
      },
    },
    R: {
      n: 'Шаровая молния',
      i: 'ball',
      cd: 36,
      w: 0.45,
      act: ['raise', 0.7],
      s: 'zap',
      rng: 11,
      d: 'Огромный шар плывёт по прицелу 3 с и жалит всех в радиусе {rad} ({dmg} урон каждые 0,65 с), а в конце взрывается: 3 урона, «Шок», трещины.',
      ai: { k: 'aim', sp: 5, rng: 8 },
      fn: (w, u, a) => {
        let q = 0.25;
        const o = w.zone({
          u,
          x: u.x + a.dx * 1.4,
          z: u.z + a.dz * 1.4,
          r: 2.8,
          t: 3,
          kind: 'ball',
          danger: 1,
          step: dt => {
            o.x += a.dx * 3.6 * dt;
            o.z += a.dz * 3.6 * dt;
            q += dt;
            if (q < 0.65) return;
            q = 0;
            for (const t of w.foes(u))
              if (t.y < 1.6 && !t.falling && D.hypot(t.x - o.x, t.z - o.z) < o.r + 0.2) {
                w.hit(u, t, { dmg: 1.5, quiet: 1 });
                w.fx.bolt(o.x, 1.5, o.z, t.x, 1, t.z, '#9fe8ff', 0.09, 0.22);
                w.fx.snd('zap', t.x, t.z);
              }
          },
          end: () => w.area({ u, x: o.x, z: o.z, r: 3, dmg: 3, kb: 3, shock: 3, tile: 1, tr: 1.8, kind: 'bolt' }),
        });
      },
    },
  },
};
