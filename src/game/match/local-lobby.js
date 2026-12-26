import { BOT_NAMES } from '../../core/match/match.js';
import { MAP_NAMES, MODES, cleanSettings, reseat, startProblem, teamOf } from '../../shared/modes.js';
import { S, store } from '../config/settings.js';
import { ui, input, NET } from '../context.js';
import { toast } from '../../services/store/ui-store.js';
import { snd, wake } from '../../engine/audio/audio.js';
import { showcase } from '../scenes/showcase.js';
import { session } from '../session.js';
import { clearRound } from './round.js';

// ---------- локальное лобби (игра с ботами и лобби без сервера)
export let LOC = null;
export const botPool = () => [...BOT_NAMES].sort(() => Math.random() - 0.5);
export function localBot(level = 'normal') {
  const used = new Set(LOC.seats.map(s => s?.name));
  return { kind: 'bot', level, name: botPool().find(n => !used.has(n)) || 'Бот' };
}
export function makeLocal(mode, offlineNote = false) {
  const settings = cleanSettings({ mode, size: MODES[mode].size, scoring: S.scoring });
  LOC = { local: true, offlineNote, settings, seats: Array(settings.size).fill(null) };
  LOC.seats[0] = { kind: 'human', me: true, host: true };
  if (!offlineNote) for (let i = 1; i < settings.size; i++) LOC.seats[i] = localBot(S.level);
}
export const localView = () => ({
  local: true,
  offlineNote: LOC.offlineNote,
  isHost: true,
  phase: 'waiting',
  code: '',
  settings: LOC.settings,
  seats: LOC.seats.map(s => s && (s.kind === 'human' ? { ...s, name: S.name || 'Игрок' } : { ...s })),
});
export function showLocal() {
  ui.room(localView());
}
export function openLocal(mode = S.mode, offlineNote = false) {
  makeLocal(mode, offlineNote);
  showLocal();
}
export function localSettings(patch) {
  const next = cleanSettings({ ...LOC.settings, ...patch });
  if (patch.mode && patch.mode !== LOC.settings.mode) {
    const hadBots = LOC.seats.every(Boolean);
    LOC.seats = reseat(LOC.seats, next.size);
    LOC.settings = next;
    if (hadBots) LOC.seats = LOC.seats.map(s => s || localBot(S.level));
    S.mode = next.mode;
    store.set(S);
  } else {
    LOC.seats = reseat(LOC.seats, next.size);
    LOC.settings = next;
  }
  showLocal();
}
export function localSeat(i, what, level) {
  const seat = LOC.seats[i];
  if (what === 'bot' && seat?.kind !== 'human') {
    LOC.seats[i] = seat ? { ...seat, level } : localBot(level);
    S.level = level;
    store.set(S);
  } else if (what === 'open' && seat?.kind === 'bot') LOC.seats[i] = null;
  else if (what === 'move' && !seat) {
    const from = LOC.seats.findIndex(s => s?.kind === 'human');
    LOC.seats[i] = LOC.seats[from];
    LOC.seats[from] = null;
  }
  showLocal();
}
export function localStart() {
  const problem = startProblem(LOC.settings, LOC.seats);
  if (problem) {
    toast(problem);
    snd('deny');
    return;
  }
  const { settings } = LOC,
    tm = !!MODES[settings.mode].teams,
    seats = LOC.seats.map(s => s || (settings.fill ? localBot('normal') : null));
  const players = seats
    .map(
      (s, i) =>
        s && {
          name: s.kind === 'human' ? 'Ты' : s.name,
          me: s.kind === 'human',
          bot: s.kind === 'bot' ? 1 : 0,
          level: s.level,
          hero: s.kind === 'human' ? S.hero : null,
          score: 0,
          prev: 0,
          color: i,
          team: teamOf(settings, i),
          tm,
        },
    )
    .filter(Boolean);
  wake();
  snd('ui');
  NET.mode = 'offline';
  session.M = {
    goal: settings.goal,
    scoring: settings.scoring,
    round: 0,
    players,
    th: settings.theme >= 0 ? settings.theme : Math.floor(Math.random() * MAP_NAMES.length),
    fixed: settings.theme >= 0,
  };
  session.state = 'lobby';
  input.active = false;
  document.body.classList.remove('play');
  clearRound();
  showcase();
  ui.lobby(session.M);
}
