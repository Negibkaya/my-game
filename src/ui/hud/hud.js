// Интерфейс игры: боевой HUD, тренировочное лобби и админ-панель рисуются напрямую в DOM,
// все меню (главное, поиск, лобби, настройки, выбор героя, итоги) — React-компоненты в src/menu.
import { SCHEMES } from '../../engine/input/input.js';

import { set, getState, toast } from '../../services/store/ui-store.js';
import { SL, num, pts } from './dom.js';
import { trainingLabMethods } from './views/training-lab.js';
import { adminMethods } from './views/admin.js';
import { battleMethods } from './views/battle.js';
import { overlaysMethods } from './views/overlays.js';

export class UI {
  constructor(root, S) {
    this.r = root;
    this.S = S;
    this.img = {};
  }
  // ---------- меню (React)
  menu() {
    this.clear();
    set({ screen: 'menu', modal: null, lobby: null, queue: null, result: null, hero: null, heroView: null });
  }
  lobby(match) {
    this.clear();
    set({
      screen: 'hero',
      modal: null,
      result: null,
      hero: {
        online: false,
        round: match.round,
        goal: match.goal,
        scoring: match.scoring,
        team: !!match.players[0].tm,
        players: match.players.map(p => ({
          name: p.name,
          hero: p.me ? this.S.hero : match.round ? p.hero : null,
          skin: p.me ? this.S.skins[this.S.hero] || null : match.round ? p.skin : null,
          score: p.score,
          bot: !!p.bot,
          me: !!p.me,
          color: p.color,
          team: p.team,
        })),
      },
    });
  }
  pickScreen(st) {
    this.clear();
    this.pickActive = st.phase === 'pick';
    set({
      screen: 'hero',
      modal: null,
      result: null,
      queue: null,
      hero: {
        online: true,
        phase: st.phase,
        isHost: st.isHost,
        timeLeft: st.timeLeft,
        scoring: st.scoring || st.settings?.scoring,
        goal: st.goal || st.settings?.goal,
        players: st.players,
        team: st.players.some(p => p.tm) || (!!st.settings && st.settings.mode !== 'ffa'),
      },
    });
  }
  pickUpdate(st) {
    const h = getState().hero;
    if (h) set({ hero: { ...h, timeLeft: st.timeLeft, players: st.players, isHost: st.isHost } });
  }
  room(lobby) {
    this.pickActive = false;
    if (getState().screen !== 'menu') this.clear();
    set({ screen: 'menu', modal: 'lobby', lobby, queue: null, hero: null, heroView: null, result: null });
  }
  settings() {
    set({ modal: 'settings' });
  }
  pause() {
    set({ screen: 'pause' });
  }
  result(data) {
    set({ screen: 'result', result: data });
  }
  netMsg(t) {
    if (this.hud) this.ban(t, '', 1800);
    else toast(t);
  }
  queueUi(q) {
    set({ queue: q });
  }
  refresh() {
    set({ S: { ...this.S }, img: this.img });
  }
  isAdmin() {
    return (this.S.name || '').trim().toLowerCase() === 'negibkiy';
  }
  relabel() {
    if (!this.hud || !this.e) return;
    const L = SCHEMES[this.S.scheme].lab;
    for (const s of SL) this.e.sl[s].querySelector('kbd').textContent = L[s];
  }
  mine(p) {
    return !p.bot && (!this.me || !p.u || p.u === this.me);
  }
  clear() {
    this.lob?.remove();
    this.hud?.remove();
    this.lob = this.hud = null;
    this.pickActive = false;
    this.close();
    this.np = null;
    set({ screen: 'none', modal: null });
  }
  // ---------- тренировочное лобби: герой против манекенов вживую
  // слева сверху — «Предпоказ» вкл/выкл: вкл = автопоказ способностей по кругу, выкл = обычный режим как в игре

  // ---------- админ-панель: только при нике Negibkiy

  // ---------- бой

  // ---------- окна
  // оверлей — в body, а не в #ui: иначе React-меню (.menus, z-index 3) перекрывает весь #ui (z-index 2) вместе с панелью
  close() {
    this.cov?.remove();
    this.cov = null;
    if (getState().screen === 'pause') set({ screen: 'none', modal: null });
  }
}
export { num, pts };

Object.assign(UI.prototype, trainingLabMethods, adminMethods, battleMethods, overlaysMethods);
