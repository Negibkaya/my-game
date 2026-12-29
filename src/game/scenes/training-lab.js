import { ArenaView } from '../../engine/arena/arena-view.js';
import { THEMES } from '../../content/themes.js';
import { UnitView } from '../../engine/view/unit-view.js';
import { COLORS } from '../../shared/modes.js';
import { makeRound, rngFromSeed } from '../../core/match/match.js';
import { wake, audio } from '../../engine/audio/audio.js';
import { store, S, applyPendingBalance } from '../config/settings.js';
import { scene, cam, W, H } from '../render/stage.js';
import { fx, input, ui, pressQ, hbufs } from '../context.js';
import { theme, cen, camP, setTheme, endShow, showcase } from './showcase.js';
import { session } from '../session.js';
import { views } from '../match/match-state.js';
import { clearRound } from '../match/round.js';
import { toMenu } from '../match/navigation.js';
import { HEROES } from '../../content/heroes/index.js';
import { produceFrame, applyFrame } from '../simulation/frames.js';
import { aim } from '../render/projection.js';

// ---------- тренировочное лобби: герой против манекенов, все способности вживую ----------
// «Предпоказ» (LB.auto, кнопка слева сверху) сам кастует способности по кругу; выключен —
// обычный режим как в игре: WASD/мышь/клавиши, прицел как в бою.
export let LB = null;
export let labFrom = 'menu';
export let labPrevM = null;
export const RIGHT0 = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
export const SEQ = ['A', 'A', 'Q', 'A', 'E', 'F', 'Q', 'R'];
export const labAt = (side, depth) => ({ x: RIGHT0.x * side - Math.SQRT1_2 * depth, z: RIGHT0.z * side - Math.SQRT1_2 * depth });
export function startLab(hero = S.hero, from = 'menu') {
  applyPendingBalance();
  endShow();
  clearRound();
  wake();
  S.hero = hero;
  store.set(S);
  labFrom = from;
  if (from === 'lobby' && !(session.M && session.M.goal === 99)) labPrevM = session.M; // матч между раундами не теряем
  const dummies = ['volta', 'ineya', 'silfa', 'bazalt'].filter(h => h !== hero).slice(0, 3);
  const pls = [
    { name: 'Ты', me: true, hero, score: 0, prev: 0, color: 0 },
    ...dummies.map((h, i) => ({ name: 'Манекен', hero: h, score: 0, prev: 0, color: i + 1 })),
  ];
  session.M = { goal: 99, round: 1, players: pls, th: 0 };
  setTheme(THEMES[0]);
  session.w = makeRound(pls, { fx, rnd: rngFromSeed(11), level: 'normal', theme, map: null });
  session.mp = pls[0];
  session.me = session.mp.u;
  fx.me = session.me;
  session.w.props.length = 0;
  session.w.runeNext = 1e9;
  session.w.time = 100;
  session.w.onKill = () => {};
  session.w.arena.shrinkStart = 1e9; // без распада по краям, но плитки от способностей рушатся (arena.step всё равно крутит падение/лёд)
  for (const t of session.w.arena.tiles) if (t.state === 'solid') t.home = 1; // какие плитки восстанавливать через 5 с
  for (const p of pls.slice(1)) {
    p.u.max = 9999;
    p.u.hp = 9999;
  } // манекены практически бессмертны
  session.av = new ArenaView(session.w.arena, theme);
  session.av.introT = 1.7;
  session.av.refresh();
  scene.add(session.av.group);
  const homes = [labAt(-3, 0), labAt(2.6, -2.4), labAt(3, 0.2), labAt(2.2, 2.8)];
  pls.forEach((p, i) => {
    const u = p.u;
    Object.assign(u, homes[i]);
    u.home = homes[i];
    u.face = Math.atan2(homes[i ? 0 : 2].x - u.x, homes[i ? 0 : 2].z - u.z);
    u.ax = homes[2].x;
    u.az = homes[2].z;
    u.skin = i === 0 ? S.skins[u.p?.hero || u.hero] || null : null;
    views.set(u, new UnitView(u, scene, COLORS[i], i === 0));
  });
  for (const v of views.values()) {
    v.live = true;
    v.g.visible = true;
  }
  const keep = LB || { auto: true, slow: false, close: false, shoot: false };
  LB = { ...keep, t: 1.2, i: 0, manual: 0, shot: 1, lock: 0, clock: 0, healT: 10 };
  session.w.live = true;
  session.state = 'lab';
  session.paused = false;
  input.active = true;
  input.armed = null;
  pressQ.length = 0;
  hbufs.clear();
  session.zoom = 1;
  ui.show = true;
  cen.set(0, 0, 0);
  camP.x = 0;
  document.body.classList.add('play');
  ui.battle(session.M, session.me);
  ui.hud.classList.add('labhud'); // боевой HUD: плашки юнитов + док с HPNow игрока; лишнее (счёт/часы) прячет CSS
  ui.lab(hero, LB, {
    hero: h => startLab(h, labFrom),
    skin: sid => labSetSkin(sid),
    cast: k => {
      LB.manual = 0;
      labCast(k);
    },
    exit: () => exitLab(),
    toggle: k => {
      LB[k] = !LB[k];
    },
  });
}
// смена облика в самой лабе: запоминаем как обычный выбор и переодеваем живой риг, сцену не перезапускаем
export function labSetSkin(sid) {
  const u = session.me;
  if (!u) return;
  if (sid) S.skins[u.hero] = sid;
  else delete S.skins[u.hero];
  store.set(S);
  views.get(u)?.setSkin(sid || null);
}
export function exitLab() {
  if (labFrom === 'lobby' && labPrevM) {
    session.state = 'lobby';
    session.paused = false;
    input.active = false;
    document.body.classList.remove('play');
    clearRound();
    showcase();
    session.M = labPrevM;
    ui.lobby(session.M);
  } else toMenu();
}
// остров в лабе сам восстанавливается: повреждённые плитки лечатся, рухнувшие встают через 5 с
export function labRestoreTiles() {
  const full = session.w.arena.tileHp || 2;
  for (const t of session.w.arena.tiles) {
    if (t.state === 'solid') {
      if (t.hp < full) {
        t._hurtAt ??= LB.clock;
        if (LB.clock - t._hurtAt >= 5) {
          t.hp = full;
          t._hurtAt = undefined;
          session.w.arena.dirty.add(t);
        }
      } else t._hurtAt = undefined;
    } else if (t.home && (t.state === 'falling' || t.state === 'void')) {
      t._goneAt ??= LB.clock;
      if (LB.clock - t._goneAt >= 5) {
        t._goneAt = undefined;
        t.state = 'solid';
        t.hp = full;
        t.ice = 0;
        t.y = -2.5;
        t.vy = 0;
        t.rx = t.rz = t.wx = t.wz = 0;
        t.rise = 1;
        t.foot = 0;
        session.w.arena.active.add(t);
        session.w.arena.dirty.add(t);
        session.w.arena.version++;
      }
    }
  }
}
export function labCast(k) {
  if (!session.w || session.me.casting || session.me.channel || session.me.dead) return false;
  const ab = session.me.kit[k],
    dummy = session.w.units.filter(u => u !== session.me && !u.own)[1],
    kind = ab.ai?.k,
    gap = ab.lg ?? (kind === 'melee' ? 1.9 : kind === 'self' ? 2.4 : kind === 'gap' || kind === 'move' ? 6 : 5.6);
  if (!session.me.leap && !session.me.dash) {
    const p = { x: dummy.x - RIGHT0.x * gap, z: dummy.z - RIGHT0.z * gap };
    if (Math.hypot(session.me.x - p.x, session.me.z - p.z) > 0.6) {
      session.me.x = p.x;
      session.me.z = p.z;
      session.me.falling = false;
      session.me.y = 0;
    }
  }
  let tx = dummy.x,
    tz = dummy.z;
  if (k === 'E' && session.me.hero === 'klats') {
    tx = session.me.x + Math.SQRT1_2 * -4;
    tz = session.me.z - 4 * Math.SQRT1_2;
  }
  session.me.cd[k] = 0;
  session.me.atkN = 0;
  session.me.stun = session.me.sil = session.me.root = session.me.disarm = 0;
  if (session.w.tryCast(session.me, k, tx, tz)) {
    ui.labFlash(k);
    LB.t = k === 'R' ? (session.me.hero === 'icarus' ? 6.5 : session.me.hero === 'kitsu' ? 1.2 : 4) : k === 'A' ? 1.1 : 2.6;
    return true;
  }
  return false;
}
export function stepLab(dt) {
  LB.manual -= dt;
  LB.t -= dt;
  LB.clock += dt;
  session.w.time = 100 + (session.w.time % 1);
  if ((LB.healT -= dt) <= 0) {
    // каждые 10 с — полное восстановление (манекены и герой), мёртвых воскрешаем домой
    LB.healT = 10;
    for (const u of session.w.units) {
      if (u.own) continue;
      u.hp = u.max;
      if (u.dead) {
        u.dead = false;
        Object.assign(u, u.home);
        u.y = 0;
        u.vy = u.vx = u.vz = 0;
        u.falling = false;
        u.dash = u.leap = u.casting = u.channel = null;
      }
    }
  }
  labRestoreTiles();
  const d = input.dir();
  if (d.x || d.y || pressQ.length || input.mouse.l || input.mouse.lt || input.mouse.r || input.mouse.rt) LB.manual = 5;
  for (const u of session.w.units) {
    if (u.own) continue;
    if (u.dead || u.falling || u.y < -1.5 || Math.hypot(u.x, u.z) > 14) {
      Object.assign(u, u.home);
      u.y = 0;
      u.vy = 0;
      u.falling = false;
      if (u.dead) {
        u.dead = false;
        u.hp = u.max;
        u.dash = u.leap = u.casting = u.channel = null;
      }
    }
    if (u !== session.me) {
      const dx = u.home.x - u.x,
        dz = u.home.z - u.z,
        l = Math.hypot(dx, dz);
      if (l > 0.25) {
        u.mx = (dx / l) * 0.6;
        u.mz = (dz / l) * 0.6;
      } else {
        u.mx = u.mz = 0;
        if (!u.casting && !u.act) u.face = Math.atan2(session.me.x - u.x, session.me.z - u.z);
      }
      u.cd.A = 0;
    }
  }
  if (LB.manual > 0) {
    if (pressQ.length) session.me.cd[pressQ[0]] = 0;
    applyFrame(session.me, produceFrame());
  } else {
    session.me.mx = session.me.mz = 0;
    if (LB.auto && LB.t <= 0 && !session.me.casting && !session.me.channel && !session.me.act && !session.me.dash && !session.me.leap) {
      const seq = HEROES[session.me.hero].seq || SEQ,
        k = seq[LB.i++ % seq.length];
      if (!labCast(k)) LB.t = 0.2;
    }
  }
  if (LB.shoot && (LB.shot -= dt) <= 0) {
    LB.shot = 0.7;
    const foes = session.w.units.filter(
      u => u !== session.me && !u.own && u.stun <= 0 && !u.casting && ['volta', 'ineya', 'silfa'].includes(u.hero),
    );
    const f = foes[(Math.random() * foes.length) | 0];
    if (f) session.w.start(f, 'A', f.kit.A, session.me.x, session.me.z);
  }
  session.w.step(dt);
}
export function labCamera(dt) {
  // крупный план — как был, не зависит от предпоказа
  if (LB.close) {
    const k = 1 - Math.exp(-dt * 4),
      D = 18 * session.zoom * Math.max(1, 1.25 / (W / H));
    cen.x += (session.me.x - cen.x) * k;
    cen.z += (session.me.z - cen.z) * k;
    camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 4));
    const dist = camP.x,
      pitch = 0.62,
      sh = fx.sh * fx.sh * 0.4,
      t = performance.now() * 0.03;
    cam.position.set(
      cen.x + Math.cos(pitch) * dist * Math.SQRT1_2 + Math.sin(t * 1.7) * sh,
      Math.sin(pitch) * dist + Math.sin(t * 2.3) * sh,
      cen.z + Math.cos(pitch) * dist * Math.SQRT1_2,
    );
    cam.lookAt(cen.x, 0.7, cen.z);
    cam.setViewOffset(W, H, W > 900 ? -W * 0.06 : 0, H * 0.07, W, H);
    audio.x = cen.x;
    audio.z = cen.z;
    return;
  }
  if (LB.auto) {
    // предпоказ: близкая камера между героем и манекеном — кадрирование для обзоров спеллов
    const foes = session.w.units.filter(u => u !== session.me && !u.own),
      f = foes[1],
      k = 1 - Math.exp(-dt * 4);
    cen.x += (session.me.x * 0.45 + f.x * 0.55 - cen.x) * k;
    cen.z += (session.me.z * 0.45 + f.z * 0.55 - cen.z) * k;
    const fit = Math.max(1, 1.25 / (W / H)),
      D = 29 * session.zoom * fit;
    camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 4));
    const dist = camP.x,
      pitch = 0.8,
      sh = fx.sh * fx.sh * 0.4,
      t = performance.now() * 0.03;
    cam.position.set(
      cen.x + Math.cos(pitch) * dist * Math.SQRT1_2 + Math.sin(t * 1.7) * sh,
      Math.sin(pitch) * dist + Math.sin(t * 2.3) * sh,
      cen.z + Math.cos(pitch) * dist * Math.SQRT1_2,
    );
    cam.lookAt(cen.x, 0.7, cen.z);
    cam.setViewOffset(W, H, W > 900 ? -W * 0.06 : 0, H * 0.07, W, H);
    audio.x = cen.x;
    audio.z = cen.z;
    return;
  }
  // предпоказ выкл: обычный режим как в игре — та же камера, что в бою (camera())
  let tx, tz;
  const p = aim();
  tx = session.me.x + Math.max(-5, Math.min(5, p.x - session.me.x)) * 0.16;
  tz = session.me.z + Math.max(-5, Math.min(5, p.z - session.me.z)) * 0.16;
  if (session.me.falling) {
    tx = session.me.x;
    tz = session.me.z;
  }
  const k = 1 - Math.exp(-dt * 6);
  cen.x += (tx - cen.x) * k;
  cen.z += (tz - cen.z) * k;
  const D = (W / H < 1 ? 56 : 44) * session.zoom;
  camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 3));
  const d = camP.x,
    sh = fx.sh * fx.sh * 0.55,
    t = performance.now() * 0.03,
    pitch = 0.88;
  cam.clearViewOffset();
  cam.position.set(cen.x + Math.cos(pitch) * d * Math.SQRT1_2, Math.sin(pitch) * d, cen.z + Math.cos(pitch) * d * Math.SQRT1_2);
  cam.lookAt(cen.x, 0.4, cen.z);
  cam.position.x += Math.sin(t * 1.7) * sh;
  cam.position.y += Math.sin(t * 2.3) * sh;
  cam.position.z += Math.cos(t * 1.9) * sh;
  audio.x = cen.x;
  audio.z = cen.z;
}
