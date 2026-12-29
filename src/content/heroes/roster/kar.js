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
    R: { dmg: 1, rad: 2.6, dur: 5 },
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
      n: 'Воронья стая',
      i: 'terror',
      cd: 36,
      w: 0.45,
      act: ['raise', 0.7],
      s: 'cast',
      d: 'Рассыпаешься стаей ворон на {dur} с: ты неуязвим, свободно летаешь и не падаешь в пропасть. Стая клюёт врагов в радиусе {rad}: {dmg} урона раз в 0,8 с, и каждый такой клевок лечит тебя на 1 HP. Атаковать и применять способности в этом облике нельзя; если облик кончится над пропастью — упадёшь.',
      ai: { k: 'self', r: 3 },
      fn: (w, u) => {
        const pm = u._pmul,
          dur = 5 * (pm?.dur ?? 1),
          r = 2.6 * (pm?.rad ?? 1),
          dmgMul = u._dmgMul;
        let q = 0.45;
        u.flock = dur;
        u.fear = u.root = u.stun = u.sleep = 0;
        u.vx = u.vz = 0;
        const stop = () => {
          u.flock = 0;
        };
        w.channel(u, 5, {
          mv: 1.3,
          inv: 1,
          tick: dt => {
            q += dt;
            if (q < 0.8) return;
            q -= 0.8;
            let bit = false;
            for (const t of w.foes(u)) if (!t.falling && t.y < 1.6 && D.hypot(t.x - u.x, t.z - u.z) < r + t.r) if (w.hit(u, t, { dmg: 1, dmgMul, ab: true, quiet: 1 })) bit = true;
            if (bit) w.heal(u, 1);
          },
          end: stop,
          stop,
        });
      },
    },
  },
};
