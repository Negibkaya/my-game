// Сервер «Обвала»: отдаёт собранный index.html и ведёт онлайн.
// ВРЕМЯ БОЯ ВЕДЁТ СЕРВЕР: ровно 60 тиков/с, кадр уходит по расписанию и никогда не ждёт игроков.
// Ввод игрока — «последнее известное состояние»: опоздал — повторяем прошлое, молчит дольше IDLE_MS — герой стоит.
// Саму физику сервер не считает: клиенты симулируют бой у себя (одинаковый сид + одинаковые кадры = одинаковый бой, см. src/dmath.js).
// Запуск: npm run build && npm start (отдаёт корневой index.html)   (на Render: buildCommand «npm install --include=dev && npm run build», startCommand «npm start»)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { HEROES, HERO_IDS } from './src/heroes.js';
import { PROTO, TICK_MS, BATCH, INTRO_MS, cleanInput, pack } from './src/proto.js';
import { sanitizeBalance } from './src/balance.js';
import { MODES, BOT_LEVELS, cleanScoring, cleanSettings, reseat, startProblem, teamOf } from './src/modes.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const PICK_MS = 20000, TURN_MS = 10000, QUEUE_WAIT_MS = 12000, IDLE_MS = 600, RESULT_MS = 15000, ROUND_MAX_TICKS = 60 * 600, MAX_LATE = 15;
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
// очередь — по паре (режим, подсчёт): по очкам и по победам подбирают отдельно
const queues = new Map();
const queueOf = (mode, scoring) => { const k = mode + ':' + scoring; if (!queues.has(k)) queues.set(k, { mode, scoring, list: [], timer: null }); return queues.get(k); };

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

// Комната: seats — раскладка слотов лобби (индекс = цвет и команда), slots — состав текущего матча.
const memberById = (room, id) => room.members.find(m => m.id === id);
function seatView(room, seat, i, forClient) {
  if (!seat) return null;
  const score = room.slots?.find(x => x.color === i)?.score ?? null;
  if (seat.kind === 'bot') return { kind: 'bot', level: seat.level, name: seat.name, score };
  const m = memberById(room, seat.id);
  return { kind: 'human', id: seat.id, name: m?.name || 'Игрок', me: seat.id === forClient.id, host: seat.id === room.hostId, score };
}
function roomStateFor(room, forClient) {
  const players = room.phase === 'pick'
    ? room.slots.map(s => ({ id: s.id, name: s.name, bot: s.bot ? 1 : 0, gone: !!s.gone, ready: room.readyColors.has(s.color), turn: !!room.draft && room.draftOrder[room.turnIdx] === s.color, hero: room.picks[s.color] || null, score: s.score, color: s.color, team: s.team, me: s.id === forClient.id }))
    : [];
  return { t: 'room', code: room.code, phase: room.phase, hostId: room.hostId, isHost: room.hostId === forClient.id, settings: room.settings, seats: room.seats.map((x, i) => seatView(room, x, i, forClient)), timeLeft: room.phase === 'pick' ? Math.max(0, Math.ceil(((room.draft ? room.turnEndsAt : room.pickEndsAt) - Date.now()) / 1000)) : null, players };
}
function broadcastRoom(room) { for (const m of room.members) send(m, roomStateFor(room, m)); }

function genCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code = '';
  do { code = Array.from({ length: 5 }, () => abc[rndInt(abc.length)]).join(''); } while (rooms.has(code));
  return code;
}
function makeRoom(host, settings, quick = false) {
  const room = { code: genCode(), hostId: host.id, settings, quick, members: [host], seats: Array(settings.size).fill(null), phase: 'waiting', slots: null, picks: {}, readyColors: new Set(), draft: false, draftOrder: [], turnIdx: -1, turnEndsAt: 0, pickEndsAt: 0, round: 0, nextTick: 0, t0: 0, last: [], out: [], lastPickBcast: 0, reports: new Map(), ready: new Set(), endAt: 0, hashes: new Map(), desync: false };
  room.seats[0] = { kind: 'human', id: host.id };
  rooms.set(room.code, room); host.room = room;
  return room;
}
function botName(room) {
  const used = new Set([...room.members.map(m => m.name), ...room.seats.map(s => s?.name)]);
  return shuffled(BOT_NAMES.filter(n => !used.has(n)))[0] || 'Бот';
}
const newBot = (room, level) => ({ kind: 'bot', level: BOT_LEVELS[level] ? level : 'normal', name: botName(room) });
function addMember(room, c) { // первый открытый слот
  const i = room.seats.indexOf(null); if (i < 0) return false;
  room.seats[i] = { kind: 'human', id: c.id }; room.members.push(c); c.room = room; return true;
}
// действия со слотами: bot / open — только создатель; move — любой участник на свободное место
function seatAction(room, c, m) {
  if (room.phase !== 'waiting' && room.phase !== 'finished') return;
  const i = m.i | 0; if (i < 0 || i >= room.seats.length) return;
  const seat = room.seats[i], host = room.hostId === c.id;
  if (m.what === 'bot' && host && seat?.kind !== 'human') room.seats[i] = { ...newBot(room, m.level), ...(seat ? { name: seat.name } : {}) };
  else if (m.what === 'open' && host && seat?.kind === 'bot') room.seats[i] = null;
  else if (m.what === 'move' && !seat) { const from = room.seats.findIndex(s => s?.kind === 'human' && s.id === c.id); if (from >= 0) room.seats[from] = null; room.seats[i] = { kind: 'human', id: c.id }; }
  else return;
  resetMatch(room); broadcastRoom(room);
}
function resetMatch(room) { room.slots = null; room.round = 0; room.phase = 'waiting'; }
function changeSettings(room, c, raw) {
  if (room.hostId !== c.id || (room.phase !== 'waiting' && room.phase !== 'finished')) return;
  const next = cleanSettings({ ...room.settings, ...raw });
  if (next.size < room.members.length) { send(c, { t: 'error', msg: 'В лобби больше людей, чем мест в этом режиме.' }); return; }
  room.seats = reseat(room.seats, next.size); room.settings = next; resetMatch(room); broadcastRoom(room);
}
// Пик: picks[color] — черновой выбор, readyColors — кто уже залочил героя кнопкой «Готов» (перевыбрать нельзя).
// В командных режимах — драфт по очереди (команда 1, команда 2, …), таймер TURN_MS на ход; боты и ушедшие пикают мгновенно в свой ход.
const heroLocked = (room, hero, exceptColor) => room.slots.some(s => s.color !== exceptColor && room.readyColors.has(s.color) && room.picks[s.color] === hero);
const allReady = room => room.slots.every(s => room.readyColors.has(s.color));
const turnColor = room => room.draftOrder[room.turnIdx];
function randomFreeHero(room) { const used = new Set(room.slots.filter(s => room.readyColors.has(s.color)).map(s => room.picks[s.color]).filter(Boolean)); const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean)); const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group)); return free[rndInt(free.length)]; }
function autoReadySlot(room, s) { if (!room.picks[s.color] || heroLocked(room, room.picks[s.color], s.color)) room.picks[s.color] = randomFreeHero(room); room.readyColors.add(s.color); }
function advanceDraft(room) {
  for (;;) {
    room.turnIdx++;
    if (room.turnIdx >= room.draftOrder.length) { endPick(room); return; }
    const color = room.draftOrder[room.turnIdx], s = room.slots.find(x => x.color === color);
    if (!s || room.readyColors.has(color)) continue;
    if (s.bot || s.gone) { autoReadySlot(room, s); continue; }
    room.turnEndsAt = Date.now() + TURN_MS;
    return;
  }
}
function beginPick(room) {
  const prev = new Map((room.slots || []).map(s => [s.color, s.score]));
  if (room.settings.fill) room.seats.forEach((s, i) => { if (!s) room.seats[i] = newBot(room, 'normal'); });
  const tm = !!MODES[room.settings.mode].teams;
  room.slots = room.seats.map((s, i) => s && ({ id: s.kind === 'human' ? s.id : null, name: s.kind === 'human' ? memberById(room, s.id)?.name || 'Игрок' : s.name, bot: s.kind === 'bot' ? 1 : 0, level: s.level || 'normal', hero: null, score: prev.get(i) || 0, gone: false, color: i, team: teamOf(room.settings, i), tm })).filter(Boolean);
  room.picks = {}; room.readyColors = new Set(); room.draft = tm; room.draftOrder = []; room.turnIdx = -1; room.phase = 'pick'; room.pickEndsAt = Date.now() + PICK_MS;
  syncSlotGone(room);
  if (tm) { const byTeam = [[], []]; for (const s of room.slots) byTeam[s.team].push(s.color); for (let k = 0; k < Math.max(byTeam[0].length, byTeam[1].length); k++) { if (byTeam[0][k] != null) room.draftOrder.push(byTeam[0][k]); if (byTeam[1][k] != null) room.draftOrder.push(byTeam[1][k]); } advanceDraft(room); }
  else for (const s of room.slots) if (s.bot || s.gone) room.readyColors.add(s.color); // FFA: боты и ушедшие готовы сразу, герой им достанется при старте
  if (room.phase === 'pick') broadcastRoom(room);
}
function syncSlotGone(room) { if (room.slots) for (const s of room.slots) if (s.id != null && !room.members.some(m => m.id === s.id)) s.gone = true; }
function endPick(room) {
  const used = new Set();
  const take = preferred => { if (preferred && HERO_IDS.includes(preferred) && !used.has(preferred)) { used.add(preferred); return preferred; } const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean)); const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group)); const h = free[rndInt(free.length)]; used.add(h); return h; };
  for (const s of room.slots) if (s.gone && !s.bot) { const seat = room.seats[s.color]; s.bot = 1; s.level = seat?.kind === 'bot' ? seat.level : 'normal'; } // ушёл ещё на выборе героя — с этого раунда за него играет бот (все клиенты получат bot=1 в roundStart и честно его посчитают)
  for (const s of room.slots) s.hero = take(room.picks[s.color]);
  room.phase = 'playing'; room.round++; room.nextTick = 0; room.t0 = performance.now() + INTRO_MS; room.last = []; room.out = []; room.reports.clear(); room.ready.clear(); room.hashes.clear(); room.desync = false;
  for (const s of room.slots) s.in = { f: null, a: 0, q: [], at: 0 };
  const msg = { t: 'roundStart', mode: room.settings.mode, scoring: room.settings.scoring, seed: crypto.randomInt(0, 4294967296), theme: room.settings.theme >= 0 ? room.settings.theme : rndInt(3), round: room.round, goal: room.settings.goal, balance: serverBalance, scores: room.slots.map(s => s.score), players: room.slots.map(s => ({ id: s.id, name: s.name, bot: s.bot, hero: s.hero, level: s.level, color: s.color, team: s.team, tm: s.tm })) };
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
function queueNotify(key) { const Q = queues.get(key); if (!Q) return; for (const c of Q.list) send(c, { t: 'queue', inQueue: true, mode: Q.mode, scoring: Q.scoring, count: Q.list.length, size: MODES[Q.mode].size }); }
function startQuick(key) {
  const Q = queues.get(key), mode = Q.mode, size = MODES[mode].size;
  if (Q.timer) { clearTimeout(Q.timer); Q.timer = null; }
  const picked = Q.list.splice(0, size);
  if (!picked.length) return;
  for (const c of picked) { c.inQueue = null; send(c, { t: 'queue', inQueue: false }); }
  const settings = cleanSettings({ mode, size, fill: true, scoring: Q.scoring });
  const room = makeRoom(picked[0], settings, true);
  // людей раскладываем по командам поочерёдно
  const half = size / 2, order = MODES[mode].teams ? Array.from({ length: half }, (_, k) => [k, half + k]).flat() : [...Array(size).keys()];
  room.seats.fill(null);
  picked.forEach((c, k) => { room.seats[order[k]] = { kind: 'human', id: c.id }; if (k) room.members.push(c); c.room = room; });
  beginPick(room);
}
function armQueueTimer(key) {
  const Q = queues.get(key); if (!Q || Q.timer) return;
  Q.timer = setTimeout(() => { Q.timer = null; if (Q.list.length >= 2) startQuick(key); else if (Q.list.length === 1) armQueueTimer(key); }, QUEUE_WAIT_MS);
}
function leaveRoom(c) {
  const room = c.room; if (!room) return; c.room = null;
  room.members = room.members.filter(m => m !== c);
  if (!room.members.length) { rooms.delete(room.code); return; }
  if (room.hostId === c.id) room.hostId = room.members[0].id;
  const i = room.seats.findIndex(s => s?.kind === 'human' && s.id === c.id), live = room.phase === 'playing' || room.phase === 'ending' || room.phase === 'pick';
  if (i >= 0) room.seats[i] = live ? newBot(room, 'normal') : null; // посреди матча место занимает бот, чтобы команды остались равными
  if (live) syncSlotGone(room);
  if (live) for (const m of room.members) send(m, { t: 'gone', id: c.id }); // остальные перечеркнут портрет; бот подхватит со следующего раунда (место в seats уже занято ботом)
  if (room.phase === 'pick' && i >= 0) { // ушёл прямо на пике: в драфте его ход автопикается и идёт дальше, в FFA он считается готовым
    if (room.draft) { if (turnColor(room) === i) advanceDraft(room); } else { room.readyColors.add(i); if (allReady(room)) endPick(room); }
  }
  if (room.phase === 'waiting' || room.phase === 'finished' || room.phase === 'pick') broadcastRoom(room);
}
function removeFromQueue(c) { const key = c.inQueue; if (!key) return; const q = queues.get(key)?.list || [], i = q.indexOf(c); if (i >= 0) q.splice(i, 1); c.inQueue = null; queueNotify(key); }
const onlineNotify = () => { for (const x of clients.values()) send(x, { t: 'online', n: clients.size }); };

wss.on('connection', ws => {
  const c = { id: nextId++, name: 'Игрок', ws, room: null, inQueue: null, lastPong: Date.now(), lastPing: 0 };
  clients.set(ws, c);
  ws.on('error', () => { }); // без обработчика обрыв одного клиента ронял бы весь сервер
  ws.on('pong', () => { c.lastPong = Date.now(); });
  send(c, { t: 'welcome', id: c.id, balance: serverBalance });
  onlineNotify();
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    try {
      if ((m.t === 'queue' || m.t === 'create' || m.t === 'join') && m.v !== PROTO) { send(c, { t: 'error', msg: 'Игра обновилась — перезагрузи страницу (Ctrl+F5).' }); return; }
      if (m.t === 'queue') {
        c.name = cleanName(m.name); leaveRoom(c); removeFromQueue(c);
        const mode = MODES[m.mode] ? m.mode : 'ffa', scoring = cleanScoring(mode, m.scoring), Q = queueOf(mode, scoring), key = mode + ':' + scoring;
        Q.list.push(c); c.inQueue = key; queueNotify(key); armQueueTimer(key);
        if (Q.list.length >= MODES[mode].size) startQuick(key);
      } else if (m.t === 'queueCancel') {
        removeFromQueue(c); send(c, { t: 'queue', inQueue: false });
      } else if (m.t === 'create') {
        c.name = cleanName(m.name); leaveRoom(c); removeFromQueue(c);
        broadcastRoom(makeRoom(c, cleanSettings(m.settings || {})));
      } else if (m.t === 'join') {
        c.name = cleanName(m.name); leaveRoom(c); removeFromQueue(c);
        const room = rooms.get(String(m.code || '').toUpperCase());
        if (!room) { send(c, { t: 'error', msg: 'Лобби с таким кодом нет.' }); return; }
        if (room.phase !== 'waiting' && room.phase !== 'finished') { send(c, { t: 'error', msg: 'Матч в этом лобби уже идёт.' }); return; }
        if (!addMember(room, c)) { send(c, { t: 'error', msg: 'Свободных слотов нет.' }); return; }
        broadcastRoom(room);
      } else if (m.t === 'seat') {
        if (c.room) seatAction(c.room, c, m);
      } else if (m.t === 'settings') {
        if (c.room) changeSettings(c.room, c, m.settings || {});
      } else if (m.t === 'startMatch') {
        const room = c.room; if (!room || room.hostId !== c.id || (room.phase !== 'waiting' && room.phase !== 'finished')) return;
        const problem = startProblem(room.settings, room.seats);
        if (problem) { send(c, { t: 'error', msg: problem }); return; }
        if (room.phase === 'finished') { room.slots = null; room.round = 0; }
        beginPick(room);
      } else if (m.t === 'startPick') {
        const room = c.room; if (room && room.phase === 'pick' && room.hostId === c.id) endPick(room);
      } else if (m.t === 'pick') { // черновой выбор: до «Готов» можно перевыбрать; залоченного другим героя выбрать нельзя
        const room = c.room; if (!room || room.phase !== 'pick' || !HERO_IDS.includes(m.hero)) return;
        const slot = room.slots.find(s => s.id === c.id);
        if (!slot || slot.gone || room.readyColors.has(slot.color)) return;
        if (room.draft && turnColor(room) !== slot.color) return;
        if (heroLocked(room, m.hero, slot.color)) return;
        room.picks[slot.color] = m.hero; broadcastRoom(room);
      } else if (m.t === 'ready') { // «Готов»: пик закреплён. FFA стартует когда готовы все; драфт — ход переходит дальше
        const room = c.room; if (!room || room.phase !== 'pick') return;
        const slot = room.slots.find(s => s.id === c.id);
        if (!slot || slot.gone || room.readyColors.has(slot.color)) return;
        if (room.draft && turnColor(room) !== slot.color) return;
        const hero = room.picks[slot.color]; if (!hero || heroLocked(room, hero, slot.color)) return;
        room.readyColors.add(slot.color);
        if (room.draft) advanceDraft(room); else if (allReady(room)) endPick(room);
        if (room.phase === 'pick') broadcastRoom(room);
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
  ws.on('close', () => { removeFromQueue(c); leaveRoom(c); clients.delete(ws); onlineNotify(); });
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
      if (room.draft) { if (now >= room.turnEndsAt) { const s = room.slots.find(x => x.color === turnColor(room)); if (s) autoReadySlot(room, s); advanceDraft(room); } } // ход истёк: текущий выбор (или случайный) лочится, ход дальше
      else if (now >= room.pickEndsAt) endPick(room); // FFA: общий таймер — неготовые играют тем, что выбрали, или случайным
      if (room.phase === 'pick' && now - room.lastPickBcast > 250) { room.lastPickBcast = now; broadcastRoom(room); }
    } else if (room.phase === 'ending' && (now >= room.endAt || room.members.every(x => room.ready.has(x.id)))) finishRound(room);
  }
}, 8);

server.listen(PORT, '0.0.0.0', () => console.log('Обвал: http://0.0.0.0:' + PORT));
