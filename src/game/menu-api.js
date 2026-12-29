import { snd, wake } from '../engine/audio/audio.js';
import { setBinds, cloneBinds } from '../engine/input/input.js';
import { MODES, cleanSettings } from '../shared/modes.js';
import { set, getState, api, toast } from '../services/store/ui-store.js';
import { PROTO } from '../shared/protocol.js';
import { store, S } from './config/settings.js';
import { input, ui, net, NET } from './context.js';
import { setHero, demo } from './scenes/showcase.js';
import { session } from './session.js';
import { openLocal, localSettings, localSeat, localStart } from './match/local-lobby.js';
import { startLab } from './scenes/training-lab.js';
import { netName, leaveOnline } from './online/connection.js';

// ---------- действия меню
export const click = () => {
  wake();
  snd('ui');
};
export let wantQueue = 0;
Object.assign(api, {
  openSearch() {
    click();
    set({ modal: 'search' });
  },
  async search(mode, scoring) {
    click();
    S.mode = mode;
    if (['points', 'wins'].includes(scoring)) S.scoring = scoring;
    store.set(S);
    ui.refresh();
    const id = ++wantQueue;
    ui.queueUi({ mode, scoring: S.scoring, count: 0, size: MODES[mode].size, since: Date.now(), connecting: true });
    const ok = await net.probe();
    if (id !== wantQueue) return;
    if (!ok) {
      ui.queueUi({ mode, scoring: S.scoring, failed: true });
      return;
    }
    net.send({ t: 'queue', v: PROTO, name: netName(), mode, scoring: S.scoring });
    NET.inQueue = true;
  },
  cancelSearch() {
    wantQueue++;
    if (NET.inQueue) net.send({ t: 'queueCancel' });
    NET.inQueue = false;
    ui.queueUi(null);
  },
  closeModal() {
    if (getState().screen === 'pause') {
      set({ modal: null });
      return;
    }
    api.cancelSearch();
    if (NET.mode === 'online') {
      leaveOnline();
      return;
    }
    set({ modal: null, lobby: null });
  },
  openPatch() {
    click();
    set({ modal: 'patch' });
  },
  openBots() {
    click();
    openLocal();
  },
  openLobby() {
    click();
    set({ modal: 'join' });
    net.probe().then(ok => {
      if (!ok) set({ online: null });
    });
  },
  async createRoom(mode) {
    click();
    S.mode = mode;
    store.set(S);
    if (await net.probe())
      net.send({ t: 'create', v: PROTO, name: netName(), settings: cleanSettings({ mode, size: MODES[mode].size, scoring: S.scoring }) });
    else openLocal(mode, true);
  },
  async joinRoom(code) {
    click();
    if (!code) {
      toast('Введи код лобби.');
      return;
    }
    if (await net.probe()) net.send({ t: 'join', v: PROTO, code, name: netName() });
    else toast('Сервер недоступен: вход по коду работает только в онлайне.');
  },
  settings(patch) {
    click();
    if (NET.mode === 'online') net.send({ t: 'settings', settings: patch });
    else localSettings(patch);
  },
  seat(i, what, level) {
    click();
    if (NET.mode === 'online') net.send({ t: 'seat', i, what, level });
    else localSeat(i, what, level);
  },
  startLobby() {
    if (NET.mode === 'online') {
      click();
      net.send({ t: 'startMatch' });
    } else localStart();
  },
  leaveLobby() {
    click();
    if (NET.mode === 'online') leaveOnline();
    else set({ modal: null, lobby: null });
  },
  previewHero(h) {
    click();
    set({ heroView: h });
    setHero(h || S.hero);
  },
  pickHero(h) {
    click();
    set({ heroView: null });
    S.hero = h;
    store.set(S);
    setHero(h);
    ui.refresh();
    if (NET.mode === 'online') net.send({ t: 'pick', hero: h });
    else if (session.M) {
      session.M.players.find(p => p.me).hero = h;
      ui.lobby(session.M);
    }
  },
  // скин — косметика: менять можно до самого старта раунда, даже после «Готов»
  pickSkin(hero, skin) {
    click();
    if (skin) S.skins[hero] = skin;
    else delete S.skins[hero];
    store.set(S);
    setHero(hero, skin || null);
    ui.refresh();
    if (NET.mode === 'online') net.send({ t: 'skins', skins: S.skins });
    else if (session.M) ui.lobby(session.M);
  },
  ready() {
    click();
    if (NET.mode === 'online') net.send({ t: 'ready' });
  }, // пик закреплён: перевыбрать нельзя, игра стартует когда готовы все (в командном — когда дойдёт очередь до всех)
  demo: k => demo(k),
  fight: () => ui.on.start(),
  leaveMatch: () => ui.on.quit(),
  resume: () => ui.on.resume(),
  next: () => ui.on.next(session.M?.final),
  lab(fromLobby) {
    click();
    startLab(S.hero, fromLobby ? 'lobby' : 'menu');
  },
  admin() {
    click();
    ui.admin();
  },
  openSettings() {
    click();
    ui.settings();
  },
  setName(name) {
    S.name = name.slice(0, 16);
    store.set(S);
    ui.refresh();
  },
  applySettings(draft) {
    Object.assign(S, draft);
    S.binds = cloneBinds(draft.binds);
    setBinds(S.binds);
    for (const k of ['gfx', 'sound', 'volume']) ui.on.set(k);
    ui.relabel();
    snd('go');
  },
  captureKey(fn) {
    input.capture = fn;
  },
});
