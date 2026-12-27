// Баланс игры: код — единственный источник правды (дефолты при старте). Админ-панель
// правит живой баланс сеанса до перезапуска; постоянного сохранения кнопкой «Сохранить» больше нет —
// правки уезжают в код через экспорт .txt (balanceToText/balanceFromText ниже).
// Применяется к HEROES/BLINK (hp, скорость, кд/замах/дальность) и к CFG (поле, руны, множители на слот).
// Цифры внутри fn способностей не трогаем из админки: урон/радиус/отброс/скорость/
// длительность правятся множителями на слот (CFG.mul) — world.js применяет их в примитивах.
// ВНИМАНИЕ: этот модуль импортируется из цикла heroes<->world, поэтому HEROES
// здесь нельзя читать на верхнем уровне — только лениво, после загрузки модулей.
import { HEROES, HERO_IDS, BLINK } from '../../content/heroes/index.js';
import { SPEED } from '../world/constants.js';

export const SLOTS = ['A', 'Q', 'E', 'F', 'R'];
export const CFG = {
  arena: { tileHp: 2, shrinkStart: 30, shrinkSpeed: 1.1, warnDelay: 1.9, ringsAdd: 1, propHp: 3, treeHp: 5, crateHp: 2 },
  runes: { hp: 10, heal: 50, doubleT: 12, first: 35, every: 45 },
  mul: {}, // [heroId][slot] -> {dmg, rad, kb, spd, dur} множители на способность, по умолчанию все 1
};
export const PMUL_KEYS = ['dmg', 'rad', 'kb', 'spd', 'dur'];
const PMUL1 = Object.freeze({ dmg: 1, rad: 1, kb: 1, spd: 1, dur: 1 });
export const pmulFor = (hero, slot) => CFG.mul?.[hero]?.[slot] ?? PMUL1;
export const dmgMulFor = (hero, slot) => pmulFor(hero, slot).dmg;
// Какие множители реально влияют на спелл (hero.rel) и базовые значения (hero.base) лежат в файле героя.
// rel: dmg — урон; rad — радиус/размер (AoE, конус, линия, стена, радиус снаряда); kb — отброс/притяжение;
// spd — снаряд, рывок или прыжок (скорость полёта); dur — зона/стена/канал/задержка AoE, хест или жизнь клона.
// Админка показывает только множители из rel, а значения — как base×mul (внутри хранится множитель).
// У прыжков spd — это время полёта в секундах (LEAPDUR), множитель обратный.
export const pmRelevant = (hero, slot) => (HEROES[hero]?.rel[slot] || '').split(',').filter(Boolean);
export const LEAPDUR = new Set(['bazalt.F', 'noks.F', 'babah.F', 'icarus.F']); // spd у них — секунды полёта прыжка
export const pmBase = (hero, slot, mk) => HEROES[hero]?.base[slot]?.[mk] ?? 1;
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

// Экспорт/импорт баланса текстом: файл отдают агенту, он переносит значения в код; код — источник правды.
export function balanceToText(balIn) {
  const B = sanitizeBalance(balIn),
    num = v => +(+v).toFixed(3),
    kv = o => Object.keys(o).map(k => `${k}=${num(o[k])}`).join(' ');
  const lines = [
    '# Баланс «Обвал»: отдай этот файл агенту — он перенесёт значения в код.',
    '# cd обычной атаки (A) уже с учётом общего темпа (0,65 + 1,3×кд, потолок 1,48 с); в файлах героев значение до умножения.',
    '# dmg/rad/kb/spd/dur — абсолютные значения; spd прыжков — секунды полёта, не скорость.',
    '',
    `[blink] cd=${num(B.blinkCd)}`,
    '',
    '[arena]',
    kv(B.arena),
    '',
    '[runes]',
    kv(B.runes),
    '',
  ];
  for (const id of HERO_IDS) {
    const s = B.heroes[id];
    lines.push(`[${id}] hp=${num(s.hp)} speed=${num(SPEED * s.speed)}`);
    for (const k of SLOTS) {
      const p = [`${k} cd=${num(s.cd[k])} w=${num(s.w[k])}`];
      if (HEROES[id].kit[k].pt) p.push(`rng=${num(s.rng[k])}`);
      for (const mk of pmRelevant(id, k)) {
        const bs = pmBase(id, k, mk),
          leap = mk === 'spd' && LEAPDUR.has(id + '.' + k);
        p.push(`${mk}=${num(leap ? bs / s.mul[k][mk] : bs * s.mul[k][mk])}`);
      }
      lines.push(p.join(' '));
    }
    lines.push('');
  }
  return lines.join('\n');
}
export function balanceFromText(text) {
  const o = { heroes: {} };
  let sec = null,
    hero = null;
  const kv = line => Object.fromEntries([...line.matchAll(/(\w+)=(-?[\d.]+)/g)].map(m => [m[1], +m[2]]));
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const head = line.match(/^\[(\w+)\]/);
    if (head) {
      sec = head[1];
      hero = null;
      if (!['blink', 'arena', 'runes'].includes(sec)) {
        hero = o.heroes[sec] ??= { mul: {}, cd: {}, w: {}, rng: {} };
        const v = kv(line.slice(head[0].length));
        if (v.hp != null) hero.hp = v.hp;
        if (v.speed != null) hero.speed = v.speed / SPEED;
        continue;
      }
      // у blink/arena/runes значения могут стоять на той же строке, что и заголовок — обрабатываем ниже
    }
    const v = kv(line);
    if (sec === 'blink') o.blinkCd = v.cd;
    else if (sec === 'arena' || sec === 'runes') o[sec] = { ...o[sec], ...v };
    else if (hero) {
      if (v.hp != null || v.speed != null) {
        if (v.hp != null) hero.hp = v.hp;
        if (v.speed != null) hero.speed = v.speed / SPEED;
        continue;
      }
      const k = line[0];
      if (!SLOTS.includes(k)) continue;
      hero.cd[k] = v.cd;
      hero.w[k] = v.w;
      if (v.rng != null) hero.rng[k] = v.rng;
      for (const mk of ['dmg', 'rad', 'kb', 'spd', 'dur']) {
        if (v[mk] == null) continue;
        const bs = pmBase(sec, k, mk),
          leap = mk === 'spd' && LEAPDUR.has(sec + '.' + k);
        (hero.mul[k] ??= {})[mk] = leap ? bs / v[mk] : v[mk] / bs;
      }
    }
  }
  return sanitizeBalance(o);
}
