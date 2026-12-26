// Прогон раундов без графики: ловит падения логики и собирает баланс. node tools/sim.mjs 200
import { makeRound, randomHeroes, scoreKill } from '../src/core/match/match.js';
import { THEMES } from '../src/content/themes.js';
import { HERO_IDS } from '../src/content/heroes/index.js';
const N = +process.argv[2] || 100,
  st = {},
  dur = [],
  cause = { hit: 0, fall: 0, lava: 0, env: 0 },
  lv = process.argv[3] || 'normal';
let draws = 0;
for (const h of HERO_IDS) st[h] = { g: 0, w: 0, d: 0, k: 0 };
const t0 = Date.now();
let casts = {},
  alone = 0;
for (let i = 0; i < N; i++) {
  const n = +process.argv[4] || 2 + (i % 5),
    P = Array.from({ length: n }, (_, k) => ({ name: 'b' + k, bot: 1, score: 0 }));
  randomHeroes(P);
  const w = makeRound(P, { level: lv, theme: THEMES[i % THEMES.length] });
  let last = null;
  w.onKill = (u, by, c) => {
    cause[c]++;
    if (c === 'fall' && !by) alone++;
    scoreKill(P, u, by);
    last = u;
  };
  w.live = true;
  const o = w.start.bind(w);
  w.start = (u, k, ...r) => {
    if (!u.own) casts[u.hero + k] = (casts[u.hero + k] || 0) + 1;
    o(u, k, ...r);
  };
  while (w.alive().length > 1 && w.time < 200) {
    for (const u of w.units) u.bot?.update(1 / 60);
    w.step(1 / 60);
    for (const u of w.units) if (!Number.isFinite(u.x + u.z + u.hp + u.y)) throw new Error('NaN ' + u.hero);
  }
  if (w.time >= 200)
    console.log(
      'TIMEOUT',
      P.map(p => p.hero + ':' + p.u.dead),
    );
  dur.push(w.time);
  const win = w.alive()[0] || last;
  if (!w.alive()[0]) draws++;
  for (const p of P) {
    const s = st[p.hero];
    s.g++;
    s.k += p.u.kills;
    s.d += p.u.dmgDone;
    if (p.u === win) s.w += n / 1;
  }
}
dur.sort((a, b) => a - b);
console.log(
  `${N} раундов за ${Date.now() - t0} мс; длительность медиана ${dur[N >> 1].toFixed(0)}с, 10%: ${dur[(N / 10) | 0].toFixed(0)}, 90%: ${dur[(N * 0.9) | 0].toFixed(0)}; ничьих ${draws}; смерти`,
  cause,
  'сами упали',
  alone,
);
for (const h of HERO_IDS) {
  const s = st[h];
  console.log(
    h.padEnd(8),
    'игр',
    String(s.g).padStart(4),
    'победы/ожидание',
    (s.w / s.g).toFixed(2),
    'урон',
    (s.d / s.g).toFixed(1),
    'убийств',
    (s.k / s.g).toFixed(2),
    'A' + (casts[h + 'A'] / s.g).toFixed(0),
    ...'QEFR'.split('').map(k => k + ((casts[h + k] || 0) / s.g).toFixed(1)),
  );
}
