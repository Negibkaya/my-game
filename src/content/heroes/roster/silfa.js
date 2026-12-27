/** Герой «silfa»: характеристики и способности (детерминированная боевая логика). */
import * as D from '../../../shared/dmath.js';

export default {
  n: 'Сильфа',
  t: 'Стрела ветра',
  c: '#9df0b4',
  c2: '#cfe86a',
  role: 'Дальний бой · скорость',
  hard: 2,
  speed: 1.02,
  hp: 34,
  // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
  rel: {
    A: 'dmg,rad,spd,dur',
    Q: 'dmg,rad,spd',
    E: 'dmg,rad,kb,spd',
    F: 'dmg,rad,kb,dur',
    R: 'dmg,rad,kb,spd,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.24, spd: 20, dur: 1.5 },
    Q: { dmg: 3, rad: 0.5, spd: 27 },
    E: { dmg: 2, rad: 0.8, kb: 4.2, spd: 15 },
    F: { dmg: 1, rad: 2.9, kb: 4.5, dur: 2.5 },
    R: { dmg: 2, rad: 1.8, kb: 3.4, spd: 18, dur: 1.5 },
  },
  kit: {
    A: {
      n: 'Стрела',
      i: 'arrow',
      cd: 0.6,
      w: 0.14,
      act: ['bow', 0.42],
      s: 'bow',
      rng: 11,
      d: '{dmg} урон издалека. Попадание ускоряет тебя на 1,5 с.',
      ai: { k: 'aim', sp: 20 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'arrow',
          sp: 20,
          r: 0.24,
          rng: 11,
          on: (t, p) => {
            w.hit(p.u, t, { dmg: 1 });
            w.haste(u.own || u, 1.22, 1.5);
          },
        }),
    },
    Q: {
      n: 'Натянутая тетива',
      i: 'bigarrow',
      cd: 12,
      w: 0.05,
      act: ['bow', 0.3],
      s: 'bow',
      rng: 16,
      d: 'Стоя на месте, крутись мышью и выбирай цель, пока тянется тетива (до 1,4 с). Выстрел — повторным нажатием или сам. От 2 до {dmg} урона, пробивает всех.',
      ai: { k: 'aim', sp: 26, rng: 13, lead: 0.5 },
      fn: (w, u) => {
        if (u.own) return;
        let held = 0;
        // одна и та же поза на всё натяжение: новый объект act каждый тик перезапускал бы эффект выстрела
        const pose = { n: 'bow', t: 0, w: 0.2, d: 3 };
        const fire = () => {
          delete u.recast.Q;
          if (u.dead) return;
          const a = w.aim(u, u.ax, u.az),
            k = Math.min(1, held / 1.1);
          u.face = D.atan2(a.dx, a.dz);
          u.act = { n: 'bow', t: 0.2, w: 0.2, d: 0.7 };
          w.fx.snd('bow', u.x, u.z);
          w.proj({ u, dx: a.dx, dz: a.dz, look: 'bigarrow', sp: 24 + 6 * k, r: 0.35 + 0.2 * k, rng: 16, pierce: 1, dmg: Math.round(2 + k), h: { kb: 1.4 + 1.4 * k, ab: true } });
          w.push(u, -a.dx, -a.dz, 0.4);
          w.fx.shake(0.1 + 0.2 * k, u.x, u.z);
        };
        w.channel(u, 1.4, {
          act: 'bow',
          mv: 0,
          tick: dt => {
            held += dt;
            const a = w.aim(u, u.ax, u.az);
            u.face = D.atan2(a.dx, a.dz);
            pose.t = 0.19 * Math.min(1, held * 2);
            u.act = pose;
          },
          stop: () => {
            delete u.recast.Q;
          },
          end: fire,
        });
        w.fx.aimLine(u, 1.4);
        u.recast.Q = () => {
          u.channel = null;
          fire();
        };
      },
    },
    E: {
      n: 'Порыв',
      i: 'wind',
      cd: 13,
      w: 0.12,
      act: ['cast', 0.42],
      s: 'wind',
      rng: 7.5,
      d: 'Шквал сметает чужие снаряды и отбрасывает врага.',
      ai: { k: 'aim', sp: 15 },
      fn: (w, u, a) =>
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look: 'gust',
          sp: 15,
          r: 0.8,
          rng: 7.5,
          pierce: 1,
          eat: 1,
          dmg: 2,
          h: { kb: 4.2, ab: true, stun: 0.25 },
        }),
    },
    F: {
      n: 'Вихрь',
      i: 'tornado',
      cd: 13,
      w: 0.06,
      act: ['spin', 0.5],
      s: 'wind',
      rng: 2.9,
      d: 'Отталкивает всех рядом ({dmg} урон) и ускоряет на 40% на 2,5 с.',
      ai: { k: 'self', r: 2.6 },
      fn: (w, u) => {
        w.area({ u, x: u.x, z: u.z, r: 2.9, dmg: 1, kb: 4.5, kind: 'wind' });
        w.haste(u.own || u, 1.4, 2.5);
      },
    },
    R: {
      n: 'Четыре ветра',
      i: 'fourarrows',
      cd: 34,
      w: 0.2,
      act: ['bow', 0.5],
      s: 'bow',
      rng: 11,
      d: 'Четыре взрывных стрелы туда, где курсор. Каждая: {dmg} урона, отброс, трещины.',
      ai: { k: 'aim', sp: 17 },
      fn: (w, u) =>
        w.channel(u, 1.5, {
          act: 'bow',
          mv: 0.45,
          n: 0,
          tick: (dt, c) => {
            if (c.t > c.n * 0.38 && c.n < 4) {
              c.n++;
              const a = w.aim(u, u.ax, u.az);
              u.face = D.atan2(a.dx, a.dz);
              u.act = { n: 'bow', t: 0.2, w: 0.2, d: 0.6 };
              w.fx.snd('bow', u.x, u.z);
              w.proj({
                u,
                dx: a.dx,
                dz: a.dz,
                look: 'bigarrow',
                sp: 18,
                r: 0.35,
                rng: Math.max(3, Math.min(12, a.d)),
                on: () => {},
                end: p => w.area({ u: p.u, x: p.x, z: p.z, r: 1.8, dmg: 2, kb: 3.4, tile: 1, tr: 1, kind: 'wind' }),
              });
            }
          },
        }),
    },
  },
};
