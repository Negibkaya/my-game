/** Герой «muho»: характеристики и способности (детерминированная боевая логика). */
import { shot } from '../ability-helpers.js';

// Мухомор — грибной знахарь. Его состояния: «Яд» (u.toxin: до 3 стаков, чем больше стаков, тем чаще тик; на 3 стаках яд
// перекидывается на здоровых врагов рядом — «заражение») и «Хрупкость» (u.vuln: урон по цели ×1,5, отброс ×1,4 — для всей команды).
export default {
  n: 'Мухомор',
  t: 'Грибной знахарь',
  c: '#ff5d6c',
  c2: '#fff0d8',
  role: 'Дальний бой · яд и споры',
  hard: 2,
  speed: 0.97,
  hp: 42,
  isNew: 1,
  rel: {
    A: 'dmg,rad,spd',
    Q: 'dmg,rad,kb,dur',
    E: 'rad,dur',
    F: 'dmg,rad,kb',
    R: 'dmg,rad,dur',
  },
  base: {
    A: { dmg: 1, rad: 0.34, spd: 15 },
    Q: { dmg: 2, rad: 2.1, kb: 1.4, dur: 0.7 },
    E: { rad: 2.7, dur: 6 },
    F: { dmg: 1, rad: 2, kb: 1.6 },
    R: { dmg: 2, rad: 7.5, dur: 0.9 },
  },
  kit: {
    A: {
      n: 'Споры',
      i: 'spore',
      cd: 0.65,
      w: 0.13,
      act: ['cast', 0.42],
      s: 'shot',
      rng: 8.5,
      d: 'Шарик спор: {dmg} урон и стак «Яда» (до 3). Чем больше стаков, тем чаще яд жалит; на трёх он заражает врагов рядом.',
      ai: { k: 'aim', sp: 15 },
      fn: shot({ look: 'spore', sp: 15, rng: 8.5, dmg: 1, r: 0.34, h: { toxin: 1 } }),
    },
    Q: {
      n: 'Гриб-бомба',
      i: 'shroom',
      cd: 9,
      w: 0.22,
      act: ['throw', 0.55],
      s: 'cast',
      rng: 9,
      pt: 1,
      d: 'Бросаешь гриб: через {dur} с взрыв спор радиусом {rad}: {dmg} урона, отброс и 2 стака «Яда».',
      ai: { k: 'area', delay: 0.7, rng: 8 },
      fn: (w, u, a) => {
        w.fx.lob(u.x, u.z, a.x, a.z, 0.7, 'spore', '#ff5d6c');
        w.area({ u, x: a.x, z: a.z, r: 2.1, delay: 0.7, dmg: 2, kb: 1.4, toxin: 2, kind: 'spore', c: '#ff5d6c' });
      },
    },
    E: {
      n: 'Грибница',
      i: 'mycelium',
      cd: 13,
      w: 0.18,
      act: ['slam', 0.55],
      s: 'cast',
      rng: 7,
      pt: 1,
      d: 'Споровое поле радиусом {rad} на {dur} с: враги внутри замедлены и получают +1 стак «Яда» каждую секунду.',
      ai: { k: 'area', delay: 0.3, rng: 6 },
      fn: (w, u, a) => {
        const seen = new Map();
        w.zone({
          u,
          x: a.x,
          z: a.z,
          r: 2.7,
          t: 6,
          kind: 'spores',
          danger: 1,
          on: (t, dt) => {
            const v = (seen.get(t) ?? 0.2) - dt;
            if (v > 0) return void seen.set(t, v);
            seen.set(t, 1);
            w.hit(u, t, { toxin: 1, slow: [0.8, 0.5], quiet: 1 });
          },
        });
      },
    },
    F: {
      n: 'Грибной скачок',
      i: 'jump',
      cd: 10,
      w: 0.08,
      act: ['leap', 0.45],
      rng: 6.5,
      pt: 1,
      move: 1,
      d: 'Грибной батут подбрасывает тебя в точку. На взлёте и при приземлении — споры радиусом {rad}: {dmg} урон, отброс и «Яд».',
      ai: { k: 'move', gap: 1 },
      fn: (w, u, a) => {
        w.area({ u, x: u.x, z: u.z, r: 2, dmg: 1, kb: 1.6, toxin: 1, kind: 'spore', c: '#ff5d6c' });
        w.leap(u, {
          x: a.x,
          z: a.z,
          h: 3,
          d: 0.55,
          land: () => w.area({ u, x: a.x, z: a.z, r: 2, dmg: 1, kb: 1.6, toxin: 1, kind: 'spore', c: '#ff5d6c' }),
        });
      },
    },
    R: {
      n: 'Эпидемия',
      i: 'plague',
      cd: 38,
      w: 0.6,
      act: ['raise', 0.9],
      s: 'cast',
      rng: 7,
      d: 'Через {dur} с споры накрывают остров в радиусе {rad}: {dmg} урона, 3 стака «Яда» (заражают соседей) и «Хрупкость» на 6 с — урон по цели ×1,5, отброс ×1,4. Бей, пока они мягкие!',
      ai: { k: 'self', r: 6.5 },
      fn: (w, u) => {
        w.area({ u, x: u.x, z: u.z, r: 7.5, delay: 0.9, dmg: 2, toxin: 3, vuln: 6, kind: 'spore', c: '#ff5d6c' });
      },
    },
  },
};
