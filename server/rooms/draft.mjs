import { HEROES, HERO_IDS } from '../../src/content/heroes/index.js';
import { rndInt } from '../utils.mjs';
import { TURN_MS, PICK_MS } from '../config.mjs';
import { MODES, teamOf, MAP_NAMES } from '../../src/shared/modes.js';
import { memberById, broadcastRoom, newBot } from './room.mjs';
import crypto from 'node:crypto';
import { INTRO_MS } from '../../src/shared/protocol.js';
import { send } from '../network/transport.mjs';
import { state } from '../state/mutable.mjs';

// Пик: picks[color] — черновой выбор, readyColors — кто уже залочил героя кнопкой «Готов» (перевыбрать нельзя).
// В командных режимах — драфт по очереди (команда 1, команда 2, …), таймер TURN_MS на ход; боты и ушедшие пикают мгновенно в свой ход.
export const heroLocked = (room, hero, exceptColor) =>
  room.slots.some(s => s.color !== exceptColor && room.readyColors.has(s.color) && room.picks[s.color] === hero);
export const allReady = room => room.slots.every(s => room.readyColors.has(s.color));
export const turnColor = room => room.draftOrder[room.turnIdx];
export function randomFreeHero(room) {
  const used = new Set(
    room.slots
      .filter(s => room.readyColors.has(s.color))
      .map(s => room.picks[s.color])
      .filter(Boolean),
  );
  const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean));
  const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group));
  return free[rndInt(free.length)];
}
export function autoReadySlot(room, s) {
  if (!room.picks[s.color] || heroLocked(room, room.picks[s.color], s.color)) room.picks[s.color] = randomFreeHero(room);
  room.readyColors.add(s.color);
}
export function advanceDraft(room) {
  for (;;) {
    room.turnIdx++;
    if (room.turnIdx >= room.draftOrder.length) {
      endPick(room);
      return;
    }
    const color = room.draftOrder[room.turnIdx],
      s = room.slots.find(x => x.color === color);
    if (!s || room.readyColors.has(color)) continue;
    if (s.bot || s.gone) {
      autoReadySlot(room, s);
      continue;
    }
    room.turnEndsAt = Date.now() + TURN_MS;
    return;
  }
}
export function beginPick(room) {
  const prev = new Map((room.slots || []).map(s => [s.color, s.score]));
  if (room.settings.fill)
    room.seats.forEach((s, i) => {
      if (!s) room.seats[i] = newBot(room, 'normal');
    });
  const tm = !!MODES[room.settings.mode].teams;
  room.slots = room.seats
    .map(
      (s, i) =>
        s && {
          id: s.kind === 'human' ? s.id : null,
          name: s.kind === 'human' ? memberById(room, s.id)?.name || 'Игрок' : s.name,
          bot: s.kind === 'bot' ? 1 : 0,
          level: s.level || 'normal',
          hero: null,
          score: prev.get(i) || 0,
          gone: false,
          color: i,
          team: teamOf(room.settings, i),
          tm,
        },
    )
    .filter(Boolean);
  room.picks = {};
  room.readyColors = new Set();
  room.draft = tm;
  room.draftOrder = [];
  room.turnIdx = -1;
  room.phase = 'pick';
  room.pickEndsAt = Date.now() + PICK_MS;
  syncSlotGone(room);
  if (tm) {
    const byTeam = [[], []];
    for (const s of room.slots) byTeam[s.team].push(s.color);
    for (let k = 0; k < Math.max(byTeam[0].length, byTeam[1].length); k++) {
      if (byTeam[0][k] != null) room.draftOrder.push(byTeam[0][k]);
      if (byTeam[1][k] != null) room.draftOrder.push(byTeam[1][k]);
    }
    advanceDraft(room);
  } else for (const s of room.slots) if (s.bot || s.gone) room.readyColors.add(s.color); // FFA: боты и ушедшие готовы сразу, герой им достанется при старте
  if (room.phase === 'pick') broadcastRoom(room);
}
export function syncSlotGone(room) {
  if (room.slots) for (const s of room.slots) if (s.id != null && !room.members.some(m => m.id === s.id)) s.gone = true;
}
export function endPick(room) {
  const used = new Set();
  const take = preferred => {
    if (preferred && HERO_IDS.includes(preferred) && !used.has(preferred)) {
      used.add(preferred);
      return preferred;
    }
    const taken = new Set([...used].map(h => HEROES[h].group).filter(Boolean));
    const free = HERO_IDS.filter(h => !used.has(h) && !taken.has(HEROES[h].group));
    const h = free[rndInt(free.length)];
    used.add(h);
    return h;
  };
  for (const s of room.slots)
    if (s.gone && !s.bot) {
      const seat = room.seats[s.color];
      s.bot = 1;
      s.level = seat?.kind === 'bot' ? seat.level : 'normal';
    } // ушёл ещё на выборе героя — с этого раунда за него играет бот (все клиенты получат bot=1 в roundStart и честно его посчитают)
  for (const s of room.slots) s.hero = take(room.picks[s.color]);
  room.phase = 'playing';
  room.round++;
  room.nextTick = 0;
  room.t0 = performance.now() + INTRO_MS;
  room.last = [];
  room.out = [];
  room.reports.clear();
  room.ready.clear();
  room.hashes.clear();
  room.desync = false;
  for (const s of room.slots) s.in = { f: null, a: 0, q: [], at: 0 };
  const msg = {
    t: 'roundStart',
    mode: room.settings.mode,
    scoring: room.settings.scoring,
    seed: crypto.randomInt(0, 4294967296),
    theme: room.settings.theme >= 0 ? room.settings.theme : rndInt(MAP_NAMES.length),
    round: room.round,
    goal: room.settings.goal,
    balance: state.serverBalance,
    scores: room.slots.map(s => s.score),
    players: room.slots.map(s => ({
      id: s.id,
      name: s.name,
      bot: s.bot,
      hero: s.hero,
      skin: memberById(room, s.id)?.skins?.[s.hero] || null,
      level: s.level,
      color: s.color,
      team: s.team,
      tm: s.tm,
    })),
  };
  for (const m of room.members) send(m, msg);
}
