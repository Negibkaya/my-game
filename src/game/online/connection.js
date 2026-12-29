import { store, S } from '../config/settings.js';
import { input, ui, net, NET } from '../context.js';
import { showcase, endShow } from '../scenes/showcase.js';
import { session } from '../session.js';
import { clearRound } from '../match/round.js';
import { startDemo } from '../scenes/demo-battle.js';
import { toMenu } from '../match/navigation.js';

// ---------- онлайн: экраны, сеть, lockstep
export function netName() {
  let n = (S.name || '').trim().slice(0, 16);
  if (!n) {
    n = 'Игрок-' + Math.floor(Math.random() * 9000 + 1000);
    S.name = n;
    store.set(S);
  }
  return n;
}
export function enterOnline() {
  endShow();
  clearRound();
  session.state = 'lobby';
  session.paused = false;
  input.active = false;
  document.body.classList.remove('play');
  showcase();
}
export function lobbyBackdrop() {
  if (session.state !== 'demo') {
    session.paused = false;
    input.active = false;
    document.body.classList.remove('play');
    ui.clear();
    startDemo();
  }
}
export function leaveOnline() {
  net.send({ t: 'leave' });
  NET.mode = 'offline';
  NET.code = '';
  NET.inQueue = false;
  NET.q = [];
  NET.roomSt = null;
  session.M = null;
  toMenu();
}
export function netNext(final) {
  if (NET.acked) return;
  NET.acked = true;
  net.send({ t: 'next' });
  session.state = 'lobby';
  input.active = false;
  document.body.classList.remove('play');
  clearRound();
  showcase();
  ui.pickScreen({
    phase: 'waitingNext',
    isHost: NET.isHost,
    timeLeft: null,
    scoring: NET.roomSt?.settings?.scoring,
    goal: NET.roomSt?.settings?.goal,
    players: session.M.players.map((p, i) => ({
      me: i === NET.mySlot,
      name: p.name,
      bot: !!p.bot,
      hero: p.hero,
      skin: p.skin,
      score: p.score,
      color: p.color,
      team: p.team,
      tm: p.tm,
      ready: true,
      gone: !!p.gone,
    })),
  });
}
