/** Герой «rys»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { shot, toPt } from '../ability-helpers.js';

// Рысь — охотница. Её состояния: «Кровотечение» (u.bleed: 1 урона за каждые 4 м пути цели) и «Добыча» (u.prey: не скрыться,
// кровь течёт в 1,5 раза быстрее). Остров рушится — значит, бежать надо; а бежать больно. Враг мечется между трещинами и кровью.
export default {
  n: 'Рысь',
  t: 'Охотница на крупную дичь',
  c: '#e0a35a',
  c2: '#9fe05a',
  role: 'Дальний бой · ловушки и кровотечение',
  hard: 2,
  speed: 1.04,
  hp: 37,
  isNew: 1,
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,spd',
    E: 'dmg,rad,dur',
    F: 'rad,dur',
    R: 'dmg,rad,kb',
  },
  base: {
    A: { dmg: 1, rad: 0.22, spd: 20 },
    Q: { dmg: 2, rad: 0.38, spd: 20 },
    E: { dmg: 2, rad: 1.1, dur: 25 },
    F: { rad: 1.7, dur: 3.5 },
    R: { dmg: 4, rad: 0.7, kb: 4 },
  },
  kit: {
    A: {
      n: 'Арбалет',
      i: 'crossbow',
      cd: 0.7,
      w: 0.14,
      act: ['shoot', 0.42],
      s: 'shot',
      rng: 10,
      d: 'Болт: {dmg} урон и «Кровотечение» на 2,5 с — цель теряет 1 HP за каждые 4 м пути. Бегущему больно, стоящему — нет.',
      ai: { k: 'aim', sp: 20 },
      fn: shot({ look: 'arrow', sp: 20, rng: 10, dmg: 1, r: 0.22, h: { bleed: 2.5 } }),
    },
    Q: {
      n: 'Гарпун',
      i: 'harpoon',
      cd: 11,
      w: 0.25,
      act: ['throw', 0.6],
      s: 'chain',
      rng: 10,
      d: 'Гарпун на тросе: {dmg} урона, подтягивает цель к тебе, «Кровотечение» на 4 с и «Добыча» на 6 с — не спрятаться, кровь течёт в 1,5 раза быстрее.',
      ai: { k: 'aim', sp: 20 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'harpoon',
          sp: 20,
          r: 0.38,
          rng: 10,
          chain: 1,
          on: (t, p) => {
            const o = p.u;
            if (!w.hit(o, t, { dmg: 2, ab: true, bleed: 4, prey: 6, dx: p.dx, dz: p.dz }) || t.dead) return;
            const dx = o.x - t.x,
              dz = o.z - t.z,
              d = D.hypot(dx, dz) || 1;
            if (d > 2.4) w.dash(t, { dx: dx / d, dz: dz / d, dist: d - 2.2, sp: 16, forced: 1, ghost: 1 });
            w.fx.bolt(o.x, 1, o.z, t.x, 1, t.z, '#c9b28a', 0.06, 0.35);
          },
        }),
    },
    E: {
      n: 'Капкан',
      i: 'trap',
      cd: 13,
      w: 0.18,
      act: ['throw', 0.5],
      s: 'cast',
      rng: 6,
      pt: 1,
      d: 'Прячет капкан (одновременно до двух, живёт {dur} с). Враг наступает: {dmg} урона, обездвиживание на 1,6 с и «Кровотечение» на 5 с. Врагам капкан не виден.',
      ai: { k: 'area', delay: 0.2, rng: 5 },
      fn: (w, u, a) => {
        u.traps = (u.traps || []).filter(z => z.t > 0);
        while (u.traps.length >= 2) u.traps.shift().t = 0.01;
        let arm = 0.8;
        const o = w.zone({
          u,
          x: a.x,
          z: a.z,
          r: 1.1,
          t: 25,
          kind: 'trap',
          on: t => {
            if (arm > 0 || o.sprung) return;
            if (!w.hit(u, t, { dmg: 2, root: 1.6, bleed: 5, ab: true })) return;
            o.sprung = 1;
            o.t = 0.01;
            w.fx.burst(o.x, 0.5, o.z, '#d8c9a8', 14, { sp: 4, up: 3 });
            w.fx.snd('hit', o.x, o.z);
          },
          step: dt => {
            arm -= dt;
          },
        });
        u.traps.push(o);
      },
    },
    F: {
      n: 'Отскок',
      i: 'jump',
      cd: 9,
      w: 0.06,
      act: ['leap', 0.4],
      rng: 5.5,
      pt: 1,
      move: 1,
      d: 'Кувырок в точку. На месте, откуда ушла, остаётся россыпь шипов на {dur} с: враги в ней замедлены и истекают кровью.',
      ai: { k: 'move', near: 1 },
      fn: (w, u, a) => {
        w.zone({
          u,
          x: u.x,
          z: u.z,
          r: 1.7,
          t: 3.5,
          kind: 'thorns',
          on: t => {
            w.hit(u, t, { slow: [0.55, 0.4], bleed: 2.5, quiet: 1 });
          },
        });
        w.leap(u, { x: a.x, z: a.z, h: 1.8, d: 0.42 });
      },
    },
    R: {
      n: 'Выстрел на поражение',
      i: 'crosshair',
      cd: 36,
      w: 0.8,
      act: ['shoot', 1],
      mv: 0,
      s: 'rock',
      rng: 14,
      d: 'После замаха — мощный выстрел через весь остров: {dmg} урона, отброс, «Кровотечение» на 6 с и «Добыча» на 8 с. По уже кровоточащим — ещё +3 урона.',
      ai: { k: 'aim', sp: 60, rng: 12, lead: 0.8 },
      tele: [14, 1],
      fn: (w, u, a) => {
        const bleeding = new Set(w.foes(u).filter(t => t.bleed > 0));
        w.line(u, u.x, u.z, a.dx, a.dz, 14, 0.7, {
          dmg: 4,
          kb: 4,
          bleed: 6,
          prey: 8,
          each: t => {
            if (bleeding.has(t) && !t.dead) w.hit(u, t, { dmg: 3, quiet: 1, ab: true });
          },
        });
        w.fx.beam(u.x, u.z, u.x + a.dx * 14, u.z + a.dz * 14, '#e0a35a', 0.32, 0.3);
        w.fx.shake(0.6, u.x, u.z);
      },
    },
  },
};
