// Онлайн-лобби и командный бой: слоты, боты, права хозяина, очередь, синхронность 2×2.  node tools/lobby-test.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';
import { makeRound, rngFromSeed, scoreKill } from '../src/core/match/match.js';
import { PROTO, unpack, hashWorld } from '../src/shared/protocol.js';
import { THEMES } from '../src/content/themes.js';
const PORT = 3188,
  S = ms => new Promise(r => setTimeout(r, ms));
let ok = true,
  log = '';
const chk = (n, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', n, x);
};
const srv = spawn(process.execPath, [fileURLToPath(new URL('../server/index.mjs', import.meta.url))], { env: { ...process.env, PORT } });
srv.stderr.on('data', d => {
  log += d;
});
await S(800);
class Client {
  constructor(name) {
    this.name = name;
    this.hash = new Map();
    this.ws = new WebSocket('ws://localhost:' + PORT);
    this.ready = new Promise(r => this.ws.on('open', r));
    this.ws.on('message', d => this.on(JSON.parse(d)));
  }
  tx(o) {
    this.ws.send(JSON.stringify(o));
  }
  on(m) {
    if (m.t === 'welcome') this.id = m.id;
    if (m.t === 'error') this.err = m.msg;
    if (m.t === 'room') this.room = m;
    if (m.t === 'queue') this.queue = m;
    if (m.t === 'roundStart') {
      this.start = m;
      this.P = m.players.map((q, i) => ({ ...q, score: m.scores[i] }));
      this.w = makeRound(this.P, { rnd: rngFromSeed(m.seed), theme: THEMES[m.theme] });
      this.w.live = true;
      this.last = [];
      this.n = 0;
      this.done = false;
      this.w.onKill = (u, by) => {
        scoreKill(this.P, u, by, m.scoring);
        const a = this.w.alive();
        if (new Set(a.map(x => x.team)).size <= 1 && !this.done) {
          this.done = true;
          const team = a[0]?.team ?? u.team;
          for (const p of this.P) if (p.team === team) p.score++;
          this.result = this.P.map(p => p.score);
          this.tx({ t: 'roundEnd', scores: this.result, winner: this.P.findIndex(p => p.team === team) });
          this.tx({ t: 'next' });
        }
      };
    }
    if (m.t === 'f' && this.w)
      for (const p of m.f) {
        unpack(p, this.last, this.P.length);
        if (this.done) continue;
        this.n++;
        for (const u of this.w.units) u.bot?.update(1 / 60);
        this.w.step(1 / 60);
        if (this.n % 60 === 0) this.hash.set(this.n, hashWorld(this.w));
      }
  }
}
const a = new Client('Хозяин'),
  b = new Client('Гость');
await Promise.all([a.ready, b.ready]);
await S(100);
const say = async (c, o) => {
  c.err = null;
  c.tx(o);
  await S(120);
};
await say(a, { t: 'create', v: PROTO, name: 'Хозяин', settings: { mode: '2v2', goal: 3, theme: 1 } });
chk('создано лобби 2×2 на 4 слота', a.room?.settings.mode === '2v2' && a.room.seats.length === 4 && a.room.seats[0].host);
await say(b, { t: 'join', v: PROTO, name: 'Гость', code: a.room.code });
chk('гость вошёл по коду в первый свободный слот', b.room?.seats[1]?.me);
await say(b, { t: 'seat', i: 2, what: 'move' });
chk('гость пересел в команду соперников', a.room.seats[2]?.kind === 'human' && !a.room.seats[1]);
await say(b, { t: 'seat', i: 1, what: 'bot' });
chk('гость не может добавлять ботов', !a.room.seats[1]);
await say(b, { t: 'settings', settings: { mode: '3v3' } });
chk('гость не меняет режим', a.room.settings.mode === '2v2');
await say(a, { t: 'seat', i: 1, what: 'bot', level: 'hard' });
chk('хозяин ставит бота «Мастер»', a.room.seats[1]?.level === 'hard');
await say(a, { t: 'seat', i: 1, what: 'bot', level: 'easy' });
chk('сложность меняется', a.room.seats[1]?.level === 'easy');
await say(a, { t: 'settings', settings: { mode: '3v3' } });
chk('смена на 3×3 сохраняет участников', a.room.seats.length === 6 && a.room.seats.filter(Boolean).length === 3);
await say(a, { t: 'settings', settings: { mode: '2v2', goal: 3 } });
await say(a, { t: 'seat', i: 3, what: 'bot', level: 'hard' });
await say(a, { t: 'startMatch' });
chk('матч начат, идёт выбор героя', a.room.phase === 'pick' && a.room.players.length === 4);
await say(a, { t: 'startPick' });
await S(300);
chk(
  'составы команд и карта приходят клиентам',
  a.start && a.start.players.map(p => p.team).join('') === '0011' && a.start.theme === 1 && a.start.players[1].level === 'easy',
  a.start?.players.map(p => p.team).join(''),
);
const t0 = Date.now();
while (!(a.done && b.done) && Date.now() - t0 < 200000) await S(500);
let n = 0,
  bad = 0;
for (const [k, h] of a.hash)
  if (b.hash.has(k)) {
    n++;
    if (b.hash.get(k) !== h) bad++;
  }
chk('раунд 2×2 доигран, бой у игроков совпадает', a.done && n > 5 && !bad, `сверено ${n}, расхождений ${bad}`);
chk(
  'очко получает вся команда',
  a.result && a.result[0] === a.result[1] && a.result[2] === a.result[3] && a.result[0] + a.result[2] === 1,
  JSON.stringify(a.result),
);
a.tx({ t: 'leave' });
b.tx({ t: 'leave' });
await S(200);
const q = [1, 2, 3, 4].map(i => new Client('q' + i));
await Promise.all(q.map(c => c.ready));
for (const c of q.slice(0, 3)) await say(c, { t: 'queue', v: PROTO, name: c.name, mode: '2v2' });
chk('очередь 2×2 считает игроков', q[0].queue.count === 3 && q[0].queue.size === 4);
await say(q[3], { t: 'queue', v: PROTO, name: 'q4', mode: '2v2' });
chk('четвёртый игрок запускает матч 2×2', q.every(c => c.room?.phase === 'pick') && q[0].room.players.map(p => p.team).join('') === '0011');
chk('в логах сервера чисто', !log, log.slice(0, 300));
srv.kill();
console.log('ИТОГ:', ok ? 'всё работает' : 'есть ошибки');
process.exit(ok ? 0 : 1);
