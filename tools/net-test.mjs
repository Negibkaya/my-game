// Проверка онлайна без браузера: поднимает сервер, играет матч «живыми» клиентами и ломает им связь.  node tools/net-test.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';
import { makeRound, rngFromSeed, scoreKill } from '../src/core/match/match.js';
import { Bot } from '../src/core/ai/bot.js';
import { PROTO, unpack, hashWorld, cleanInput } from '../src/shared/protocol.js';
import { THEMES } from '../src/content/themes.js';
import * as D from '../src/shared/dmath.js';
const PORT = 3177,
  S = ms => new Promise(r => setTimeout(r, ms));
let ok = true,
  log = '';
const chk = (n, c, x = '') => {
  ok &&= !!c;
  console.log(c ? 'OK  ' : 'FAIL', n, x);
};
let worst = 0;
for (let i = 0; i < 2e5; i++) {
  const x = (Math.random() - 0.5) * 60,
    y = (Math.random() - 0.5) * 60;
  worst = Math.max(
    worst,
    Math.abs(D.sin(x) - Math.sin(x)),
    Math.abs(D.cos(x) - Math.cos(x)),
    Math.abs(D.atan2(y, x) - Math.atan2(y, x)),
    Math.abs(D.exp(-Math.abs(x)) - Math.exp(-Math.abs(x))),
  );
}
chk('своя математика совпадает со стандартной', worst < 1e-14, worst);
const srv = spawn(process.execPath, [fileURLToPath(new URL('../server/index.mjs', import.meta.url))], { env: { ...process.env, PORT } });
srv.stderr.on('data', d => {
  log += d;
});
await S(700);
class Client {
  constructor(name) {
    this.name = name;
    this.ticks = 0;
    this.gapMax = 0;
    this.bytes = 0;
    this.msgs = 0;
    this.hash = new Map();
    this.input = true;
    this.rounds = 0;
    this.ws = new WebSocket('ws://localhost:' + PORT);
    this.ready = new Promise(r => this.ws.on('open', r));
    this.ws.on('message', d => {
      this.bytes += d.length;
      this.msgs++;
      this.on(JSON.parse(d));
    });
    setInterval(() => this.send(), 33);
  }
  tx(o) {
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o));
  }
  on(m) {
    if (m.t === 'welcome') this.id = m.id;
    if (m.t === 'error') this.err = m.msg;
    if (m.t === 'room') {
      this.room = m;
      if (m.phase === 'pick') this.w = null;
    }
    if (m.t === 'roundStart') {
      this.rounds++;
      this.P = m.players.map((q, i) => ({ ...q, score: m.scores[i] }));
      this.w = makeRound(this.P, { rnd: rngFromSeed(m.seed), theme: THEMES[m.theme] });
      this.w.live = true;
      this.last = [];
      this.buf = new Map();
      this.done = false;
      this.me = this.P.find(p => p.id === this.id).u;
      this.r = m.round;
      this.n = 0;
      this.t = 0;
      this.w.onKill = (u, by) => {
        scoreKill(this.P, u, by, m.scoring);
        const a = this.w.alive();
        if (a.length <= 1 && !this.done) {
          this.done = true;
          const win = a[0]?.p || u.p;
          if (this.P[0].tm)
            for (const p of this.P)
              if (p.team === win.team) p.score++;
              else win.score++;
          this.end = this.P.map(p => p.score);
          this.endTick = this.n;
          this.tx({ t: 'roundEnd', scores: this.end, winner: this.P.indexOf(win) });
          this.tx({ t: 'next' });
        }
      };
      this.brain = new Bot(this.me, { ...this.w, rnd: Math.random, ready: () => false }, 'hard');
    }
    if (m.t === 'f' && this.w && m.r === this.r) {
      const now = performance.now();
      if (this.t) this.gapMax = Math.max(this.gapMax, now - this.t);
      this.t = now;
      for (const p of m.f) this.step(unpack(p, this.last, this.P.length));
    }
  }
  step(fr) {
    // то же, что stepGame/applyFrame в game.js
    this.ticks++;
    if (this.done) return;
    const w = this.w;
    this.n++;
    this.P.forEach((p, i) => {
      if (p.bot) return;
      const u = p.u,
        f = fr[i] || [0, 0, 0, 0, 0, 0];
      u.mx = f[0];
      u.mz = f[1];
      u.ax = f[2];
      u.az = f[3];
      if (f[5]) this.buf.set(u, { k: f[5], t: 17 });
      const b = this.buf.get(u);
      if (b) {
        if (w.tryCast(u, b.k, u.ax, u.az)) this.buf.delete(u);
        else if (--b.t <= 0) this.buf.delete(u);
      }
      if (f[4] && w.ready(u, 'A')) w.tryCast(u, 'A', u.ax, u.az);
    });
    for (const u of w.units) u.bot?.update(1 / 60);
    w.step(1 / 60);
    if (this.n % 60 === 0) this.hash.set(this.r + ':' + this.n, hashWorld(w));
    if (this.n % 300 === 0) this.tx({ t: 'hash', n: this.n, h: hashWorld(w) });
  }
  send() {
    if (!this.input || !this.w || this.done || this.me.dead) return;
    const t = this.w
      .foes(this.me)
      .sort((a, b) => Math.hypot(a.x - this.me.x, a.z - this.me.z) - Math.hypot(b.x - this.me.x, b.z - this.me.z))[0];
    if (!t) return;
    const l = Math.hypot(this.me.x, this.me.z) || 1,
      a = Math.random() * 6.28;
    this.tx({
      t: 'i',
      f: cleanInput([
        (-this.me.x / l) * 0.6 + Math.sin(a) * 0.4,
        (-this.me.z / l) * 0.6 + Math.cos(a) * 0.4,
        t.x,
        t.z,
        1,
        Math.random() < 0.1 ? 'QEFRB'[(Math.random() * 5) | 0] : 0,
      ]),
    });
  }
}
const a = new Client('ПК'),
  b = new Client('Ноутбук'),
  c = new Client('Третий');
await Promise.all([a.ready, b.ready, c.ready]);
await S(100);
a.tx({ t: 'create', name: 'x' });
await S(100);
chk('старая вкладка получает просьбу обновиться', /перезагрузи/.test(a.err || ''));
a.tx({ t: 'create', v: PROTO, name: 'ПК', settings: { size: 5, fill: true, goal: 10 } });
await S(100);
for (const x of [b, c]) x.tx({ t: 'join', v: PROTO, code: a.room.code, name: x.name });
await S(100);
a.tx({ t: 'startMatch' });
await S(100);
a.tx({ t: 'startPick' });
await S(4500);
const rate = async (n, sec = 4) => {
  // меряем только живой бой: конец раунда посреди замера — не фриз
  while (!a.w || a.done || !a.t) await S(20);
  a.gapMax = 0;
  a.t = 0;
  const t = a.ticks,
    r = a.r,
    t0 = performance.now();
  a.bytes = a.msgs = 0;
  while (performance.now() - t0 < sec * 1000 && !a.done && a.r === r) await S(5);
  const T = (performance.now() - t0) / 1000,
    v = (a.ticks - t) / T,
    cut = a.done || a.r !== r;
  if (cut && T < 1.5) {
    console.log('     раунд закончился через', T.toFixed(1), 'с — меряю в следующем');
    return rate(n, sec);
  }
  chk(
    n,
    v > 56 && v < 64 && a.gapMax < 120,
    `${v.toFixed(1)} шагов/с за ${T.toFixed(1)} с${cut ? ' (раунд закончился)' : ''}, худшая пауза ${a.gapMax.toFixed(0)} мс, ${(a.bytes / T / 1024).toFixed(1)} КБ/с, ${(a.msgs / T).toFixed(0)} сообщ/с`,
  );
};
await rate('все активны');
b.input = false;
await rate('ноутбук молчит (свёрнут)');
b.input = true;
b.ws._socket.pause();
await S(3000);
await rate('ноутбук завис, не читает сеть');
b.ws._socket.resume();
await rate('ноутбук вернулся');
await S(200);
chk('вернувшийся догнал остальных', Math.abs(a.n - b.n) <= 3, `${a.n} / ${b.n}`);
c.ws._socket.write(Buffer.from([0xff, 0xff, 0xff]));
await S(300);
await rate('у третьего битый пакет и обрыв');
const t0 = Date.now();
while (a.rounds < 3 && a.room.phase !== 'finished' && Date.now() - t0 < 400000) await S(500);
let n = 0,
  bad = 0;
for (const [k, h] of a.hash)
  if (b.hash.has(k)) {
    n++;
    if (b.hash.get(k) !== h) bad++;
  }
chk('бои у игроков совпадают', n > 60 && !bad, `сверено ${n}, расхождений ${bad}`);
chk('раунды сменяются', a.rounds >= 3 || a.room.phase === 'finished', `раундов ${a.rounds}`);
chk('сервер жив, в логах чисто', srv.exitCode === null && !log, log.slice(0, 300));
srv.kill();
console.log('ИТОГ:', ok ? 'всё работает' : 'есть ошибки');
process.exit(ok ? 0 : 1);
