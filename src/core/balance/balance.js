// Базовый баланс игры: то, что правит админ-панель (ник Negibkiy) и что кнопка
// «Сохранить» делает базовым для всех следующих игр. Применяется к HEROES/BLINK
// (hp, скорость, кд/замах/дальность способностей) и к CFG (поле, руны, множители на способность).
// Цифры внутри fn способностей в heroes.js не трогаем: урон/радиус/отброс/скорость/
// длительность правятся множителями на слот (CFG.mul) — world.js применяет их в примитивах.
// ВНИМАНИЕ: этот модуль импортируется из цикла heroes<->world, поэтому HEROES
// здесь нельзя читать на верхнем уровне — только лениво, после загрузки модулей.
import { HEROES, HERO_IDS, BLINK } from '../../content/heroes/index.js';

export const SLOTS = ['A', 'Q', 'E', 'F', 'R'];
export const CFG = {
  arena: { tileHp: 2, shrinkStart: 40, shrinkSpeed: 1, warnDelay: 1.9, ringsAdd: 0, propHp: 3, treeHp: 5, crateHp: 2 },
  runes: { hp: 10, heal: 50, doubleT: 12, first: 35, every: 45 },
  mul: {}, // [heroId][slot] -> {dmg, rad, kb, spd, dur} множители на способность, по умолчанию все 1
};
export const PMUL_KEYS = ['dmg', 'rad', 'kb', 'spd', 'dur'];
const PMUL1 = Object.freeze({ dmg: 1, rad: 1, kb: 1, spd: 1, dur: 1 });
export const pmulFor = (hero, slot) => CFG.mul?.[hero]?.[slot] ?? PMUL1;
export const dmgMulFor = (hero, slot) => pmulFor(hero, slot).dmg;
// Какие множители реально влияют на спелл (по примитивам в его fn): админка показывает только их.
// dmg — наносит урон; rad — радиус/размер (AoE, конус, линия, стена, радиус снаряда);
// kb — есть отброс/притяжение в хитах; spd — есть снаряд, рывок или прыжок (скорость полёта);
// dur — есть зона/стена/канал/задержка AoE, хест или жизнь клона.
export const PMREL = {
  volta: { A: 'dmg,rad,spd', Q: 'dmg,rad,dur', E: 'rad,dur', F: 'dmg,rad', R: 'dmg,rad,kb,dur' },
  bazalt: { A: 'dmg,rad,kb', Q: 'dmg,rad,kb,spd', E: 'dmg,rad,kb', F: 'dmg,rad,spd', R: 'dmg,rad' },
  kvaks: { A: 'dmg,rad', Q: 'dmg,rad,spd', E: 'dmg,rad', F: 'dmg,kb,spd', R: 'dmg,rad,dur' },
  ineya: { A: 'dmg,rad,spd', Q: 'dmg,rad,dur', E: 'dmg,rad', F: 'dmg,rad,spd', R: 'dmg,rad,dur' },
  kitsu: { A: 'dmg,rad,kb', Q: 'dmg,rad,spd', E: 'dmg,rad,spd', F: 'dmg,spd', R: 'dur' },
  babah: { A: 'dmg,rad,kb,spd', Q: 'dmg,rad,kb,dur', E: 'dmg,rad,spd', F: 'dmg,rad,kb,spd', R: 'dmg,rad,kb,dur' },
  noks: { A: 'dmg,rad,spd', Q: 'dmg,rad,spd', E: 'dmg,rad', F: 'spd', R: 'dur' },
  silfa: { A: 'dmg,rad,spd,dur', Q: 'dmg,rad,kb,spd', E: 'dmg,rad,kb,spd', F: 'dmg,rad,kb,dur', R: 'dmg,rad,kb,spd,dur' },
  icarus: { A: 'dmg,rad,spd,dur', Q: 'dmg,rad,spd', E: 'dmg,rad,kb,dur', F: 'dmg,rad,kb,spd', R: 'dmg,rad,kb,dur' },
  eon: { A: 'dmg,rad,spd', Q: 'dmg,rad,spd', E: 'dmg,rad,kb', F: 'spd', R: 'rad,dur' },
  mortis: { A: 'dmg,rad,kb', Q: 'dmg,rad,kb,spd', E: 'rad,dur', F: 'dmg,kb,spd', R: 'dmg,rad' },
  klats: { A: 'dmg,rad,spd', Q: 'dmg,rad', E: '', F: 'dmg,rad,kb', R: 'dmg,rad,dur' },
  nimMasks: { A: 'dmg,rad,spd', Q: 'dmg,rad,kb', E: 'dmg,rad', F: 'dmg,rad,kb,spd,dur', R: 'dmg,rad,dur' },
  oro: { A: 'dmg,rad,spd', Q: 'dmg,rad,kb,dur', E: 'dmg,rad,spd', F: 'dmg,rad,spd', R: 'dmg,rad,dur' },
};
export const pmRelevant = (hero, slot) => (PMREL[hero]?.[slot] || '').split(',').filter(Boolean);
// Базовые (как в коде fn) абсолютные значения параметров главного эффекта спелла:
// админка показывает base×mul и правит абсолют, внутри хранится множитель.
// У прыжков spd — это время полёта в секундах (LEAPDUR), множитель обратный.
export const PMBASE = {
  volta: {
    A: { dmg: 1, rad: 0.3, spd: 17 },
    Q: { dmg: 3, rad: 1.75, dur: 0.5 },
    E: { rad: 3, dur: 5 },
    F: { dmg: 3, rad: 0.9 },
    R: { dmg: 4, rad: 3.1, kb: 3, dur: 1 },
  },
  bazalt: {
    A: { dmg: 2, rad: 2.5, kb: 1.3 },
    Q: { dmg: 3, rad: 0.75, kb: 4.6, spd: 13 },
    E: { dmg: 2, rad: 4.6, kb: 4 },
    F: { dmg: 2, rad: 2.3, spd: 0.55 },
    R: { dmg: 4, rad: 4.6 },
  },
  kvaks: {
    A: { dmg: 2.5, rad: 2.6 },
    Q: { dmg: 3, rad: 0.42, spd: 18 },
    E: { dmg: 3, rad: 3.7 },
    F: { dmg: 2, kb: 5, spd: 15 },
    R: { dmg: 0.5, rad: 3.8, dur: 5 },
  },
  ineya: {
    A: { dmg: 1.5, rad: 0.3, spd: 15 },
    Q: { dmg: 3, rad: 2, dur: 0.5 },
    E: { dmg: 1, rad: 0.9 },
    F: { dmg: 2, rad: 0.7, spd: 12 },
    R: { dmg: 4, rad: 4.2, dur: 0.8 },
  },
  kitsu: {
    A: { dmg: 1.5, rad: 2.3, kb: 0.5 },
    Q: { dmg: 2, rad: 0.75, spd: 15 },
    E: { dmg: 0.5, rad: 0.5, spd: 14 },
    F: { dmg: 1, spd: 22 },
    R: { dur: 7 },
  },
  babah: {
    A: { dmg: 1, rad: 0.2, kb: 0.35, spd: 18 },
    Q: { dmg: 2, rad: 1.5, kb: 2.6, dur: 0.45 },
    E: { dmg: 4, rad: 1.7, spd: 9 },
    F: { dmg: 2, rad: 2.1, kb: 4, spd: 0.55 },
    R: { dmg: 2, rad: 1.55, kb: 1.6, dur: 0.6 },
  },
  noks: { A: { dmg: 1.5, rad: 0.42, spd: 16 }, Q: { dmg: 1, rad: 0.3, spd: 19 }, E: { dmg: 4, rad: 2.7 }, F: { spd: 0.3 }, R: { dur: 5 } },
  silfa: {
    A: { dmg: 1, rad: 0.24, spd: 20, dur: 1.5 },
    Q: { dmg: 4, rad: 0.5, kb: 2.2, spd: 27 },
    E: { dmg: 1, rad: 0.8, kb: 4.2, spd: 15 },
    F: { dmg: 1, rad: 2.9, kb: 4.5, dur: 2.5 },
    R: { dmg: 2, rad: 1.8, kb: 3.4, spd: 18, dur: 1.5 },
  },
  icarus: {
    A: { dmg: 1.5, rad: 0.3, spd: 19, dur: 1.2 },
    Q: { dmg: 1.5, rad: 0.55, spd: 15 },
    E: { dmg: 1, rad: 2.7, kb: 4, dur: 1.5 },
    F: { dmg: 1, rad: 2.2, kb: 2.5, spd: 0.85 },
    R: { dmg: 3, rad: 3.4, kb: 3, dur: 5 },
  },
  eon: {
    A: { dmg: 1, rad: 0.3, spd: 15 },
    Q: { dmg: 3, rad: 0.65, spd: 9 },
    E: { dmg: 1, rad: 3.8, kb: 1 },
    F: { spd: 30 },
    R: { rad: 3.5, dur: 2.2 },
  },
  mortis: {
    A: { dmg: 2, rad: 3, kb: 0.7 },
    Q: { dmg: 1.5, rad: 0.4, kb: 0.8, spd: 8 },
    E: { rad: 2.8, dur: 4 },
    F: { dmg: 2, kb: 3, spd: 16 },
    R: { dmg: 5, rad: 1.25 },
  },
  klats: {
    A: { dmg: 1, rad: 0.28, spd: 11 },
    Q: { dmg: 3, rad: 0.5 },
    E: {},
    F: { dmg: 1, rad: 2.7, kb: 4 },
    R: { dmg: 1, rad: 0.5, dur: 2.4 },
  },
  nimMasks: {
    A: { dmg: 1.8, rad: 0.32, spd: 17 },
    Q: { dmg: 2.5, rad: 2.3, kb: 3.5 },
    E: { dmg: 0.5, rad: 4.2 },
    F: { dmg: 2, rad: 0.95, kb: 1.4, spd: 20, dur: 3 },
    R: { dmg: 2.5, rad: 4.8, dur: 3 },
  },
  oro: {
    A: { dmg: 2, rad: 0.38, spd: 15 },
    Q: { dmg: 5, rad: 2, kb: 1, dur: 1 },
    E: { dmg: 1, rad: 0.5, spd: 13 },
    F: { dmg: 1, rad: 0.45, spd: 17 },
    R: { dmg: 3, rad: 5, dur: 2.2 },
  },
};
export const LEAPDUR = new Set(['bazalt.F', 'noks.F', 'babah.F', 'icarus.F']); // spd у них — секунды полёта прыжка
export const pmBase = (hero, slot, mk) => PMBASE[hero]?.[slot]?.[mk] ?? 1;
// Описание спелла с токенами {dmg}/{rad}/{kb}/{spd}/{dur} (и {dmg*2} — кратно главному значению):
// числа подставляются из текущего баланса, чтобы текст не врал после правок в админке.
export function spellDesc(id, k, mul) {
  const m = mul ?? pmulFor(id, k),
    leap = LEAPDUR.has(id + '.' + k);
  return HEROES[id].kit[k].d.replace(/\{(\w+)(?:\*([\d.]+))?\}/g, (s, key, x) => {
    const b = pmBase(id, k, key);
    let v = key === 'spd' && leap ? b / m.spd : b * (m[key] ?? 1);
    if (x) v *= +x;
    return String(Math.round(v * 100) / 100).replace('.', ',');
  });
}

const clone = o => JSON.parse(JSON.stringify(o));
let _defaults = null;
function snapshot() {
  const heroes = {};
  for (const id of HERO_IDS) {
    const h = HEROES[id],
      e = { hp: h.hp || 54, speed: h.speed || 1, mul: {}, cd: {}, w: {}, rng: {} };
    for (const k of SLOTS) {
      e.mul[k] = { ...pmulFor(id, k) };
      e.cd[k] = h.kit[k].cd;
      e.w[k] = h.kit[k].w ?? 0.12;
      e.rng[k] = h.kit[k].rng ?? 0;
    }
    heroes[id] = e;
  }
  return { heroes, blinkCd: BLINK.cd, arena: { ...CFG.arena }, runes: { ...CFG.runes } };
}
// heroes.js зовёт это в конце своей загрузки — фиксируем исходный баланс до любых правок
export function captureDefaults() {
  if (!_defaults) _defaults = snapshot();
}
export function defaultBalance() {
  captureDefaults();
  return clone(_defaults);
}
export function getBalance() {
  return snapshot();
}

const R = {
  // [мин, макс] для sanity clamp: кривые значения из сети/файла не должны ломать игру
  hp: [1, 1000],
  speed: [0.2, 3],
  dmg: [0, 10],
  rad: [0.1, 5],
  kb: [0, 10],
  spd: [0.1, 5],
  dur: [0.1, 10],
  cd: [0, 120],
  w: [0, 5],
  rng: [0, 40],
  blinkCd: [0, 120],
  tileHp: [1, 10],
  shrinkStart: [0, 600],
  shrinkSpeed: [0.1, 10],
  warnDelay: [0.1, 20],
  ringsAdd: [-5, 8],
  propHp: [1, 100],
  treeHp: [1, 100],
  crateHp: [1, 100],
  runeHp: [1, 1000],
  runeHeal: [0, 1000],
  runeDoubleT: [0, 120],
  runeFirst: [1, 600],
  runeEvery: [1, 600],
};
const cl = (v, [a, b], d) => {
  v = +v;
  return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
};
const ci = (v, r, d) => Math.round(cl(v, r, d));

export function sanitizeBalance(inp) {
  const d = defaultBalance(),
    o = inp && typeof inp === 'object' ? inp : {},
    out = clone(d);
  for (const id of HERO_IDS) {
    const s = o.heroes?.[id];
    if (!s || typeof s !== 'object') continue;
    out.heroes[id].hp = ci(s.hp, R.hp, d.heroes[id].hp);
    out.heroes[id].speed = cl(s.speed, R.speed, d.heroes[id].speed);
    for (const k of SLOTS) {
      const legacyDmg = s.dmg?.[k]; // старый формат {dmg:{A:2}} принимаем как mul.dmg
      for (const mk of PMUL_KEYS)
        out.heroes[id].mul[k][mk] = cl(s.mul?.[k]?.[mk] ?? (mk === 'dmg' ? legacyDmg : undefined), R[mk], d.heroes[id].mul[k][mk]);
      out.heroes[id].cd[k] = cl(s.cd?.[k], R.cd, d.heroes[id].cd[k]);
      out.heroes[id].w[k] = cl(s.w?.[k], R.w, d.heroes[id].w[k]);
      out.heroes[id].rng[k] = cl(s.rng?.[k], R.rng, d.heroes[id].rng[k]);
    }
  }
  out.blinkCd = cl(o.blinkCd, R.blinkCd, d.blinkCd);
  const A = o.arena || {};
  out.arena.tileHp = ci(A.tileHp, R.tileHp, d.arena.tileHp);
  out.arena.shrinkStart = cl(A.shrinkStart, R.shrinkStart, d.arena.shrinkStart);
  out.arena.shrinkSpeed = cl(A.shrinkSpeed, R.shrinkSpeed, d.arena.shrinkSpeed);
  out.arena.warnDelay = cl(A.warnDelay, R.warnDelay, d.arena.warnDelay);
  out.arena.ringsAdd = ci(A.ringsAdd, R.ringsAdd, d.arena.ringsAdd);
  out.arena.propHp = ci(A.propHp, R.propHp, d.arena.propHp);
  out.arena.treeHp = ci(A.treeHp, R.treeHp, d.arena.treeHp);
  out.arena.crateHp = ci(A.crateHp, R.crateHp, d.arena.crateHp);
  const U = o.runes || {};
  out.runes.hp = ci(U.hp, R.runeHp, d.runes.hp);
  out.runes.heal = ci(U.heal, R.runeHeal, d.runes.heal);
  out.runes.doubleT = cl(U.doubleT, R.runeDoubleT, d.runes.doubleT);
  out.runes.first = ci(U.first, R.runeFirst, d.runes.first);
  out.runes.every = ci(U.every, R.runeEvery, d.runes.every);
  return out;
}

// применяет баланс к живым данным; вызывать только до старта раунда (между играми)
export function applyBalance(inp) {
  const b = sanitizeBalance(inp);
  for (const id of HERO_IDS) {
    const h = HEROES[id],
      s = b.heroes[id];
    h.hp = s.hp;
    h.speed = s.speed;
    for (const k of SLOTS) {
      h.kit[k].cd = s.cd[k];
      h.kit[k].w = s.w[k];
      h.kit[k].rng = s.rng[k];
    }
  }
  BLINK.cd = b.blinkCd;
  Object.assign(CFG.arena, b.arena);
  Object.assign(CFG.runes, b.runes);
  CFG.mul = clone(Object.fromEntries(HERO_IDS.map(id => [id, b.heroes[id].mul])));
  return b;
}
