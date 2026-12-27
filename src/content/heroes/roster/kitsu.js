/** Герой «kitsu»: характеристики и способности (детерминированная боевая логика). */
import { toPt } from '../ability-helpers.js';
import * as D from '../../../shared/dmath.js';

export default {
  n: 'Кицу',
  t: 'Огненная лиса',
  c: '#ff8a2f',
  c2: '#ffe27a',
  role: 'Ближний бой · огненный боец',
  hard: 3,
  speed: 1.07,
  hp: 40,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,kb',
    Q: 'dmg,rad,spd',
    E: 'dmg,dur',
    F: 'dmg,spd',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 2.5, kb: 0.45 },
    Q: { dmg: 2, rad: 0.8, spd: 16 },
    E: { dmg: 1.5, dur: 6 },
    F: { dmg: 2, spd: 22 },
    R: { dmg: 3, rad: 3.2, dur: 7 },
  },
  kit: {
    A: {
      n: 'Пламенный кулак',
      i: 'fist',
      cd: 0.38,
      w: 0.08,
      act: ['punch', 0.32],
      s: 'swing',
      rng: 2.5,
      n4: 1,
      d: '{dmg} урон. Удар по горящему лечит тебя на 0,5 HP и ускоряет.',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        const o = u.own || u;
        const f = w.cone(u, {
          ...a,
          rng: 2.5,
          arc: 1.5,
          dmg: 1,
          kb: 0.45,
          each: t => {
            if (t.burn > 0 || o.ninet > 0) {
              w.heal(o, o.ninet > 0 ? 1 : 0.5);
              w.haste(o, 1.2, 1);
            }
          },
        });
        if (f) w.fx.shake(0.08, u.x, u.z);
      },
    },
    Q: {
      n: 'Огненный серп',
      i: 'crescent',
      cd: 8,
      w: 0.12,
      act: ['slash', 0.42],
      s: 'fire',
      rng: 8,
      d: 'Волна огня: {dmg} урона, поджигает. Горящих сильно замедляет.',
      ai: { k: 'aim', sp: 16 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'crescent',
          sp: 16,
          r: 0.8,
          rng: 8,
          pierce: 1,
          on: (t, p) => {
            const b = t.burn > 0;
            w.hit(p.u, t, { dmg: 2, ab: true, dx: p.dx, dz: p.dz, slow: b ? [0.4, 1.6] : [0.75, 1] });
            t.burn = 3.5;
          },
        }),
    },
    E: {
      n: 'Лисьи огни',
      i: 'foxfire',
      cd: 11,
      w: 0.1,
      act: ['raise', 0.4],
      s: 'fire',
      rng: 6.5,
      d: 'Три огонька кружат вокруг и по очереди сами летят в врагов рядом: по {dmg} урона и поджог.',
      ai: { k: 'self', r: 6 },
      fn: (w, u) => {
        let left = 3,
          q = 0.35;
        const z = w.zone({
          u,
          x: u.x,
          z: u.z,
          r: 1.1,
          t: 6,
          follow: u,
          kind: 'foxfire',
          left: 3,
          step: dt => {
            q -= dt;
            if (q > 0 || !left) return;
            let best = null,
              bd = 6.5;
            for (const t of w.foes(u)) {
              const d = D.hypot(t.x - u.x, t.z - u.z);
              if (d < bd && !t.falling && !(t.invis > 0 && t.reveal <= 0)) {
                bd = d;
                best = t;
              }
            }
            if (!best) return;
            q = 0.45;
            left--;
            z.left = left;
            if (!left) z.t = Math.min(z.t, 0.1);
            w.fx.snd('fire', u.x, u.z);
            w.proj({
              u,
              dx: best.x - u.x,
              dz: best.z - u.z,
              look: 'orb',
              c: '#ff8a2f',
              sp: 13,
              r: 0.32,
              rng: 9,
              homing: 5,
              on: (t, p) => {
                w.hit(p.u, t, { dmg: 1.5, ab: true });
                t.burn = 3.5;
              },
            });
          },
        });
      },
    },
    F: {
      n: 'Лисий рывок',
      i: 'dash',
      cd: 9,
      w: 0.05,
      act: ['leap', 0.3],
      rng: 5.5,
      pt: 1,
      move: 1,
      s: 'fire',
      d: 'Проносится насквозь: {dmg} урона и поджог. Горящих оглушает на 0,8 с и возвращает половину перезарядки.',
      ai: { k: 'gap', line: 1, thru: 1 },
      fn: (w, u, a) =>
        w.dash(u, {
          ...toPt(u, a, 22),
          trail: '#ff8a2f',
          on: t => {
            const b = t.burn > 0;
            w.hit(u, t, { dmg: 2, ab: true, stun: b ? 0.8 : 0 });
            if (b) (u.own || u).cd.F *= 0.5;
            t.burn = 3.5;
          },
        }),
    },
    R: {
      n: 'Девятихвостая',
      i: 'tails',
      cd: 36,
      w: 0.25,
      act: ['raise', 0.6],
      s: 'ult',
      rng: 3.2,
      d: 'Вспышка огня ({dmg} урона) и {dur} с ярости девяти хвостов: +35% скорости, способности перезаряжаются вдвое быстрее, кулаки лечат на 1 HP.',
      ai: { k: 'self', r: 4 },
      fn: (w, u) => {
        if (u.own) return;
        u.ninet = 7 * (u._pmul?.dur ?? 1); // haste() сам умножит длительность на pmul.dur, ninet — вручную
        w.haste(u, 1.35, 7);
        for (const k of ['Q', 'E', 'F']) u.cd[k] = 0;
        w.area({ u, x: u.x, z: u.z, r: 3.2, dmg: 3, kb: 2.5, kind: 'fire', c: '#ff8a2f', each: t => (t.burn = 3.5) });
      },
    },
  },
};
