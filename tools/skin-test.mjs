// Скины в онлайне: выбор доходит до соперника в пике и в roundStart, мусор отсеивается.
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { PROTO } from '../src/shared/protocol.js';

const PORT = 3457;
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (ok, text) => {
  console.log(ok ? 'OK  ' : 'FAIL', text);
  if (!ok) failed++;
};
async function client() {
  const ws = new WebSocket(`ws://localhost:${PORT}`),
    c = { msgs: [], send: m => ws.send(JSON.stringify(m)), close: () => ws.close() };
  c.last = t => c.msgs.filter(m => m.t === t).at(-1);
  ws.on('message', d => c.msgs.push(JSON.parse(d)));
  await new Promise((res, rej) => ws.on('open', res).on('error', rej));
  return c;
}
try {
  await wait(900);
  const a = await client(),
    b = await client();
  a.send({ t: 'create', v: PROTO, name: 'A', settings: { mode: 'ffa', size: 2 } });
  await wait(200);
  b.send({ t: 'join', v: PROTO, name: 'B', code: a.last('room').code });
  await wait(200);
  b.send({ t: 'skins', skins: { nerea: '<script>', volta: 'abyss', babah: 'nope' } });
  a.send({ t: 'startMatch' });
  await wait(200);
  a.send({ t: 'pick', hero: 'nerea' });
  b.send({ t: 'pick', hero: 'babah' });
  b.send({ t: 'skins', skins: { babah: 'stars' } }); // вторая аркана — «Звёздный канонир»
  a.send({ t: 'skins', skins: { nerea: 'abyss' } });
  await wait(250);
  const seen = b.last('room').players;
  check(seen.find(p => p.hero === 'nerea')?.skin === 'abyss', 'соперник видит скин в окне выбора');
  check(seen.find(p => p.hero === 'babah')?.skin === 'stars', 'аркана Бабаха тоже видна сопернику');
  check(a.last('room').players.find(p => p.hero === 'babah' && p.name === 'B')?.skin === 'stars', 'хозяин видит свою аркану Бабаха');
  check(!JSON.stringify(a.last('room').players).includes('nope'), 'неизвестный скин отброшен');
  a.send({ t: 'ready' });
  a.send({ t: 'skins', skins: {} });
  a.send({ t: 'skins', skins: { nerea: 'abyss' } }); // после «Готов» менять скин можно
  b.send({ t: 'ready' });
  await wait(400);
  const start = b.last('roundStart');
  check(start?.players.find(p => p.hero === 'nerea')?.skin === 'abyss', 'скин приходит в roundStart');
  check(start?.players.find(p => p.hero === 'babah')?.skin === 'stars', 'аркана Бабаха приходит в roundStart');
  a.close();
  b.close();
} finally {
  server.kill();
}
console.log(failed ? `ИТОГ: ошибок ${failed}` : 'ИТОГ: всё работает');
process.exit(failed ? 1 : 0);
