import './heroes.js'; /* порядок важен: цикл heroes ↔ balance ↔ world */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'; import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'; import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'; import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { ArenaView, THEMES, skyPlane, HEX } from './arena.js'; import { HEROES, HERO_IDS } from './heroes.js'; import { Rig, propMesh } from './models.js'; import { FX } from './fx.js'; import './nimba/fx.js'; import { UnitView, aura } from './view.js'; import { Input, SCHEMES, setBinds, getBinds, bound, cloneBinds, keyLabel } from './input.js'; import { UI } from './ui.js';
import { COLORS, MODES, BOT_LEVELS, cleanSettings, reseat, startProblem, teamOf, goalsFor } from './modes.js'; import { set, getState, api, toast } from './store.js'; import { makeRound, randomHeroes, scoreKill, BOT_NAMES, rngFromSeed } from './match.js'; import { audio, snd, wake, setVolume } from './audio.js'; import { ULT_AT } from './world.js'; import { Net } from './net.js'; import { NetClock } from './netclock.js'; import { remember, blend, restore } from './smooth.js'; import { NetStats } from './netstats.js'; import { PROTO, cleanInput, unpack, hashWorld } from './proto.js';
import { CFG, applyBalance, sanitizeBalance, defaultBalance } from './balance.js';

const store = { get() { try { return JSON.parse(localStorage.getItem('obval') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('obval', JSON.stringify(v)); } catch { } } };
const S = { hero: 'volta', bots: 5, level: 'normal', goal: 20, scheme: 'wasd', sound: 'on', gfx: 'high', name: '', volume: 70, dmgText: 'on', shake: 'on', mode: '2v2', scoring: null, binds: null, ...store.get() }; if (!HEROES[S.hero]) S.hero = 'volta'; if (!SCHEMES[S.scheme]) S.scheme = 'wasd'; if (!MODES[S.mode]) S.mode = '2v2'; if (!['points', 'wins'].includes(S.scoring)) S.scoring = MODES[S.mode].teams ? 'wins' : 'points'; setBinds(S.binds); S.binds = cloneBinds(getBinds());
// базовый баланс из админ-панели (localStorage; в онлайне сервер пришлёт свой и он применится со следующего раунда)
const balStore = { get() { try { return JSON.parse(localStorage.getItem('obval-balance') || 'null'); } catch { return null; } }, set(v) { try { localStorage.setItem('obval-balance', JSON.stringify(v)); } catch { } } };
let pendingBalance = null;
function applyPendingBalance() { if (!pendingBalance) return; const b = applyBalance(pendingBalance); balStore.set(b); pendingBalance = null; }
defaultBalance(); // зафиксировать исходный баланс до применения сохранённого
{ const savedBal = balStore.get(); if (savedBal) applyBalance(savedBal); }
const canvas = document.getElementById('c'), loading = document.getElementById('load'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { loading.textContent = 'Нужен WebGL: включи аппаратное ускорение в настройках браузера.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 5, 420); scene.fog = new THREE.Fog('#fff', 62, 96);
const sun = new THREE.DirectionalLight('#fff', 2.1), hemi = new THREE.HemisphereLight('#fff', '#888', 1.5); sun.position.set(-9, 22, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 2, far: 48 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target, hemi);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), rp = new RenderPass(scene, cam), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .42, 1.02); composer.addPass(rp); composer.addPass(bloom); composer.addPass(new OutputPass());
// финальная цветокоррекция: виньетка, сочность, хроматическая аберрация на тряске
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, hit: { value: 0 }, aspect: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; uniform float hit,aspect; varying vec2 u; void main(){ vec2 d=u-.5; vec2 s=d*hit*.012; vec3 c=vec3(texture2D(tDiffuse,u-s).r, texture2D(tDiffuse,u).g, texture2D(tDiffuse,u+s).b); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.1); c=(c-.5)*1.04+.5; c*=1.-smoothstep(.45,.95,length(d*vec2(min(aspect,1.4),1.)))*.28; gl_FragColor=vec4(c,1.); }' }); composer.addPass(grade);
let W = 1, H = 1, pr = 1; const maxPR = () => S.gfx === 'low' ? 1 : Math.min(devicePixelRatio || 1, 1.75);
function resize() { W = innerWidth || 1; H = innerHeight || 1; renderer.setPixelRatio(pr); renderer.setSize(W, H, false); composer.setPixelRatio(pr); composer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); grade.uniforms.aspect.value = W / H; }
function gfx() { pr = maxPR(); sun.castShadow = S.gfx !== 'low'; document.body.classList.toggle('lowfx', S.gfx === 'low'); resize(); }
const fx = new FX(scene); fx.cam = cam; fx.colors = u => HEROES[u.hero].c;
const input = new Input(canvas), ui = new UI(document.getElementById('ui'), S);

// ---------- портреты: рендер каждой модели в маленький кадр
function portraits() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true }); r.setSize(180, 180); const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 30), l = new THREE.DirectionalLight('#fff', 2.3); l.position.set(2, 3, 4); s.add(l, new THREE.HemisphereLight('#fff', '#9a8ab0', 1.7));
  for (const id of HERO_IDS) { const g = new Rig(id); g.pose(.3, { face: .5 }); g.pose(.3, { face: .5 }); s.add(g.root); s.updateMatrixWorld(true); const y = g.head.getWorldPosition(new THREE.Vector3()).y + (g.nim ? .14 : .06); c.position.set(0, y + .55, 4.1); c.lookAt(0, y, 0); r.render(s, c); ui.img[id] = r.domElement.toDataURL(); g.dispose(); } r.dispose(); r.forceContextLoss();
}
// ---------- витрина героя в меню
let theme, sky, show = null; const cen = new THREE.Vector3(), camP = new THREE.Vector3();
function setTheme(t) { theme = t; if (sky) { sky.removeFromParent(); sky.geometry.dispose(); sky.userData.mat.dispose(); } sky = skyPlane(t); scene.add(sky); scene.fog.color.set(t.sky[t.lava ? 1 : 1]); scene.background = new THREE.Color(t.sky[1]); sun.color.set(t.sun); hemi.color.set(t.hemi[0]); hemi.groundColor.set(t.hemi[1]); }
function showcase() {
  endShow(); setTheme(THEMES[0]); const g = new THREE.Group(); scene.add(g); const m = new THREE.MeshToonMaterial({ color: '#e9dcc0' }), m2 = new THREE.MeshLambertMaterial({ color: '#8a6a55', flatShading: true }), m3 = new THREE.MeshToonMaterial({ color: '#79b851' }), geo = new THREE.CylinderGeometry(.77, .74, .4, 6), geo2 = new THREE.CylinderGeometry(.72, .3, 1, 6); const bits = [];
  for (let q = -3; q <= 3; q++) for (let r = Math.max(-3, -q - 3); r <= Math.min(3, -q + 3); r++) { const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)), o = new THREE.Group(), a = new THREE.Mesh(geo, d < 2 ? m : m3), b = new THREE.Mesh(geo2, m2); if (d === 3 && (q * 7 + r * 5) % 3 !== 0) continue; a.receiveShadow = true; b.scale.y = 3.4 - d * .7; b.position.y = -.2 - b.scale.y / 2; o.add(a, b); o.position.set(HEX * Math.sqrt(3) * (q + r / 2), -.2, HEX * 1.5 * r); o.userData = { d, s: (q * 13 + r * 29) % 7 }; g.add(o); if (d >= 2) bits.push(o); }
  const t = propMesh('tree', THEMES[0].pal), k = propMesh('rock', THEMES[0].pal); t.position.set(-2.1, 0, -1.9); k.position.set(2.2, 0, -1.2); g.add(t, k); show = { g, bits, rig: null, act: null, t: 0, next: 1.2 }; setHero(S.hero);
}
function setHero(id) { if (!show) return; show.rig?.dispose(); show.rig = new Rig(id); show.g.add(show.rig.root); show.act = null; demo('A'); }
function demo(k) { if (!show) return; const [n, d] = HEROES[S.hero].kit[k].act || ['cast', .5]; show.act = { n, t: 0, w: Math.max(.3, HEROES[S.hero].kit[k].w || .15), d: Math.max(.9, d * 1.5) }; show.k = k; show.fired = false; show.next = 2.6; }
function endShow() { if (!show) return; show.rig?.dispose(); show.g.removeFromParent(); fx.reset(); show = null; }
function stepShow(dt) {
  const s = show, r = s.rig; s.t += dt; s.next -= dt; if (s.next <= 0) demo('AQEFR'[Math.floor(Math.random() * 5)]); const yaw = .35 + Math.sin(s.t * .35) * .25, u = { hero: S.hero, x: 0, y: 0, z: 0, face: yaw };
  if (s.act) { s.act.t += dt; if (!s.fired && s.act.t > s.act.w) { s.fired = true; const c = HEROES[S.hero].c, n = s.act.n; if (n === 'slash' || n === 'punch' || n === 'spin') fx.slash(u, yaw, 1.9, n === 'spin' ? 6.28 : 2, c); else fx.cast(u, s.k); if (s.k === 'R') { fx.pillar(0, 0, 1, c, .7, 7); fx.wave(0, 0, 2.6, c, .6); fx.themed(S.hero, 0, 1, 0, 30, { sp: 5, up: 2, l: 1 }); } } if (s.act.t > s.act.d) s.act = null; }
  r.pose(dt, { face: yaw, speed: 0, act: s.act }); aura(fx, r, S.hero, dt); for (const o of s.bits) { const w = (s.t * .33 + o.userData.s * .37) % 5, f = o.userData.d === 3 && w > 3.6 ? (w - 3.6) / 1.4 : 0; o.position.y = -.2 + Math.sin(s.t * 1.1 + o.userData.s) * .05 * (o.userData.d - 1) - f * f * 24; }
  const wide = W > 1060; cam.position.set(0, 4.7, 15.5); cam.lookAt(0, .75, 0); cam.setViewOffset(W, H, 0, wide ? -H * .02 : H * .12, W, H); fx.time = 0;
}
// ---------- матч
let M = null, w = null, av = null, views = new Map(), me = null, mp = null, state = 'lobby', st = 0, paused = false, ff = false, acc = 0, slowmo = 0, zoom = 1, clickTo = null;
const pressQ = [], hbufs = new Map(), ZERO_F = { mx: 0, mz: 0, ax: 0, az: 0, a: 0, press: null };
const net = new Net(), NET = { mode: 'offline', myId: null, code: '', isHost: false, players: [], tick: 0, q: [], last: [], acc: 0, starve: 0, sent: null, sentAt: 0, mySlot: 0, inQueue: false, acked: false, roomSt: null, stats: { stalls: 0, maxQ: 0, skipped: 0 } };
const clock = new NetClock(), perf = new NetStats(); let frameGap = 0;
let lastRaf = 0; const asleep = () => document.hidden || performance.now() - lastRaf > 400; // вкладка свёрнута: кадры не рисуются, но сообщения сервера приходят
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(), pv = new THREE.Vector3();
const proj = (x, y, z) => { pv.set(x, y, z).project(cam); return { x: (pv.x + 1) * W / 2, y: (1 - pv.y) * H / 2 }; };
const aim = () => { ndc.set(input.mouse.x / W * 2 - 1, 1 - input.mouse.y / H * 2); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(gp, hitP) || hitP; };
function clearRound() { for (const v of views.values()) v.dispose(); views.clear(); av?.dispose(); av = null; fx.reset(); w = null; }
function startRound(netp = null) {
  endShow(); clearRound(); M.round++; pressQ.length = 0; hbufs.clear();
  let seed = (Math.random() * 4294967296) >>> 0, thIdx = M.fixed ? M.th : (M.th + M.round) % 3;
  if (netp) { M.goal = netp.goal; M.scoring = ['points', 'wins'].includes(netp.scoring) ? netp.scoring : netp.players[0]?.tm ? 'wins' : 'points'; M.players = netp.players.map((q, i) => ({ id: q.id, name: q.name, hero: q.hero, score: netp.scores?.[i] || 0, prev: netp.scores?.[i] || 0, bot: q.bot ? 1 : 0, level: q.level || 'normal', color: q.color, team: q.team, tm: !!q.tm })); seed = netp.seed >>> 0; thIdx = netp.theme; NET.mySlot = Math.max(0, netp.players.findIndex(q => q.id === NET.myId)); Object.assign(NET, { tick: 0, q: [], last: [], acc: 0, starve: 0, sent: null, acked: false, stats: { stalls: 0, maxQ: 0, skipped: 0 } }); clock.newRound(); }
  else M.players.find(p => p.me).hero = S.hero;
  const rnd = rngFromSeed(seed);
  if (!netp) { randomHeroes(M.players, rnd); for (const p of M.players) p.prev = p.score; }
  setTheme(THEMES[thIdx]);
  applyPendingBalance(); // баланс с сервера применяется только между раундами, иначе клиенты разойдутся
  w = makeRound(M.players, { fx, rnd, level: S.level, theme }); mp = netp ? M.players[NET.mySlot] : M.players.find(p => p.me); me = mp.u; fx.me = me; av = new ArenaView(w.arena, theme); scene.add(av.group); fx.addProps(w, theme); for (const m of fx.props.values()) m.visible = false;
  M.players.forEach((p, i) => views.set(p.u, new UnitView(p.u, scene, COLORS[p.color], p === mp))); for (const [u, v] of views) v.ally = u.team === me.team; for (const v of views.values()) v.g.visible = false; w.onKill = onKill; ui.show = false; ui.battle(M, me); state = 'intro'; st = 0; ff = false; paused = false; acc = 0; clickTo = null; input.mouse.lt = input.mouse.rt = false; zoom = 1; M.cd = 4; M.ultSaid = false; input.active = true; input.armed = null; document.body.classList.add('play'); cen.set(me.x * .3, 0, me.z * .3); canvas.focus({ preventScroll: true });
}
fx.on.text = (u, v, c, s) => { if (!w) return; if (S.dmgText !== 'off' && (u === me || s === me || c === 'heal' || Math.hypot(u.x - me.x, u.z - me.z) < 14)) ui.pop(u, v, c, s); if (u === me && c === '') fx.shake(Math.min(.5, v * .09), me.x, me.z); };
fx.on.unit = u => { const v = new UnitView(u, scene, '#ff9a3c', false); v.live = true; views.set(u, v); }; fx.on.unitGone = u => { const v = views.get(u); if (v) { fx.burst(u.x, 1, u.z, '#ff8a2f', 24, { sp: 5 }); v.dispose(); views.delete(u); } };
fx.on.runeSpawn = p => { if (state === 'fight' && me && !me.dead) ui.ban(p.kind === 'runeHeal' ? 'Руна лечения в центре!' : 'Руна двойного урона в центре!', p.kind === 'runeHeal' ? `Добей её последним ударом — +${CFG.runes.heal} HP` : `Добей её последним ударом — ×2 урона на ${CFG.runes.doubleT} с`, 2200); };
fx.on.runeBonus = (p, s) => { if (s === me && p.kind === 'runeDouble') ui.ban('Двойной урон ×2!', '', 1300); else if (s === me) ui.ban(`Лечение +${CFG.runes.heal} HP`, '', 1300); };
function onKill(u, by, cause) {
  scoreKill(M.players, u, by, M.scoring); ui.kill(u, by, cause); if (by === me) ui.ban(cause === 'fall' ? 'В пропасть!' : 'Повержен!', '', 900);
  const a = w.alive(), tm = M.players[0].tm, over = new Set(a.map(x => x.team)).size <= 1;
  if (u === me) { ui.ban('Ты выбыл', NET.mode === 'online' ? (tm ? 'Следи за своей командой' : 'Смотри, кто устоит') : `${keyLabel(getBinds().skip[0] || getBinds().skip[1])} — перемотать раунд до конца`, 0); input.armed = null; snd('lose'); }
  if (!over || state !== 'fight') return;
  state = 'over'; st = 0; slowmo = 1;
  const team = a[0] ? a[0].team : u.team, win = a[0]?.p || u.p; M.win = win;
  if (tm) for (const p of M.players) { if (p.team === team) p.score++; } else win.score++;
  for (const x of a) { views.get(x).win = true; x.invuln = 99; x.stun = 0; }
  const mine = tm ? team === me.team : win === mp;
  ui.chips(); ui.ban(mine ? (tm ? 'Раунд за вами!' : 'Ты устоял!') : 'Раунд окончен', tm ? (mine ? 'Команда удержала остров' : 'Соперники удержали остров') : mine ? 'Последний на острове' : `Устоял ${win.name}`, 0); snd(mine ? 'win' : 'lose'); ff = false; if (NET.mode === 'online') netRoundOver();
}
function showResult() {
  const tm = M.players[0].tm, mine = tm ? M.win.team === me.team : M.win === mp;
  ui.result({ final: M.final, mine, team: tm, scoring: M.scoring || (tm ? 'wins' : 'points'), winName: M.win.name, winTeam: M.win.team, myTeam: me.team, goal: M.goal, round: M.round, players: M.players.map(p => ({ name: p.name, me: p === mp, hero: p.hero, score: p.score, add: p.score - p.prev, kills: p.u.kills, dmg: Math.round(p.u.dmgDone), color: p.color, team: p.team, bot: !!p.bot })) });
}
input.onSlot = k => { if (state === 'lab') { pressQ.push(k); ui.labFlash(k); return; } if (state !== 'fight' || paused || me.dead) return; ui.press(k); pressQ.push(k); if (pressQ.length > 4) pressQ.shift(); if (!w.ready(me, k) && (me.cd[k] > .3 || (k === 'R' && w.time < ULT_AT))) snd('deny'); };
input.onAny = (c, d) => { if (d) wake(); };
input.onKey = c => {
  if (c === 'Escape' && getState().modal && state !== 'lab') { set({ modal: null }); if (getState().screen === 'menu') api.closeModal(); return true; }
  if (state === 'lab' && c === 'Escape') { exitLab(); return true; }
  if (c === 'Escape' || (c === 'KeyP' && !Object.values(getBinds()).some(l => l.includes(c)))) { if (state === 'lab') return true; if (state !== 'lobby' && state !== 'result' && state !== 'demo') { paused ? ui.on.resume() : pause(); } return true; }
  if (bound('skip', c)) { if (me?.dead && state === 'fight' && NET.mode !== 'online') { ff = true; ui.ban(''); } else if (state === 'lobby') ui.on.start(); else if (state === 'result') ui.on.next(M.final); return true; }
  if (bound('mute', c)) { S.sound = S.sound === 'on' ? 'off' : 'on'; ui.on.set('sound'); toast(S.sound === 'on' ? 'Звук включён' : 'Звук выключен', 1200); return true; }
};
input.onZoom = d => { if (state === 'fight' || state === 'lab') zoom = Math.max(.75, Math.min(1.35, zoom * (d > 0 ? 1.07 : .935))); };
input.onFocus = on => ui.focus(on || state === 'demo' || state === 'lobby' || state === 'result' || paused);
// Пауза в онлайне не останавливает бой (время ведёт сервер и все клиенты идут дальше): открывается тот же оверлей, а герой стоит — produceFrame на паузе отдаёт нулевой кадр
function pause() { paused = true; input.active = false; pressQ.length = 0; input.keys.clear(); input.mouse.l = input.mouse.r = input.mouse.lt = input.mouse.rt = false; ui.pause(); }
ui.on = {
  set(k) { store.set(S); if (k === 'gfx') gfx(); if (k === 'sound') audio.on = S.sound === 'on'; if (k === 'volume') setVolume(S.volume / 100); ui.refresh(); }, hero(h) { snd('ui'); store.set(S); setHero(h); ui.refresh(); }, demo, arm(k) { if (state === 'lab') { LB.manual = 0; labCast(k); snd('ui'); return; } if (me?.dead) return; input.armed = input.armed === k ? null : k; snd('ui'); },
  start() { if (NET.mode === 'online') { if (NET.isHost && NET.roomSt?.phase === 'pick') net.send({ t: 'startPick' }); return; } if (!M) return; wake(); snd('go'); store.set(S); ui.focus(true); startRound(); }, resume() { paused = false; input.active = true; ui.close(); set({ screen: 'none', modal: null }); canvas.focus({ preventScroll: true }); }, quit() { if (NET.mode === 'online') leaveOnline(); else { M = null; toMenu(); } }, next(final) { if (NET.mode === 'online') { netNext(final); return; } if (final) { M = null; toMenu(); openLocal(); return; } toLobby(); },
};
function toLobby() { if (!M) { toMenu(); return; } state = 'lobby'; paused = false; input.active = false; document.body.classList.remove('play'); clearRound(); showcase(); ui.lobby(M); }
function toMenu() { NET.mode = 'offline'; NET.inQueue = false; M = null; paused = false; input.active = false; document.body.classList.remove('play'); clearRound(); ui.menu(); startDemo(); }

// ---------- локальное лобби (игра с ботами и лобби без сервера)
let LOC = null;
const botPool = () => [...BOT_NAMES].sort(() => Math.random() - .5);
function localBot(level = 'normal') { const used = new Set(LOC.seats.map(s => s?.name)); return { kind: 'bot', level, name: botPool().find(n => !used.has(n)) || 'Бот' }; }
function makeLocal(mode, offlineNote = false) {
  const settings = cleanSettings({ mode, size: MODES[mode].size, scoring: S.scoring });
  LOC = { local: true, offlineNote, settings, seats: Array(settings.size).fill(null) }; LOC.seats[0] = { kind: 'human', me: true, host: true };
  if (!offlineNote) for (let i = 1; i < settings.size; i++) LOC.seats[i] = localBot(S.level);
}
const localView = () => ({ local: true, offlineNote: LOC.offlineNote, isHost: true, phase: 'waiting', code: '', settings: LOC.settings, seats: LOC.seats.map(s => s && (s.kind === 'human' ? { ...s, name: S.name || 'Игрок' } : { ...s })) });
function showLocal() { ui.room(localView()); }
function openLocal(mode = S.mode, offlineNote = false) { makeLocal(mode, offlineNote); showLocal(); }
function localSettings(patch) { const next = cleanSettings({ ...LOC.settings, ...patch }); if (patch.mode && patch.mode !== LOC.settings.mode) { const hadBots = LOC.seats.every(Boolean); LOC.seats = reseat(LOC.seats, next.size); LOC.settings = next; if (hadBots) LOC.seats = LOC.seats.map(s => s || localBot(S.level)); S.mode = next.mode; store.set(S); } else { LOC.seats = reseat(LOC.seats, next.size); LOC.settings = next; } showLocal(); }
function localSeat(i, what, level) {
  const seat = LOC.seats[i];
  if (what === 'bot' && seat?.kind !== 'human') { LOC.seats[i] = seat ? { ...seat, level } : localBot(level); S.level = level; store.set(S); }
  else if (what === 'open' && seat?.kind === 'bot') LOC.seats[i] = null;
  else if (what === 'move' && !seat) { const from = LOC.seats.findIndex(s => s?.kind === 'human'); LOC.seats[i] = LOC.seats[from]; LOC.seats[from] = null; }
  showLocal();
}
function localStart() {
  const problem = startProblem(LOC.settings, LOC.seats); if (problem) { toast(problem); snd('deny'); return; }
  const { settings } = LOC, tm = !!MODES[settings.mode].teams, seats = LOC.seats.map(s => s || (settings.fill ? localBot('normal') : null));
  const players = seats.map((s, i) => s && { name: s.kind === 'human' ? 'Ты' : s.name, me: s.kind === 'human', bot: s.kind === 'bot' ? 1 : 0, level: s.level, hero: s.kind === 'human' ? S.hero : null, score: 0, prev: 0, color: i, team: teamOf(settings, i), tm }).filter(Boolean);
  wake(); snd('ui'); NET.mode = 'offline';
  M = { goal: settings.goal, scoring: settings.scoring, round: 0, players, th: settings.theme >= 0 ? settings.theme : Math.floor(Math.random() * 3), fixed: settings.theme >= 0 };
  state = 'lobby'; input.active = false; document.body.classList.remove('play'); clearRound(); showcase(); ui.lobby(M);
}
// ---------- демо-бой на фоне главного меню (все боты)
let dmT = 0, demoYaw = 0;
function startDemo() {
  applyPendingBalance();
  endShow(); clearRound();
  const names = [...BOT_NAMES].sort(() => Math.random() - .5), pls = Array.from({ length: 6 }, (_, i) => ({ name: names[i], bot: 1, score: 0, prev: 0, color: i }));
  randomHeroes(pls); M = { goal: 20, round: 1, players: pls, th: 0 };
  setTheme(THEMES[Math.floor(Math.random() * 3)]);
  w = makeRound(pls, { fx, level: 'normal', theme }); mp = pls[0]; me = mp.u; fx.me = me;
  av = new ArenaView(w.arena, theme); av.introT = 1.7; av.refresh(); scene.add(av.group); fx.addProps(w, theme);
  pls.forEach((p, i) => views.set(p.u, new UnitView(p.u, scene, COLORS[i], false)));
  for (const v of views.values()) { v.live = true; v.g.visible = true; }
  w.live = true; dmT = 0; state = 'demo'; ui.show = false;
}
function demoCamera(dt) { demoYaw += dt * .05; const r = 52; cam.position.set(Math.sin(demoYaw) * r, 32, Math.cos(demoYaw) * r); cam.lookAt(0, 0, 0); if (W > 900) cam.setViewOffset(W, H, -W * .11, 0, W, H); else cam.clearViewOffset(); // остров смещён вправо, чтобы не прятаться за меню
  audio.x = 0; audio.z = 0; }
// ---------- тренировочное лобби: герой против манекенов, все способности вживую ----------
// «Предпоказ» (LB.auto, кнопка слева сверху) сам кастует способности по кругу; выключен —
// обычный режим как в игре: WASD/мышь/клавиши, прицел как в бою.
let LB = null, labFrom = 'menu', labPrevM = null;
const RIGHT0 = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
const SEQ = ['A', 'A', 'Q', 'A', 'E', 'F', 'Q', 'R'];
const labAt = (side, depth) => ({ x: RIGHT0.x * side - Math.SQRT1_2 * depth, z: RIGHT0.z * side - Math.SQRT1_2 * depth });
function startLab(hero = S.hero, from = 'menu') {
  applyPendingBalance();
  endShow(); clearRound(); wake(); S.hero = hero; store.set(S); labFrom = from; if (from === 'lobby' && !(M && M.goal === 99)) labPrevM = M; // матч между раундами не теряем
  const dummies = ['volta', 'ineya', 'silfa', 'bazalt'].filter(h => h !== hero).slice(0, 3);
  const pls = [{ name: 'Ты', me: true, hero, score: 0, prev: 0, color: 0 }, ...dummies.map((h, i) => ({ name: 'Манекен', hero: h, score: 0, prev: 0, color: i + 1 }))];
  M = { goal: 99, round: 1, players: pls, th: 0 }; setTheme(THEMES[0]);
  w = makeRound(pls, { fx, rnd: rngFromSeed(11), level: 'normal', theme }); mp = pls[0]; me = mp.u; fx.me = me;
  w.props.length = 0; w.runeNext = 1e9; w.time = 100; w.onKill = () => { };
  w.arena.shrinkStart = 1e9; // без распада по краям, но плитки от способностей рушатся (arena.step всё равно крутит падение/лёд)
  for (const t of w.arena.tiles) if (t.state === 'solid') t.home = 1; // какие плитки восстанавливать через 5 с
  for (const p of pls.slice(1)) { p.u.max = 9999; p.u.hp = 9999; } // манекены практически бессмертны
  av = new ArenaView(w.arena, theme); av.introT = 1.7; av.refresh(); scene.add(av.group);
  const homes = [labAt(-3, 0), labAt(2.6, -2.4), labAt(3, .2), labAt(2.2, 2.8)];
  pls.forEach((p, i) => { const u = p.u; Object.assign(u, homes[i]); u.home = homes[i]; u.face = Math.atan2(homes[i ? 0 : 2].x - u.x, homes[i ? 0 : 2].z - u.z); u.ax = homes[2].x; u.az = homes[2].z; views.set(u, new UnitView(u, scene, COLORS[i], i === 0)); });
  for (const v of views.values()) { v.live = true; v.g.visible = true; }
  const keep = LB || { auto: true, slow: false, close: false, shoot: false };
  LB = { ...keep, t: 1.2, i: 0, manual: 0, shot: 1, lock: 0, clock: 0, healT: 10 };
  w.live = true; state = 'lab'; paused = false; input.active = true; input.armed = null; pressQ.length = 0; hbufs.clear(); zoom = 1; ui.show = true; cen.set(0, 0, 0); camP.x = 0; document.body.classList.add('play');
  ui.battle(M, me); ui.hud.classList.add('labhud'); // боевой HUD: плашки юнитов + док с HPNow игрока; лишнее (счёт/часы) прячет CSS
  ui.lab(hero, LB, { hero: h => startLab(h, labFrom), cast: k => { LB.manual = 0; labCast(k); }, exit: () => exitLab(), toggle: k => { LB[k] = !LB[k]; } });
}
function exitLab() {
  if (labFrom === 'lobby' && labPrevM) { state = 'lobby'; paused = false; input.active = false; document.body.classList.remove('play'); clearRound(); showcase(); M = labPrevM; ui.lobby(M); }
  else toMenu();
}
// остров в лабе сам восстанавливается: повреждённые плитки лечатся, рухнувшие встают через 5 с
function labRestoreTiles() {
  const full = w.arena.tileHp || 2;
  for (const t of w.arena.tiles) {
    if (t.state === 'solid') {
      if (t.hp < full) { t._hurtAt ??= LB.clock; if (LB.clock - t._hurtAt >= 5) { t.hp = full; t._hurtAt = undefined; w.arena.dirty.add(t); } }
      else t._hurtAt = undefined;
    } else if (t.home && (t.state === 'falling' || t.state === 'void')) {
      t._goneAt ??= LB.clock;
      if (LB.clock - t._goneAt >= 5) { t._goneAt = undefined; t.state = 'solid'; t.hp = full; t.ice = 0; t.y = -2.5; t.vy = 0; t.rx = t.rz = t.wx = t.wz = 0; t.rise = 1; t.foot = 0; w.arena.active.add(t); w.arena.dirty.add(t); w.arena.version++; }
    }
  }
}
function labCast(k) {
  if (!w || me.casting || me.channel || me.dead) return false;
  const ab = me.kit[k], dummy = w.units.filter(u => u !== me && !u.own)[1], kind = ab.ai?.k, gap = ab.lg ?? (kind === 'melee' ? 1.9 : kind === 'self' ? 2.4 : kind === 'gap' || kind === 'move' ? 6 : 5.6);
  if (!me.leap && !me.dash) { const p = { x: dummy.x - RIGHT0.x * gap, z: dummy.z - RIGHT0.z * gap }; if (Math.hypot(me.x - p.x, me.z - p.z) > .6) { me.x = p.x; me.z = p.z; me.falling = false; me.y = 0; } }
  let tx = dummy.x, tz = dummy.z;
  if (k === 'E' && me.hero === 'klats') { tx = me.x + Math.SQRT1_2 * -4; tz = me.z - 4 * Math.SQRT1_2; }
  me.cd[k] = 0; me.atkN = 0; me.stun = me.sil = me.root = me.disarm = 0;
  if (w.tryCast(me, k, tx, tz)) { ui.labFlash(k); LB.t = k === 'R' ? (me.hero === 'icarus' ? 6.5 : me.hero === 'kitsu' ? 1.2 : 4) : k === 'A' ? 1.1 : 2.6; return true; }
  return false;
}
function stepLab(dt) {
  LB.manual -= dt; LB.t -= dt; LB.clock += dt; w.time = 100 + (w.time % 1);
  if ((LB.healT -= dt) <= 0) { // каждые 10 с — полное восстановление (манекены и герой), мёртвых воскрешаем домой
    LB.healT = 10;
    for (const u of w.units) { if (u.own) continue; u.hp = u.max; if (u.dead) { u.dead = false; Object.assign(u, u.home); u.y = 0; u.vy = u.vx = u.vz = 0; u.falling = false; u.dash = u.leap = u.casting = u.channel = null; } }
  }
  labRestoreTiles();
  const d = input.dir(); if (d.x || d.y || pressQ.length || input.mouse.l || input.mouse.lt || input.mouse.r || input.mouse.rt) LB.manual = 5;
  for (const u of w.units) {
    if (u.own) continue;
    if (u.dead || u.falling || u.y < -1.5 || Math.hypot(u.x, u.z) > 14) { Object.assign(u, u.home); u.y = 0; u.vy = 0; u.falling = false; if (u.dead) { u.dead = false; u.hp = u.max; u.dash = u.leap = u.casting = u.channel = null; } }
    if (u !== me) { const dx = u.home.x - u.x, dz = u.home.z - u.z, l = Math.hypot(dx, dz); if (l > .25) { u.mx = dx / l * .6; u.mz = dz / l * .6; } else { u.mx = u.mz = 0; if (!u.casting && !u.act) u.face = Math.atan2(me.x - u.x, me.z - u.z); } u.cd.A = 0; }
  }
  if (LB.manual > 0) { if (pressQ.length) me.cd[pressQ[0]] = 0; applyFrame(me, produceFrame()); }
  else { me.mx = me.mz = 0; if (LB.auto && LB.t <= 0 && !me.casting && !me.channel && !me.act && !me.dash && !me.leap) { const seq = HEROES[me.hero].seq || SEQ, k = seq[LB.i++ % seq.length]; if (!labCast(k)) LB.t = .2; } }
  if (LB.shoot && (LB.shot -= dt) <= 0) { LB.shot = .7; const foes = w.units.filter(u => u !== me && !u.own && u.stun <= 0 && !u.casting && ['volta', 'ineya', 'silfa'].includes(u.hero)); const f = foes[Math.random() * foes.length | 0]; if (f) w.start(f, 'A', f.kit.A, me.x, me.z); }
  w.step(dt);
}
function labCamera(dt) {
  // крупный план — как был, не зависит от предпоказа
  if (LB.close) {
    const k = 1 - Math.exp(-dt * 4), D = 18 * zoom * Math.max(1, 1.25 / (W / H));
    cen.x += (me.x - cen.x) * k; cen.z += (me.z - cen.z) * k; camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 4));
    const dist = camP.x, pitch = .62, sh = fx.sh * fx.sh * .4, t = performance.now() * .03;
    cam.position.set(cen.x + Math.cos(pitch) * dist * Math.SQRT1_2 + Math.sin(t * 1.7) * sh, Math.sin(pitch) * dist + Math.sin(t * 2.3) * sh, cen.z + Math.cos(pitch) * dist * Math.SQRT1_2); cam.lookAt(cen.x, .7, cen.z); cam.setViewOffset(W, H, W > 900 ? -W * .06 : 0, H * .07, W, H); audio.x = cen.x; audio.z = cen.z;
    return;
  }
  if (LB.auto) { // предпоказ: близкая камера между героем и манекеном — кадрирование для обзоров спеллов
    const foes = w.units.filter(u => u !== me && !u.own), f = foes[1], k = 1 - Math.exp(-dt * 4);
    cen.x += (me.x * .45 + f.x * .55 - cen.x) * k; cen.z += (me.z * .45 + f.z * .55 - cen.z) * k;
    const fit = Math.max(1, 1.25 / (W / H)), D = 29 * zoom * fit; camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 4));
    const dist = camP.x, pitch = .8, sh = fx.sh * fx.sh * .4, t = performance.now() * .03;
    cam.position.set(cen.x + Math.cos(pitch) * dist * Math.SQRT1_2 + Math.sin(t * 1.7) * sh, Math.sin(pitch) * dist + Math.sin(t * 2.3) * sh, cen.z + Math.cos(pitch) * dist * Math.SQRT1_2); cam.lookAt(cen.x, .7, cen.z); cam.setViewOffset(W, H, W > 900 ? -W * .06 : 0, H * .07, W, H); audio.x = cen.x; audio.z = cen.z;
    return;
  }
  // предпоказ выкл: обычный режим как в игре — та же камера, что в бою (camera())
  let tx, tz; const p = aim(); tx = me.x + Math.max(-5, Math.min(5, p.x - me.x)) * .16; tz = me.z + Math.max(-5, Math.min(5, p.z - me.z)) * .16; if (me.falling) { tx = me.x; tz = me.z; }
  const k = 1 - Math.exp(-dt * 6); cen.x += (tx - cen.x) * k; cen.z += (tz - cen.z) * k;
  const D = (W / H < 1 ? 56 : 44) * zoom; camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 3));
  const d = camP.x, sh = fx.sh * fx.sh * .55, t = performance.now() * .03, pitch = .88;
  cam.clearViewOffset(); cam.position.set(cen.x + Math.cos(pitch) * d * Math.SQRT1_2, Math.sin(pitch) * d, cen.z + Math.cos(pitch) * d * Math.SQRT1_2); cam.lookAt(cen.x, .4, cen.z); cam.position.x += Math.sin(t * 1.7) * sh; cam.position.y += Math.sin(t * 2.3) * sh; cam.position.z += Math.cos(t * 1.9) * sh; audio.x = cen.x; audio.z = cen.z;
}
// ---------- онлайн: экраны, сеть, lockstep
function netName() { let n = (S.name || '').trim().slice(0, 16); if (!n) { n = 'Игрок-' + Math.floor(Math.random() * 9000 + 1000); S.name = n; store.set(S); } return n; }
function enterOnline() { endShow(); clearRound(); state = 'lobby'; paused = false; input.active = false; document.body.classList.remove('play'); showcase(); }
function lobbyBackdrop() { if (state !== 'demo') { paused = false; input.active = false; document.body.classList.remove('play'); ui.clear(); startDemo(); } }
function leaveOnline() { net.send({ t: 'leave' }); NET.mode = 'offline'; NET.code = ''; NET.inQueue = false; NET.q = []; NET.roomSt = null; M = null; toMenu(); }
function netNext(final) {
  if (NET.acked) return; NET.acked = true;
  net.send({ t: 'next' });
  state = 'lobby'; input.active = false; document.body.classList.remove('play'); clearRound(); showcase();
  ui.pickScreen({ phase: 'waitingNext', isHost: NET.isHost, timeLeft: null, scoring: NET.roomSt?.settings?.scoring, goal: NET.roomSt?.settings?.goal, players: M.players.map((p, i) => ({ me: i === NET.mySlot, name: p.name, bot: !!p.bot, hero: p.hero, score: p.score, color: p.color, team: p.team, tm: p.tm, ready: true, gone: !!p.gone })) });
}
// Сервер сам ведёт время и шлёт кадры боя по расписанию; здесь их только проигрываем.
// NET.q — принятые, но ещё не сыгранные тики. Небольшой запас сглаживает рывки сети, лишний запас плавно съедается.
function netStep() { const fr = NET.q.shift(); remember(w); stepGame(STEP, fr); NET.tick++; if (NET.tick % 300 === 0 && state === 'fight') net.send({ t: 'hash', n: NET.tick, h: hashWorld(w) }); }
function netSkipIntro() { av.introT = 1.7; av.refresh(); ui.show = true; for (const v of views.values()) v.g.visible = true; for (const m of fx.props.values()) m.visible = true; beginFight(); }
function netCatchUp(keep, ms) { // быстрая перемотка без звука и частиц
  const t0 = performance.now(); let n = 0; fx.quiet = audio.mute = true;
  try { while (NET.q.length > keep && state === 'fight' && w && (n % 8 || performance.now() - t0 < ms)) { fx.time = w.time; netStep(); n++; } } finally { fx.quiet = audio.mute = false; }
  NET.stats.skipped += n; if (n && w) fx.update(n * STEP); NET.acc = 0; NET.starve = 0;
}
function netAsleep() { if (!w || (state !== 'fight' && state !== 'intro')) return; if (state === 'intro') { if (NET.q.length < 2) return; netSkipIntro(); } netCatchUp(0, 1000); }
function netPlay(dt) {
  netInput();
  const now = performance.now(); clock.update(now);
  // где мы сейчас: показываем момент между тиками (tick-1) и tick, доля — NET.acc
  const err = clock.error(NET.tick - 1 + NET.acc, now);
  const keep = Math.ceil(clock.buf / 1000 * 60) + 2;
  if (NET.q.length > keep + 30) { netCatchUp(keep, 12); return; } // накопилось больше чем на полсекунды — перематываем
  NET.acc += dt / STEP * clock.rate(err);
  while (NET.acc > 1 && NET.q.length && state === 'fight') { NET.acc -= 1; netStep(); }
  if (state !== 'fight') return;
  if (NET.acc > 1) { // кадра ещё нет: замираем ровно до его прихода, без дополнительного «накопления»
    if (NET.starve === 0 && NET.tick > 0) NET.stats.stalls++;
    NET.acc = 1; NET.starve += dt; if (NET.starve > 1.5) { NET.starve = -3; ui.ban('Ждём сервер…', '', 1500); }
  } else NET.starve = 0;
}
function netInput(idle = false) { // шлём состояние ввода, а не номера тиков: сразу при нажатии, прицел — до 30 раз/с, иначе редкий пульс
  let z = ZERO_F; if (!idle) { const u = me, keep = u && [u.mx, u.mz, u.ax, u.az]; z = produceFrame(); if (u) { [u.mx, u.mz, u.ax, u.az] = keep; const v = views.get(u); if (v) v.aim = u.dead ? null : z; } }
  const f = cleanInput([z.mx, z.mz, z.ax, z.az, z.a, z.press]), o = NET.sent, now = performance.now(), dt = now - NET.sentAt;
  const key = !o || f[5] || f[4] !== o[4] || Math.hypot(f[0] - o[0], f[1] - o[1]) > .2 || (!f[0] && !f[1]) !== (!o[0] && !o[1]), moved = o && (f[0] !== o[0] || f[1] !== o[1] || f[2] !== o[2] || f[3] !== o[3]);
  if (idle || key || (moved && dt > 32) || dt > 200) { NET.sent = f; NET.sentAt = now; net.send({ t: 'i', f }); }
}
function netRoundOver() { net.send({ t: 'roundEnd', scores: M.players.map(p => p.score), winner: M.players.indexOf(M.win) }); if (asleep()) net.send({ t: 'next' }); }
document.addEventListener('visibilitychange', () => { if (document.hidden && NET.mode === 'online' && state === 'fight') netInput(true); }); // свернул — герой останавливается, бой идёт дальше
net.onOpen = () => { };
setInterval(() => { if (net.online) net.send({ t: 'ping', c: performance.now() }); }, 1000);
net.onClose = () => { set({ online: null, queue: null }); NET.inQueue = false; if (NET.mode === 'online') { leaveOnline(); toast('Соединение с сервером потеряно.'); } };
net.onMsg = m => {
  if (m.t === 'online') { set({ online: m.n }); return; }
  if (m.t === 'welcome') { NET.myId = m.id; if (m.balance) pendingBalance = m.balance; return; }
  if (m.t === 'balance') { pendingBalance = m.balance; if (!['fight', 'intro', 'over'].includes(state)) applyPendingBalance(); return; }
  if (m.t === 'pong') { perf.ping = performance.now() - m.c; perf.lag = m.lag; return; }
  if (m.t === 'error') { ui.netMsg(m.msg); snd('deny'); return; }
  if (m.t === 'gone') { const p = M?.players.find(q => q.id === m.id); if (p && !p.gone) { p.gone = true; if (ui.e) ui.chips(); toast(`${p.name} вышел из матча — со следующего раунда играет бот`, 4000); } return; }
  if (m.t === 'queue') { NET.inQueue = !!m.inQueue; const q = getState().queue; ui.queueUi(m.inQueue ? { mode: m.mode, scoring: m.scoring || q?.scoring || S.scoring, count: m.count, size: m.size, since: q?.since || Date.now() } : null); return; }
  if (m.t === 'room') {
    NET.roomSt = m; NET.code = m.code; NET.isHost = !!m.isHost; NET.inQueue = false;
    if (m.phase === 'playing') return;
    NET.mode = 'online';
    if (m.phase === 'pick') { if (state !== 'lobby') enterOnline(); else if (!show) showcase(); if (ui.pickActive) ui.pickUpdate(m); else ui.pickScreen(m); }
    else { lobbyBackdrop(); ui.room(m); }
    return;
  }
  if (m.t === 'roundStart') { NET.mode = 'online'; ui.pickActive = false; if (m.balance) pendingBalance = m.balance; M = M || { round: 0, th: 0, goal: m.goal, players: [] }; M.round = m.round - 1; startRound(m); return; }
  if (m.t === 'f') {
    if (NET.mode !== 'online' || !w || m.r !== M.round) return;
    clock.arrive(m.n, m.f.length, performance.now(), frameGap < 100 && performance.now() - lastRaf < 100);
    for (const p of m.f) NET.q.push(unpack(p, NET.last, M.players.length).map(f => f && { mx: f[0], mz: f[1], ax: f[2], az: f[3], a: f[4], press: f[5] || null }));
    if (NET.q.length > NET.stats.maxQ) NET.stats.maxQ = NET.q.length;
    if (asleep()) netAsleep(); // кадры экрана стоят, но бой держим в актуальном состоянии
  }
};
ui.on.saveBalance = bal => { const b = applyBalance(sanitizeBalance(bal)); balStore.set(b); pendingBalance = null; if (net.online) net.send({ t: 'setBalance', balance: b }); snd('go'); };

// ---------- действия меню
const click = () => { wake(); snd('ui'); };
let wantQueue = 0;
Object.assign(api, {
  openSearch() { click(); set({ modal: 'search' }); },
  async search(mode, scoring) {
    click(); S.mode = mode; if (['points', 'wins'].includes(scoring)) S.scoring = scoring; store.set(S); ui.refresh(); const id = ++wantQueue; ui.queueUi({ mode, scoring: S.scoring, count: 0, size: MODES[mode].size, since: Date.now(), connecting: true });
    const ok = await net.probe(); if (id !== wantQueue) return;
    if (!ok) { ui.queueUi({ mode, scoring: S.scoring, failed: true }); return; }
    net.send({ t: 'queue', v: PROTO, name: netName(), mode, scoring: S.scoring }); NET.inQueue = true;
  },
  cancelSearch() { wantQueue++; if (NET.inQueue) net.send({ t: 'queueCancel' }); NET.inQueue = false; ui.queueUi(null); },
  closeModal() { if (getState().screen === 'pause') { set({ modal: null }); return; } api.cancelSearch(); if (NET.mode === 'online') { leaveOnline(); return; } set({ modal: null, lobby: null }); },
  openBots() { click(); openLocal(); },
  openLobby() { click(); set({ modal: 'join' }); net.probe().then(ok => { if (!ok) set({ online: null }); }); },
  async createRoom(mode) {
    click(); S.mode = mode; store.set(S);
    if (await net.probe()) net.send({ t: 'create', v: PROTO, name: netName(), settings: cleanSettings({ mode, size: MODES[mode].size, scoring: S.scoring }) });
    else openLocal(mode, true);
  },
  async joinRoom(code) { click(); if (!code) { toast('Введи код лобби.'); return; } if (await net.probe()) net.send({ t: 'join', v: PROTO, code, name: netName() }); else toast('Сервер недоступен: вход по коду работает только в онлайне.'); },
  settings(patch) { click(); if (NET.mode === 'online') net.send({ t: 'settings', settings: patch }); else localSettings(patch); },
  seat(i, what, level) { click(); if (NET.mode === 'online') net.send({ t: 'seat', i, what, level }); else localSeat(i, what, level); },
  startLobby() { if (NET.mode === 'online') { click(); net.send({ t: 'startMatch' }); } else localStart(); },
  leaveLobby() { click(); if (NET.mode === 'online') leaveOnline(); else set({ modal: null, lobby: null }); },
  pickHero(h) { click(); S.hero = h; store.set(S); setHero(h); ui.refresh(); if (NET.mode === 'online') net.send({ t: 'pick', hero: h }); else if (M) { M.players.find(p => p.me).hero = h; ui.lobby(M); } },
  ready() { click(); if (NET.mode === 'online') net.send({ t: 'ready' }); }, // пик закреплён: перевыбрать нельзя, игра стартует когда готовы все (в командном — когда дойдёт очередь до всех)
  demo: k => demo(k),
  fight: () => ui.on.start(),
  leaveMatch: () => ui.on.quit(),
  resume: () => ui.on.resume(),
  next: () => ui.on.next(M?.final),
  lab(fromLobby) { click(); startLab(S.hero, fromLobby ? 'lobby' : 'menu'); },
  admin() { click(); ui.admin(); },
  openSettings() { click(); ui.settings(); },
  setName(name) { S.name = name.slice(0, 16); store.set(S); ui.refresh(); },
  applySettings(draft) { Object.assign(S, draft); S.binds = cloneBinds(draft.binds); setBinds(S.binds); for (const k of ['gfx', 'sound', 'volume']) ui.on.set(k); ui.relabel(); snd('go'); },
  captureKey(fn) { input.capture = fn; },
});
const RIGHT = { x: Math.SQRT1_2, z: -Math.SQRT1_2 }, UPV = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
function produceFrame() { // сэмпл устройств локального игрока в инпут-фрейм тика: движение, прицел, зажатая атака, нажатия способностей
  if (!me || me.dead) { pressQ.length = 0; input.mouse.lt = false; return { ...ZERO_F, ax: me?.x || 0, az: me?.z || 0 }; }
  if (paused) { pressQ.length = 0; input.mouse.lt = false; return { ...ZERO_F, ax: me.x, az: me.z }; } // оверлей паузы в онлайне: герой стоит, бой идёт по серверу
  const p = aim(); me.ax = p.x; me.az = p.z; const d = input.dir(); if (d.x || d.y) { me.mx = RIGHT.x * d.x + UPV.x * d.y; me.mz = RIGHT.z * d.x + UPV.z * d.y; clickTo = null; } else { if (input.mouse.r || input.mouse.rt) { input.mouse.rt = false; if (!clickTo || Math.hypot(clickTo.x - p.x, clickTo.z - p.z) > .4) { if (!clickTo?.hold) fx.ring(p.x, p.z, .6, '#7fe08a', .3); clickTo = { x: p.x, z: p.z, hold: 1 }; } } else if (clickTo) clickTo.hold = 0; if (clickTo) { const dx = clickTo.x - me.x, dz = clickTo.z - me.z, l = Math.hypot(dx, dz); if (l < .25) { clickTo = null; me.mx = me.mz = 0; } else { me.mx = dx / l; me.mz = dz / l; } } else me.mx = me.mz = 0; }
  const press = pressQ.length ? pressQ.shift() : null, a = input.attack() ? 1 : 0;
  return { mx: me.mx, mz: me.mz, ax: p.x, az: p.z, a, press };
}
function applyFrame(u, f) { // применение фрейма одинаково на всех клиентах; буфер нажатий ~0,28 с тоже детерминирован
  if (!f) f = ZERO_F;
  u.mx = f.mx || 0; u.mz = f.mz || 0; u.ax = f.ax ?? u.x; u.az = f.az ?? u.z;
  if (f.press) hbufs.set(u, { k: f.press, t: 17 });
  const b = hbufs.get(u); if (b) { if (w.tryCast(u, b.k, u.ax, u.az)) hbufs.delete(u); else if (--b.t <= 0) hbufs.delete(u); }
  if (f.a && w.ready(u, 'A')) w.tryCast(u, 'A', u.ax, u.az);
}
function beginFight() { state = 'fight'; w.live = true; for (const v of views.values()) v.live = true; ui.ban('Бой!', '', 700); snd('go'); }
function stepGame(dt, netFrames = null) {
  st += dt; if (state === 'intro') { av.update(dt); const on = ui.show = av.introT > 1.15; for (const v of views.values()) v.g.visible = on; for (const m of fx.props.values()) m.visible = av.introT > 1; if (av.introT > 1.2) { const n = Math.ceil(3 - (st - 1.2) / .75); if (n !== M.cd) { M.cd = n; if (n > 0) { ui.ban(String(n), n === 3 ? `${HEROES[me.hero].n}: ${SCHEMES[S.scheme].help}` : ''); snd('count'); } else beginFight(); } } w.step(0); return; }
  if (state === 'lab') { stepLab(dt); return; }
  if (state === 'demo') { for (const u of w.units) u.bot?.update(dt); w.step(dt); dmT += dt; if (dmT > 5 && w.alive().length <= 1) startDemo(); return; }
  if (state === 'fight') { if (NET.mode === 'online' && !netFrames) return; // онлайн-бой шагает только по кадрам сервера (netPlay), иначе клиенты разойдутся
    if (netFrames) M.players.forEach((p, i) => { if (!p.bot && p.u) applyFrame(p.u, netFrames[i]); }); else if (!me.dead) applyFrame(me, produceFrame()); else { me.mx = me.mz = 0; pressQ.length = 0; }
    if (!M.ultSaid && w.time > ULT_AT) { M.ultSaid = true; if (!me.dead) { ui.ban('Ульта готова', `Жми ${SCHEMES[S.scheme].lab.R}`, 1300); snd('ult'); } } }
  if (state === 'fight') for (const u of w.units) u.bot?.update(dt); if (state === 'over') { for (const u of w.units) u.mx = u.mz = 0; if (st > 2.9) { state = 'result'; input.active = false; M.final = M.win.score >= M.goal; ui.ban(''); showResult(); return; } if (st > .5) { w.arena.sudden = false; w.arena.shrinkStart = 1e9; } }
  w.step(dt);
}
function camera(dt) {
  let tx, tz; let a = w.alive(); const mates = a.filter(u => u.team === me.team); if (mates.length) a = mates; if (!me.dead) { const p = aim(); tx = me.x + Math.max(-5, Math.min(5, p.x - me.x)) * .16; tz = me.z + Math.max(-5, Math.min(5, p.z - me.z)) * .16; if (me.falling) { tx = me.x; tz = me.z; } } else { tx = a.reduce((s, u) => s + u.x, 0) / (a.length || 1); tz = a.reduce((s, u) => s + u.z, 0) / (a.length || 1); }
  if (state === 'intro') { tx *= .8; tz *= .8; } if (state === 'over' && a[0]) { tx = a[0].x; tz = a[0].z; } const k = 1 - Math.exp(-dt * 6); cen.x += (tx - cen.x) * k; cen.z += (tz - cen.z) * k; if (S.shake === 'off') fx.sh = 0; const D = (state === 'over' ? 34 : state === 'intro' ? 56 - Math.min(8, st * 3) : W / H < 1 ? 56 : 44) * zoom; camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 3)); const d = camP.x, sh = fx.sh * fx.sh * .55, t = performance.now() * .03, pitch = .88;
  cam.clearViewOffset(); cam.position.set(cen.x + Math.cos(pitch) * d * Math.SQRT1_2, Math.sin(pitch) * d, cen.z + Math.cos(pitch) * d * Math.SQRT1_2); cam.lookAt(cen.x, .4, cen.z); cam.position.x += Math.sin(t * 1.7) * sh; cam.position.y += Math.sin(t * 2.3) * sh; cam.position.z += Math.cos(t * 1.9) * sh; audio.x = cen.x; audio.z = cen.z;
}
addEventListener('wheel', e => { if (state === 'fight' || state === 'lab') zoom = Math.max(.75, Math.min(1.35, zoom * (e.deltaY > 0 ? 1.07 : .935))); }, { passive: true }); addEventListener('resize', resize);
const dbg = { hold: false }; let prev = 0, slow = 0, nf = 0; const STEP = 1 / 60;
function render() { grade.uniforms.hit.value = fx.sh * fx.sh; if (S.gfx === 'low') renderer.render(scene, cam); else composer.render(); }
// плашка текущего HP над руной
let runePlateEl = null;
function updateRunePlate() {
  if (!w || !['fight', 'intro', 'over'].includes(state)) { if (runePlateEl) runePlateEl.style.display = 'none'; return; } // вне боя (меню, демо, выбор героя) плашка прячется, а не висит на прошлых координатах
  const p = w.props.find(q => q.rune && !q.dead);
  if (!p) { if (runePlateEl) runePlateEl.style.display = 'none'; return; }
  if (!runePlateEl) { runePlateEl = document.createElement('div'); runePlateEl.id = 'runeplate'; runePlateEl.innerHTML = '<b></b><div class="rh"><i></i></div>'; document.body.append(runePlateEl); runePlateEl._b = runePlateEl.querySelector('b'); runePlateEl._i = runePlateEl.querySelector('.rh i'); }
  runePlateEl.style.display = ''; const pr = proj(p.x, p.float ? 2.5 : 1.75, p.z); runePlateEl.style.transform = `translate(${pr.x.toFixed(1)}px,${pr.y.toFixed(1)}px)`;
  const hp = Math.max(0, Math.ceil(p.hp));
  if (runePlateEl._hp !== hp) { runePlateEl._hp = hp; runePlateEl._b.textContent = hp; runePlateEl._i.style.transform = `scaleX(${Math.max(0, p.hp / (p.max || CFG.runes.hp))})`; }
  if (runePlateEl._kind !== p.kind) { runePlateEl._kind = p.kind; runePlateEl._i.style.background = p.kind === 'runeHeal' ? '#7fe08a' : '#5fb4ff'; }
}
function tick(now) {
  requestAnimationFrame(tick); lastRaf = performance.now(); if (dbg.hold) return; let dt = Math.min(.2, (now - prev) / 1000 || 0); const real = (now - prev) / 1000 || 0; prev = now; frameGap = real * 1000; perf.frame(frameGap, now, NET.mode === 'online' && w ? { jitter: clock.jitter, buf: clock.buf, queue: NET.q.length, stalls: NET.stats.stalls, skipped: NET.stats.skipped } : null); if (paused && NET.mode !== 'online') { render(); return; } // офлайн-пауза замирает; онлайн — только оверлей, кадры сервера продолжают идти (netPlay ниже) slowmo = Math.max(0, slowmo - dt); if (slowmo > .35) dt *= .3;
  if (state === 'lobby') { if (show) stepShow(dt); fx.update(dt); updateRunePlate(); } else if (w) {
    fx.time = w.time;
    if (NET.mode === 'online' && state === 'intro' && NET.q.length > 40) netSkipIntro(); // долго грузились — бой уже идёт
    if (NET.mode === 'online' && state === 'fight') netPlay(dt);
    else { acc += dt * (ff ? 5 : 1) * (state === 'lab' && LB?.slow ? .3 : 1); let n = 0; while (acc >= STEP && n++ < 14 && w) { acc -= STEP; stepGame(STEP); } if (acc > .2) acc = 0; }
    if (w) { if (NET.mode === 'online' && state === 'fight') blend(w, NET.acc); if (state !== 'intro') av.update(dt); const vdt = state === 'lab' && LB?.slow ? dt * .3 : dt; for (const [u, v] of views) { if (v.g.visible) v.update(vdt, fx); if (u.dead && v.dead > 2.2) v.g.visible = false; } fx.update(vdt); if (state === 'demo') demoCamera(dt); else if (state === 'lab') labCamera(dt); else camera(dt); cam.updateMatrixWorld(); updateRunePlate(); if (ui.np) ui.frame(w, proj, input.armed); restore(); }
  }
  sky.userData.mat.uniforms.t.value += dt; sky.position.x = cam.position.x * .5; render();
  // автоподстройка качества
  if (state === 'fight' && !document.hidden) { nf++; slow += real; if (nf >= 90 || slow > 2.5) { const f = nf / slow; nf = slow = 0; if (f < 42 && !window.__noAuto) { if (pr > 1) { pr = Math.max(1, pr - .35); resize(); } else if (S.gfx === 'high') { S.gfx = 'low'; gfx(); } else if (pr > .6) { pr -= .2; resize(); } } } }
}
input.scheme = S.scheme; audio.on = S.sound === 'on'; setVolume(S.volume / 100); portraits(); gfx(); ui.menu(); ui.refresh(); startDemo(); net.probe(); set({ ready: true }); loading.remove(); requestAnimationFrame(tick);
// отладка/автотесты: __g.hold=true останавливает цикл, __g.run(сек) прокручивает игру, __g.draw() рисует кадр
function advance(sec) { for (let i = 0; i < sec * 60 && w; i++) { fx.time = w.time; stepGame(STEP); if (!w) break; if (state !== 'intro') av.update(STEP); for (const [u, v] of views) { if (v.g.visible) v.update(STEP, fx); if (u.dead && v.dead > 2.2) v.g.visible = false; } fx.update(STEP); if (state === 'demo') demoCamera(STEP); else if (state === 'lab') labCamera(STEP); else camera(STEP); cam.updateMatrixWorld(); updateRunePlate(); if (ui.np) ui.frame(w, proj, input.armed); } }
window.__g = { renderer, cam, startLab, labCast, get LB() { return LB; }, get hold() { return dbg.hold; }, set hold(v) { dbg.hold = v; }, run: advance, draw: render, stepShow, proj, get w() { return w; }, get me() { return me; }, get state() { return state; }, get M() { return M; }, input, S, fx, ui, net, NET, start: () => ui.on.start(), views };
