// Нимба, версия «Лики». Это боевая логика: только dmath и rnd мира (иначе разойдётся онлайн).
import * as D from '../dmath.js';

export const NIM_NAME = 'Нимба';
const hyp = D.hypot;
const rot = (dx, dz, a) => ({ dx: dx * D.cos(a) + dz * D.sin(a), dz: dz * D.cos(a) - dx * D.sin(a) });

// ==================== ЛИКИ: четыре эмоции меняют атаку, есть сон, обмен местами и путаница ====================
export const MOODS = [{ k: 'calm', n: 'Покой', f: '| |', c: '#c98bff' }, { k: 'joy', n: 'Радость', f: '^ ^', c: '#ff9ad8' }, { k: 'fury', n: 'Гнев', f: '\\ /', c: '#ff5d8f' }, { k: 'dream', n: 'Сон', f: '– –', c: '#8fb4ff' }];
const kitMasks = {
  A: { n: 'Шёпот лика', i: 'nface', cd: .65, w: .13, act: ['nWhisper', .42], s: 'shot', rng: 9, d: 'Зависит от лица. Покой: пробивает, {dmg} урона. Радость: лечит на попадании. Гнев: два коротких выстрела. Сон: медленный шар, замедляет.', ai: { k: 'aim', sp: 15, rng: 7 },
    fn: (w, u, a) => {
      const m = u.mood | 0, c = MOODS[m].c, look = 'nimmask' + m;
      if (m === 0) w.proj({ u, dx: a.dx, dz: a.dz, look, c, sp: 17, r: .32, rng: 9.5, pierce: 1, dmg: 1.8 });
      else if (m === 1) w.proj({ u, dx: a.dx, dz: a.dz, look, c, sp: 15, r: .34, rng: 8.5, on: (t, p) => { if (w.hit(p.u, t, { dmg: 1.5, dmgMul: p.dmgMul })) w.heal(u, 1.5); } });
      else if (m === 2) for (const s of [-.11, .11]) w.proj({ u, ...rot(a.dx, a.dz, s), look, c, sp: 20, r: .26, rng: 6, dmg: 1.3, h: { kb: .5 } });
      else w.proj({ u, dx: a.dx, dz: a.dz, look, c, sp: 9, r: .6, rng: 7.5, dmg: 1.6, h: { slow: [.65, 1.5] } });
    } },
  Q: { lg: 2, n: 'Смена лица', i: 'ncycle', cd: 2, w: .06, act: ['nMask', .5], s: 'cast', rng: 2.4, d: 'Следующая эмоция по кругу и импульс: Радость — скорость и лечение, Гнев — {dmg} урона, Сон — замедление, Покой — отброс.', ai: { k: 'self', r: 2.3 },
    fn: (w, u) => {
      const m = u.mood = ((u.mood | 0) + 1) % 4, base = { u, x: u.x, z: u.z, boomFx: false, kind: 'nimpulse' };
      if (m === 0) w.area({ ...base, r: 2.3, dmg: .5, kb: 3.5 });
      else if (m === 1) { w.haste(u, 1.35, 2); w.heal(u, 2); }
      else if (m === 2) w.area({ ...base, r: 2.3, dmg: 2.5, kb: 1 });
      else w.area({ ...base, r: 2.7, dmg: .5, slow: [.5, 1.6] });
      w.fx.nimMood(u, m);
    } },
  E: { lg: 3, n: 'Колыбельная', i: 'nlull', cd: 9, w: .22, act: ['nLull', .7], s: 'slurp', rng: 4.2, d: 'Усыпляет врагов перед собой. Любой урон будит, но будящий удар бьёт вдвое сильнее. В лике Сна — дальше и дольше.', ai: { k: 'aim', sp: 60, rng: 3.6 },
    fn: (w, u, a) => {
      const big = (u.mood | 0) === 3, pm = u._pmul, rng = (big ? 5 : 4.2) * (pm?.rad ?? 1), arc = big ? 2.1 : 1.5, f = D.atan2(a.dx, a.dz);
      for (const t of w.foes(u)) { const dx = t.x - u.x, dz = t.z - u.z, d = hyp(dx, dz); if (t.y > 1.5 || d > rng + t.r) continue; let an = Math.abs(D.atan2(dx, dz) - f); if (an > Math.PI) an = Math.PI * 2 - an; if (an < arc / 2 + .2 || d < .9) w.hit(u, t, { dmg: .5, ab: true, sleep: big ? 2.8 : 2.1 }); }
      w.fx.nimLullaby(u, f, rng, arc);
    } },
  F: { n: 'Зеркальный обмен', i: 'nswap', cd: 9, w: .15, act: ['nSwap', .5], s: 'blink', rng: 9, move: 1, d: 'Мысль летит вперёд: первый задетый враг меняется с тобой местами и получает {dmg} урона (в Гневе больше). Стой над пропастью — и он окажется там.', ai: { k: 'aim', sp: 18 },
    fn: (w, u, a) => { const fury = (u.mood | 0) === 2; w.proj({ u, dx: a.dx, dz: a.dz, look: 'nimthought', sp: 18, r: .45, rng: 9, on: (t, p) => {
      const o = p.u; if (!w.hit(o, t, { dmg: fury ? 3.5 : 1.5, dmgMul: p.dmgMul, ab: true, stun: .15 }) || t.dead || o.dead) return;
      const ax = o.x, az = o.z, bx = t.x, bz = t.z; w.interrupt(t); t.dash = t.leap = o.dash = o.leap = null; t.y = o.y = 0;
      o.x = bx; o.z = bz; t.x = ax; t.z = az; o.vx = o.vz = t.vx = t.vz = o.mvx = o.mvz = t.mvx = t.mvz = 0; o.coy = t.coy = 0; o.falling = false; w.fx.nimSwap(ax, az, bx, bz);
    } }); } },
  R: { lg: 3, n: 'Маскарад', i: 'nmask', cd: 19, w: .3, act: ['nMasq', .8], s: 'shadow', rng: 4.8, d: 'Все вокруг надевают чужие лица: 3 с управление движением перевёрнуто, {dmg} урона. На тающем острове это приговор.', ai: { k: 'self', r: 4.2 },
    fn: (w, u) => { w.area({ u, x: u.x, z: u.z, r: 4.8, dmg: 2.5, confuse: 3, kind: 'nimmasq', boomFx: false }); w.fx.nimMasquerade(u.x, u.z, 4.8 * (u._pmul?.rad ?? 1)); } },
};

const base = { group: 'nimba', speed: 1, hover: .55, hard: 3 };
export const NIM_HEROES = {
  nimMasks: { ...base, n: 'Нимба II', full: NIM_NAME, t: 'Лики', c: '#ff9ad8', c2: '#efe0d8', role: 'Средняя дистанция · трюки', kit: kitMasks, concept: 'Четыре эмоции на «лице» меняют атаку. Сон, обмен местами с врагом и перевёрнутое управление.', seq: ['A', 'Q', 'A', 'E', 'A', 'Q', 'A', 'F', 'Q', 'A', 'R'] },
};
