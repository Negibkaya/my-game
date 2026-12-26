// Защита lockstep: 26 боёв ботов с фиксированными сидами должны давать те же контрольные суммы, что в эталоне.
// node tools/determinism-test.mjs            — проверить
// node tools/determinism-test.mjs --update   — перезаписать эталон (после осознанной правки баланса или физики)
import fs from 'node:fs';
import { makeRound, rngFromSeed } from '../src/core/match/match.js';
import { hashWorld } from '../src/shared/protocol.js';
import { THEMES } from '../src/content/themes.js';
import { HERO_IDS } from '../src/content/heroes/index.js';

const SNAPSHOT = new URL('./determinism.snapshot.txt', import.meta.url);
const lines = [];
for (let seed = 1; seed <= 26; seed++) {
  const players = Array.from({ length: 6 }, (_, i) => ({
    name: 'b' + i,
    bot: 1,
    level: 'hard',
    hero: HERO_IDS[(seed + i) % HERO_IDS.length],
    score: 0,
    color: i,
    team: i % 2,
    tm: seed % 2 === 0,
  }));
  const w = makeRound(players, { rnd: rngFromSeed(seed), theme: THEMES[seed % THEMES.length] });
  w.live = true;
  let hashes = '';
  let n = 0;
  for (; n < 60 * 90 && w.alive().length > 1; n++) {
    for (const u of w.units) u.bot?.update(1 / 60);
    w.step(1 / 60);
    if (n % 120 === 0) hashes += hashWorld(w) + ',';
  }
  lines.push(`${seed}:${n}:${hashes}${hashWorld(w)}`);
}
const actual = lines.join('\n') + '\n';
if (process.argv.includes('--update')) {
  fs.writeFileSync(SNAPSHOT, actual);
  console.log('Эталон обновлён.');
} else if (actual === fs.readFileSync(SNAPSHOT, 'utf8')) console.log('OK   симуляция детерминирована и совпадает с эталоном');
else {
  console.log('FAIL бой разошёлся с эталоном: изменилась физика или баланс');
  process.exit(1);
}
