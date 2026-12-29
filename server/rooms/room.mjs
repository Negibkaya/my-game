import { send } from '../network/transport.mjs';
import { rooms } from '../state/registry.mjs';
import { rndInt, shuffled } from '../utils.mjs';
import { BOT_NAMES } from '../config.mjs';
import { BOT_LEVELS, cleanSettings, reseat } from '../../src/shared/modes.js';
import { allReady, turnColor, advanceDraft, syncSlotGone, endPick } from './draft.mjs';

// Комната: seats — раскладка слотов лобби (индекс = цвет и команда), slots — состав текущего матча.
export const memberById = (room, id) => room.members.find(m => m.id === id);
export function seatView(room, seat, i, forClient) {
  if (!seat) return null;
  const score = room.slots?.find(x => x.color === i)?.score ?? null;
  if (seat.kind === 'bot') return { kind: 'bot', level: seat.level, name: seat.name, score };
  const m = memberById(room, seat.id);
  return { kind: 'human', id: seat.id, name: m?.name || 'Игрок', me: seat.id === forClient.id, host: seat.id === room.hostId, score };
}
export function roomStateFor(room, forClient) {
  const players =
    room.phase === 'pick'
      ? room.slots.map(s => ({
          id: s.id,
          name: s.name,
          bot: s.bot ? 1 : 0,
          gone: !!s.gone,
          ready: room.readyColors.has(s.color),
          turn: !!room.draft && room.draftOrder[room.turnIdx] === s.color,
          hero: room.picks[s.color] || null,
          skin: memberById(room, s.id)?.skins?.[room.picks[s.color]] || null,
          score: s.score,
          color: s.color,
          team: s.team,
          me: s.id === forClient.id,
        }))
      : [];
  return {
    t: 'room',
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    isHost: room.hostId === forClient.id,
    settings: room.settings,
    seats: room.seats.map((x, i) => seatView(room, x, i, forClient)),
    timeLeft: room.phase === 'pick' ? Math.max(0, Math.ceil(((room.draft ? room.turnEndsAt : room.pickEndsAt) - Date.now()) / 1000)) : null,
    players,
  };
}
export function broadcastRoom(room) {
  for (const m of room.members) send(m, roomStateFor(room, m));
}
export function genCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = Array.from({ length: 5 }, () => abc[rndInt(abc.length)]).join('');
  } while (rooms.has(code));
  return code;
}
export function makeRoom(host, settings, quick = false) {
  const room = {
    code: genCode(),
    hostId: host.id,
    settings,
    quick,
    members: [host],
    seats: Array(settings.size).fill(null),
    phase: 'waiting',
    slots: null,
    picks: {},
    readyColors: new Set(),
    draft: false,
    draftOrder: [],
    turnIdx: -1,
    turnEndsAt: 0,
    pickEndsAt: 0,
    round: 0,
    nextTick: 0,
    t0: 0,
    last: [],
    out: [],
    lastPickBcast: 0,
    reports: new Map(),
    ready: new Set(),
    endAt: 0,
    hashes: new Map(),
    desync: false,
  };
  room.seats[0] = { kind: 'human', id: host.id };
  rooms.set(room.code, room);
  host.room = room;
  return room;
}
export function botName(room) {
  const used = new Set([...room.members.map(m => m.name), ...room.seats.map(s => s?.name)]);
  return shuffled(BOT_NAMES.filter(n => !used.has(n)))[0] || 'Бот';
}
export const newBot = (room, level) => ({ kind: 'bot', level: BOT_LEVELS[level] ? level : 'normal', name: botName(room) });
export function addMember(room, c) {
  // первый открытый слот
  const i = room.seats.indexOf(null);
  if (i < 0) return false;
  room.seats[i] = { kind: 'human', id: c.id };
  room.members.push(c);
  c.room = room;
  return true;
}
// действия со слотами: bot / open — только создатель; move — любой участник на свободное место
export function seatAction(room, c, m) {
  if (room.phase !== 'waiting' && room.phase !== 'finished') return;
  const i = m.i | 0;
  if (i < 0 || i >= room.seats.length) return;
  const seat = room.seats[i],
    host = room.hostId === c.id;
  if (m.what === 'bot' && host && seat?.kind !== 'human')
    room.seats[i] = { ...newBot(room, m.level), ...(seat ? { name: seat.name } : {}) };
  else if (m.what === 'open' && host && seat?.kind === 'bot') room.seats[i] = null;
  else if (m.what === 'move' && !seat) {
    const from = room.seats.findIndex(s => s?.kind === 'human' && s.id === c.id);
    if (from >= 0) room.seats[from] = null;
    room.seats[i] = { kind: 'human', id: c.id };
  } else return;
  resetMatch(room);
  broadcastRoom(room);
}
export function resetMatch(room) {
  room.slots = null;
  room.round = 0;
  room.phase = 'waiting';
}
export function changeSettings(room, c, raw) {
  if (room.hostId !== c.id || (room.phase !== 'waiting' && room.phase !== 'finished')) return;
  const next = cleanSettings({ ...room.settings, ...raw });
  if (next.size < room.members.length) {
    send(c, { t: 'error', msg: 'В лобби больше людей, чем мест в этом режиме.' });
    return;
  }
  room.seats = reseat(room.seats, next.size);
  room.settings = next;
  resetMatch(room);
  broadcastRoom(room);
}
export function leaveRoom(c) {
  const room = c.room;
  if (!room) return;
  c.room = null;
  room.members = room.members.filter(m => m !== c);
  if (!room.members.length) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === c.id) room.hostId = room.members[0].id;
  const i = room.seats.findIndex(s => s?.kind === 'human' && s.id === c.id),
    live = room.phase === 'playing' || room.phase === 'ending' || room.phase === 'pick';
  if (i >= 0) room.seats[i] = live ? newBot(room, 'normal') : null; // посреди матча место занимает бот, чтобы команды остались равными
  if (live) syncSlotGone(room);
  if (live) for (const m of room.members) send(m, { t: 'gone', id: c.id }); // остальные перечеркнут портрет; бот подхватит со следующего раунда (место в seats уже занято ботом)
  if (room.phase === 'pick' && i >= 0) {
    // ушёл прямо на пике: в драфте его ход автопикается и идёт дальше, в FFA он считается готовым
    if (room.draft) {
      if (turnColor(room) === i) advanceDraft(room);
    } else {
      room.readyColors.add(i);
      if (allReady(room)) endPick(room);
    }
  }
  if (room.phase === 'waiting' || room.phase === 'finished' || room.phase === 'pick') broadcastRoom(room);
}
