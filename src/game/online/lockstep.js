import { session } from '../session.js';
import { remember } from '../simulation/smoothing.js';
import { hashWorld, cleanInput } from '../../shared/protocol.js';
import { net, NET, fx, ui, clock, ZERO_F } from '../context.js';
import { stepGame, beginFight } from '../simulation/step.js';
import { STEP } from '../loop.js';
import { views } from '../match/match-state.js';
import { audio } from '../../engine/audio/audio.js';
import { produceFrame } from '../simulation/frames.js';

export const asleep = () => document.hidden || performance.now() - session.lastRaf > 400; // вкладка свёрнута: кадры не рисуются, но сообщения сервера приходят
// Сервер сам ведёт время и шлёт кадры боя по расписанию; здесь их только проигрываем.
// NET.q — принятые, но ещё не сыгранные тики. Небольшой запас сглаживает рывки сети, лишний запас плавно съедается.
export function netStep() {
  const fr = NET.q.shift();
  remember(session.w);
  stepGame(STEP, fr);
  NET.tick++;
  if (NET.tick % 300 === 0 && session.state === 'fight') net.send({ t: 'hash', n: NET.tick, h: hashWorld(session.w) });
}
export function netSkipIntro() {
  session.av.introT = 1.7;
  session.av.refresh();
  ui.show = true;
  for (const v of views.values()) v.g.visible = true;
  for (const m of fx.props.values()) m.visible = true;
  beginFight();
}
export function netCatchUp(keep, ms) {
  // быстрая перемотка без звука и частиц
  const t0 = performance.now();
  let n = 0;
  fx.quiet = audio.mute = true;
  try {
    while (NET.q.length > keep && session.state === 'fight' && session.w && (n % 8 || performance.now() - t0 < ms)) {
      fx.time = session.w.time;
      netStep();
      n++;
    }
  } finally {
    fx.quiet = audio.mute = false;
  }
  NET.stats.skipped += n;
  if (n && session.w) fx.update(n * STEP);
  NET.acc = 0;
  NET.starve = 0;
}
export function netAsleep() {
  if (!session.w || (session.state !== 'fight' && session.state !== 'intro')) return;
  if (session.state === 'intro') {
    if (NET.q.length < 2) return;
    netSkipIntro();
  }
  netCatchUp(0, 1000);
}
export function netPlay(dt) {
  netInput();
  const now = performance.now();
  clock.update(now);
  // где мы сейчас: показываем момент между тиками (tick-1) и tick, доля — NET.acc
  const err = clock.error(NET.tick - 1 + NET.acc, now);
  const keep = Math.ceil((clock.buf / 1000) * 60) + 2;
  if (NET.q.length > keep + 30) {
    netCatchUp(keep, 12);
    return;
  } // накопилось больше чем на полсекунды — перематываем
  NET.acc += (dt / STEP) * clock.rate(err);
  while (NET.acc > 1 && NET.q.length && session.state === 'fight') {
    NET.acc -= 1;
    netStep();
  }
  if (session.state !== 'fight') return;
  if (NET.acc > 1) {
    // кадра ещё нет: замираем ровно до его прихода, без дополнительного «накопления»
    if (NET.starve === 0 && NET.tick > 0) NET.stats.stalls++;
    NET.acc = 1;
    NET.starve += dt;
    if (NET.starve > 1.5) {
      NET.starve = -3;
      ui.ban('Ждём сервер…', '', 1500);
    }
  } else NET.starve = 0;
}
export function netInput(idle = false) {
  // шлём состояние ввода, а не номера тиков: сразу при нажатии, прицел — до 30 раз/с, иначе редкий пульс
  let z = ZERO_F;
  if (!idle) {
    const u = session.me,
      keep = u && [u.mx, u.mz, u.ax, u.az];
    z = produceFrame();
    if (u) {
      [u.mx, u.mz, u.ax, u.az] = keep;
      const v = views.get(u);
      if (v) v.aim = u.dead ? null : z;
    }
  }
  const f = cleanInput([z.mx, z.mz, z.ax, z.az, z.a, z.press]),
    o = NET.sent,
    now = performance.now(),
    dt = now - NET.sentAt;
  const key = !o || f[5] || f[4] !== o[4] || Math.hypot(f[0] - o[0], f[1] - o[1]) > 0.2 || (!f[0] && !f[1]) !== (!o[0] && !o[1]),
    moved = o && (f[0] !== o[0] || f[1] !== o[1] || f[2] !== o[2] || f[3] !== o[3]);
  if (idle || key || (moved && dt > 32) || dt > 200) {
    NET.sent = f;
    NET.sentAt = now;
    net.send({ t: 'i', f });
  }
}
export function netRoundOver() {
  net.send({ t: 'roundEnd', scores: session.M.players.map(p => p.score), winner: session.M.players.indexOf(session.M.win) });
  if (asleep()) net.send({ t: 'next' });
}
