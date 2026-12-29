// Правила щита Атланта, ульты Кара и событий каста.  node tools/rules-test.mjs
import { makeRound, rngFromSeed } from '../src/core/match/match.js';
import { THEMES } from '../src/content/themes.js';

let ok = true;
const chk = (n, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', n, x);
};
function scene(hero) {
  const w = makeRound(
    [
      { hero, name: 'кастер', score: 0 },
      { hero: hero === 'volta' ? 'silfa' : 'volta', name: 'цель', score: 0 },
    ],
    { rnd: rngFromSeed(5), theme: THEMES[0], map: null },
  );
  w.live = true;
  w.time = 100;
  w.props.length = 0;
  w.runeNext = 1e9;
  w.arena.shrinkStart = 1e9;
  const [a, b] = w.units;
  Object.assign(a, { x: 0, z: 0 });
  Object.assign(b, { x: 0, z: 1.8, hp: 99, max: 99 });
  return { w, a, b };
}
const run = (w, s, each) => {
  for (let i = 0; i < s * 60; i++) {
    w.step(1 / 60);
    each?.();
  }
};
const cast = (w, u, k, x, z) => {
  u.cd[k] = 0;
  return w.tryCast(u, k, x, z);
};

// ---------- щит Атланта ----------
{
  const { w, a, b } = scene('atlant');
  w.addShield(a, 10, 6, 10);
  cast(w, a, 'A', b.x, b.z);
  run(w, 0.6);
  chk('удар молотом не срезает накопленный щит', a.shield === 10, a.shield);
  a.shield = 7;
  b.x = 0;
  b.z = 1.8;
  cast(w, a, 'A', b.x, b.z);
  run(w, 0.6);
  chk('удар молотом добавляет +1 поверх накопленного', a.shield === 8, a.shield);
  cast(w, a, 'E', 0, 1);
  run(w, 0.6);
  chk('стойка складывается, но не выше 10', a.shield === 10, a.shield);
  a.act = a.casting = null;
  cast(w, a, 'R', 0, 1);
  run(w, 0.8);
  chk('ульта тоже не поднимает щит выше 10', a.shield === 10, a.shield);
}

// ---------- воронья стая Кара ----------
{
  const { w, a, b } = scene('kar');
  a.hp = 20;
  cast(w, a, 'R', b.x, b.z);
  run(w, 0.55);
  chk('стая включилась, герой неуязвим', a.flock > 0 && a.invuln > 0);
  chk('урон по стае не проходит', !w.hit(b, a, { dmg: 5 }) && a.hp >= 20);
  chk('атаковать в облике стаи нельзя', !w.ready(a, 'A') && !w.ready(a, 'Q') && !w.ready(a, 'B'));
  const hp = a.hp,
    bhp = b.hp;
  run(w, 3, () => {
    b.x = a.x;
    b.z = a.z + 1.5;
  });
  chk('стая наносит по 1 урону и лечит на 1 за клевок', bhp - b.hp >= 3 && a.hp - hp === bhp - b.hp, `урон ${bhp - b.hp}, лечение ${a.hp - hp}`);
  // пропасть
  a.x = 60;
  a.z = 60;
  run(w, 0.8);
  chk('над пропастью стая не падает', !a.falling && a.y === 0 && !a.dead);
  run(w, 2);
  chk('после окончания облика правила обычные: над пустотой падает', !(a.flock > 0) && a.invuln <= 0 && (a.falling || a.dead));
}

// ---------- события каста ----------
{
  const { w, a, b } = scene('nerea');
  for (const k of ['A', 'Q', 'E', 'F', 'R']) {
    a.act = a.casting = a.dash = null;
    a.x = a.z = 0;
    const before = a.rel;
    chk(`${k}: castStart знает слот`, cast(w, a, k, b.x, b.z) && a.act.k === k);
    run(w, 0.7);
    chk(`${k}: castRelease ровно с этим слотом`, a.rel !== before && a.rel.k === k);
    run(w, 1.5);
  }
  a.act = a.casting = null;
  const before = a.rel;
  cast(w, a, 'R', b.x, b.z);
  run(w, 0.1);
  w.apply(a, { stun: 1 }, b);
  run(w, 1);
  chk('прерванный оглушением каст не даёт выпуска', a.rel === before);
}
console.log(ok ? 'ИТОГ: всё работает' : 'ИТОГ: есть ошибки');
process.exit(ok ? 0 : 1);
