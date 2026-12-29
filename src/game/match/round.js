import { chat } from '../chat/chat-bridge.js';
import { botReact } from '../chat/bot-chatter.js';
import { fx, input, ui, pressQ, hbufs, NET, clock } from '../context.js';
import { session } from '../session.js';
import { views } from './match-state.js';
import { ArenaView } from '../../engine/arena/arena-view.js';
import { MapEventsView } from '../../engine/arena/map-events-view.js';
import { MAPS, EVENTS } from '../../content/maps.js';
import { THEMES } from '../../content/themes.js';
import { UnitView } from '../../engine/view/unit-view.js';
import { COLORS } from '../../shared/modes.js';
import { makeRound, randomHeroes, rngFromSeed, scoreKill } from '../../core/match/match.js';
import { skinKey } from '../../content/skins.js';
import { S, applyPendingBalance } from '../config/settings.js';
import { canvas, scene } from '../render/stage.js';
import { theme, cen, setTheme, endShow } from '../scenes/showcase.js';
import { CFG } from '../../core/balance/balance.js';
import { getBinds, keyLabel } from '../../engine/input/input.js';
import { snd } from '../../engine/audio/audio.js';
import { netRoundOver } from '../online/lockstep.js';
import { LOOT } from '../../core/world/loot.js';

export function clearRound() {
  for (const v of views.values()) v.dispose();
  views.clear();
  session.av?.dispose();
  session.av = null;
  session.mv?.dispose();
  session.mv = null;
  fx.reset();
  chat.reset();
  session.w = null;
}
export function startRound(netp = null) {
  endShow();
  clearRound();
  session.M.round++;
  pressQ.length = 0;
  hbufs.clear();
  let seed = (Math.random() * 4294967296) >>> 0,
    thIdx = session.M.fixed ? session.M.th : (session.M.th + session.M.round) % THEMES.length;
  if (netp) {
    session.M.goal = netp.goal;
    session.M.scoring = ['points', 'wins'].includes(netp.scoring) ? netp.scoring : netp.players[0]?.tm ? 'wins' : 'points';
    session.M.players = netp.players.map((q, i) => ({
      id: q.id,
      name: q.name,
      hero: q.hero,
      score: netp.scores?.[i] || 0,
      prev: netp.scores?.[i] || 0,
      bot: q.bot ? 1 : 0,
      level: q.level || 'normal',
      color: q.color,
      team: q.team,
      tm: !!q.tm,
      skin: q.skin || null,
    }));
    seed = netp.seed >>> 0;
    thIdx = netp.theme;
    NET.mySlot = Math.max(
      0,
      netp.players.findIndex(q => q.id === NET.myId),
    );
    Object.assign(NET, {
      tick: 0,
      q: [],
      last: [],
      acc: 0,
      starve: 0,
      sent: null,
      acked: false,
      stats: { stalls: 0, maxQ: 0, skipped: 0 },
    });
    clock.newRound();
  } else session.M.players.find(p => p.me).hero = S.hero;
  const rnd = rngFromSeed(seed);
  if (!netp) {
    randomHeroes(session.M.players, rnd);
    for (const p of session.M.players) p.prev = p.score;
  }
  setTheme(THEMES[thIdx]);
  applyPendingBalance(); // баланс с сервера применяется только между раундами, иначе клиенты разойдутся
  session.w = makeRound(session.M.players, { fx, rnd, level: S.level, theme });
  // скин — чисто визуальная пометка на юните: симуляция её не читает
  if (!netp) for (const p of session.M.players) p.skin = p.bot ? null : S.skins[p.hero] || null;
  for (const p of session.M.players) p.u.skin = p.skin;
  session.mp = netp ? session.M.players[NET.mySlot] : session.M.players.find(p => p.me);
  session.me = session.mp.u;
  fx.me = session.me;
  session.av = new ArenaView(session.w.arena, theme);
  scene.add(session.av.group);
  session.mv = new MapEventsView(session.w, scene, fx);
  fx.addProps(session.w, theme);
  for (const m of fx.props.values()) m.visible = false;
  session.M.players.forEach((p, i) => views.set(p.u, new UnitView(p.u, scene, COLORS[p.color], p === session.mp)));
  for (const [u, v] of views) v.ally = u.team === session.me.team;
  for (const v of views.values()) v.g.visible = false;
  session.w.onKill = onKill;
  ui.show = false;
  ui.battle(session.M, session.me);
  ui.mapInfo(theme.name, MAPS[theme.id]);
  session.state = 'intro';
  session.st = 0;
  session.ff = false;
  session.paused = false;
  session.acc = 0;
  session.clickTo = null;
  input.mouse.lt = input.mouse.rt = false;
  session.zoom = 1;
  session.M.cd = 4;
  session.M.ultSaid = false;
  input.active = true;
  input.armed = null;
  document.body.classList.add('play');
  cen.set(session.me.x * 0.3, 0, session.me.z * 0.3);
  canvas.focus({ preventScroll: true });
}
fx.on.text = (u, v, c, s) => {
  if (!session.w) return;
  if (
    S.dmgText !== 'off' &&
    (u === session.me || s === session.me || c === 'heal' || Math.hypot(u.x - session.me.x, u.z - session.me.z) < 14)
  )
    ui.pop(u, v, c, s);
  if (u === session.me && c === '') fx.shake(Math.min(0.5, v * 0.09), session.me.x, session.me.z);
};
fx.on.unit = u => {
  const v = new UnitView(u, scene, '#ff9a3c', false);
  v.live = true;
  views.set(u, v);
};
fx.on.unitGone = u => {
  const v = views.get(u);
  if (v) {
    fx.burst(u.x, 1, u.z, '#ff8a2f', 24, { sp: 5 });
    v.dispose();
    views.delete(u);
  }
};
fx.on.propHit = p => {
  // HP пропса показываем, только если он рядом (как числа урона); руны сюда не попадают — у них своя постоянная подпись
  if (session.state === 'fight' && session.me && Math.hypot(p.x - session.me.x, p.z - session.me.z) < 14) ui.propHp(p);
};
fx.on.runeSpawn = p => {
  ui.propHp(p); // у руны HP видно постоянно, пока жива
  if (session.state === 'fight' && session.me && !session.me.dead)
    ui.ban(
      p.kind === 'runeHeal' ? 'Руна лечения в центре!' : 'Руна двойного урона в центре!',
      p.kind === 'runeHeal'
        ? `Добей её последним ударом — +${CFG.runes.heal} HP`
        : `Добей её последним ударом — ×2 урона на ${CFG.runes.doubleT} с`,
      2200,
    );
};
fx.on.runeBonus = (p, s) => {
  if (session.state === 'demo') return; // в фоновом бою меню боевого HUD нет
  if (s === session.me && p.kind === 'runeDouble') ui.ban('Двойной урон ×2!', '', 1300);
  else if (s === session.me) ui.ban(`Лечение +${CFG.runes.heal} HP`, '', 1300);
};
const LOOT_TEXT = {
  nothing: ['Ящик пуст', ''],
  mine: ['Мина!', 'Не наступай на неё'],
  heal: ['Аптечка', `+${LOOT.heal} HP`],
  haste: ['Ускорение', `${LOOT.haste.t} с`],
  invis: ['Невидимость', `${LOOT.invisT} с`],
  cd: ['Перезарядка', `способности на ${LOOT.cdCut} с быстрее`],
};
fx.on.crate = (s, loot) => {
  if (session.state === 'fight' && s === session.me && !s.dead) ui.ban(...LOOT_TEXT[loot], 1300);
};
fx.on.mapEvent = (phase, ev) => {
  if (!session.w || session.state !== 'fight') return;
  const info = EVENTS[ev.id];
  if (phase === 'warn') {
    ui.ban(`Надвигается: ${info.n}`, info.d, 2600);
    snd('count');
  } else if (phase === 'start') {
    ui.ban(info.n + '!', info.d, 1600);
    snd(ev.id === 'storm' ? 'thunder' : ev.id === 'zerog' ? 'ult' : 'wind');
  } else if (phase === 'gust') snd('wind');
};
export function onKill(u, by, cause) {
  scoreKill(session.M.players, u, by, session.M.scoring);
  botReact(u, by);
  if (by && by !== u && by.skin === 'abyss') fx.abyssKill(u.x, u.z); // фирменное добивание арканы
  if (by && by !== u && by.hero === 'babah' && by.skin === 'stars') fx.starsKill(u.x, u.z); // аркана Бабаха: в небо падающей звездой
  ui.kill(u, by, cause);
  if (by === session.me) ui.ban(cause === 'fall' ? 'В пропасть!' : 'Повержен!', '', 900);
  const a = session.w.alive(),
    tm = session.M.players[0].tm,
    over = new Set(a.map(x => x.team)).size <= 1;
  if (u === session.me) {
    ui.ban(
      'Ты выбыл',
      NET.mode === 'online'
        ? tm
          ? 'Следи за своей командой'
          : 'Смотри, кто устоит'
        : `${keyLabel(getBinds().skip[0] || getBinds().skip[1])} — перемотать раунд до конца`,
      0,
    );
    input.armed = null;
    snd('lose');
  }
  if (!over || session.state !== 'fight') return;
  session.w.stopMap();
  session.state = 'over';
  session.st = 0;
  session.slowmo = 1;
  const team = a[0] ? a[0].team : u.team,
    win = a[0]?.p || u.p;
  session.M.win = win;
  if (tm)
    for (const p of session.M.players) {
      if (p.team === team) p.score++;
    }
  else win.score++;
  for (const x of a) {
    views.get(x).win = true;
    x.invuln = 99;
    x.stun = 0;
  }
  const mine = tm ? team === session.me.team : win === session.mp;
  ui.chips();
  ui.ban(
    mine ? (tm ? 'Раунд за вами!' : 'Ты устоял!') : 'Раунд окончен',
    tm ? (mine ? 'Команда удержала остров' : 'Соперники удержали остров') : mine ? 'Последний на острове' : `Устоял ${win.name}`,
    0,
  );
  snd(mine ? 'win' : 'lose');
  session.ff = false;
  if (NET.mode === 'online') netRoundOver();
}
export function showResult() {
  const tm = session.M.players[0].tm,
    mine = tm ? session.M.win.team === session.me.team : session.M.win === session.mp;
  ui.result({
    final: session.M.final,
    mine,
    team: tm,
    scoring: session.M.scoring || (tm ? 'wins' : 'points'),
    winName: session.M.win.name,
    winTeam: session.M.win.team,
    myTeam: session.me.team,
    goal: session.M.goal,
    round: session.M.round,
    players: session.M.players.map(p => ({
      name: p.name,
      me: p === session.mp,
      hero: skinKey(p.hero, p.skin),
      score: p.score,
      add: p.score - p.prev,
      kills: p.u.kills,
      dmg: Math.round(p.u.dmgDone),
      color: p.color,
      team: p.team,
      bot: !!p.bot,
    })),
  });
}
