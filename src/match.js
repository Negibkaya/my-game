// Правила матча: раунды, очки, спавн.
import * as D from './dmath.js';
import { Arena } from './arena.js'; import { World } from './world.js'; import { Bot } from './ai.js'; import { HEROES, HERO_IDS } from './heroes.js';
import { CFG } from './balance.js';
export const BOT_NAMES = ['Гроза района', 'Мармелад', 'Тётя Зина', 'Кирпич', 'Шпрот', 'Барсук', 'Капитан Штиль', 'Пельмень', 'Лунатик', 'Сквозняк'];
export function ringsFor(n) { return Math.max(4, Math.min(18, 9 + n + CFG.arena.ringsAdd)); } // база +2 круга к прежним 7+n
// сидированный ГСЧ (mulberry32): одинаковый сид + одинаковые инпуты = одинаковая симуляция на всех клиентах (lockstep)
export function rngFromSeed(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function makeRound(players, { fx, rnd = Math.random, level = 'normal', theme }) {
  const arena = new Arena(ringsFor(players.length), rnd), w = new World({ arena, fx, rnd }), R = arena.rings * .93, off = rnd() * 6.28;
  arena.onFall = t => w.fx.tileFall(t);
  players.forEach((p, i) => { const a = off + i / players.length * 6.283, x = D.sin(a) * R, z = D.cos(a) * R; const u = w.add({ hero: p.hero, name: p.name, x, z, face: D.atan2(-x, -z), p }); u.ax = 0; u.az = 0; p.u = u; if (p.bot) u.bot = new Bot(u, w, p.level || level); });
  const kinds = theme?.props || ['tree', 'rock'], n = 6 + Math.floor(rnd() * 4); let g = 0;
  while (w.props.length < n && g++ < 160) { const a = rnd() * 6.28, d = 3.2 + rnd() * (arena.rings - 3.5), t = arena.tileAt(D.sin(a) * d, D.cos(a) * d); if (!t || t.state !== 'solid' || w.units.some(u => D.hypot(u.x - t.x, u.z - t.z) < 3) || w.props.some(p => D.hypot(p.x - t.x, p.z - t.z) < 4)) continue; w.props.push({ x: t.x, z: t.z, r: .55, hp: CFG.arena.propHp, kind: kinds[Math.floor(rnd() * kinds.length)] }); }
  return w;
}
export function randomHeroes(players, rnd = Math.random) { const used = new Set(players.filter(p => !p.bot).map(p => p.hero)); for (const p of players) if (p.bot) { const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean)); const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group)); /* только один концепт нового героя на бой */ p.hero = free[Math.floor(rnd() * free.length)]; used.add(p.hero); } }
// очки: убийство +1, за каждого пережитого соперника +1 (победитель раунда ещё +1)
export function scoreKill(players, dead, by) { if (by?.p) by.p.score++; for (const p of players) if (!p.u.dead) p.score++; }
