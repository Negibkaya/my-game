import { snd } from '../../engine/audio/audio.js';
import { ui, fx, input, pressQ, NET } from '../context.js';
import { session } from '../session.js';
import { views } from '../match/match-state.js';
import { HEROES } from '../../content/heroes/index.js';
import { SCHEMES } from '../../engine/input/input.js';
import { ULT_AT } from '../../core/world/world.js';
import { S } from '../config/settings.js';
import { showResult } from '../match/round.js';
import { startDemo } from '../scenes/demo-battle.js';
import { stepLab } from '../scenes/training-lab.js';
import { produceFrame, applyFrame } from './frames.js';

export function beginFight() {
  session.state = 'fight';
  session.w.live = true;
  for (const v of views.values()) v.live = true;
  ui.ban('Бой!', '', 700);
  snd('go');
}
export function stepGame(dt, netFrames = null) {
  session.st += dt;
  if (session.state === 'intro') {
    session.av.update(dt);
    const on = (ui.show = session.av.introT > 1.15);
    for (const v of views.values()) v.g.visible = on;
    for (const m of fx.props.values()) m.visible = session.av.introT > 1;
    if (session.av.introT > 1.2) {
      const n = Math.ceil(3 - (session.st - 1.2) / 0.75);
      if (n !== session.M.cd) {
        session.M.cd = n;
        if (n > 0) {
          ui.ban(String(n), n === 3 ? `${HEROES[session.me.hero].n}: ${SCHEMES[S.scheme].help}` : '');
          snd('count');
        } else beginFight();
      }
    }
    session.w.step(0);
    return;
  }
  if (session.state === 'lab') {
    stepLab(dt);
    return;
  }
  if (session.state === 'demo') {
    for (const u of session.w.units) u.bot?.update(dt);
    session.w.step(dt);
    session.dmT += dt;
    if (session.dmT > 5 && session.w.alive().length <= 1) startDemo();
    return;
  }
  if (session.state === 'fight') {
    if (NET.mode === 'online' && !netFrames) return; // онлайн-бой шагает только по кадрам сервера (netPlay), иначе клиенты разойдутся
    if (netFrames)
      session.M.players.forEach((p, i) => {
        if (!p.bot && p.u) applyFrame(p.u, netFrames[i]);
      });
    else if (!session.me.dead) applyFrame(session.me, produceFrame());
    else {
      session.me.mx = session.me.mz = 0;
      pressQ.length = 0;
    }
    if (!session.M.ultSaid && session.w.time > ULT_AT) {
      session.M.ultSaid = true;
      if (!session.me.dead) {
        ui.ban('Ульта готова', `Жми ${SCHEMES[S.scheme].lab.R}`, 1300);
        snd('ult');
      }
    }
  }
  if (session.state === 'fight') for (const u of session.w.units) u.bot?.update(dt);
  if (session.state === 'over') {
    for (const u of session.w.units) u.mx = u.mz = 0;
    if (session.st > 2.9) {
      session.state = 'result';
      input.active = false;
      session.M.final = session.M.win.score >= session.M.goal;
      ui.ban('');
      showResult();
      return;
    }
    if (session.st > 0.5) {
      session.w.arena.sudden = false;
      session.w.arena.shrinkStart = 1e9;
    }
  }
  session.w.step(dt);
}
