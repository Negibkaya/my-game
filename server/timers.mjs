import { clients, rooms } from './state/registry.mjs';
import { broadcastRoom } from './rooms/room.mjs';
import { turnColor, autoReadySlot, advanceDraft, endPick } from './rooms/draft.mjs';
import { finishRound, runClock } from './match/match-clock.mjs';

setInterval(() => {
  const t = Date.now();
  for (const c of clients.values()) {
    if (t - c.lastPong > 30000) {
      try {
        c.ws.terminate();
      } catch {}
      continue;
    }
    try {
      c.ws.ping();
    } catch {}
  }
}, 10000);
// насколько опаздывает сам сервер (на бесплатном тарифе CPU урезан): видно в F3 у игрока и в логах Render
export let loopLast = performance.now();
export let loopMax = 0;
export let loopPrev = 0;
setInterval(() => {
  if (loopMax > 100)
    console.warn(`СЕРВЕР ПОДВИСАЛ: до ${Math.round(loopMax)} мс за последние 5 с (комнат: ${rooms.size}, игроков: ${clients.size})`);
  loopPrev = loopMax;
  loopMax = 0;
}, 5000);
setInterval(() => {
  // часы боёв и таймеры фаз
  const now = Date.now(),
    pn = performance.now();
  loopMax = Math.max(loopMax, pn - loopLast - 8);
  loopLast = pn;
  for (const room of rooms.values()) {
    if (room.phase === 'playing') runClock(room, pn);
    else if (room.phase === 'pick') {
      if (room.draft) {
        if (now >= room.turnEndsAt) {
          const s = room.slots.find(x => x.color === turnColor(room));
          if (s) autoReadySlot(room, s);
          advanceDraft(room);
        }
      } // ход истёк: текущий выбор (или случайный) лочится, ход дальше
      else if (now >= room.pickEndsAt) endPick(room); // FFA: общий таймер — неготовые играют тем, что выбрали, или случайным
      if (room.phase === 'pick' && now - room.lastPickBcast > 250) {
        room.lastPickBcast = now;
        broadcastRoom(room);
      }
    } else if (room.phase === 'ending' && (now >= room.endAt || room.members.every(x => room.ready.has(x.id)))) finishRound(room);
  }
}, 8);
