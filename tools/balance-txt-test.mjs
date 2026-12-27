// Экспорт/импорт баланса .txt: round-trip дефолтов и правок — node tools/balance-txt-test.mjs
import { defaultBalance, balanceToText, balanceFromText, sanitizeBalance } from '../src/core/balance/balance.js';

let fail = 0;
const chk = (n, ok, x = '') => {
  if (!ok) fail++;
  console.log(ok ? 'OK  ' : 'FAIL', n, x);
};
const approxEq = (a, b) => {
  if (typeof a === 'number' || typeof b === 'number') return Math.abs(+a - +b) < 0.01;
  if (a && b && typeof a === 'object' && typeof b === 'object')
    return Object.keys(b).every(k => approxEq(a[k], b[k]));
  return a === b;
};

const dflt = defaultBalance();
const txt = balanceToText(dflt);
chk('текст содержит секции героев и скачка', txt.includes('[blink]') && txt.includes('[volta]') && txt.includes('[nimMasks]'));
chk('round-trip дефолтов', approxEq(balanceFromText(txt), sanitizeBalance(dflt)));

const mod = JSON.parse(JSON.stringify(dflt));
mod.blinkCd = 20;
mod.heroes.volta.hp = 40;
mod.heroes.babah.mul.A.dmg = 2;
mod.heroes.noks.mul.F.spd = 1.5;
const back = balanceFromText(balanceToText(mod));
chk('round-trip правок: blink, hp, множители', back.blinkCd === 20 && back.heroes.volta.hp === 40 && Math.abs(back.heroes.babah.mul.A.dmg - 2) < 0.01 && Math.abs(back.heroes.noks.mul.F.spd - 1.5) < 0.01);

console.log(fail ? `\n${fail} провалов` : '\nвсе OK');
process.exit(fail ? 1 : 0);
