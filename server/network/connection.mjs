import { onChat } from '../chat/chat.mjs';
import { clients, rooms, queueOf } from '../state/registry.mjs';
import { send, wss } from './transport.mjs';
import { HERO_IDS } from '../../src/content/heroes/index.js';
import { PROTO } from '../../src/shared/protocol.js';
import { sanitizeBalance } from '../../src/core/balance/balance.js';
import { MODES, cleanScoring, cleanSettings, startProblem } from '../../src/shared/modes.js';
import { RESULT_MS } from '../config.mjs';
import { state } from '../state/mutable.mjs';
import { saveBalanceFile } from '../state/balance-store.mjs';
import { isAdminName, cleanName } from '../utils.mjs';
import { broadcastRoom, makeRoom, addMember, seatAction, changeSettings, leaveRoom } from '../rooms/room.mjs';
import { heroLocked, allReady, turnColor, advanceDraft, beginPick, endPick } from '../rooms/draft.mjs';
import { onInput, flush, checkHash } from '../match/match-clock.mjs';
import { queueNotify, startQuick, armQueueTimer, removeFromQueue } from '../matchmaking/queue.mjs';
import { loopMax, loopPrev } from '../timers.mjs';

export const onlineNotify = () => {
  for (const x of clients.values()) send(x, { t: 'online', n: clients.size });
};
wss.on('connection', ws => {
  const c = { id: state.nextId++, name: 'Игрок', ws, room: null, inQueue: null, lastPong: Date.now(), lastPing: 0 };
  clients.set(ws, c);
  ws.on('error', () => {}); // без обработчика обрыв одного клиента ронял бы весь сервер
  ws.on('pong', () => {
    c.lastPong = Date.now();
  });
  send(c, { t: 'welcome', id: c.id, balance: state.serverBalance });
  onlineNotify();
  ws.on('message', raw => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    try {
      if ((m.t === 'queue' || m.t === 'create' || m.t === 'join') && m.v !== PROTO) {
        send(c, { t: 'error', msg: 'Игра обновилась — перезагрузи страницу (Ctrl+F5).' });
        return;
      }
      if (m.t === 'queue') {
        c.name = cleanName(m.name);
        leaveRoom(c);
        removeFromQueue(c);
        const mode = MODES[m.mode] ? m.mode : 'ffa',
          scoring = cleanScoring(mode, m.scoring),
          Q = queueOf(mode, scoring),
          key = mode + ':' + scoring;
        Q.list.push(c);
        c.inQueue = key;
        queueNotify(key);
        armQueueTimer(key);
        if (Q.list.length >= MODES[mode].size) startQuick(key);
      } else if (m.t === 'queueCancel') {
        removeFromQueue(c);
        send(c, { t: 'queue', inQueue: false });
      } else if (m.t === 'create') {
        c.name = cleanName(m.name);
        leaveRoom(c);
        removeFromQueue(c);
        broadcastRoom(makeRoom(c, cleanSettings(m.settings || {})));
      } else if (m.t === 'join') {
        c.name = cleanName(m.name);
        leaveRoom(c);
        removeFromQueue(c);
        const room = rooms.get(String(m.code || '').toUpperCase());
        if (!room) {
          send(c, { t: 'error', msg: 'Лобби с таким кодом нет.' });
          return;
        }
        if (room.phase !== 'waiting' && room.phase !== 'finished') {
          send(c, { t: 'error', msg: 'Матч в этом лобби уже идёт.' });
          return;
        }
        if (!addMember(room, c)) {
          send(c, { t: 'error', msg: 'Свободных слотов нет.' });
          return;
        }
        broadcastRoom(room);
      } else if (m.t === 'seat') {
        if (c.room) seatAction(c.room, c, m);
      } else if (m.t === 'settings') {
        if (c.room) changeSettings(c.room, c, m.settings || {});
      } else if (m.t === 'startMatch') {
        const room = c.room;
        if (!room || room.hostId !== c.id || (room.phase !== 'waiting' && room.phase !== 'finished')) return;
        const problem = startProblem(room.settings, room.seats);
        if (problem) {
          send(c, { t: 'error', msg: problem });
          return;
        }
        if (room.phase === 'finished') {
          room.slots = null;
          room.round = 0;
        }
        beginPick(room);
      } else if (m.t === 'startPick') {
        const room = c.room;
        if (room && room.phase === 'pick' && room.hostId === c.id) endPick(room);
      } else if (m.t === 'pick') {
        // черновой выбор: до «Готов» можно перевыбрать; залоченного другим героя выбрать нельзя
        const room = c.room;
        if (!room || room.phase !== 'pick' || !HERO_IDS.includes(m.hero)) return;
        const slot = room.slots.find(s => s.id === c.id);
        if (!slot || slot.gone || room.readyColors.has(slot.color)) return;
        if (room.draft && turnColor(room) !== slot.color) return;
        if (heroLocked(room, m.hero, slot.color)) return;
        room.picks[slot.color] = m.hero;
        broadcastRoom(room);
      } else if (m.t === 'ready') {
        // «Готов»: пик закреплён. FFA стартует когда готовы все; драфт — ход переходит дальше
        const room = c.room;
        if (!room || room.phase !== 'pick') return;
        const slot = room.slots.find(s => s.id === c.id);
        if (!slot || slot.gone || room.readyColors.has(slot.color)) return;
        if (room.draft && turnColor(room) !== slot.color) return;
        const hero = room.picks[slot.color];
        if (!hero || heroLocked(room, hero, slot.color)) return;
        room.readyColors.add(slot.color);
        if (room.draft) advanceDraft(room);
        else if (allReady(room)) endPick(room);
        if (room.phase === 'pick') broadcastRoom(room);
      } else if (m.t === 'i') {
        const room = c.room;
        if (!room || room.phase !== 'playing') return;
        const slot = room.slots.find(s => s.id === c.id);
        if (slot) onInput(slot, m.f);
      } else if (m.t === 'chat') {
        onChat(c, m);
      } else if (m.t === 'ping') {
        send(c, { t: 'pong', c: m.c, lag: Math.round(Math.max(loopMax, loopPrev)) });
      } else if (m.t === 'hash') {
        if (c.room?.phase === 'playing') checkHash(c.room, m);
      } else if (m.t === 'roundEnd') {
        // бой закончился у этого клиента; он одинаков у всех, значит последний нужный тик уже разослан
        const room = c.room,
          n = room?.slots?.length;
        if (!room || (room.phase !== 'playing' && room.phase !== 'ending') || room.reports.has(c.id)) return;
        if (
          !Array.isArray(m.scores) ||
          m.scores.length !== n ||
          !m.scores.every(x => Number.isInteger(x) && x >= 0 && x < 1000) ||
          !(m.winner >= 0 && m.winner < n)
        )
          return;
        room.reports.set(c.id, { scores: m.scores, winner: m.winner | 0 });
        if (room.phase === 'playing') {
          room.phase = 'ending';
          room.endAt = Date.now() + RESULT_MS;
          flush(room);
        }
      } else if (m.t === 'next') {
        // игрок посмотрел итоги и готов к выбору героя
        const room = c.room;
        if (room?.phase === 'ending') room.ready.add(c.id);
      } else if (m.t === 'leave') {
        leaveRoom(c);
      } else if (m.t === 'setBalance') {
        // админ-панель: тот же гейт, что и в клиенте, — ник Negibkiy
        if (!isAdminName(c.name)) {
          send(c, { t: 'error', msg: 'Админ-панель доступна только для ника Negibkiy.' });
          return;
        }
        state.serverBalance = sanitizeBalance(m.balance);
        saveBalanceFile();
        for (const x of clients.values()) send(x, { t: 'balance', balance: state.serverBalance });
      }
    } catch (e) {
      console.error('handler error', e);
    }
  });
  ws.on('close', () => {
    removeFromQueue(c);
    leaveRoom(c);
    clients.delete(ws);
    onlineNotify();
  });
});
