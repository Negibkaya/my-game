/** Герой «kar»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { rot, toPt } from '../ability-helpers.js';

// Кар — пугало, хозяин ворон. Его состояния: «Страх» (u.fear: герой бежит прочь от источника страха, стик не слушается,
// способности доступны) и «Слепота» (u.blind: каждый каст уходит в сторону). Остров рушится, а испуганный бежит сломя голову —
// загони его к краю или на трещины.
export default {
  n: 'Кар',
  t: 'Пугало, хозяин ворон',
  c: '#ff9a2f',
  c2: '#8a5bd6',
  role: 'Ближний бой · страх и слепота',
  hard: 3,
  hp: 41,
  isNew: 1,
  rel: {
    A: 'dmg,rad,kb',
    Q: 'dmg,rad,spd',
    E: 'rad,dur',
    F: 'dmg,kb,spd',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 2.8, kb: 0.8 },
    Q: { dmg: 1, rad: 0.38, spd: 11 },
    E: { rad: 3.4, dur: 5 },
    F: { dmg: 1, kb: 1.2, spd: 17 },
    R: { dmg: 2, rad: 7, dur: 0.8 },
  },
  kit: {
    A: {
      n: 'Серп',
      i: 'sickle',
      cd: 0.8,
      w: 0.2,
      act: ['slash', 0.5],
      s: 'swing',
      rng: 2.8,
      d: 'Взмах серпом: {dmg} урон и лёгкий отброс. По напуганному врагу — ещё +1: он бежит спиной.',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        const scared = new Set(w.foes(u).filter(t => t.fear > 0));
        w.cone(u, {
          ...a,
          rng: 2.8,
          arc: 2.1,
          dmg: 1,
          kb: 0.8,
          each: t => {
            if (scared.has(t) && !t.dead) w.hit(u, t, { dmg: 1, quiet: 1 });
          },
        });
      },
    },
    Q: {
      n: 'Стая ворон',
      i: 'crow',
      cd: 10,
      w: 0.2,
      act: ['raise', 0.55],
      s: 'cast',
      rng: 10,
      d: 'Четыре ворона наводятся на врагов: по {dmg} урону и «Слепота» на 2 с — атаки и способности слепого летят мимо цели.',
      ai: { k: 'aim', sp: 11, rng: 8 },
      fn: (w, u, a) => {
        for (const s of [-1.5, -0.5, 0.5, 1.5]) {
          const r = rot(a.dx, a.dz, s * 0.17);
          w.proj({ u, dx: r.dx, dz: r.dz, look: 'crow', sp: 11, r: 0.38, rng: 10, homing: 1.8, y: 1, dmg: 1, h: { blind: 2, ab: true } });
        }
      },
    },
    E: {
      n: 'Пугало',
      i: 'scarecrow',
      cd: 14,
      w: 0.2,
      act: ['slam', 0.55],
      s: 'rock',
      rng: 6,
      pt: 1,
      d: 'Втыкаешь пугало на {dur} с. Каждый враг в радиусе {rad} в ужасе бежит от него прочь: стик не слушается, но способности доступны. Поставь так, чтобы бежать пришлось к краю.',
      ai: { k: 'area', delay: 0.3, rng: 6 },
      fn: (w, u, a) => {
        const o = w.zone({
          u,
          x: a.x,
          z: a.z,
          r: 3.4,
          t: 5,
          kind: 'scarecrow',
          danger: 1,
          on: t => {
            w.hit(u, t, { fear: 0.55, fx: o.x, fz: o.z, quiet: 1 });
          },
        });
      },
    },
    F: {
      n: 'Воронья туча',
      i: 'wind',
      cd: 10,
      w: 0.08,
      act: ['leap', 0.4],
      rng: 7,
      pt: 1,
      move: 1,
      d: 'Рассыпаешься вороньей тучей и пролетаешь сквозь врагов: {dmg} урон, отброс и «Страх» на 1,1 с — они бегут от тебя.',
      ai: { k: 'gap', line: 1, thru: 1 },
      fn: (w, u, a) =>
        w.dash(u, {
          ...toPt(u, a, 17),
          ghost: 1,
          trail: '#8a5bd6',
          on: t => {
            w.hit(u, t, { dmg: 1, kb: 1.2, fear: 1.1, ab: true, dx: a.dx, dz: a.dz });
          },
        }),
    },
    R: {
      n: 'Жатва ужаса',
      i: 'terror',
      cd: 36,
      w: 0.6,
      act: ['raise', 1],
      s: 'cast',
      rng: 6,
      d: 'Через {dur} с вороньё накрывает остров: всех врагов в радиусе {rad} — {dmg} урона, «Страх» на 3 с (бегут прочь от тебя) и «Слепота» на 4 с. Земля вокруг идёт трещинами.',
      ai: { k: 'self', r: 5.6 },
      fn: (w, u) => {
        const x = u.x,
          z = u.z;
        w.area({
          u,
          x,
          z,
          r: 7,
          delay: 0.8,
          dmg: 2,
          fear: 3,
          blind: 4,
          kind: 'void',
          c: '#8a5bd6',
          done: () => {
            w.arena.damage(x, z, 4.8, 1);
            w.fx.shake(0.8, x, z);
          },
        });
        w.delay(0.1, () => {
          for (let i = 0; i < 6; i++) {
            const g = i * 1.0472 + w.rnd() * 0.6;
            w.fx.burst(x + D.sin(g) * 3, 1.5, z + D.cos(g) * 3, '#3b2a4a', 5, { sp: 2, up: 2 });
          }
        });
      },
    },
  },
};
