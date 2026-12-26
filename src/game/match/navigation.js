import { chat } from '../chat/chat-bridge.js';
import { input, ui, pressQ, NET } from '../context.js';
import { session } from '../session.js';
import { showcase } from '../scenes/showcase.js';
import { clearRound } from './round.js';
import { startDemo } from '../scenes/demo-battle.js';

// Пауза в онлайне не останавливает бой (время ведёт сервер и все клиенты идут дальше): открывается тот же оверлей, а герой стоит — produceFrame на паузе отдаёт нулевой кадр
export function pause() {
  session.paused = true;
  input.active = false;
  pressQ.length = 0;
  input.keys.clear();
  input.mouse.l = input.mouse.r = input.mouse.lt = input.mouse.rt = false;
  ui.pause();
}
export function toLobby() {
  if (!session.M) {
    toMenu();
    return;
  }
  session.state = 'lobby';
  session.paused = false;
  input.active = false;
  document.body.classList.remove('play');
  clearRound();
  showcase();
  ui.lobby(session.M);
}
export function toMenu() {
  NET.mode = 'offline';
  NET.inQueue = false;
  session.M = null;
  session.paused = false;
  input.active = false;
  document.body.classList.remove('play');
  clearRound();
  chat.reset(false);
  ui.menu();
  startDemo();
}
