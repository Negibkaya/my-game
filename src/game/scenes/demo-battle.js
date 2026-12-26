import { ArenaView } from '../../engine/arena/arena-view.js';
import { MapEventsView } from '../../engine/arena/map-events-view.js';
import { THEMES } from '../../content/themes.js';
import { UnitView } from '../../engine/view/unit-view.js';
import { COLORS } from '../../shared/modes.js';
import { makeRound, randomHeroes, BOT_NAMES } from '../../core/match/match.js';
import { applyPendingBalance } from '../config/settings.js';
import { scene, cam, W, H } from '../render/stage.js';
import { fx, ui } from '../context.js';
import { theme, setTheme, endShow } from './showcase.js';
import { session } from '../session.js';
import { views } from '../match/match-state.js';
import { clearRound } from '../match/round.js';
import { audio } from '../../engine/audio/audio.js';

// ---------- демо-бой на фоне главного меню (все боты)
export let demoYaw = 0;
export function startDemo(themeIdx) {
  applyPendingBalance();
  endShow();
  clearRound();
  const names = [...BOT_NAMES].sort(() => Math.random() - 0.5),
    pls = Array.from({ length: 6 }, (_, i) => ({ name: names[i], bot: 1, score: 0, prev: 0, color: i }));
  randomHeroes(pls);
  session.M = { goal: 20, round: 1, players: pls, th: 0 };
  setTheme(THEMES[themeIdx ?? Math.floor(Math.random() * THEMES.length)]);
  session.w = makeRound(pls, { fx, level: 'normal', theme });
  session.mp = pls[0];
  session.me = session.mp.u;
  fx.me = session.me;
  session.av = new ArenaView(session.w.arena, theme);
  session.av.introT = 1.7;
  session.av.refresh();
  scene.add(session.av.group);
  session.mv = new MapEventsView(session.w, scene, fx);
  fx.addProps(session.w, theme);
  pls.forEach((p, i) => views.set(p.u, new UnitView(p.u, scene, COLORS[i], false)));
  for (const v of views.values()) {
    v.live = true;
    v.g.visible = true;
  }
  session.w.live = true;
  session.dmT = 0;
  session.state = 'demo';
  ui.show = false;
}
export function demoCamera(dt) {
  demoYaw += dt * 0.05;
  const r = 52;
  cam.position.set(Math.sin(demoYaw) * r, 32, Math.cos(demoYaw) * r);
  cam.lookAt(0, 0, 0);
  if (W > 900) cam.setViewOffset(W, H, -W * 0.11, 0, W, H);
  else cam.clearViewOffset(); // остров смещён вправо, чтобы не прятаться за меню
  audio.x = 0;
  audio.z = 0;
}
