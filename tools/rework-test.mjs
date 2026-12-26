// Проверка переработанных механик без графики: node tools/rework-test.mjs
import { makeRound, rngFromSeed } from '../src/core/match/match.js';
import { HEROES, HERO_IDS, BLINK } from '../src/content/heroes/index.js';
import { THEMES } from '../src/content/themes.js';

let ok = true;
const chk = (n, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', n, x);
};
function scene(hero, dist = 3) {
  const P = [
    { hero, name: 'кастер', score: 0 },
    { hero: hero === 'oro' ? 'eon' : 'oro', name: 'цель', score: 0 },
  ];
  const w = makeRound(P, { rnd: rngFromSeed(5), theme: THEMES[0], map: null });
  w.live = true;
  w.time = 30;
  w.props.length = 0;
  w.runeNext = 1e9;
  w.arena.shrinkStart = 1e9;
  const [a, b] = w.units;
  Object.assign(a, { x: 0, z: 0 });
  Object.assign(b, { x: 0, z: dist });
  a.ax = 0;
  a.az = dist;
  const run = s => {
    for (let i = 0; i < s * 60; i++) w.step(1 / 60);
  };
  return { w, a, b, run };
}

{
  const { w, a, run } = scene('silfa', 8);
  w.tryCast(a, 'Q', 0, 8);
  run(0.4);
  const x = a.x;
  a.mx = 1; // пытаемся идти — нельзя
  a.ax = 6;
  a.az = 0;
  run(0.3);
  chk('Сильфа Q: стоит на месте и крутится', Math.abs(a.x - x) < 0.05 && Math.abs(a.face - Math.PI / 2) < 0.05);
  w.tryCast(a, 'Q', 6, 0);
  chk('Сильфа Q: повторное нажатие стреляет', w.projs.length === 1 && !a.channel && w.projs[0].dx > 0.99);
}
{
  const { w, a, run } = scene('noks', 3);
  w.tryCast(a, 'Q', 0, 3);
  run(0.14);
  chk('Нокс Q: три кинжала конусом', w.projs.length === 3);
}
{
  const { w, a, b, run } = scene('volta', 4);
  w.tryCast(a, 'E', 0, 5);
  run(0.3);
  const t = w.props.find(p => p.tesla);
  chk('Tesla: построена, 10 HP', t && t.hp === 10);
  const hp = b.hp,
    z = b.z;
  run(1);
  chk('Tesla: отталкивает без урона', b.hp === hp && Math.abs(b.z - z) > 0.3, `смещение ${Math.abs(b.z - z).toFixed(1)}`);
  for (let i = 0; i < 10 && !t.dead; i++) w.hurtProp(t, 1, b, 2, 1000 + i);
  chk('Tesla: враг ломает', t.dead);
}
{
  const { w, a, b, run } = scene('volta', 5);
  w.tryCast(a, 'R', 0, 5);
  const hp = b.hp;
  run(4.2);
  chk('Шаровая молния бьёт', b.hp < hp - 2, `урон ${(hp - b.hp).toFixed(1)}`);
}
{
  const { w, a, b, run } = scene('babah', 6);
  w.tryCast(a, 'R', 0, 6);
  const hp = b.hp;
  run(3.2);
  chk('Царь-бомба взрывается', b.hp <= hp - 9, `урон ${(hp - b.hp).toFixed(1)}`);
}
{
  const { w, a, b, run } = scene('kitsu', 4);
  w.tryCast(a, 'E', 0, 4);
  const hp = b.hp;
  run(2.5);
  chk('Лисьи огни долетают', b.hp < hp, `урон ${(hp - b.hp).toFixed(1)}`);
  a.cd.Q = 8;
  w.tryCast(a, 'R', 0, 4);
  run(1);
  chk('Девятихвостая включается', a.ninet > 0 && a.hasteM > 1.3);
}
{
  const { w, a, b, run } = scene('mortis', 5);
  w.tryCast(a, 'E', 0, 5);
  run(0.5);
  b.mx = 1;
  b.mz = 1;
  run(1.6);
  chk('Костяная клетка держит', Math.hypot(b.x, b.z - 5) < 2.7, `${Math.hypot(b.x, b.z - 5).toFixed(2)}`);
}
{
  const { w, a } = scene('volta', 8);
  w.tryCast(a, 'B', 0, 20);
  chk('Скачок: 2 гекса', Math.abs(a.z - 2.8) < 0.05, a.z.toFixed(2));
}
{
  const { w, a, run } = scene('oro', 8);
  a.hp = 10;
  w.spawnPotion({ x: 0, z: 2 }, 'heal');
  run(1);
  chk('Зелье ждёт на месте', w.props.some(p => p.potion && !p.dead));
  a.mz = 1;
  run(0.7);
  chk('Зелье подбирается касанием', a.hp > 10 && w.props.every(p => p.dead), `hp ${a.hp}`);
}
for (const id of HERO_IDS) {
  const k = HEROES[id].kit;
  const cds = 'QEF'.split('').map(s => k[s].cd);
  chk(`КД ${HEROES[id].n}`, cds.every(c => c >= 8 && c <= 15) && k.R.cd >= 30 && k.R.cd <= 42, `${cds.join('/')} ульт ${k.R.cd}`);
}
chk('Скачок КД', BLINK.cd === 14);
process.exit(ok ? 0 : 1);
