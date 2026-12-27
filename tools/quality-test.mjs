// Автоподстройка графики не должна «мылить» картинку без причины: node tools/quality-test.mjs
import { Quality, LEVELS } from '../src/game/render/quality.js';

let fail = 0;
const chk = (n, ok, x = '') => {
  if (!ok) fail++;
  console.log(ok ? 'OK  ' : 'FAIL', n, x);
};
const run = (q, sec, fps) => {
  for (let t = 0; t < sec; t += 1 / fps) q.sample(1 / fps, true);
};

let q = new Quality();
run(q, 10, 60);
for (let i = 0; i < 10; i++) {
  q.sample(3, true); // alt-tab / фриз
  run(q, 6, 60);
}
chk('фризы и alt-tab не портят картинку: на 60 FPS уровень поднялся до максимума', q.level === 0 && q.ratio(1) === 1, `уровень ${q.level}`);

q = new Quality();
run(q, 60, 30);
chk('потолок 30 FPS: старт с 6/6, без восстановления FPS подъёма нет', q.level === 5 && q.ratio(1) === 0.75, `уровень ${q.level}`);

q = new Quality();
for (let t = 0; t < 120; t++) run(q, 1, 10 + q.level);
chk('никогда не ниже 75% разрешения', q.ratio(1) >= 0.75 && q.ratio(2) >= 0.75, String(q.ratio(1)));

q = new Quality();
run(q, 12, 35);
const low = q.level;
run(q, 90, 60);
chk('качество возвращается, когда FPS восстановился', low > 0 && q.level === 0, `${low} -> ${q.level}`);

q = new Quality();
let lateChanges = 0;
for (let t = 0; t < 600; t += 1 / 60) {
  const fps = q.level === 0 ? 40 : 60; // максимум не тянет, ступенью ниже — идеально
  const c = q.sample(1 / fps, true);
  if (t > 480) lateChanges += c;
}
chk('нет качелей: устанавливается на ступеньке ниже максимума и не дёргается', q.level === 1 && lateChanges === 0, `поздних смен: ${lateChanges}`);

q = new Quality();
run(q, 40, 1.5);
chk('очень слабая машина тоже разгружается', q.level >= 3, `уровень ${q.level}`);

q = new Quality();
for (let i = 0; i < 40; i++) {
  run(q, 0.5, 60);
  q.sample(1.8, true);
  q.sample(1.8, true);
}
chk('редкие двухсекундные фризы не в счёт', q.level === 0, `уровень ${q.level}`);

q = new Quality();
q.reset('low');
run(q, 30, 60);
chk('«Быстрое» — жёсткий замок на 6/6', q.level === 5 && !LEVELS[q.level].msaa && q.ratio(1) === 0.75, `уровень ${q.level}`);

q.reset('high');
run(q, 30, 10);
chk('«Высокое» — фикс на максимуме, автоподстройка не работает', q.level === 0 && LEVELS[0].msaa > 0 && q.ratio(1) === 1, `уровень ${q.level}`);

q = new Quality();
for (let t = 0; t < 180; t += 1 / 60) q.sample(1 / (q.level >= 5 ? 40 : q.level >= 4 ? 33 : 25), true);
chk('GPU-потолок: снижение разрешения помогает — доходит до 75% и держится', q.level === 5 && q.ratio(1) === 0.75, `уровень ${q.level}`);

q = new Quality();
for (let t = 0; t < 240; t += 1 / 60) q.sample(1 / 30, true);
chk('CPU-потолок: с 6/6 без восстановления FPS подъёма нет', q.level === 5, `уровень ${q.level}`);

process.exit(fail ? 1 : 0);
