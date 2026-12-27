// Нимба, версия «Лики». Это боевая логика: только dmath и rnd мира (иначе разойдётся онлайн).
import * as D from '../../../shared/dmath.js';

export const NIM_NAME = 'Нимба';
const hyp = D.hypot;
const rot = (dx, dz, a) => ({ dx: dx * D.cos(a) + dz * D.sin(a), dz: dz * D.cos(a) - dx * D.sin(a) });

// ==================== ЛИКИ: четыре эмоции меняют атаку, есть сон, обмен местами и путаница ====================
export const MOODS = [
  { k: 'calm', n: 'Покой', f: '| |', c: '#c98bff' },
  { k: 'joy', n: 'Радость', f: '^ ^', c: '#ff9ad8' },
  { k: 'fury', n: 'Гнев', f: '\\ /', c: '#ff5d8f' },
  { k: 'dream', n: 'Сон', f: '– –', c: '#8fb4ff' },
];
const kitMasks = {
  A: {
    n: 'Шёпот лика',
    i: 'nface',
    cd: 0.65,
    w: 0.13,
    act: ['nWhisper', 0.42],
    s: 'shot',
    rng: 9,
    d: 'Зависит от лица. Покой: пробивает, {dmg} урона. Радость: лечит на попадании. Гнев: два коротких выстрела по {dmg} урона каждый. Сон: медленный шар, замедляет.',
    ai: { k: 'aim', sp: 15, rng: 7 },
    fn: (w, u, a) => {
      const m = u.mood | 0,
        c = MOODS[m].c,
        look = 'nimmask' + m;
      if (m === 0) w.proj({ u, dx: a.dx, dz: a.dz, look, c, sp: 17, r: 0.32, rng: 9.5, pierce: 1, dmg: 1 });
      else if (m === 1)
        w.proj({
          u,
          dx: a.dx,
          dz: a.dz,
          look,
          c,
          sp: 15,
          r: 0.34,
          rng: 8.5,
          on: (t, p) => {
            if (w.hit(p.u, t, { dmg: 1, dmgMul: p.dmgMul })) w.heal(u, 1);
          },
        });
      else if (m === 2) {
        for (const s of [-0.11, 0.11])
          w.proj({
            u,
            ...rot(a.dx, a.dz, s),
            look,
            c,
            sp: 20,
            r: 0.26,
            rng: 6.5,
            on: (t, p) => {
              w.hit(p.u, t, { dmg: 1, kb: 1.1, dx: p.dx, dz: p.dz, dmgMul: p.dmgMul });
            },
          });
      } else w.proj({ u, dx: a.dx, dz: a.dz, look, c, sp: 9, r: 0.6, rng: 7.5, dmg: 1, h: { slow: [0.65, 1.5] } });
    },
  },
  Q: {
    lg: 2,
    n: 'Смена лица',
    i: 'ncycle',
    cd: 8,
    w: 0.06,
    act: ['nMask', 0.5],
    s: 'cast',
    rng: 2.4,
    d: 'Следующая эмоция по кругу и импульс: Радость — скорость и лечение, Гнев — {dmg} урона, Сон — замедление, Покой — отброс.',
    ai: { k: 'self', r: 2.3 },
    fn: (w, u) => {
      const m = (u.mood = ((u.mood | 0) + 1) % 4),
        base = { u, x: u.x, z: u.z, boomFx: false, kind: 'nimpulse' };
      if (m === 0) w.area({ ...base, r: 2.3, dmg: 0.5, kb: 3.5 });
      else if (m === 1) {
        w.haste(u, 1.35, 2);
        w.heal(u, 2);
      } else if (m === 2) w.area({ ...base, r: 2.4, dmg: 3, kb: 1 });
      else w.area({ ...base, r: 2.7, dmg: 0.5, slow: [0.5, 1.6] });
      w.fx.nimMood(u, m);
    },
  },
  E: {
    lg: 3,
    n: 'Колыбельная',
    i: 'nlull',
    cd: 13,
    w: 0.22,
    act: ['nLull', 0.7],
    s: 'slurp',
    rng: 4.2,
    d: 'Усыпляет врагов перед собой. Любой урон будит, но будящий удар бьёт вдвое сильнее. В лике Сна — дальше и дольше.',
    ai: { k: 'aim', sp: 60, rng: 3.6 },
    fn: (w, u, a) => {
      const big = (u.mood | 0) === 3,
        pm = u._pmul,
        rng = (big ? 5 : 4.2) * (pm?.rad ?? 1),
        arc = big ? 2.1 : 1.5,
        f = D.atan2(a.dx, a.dz);
      for (const t of w.foes(u)) {
        const dx = t.x - u.x,
          dz = t.z - u.z,
          d = hyp(dx, dz);
        if (t.y > 1.5 || d > rng + t.r) continue;
        let an = Math.abs(D.atan2(dx, dz) - f);
        if (an > Math.PI) an = Math.PI * 2 - an;
        if (an < arc / 2 + 0.2 || d < 0.9) w.hit(u, t, { dmg: 2, ab: true, sleep: big ? 2.8 : 2.1 });
      }
      w.fx.nimLullaby(u, f, rng, arc);
    },
  },
  F: {
    n: 'Теневой шаг',
    i: 'nfeint',
    cd: 12,
    w: 0.15,
    act: ['nFeint', 0.5],
    s: 'blink',
    rng: 5,
    pt: 1,
    move: 1,
    d: 'Рывок по прицелу; в точке старта остаётся теневая маска на {dur} с. Первый коснувшийся враг ломает её по лику в момент каста: Покой — {dmg} урона и отброс {kb}, Радость — лечит тебя, Гнев — сильный урон, Сон — замедление.',
    ai: { k: 'move' },
    fn: (w, u, a) => {
      const m = u.mood | 0,
        sx = u.x,
        sz = u.z;
      let done = false;
      const z = w.zone({
        u,
        x: sx,
        z: sz,
        r: 0.95,
        t: 3,
        kind: 'nimtrap',
        moodTrap: m,
        on: () => {
          if (done || u.dead) return;
          done = true;
          z.t = 0;
          const base = { u, x: sx, z: sz, r: z.r, boomFx: false, kind: 'nimpulse' };
          if (m === 0) w.area({ ...base, dmg: 3, kb: 1.4 });
          else if (m === 1) {
            const n = w.foes(u).filter(t => !t.dead && t.y < 1.6 && hyp(t.x - sx, t.z - sz) < z.r + 0.7).length;
            w.area({ ...base, dmg: 0.5 });
            if (n) w.heal(u, 2.5);
          } else if (m === 2) w.area({ ...base, dmg: 5, kb: 2.2 });
          else w.area({ ...base, dmg: 1, slow: [0.55, 1.6] });
          w.fx.nimBurst(sx, 0.9, sz, MOODS[m].c, 18, 3.4, 0.13, 0.5);
        },
      });
      w.dash(u, { dx: a.dx, dz: a.dz, dist: a.d, sp: 20, ghost: 1, trail: MOODS[m].c });
    },
  },
  R: {
    lg: 3,
    n: 'Маскарад',
    i: 'nmask',
    cd: 36,
    w: 0.3,
    act: ['nMasq', 0.8],
    s: 'shadow',
    rng: 4.8,
    d: 'Все вокруг надевают чужие лица: {dur} с управление движением перевёрнуто, {dmg} урона. На тающем острове это приговор.',
    ai: { k: 'self', r: 4.2 },
    fn: (w, u) => {
      w.area({ u, x: u.x, z: u.z, r: 4.8, dmg: 4, confuse: 3 * (u._pmul?.dur ?? 1), kind: 'nimmasq', boomFx: false });
      w.fx.nimMasquerade(u.x, u.z, 4.8 * (u._pmul?.rad ?? 1));
    },
  },
};

const base = { group: 'nimba', speed: 1, hover: 0.55, hard: 3 };
export const NIM_HEROES = {
  nimMasks: {
    ...base,
    n: 'Нимба',
    isNew: 1,
    t: 'Лики',
    c: '#ff9ad8',
    c2: '#efe0d8',
    role: 'Средняя дистанция · трюки',
    hp: 38,
    // для админки и описаний: какие множители влияют на слот и базовые значения, совпадающие с fn
    rel: {
      A: 'dmg,rad,spd',
      Q: 'dmg,rad,kb',
      E: 'dmg,rad',
      F: 'dmg,rad,kb,spd,dur',
      R: 'dmg,rad,dur',
    },
    base: {
      A: { dmg: 1, rad: 0.32, spd: 17 },
      Q: { dmg: 3, rad: 2.4, kb: 3.5 },
      E: { dmg: 2, rad: 4.2 },
      F: { dmg: 3, rad: 0.95, kb: 1.4, spd: 20, dur: 3 },
      R: { dmg: 4, rad: 4.8, dur: 3 },
    },
    kit: kitMasks,
    seq: ['A', 'Q', 'A', 'E', 'A', 'Q', 'A', 'F', 'Q', 'A', 'R'],
  },
};
