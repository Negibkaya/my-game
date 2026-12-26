import { MODES, cleanSettings } from '../../src/shared/modes.js';
import { queues } from '../state/registry.mjs';
import { send } from '../network/transport.mjs';
import { makeRoom } from '../rooms/room.mjs';
import { beginPick } from '../rooms/draft.mjs';
import { QUEUE_WAIT_MS } from '../config.mjs';

export function queueNotify(key) {
  const Q = queues.get(key);
  if (!Q) return;
  for (const c of Q.list)
    send(c, { t: 'queue', inQueue: true, mode: Q.mode, scoring: Q.scoring, count: Q.list.length, size: MODES[Q.mode].size });
}
export function startQuick(key) {
  const Q = queues.get(key),
    mode = Q.mode,
    size = MODES[mode].size;
  if (Q.timer) {
    clearTimeout(Q.timer);
    Q.timer = null;
  }
  const picked = Q.list.splice(0, size);
  if (!picked.length) return;
  for (const c of picked) {
    c.inQueue = null;
    send(c, { t: 'queue', inQueue: false });
  }
  const settings = cleanSettings({ mode, size, fill: true, scoring: Q.scoring });
  const room = makeRoom(picked[0], settings, true);
  // людей раскладываем по командам поочерёдно
  const half = size / 2,
    order = MODES[mode].teams ? Array.from({ length: half }, (_, k) => [k, half + k]).flat() : [...Array(size).keys()];
  room.seats.fill(null);
  picked.forEach((c, k) => {
    room.seats[order[k]] = { kind: 'human', id: c.id };
    if (k) room.members.push(c);
    c.room = room;
  });
  beginPick(room);
}
export function armQueueTimer(key) {
  const Q = queues.get(key);
  if (!Q || Q.timer) return;
  Q.timer = setTimeout(() => {
    Q.timer = null;
    if (Q.list.length >= 2) startQuick(key);
    else if (Q.list.length === 1) armQueueTimer(key);
  }, QUEUE_WAIT_MS);
}
export function removeFromQueue(c) {
  const key = c.inQueue;
  if (!key) return;
  const q = queues.get(key)?.list || [],
    i = q.indexOf(c);
  if (i >= 0) q.splice(i, 1);
  c.inQueue = null;
  queueNotify(key);
}
