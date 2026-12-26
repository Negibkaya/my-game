import { broadcastRoom } from '../rooms/room.mjs';
import { beginPick } from '../rooms/draft.mjs';
import { cleanInput, TICK_MS, BATCH, pack } from '../../src/shared/protocol.js';
import { IDLE_MS, ROUND_MAX_TICKS, MAX_LATE } from '../config.mjs';
import { send } from '../network/transport.mjs';

export function applyScores(room, scores) {
  if (room.slots && Array.isArray(scores))
    room.slots.forEach((s, i) => {
      if (typeof scores[i] === 'number') s.score = scores[i];
    });
}
export function finishRound(room) {
  // итог раунда — тот, что прислало большинство
  const votes = new Map();
  for (const r of room.reports.values()) {
    const k = JSON.stringify(r);
    votes.set(k, (votes.get(k) || 0) + 1);
  }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0],
    rep = best ? JSON.parse(best[0]) : null;
  const winnerScore = rep?.scores[rep.winner] ?? 0;
  if (rep) applyScores(room, rep.scores);
  if (winnerScore >= room.settings.goal) {
    room.phase = 'finished';
    broadcastRoom(room);
  } else beginPick(room);
}
export function onInput(slot, raw) {
  const f = cleanInput(raw),
    I = slot.in;
  if (f[5]) {
    if (I.q.length < 4) I.q.push(f[5]);
    f[5] = 0;
  }
  I.f = f;
  I.a |= f[4];
  I.at = performance.now(); // I.a — «защёлка»: короткий клик между тиками не теряется
}
export function slotFrame(s, now) {
  const I = s.in;
  if (s.bot || !I.f) return null;
  if (s.gone || now - I.at > IDLE_MS) {
    I.f = [0, 0, I.f[2], I.f[3], 0, 0];
    I.a = 0;
    if (s.gone) I.q.length = 0;
  }
  const f = [...I.f];
  f[4] = I.a | f[4];
  f[5] = I.q.shift() || 0;
  I.a = 0;
  return f;
}
// отдаём накопленные тики; n — номер первого тика в пакете (по нему клиент измеряет неровность сети)
export function flush(room) {
  if (!room.out.length) return;
  const msg = { t: 'f', r: room.round, n: room.nextTick - room.out.length, f: room.out };
  room.out = [];
  for (const m of room.members) send(m, msg);
}
export function runClock(room, now) {
  let due = Math.floor((now - room.t0) / TICK_MS) - room.nextTick;
  if (due > MAX_LATE) {
    room.t0 += (due - 1) * TICK_MS;
    due = 1;
  } // сам сервер подвис (сон/перегрузка) — сдвигаем часы, а не проматываем бой
  for (; due > 0; due--) {
    room.out.push(
      pack(
        room.slots.map(s => slotFrame(s, now)),
        room.last,
      ),
    );
    room.nextTick++;
  }
  if (room.out.length >= BATCH) flush(room);
  if (room.nextTick > ROUND_MAX_TICKS) finishRound(room);
}
export function checkHash(room, m) {
  // сверка боёв у игроков: расхождение видно в логах сервера
  if (!Number.isInteger(m.n) || m.n > room.nextTick) return;
  const h = room.hashes.get(m.n);
  if (h === undefined) {
    room.hashes.set(m.n, m.h);
    if (room.hashes.size > 20) room.hashes.delete(room.hashes.keys().next().value);
  } else if (h !== m.h && !room.desync) {
    room.desync = true;
    console.warn(`РАССИНХРОН: комната ${room.code}, раунд ${room.round}, тик ${m.n}`);
  }
}
