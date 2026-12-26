// Проверка командных режимов: ни одна способность не должна вредить союзнику.  node tools/team-test.mjs
import { makeRound, rngFromSeed, scoreKill } from '../src/core/match/match.js';
import { HEROES, HERO_IDS } from '../src/content/heroes/index.js';
import { THEMES } from '../src/content/themes.js';
const KEYS = ['A', 'Q', 'E', 'F', 'R', 'B'];
let ok = true;
const chk = (n, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', n, x);
};
function scene(hero, victimTeam) {
  const other = HERO_IDS.find(h => h !== hero);
  const P = [
    { hero, name: 'кастер', score: 0, team: 0, tm: true },
    { hero: other, name: 'цель', score: 0, team: victimTeam, tm: true },
  ];
  const w = makeRound(P, { rnd: rngFromSeed(5), theme: THEMES[0], map: null });
  w.live = true;
  w.time = 30;
  w.props.length = 0;
  w.runeNext = 1e9;
  w.arena.shrinkStart = 1e9;
  const [a, b] = w.units;
  a.x = 0;
  a.z = 0;
  b.x = 0;
  b.z = 2.2;
  return { w, a, b };
}
const state = u => [
  u.hp,
  u.stun > 0,
  u.root > 0,
  u.sil > 0,
  u.slowT > 0,
  u.sleep > 0,
  u.confuse > 0,
  u.frost > 0,
  u.shock > 0,
  u.burn > 0,
  Math.abs(u.vx) > 0.01 || Math.abs(u.vz) > 0.01,
  !!u.dash,
  u.lift > 0,
];
for (const hero of HERO_IDS) {
  const bad = [],
    hitsEnemy = [];
  for (const k of KEYS.slice(0, 5))
    for (const dist of [1.4, 2.2, 4, 6])
      for (const team of [0, 1]) {
        const { w, a, b } = scene(hero, team);
        b.z = dist;
        const clean = JSON.stringify(state(b));
        let touched = false;
        w.tryCast(a, k, b.x, b.z);
        for (let i = 0; i < 420; i++) {
          b.coy = 0;
          b.falling = false;
          b.y = b.lift > 0 ? b.y : 0;
          w.step(1 / 60);
          if (JSON.stringify(state(b)) !== clean) touched = true;
          if (i % 30 === 0 && i < 200) w.tryCast(a, 'A', b.x, b.z);
        }
        if (team === 0 && touched) bad.push(k + '@' + dist);
        if (team === 1 && touched) hitsEnemy.push(k);
      }
  chk(`${HEROES[hero].n}: союзник не задет, враг получает`, !bad.length && hitsEnemy.length, bad.join(' '));
}
{
  const P = [0, 0, 1, 1].map((team, i) => ({ hero: HERO_IDS[i], name: 'p' + i, score: 0, team, tm: true }));
  const w = makeRound(P, { rnd: rngFromSeed(9), theme: THEMES[0] }),
    d = (i, j) => Math.hypot(w.units[i].x - w.units[j].x, w.units[i].z - w.units[j].z);
  chk(
    'напарники появляются рядом, команды напротив',
    d(0, 1) < d(0, 2) && d(2, 3) < d(1, 2),
    `${d(0, 1).toFixed(1)} < ${d(0, 2).toFixed(1)}`,
  );
  scoreKill(P, w.units[2], w.units[0]);
  chk(
    'в командном режиме убийства не дают очков',
    P.every(p => p.score === 0),
  );
}
process.exit(ok ? 0 : 1);
