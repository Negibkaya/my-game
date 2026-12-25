// Боевая симуляция. Ничего не знает о графике: все визуальные вызовы идут через this.fx.
import * as D from './dmath.js';
import { HEROES, BLINK } from './heroes.js';
import { CFG, pmulFor } from './balance.js';
export const ULT_AT = 25, SPEED = 5.31, KD = 5.2, FALL_DEATH = -13; // SPEED −10% от прежних 5.9
// руны в центре: первая на 35 с боя, дальше каждые 45 с, типы чередуются (двойной урон, лечение, ...)
export const RUNE_FIRST = 35, RUNE_EVERY = 45, RUNE_HP = 10, RUNE_HEAL = 50, RUNE_DOUBLE_T = 12;
export const noFx = () => { const p = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : p, apply: () => p, set: () => true }); return p; };
const hyp = D.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));

export class Unit {
  constructor(o) {
    Object.assign(this, { hp: 20, max: 20, x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, mvx: 0, mvz: 0, face: 0, r: .5, mx: 0, mz: 0, ax: 0, az: 1, stun: 0, root: 0, sil: 0, disarm: 0, slowT: 0, slowM: 1, hasteT: 0, hasteM: 1, shock: 0, burn: 0, frost: 0, lift: 0, liftMax: 1, rotT: 0, invis: 0, reveal: 0, invuln: 0, reflect: 0, flash: 0, portT: 0, doubleT: 0, eggT: 0, atkN: 0, atkReset: 0, sleep: 0, confuse: 0, mood: 0, cd: { A: 0, Q: 0, E: 0, F: 0, R: 0, B: 0 }, recast: {}, hist: [], charge: 0, coy: 0, kills: 0, dmgDone: 0, falling: false, dead: false, wants: {}, buf: null, act: null }, o);
    this.kit = HEROES[this.hero].kit; this.hp = this.max = HEROES[this.hero].hp || 54; this.speed = SPEED * (HEROES[this.hero].speed || 1);
  }
  get busy() { return this.casting || this.channel; }
}

export class World {
  constructor({ arena, fx, rnd = Math.random }) { Object.assign(this, { arena, fx: fx || noFx(), rnd, units: [], projs: [], zones: [], areas: [], walls: [], portals: [], props: [], timers: [], time: 0, live: false, onKill: () => { }, slow: 1, runeN: 0, runeNext: CFG.runes.first }); }
  add(o) { const u = new Unit(o); u.team ??= o.own ? o.own.team : this.units.length; this.units.push(u); return u; }
  // союзники (в т.ч. сам герой и его клоны) не получают урон, контроль и отброс друг от друга
  ally(a, b) { return !!a && !!b && (a.own || a).team === (b.own || b).team; }
  alive() { return this.units.filter(u => !u.dead && !u.own); }
  foes(u) { const s = u.own || u; return this.units.filter(t => !t.dead && !t.own && t.team !== s.team); }
  delay(t, fn) { this.timers.push({ t, fn }); }
  every(n, dt, fn) { for (let i = 0; i < n; i++) this.delay(i * dt, () => fn(i)); }

  // ---------- урон и статусы ----------
  apply(t, o, s) {
    if (o.stun) { t.stun = Math.max(t.stun, o.stun); this.interrupt(t); if (!t.leap && !t.dash?.forced) t.dash = null; this.fx.snd('stun', t.x, t.z); }
    if (o.root) t.root = Math.max(t.root, o.root); if (o.sil) t.sil = Math.max(t.sil, o.sil); if (o.disarm) t.disarm = Math.max(t.disarm, o.disarm);
    if (o.slow) { const [m, d] = o.slow; if (m <= t.slowM || t.slowT <= 0) { t.slowM = m; t.slowT = Math.max(t.slowT, d); } }
    if (o.shock) { t.shock = o.shock; t.shockBy = s; }
    if (o.sleep) { t.sleep = o.sleep; t.stun = Math.max(t.stun, o.sleep); this.interrupt(t); t.dash = null; }
    if (o.confuse) t.confuse = Math.max(t.confuse, o.confuse);
  }
  haste(u, m, d) { const pm = (u.own || u)._pmul; if (pm) d *= pm.dur; u.hasteM = Math.max(u.hasteT > 0 ? u.hasteM : 1, m); u.hasteT = Math.max(u.hasteT, d); }
  interrupt(u) { u.casting = null; if (u.channel) { const c = u.channel; u.channel = null; u.invuln = 0; c.stop?.(); } }
  hit(src, t, o) {
    const s = src.own || src; if (t.dead || t.own || this.ally(s, t) || t.invuln > 0 || t.y < -2) return false;
    let d = (o.dmg || 0) * (o.dmgMul ?? s._dmgMul ?? 1); // множитель урона из админ-балаанса (на способность)
    if (d > 0 && t.mark?.by === s && t.mark.n > 0 && !o.dot) { d += 1.5; t.mark.n--; }
    if (d > 0 && t.rotT > 0 && t.rotBy === s && !o.dot) d += 1;
    if (d > 0 && t.sleep > 0 && !o.dot && !o.sleep) { d *= 2; t.sleep = 0; t.stun = 0; this.fx.nimWake(t); } // будящий удар
    if (d > 0 && s.doubleT > 0) d *= 2; // руна двойного урона: ×2 на весь исходящий урон
    if (o.ab && t.shock > 0 && t.shockBy === s) { t.shock = 0; o = { ...o, stun: Math.max(o.stun || 0, .8) }; this.fx.burst(t.x, 1, t.z, '#ffe27a', 14, { sp: 5 }); }
    if (o.frost) this.frost(s, t, o.frost);
    if (d > 0) { t.hp -= d; t.flash = .13; t.lastBy = s; t.lastT = this.time; t.hist.push({ t: this.time, d }); s.dmgDone += d; this.fx.text(t, d, o.dot ? 'dot' : '', s); if (!o.quiet) { this.fx.burst(t.x, 1 + t.y, t.z, HEROES[s.hero].c, 7, { sp: 4, sz: .22, l: .35 }); this.fx.snd('hit', t.x, t.z); } }
    else if (o.kb || o.stun) { t.lastBy = s; t.lastT = this.time; }
    this.apply(t, o, s);
    if (o.kb) { let dx = o.dx, dz = o.dz; if (dx == null) { dx = t.x - (o.fx ?? src.x); dz = t.z - (o.fz ?? src.z); const l = hyp(dx, dz) || 1; dx /= l; dz /= l; } this.push(t, dx, dz, o.kb * (o.kbMul ?? s._pmul?.kb ?? 1) * 1.35 * (1 + .9 * (1 - Math.max(0, t.hp) / t.max))); }
    if (t.hp <= 0) this.kill(t, s, 'hit');
    return true;
  }
  push(t, dx, dz, dist) { if (t.leap) return; if (t.dash) t.dash = null; t.vx += dx * dist * KD; t.vz += dz * dist * KD; }
  frost(s, t, dur) { if (t.frost > 0 && t.frostLock <= this.time) { this.apply(t, { stun: 1 }, s); t.ice = 1; t.frost = 0; this.fx.burst(t.x, .8, t.z, '#dff8ff', 16, { sp: 4 }); } else { t.frost = dur; t.frostLock = this.time + .35; this.apply(t, { slow: [.68, dur] }, s); } }
  heal(u, n) { u = u.own || u; const h = Math.min(n, u.max - u.hp); if (h > .05) { u.hp += h; this.fx.text(u, h, 'heal'); this.fx.burst(u.x, 1, u.z, '#8dff9e', 8, { sp: 1.5, up: 3 }); } }
  kill(u, by, cause) {
    if (u.dead) return; u.dead = true; u.hp = Math.max(0, u.hp); if (!by && u.lastBy && this.time - u.lastT < 6) by = u.lastBy; if (by === u) by = null;
    this.interrupt(u); u.dash = u.leap = null; if (by) by.kills++; if (u.clone) this.endClone(u);
    this.fx.death(u, cause); this.onKill(u, by, cause);
  }
  // ---------- примитивы способностей ----------
  aim(u, x, z, ab) { let dx = x - u.x, dz = z - u.z, d = hyp(dx, dz); if (d < .01) { dx = D.sin(u.face); dz = D.cos(u.face); d = 1; } else { dx /= d; dz /= d; } if (ab?.pt && d > ab.rng) d = ab.rng; return { x: u.x + dx * d, z: u.z + dz * d, dx, dz, d }; }
  proj(o) { const src = o.u.own || o.u; o._pmul ??= src._pmul; o.dmgMul ??= src._dmgMul; const pm = o._pmul; if (pm) { if (o.sp != null) o.sp *= pm.spd; o.r = (o.r ?? .3) * pm.rad; o.kbMul ??= pm.kb; } const p = { y: .9, r: .3, sp: 13, rng: 9, dmg: 0, look: 'orb', c: HEROES[(o.u.own || o.u).hero].c, hits: new Set(), t: 0, go: 0, ...o }; p.own = o.u.own || o.u; const l = hyp(p.dx, p.dz); p.dx /= l; p.dz /= l; p.x ??= o.u.x + p.dx * .6; p.z ??= o.u.z + p.dz * .6; p.v = this.fx.proj(p); this.projs.push(p); return p; }
  area(o) { // круговой удар с предупреждением
    o.dmgMul ??= (o.u.own || o.u)._dmgMul; o.own = o.u.own || o.u; o._pmul ??= o.own._pmul; const pm = o._pmul; if (pm) { o.r *= pm.rad; if (o.delay != null) o.delay *= pm.dur; o.kbMul ??= pm.kb; } o.c ??= HEROES[o.own.hero].c; o.T = o.t = o.delay || 0; if (o.t > 0) { o.v = this.fx.tele(o.x, o.z, o.r, o.t, o.c, o.own); this.areas.push(o); } else this.boom(o); return o;
  }
  boom(o) {
    if (o.boomFx !== false) this.fx.boom(o.x, o.z, o.r, o.c, o.kind, o.own?.hero); if (o.tile) this.arena.damage(o.x, o.z, o.tr ?? o.r * .85, o.tile);
    let n = 0; for (const t of this.foes(o.u)) if (t.y < 1.6 && hyp(t.x - o.x, t.z - o.z) < o.r + t.r * .7) { const h = { ab: true, fx: o.x, fz: o.z, ...o }; if (o.pull) { const d = hyp(t.x - o.x, t.z - o.z); h.kb = -Math.min(o.pull, Math.max(0, d - 1)) / 1.35 / (1 + .9 * (1 - t.hp / t.max)); } if (this.hit(o.u, t, h)) { n++; o.each?.(t); } }
    for (const p of this.props) if (hyp(p.x - o.x, p.z - o.z) < o.r + p.r * .5) this.hurtProp(p, 1, o.u, o.dmg || 1); o.done?.(n); return n;
  }
  cone(u, o) { // удар ближнего боя
    o.dmgMul ??= (u.own || u)._dmgMul; o._pmul ??= (u.own || u)._pmul; const pm = o._pmul; if (pm) { o.rng *= pm.rad; o.kbMul ??= pm.kb; } const f = D.atan2(o.dx, o.dz); let n = 0; this.fx.slash(u, f, o.rng, o.arc, o.c || HEROES[(u.own || u).hero].c);
    for (const t of this.foes(u)) { if (t.y > 1.5) continue; const dx = t.x - u.x, dz = t.z - u.z, d = hyp(dx, dz); if (d > o.rng + t.r) continue; let a = Math.abs(D.atan2(dx, dz) - f); if (a > Math.PI) a = Math.PI * 2 - a; if (a < o.arc / 2 + .25 || d < .8) if (this.hit(u, t, { dx: o.dx, dz: o.dz, ...o })) { n++; o.each?.(t); } }
    for (const p of this.props) { const dx = p.x - u.x, dz = p.z - u.z; if (hyp(dx, dz) < o.rng + p.r && dx * o.dx + dz * o.dz > 0) this.hurtProp(p, 1, u, o.dmg || 1); } return n;
  }
  line(u, x, z, dx, dz, len, w, o) { o.dmgMul ??= (u.own || u)._dmgMul; o._pmul ??= (u.own || u)._pmul; const pm = o._pmul; if (pm) { w *= pm.rad; o.kbMul ??= pm.kb; } let n = 0; for (const t of this.foes(u)) { if (t.y > 1.8) continue; const px = t.x - x, pz = t.z - z, k = px * dx + pz * dz; if (k > -.3 && k < len + .3 && Math.abs(px * dz - pz * dx) < w + t.r * .8 && this.hit(u, t, { dx, dz, ab: true, ...o })) { n++; o.each?.(t); } } for (const p of this.props) { const px = p.x - x, pz = p.z - z, k = px * dx + pz * dz; if (k > 0 && k < len && Math.abs(px * dz - pz * dx) < w + p.r) this.hurtProp(p, 1, u, o.dmg || 1); } return n; }
  dash(u, o) { o.dmgMul ??= (u.own || u)._dmgMul; o._pmul ??= (u.own || u)._pmul; const pm = o._pmul; if (pm && o.sp != null) o.sp *= pm.spd; const d = { hits: new Set(), sp: 17, ...o, left: o.dist }; u.dash = d; u.face = D.atan2(o.dx, o.dz); u.vx = u.vz = 0; this.fx.snd('dash', u.x, u.z); return d; }
  leap(u, o) { const pm = (u.own || u)._pmul; if (pm) o.d = (o.d ?? .45) / pm.spd; u.leap = { x0: u.x, z0: u.z, t: 0, h: 2, d: .45, ...o }; u.vx = u.vz = 0; u.dash = null; u.face = D.atan2(o.x - u.x, o.z - u.z); this.fx.dust(u.x, u.z, 8); this.fx.snd('jump', u.x, u.z); }
  zone(o) { o.dmgMul ??= (o.u.own || o.u)._dmgMul; o.own = o.u.own || o.u; o._pmul ??= o.own._pmul; const pm = o._pmul; if (pm) { o.r *= pm.rad; o.t *= pm.dur; } o.c ??= HEROES[o.own.hero].c; o.T = o.t; o.acc = 0; o.v = this.fx.zone(o); this.zones.push(o); return o; }
  wall(o) { o.own = o.u.own || o.u; o._pmul ??= o.own._pmul; const pm = o._pmul; if (pm) { o.t *= pm.dur; const cx = (o.x1 + o.x2) / 2, cz = (o.z1 + o.z2) / 2; o.x1 = cx + (o.x1 - cx) * pm.rad; o.x2 = cx + (o.x2 - cx) * pm.rad; o.z1 = cz + (o.z1 - cz) * pm.rad; o.z2 = cz + (o.z2 - cz) * pm.rad; } o.T = o.t; o.v = this.fx.wall(o); this.walls.push(o); return o; }
  channel(u, d, o) { o.dmgMul ??= (u.own || u)._dmgMul; o._pmul ??= (u.own || u)._pmul; const pm = o._pmul; if (pm) d *= pm.dur; u.channel = { t: 0, d, mv: 0, ...o }; u.act = { n: o.act || 'chan', t: 0, w: d * .15, d: d * 1.15 }; if (o.inv) u.invuln = d + .05; }
  teleport(u, x, z) { this.fx.blink(u.x, u.z, x, z, HEROES[(u.own || u).hero].c, (u.own || u).hero); u.x = x; u.z = z; u.vx = u.vz = 0; u.y = 0; u.vy = 0; u.falling = false; u.dash = u.leap = null; u.coy = 0; }
  hurtProp(p, n, src, rn) { if (p.dead) return; p.hp -= p.rune ? (rn ?? n) : n; this.fx.burst(p.x, .8, p.z, p.kind === 'runeHeal' ? '#7dff9a' : p.kind === 'runeDouble' ? '#6db7ff' : '#d8c9a8', 6, { sp: 3, add: 0 }); if (!p.rune) this.fx.propHit(p); if (p.hp <= 0) { p.dead = true; if (p.rune) this.runeBonus(p, src); this.fx.propDie(p); } }
  spawnRune() {
    const old = this.props.find(p => p.rune && !p.dead); this.runeNext += CFG.runes.every;
    if (old) { old.dead = true; this.fx.propDie(old); }
    const t = this.arena.tileAt(0, 0), x = t ? t.x : 0, z = t ? t.z : 0;
    const kind = this.runeN++ % 2 ? 'runeHeal' : 'runeDouble', p = { x, z, r: .5, hp: CFG.runes.hp, max: CFG.runes.hp, kind, rune: 1, float: !this.arena.solid(x, z) }; // нет платформы под центром — руна парит и спавнится всё равно
    this.props.push(p); this.fx.runeSpawn(p);
  }
  runeBonus(p, src) { // бонус уходит нанёсшему последний удар; руна лечения не перелечивает (heal упирается в max)
    const s = src?.own || src; if (s && !s.dead) { if (p.kind === 'runeHeal') this.heal(s, CFG.runes.heal); else { s.doubleT = CFG.runes.doubleT; this.fx.text(s, 2, 'double', s); } } this.fx.runeBonus(p, s && !s.dead ? s : null);
  }
  spawnClone(u, x, z, t) { if (u._pmul) t *= u._pmul.dur; this.endClone(u); const c = this.add({ hero: u.hero, name: '', own: u, x, z, face: u.face, hp: 20, life: t }); u.clone = c; this.fx.unit(c); this.fx.boom(x, z, 1.2, '#ff9a3c'); }
  endClone(u) { const c = u.clone; if (!c) return; u.clone = null; c.dead = true; c.gone = true; this.fx.unitGone(c); this.units.splice(this.units.indexOf(c), 1); }

  // ---------- применение ----------
  ready(u, k) { const ab = k === 'B' ? BLINK : u.kit[k]; if (u.dead || !this.live) return false; if (u.recast[k]) return u.stun <= 0; if (u.cd[k] > 0 || (k === 'R' && this.time < ULT_AT)) return false; if (u.falling) return k === 'B'; if (u.stun > 0 || u.lift > 0 || u.casting || u.channel || u.leap || (u.dash && k !== 'B') || (u.dash?.forced)) return false; if (k === 'A') return u.disarm <= 0; if (k !== 'B' && u.sil > 0) return false; if (u.root > 0 && ab.move) return false; return true; }
  tryCast(u, k, x, z) {
    if (!this.ready(u, k)) return false;
    if (u.recast[k]) { const f = u.recast[k]; delete u.recast[k]; f(x, z); return true; }
    if (k === 'B') { const a = this.aim(u, x, z, { pt: 1, rng: u.falling ? 9 : 4.6 }); u.cd.B = BLINK.cd; this.teleport(u, a.x, a.z); u.invis = 0; this.fx.snd('blink', a.x, a.z); return true; }
    const ab = u.kit[k]; let cd = ab.cd;
    if (k === 'A') { u.atkN++; u.atkReset = 2.4; if (u.atkN >= (ab.n || 4)) { u.atkN = 0; cd = Math.max(cd, 2.4); } }
    u.cd[k] = cd; u.cdMax = { ...u.cdMax, [k]: cd };
    this.start(u, k, ab, x, z); if (k !== 'A' && u.invis > 0) u.reveal = .7;
    const c = u.clone; if (c && k !== 'R') { c.casting = null; c.dash = null; this.start(c, k, ab, x, z); }
    return true;
  }
  start(u, k, ab, x, z) {
    const a = this.aim(u, x, z, ab), [n, d] = ab.act || ['cast', .45], w = ab.w ?? .12; u.face = D.atan2(a.dx, a.dz); u.act = { n, t: 0, w, d, alt: (u.alt = !u.alt) };
    u.casting = { k, ab, x, z, t: w, mv: ab.mv ?? (k === 'A' ? .7 : .4) }; if (w > .3) this.fx.charge(u, w); if (ab.tele) this.fx.teleLine(u, ab.tele[0], ab.tele[1], w); if (w <= 0) this.fire(u);
  }
  fire(u) { const c = u.casting; u.casting = null; const a = this.aim(u, c.x, c.z, c.ab); this.fx.snd(c.ab.s || (c.k === 'A' ? 'shot' : 'cast'), u.x, u.z); const pm = pmulFor(u.hero, c.k); u._pmul = pm; u._dmgMul = pm.dmg; c.ab.fn(this, u, a); if (c.k !== 'A') u.charged = true; }

  // ---------- шаг ----------
  step(dt) {
    if (this.live) { this.time += dt; if (this.time >= this.runeNext) this.spawnRune(); }
    for (let i = this.timers.length; i--;) { const T = this.timers[i]; T.t -= dt; if (T.t <= 0) { this.timers.splice(i, 1); T.fn(); } }
    for (const u of [...this.units]) if (!u.dead) this.unitStep(u, dt);
    const L = this.units.filter(u => !u.dead && !u.falling && !u.leap && u.y < 1 && !u.own);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || .01, o = a.r + b.r - d; if (o > 0) { const k = o / d / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
    for (const o of [...this.areas]) { o.t -= dt; if (o.t <= 0) { this.areas.splice(this.areas.indexOf(o), 1); o.v?.end(); if (!(o.own.dead && o.chan)) this.boom(o); } }
    for (const o of [...this.zones]) { o.t -= dt; if (o.follow) { o.x = o.follow.x; o.z = o.follow.z; } const dead = o.t <= 0 || (o.follow && o.follow.dead); if (!dead) { if (o.dmgMul != null) o.own._dmgMul = o.dmgMul; if (o._pmul) o.own._pmul = o._pmul; for (const t of this.foes(o.u)) if (t.y < 1.6 && !t.falling && hyp(t.x - o.x, t.z - o.z) < o.r + .2) o.on?.(t, dt); o.step?.(dt); } o.v.update(dt, o); if (dead) { this.zones.splice(this.zones.indexOf(o), 1); if (o._pmul) o.own._pmul = o._pmul; o.v.end(); o.end?.(); } }
    for (const o of [...this.walls]) { o.t -= dt; if (o.block) for (const t of this.foes(o.u)) if (!t.leap && !t.falling) { const c = segNear(t.x, t.z, o); if (c.d < .75) { if (!o.hit.has(t)) { o.hit.add(t); this.hit(o.u, t, { dmg: 1, ab: true, root: .6 }); } const l = c.d || 1; t.x += (t.x - c.x) / l * (.75 - c.d); t.z += (t.z - c.z) / l * (.75 - c.d); } } o.v.update(dt, o); if (o.t <= 0) { this.walls.splice(this.walls.indexOf(o), 1); o.v.end(); } }
    for (const o of [...this.portals]) { o.t -= dt; for (const u of this.units) if (!u.dead && !u.falling && u.portT <= 0) for (const [a, b] of [[o.a, o.b], [o.b, o.a]]) if (hyp(u.x - a.x, u.z - a.z) < .75) { u.portT = 1.2; const vx = u.vx, vz = u.vz; this.teleport(u, b.x, b.z); u.vx = vx; u.vz = vz; break; } o.v.update(dt, o); if (o.t <= 0) { this.portals.splice(this.portals.indexOf(o), 1); o.v.end(); } }
    for (const p of [...this.projs]) this.projStep(p, dt);
    for (const p of this.props) if (!p.dead && !p.rune && !this.arena.footing(p.x, p.z)) { p.dead = true; this.fx.propFall(p); } // руны не падают: парящая руна висит над пустотой
    if (this.live) this.arena.step(dt, L);
  }
  unitStep(u, dt) {
    for (const k in u.cd) if (u.cd[k] > 0) u.cd[k] -= dt;
    for (const k of ['stun', 'root', 'sil', 'disarm', 'slowT', 'hasteT', 'shock', 'burn', 'frost', 'rotT', 'invis', 'reveal', 'invuln', 'reflect', 'flash', 'portT', 'doubleT', 'eggT', 'sleep', 'confuse']) if (u[k] > 0) u[k] -= dt;
    if (u.stun <= 0) u.ice = 0; if (u.slowT <= 0) u.slowM = 1; if (u.hasteT <= 0) u.hasteM = 1; if (u.atkReset > 0 && (u.atkReset -= dt) <= 0) u.atkN = 0;
    if (u.hist.length && this.time - u.hist[0].t > 3) u.hist.shift(); if (u.mark && u.mark.t < this.time) u.mark = null;
    if (u.act && (u.act.t += dt) > u.act.d) u.act = null;
    if (u.life && (u.life -= dt) <= 0) { this.endClone(u.own); return; }
    if (u.falling) { u.vy -= 13 * dt; u.y += u.vy * dt; u.x += u.vx * dt; u.z += u.vz * dt; u.vx *= .98; u.vz *= .98; if (u.y < FALL_DEATH) { if (u.own) this.endClone(u.own); else this.kill(u, null, 'fall'); } return; }
    if (u.casting) { const c = u.casting; if (!u.own) { u.face = D.atan2(c.x - u.x, c.z - u.z); } if ((c.t -= dt) <= 0) this.fire(u); }
    if (u.channel) { const c = u.channel; c.t += dt; if (c.dmgMul != null) u._dmgMul = c.dmgMul; if (c._pmul) u._pmul = c._pmul; c.tick?.(dt, c); if (u.channel === c && c.t >= c.d) { u.channel = null; u.invuln = 0; c.end?.(); } }
    if (u.lift > 0) { u.lift -= dt; const k = 1 - u.lift / u.liftMax; u.y = D.sin(Math.min(1, k * 1.15) * Math.PI) * 1.7; if (u.lift <= 0) { u.y = 0; u.liftEnd?.(); u.liftEnd = null; } u.x += u.vx * dt; u.z += u.vz * dt; u.vx *= .97; u.vz *= .97; return; }
    if (u.leap) { const L = u.leap; L.t += dt; const k = Math.min(1, L.t / L.d); u.x = L.x0 + (L.x - L.x0) * k; u.z = L.z0 + (L.z - L.z0) * k; u.y = L.h * 4 * k * (1 - k); if (k >= 1) { u.leap = null; u.y = 0; this.fx.dust(u.x, u.z, 10); L.land?.(); } return; }
    if (u.dash) {
      const D = u.dash, s = Math.min(D.left, D.sp * dt); u.x += D.dx * s; u.z += D.dz * s; D.left -= s; if (D.trail) this.fx.burst(u.x, .6, u.z, D.trail, 2, { sp: .8, l: .4, sz: .4 }); D.step?.();
      if (D.on) for (const t of this.foes(u)) if (!D.hits.has(t) && t.y < 1.5 && !t.falling && hyp(t.x - u.x, t.z - u.z) < 1.15) { D.hits.add(t); if (D.dmgMul != null) (u.own || u)._dmgMul = D.dmgMul; if (D._pmul) (u.own || u)._pmul = D._pmul; D.on(t); if (D.stop) { D.left = 0; break; } }
      if (this.collide(u) && !D.ghost) D.left = 0; if (D.left <= .001 && u.dash === D) { u.dash = null; D.end?.(); } if (u.dash) return;
    } else {
      const kn = hyp(u.vx, u.vz), ctl = 1 - Math.min(.85, kn / 9); let sp = u.speed * (u.slowT > 0 ? u.slowM : 1) * (u.hasteT > 0 ? u.hasteM : 1) * (u.casting ? u.casting.mv : u.channel ? u.channel.mv : 1);
      if (u.stun > 0 || u.root > 0 || !this.live) sp = 0; const m = hyp(u.mx, u.mz), k = 1 - D.exp(-dt * 16), n = (m > 1 ? 1 / m : 1) * (u.confuse > 0 ? -1 : 1); u.mvx += (u.mx * n * sp - u.mvx) * k; u.mvz += (u.mz * n * sp - u.mvz) * k;
      u.x += (u.mvx * ctl + u.vx) * dt; u.z += (u.mvz * ctl + u.vz) * dt; const f = D.exp(-KD * dt); u.vx *= f; u.vz *= f; if (kn > 6) this.fx.burst(u.x, .15, u.z, '#d9cdb8', 1, { sp: .8, add: 0, l: .5, sz: .5 });
      if (!u.casting && !u.channel && !u.act && m > .1 && u.stun <= 0) { let d = D.atan2(u.mx, u.mz) - u.face; d = D.atan2(D.sin(d), D.cos(d)); u.face += d * (1 - D.exp(-dt * 14)); }
      this.collide(u);
    }
    if (!this.arena.footing(u.x, u.z)) { if ((u.coy += dt) > (HEROES[u.hero].hover || .07)) { u.falling = true; u.vy = -1; u.vx = u.vx * .6 + u.mvx * .5; u.vz = u.vz * .6 + u.mvz * .5; this.interrupt(u); this.fx.snd('fall', u.x, u.z); if (u.own) this.endClone(u.own); } } else u.coy = 0;
  }
  collide(u) { let h = false; for (const p of this.props) if (!p.dead) { const dx = u.x - p.x, dz = u.z - p.z, d = hyp(dx, dz) || .01, o = u.r * .8 + p.r - d; if (o > 0) { u.x += dx / d * o; u.z += dz / d * o; h = true; } } return h; }
  projStep(p, dt) {
    p.t += dt; let end = false, sp = p.sp; const own = p.own;
    for (const z of this.zones) if (z.freezeProj && !this.ally(z.own, own) && hyp(p.x - z.x, p.z - z.z) < z.r) sp = 0;
    if (p.homing && sp) { let b, bd = 9; for (const t of this.foes(own)) { const d = hyp(t.x - p.x, t.z - p.z), dot = ((t.x - p.x) * p.dx + (t.z - p.z) * p.dz) / (d || 1); if (d < bd && dot > .1 && !(t.invis > 0 && t.reveal <= 0)) { bd = d; b = t; } } if (b) { const a = D.atan2(p.dx, p.dz); let d = D.atan2(b.x - p.x, b.z - p.z) - a; d = D.atan2(D.sin(d), D.cos(d)); const n = a + cl(d, -p.homing * dt, p.homing * dt); p.dx = D.sin(n); p.dz = D.cos(n); } }
    if (p.back) { const dx = p.u.x - p.x, dz = p.u.z - p.z, d = hyp(dx, dz); p.dx = dx / d; p.dz = dz / d; if (d < .8 || own.dead) { p.catch?.(); return this.endProj(p, false); } }
    const st = sp * dt, ox = p.x, oz = p.z; p.x += p.dx * st; p.z += p.dz * st; p.go += st;
    for (const o of this.portals) if (!p.ported) for (const [a, b] of [[o.a, o.b], [o.b, o.a]]) if (hyp(p.x - a.x, p.z - a.z) < .8) { p.x = b.x; p.z = b.z; p.ported = 1; break; }
    for (const w of this.walls) if (!this.ally(w.own, own) && w.block && p.y < 2 && segCross(ox, oz, p.x, p.z, w)) { this.endProj(p, true); return; } else if (w.own === own && w.boost && !p.boosted && segCross(ox, oz, p.x, p.z, w)) { p.boosted = 1; p.dmg += 1.5; p.rng += 7; p.sp *= 1.35; this.fx.burst(p.x, 1, p.z, '#ffe27a', 12, { sp: 4 }); }
    p.step?.(p, dt);
    if (sp && !p.noHit) for (const t of this.foes(own)) if (!p.hits.has(t) && t.y < 1.5 && t.y > -1.4 && hyp(t.x - p.x, t.z - p.z) < p.r + t.r) {
      if (t.reflect > 0 && !p.noRefl) { p.own = t; p.u = t; p.dx *= -1; p.dz *= -1; p.go = 0; p.back = false; p.boom = false; p.hits.clear(); this.fx.burst(p.x, 1, p.z, '#8fe9ff', 14, { sp: 5 }); this.fx.snd('reflect', p.x, p.z); return; }
      p.hits.add(t); if (t.invuln > 0) continue; if (p.dmgMul != null) own._dmgMul = p.dmgMul; if (p._pmul) own._pmul = p._pmul; if (p.on) p.on(t, p); else this.hit(p.u, t, { dx: p.dx, dz: p.dz, ...p.h, dmg: p.dmg, dmgMul: p.dmgMul, kbMul: p.kbMul }); if (!p.pierce) { end = true; break; }
    }
    if (p.eat) for (const q of this.projs) if (!this.ally(q.own, own) && !q.eat && hyp(q.x - p.x, q.z - p.z) < p.r + q.r + .2) this.endProj(q, true);
    // thru — снаряд проходит насквозь и не останавливается, но пропы (в т.ч. руны) на пути дамажит; иначе чакрам Нокса летал сквозь руны без урона
    if (!end) for (const o of this.props) if (!o.dead && hyp(o.x - p.x, o.z - p.z) < o.r + p.r * .7) { if (!p.pbrk?.has(o)) { this.hurtProp(o, p.pierce ? 3 : 1, p.u, p.pierce ? Math.max(3, p.dmg || 0) : Math.max(1, p.dmg || 0)); (p.pbrk ??= new Set()).add(o); } if (!p.pierce && !p.thru) { end = true; break; } }
    if (!end && p.go >= p.rng) { if (p.boom && !p.back) { p.back = true; p.hits.clear(); p.pbrk?.clear(); } else if (!p.back) end = true; } // обратный путь бьёт снова — как юнитов (hits), так и пропы (pbrk)
    if (end) this.endProj(p, true); else p.v.update(dt, p);
  }
  endProj(p, fx) { const i = this.projs.indexOf(p); if (i < 0) return; this.projs.splice(i, 1); if (p._pmul) p.own._pmul = p._pmul; p.v.end(fx); p.end?.(p); }
}
function segNear(x, z, w) { const dx = w.x2 - w.x1, dz = w.z2 - w.z1, k = cl(((x - w.x1) * dx + (z - w.z1) * dz) / (dx * dx + dz * dz), 0, 1), cx = w.x1 + dx * k, cz = w.z1 + dz * k; return { x: cx, z: cz, d: hyp(x - cx, z - cz) }; }
export function segCross(ax, az, bx, bz, w) { const c = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return c(ax, az, bx, bz, w.x1, w.z1) * c(ax, az, bx, bz, w.x2, w.z2) < 0 && c(w.x1, w.z1, w.x2, w.z2, ax, az) * c(w.x1, w.z1, w.x2, w.z2, bx, bz) < 0; }
