import { snd, wake, audio, setVolume } from '../../engine/audio/audio.js';
import { ULT_AT } from '../../core/world/world.js';
import { chat } from '../chat/chat-bridge.js';
import { input, ui, pressQ, NET, net } from '../context.js';
import { session } from '../session.js';
import { getBinds, bound } from '../../engine/input/input.js';
import { set, getState, api, toast } from '../../services/store/ui-store.js';
import { S, store } from '../config/settings.js';
import { pause, toLobby, toMenu } from '../match/navigation.js';
import { exitLab, LB, labCast } from '../scenes/training-lab.js';
import { canvas, gfx } from '../render/stage.js';
import { setHero, demo } from '../scenes/showcase.js';
import { startRound } from '../match/round.js';
import { openLocal } from '../match/local-lobby.js';
import { leaveOnline, netNext } from '../online/connection.js';

input.onSlot = k => {
  if (session.state === 'lab') {
    pressQ.push(k);
    ui.labFlash(k);
    return;
  }
  if (session.state !== 'fight' || session.paused || session.me.dead) return;
  ui.press(k);
  pressQ.push(k);
  if (pressQ.length > 4) pressQ.shift();
  if (!session.w.ready(session.me, k) && (session.me.cd[k] > 0.3 || (k === 'R' && session.w.time < ULT_AT))) snd('deny');
};
input.onAny = (c, d) => {
  if (d) wake();
};
input.onHold = (action, down) => {
  if (down) chat.openWheel(action, input.mouse.seen ? input.mouse.x : innerWidth / 2, input.mouse.seen ? input.mouse.y : innerHeight / 2);
  else if (chat.isWheelOpen(action)) chat.closeWheel(true);
};
input.onKey = c => {
  if (c === 'Escape' && chat.isWheelOpen()) {
    chat.closeWheel(false);
    return true;
  }
  if (c === 'Escape' && getState().modal && session.state !== 'lab') {
    set({ modal: null });
    if (getState().screen === 'menu') api.closeModal();
    return true;
  }
  if (session.state === 'lab' && c === 'Escape') {
    exitLab();
    return true;
  }
  if (c === 'Escape' || (c === 'KeyP' && !Object.values(getBinds()).some(l => l.includes(c)))) {
    if (session.state === 'lab') return true;
    if (session.state !== 'lobby' && session.state !== 'result' && session.state !== 'demo') {
      session.paused ? ui.on.resume() : pause();
    }
    return true;
  }
  if (bound('skip', c)) {
    if (session.me?.dead && session.state === 'fight' && NET.mode !== 'online') {
      session.ff = true;
      ui.ban('');
    } else if (session.state === 'lobby') ui.on.start();
    else if (session.state === 'result') ui.on.next(session.M.final);
    return true;
  }
  if (bound('mute', c)) {
    S.sound = S.sound === 'on' ? 'off' : 'on';
    ui.on.set('sound');
    toast(S.sound === 'on' ? 'Звук включён' : 'Звук выключен', 1200);
    return true;
  }
};
input.onZoom = d => {
  if (session.state === 'fight' || session.state === 'lab')
    session.zoom = Math.max(0.75, Math.min(1.35, session.zoom * (d > 0 ? 1.07 : 0.935)));
};
input.onFocus = on => ui.focus(on || session.state === 'demo' || session.state === 'lobby' || session.state === 'result' || session.paused);
ui.on = {
  set(k) {
    store.set(S);
    if (k === 'gfx') gfx();
    if (k === 'sound') audio.on = S.sound === 'on';
    if (k === 'volume') setVolume(S.volume / 100);
    ui.refresh();
  },
  hero(h) {
    snd('ui');
    store.set(S);
    setHero(h);
    ui.refresh();
  },
  demo,
  arm(k) {
    if (session.state === 'lab') {
      LB.manual = 0;
      labCast(k);
      snd('ui');
      return;
    }
    if (session.me?.dead) return;
    input.armed = input.armed === k ? null : k;
    snd('ui');
  },
  start() {
    if (NET.mode === 'online') {
      if (NET.isHost && NET.roomSt?.phase === 'pick') net.send({ t: 'startPick' });
      return;
    }
    if (!session.M) return;
    wake();
    snd('go');
    store.set(S);
    ui.focus(true);
    startRound();
  },
  resume() {
    session.paused = false;
    input.active = true;
    ui.close();
    set({ screen: 'none', modal: null });
    canvas.focus({ preventScroll: true });
  },
  quit() {
    if (NET.mode === 'online') leaveOnline();
    else {
      session.M = null;
      toMenu();
    }
  },
  next(final) {
    if (NET.mode === 'online') {
      netNext(final);
      return;
    }
    if (final) {
      session.M = null;
      toMenu();
      openLocal();
      return;
    }
    toLobby();
  },
};
