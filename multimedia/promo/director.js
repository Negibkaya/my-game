// Режиссёр ролика: настоящая симуляция и рендер игры + постановочные сцены по битам музыки.
import * as THREE from 'three';
import { HEROES } from '../src/content/heroes/index.js';
import '../src/engine/fx/nimba-fx.js';
import '../src/engine/fx/tide-fx.js';
import { renderer, scene, cam, composer, grade, sun, hemi, bloom, applyQuality } from '../src/game/render/stage.js';
import { quality } from '../src/game/render/quality.js';
import { FX } from '../src/engine/fx/fx.js';
import { Arena } from '../src/core/arena/arena.js';
import { World } from '../src/core/world/world.js';
import { Bot } from '../src/core/ai/bot.js';
import { rngFromSeed } from '../src/core/match/match.js';
import { ArenaView } from '../src/engine/arena/arena-view.js';
import { UnitView } from '../src/engine/view/unit-view.js';
import { skyPlane } from '../src/engine/arena/sky.js';
import { THEMES } from '../src/content/themes.js';
import { propMesh } from '../src/engine/models/props.js';
import { snd, wake, setVolume, audio } from '../src/engine/audio/audio.js';
import { COLORS } from '../src/shared/modes.js';

export const BPM = 130, BEAT = 60 / BPM, FPS = 30, TOTAL_BEATS = 56;
const b = n => n * BEAT;
Math.random = rngFromSeed(7); // одинаковый рендер от запуска к запуску

quality.reset('high');
applyQuality();
cam.near = 0.3;
const fx = new FX(scene);
fx.cam = cam;
fx.colors = u => HEROES[u.hero].c;

const overlay = document.getElementById('o');
const el = (cls, parent = overlay, html = '') => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  parent.appendChild(d);
  return d;
};

// ---------- звук: копим события, потом синтезируем теми же функциями игры ----------
let now = 0;
const sounds = [];
let muted = false;
fx.snd = (n, x, z) => {
  if (!muted) sounds.push({ t: now, n });
};

// ---------- мир ----------
let G = null, sky = null;
function setTheme(th) {
  if (sky) {
    sky.removeFromParent();
    sky.geometry.dispose();
    sky.userData.mat.dispose();
  }
  sky = skyPlane(th);
  sky.position.y = -48;
  scene.add(sky);
  scene.fog.color.set(th.sky[1]);
  scene.background = new THREE.Color(th.sky[1]);
  sun.color.set(th.sun);
  hemi.color.set(th.hemi[0]);
  hemi.groundColor.set(th.hemi[1]);
}
function build({ theme = 0, rings = 7, seed = 3, units, bots = false, props = [] }) {
  if (G) {
    for (const v of G.views) v.dispose();
    G.av.dispose();
    for (const m of G.decor) m.removeFromParent();
    fx.reset();
    for (const d of G.bars) d.remove();
    for (const n of G.nums) n.d.remove();
  }
  const th = THEMES[theme], rnd = rngFromSeed(seed);
  setTheme(th);
  const arena = new Arena(rings, rnd);
  const w = new World({ arena, fx, rnd });
  arena.onFall = t => fx.tileFall(t);
  arena.shrinkStart = 1e9;
  w.time = 100;
  w.runeNext = 1e9;
  w.live = true;
  w.onKill = () => {};
  const us = units.map((o, i) => {
    const u = w.add({ hero: o.hero, name: o.hero, x: o.x, z: o.z, face: o.face ?? 0, team: i });
    if (o.max) u.max = o.max;
    u.hp = o.hp ?? u.max;
    u.ax = 0;
    u.az = 0;
    if (bots) u.bot = new Bot(u, w, 'master');
    return u;
  });
  const av = new ArenaView(arena, th);
  av.introT = 1.7;
  av.refresh();
  scene.add(av.group);
  const views = us.map((u, i) => {
    const v = new UnitView(u, scene, i === 0 ? '#6dffb4' : COLORS[(i % 5) + 1], false);
    v.live = true;
    v.g.visible = true;
    return v;
  });
  const decor = props.map(([kind, x, z]) => {
    const m = propMesh(kind, th.pal);
    m.position.set(x, 0, z);
    scene.add(m);
    return m;
  });
  G = { w, av, us, views, decor, bars: us.map(() => el('hp', overlay, '<i></i>')), nums: [], hud: true };
  fx.on.text = (u, v, c) => {
    if (!G.hud || c === 'dot') return;
    const heal = c === 'heal';
    const d = el('num', overlay, (heal ? '+' : '-') + Math.round(v) + (heal ? ' HP' : ''));
    d.style.color = heal ? '#6dffb4' : '#ffd84a';
    d.style.fontSize = (heal ? 66 : 58 + Math.min(5, v) * 9) + 'px';
    G.nums.push({ d, u, t: now, x: u.x, z: u.z, heal });
  };
  return G;
}

// ---------- камера ----------
const lerp = (a, c, k) => a + (c - a) * k;
const clamp = v => Math.max(0, Math.min(1, v));
const out = k => 1 - (1 - clamp(k)) ** 3;
const io = k => ((k = clamp(k)) < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
/** орбитальная камера: цель, дистанция, азимут (0 = с +z), высота в радианах */
function orbit(tx, ty, tz, d, yaw, pitch, fov = 30) {
  cam.fov = fov;
  cam.updateProjectionMatrix();
  const sh = fx.sh * fx.sh * 0.45, s = now * 30;
  cam.position.set(
    tx + Math.sin(yaw) * Math.cos(pitch) * d + Math.sin(s * 1.7) * sh,
    ty + Math.sin(pitch) * d + Math.sin(s * 2.3) * sh,
    tz + Math.cos(yaw) * Math.cos(pitch) * d,
  );
  cam.lookAt(tx, ty, tz);
  cam.updateMatrixWorld();
}

// ---------- титры ----------
function title(lines, { top = 250, from = 0.05, to = 99 } = {}) {
  let y = top;
  return lines.map((l, i) => {
    const d = el('line ' + (l.cls || 'big'));
    const s = document.createElement('span');
    s.innerHTML = l.text;
    d.appendChild(s);
    d.style.top = y + 'px';
    s.style.fontSize = (l.size || 100) + 'px';
    s.style.color = l.color || '#fff';
    const max = 940;
    if (s.offsetWidth > max) s.style.fontSize = ((l.size || 100) * max) / s.offsetWidth + 'px';
    y += l.h || (l.size || 100) * 1.08 + 24;
    return { d, s, from: from + i * 0.09 + (l.delay || 0), to };
  });
}
const P = '#6dffb4', AU = '#ffd35a';
const ability = (key, name, sub) => title([
  { text: `<span class="key">${key}</span>`, size: 40, h: 118 },
  { text: name, size: name.length > 10 ? 84 : 118, color: P },
  { text: sub[0], cls: 'sub', size: 58, h: 74, delay: 0.12 },
  ...(sub[1] ? [{ text: sub[1], cls: 'sub', size: 58, delay: 0.12 }] : []),
], { top: 205 });

const go = (u, x, z) => {
  u.mx = x;
  u.mz = z;
};
const cast = (k, x, z) => {
  const u = G.us[0];
  u.cd[k] = 0;
  u.atkN = 0;
  if (!G.w.tryCast(u, k, x, z)) console.log('cast failed', k, now);
};
const face = (u, t) => {
  u.face = Math.atan2(t.x - u.x, t.z - u.z);
};

// ---------- сцены (from/to в битах) ----------
const SHOTS = [
  { // крючок: замах ульты в замедлении, удар ровно на дропе
    from: 0, to: 4,
    setup() {
      build({ theme: 2, rings: 8, seed: 5, units: [
        { hero: 'mortis', x: 0, z: 5, face: Math.PI },
        { hero: 'volta', x: 0.1, z: 1.2, hp: 5 },
        { hero: 'ineya', x: -0.3, z: -0.9, hp: 5 },
        { hero: 'kitsu', x: 0.35, z: -3, hp: 5 },
      ] });
      cast('R', 0, -5);
      return title([{ text: 'ONE SWING.', size: 122 }], { top: 280, from: -1 });
    },
    speed: () => 0.75 / b(4) * 0.999,
    cam: t => orbit(0, 1.35, 5, lerp(7.6, 5.6, io(t / b(4))), Math.PI + 0.42 - t * 0.12, 0.13, 36),
    hud: false,
  },
  {
    from: 4, to: 8, keep: true,
    setup: () => title([{ text: 'IT SPLITS', size: 110 }, { text: 'THE ISLAND.', size: 108, color: P }], { top: 250, from: 0.12 }),
    speed: t => (t < 0.55 ? 0.42 : lerp(0.42, 1.15, out((t - 0.55) / 0.5))),
    cam: t => orbit(0, 0, lerp(2.2, 0.2, out(t / 1.6)), lerp(21, 27, out(t / 1.8)), 0.16 - t * 0.04, 0.92, 34),
    punch: true,
  },
  { // герой
    from: 8, to: 14,
    setup() {
      build({ theme: 1, rings: 4, seed: 9, units: [{ hero: 'mortis', x: 0, z: 0, face: 0 }],
        props: [['crystal', -3.2, -2.6], ['crystal', 3.3, -3], ['rock', 3.6, 0.6]] });
      G.views[0].ring.material.opacity = 0;
      return [
        ...title([{ text: 'MORTIS', size: 176 }, { text: 'THE BONE KING', size: 66, color: AU }], { top: 250, from: 0.1 }),
      ];
    },
    events: [[b(2.6), () => { G.us[0].act = { n: 'slash', t: 0, w: 0.3, d: 0.95 }; }]],
    cam: t => orbit(0, lerp(1.55, 1.4, io(t / b(6))), 0, lerp(6.4, 8.8, io(t / b(6))), lerp(-0.62, 0.32, out(t / b(6))), lerp(0.04, 0.2, io(t / b(6))), 34),
    hud: false,
  },
  { // A: жатва
    from: 14, to: 20,
    setup() {
      build({ theme: 0, rings: 6, seed: 4, units: [
        { hero: 'mortis', x: -0.4, z: 1.6, face: Math.PI, hp: 31 },
        { hero: 'kvaks', x: 0.2, z: -0.5, hp: 40, face: 0 },
      ], props: [['tree', -4.2, -2.5], ['bush', 3.8, -3], ['oak', 4.6, 1], ['shroom', -3.4, 2.6]] });
      return ability('LMB', 'REAP', ['Land a swing.', 'Get HP back.']);
    },
    events: [0.08, 0.98, 1.88].map(t => [t, () => { const e = G.us[1]; cast('A', e.x, e.z); }]),
    drive() {
      const [m, e] = G.us;
      const dx = e.x - m.x, dz = e.z - m.z, d = Math.hypot(dx, dz);
      go(m, d > 2.1 ? dx / d : 0, d > 2.1 ? dz / d : 0);
      go(e, 0, 0);
      face(e, m);
    },
    cam: (t, s) => {
      const [m, e] = G.us;
      s.z = s.z == null ? (m.z + e.z) / 2 : lerp(s.z, (m.z + e.z) / 2, 0.08);
      const yaw = 0.62 - t * 0.07;
      orbit((m.x + e.x) / 2 - Math.sin(yaw) * 1.7, 0.9, s.z - Math.cos(yaw) * 1.7, lerp(15.5, 14, t / b(6)), yaw, 0.5, 34);
    },
  },
  { // Q: костяной отряд
    from: 20, to: 26,
    setup() {
      build({ theme: 0, rings: 8, seed: 12, units: [
        { hero: 'mortis', x: 0, z: 5.2, face: Math.PI },
        { hero: 'silfa', x: -1.3, z: 0.8, hp: 30 },
        { hero: 'babah', x: 1.5, z: 0.2, hp: 34 },
      ], props: [['tree', -5, -1], ['rock', 4.8, 2.4], ['bush', -4, 4], ['oak', 5.4, -4]] });
      return ability('Q', 'BONE SQUAD', ['Three skeletons.', 'They follow you.']);
    },
    events: [[0.05, () => cast('Q', 0, -1)]],
    drive(t) {
      const [, a, c] = G.us;
      const run = t > 0.25 && t < 0.75;
      go(a, run ? -0.15 : 0, run ? -0.55 : 0);
      go(c, run ? 0.1 : 0, run ? -0.5 : 0);
      if (t > 1.7 && t < 2.2) { go(a, 0.3, 0.45); go(c, -0.3, 0.45); }
    },
    cam: t => orbit(0, 0.4, lerp(0.7, -0.5, io(t / b(6))), lerp(19.5, 18, t / b(6)), -0.2 + t * 0.06, 0.74, 34),
  },
  { // E: клетка
    from: 26, to: 33,
    setup() {
      build({ theme: 1, rings: 7, seed: 21, units: [
        { hero: 'mortis', x: -0.3, z: 5, face: Math.PI },
        { hero: 'atlant', x: -0.8, z: -0.6, hp: 30 },
        { hero: 'rys', x: 0.8, z: -1.2, hp: 26 },
      ], props: [['crystal', -5.2, -3], ['tree', 5, -2], ['rock', -4.6, 3]] });
      return ability('E', 'BONE CAGE', ['Nobody walks out.']);
    },
    events: [[0.12, () => cast('E', 0, -0.9)], [1.35, () => cast('A', 0, -1)]],
    drive(t) {
      const [m, a, c] = G.us;
      if (t > 0.6 && t < 1.7) { go(a, -1, 0.35); go(c, 1, 0.1); }
      else if (t >= 1.7 && t < 2.4) { go(a, 0.2, -1); go(c, -0.3, 1); }
      else { go(a, 0, 0); go(c, 0, 0); }
      go(m, 0, t > 0.6 && m.z > 1.7 ? -1 : 0);
    },
    cam: t => orbit(0, 0.5, lerp(0.8, 0, out(t / 2)), lerp(16.5, 13.8, io(t / b(7))), 0.55 - t * 0.14, 0.68, 34),
  },
  { // F: таран
    from: 33, to: 39,
    setup() {
      build({ theme: 0, rings: 5, seed: 8, units: [
        { hero: 'mortis', x: 0, z: 2.6, face: Math.PI },
        { hero: 'muho', x: 0, z: -5.2, hp: 6, face: 0 },
      ], props: [['bush', -3.6, -2], ['tree', 3.8, -0.6], ['rock', -4, 2.4]] });
      // ставим цель у самого края острова
      const [m, e] = G.us;
      let z = 0;
      while (G.w.arena.solid(0, z - 0.3)) z -= 0.2;
      e.z = z + 0.5;
      m.z = e.z + 5;
      return ability('F', 'RAM', ['Low HP flies further.']);
    },
    events: [[0.5, () => { const e = G.us[1]; cast('F', e.x, e.z + 0.4); }]],
    drive(t) {
      const [m, e] = G.us;
      if (t < 0.5) face(e, m);
    },
    speed: t => (t > 0.85 && t < 1.7 ? 0.45 : 1),
    cam: (t, s) => {
      const [m, e] = G.us;
      s.z0 ??= e.z;
      orbit(0, 0, s.z0 + lerp(2.6, -0.6, io(t / 2)), lerp(20, 18, t / b(6)), 0.95 - t * 0.08, 0.6, 34);
    },
  },
  { // остров разваливается
    from: 39, to: 47,
    setup() {
      const ids = ['mortis', 'ineya', 'volta', 'kitsu', 'bazalt', 'klats'];
      build({ theme: 2, rings: 9, seed: 31, bots: true, units: ids.map((hero, i) => ({
        hero, x: Math.sin(i * 1.047 + 0.3) * 6, z: Math.cos(i * 1.047 + 0.3) * 6, max: 90,
      })) });
      const a = G.w.arena;
      a.shrinkStart = a.time - 34;
      for (let i = 0; i < 300; i++) sim(1 / 60, true); // бой уже в разгаре, край уже сыплется
      return title([{ text: 'AND THE FLOOR', size: 90 }, { text: 'KEEPS FALLING', size: 90, color: '#ff8a5c' }], { top: 250, from: 0.1 });
    },
    events: [[0.2, () => G.w.arena.damageLine(-9, -3, 1, 0.3, 18, 0.8, 2)], [1.5, () => G.w.arena.damage(3, 3, 3, 2)], [2.6, () => G.w.arena.damage(-4, 2, 2.6, 2)]],
    speed: () => 1.1,
    hud: false,
    cam: t => orbit(0, -1.2, 0, lerp(46, 39, io(t / b(8))), 0.5 + t * 0.16, 0.66, 30),
  },
  { // финал
    from: 47, to: 56,
    setup() {
      build({ theme: 0, rings: 3, seed: 2, units: [{ hero: 'mortis', x: 0, z: 0, face: 0.12 }],
        props: [['tree', -2.6, -2], ['rock', 2.7, -1.4]] });
      G.views[0].ring.material.opacity = 0;
      return title([
        { text: 'OBVAL', size: 196 },
        { text: 'The arena that falls apart', cls: 'sub', size: 54, h: 66, delay: 0.15 },
        { text: 'under your feet.', cls: 'sub', size: 54, h: 112, delay: 0.15 },
        { text: '<span class="pill">PLAY IN YOUR BROWSER</span>', size: 46, h: 126, color: P, delay: b(1.6) },
        { text: 'No download. Link in bio.', cls: 'sub', size: 44, h: 70, delay: b(1.6) },
      ], { top: 225, from: 0.05 }).concat(title([
        { text: '<span class="pill">Which hero should be next? Comment.</span>', cls: 'sub', size: 44, color: AU },
      ], { top: 1440, from: b(4) }));
    },
    events: [[b(3), () => { G.us[0].act = { n: 'raise', t: 0, w: 0.3, d: 1.2 }; }], [b(5), () => fx.cast(G.us[0], 'Q')]],
    cam: t => orbit(0, 1.65, 0, lerp(15.5, 13.6, out(t / b(9))), lerp(-0.4, 0.05, out(t / b(9))), 0.16, 34),
    hud: false,
  },
];

// ---------- симуляция ----------
function sim(h, silent) {
  muted = !!silent;
  const { w, av, views } = G;
  fx.time = w.time;
  for (const u of w.units) u.bot?.update(h);
  w.step(h);
  av.update(h);
  for (const v of views) {
    if (v.u.act && !w.units.some(u => u.casting || u.bot) && v.u.act.d && (v.u.act.t += 0) > v.u.act.d) v.u.act = null;
    if (v.g.visible) v.update(h, fx);
    if (v.u.dead && v.dead > 2.2) v.g.visible = false;
  }
  fx.update(h);
  muted = false;
}

const shade = el('shade');
const flash = el('');
flash.style.cssText = 'inset:0;background:#fff;opacity:0';
let applied = null;
let cur = -1, titles = [], fired = new Set(), camState = {}, frame = 0;

export function renderFrame(i, draw = true) {
  window.dbg = () => G.us.map(u => [u.hero, +u.x.toFixed(2), +u.z.toFixed(2), u.hp, u.falling, u.dead]);
  now = i / FPS;
  const beat = now / BEAT + 1e-6;
  const n = SHOTS.findIndex(s => beat >= s.from && beat < s.to);
  const S = SHOTS[n];
  if (n !== cur) {
    for (const t of titles) t.d.remove();
    cur = n;
    fired = new Set();
    camState = {};
    titles = S.setup() || [];
    if (!S.keep) sounds.push({ t: now, n: n === 0 ? 'ult' : 'swing' });
    if (S.punch) sounds.push({ t: now, n: 'boom' }, { t: now + 0.05, n: 'thunder' });
  }
  const t = now - b(S.from);
  G.hud = S.hud !== false;
  (S.events || []).forEach(([at, fn], k) => {
    if (t >= at && !fired.has(k)) { fired.add(k); fn(); }
  });
  S.drive?.(t);
  const dt = (1 / FPS) * (S.speed ? S.speed(t) : 1);
  const steps = Math.max(1, Math.ceil(dt * 60 - 1e-6));
  for (let k = 0; k < steps; k++) sim(dt / steps);
  S.cam(t, camState);
  sky.userData.mat.uniforms.t.value += dt;
  sky.position.x = cam.position.x * 0.5;
  sky.position.z = cam.position.z * 0.2;
  grade.uniforms.hit.value = fx.sh * fx.sh;

  for (const q of titles) {
    const k = out((t - q.from) / 0.28);
    q.s.style.transform = `translateY(${(1 - k) * 115}%)`;
    q.d.style.visibility = t >= q.from ? 'visible' : 'hidden';
  }
  shade.style.opacity = titles.length ? 1 : 0;
  flash.style.opacity = S.punch ? Math.max(0, 0.3 - t * 2) : 0;

  const v3 = new THREE.Vector3();
  G.us.forEach((u, k) => {
    const bar = G.bars[k];
    v3.set(u.x, u.y + 2.35, u.z).project(cam);
    const show = G.hud && !u.dead && !u.falling && G.views[k].a > 0.5;
    bar.style.display = show ? 'block' : 'none';
    bar.style.left = (v3.x + 1) * 540 - 59 + 'px';
    bar.style.top = (1 - v3.y) * 960 - 10 + 'px';
    bar.firstChild.style.width = clamp(u.hp / u.max) * 100 + '%';
    bar.firstChild.style.background = k === 0 ? '#6dffb4' : '#ff5a6a';
  });
  for (let k = G.nums.length; k--;) {
    const m = G.nums[k], age = now - m.t;
    if (age > 0.85) { m.d.remove(); G.nums.splice(k, 1); continue; }
    v3.set(m.u.x, 2.4, m.u.z).project(cam);
    m.d.style.left = (v3.x + 1) * 540 - 130 + (m.heal ? -90 : 40) + 'px';
    m.d.style.top = (1 - v3.y) * 960 - 110 - out(age / 0.85) * 90 + 'px';
    m.d.style.transform = `scale(${1 + 0.5 * (1 - out(age / 0.15))})`;
    m.d.style.opacity = age > 0.65 ? (0.85 - age) * 5 : 1;
  }
  if (window.OPT !== applied) {
    applied = window.OPT;
    const k = +(applied?.slice(1) || 0.8);
    renderer.setPixelRatio(k);
    renderer.setSize(1080, 1920, false);
    composer.setPixelRatio(k);
    composer.setSize(1080, 1920);
    for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = 2; t.dispose(); }
    bloom.enabled = applied?.[0] !== 'b';
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  bloom.strength = S.punch ? 0.04 : 0.22;
  renderer.toneMappingExposure = 1;
  if (draw) composer.render();

}

// ---------- синтез SFX игры в WAV ----------
export async function renderSfx() {
  const rate = 44100, dur = b(TOTAL_BEATS);
  const off = new OfflineAudioContext(1, Math.ceil(rate * dur), rate);
  window.AudioContext = function () { return off; };
  wake();
  setVolume(1);
  audio.on = true;
  const groups = new Map();
  for (const s of sounds) {
    const q = (Math.ceil((s.t * rate) / 128 + 1) * 128) / rate;
    if (q >= dur) continue;
    if (!groups.has(q)) groups.set(q, []);
    groups.get(q).push(s.n);
  }
  for (const [q, names] of groups)
    off.suspend(q).then(() => { names.forEach(n => snd(n)); off.resume(); });
  const buf = (await off.startRendering()).getChannelData(0);
  const pcm = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) pcm[i] = Math.max(-1, Math.min(1, buf[i])) * 32767;
  let bin = '';
  const bytes = new Uint8Array(pcm.buffer);
  for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return { pcm: btoa(bin), events: sounds.length };
}

await document.fonts.load('40px Dela');
await document.fonts.load('700 40px Golos');
await document.fonts.load('500 40px Golos');
window.R = { renderFrame, renderSfx, frames: Math.round(b(TOTAL_BEATS) * FPS), ready: true };
