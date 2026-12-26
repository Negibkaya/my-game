// Проверка отброса от HP, деревьев, ящиков и мин. node tools/loot-test.mjs
import { makeRound, rngFromSeed } from '../src/core/match/match.js';
import { kbScale, kbDistance, KB } from '../src/core/world/knockback.js';
import { THEMES } from '../src/content/themes.js';
import { isTree } from '../src/core/world/loot.js';
import { HERO_IDS } from '../src/content/heroes/index.js';

let ok = true;
const chk = (n, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', n, x);
};
const P = (n = 2) =>
  Array.from({ length: n }, (_, i) => ({ name: 'b' + i, bot: 1, level: 'hard', score: 0, hero: HERO_IDS[i % HERO_IDS.length] }));

// ---------- отброс ----------
chk('kbScale: полный HP ×1', kbScale(40, 40) === 1);
chk('kbScale растёт с потерей HP', kbScale(20, 40) > 1.5 && kbScale(2, 40) > kbScale(20, 40), `50% ×${kbScale(20, 40).toFixed(2)}, 5% ×${kbScale(2, 40).toFixed(2)}`);
chk('kbScale у нуля не зашкаливает', kbScale(0, 40) <= 2.9, `×${kbScale(0, 40).toFixed(2)}`);
chk('kbDistance смягчает дальний отброс', kbDistance(20, 1, 40) < 20 * KB.base * kbScale(1, 40), `${kbDistance(20, 1, 40).toFixed(1)} вместо ${(20 * KB.base * kbScale(1, 40)).toFixed(1)}`);
chk('притяжение от HP не зависит', kbDistance(-2, 40, 40) === kbDistance(-2, 1, 40));

{
  const w = makeRound(P(), { rnd: rngFromSeed(3), theme: THEMES[0] });
  w.live = true;
  const [a, b] = w.units;
  const vel = hp => {
    b.hp = hp; b.vx = b.vz = 0; b.invuln = 0; b.dash = null; b.leap = null;
    a.x = b.x - 3; a.z = b.z;
    w.hit(a, b, { dmg: 0, kb: 2, dx: 1, dz: 0 });
    return Math.abs(b.vx);
  };
  const vFull = vel(40), vHalf = vel(20), vLow = vel(2);
  chk('отброс сильнее на низком HP', vLow > vHalf && vHalf > vFull, `${vFull.toFixed(1)} < ${vHalf.toFixed(1)} < ${vLow.toFixed(1)}`);
  b.hp = 40; b.vx = b.vz = 0;
  w.hit(a, b, { dmg: 4, dx: 1, dz: 0 }); // удар без kb — лёгкий толчок
  chk('удар без отброса слегка толкает', Math.abs(b.vx) > 0, `vx=${b.vx.toFixed(2)}`);
}

// ---------- раскладка пропсов ----------
for (const th of THEMES) {
  const w = makeRound(P(4), { rnd: rngFromSeed(7), theme: th });
  const crates = w.props.filter(p => p.crate),
    trees = w.props.filter(p => isTree(p.kind));
  chk(`${th.name}: ящики и деревья на месте`, crates.length >= 4 && trees.length >= 6, `ящиков ${crates.length}, деревьев ${trees.length}`);
  chk(`${th.name}: пропсы не на особых гексах`, w.props.every(p => !w.arena.tileAt(p.x, p.z)?.hz));
  if (th.id === 'forest') {
    let clustered = false;
    for (let i = 0; i < trees.length; i++)
      for (let j = i + 1; j < trees.length; j++)
        if (Math.hypot(trees[i].x - trees[j].x, trees[i].z - trees[j].z) < 1.8) clustered = true;
    chk('деревья кучками по 2–3', clustered);
    const w2 = makeRound(P(4), { rnd: rngFromSeed(7), theme: th });
    const same = w.props.length === w2.props.length && w.props.every((p, i) => p.x === w2.props[i].x && p.z === w2.props[i].z && p.kind === w2.props[i].kind);
    chk('раскладка детерминирована по сиду', same);
  }
}

// ---------- ящик: только обычная атака, один взмах = один урон ----------
{
  const w = makeRound(P(), { rnd: rngFromSeed(5), theme: THEMES[0] });
  w.live = true;
  const crate = w.props.find(p => p.crate),
    u = w.units[0];
  chk('ящик найден', !!crate, `hp=${crate?.hp}`);
  w.hurtProp(crate, 1, u, 1, 0); // способность
  chk('способность ящик не ломает', crate.hp === 2 && !crate.dead);
  w.hurtProp(crate, 1, u, 1, 7);
  w.hurtProp(crate, 1, u, 1, 7); // тот же взмах второй дробинкой
  chk('один взмах — один урон', crate.hp === 1, `hp=${crate.hp}`);
  w.hurtProp(crate, 1, u, 1, 8);
  chk('ящик сломан второй атакой', crate.dead === true);
}

// ---------- дерево: +1 HP добившему ----------
{
  const w = makeRound(P(), { rnd: rngFromSeed(5), theme: THEMES[0] });
  w.live = true;
  const tree = w.props.find(p => isTree(p.kind)),
    u = w.units[0];
  u.hp = 20;
  w.hurtProp(tree, 99, u, 1, 0);
  chk('добой дерева дал +1 HP', tree.dead && u.hp === 21, `hp=${u.hp}`);
}

// ---------- мина: физическая сущность, срабатывает под ногами и от попадания ----------
{
  const w = makeRound(P(), { rnd: rngFromSeed(9), theme: THEMES[0] });
  w.live = true;
  const crate = w.props.find(p => p.crate);
  w.spawnMine(crate);
  const mine = w.props.find(p => p.mine);
  chk('мина появилась на месте ящика', !!mine && mine.x === crate.x && mine.z === crate.z);
  const u = w.units[0];
  u.x = mine.x; u.z = mine.z; u.vx = u.vz = 0; u.hp = 30; u.invuln = 0; u.falling = false; u.leap = null; u.y = 0;
  for (let i = 0; i < 40 && !mine.dead; i++) w.step(1 / 60);
  chk('мина взорвалась под ногами (взведённая)', mine.dead === true);
  chk('мина ранила и откинула, но не добила', u.hp === 24 && Math.hypot(u.vx, u.vz) > 1, `hp=${u.hp}, v=${Math.hypot(u.vx, u.vz).toFixed(1)}`);
  // попадание по мине подрывает её сразу, даже не наступая
  const crate2 = w.props.find(p => p.crate && !p.dead);
  w.spawnMine(crate2);
  const mine2 = w.props.find(p => p.mine && !p.dead);
  const hpBefore = w.units[1].hp;
  w.units[1].x = mine2.x + 1; w.units[1].z = mine2.z; w.units[1].vx = w.units[1].vz = 0; w.units[1].invuln = 0; w.units[1].y = 0;
  w.hurtProp(mine2, 1, u, 1, 0);
  chk('мина взрывается от попадания', mine2.dead && w.units[1].hp < hpBefore, `hp ${hpBefore}→${w.units[1].hp}`);
}

// ---------- содержимое ящика: мина выпадает в принципе ----------
{
  let found = false;
  for (let seed = 1; seed <= 40 && !found; seed++) {
    const w = makeRound(P(), { rnd: rngFromSeed(seed), theme: THEMES[0] });
    w.live = true;
    const crate = w.props.find(p => p.crate);
    w.hurtProp(crate, 1, w.units[0], 1, 1);
    w.hurtProp(crate, 1, w.units[0], 1, 2);
    found = w.props.some(p => p.mine);
  }
  chk('из ящиков выпадает мина-сущность', found);
}

process.exit(ok ? 0 : 1);
