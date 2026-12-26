// Правила матча: раунды, очки, спавн.
import * as D from '../../shared/dmath.js';
import { Arena } from '../arena/arena.js';
import { World } from '../world/world.js';
import { Bot } from '../ai/bot.js';
import { HEROES, HERO_IDS } from '../../content/heroes/index.js';
import { CFG } from '../balance/balance.js';
import { splitIslands, buildMap } from '../maps/layout.js';
import { LOOT, isTree } from '../world/loot.js';
export const BOT_NAMES = [
  'Гроза района',
  'Мармелад',
  'Тётя Зина',
  'Кирпич',
  'Шпрот',
  'Барсук',
  'Капитан Штиль',
  'Пельмень',
  'Лунатик',
  'Сквозняк',
];
export function ringsFor(n) {
  return Math.max(4, Math.min(18, 9 + n + CFG.arena.ringsAdd));
} // база +2 круга к прежним 7+n
// сидированный ГСЧ (mulberry32): одинаковый сид + одинаковые инпуты = одинаковая симуляция на всех клиентах (lockstep)
export function rngFromSeed(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ящики, деревья и прочий декор: количество и места случайные (из сида раунда); деревья растут кучками по 2–3
function placeProps(w, kinds, rnd) {
  const { arena } = w,
    trees = kinds.filter(isTree),
    decor = kinds.filter(k => !isTree(k)),
    int = (a, b) => a + Math.floor(rnd() * (b - a + 1)),
    any = list => list[Math.floor(rnd() * list.length)],
    withHp = (kind, hp, extra) => ({ kind, hp, max: hp, ...extra });
  // свободная плитка в радиусе rMax (центр свободен под руну), не на особом гексе карты и не вплотную к прочим пропсам
  const spot = (rMax, gap) => {
    for (let g = 0; g < 40; g++) {
      const a = rnd() * 6.28,
        d = Math.sqrt(10 + rnd() * (rMax * rMax - 10)),
        t = arena.tileAt(D.sin(a) * d, D.cos(a) * d);
      if (!t || t.state !== 'solid' || t.hz) continue;
      if (w.units.some(u => D.hypot(u.x - t.x, u.z - t.z) < 2.5)) continue;
      if (w.props.some(p => D.hypot(p.x - t.x, p.z - t.z) < gap)) continue;
      return t;
    }
    return null;
  };
  // ящики ставим первыми и ближе к середине, чтобы не обвалились раньше времени
  for (let n = int(...LOOT.crates); n > 0; n--) {
    const t = spot(arena.rings - 1.5, 2.7);
    if (!t) break;
    w.props.push({ x: t.x, z: t.z, r: 0.55, ...withHp('crate', CFG.arena.crateHp, { crate: 1 }) });
  }
  // деревья — кучками: центр и соседние плитки вокруг него
  for (let left = int(...LOOT.trees), g = 0; left > 0 && g++ < 40;) {
    const c = spot(arena.rings, 2.2);
    if (!c) continue;
    const okCell = t => t.state === 'solid' && !t.hz && !w.units.some(u => D.hypot(u.x - t.x, u.z - t.z) < 2.5),
      shuffle = arr => {
        for (let i = arr.length; i > 1; i--) {
          const j = Math.floor(rnd() * i);
          [arr[i - 1], arr[j]] = [arr[j], arr[i - 1]];
        }
        return arr;
      },
      // сначала центр с непосредственными соседями (кучка), второе кольцо — только если места мало
      inner = shuffle([c, ...arena.nb[c.i]].filter(okCell)),
      outer = shuffle([...new Set(arena.nb[c.i].flatMap(n => arena.nb[n.i]))].filter(okCell)),
      near = [...inner, ...outer.filter(t => !inner.includes(t))];
    let size = Math.min(left, 2 + Math.floor(rnd() * 2));
    for (const t of near) {
      if (!size) break;
      if (w.props.some(p => D.hypot(p.x - t.x, p.z - t.z) < 1)) continue;
      w.props.push({ x: t.x, z: t.z, r: 0.55, ...withHp(any(trees.length ? trees : ['tree']), CFG.arena.treeHp) });
      size--;
      left--;
    }
  }
  for (let n = int(...LOOT.decor); n > 0; n--) {
    const t = spot(arena.rings, 2.7);
    if (!t) break;
    w.props.push({ x: t.x, z: t.z, r: 0.55, ...withHp(any(decor.length ? decor : ['rock']), CFG.arena.propHp) });
  }
}
// map: механики карты (по умолчанию из темы); null — ровный остров без особых гексов и ивентов
export function makeRound(players, { fx, rnd = Math.random, level = 'normal', theme, map = theme?.id }) {
  const arena = new Arena(ringsFor(players.length) + (map === 'sky' ? 1 : 0), rnd);
  if (map === 'sky') splitIslands(arena, rnd);
  if (map) buildMap(arena, map, rnd);
  const w = new World({ arena, fx, rnd }),
    R = arena.rings * 0.93,
    off = rnd() * 6.28;
  arena.onFall = t => w.fx.tileFall(t);
  if (map) w.initMap(map);
  // бойцы не появляются над разломом, в лаве или на трамплине
  const good = t => t.state === 'solid' && !t.hz && arena.nb[t.i].every(n => n.state === 'solid');
  const spawnAt = (x, z) => {
    const here = arena.tileAt(x, z);
    if (!map || (here && good(here) && w.units.every(u => D.hypot(u.x - x, u.z - z) > 2))) return { x, z };
    let best = null,
      bd = 1e9;
    for (const t of arena.tiles) {
      const d = D.hypot(t.x - x, t.z - z);
      if (d < bd && good(t) && w.units.every(u => D.hypot(u.x - t.x, u.z - t.z) > 2)) {
        bd = d;
        best = t;
      }
    }
    return best ? { x: best.x, z: best.z } : { x, z };
  };
  // в командных режимах напарники появляются рядом, команды — на противоположных краях
  const tm = players.some(p => p.tm),
    mates = p => players.filter(q => q.team === p.team);
  players.forEach((p, i) => {
    const g = tm ? mates(p) : null,
      a = tm ? off + p.team * 3.1416 + (g.indexOf(p) - (g.length - 1) / 2) * 0.48 : off + (i / players.length) * 6.283,
      { x, z } = spawnAt(D.sin(a) * R, D.cos(a) * R);
    const u = w.add({ hero: p.hero, name: p.name, x, z, face: D.atan2(-x, -z), p, team: p.tm ? p.team : i });
    u.ax = 0;
    u.az = 0;
    p.u = u;
    if (p.bot) u.bot = new Bot(u, w, p.level || level);
  });
  placeProps(w, theme?.props || ['tree', 'rock'], rnd);
  return w;
}
export function randomHeroes(players, rnd = Math.random) {
  const used = new Set(players.filter(p => !p.bot).map(p => p.hero));
  for (const p of players)
    if (p.bot) {
      const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean));
      const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group));
      /* только один концепт нового героя на бой */ p.hero = free[Math.floor(rnd() * free.length)];
      used.add(p.hero);
    }
}
// Очки за смерть соперника зависят от подсчёта матча (scoring из настроек; без него — прежний дефолт режима).
// 'wins': очков за убийства нет, очко даёт только победа в раунде (её начисляет бой в game.js).
// 'points': FFA — как было (убийство +1, каждому выжившему +1); в команде +1 получает вся команда убийцы.
export function scoreKill(players, dead, by, scoring) {
  if (!scoring) scoring = players.some(p => p.tm) ? 'wins' : 'points';
  if (scoring === 'wins') return;
  if (players.some(p => p.tm)) {
    const t = by?.p;
    if (t) for (const p of players) if (p.team === t.team) p.score++;
    return;
  }
  if (by?.p) by.p.score++;
  for (const p of players) if (!p.u.dead) p.score++;
}
