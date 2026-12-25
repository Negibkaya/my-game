// Сервер «Обвала»: отдаёт собранный index.html и ведёт онлайн.
// ВРЕМЯ БОЯ ВЕДЁТ СЕРВЕР: ровно 60 тиков/с, кадр уходит по расписанию и никогда не ждёт игроков.
// Ввод игрока — «последнее известное состояние»: опоздал — повторяем прошлое, молчит дольше IDLE_MS — герой стоит.
// Саму физику сервер не считает: клиенты симулируют бой у себя (одинаковый сид + одинаковые кадры = одинаковый бой, см. src/dmath.js).
// Запуск: npm run build && npm start   (на Render: buildCommand «npm install && npm run build», startCommand «npm start»)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { HEROES, HERO_IDS } from './src/heroes.js';
import { PROTO, TICK_MS, BATCH, INTRO_MS, cleanInput, pack } from './src/proto.js';
import { sanitizeBalance } from './src/balance.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const PICK_MS = 20000, QUEUE_SIZE = 6, QUEUE_WAIT_MS = 12000, IDLE_MS = 600, RESULT_MS = 15000, ROUND_MAX_TICKS = 60 * 600, MAX_LATE = 15;
const BOT_NAMES = ['Гроза района', 'Мармелад', 'Тётя Зина', 'Кирпич', 'Шпрот', 'Барсук', 'Капитан Штиль', 'Пельмень', 'Лунатик', 'Сквозняк'];

const indexPath = path.join(ROOT, 'index.html');
const server = http.createServer((req, res) => {
  fs.readFile(indexPath, (err, data) => {
    if (err) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Сначала выполни npm run build'); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); res.end(data);
  });
});
const wss = new WebSocketServer({ server, maxPayload: 16384 });

let nextId = 1;
const clients = new Map(); // ws -> client
const rooms = new Map();   // code -> room
const queue = [];          // client[]
let queueTimer = null;

const send = (c, o) => { if (c.ws.readyState !== 1) return; if (c.ws.bufferedAmount > 1024 * 1024) { try { c.ws.terminate(); } catch { } return; } c.ws.send(JSON.stringify(o)); };
// базовый баланс из админ-панели: живёт в balance.json, раздаётся всем клиентам (иначе lockstep разойдётся)
const balPath = path.join(ROOT, 'balance.json');
let serverBalance = sanitizeBalance(null);
try { serverBalance = sanitizeBalance(JSON.parse(fs.readFileSync(balPath, 'utf8'))); } catch { }
function saveBalanceFile() { try { fs.writeFileSync(balPath, JSON.stringify(serverBalance, null, 1)); } catch (e) { console.error('balance.json', e); } }
const isAdminName = n => String(n || '').trim().toLowerCase() === 'negibkiy';
const cleanName = n => { const s = String(n || '').replace(/[<>"&]/g, '').trim().slice(0, 16); return s || 'Игрок'; };
const rndInt = n => crypto.randomInt(n);
function shuffled(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rndInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function roomStateFor(room, forClient) {
  const inPickOrEnd = room.phase === 'pick' || room.phase === 'finished';
  const players = inPickOrEnd
    ? room.slots.map(s => ({ id: s.id, name: s.name, bot: s.bot ? 1 : 0, hero: room.phase === 'pick' ? (room.picks[s.id] || null) : s.hero, score: s.score, me: s.id === forClient.id }))
    : room.members.map(m => ({ id: m.id, name: m.name, bot: 0, hero: null, score: null, me: m.id === forClient.id }));
  return { t: 'room', code: room.code, phase: room.phase, hostId: room.hostId, isHost: room.hostId === forClient.id, settings: room.settings, timeLeft: room.phase === 'pick' ? Math.max(0, Math.ceil((room.pickEndsAt - Date.now()) / 1000)) : null, players };
}
function broadcastRoom(room) { for (const m of room.members) send(m, roomStateFor(room, m)); }

function genCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code = '';
  do { code = Array.from({ length: 5 }, () => abc[rndInt(abc.length)]).join(''); } while (rooms.has(code));
  return code;
}
function makeRoom(host, settings, quick = false) {
  const room = { code: genCode(), hostId: host.id, settings, members: [host], phase: 'waiting', slots: null, picks: {}, pickEndsAt: 0, round: 0, nextTick: 0, t0: 0, last: [], out: [], lastPickBcast: 0, reports: new Map(), ready: new Set(), endAt: 0, hashes: new Map(), desync: false };
  rooms.set(room.code, room); host.room = room;
  return room;
}
function beginPick(room) {
  const prevById = new Map((room.slots || []).map(s => [s.id, s.score]));
  const prevBotScores = (room.slots || []).filter(s => s.bot).map(s => s.score);
  const usedNames = new Set(room.members.map(m => m.name));
  const botNames = shuffled(BOT_NAMES.filter(n => !usedNames.has(n)));
  let bi = 0;
  const slots = room.members.map(m => ({ id: m.id, name: m.name, bot: 0, hero: null, score: prevById.get(m.id) || 0, gone: false }));
  if (room.settings.fill || room.settings.quick) while (slots.length < room.settings.size) slots.push({ id: null, name: botNames[bi++] || ('Бот ' + (bi)), bot: 1, hero: null, score: prevBotScores[bi - 1] || 0, gone: false });
  room.slots = slots; room.picks = {}; room.phase = 'pick'; room.pickEndsAt = Date.now() + PICK_MS;
  syncSlotGone(room);
  broadcastRoom(room);
}
function syncSlotGone(room) { if (room.slots) for (const s of room.slots) if (s.id != null && !room.members.some(m => m.id === s.id)) s.gone = true; }
function endPick(room) {
  const used = new Set();
  const take = preferred => { if (preferred && HERO_IDS.includes(preferred) && !used.has(preferred)) { used.add(preferred); return preferred; } const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean)); const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group)); const h = free[rndInt(free.length)]; used.add(h); return h; };
  for (const s of room.slots) s.hero = take(s.bot ? null : room.picks[s.id]);
  room.phase = 'playing'; room.round++; room.nextTick = 0; room.t0 = performance.now() + INTRO_MS; room.last = []; room.out = []; room.reports.clear(); room.ready.clear(); room.hashes.clear(); room.desync = false;
  for (const s of room.slots) s.in = { f: null, a: 0, q: [], at: 0 };
  const msg = { t: 'roundStart', seed: crypto.randomInt(0, 4294967296), theme: rndInt(3), round: room.round, goal: room.settings.goal, balance: serverBalance, scores: room.slots.map(s => s.score), players: room.slots.map(s => ({ id: s.id, name: s.name, bot: s.bot, hero: s.hero, level: 'normal' })) };
  for (const m of room.members) send(m, msg);
}
function applyScores(room, scores) { if (room.slots && Array.isArray(scores)) room.slots.forEach((s, i) => { if (typeof scores[i] === 'number') s.score = scores[i]; }); }
function finishRound(room) {
  // итог раунда — тот, что прислало большинство
  const votes = new Map(); for (const r of room.reports.values()) { const k = JSON.stringify(r); votes.set(k, (votes.get(k) || 0) + 1); }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0], rep = best ? JSON.parse(best[0]) : null;
  const winnerScore = rep?.scores[rep.winner] ?? 0;
  if (rep) applyScores(room, rep.scores);
  if (winnerScore >= room.settings.goal) { room.phase = 'finished'; broadcastRoom(room); }
  else beginPick(room);
}
function onInput(slot, raw) {
  const f = cleanInput(raw), I = slot.in; if (f[5]) { if (I.q.length < 4) I.q.push(f[5]); f[5] = 0; }
  I.f = f; I.a |= f[4]; I.at = performance.now(); // I.a — «защёлка»: короткий клик между тиками не теряется
}
function slotFrame(s, now) {
  const I = s.in; if (s.bot || !I.f) return null;
  if (s.gone || now - I.at > IDLE_MS) { I.f = [0, 0, I.f[2], I.f[3], 0, 0]; I.a = 0; if (s.gone) I.q.length = 0; }
  const f = [...I.f]; f[4] = I.a | f[4]; f[5] = I.q.shift() || 0; I.a = 0; return f;
}
// отдаём накопленные тики; n — номер первого тика в пакете (по нему клиент измеряет неровность сети)
function flush(room) {
  if (!room.out.length) return;
  const msg = { t: 'f', r: room.round, n: room.nextTick - room.out.length, f: room.out }; room.out = []; for (const m of room.members) send(m, msg);
}
function runClock(room, now) {
  let due = Math.floor((now - room.t0) / TICK_MS) - room.nextTick;
  if (due > MAX_LATE) { room.t0 += (due - 1) * TICK_MS; due = 1; } // сам сервер подвис (сон/перегрузка) — сдвигаем часы, а не проматываем бой
  for (; due > 0; due--) { room.out.push(pack(room.slots.map(s => slotFrame(s, now)), room.last)); room.nextTick++; }
  if (room.out.length >= BATCH) flush(room);
  if (room.nextTick > ROUND_MAX_TICKS) finishRound(room);
}
function checkHash(room, m) { // сверка боёв у игроков: расхождение видно в логах сервера
  if (!Number.isInteger(m.n) || m.n > room.nextTick) return; const h = room.hashes.get(m.n);
  if (h === undefined) { room.hashes.set(m.n, m.h); if (room.hashes.size > 20) room.hashes.delete(room.hashes.keys().next().value); }
  else if (h !== m.h && !room.desync) { room.desync = true; console.warn(`РАССИНХРОН: комната ${room.code}, раунд ${room.round}, тик ${m.n}`); }
}
function queueNotify() { for (const c of queue) send(c, { t: 'queue', inQueue: true, text: `В очереди игроков: ${queue.length}. Ждём ${QUEUE_SIZE}…` }); }
function startQuick() {
  if (queueTimer) { clearTimeout(queueTimer); queueTimer = null; }
  const picked = queue.splice(0, QUEUE_SIZE);
  if (!picked.length) return;
  for (const c of picked) { c.inQueue = false; send(c, { t: 'queue', inQueue: false, text: '' }); }
  const room = makeRoom(picked[0], { size: QUEUE_SIZE, fill: true, goal: 20, quick: true }, true);
  for (const c of picked.slice(1)) { room.members.push(c); c.room = room; }
  beginPick(room);
}
function armQueueTimer() {
  if (queueTimer) clearTimeout(queueTimer);
  queueTimer = setTimeout(() => { queueTimer = null; if (queue.length >= 2) startQuick(); else if (queue.length === 1) { send(queue[0], { t: 'queue', inQueue: true, text: 'Пока никого нет — ждём ещё…' }); armQueueTimer(); } }, QUEUE_WAIT_MS);
}
function leaveRoom(c) {
  const room = c.room; if (!room) return; c.room = null;
  room.members = room.members.filter(m => m !== c);
  if (!room.members.length) { rooms.delete(room.code); return; }
  if (room.hostId === c.id) room.hostId = room.members[0].id;
  if (room.phase === 'playing' || room.phase === 'ending' || room.phase === 'pick') syncSlotGone(room);
  if (room.phase === 'waiting' || room.phase === 'finished' || room.phase === 'pick') broadcastRoom(room);
}
function removeFromQueue(c) { const i = queue.indexOf(c); if (i >= 0) queue.splice(i, 1); c.inQueue = false; }

wss.on('connection', ws => {
  const c = { id: nextId++, name: 'Игрок', ws, room: null, inQueue: false, lastPong: Date.now(), lastPing: 0 };
  clients.set(ws, c);
  ws.on('error', () => { }); // без обработчика обрыв одного клиента ронял бы весь сервер
  ws.on('pong', () => { c.lastPong = Date.now(); });
  send(c, { t: 'welcome', id: c.id, balance: serverBalance });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    try {
      if ((m.t === 'queue' || m.t === 'create' || m.t === 'join') && m.v !== PROTO) { send(c, { t: 'error', msg: 'Игра обновилась — перезагрузи страницу (Ctrl+F5).' }); return; }
      if (m.t === 'queue') {
        c.name = cleanName(m.name); leaveRoom(c);
        if (!queue.includes(c)) queue.push(c);
        c.inQueue = true; queueNotify(); armQueueTimer();
        if (queue.length >= QUEUE_SIZE) startQuick();
      } else if (m.t === 'queueCancel') {
        removeFromQueue(c); send(c, { t: 'queue', inQueue: false, text: '' }); queueNotify();
      } else if (m.t === 'create') {
        c.name = cleanName(m.name); leaveRoom(c); removeFromQueue(c);
        const st = m.settings || {};
        const room = makeRoom(c, { size: Math.min(6, Math.max(2, +st.size || 6)), fill: !!st.fill, goal: [10, 20, 30].includes(+st.goal) ? +st.goal : 20, quick: false });
        broadcastRoom(room);
      } else if (m.t === 'join') {
        c.name = cleanName(m.name); leaveRoom(c); removeFromQueue(c);
        const room = rooms.get(String(m.code || '').toUpperCase());
        if (!room) { send(c, { t: 'error', msg: 'Лобби с таким кодом нет.' }); return; }
        if (room.phase !== 'waiting') { send(c, { t: 'error', msg: 'Матч в этом лобби уже идёт.' }); return; }
        if (room.members.length >= room.settings.size) { send(c, { t: 'error', msg: 'Лобби заполнено.' }); return; }
        room.members.push(c); c.room = room; broadcastRoom(room);
      } else if (m.t === 'startMatch') {
        const room = c.room; if (!room || room.hostId !== c.id || (room.phase !== 'waiting' && room.phase !== 'finished')) return;
        if (room.members.length < 2 && !room.settings.fill) { send(c, { t: 'error', msg: 'Нужно минимум 2 игрока — или включи ботов-заполнение.' }); return; }
        if (room.phase === 'finished') { room.slots = null; room.round = 0; }
        beginPick(room);
      } else if (m.t === 'startPick') {
        const room = c.room; if (room && room.phase === 'pick' && room.hostId === c.id) endPick(room);
      } else if (m.t === 'pick') {
        const room = c.room; if (!room || room.phase !== 'pick' || !HERO_IDS.includes(m.hero)) return;
        room.picks[c.id] = m.hero; broadcastRoom(room);
        if (room.slots.every(s => s.bot || s.gone || room.picks[s.id])) endPick(room);
      } else if (m.t === 'i') {
        const room = c.room; if (!room || room.phase !== 'playing') return;
        const slot = room.slots.find(s => s.id === c.id); if (slot) onInput(slot, m.f);
      } else if (m.t === 'ping') {
        send(c, { t: 'pong', c: m.c, lag: Math.round(Math.max(loopMax, loopPrev)) });
      } else if (m.t === 'hash') {
        if (c.room?.phase === 'playing') checkHash(c.room, m);
      } else if (m.t === 'roundEnd') { // бой закончился у этого клиента; он одинаков у всех, значит последний нужный тик уже разослан
        const room = c.room, n = room?.slots?.length; if (!room || (room.phase !== 'playing' && room.phase !== 'ending') || room.reports.has(c.id)) return;
        if (!Array.isArray(m.scores) || m.scores.length !== n || !m.scores.every(x => Number.isInteger(x) && x >= 0 && x < 1000) || !(m.winner >= 0 && m.winner < n)) return;
        room.reports.set(c.id, { scores: m.scores, winner: m.winner | 0 });
        if (room.phase === 'playing') { room.phase = 'ending'; room.endAt = Date.now() + RESULT_MS; flush(room); }
      } else if (m.t === 'next') { // игрок посмотрел итоги и готов к выбору героя
        const room = c.room; if (room?.phase === 'ending') room.ready.add(c.id);
      } else if (m.t === 'leave') {
        leaveRoom(c);
      } else if (m.t === 'setBalance') { // админ-панель: тот же гейт, что и в клиенте, — ник Negibkiy
        if (!isAdminName(c.name)) { send(c, { t: 'error', msg: 'Админ-панель доступна только для ника Negibkiy.' }); return; }
        serverBalance = sanitizeBalance(m.balance); saveBalanceFile();
        for (const x of clients.values()) send(x, { t: 'balance', balance: serverBalance });
      }
    } catch (e) { console.error('handler error', e); }
  });
  ws.on('close', () => { removeFromQueue(c); leaveRoom(c); clients.delete(ws); queueNotify(); });
});

setInterval(() => { const t = Date.now(); for (const c of clients.values()) { if (t - c.lastPong > 30000) { try { c.ws.terminate(); } catch { } continue; } try { c.ws.ping(); } catch { } } }, 10000);
// насколько опаздывает сам сервер (на бесплатном тарифе CPU урезан): видно в F3 у игрока и в логах Render
let loopLast = performance.now(), loopMax = 0, loopPrev = 0;
setInterval(() => { if (loopMax > 100) console.warn(`СЕРВЕР ПОДВИСАЛ: до ${Math.round(loopMax)} мс за последние 5 с (комнат: ${rooms.size}, игроков: ${clients.size})`); loopPrev = loopMax; loopMax = 0; }, 5000);
setInterval(() => { // часы боёв и таймеры фаз
  const now = Date.now(), pn = performance.now();
  loopMax = Math.max(loopMax, pn - loopLast - 8); loopLast = pn;
  for (const room of rooms.values()) {
    if (room.phase === 'playing') runClock(room, pn);
    else if (room.phase === 'pick') {
      const allPicked = room.slots.every(s => s.bot || s.gone || room.picks[s.id]);
      if (allPicked || now >= room.pickEndsAt) endPick(room);
      else if (now - room.lastPickBcast > 250) { room.lastPickBcast = now; broadcastRoom(room); }
    } else if (room.phase === 'ending' && (now >= room.endAt || room.members.every(x => room.ready.has(x.id)))) finishRound(room);
  }
}, 8);

server.listen(PORT, '0.0.0.0', () => console.log('Обвал: http://0.0.0.0:' + PORT));
