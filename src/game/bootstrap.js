import '../content/heroes/index.js';
import '../engine/fx/nimba-fx.js';
import '../engine/fx/tide-fx.js'; // зоны, взрывы и опоры героев «Прилива»
import '../engine/fx/signature-fx.js'; // почерк героев: удары, попадания, касты, взрывы
import '../engine/fx/nerea-fx.js'; // вода Нереи — после общего «почерка», чтобы перекрыть его
import '../engine/fx/nerea-abyss-fx.js'; // аркана: перехватывает только юнитов со скином, поэтому после базовой воды
import '../engine/fx/kar-fx.js'; // воронья стая Кара
import '../engine/fx/babah-stars-fx.js'; // аркана Бабаха: перехватывает только юнитов со скином, поэтому после общего «почерка»
import './match/round.js'; // подписки fx.on.*
import './input/controls.js'; // подписки ввода и HUD
import './online/handlers.js'; // обработчики сети
import './menu-api.js'; // действия для React-меню
import './render/camera.js';
import { chat } from './chat/chat-bridge.js';
import { resize, gfx, loading, renderer, cam, scene } from './render/stage.js';
import { S } from './config/settings.js';
import { input, ui, net, fx, NET } from './context.js';
import { audio, setVolume } from '../engine/audio/audio.js';
import { portraits, stepShow } from './scenes/showcase.js';
import { startDemo } from './scenes/demo-battle.js';
import { set } from '../services/store/ui-store.js';
import { tick, dbg, render, advance } from './loop.js';
import { session } from './session.js';
import { views } from './match/match-state.js';
import { proj } from './render/projection.js';
import { LB, startLab, labCast } from './scenes/training-lab.js';

addEventListener('resize', resize);
input.scheme = S.scheme;
audio.on = S.sound === 'on';
setVolume(S.volume / 100);
portraits();
gfx();
ui.menu();
ui.refresh();
startDemo();
net.probe();
set({ ready: true, chat });
loading.remove();
requestAnimationFrame(tick);
window.__g = {
  renderer,
  scene,
  cam,
  startLab,
  startDemo,
  labCast,
  get LB() {
    return LB;
  },
  get hold() {
    return dbg.hold;
  },
  set hold(v) {
    dbg.hold = v;
  },
  run: advance,
  draw: render,
  stepShow,
  proj,
  get w() {
    return session.w;
  },
  get me() {
    return session.me;
  },
  get state() {
    return session.state;
  },
  get M() {
    return session.M;
  },
  input,
  S,
  fx,
  ui,
  net,
  NET,
  start: () => ui.on.start(),
  views,
};
