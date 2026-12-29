import { chat } from '../chat/chat-bridge.js';
import { session } from '../session.js';
import { NET, net, ui, clock, perf } from '../context.js';
import { netInput, asleep, netAsleep } from './lockstep.js';
import { set, toast, getState } from '../../services/store/ui-store.js';
import { leaveOnline, enterOnline, lobbyBackdrop } from './connection.js';
import { snd } from '../../engine/audio/audio.js';
import { unpack } from '../../shared/protocol.js';
import { S, applyPendingBalance } from '../config/settings.js';
import { show, showcase } from '../scenes/showcase.js';
import { startRound } from '../match/round.js';
import { applyBalance, sanitizeBalance } from '../../core/balance/balance.js';

document.addEventListener('visibilitychange', () => {
  if (document.hidden && NET.mode === 'online' && session.state === 'fight') netInput(true);
}); // свернул — герой останавливается, бой идёт дальше
// свернул — герой останавливается, бой идёт дальше
net.onOpen = () => {};
setInterval(() => {
  if (net.online) net.send({ t: 'ping', c: performance.now() });
}, 1000);
net.onClose = () => {
  set({ online: null, queue: null });
  NET.inQueue = false;
  if (NET.mode === 'online') {
    leaveOnline();
    toast('Соединение с сервером потеряно.');
  }
};
net.onMsg = m => {
  if (m.t === 'online') {
    set({ online: m.n });
    return;
  }
  if (m.t === 'welcome') {
    NET.myId = m.id;
    net.send({ t: 'skins', skins: S.skins }); // сервер хранит выбор на соединении и раздаёт его остальным
    if (m.balance) session.pendingBalance = m.balance;
    return;
  }
  if (m.t === 'balance') {
    session.pendingBalance = m.balance;
    if (!['fight', 'intro', 'over'].includes(session.state)) applyPendingBalance();
    return;
  }
  if (m.t === 'chat') {
    chat.receive(m.color, { kind: m.kind, id: m.id });
    return;
  }
  if (m.t === 'pong') {
    perf.ping = performance.now() - m.c;
    perf.lag = m.lag;
    return;
  }
  if (m.t === 'error') {
    ui.netMsg(m.msg);
    snd('deny');
    return;
  }
  if (m.t === 'gone') {
    const p = session.M?.players.find(q => q.id === m.id);
    if (p && !p.gone) {
      p.gone = true;
      if (ui.e) ui.chips();
      toast(`${p.name} вышел из матча — со следующего раунда играет бот`, 4000);
    }
    return;
  }
  if (m.t === 'queue') {
    NET.inQueue = !!m.inQueue;
    const q = getState().queue;
    ui.queueUi(
      m.inQueue
        ? { mode: m.mode, scoring: m.scoring || q?.scoring || S.scoring, count: m.count, size: m.size, since: q?.since || Date.now() }
        : null,
    );
    return;
  }
  if (m.t === 'room') {
    NET.roomSt = m;
    NET.code = m.code;
    NET.isHost = !!m.isHost;
    NET.inQueue = false;
    if (m.phase === 'playing') return;
    NET.mode = 'online';
    if (m.phase === 'pick') {
      if (session.state !== 'lobby') enterOnline();
      else if (!show) showcase();
      if (ui.pickActive) ui.pickUpdate(m);
      else ui.pickScreen(m);
    } else {
      lobbyBackdrop();
      ui.room(m);
    }
    return;
  }
  if (m.t === 'roundStart') {
    NET.mode = 'online';
    ui.pickActive = false;
    if (m.balance) session.pendingBalance = m.balance;
    session.M = session.M || { round: 0, th: 0, goal: m.goal, players: [] };
    session.M.round = m.round - 1;
    startRound(m);
    return;
  }
  if (m.t === 'f') {
    if (NET.mode !== 'online' || !session.w || m.r !== session.M.round) return;
    clock.arrive(m.n, m.f.length, performance.now(), session.frameGap < 100 && performance.now() - session.lastRaf < 100);
    for (const p of m.f)
      NET.q.push(
        unpack(p, NET.last, session.M.players.length).map(
          f => f && { mx: f[0], mz: f[1], ax: f[2], az: f[3], a: f[4], press: f[5] || null },
        ),
      );
    if (NET.q.length > NET.stats.maxQ) NET.stats.maxQ = NET.q.length;
    if (asleep()) netAsleep(); // кадры экрана стоят, но бой держим в актуальном состоянии
  }
};
ui.on.saveBalance = bal => {
  // Админка — локальный тест владельца: в онлайне не применяем и не рассылаем (в матче у всех только кодовые дефолты с сервера, иначе lockstep разойдётся)
  if (net.online) return false;
  applyBalance(sanitizeBalance(bal));
  session.pendingBalance = null;
  snd('go');
  return true;
};
