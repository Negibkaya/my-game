/** Герой «atlant»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';
import { toPt } from '../ability-helpers.js';

// Атлант — держатель острова. Его состояния: «Щит» (u.shield — поглощает урон, но не отброс) и «Стойкость» (u.anchor —
// нельзя отбросить, оглушить, усыпить, напугать). Остров он ещё и чинит: arena.mend затягивает трещины и 8 с не даёт плиткам рушиться от ударов.
// общий потолок щита: все источники (удар, таран, стойка, опора, ульта) складываются до него
const SHIELD_MAX = 10;

export default {
  n: 'Атлант',
  t: 'Держатель острова',
  c: '#e0a43c',
  c2: '#8ec5ff',
  role: 'Ближний бой · щиты и опоры',
  hard: 1,
  speed: 0.93,
  hp: 50,
  isNew: 1,
  rel: {
    A: 'dmg,rad,kb',
    Q: 'dmg,kb,spd',
    E: 'dur',
    F: 'dmg,rad,kb',
    R: 'dmg,rad,kb,dur',
  },
  base: {
    A: { dmg: 1, rad: 2.8, kb: 1.1 },
    Q: { dmg: 2, kb: 3.4, spd: 15 },
    E: { dur: 3 },
    F: { dmg: 2, rad: 2.3, kb: 2 },
    R: { dmg: 4, rad: 5.2, kb: 4.5, dur: 3.5 },
  },
  kit: {
    A: {
      n: 'Молот',
      i: 'hammer',
      cd: 0.85,
      w: 0.22,
      act: ['slam', 0.55],
      s: 'swing',
      rng: 2.8,
      d: 'Удар молотом: {dmg} урон и отброс. Каждое попадание даёт +1 к щиту (щиты складываются, максимум 10; держатся 6 с).',
      ai: { k: 'melee' },
      fn: (w, u, a) => {
        const n = w.cone(u, { ...a, rng: 2.8, arc: 1.9, dmg: 1, kb: 1.1 });
        if (n > 0) w.addShield(u, 1, 6, SHIELD_MAX);
      },
    },
    Q: {
      n: 'Таран щитом',
      i: 'dash',
      cd: 9,
      w: 0.15,
      act: ['thrust', 0.4],
      rng: 6,
      pt: 1,
      move: 1,
      d: 'Рывок щитом вперёд: {dmg} урона и сильный отброс всем на пути, за каждого +2 щита. Толкает врага вперёд — к краю острова.',
      ai: { k: 'gap', line: 1 },
      fn: (w, u, a) =>
        w.dash(u, {
          ...toPt(u, a, 15),
          trail: '#e0a43c',
          on: t => {
            if (w.hit(u, t, { dmg: 2, kb: 3.4, ab: true, dx: a.dx, dz: a.dz })) w.addShield(u, 2, 6, SHIELD_MAX);
          },
        }),
    },
    E: {
      n: 'Несокрушимость',
      i: 'shield',
      cd: 14,
      w: 0.1,
      act: ['raise', 0.5],
      s: 'cast',
      d: 'Встаёшь как скала: +8 щита на 6 с и {dur} с «Стойкости» — тебя нельзя отбросить, оглушить, усыпить, напугать или замедлить.',
      ai: { k: 'self', r: 3.4, def: 1 },
      fn: (w, u) => {
        w.addShield(u, 8, 6, SHIELD_MAX);
        u.anchor = Math.max(u.anchor, 3 * (u._pmul?.dur ?? 1));
        w.fx.guard(u.x, u.z, 1.7, '#e0a43c');
      },
    },
    F: {
      n: 'Опора острова',
      i: 'pillar',
      cd: 11,
      w: 0.25,
      act: ['slam', 0.6],
      s: 'rock',
      rng: 5,
      pt: 1,
      d: 'Топаешь: в радиусе 3,2 трещины затягиваются, а плитки 8 с не поддаются ударам (обычный обвал по краю острова — да). Враги в центре: {dmg} урона и отброс. Стоишь рядом — +3 щита.',
      ai: { k: 'area', delay: 0.45, rng: 5 },
      fn: (w, u, a) => {
        w.arena.mend(a.x, a.z, 3.2, 8);
        w.fx.mend(a.x, a.z, 3.2, '#e0a43c');
        w.area({ u, x: a.x, z: a.z, r: 2.3, delay: 0.45, dmg: 2, kb: 2, kind: 'rock', c: '#e0a43c' });
        if (D.hypot(u.x - a.x, u.z - a.z) < 3.4) w.addShield(u, 3, 6, SHIELD_MAX);
      },
    },
    R: {
      n: 'Свод небес',
      i: 'dome',
      cd: 38,
      w: 0.5,
      act: ['slam', 1],
      s: 'rock',
      d: 'Принимаешь остров на плечи на {dur} с: щит до максимума (10), «Стойкость», земля вокруг укрепляется. Врагов в радиусе {rad} тянет к тебе, замедляет и жалит по 1 урона раз в 0,7 с. В конце — удар {dmg} урона с огромным отбросом.',
      ai: { k: 'self', r: 5 },
      fn: (w, u) => {
        w.addShield(u, SHIELD_MAX, 5, SHIELD_MAX);
        u.anchor = Math.max(u.anchor, 3.5 * (u._pmul?.dur ?? 1));
        w.arena.mend(u.x, u.z, 4.5, 8);
        w.fx.mend(u.x, u.z, 4.5, '#e0a43c');
        let q = 0;
        w.zone({
          u,
          x: u.x,
          z: u.z,
          r: 5.2,
          t: 3.5,
          kind: 'dome',
          follow: u,
          danger: 1,
          on: (t, dt) => {
            w.hit(u, t, { slow: [0.75, 0.3], quiet: 1 });
            const dx = u.x - t.x,
              dz = u.z - t.z,
              l = D.hypot(dx, dz) || 1;
            if (l > 1.6) w.push(t, dx / l, dz / l, 2.4 * dt);
          },
          step: dt => {
            q += dt;
            if (q < 0.7) return;
            q = 0;
            for (const t of w.foes(u)) if (!t.falling && t.y < 1.6 && D.hypot(t.x - u.x, t.z - u.z) < 5.4) w.hit(u, t, { dmg: 1, quiet: 1, ab: true });
          },
          end: () => {
            if (u.dead) return;
            w.area({ u, x: u.x, z: u.z, r: 4.4, dmg: 4, kb: 4.5, kind: 'rock', c: '#e0a43c' });
            w.fx.shake(1, u.x, u.z);
          },
        });
        w.channel(u, 3.5, { mv: 0.5 });
      },
    },
  },
};
