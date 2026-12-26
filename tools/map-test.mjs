// Проверка карт: каждый из ивентов на ботах — без падений, без NaN и одинаково при одном сиде.  node tools/map-test.mjs
import { makeRound, rngFromSeed } from '../src/core/match/match.js';
import { hashWorld } from '../src/shared/protocol.js';
import { THEMES } from '../src/content/themes.js';
import { MAPS, EVENTS } from '../src/content/maps.js';
import { HERO_IDS } from '../src/content/heroes/index.js';

let ok = true;
const chk = (name, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', name, x);
};
function run(theme, ev, seed) {
  const P = Array.from({ length: 6 }, (_, i) => ({ name: 'b' + i, bot: 1, level: 'hard', score: 0, hero: HERO_IDS[(seed + i) % HERO_IDS.length] }));
  const w = makeRound(P, { rnd: rngFromSeed(seed), theme });
  w.live = true;
  Object.assign(w.ev, { id: ev, dur: EVENTS[ev].dur, at: 4 });
  const causes = {};
  // как в настоящей игре: конец раунда гасит ивент прямо из обработчика смерти (посреди обхода ударов)
  w.onKill = (u, by, c) => {
    causes[c] = (causes[c] || 0) + 1;
    if (new Set(w.alive().map(a => a.team)).size <= 1) w.stopMap();
  };
  let n = 0;
  for (; n < 60 * 120 && w.alive().length > 1; n++) {
    for (const u of w.units) u.bot?.update(1 / 60);
    w.step(1 / 60);
    for (const u of w.units) if (!Number.isFinite(u.x + u.z + u.hp + u.y)) throw new Error(`NaN ${ev} ${u.hero}`);
  }
  return { hash: hashWorld(w), sec: n / 60, causes, w };
}
{
  // один удар добивает последнего соперника, пока в очереди есть другие удары
  const w = run(THEMES[0], 'roots', 1).w;
  const [a, b] = w.units;
  for (const u of w.units) Object.assign(u, { dead: u !== a && u !== b, falling: false, invuln: 0, y: 0, x: 0, z: 0 });
  b.hp = 1;
  w.onKill = () => w.stopMap();
  w.strikes.length = 0;
  for (let i = 0; i < 3; i++) w.strikes.push({ kind: 'bolt', x: 0, z: 0, r: 2, t: 0.01, delay: 1, dmg: 2 });
  a.invuln = 9;
  let err = null;
  try {
    w.strikeStep(0.1);
  } catch (e) {
    err = e.message;
  }
  chk('конец раунда посреди залпа не роняет игру', !err && b.dead, err || '');
}
for (const theme of THEMES)
  for (const ev of MAPS[theme.id].events) {
    let total = 0,
      same = true;
    const causes = {};
    for (let seed = 1; seed <= 12; seed++) {
      const a = run(theme, ev, seed);
      if (seed < 4) same &&= a.hash === run(theme, ev, seed).hash;
      total += a.sec;
      for (const k in a.causes) causes[k] = (causes[k] || 0) + a.causes[k];
    }
    chk(`${theme.name} / ${EVENTS[ev].n}`, same, `ср. ${(total / 12).toFixed(0)} с, смерти ${JSON.stringify(causes)}`);
  }
process.exit(ok ? 0 : 1);
