// Сервер «Обвала»: отдаёт собранный index.html и ведёт онлайн (lockstep).
// Сервер НЕ симулирует игру: он раздаёт сид раунда, фазы (ожидание/выбор героя) и ретранслирует инпуты тиков.
// Клиенты симулируют мир детерминированно у себя (одинаковый сид + одинаковые фреймы = одинаковый бой).
// Запуск: npm run build && npm start   (на Render: buildCommand «npm install && npm run build», startCommand «npm start»)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { HERO_IDS } from './src/heroes.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const PICK_MS = 20000, QUEUE_SIZE = 6, QUEUE_WAIT_MS = 12000, FRAME_TIMEOUT_MS = 250, ACK_TIMEOUT_MS = 12000, FRAME_WINDOW = 120;
const BOT_NAMES = ['Гроза района', 'Мармелад', 'Тётя Зина', 'Кирпич', 'Шпрот', 'Барсук', 'Капитан Штиль', 'Пельмень', 'Лунатик', 'Сквозняк'];
const EMPTY = { mx: 0, mz: 0, ax: 0, az: 0, a: 0, press: null };

const indexPath = path.join(ROOT, 'index.html');
const server = http.createServer((req, res) => {
  fs.readFile(indexPath, (err, data) => {
    if (err) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Сначала выполни npm run build'); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); res.end(data);
  });
});
const wss = new WebSocketServer({ server });

let nextId = 1;
const clients = new Map(); // ws -> client
const rooms = new Map();   // code -> room
const queue = [];          // client[]
let queueTimer = null;

const sendRaw = (c, raw) => { if (c.ws.readyState !== 1) return; if (c.ws.bufferedAmount > 1024 * 1024) { try { c.ws.terminate(); } catch { } return; } c.ws.send(raw); };
const send = (c, o) => sendRaw(c, JSON.stringify(o));
const cleanName = n => { const s = String(n || '').replace(/[<>"&]/g, '').trim().slice(0, 16); return s || 'Игрок'; };
const rndInt = n => crypto.randomInt(n);
function shuffled(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rndInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function roomStateFor(room, forClient) {
  const inPickOrEnd = room.phase === 'pick' || room.phase === 'finished';
  const players = inPickOrEnd
    ? room.slots.map(s => ({ id: s.id, name: s.name, bot: s.bot ? 1 : 0, hero: room.phase === 'pick' ? (room.picks[s.id] || null) : s.hero, score: s.score, me: s.id === forClient.id }))
    : room.members.map(m => ({ id: m.id, name: m.name, bot: 0, hero: null, score: null, me: m.id === forClient.id }));
  return { t: 'room', code: room.code, phase: room.phase, hostId: room.hostId, isHost: room.hostId === forClient.id, settings: room.settings, timeLeft: room.phase === 'pick' ? Math.max(0, Math.ceil((room.pickEndsAt - Date.now()) / 1000)) : null, stats: { nextTick: room.nextTick, forcedFrames: room.forcedFrames || 0 }, players };
}
function broadcastRoom(room) { for (const m of room.members) send(m, roomStateFor(room, m)); }

function genCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code = '';
  do { code = Array.from({ length: 5 }, () => abc[rndInt(abc.length)]).join(''); } while (rooms.has(code));
  return code;
}
function makeRoom(host, settings, quick = false) {
  const room = { code: genCode(), hostId: host.id, settings, members: [host], phase: 'waiting', slots: null, picks: {}, pickEndsAt: 0, round: 0, frames: new Map(), frameAt: new Map(), nextTick: 0, tickStartedAt: Date.now(), lastBcastAt: 0, forcedFrames: 0, lastPickBcast: 0, acks: new Set(), ackScores: null, ackWinner: 0, ackAt: 0 };
  rooms.set(room.code, room); host.room = room;
  return room;
}
function beginPick(room) {
  const prevById = new Map((room.slots || []).map(s => [s.id, s.score]));
  const prevBotScores = (room.slots || []).filter(s => s.bot).map(s => s.score);
  const usedNames = new Set(room.members.map(m => m.name));
  const botNames = shuffled(BOT_NAMES.filter(n => !usedNames.has(n)));
  let bi = 0;
  const slots = room.members.map(m => ({ id: m.id, name: m.name, bot: 0, hero: null, score: prevById.get(m.id) || 0, gone: false, lag: false }));
  if (room.settings.fill || room.settings.quick) while (slots.length < room.settings.size) slots.push({ id: null, name: botNames[bi++] || ('Бот ' + (bi)), bot: 1, hero: null, score: prevBotScores[bi - 1] || 0, gone: false, lag: false });
  room.slots = slots; room.picks = {}; room.phase = 'pick'; room.pickEndsAt = Date.now() + PICK_MS;
  syncSlotGone(room);
  broadcastRoom(room);
}
function syncSlotGone(room) { if (room.slots) for (const s of room.slots) if (s.id != null && !room.members.some(m => m.id === s.id)) s.gone = true; }
function endPick(room) {
  const used = new Set();
  const take = preferred => { if (preferred && HERO_IDS.includes(preferred) && !used.has(preferred)) { used.add(preferred); return preferred; } const free = HERO_IDS.filter(h => !used.has(h)); const h = free[rndInt(free.length)]; used.add(h); return h; };
  for (const s of room.slots) s.hero = take(s.bot ? null : room.picks[s.id]);
  room.phase = 'playing'; room.round++; room.frames.clear(); room.frameAt.clear(); room.nextTick = 0; room.tickStartedAt = Date.now(); room.lastBcastAt = 0; for (const s of room.slots) s.lag = false; room.acks.clear(); room.ackScores = null;
  const msg = { t: 'roundStart', seed: crypto.randomInt(0, 4294967296), theme: rndInt(3), round: room.round, goal: room.settings.goal, scores: room.slots.map(s => s.score), players: room.slots.map(s => ({ id: s.id, name: s.name, bot: s.bot, hero: s.hero, level: 'normal' })) };
  const raw = JSON.stringify(msg); for (const m of room.members) sendRaw(m, raw);
}
function applyScores(room, scores) { if (room.slots && Array.isArray(scores)) room.slots.forEach((s, i) => { if (typeof scores[i] === 'number') s.score = scores[i]; }); }
function finishRound(room) {
  const winnerScore = room.ackScores?.[room.ackWinner] ?? 0;
  applyScores(room, room.ackScores);
  if (winnerScore >= room.settings.goal) { room.phase = 'finished'; broadcastRoom(room); }
  else beginPick(room);
}
function tryBroadcastFrame(room) {
  // Строгая последовательность: обрабатываем только текущий nextTick, затем сразу все уже собранные следующие.
  // Тики < nextTick уже отправлены (повторно не создаём/не шлём), тики > nextTick ждут своей очереди в room.frames.
  // Отстающий игрок (s.lag, выставляется по таймауту в интервале) временно получает пустой ввод и не тормозит остальных;
  // флаг снимается, когда от него придёт ввод актуального тика (см. обработчик input).
  if (!room.slots) return;
  while (true) {
    const arr = room.frames.get(room.nextTick);
    if (!arr) break;
    let ready = true, forced = false;
    for (let i = 0; i < room.slots.length; i++) {
      const s = room.slots[i];
      if (!arr[i]) {
        if (!s.bot && !s.gone && !s.lag) { ready = false; break; }
        if (!s.bot && !s.gone) forced = true;
        arr[i] = EMPTY;
      }
    }
    if (!ready) break;
    const nowMs = Date.now();
    if (room.nextTick > 0 && nowMs - (room.lastBcastAt || 0) < 15) return; // пейсинг ~60 тиков/с: быстрый клиент не может разогнать сервер
    if (forced) room.forcedFrames = (room.forcedFrames || 0) + 1;
    const cur = room.nextTick;
    room.frames.delete(cur); room.frameAt.delete(cur);
    const raw = JSON.stringify({ t: 'frame', tick: cur, frames: arr });
    for (const m of room.members) sendRaw(m, raw);
    room.nextTick++; room.tickStartedAt = Date.now(); room.lastBcastAt = nowMs;
  }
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
  if (room.phase === 'playing' || room.phase === 'pick') syncSlotGone(room);
  if (room.phase === 'playing') tryBroadcastFrame(room);
  if (room.phase === 'waiting' || room.phase === 'finished' || room.phase === 'pick') broadcastRoom(room);
}
function removeFromQueue(c) { const i = queue.indexOf(c); if (i >= 0) queue.splice(i, 1); c.inQueue = false; }

wss.on('connection', ws => {
  const c = { id: nextId++, name: 'Игрок', ws, room: null, inQueue: false, lastPong: Date.now(), lastPing: 0 };
  clients.set(ws, c);
  ws.on('pong', () => { c.lastPong = Date.now(); });
  send(c, { t: 'welcome', id: c.id });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    try {
      if (m.t === 'ping') {
        send(c, { t: 'pong', ts: m.ts });
      } else if (m.t === 'queue') {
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
      } else if (m.t === 'input') {
        const room = c.room; if (!room || room.phase !== 'playing' || !Number.isInteger(m.tick) || m.tick < 0) return;
        if (m.tick < room.nextTick) return; // уже отправлен — поздно, игнорируем
        if (m.tick > room.nextTick + FRAME_WINDOW) return; // слишком далёкое будущее — потенциальный мусор/флуд
        const idx = room.slots.findIndex(s => s.id === c.id); if (idx < 0) return;
        room.slots[idx].lag = false; // ввод актуального тика получен — игрок снова в строю
        if (!room.frames.has(m.tick)) { room.frames.set(m.tick, Array(room.slots.length).fill(null)); room.frameAt.set(m.tick, Date.now()); }
        const arr = room.frames.get(m.tick); if (!arr[idx]) arr[idx] = m.frame || EMPTY;
        tryBroadcastFrame(room);
      } else if (m.t === 'roundEnd') {
        const room = c.room; if (!room || room.phase !== 'playing' || room.acks.has(c.id)) return;
        room.acks.add(c.id);
        if (!room.ackScores) { room.ackScores = m.scores; room.ackWinner = m.winner; room.ackAt = Date.now(); }
        if (room.members.every(x => room.acks.has(x.id))) finishRound(room);
      } else if (m.t === 'leave') {
        leaveRoom(c);
      }
    } catch (e) { console.error('handler error', e); }
  });
  ws.on('close', () => { removeFromQueue(c); leaveRoom(c); clients.delete(ws); queueNotify(); });
});

setInterval(() => { // пинги, таймеры пика/кадров/подтверждений раундов
  for (const c of clients.values()) { const t = Date.now(); if (t - c.lastPong > 30000) { try { c.ws.terminate(); } catch { } continue; } if (t - c.lastPing > 10000) { c.lastPing = t; try { c.ws.ping(); } catch { } } }
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.phase === 'pick') {
      const allPicked = room.slots.every(s => s.bot || s.gone || room.picks[s.id]);
      if (allPicked || now >= room.pickEndsAt) endPick(room);
      else if (now - room.lastPickBcast > 250) { room.lastPickBcast = now; broadcastRoom(room); }
      continue;
    }
    if (room.phase === 'playing') {
      tryBroadcastFrame(room); // отпустить тик, отложенный пейсингом, даже если новых инпутов нет
      if (now - room.tickStartedAt > FRAME_TIMEOUT_MS) {
        // текущий тик не собрался вовремя: помечаем отсутствующих lag и досылаем кадр с пустым вводом для них
        const arr = room.frames.get(room.nextTick);
        room.slots?.forEach((s, i) => { if (!s.bot && !s.gone && !(arr && arr[i])) s.lag = true; });
        tryBroadcastFrame(room);
      }
      if (room.ackScores && room.members.length && room.members.every(x => room.acks.has(x.id))) finishRound(room);
      else if (room.ackScores && now - room.ackAt > ACK_TIMEOUT_MS) finishRound(room);
    }
  }
}, 25);

server.listen(PORT, '0.0.0.0', () => console.log('Обвал: http://0.0.0.0:' + PORT));
