import * as THREE from 'three';
import { Rig } from '../models/index.js';
import { HEROES } from '../../content/heroes/index.js';
import { THEME } from '../fx/fx-assets.js';
import { T, Trail } from '../fx/primitives.js';
import { R, V, ringG, ringT, arrow, pm } from './shared.js';
import { aura } from './hero-aura.js';
import { MAKE } from './status-effects.js';
import { tideParticles } from './tide-status.js';
import { WeaponTrail } from '../fx/signature-fx.js';
import { dashFlair } from '../fx/dash-fx.js';

export class UnitView {
  constructor(u, scene, color, me) {
    this.u = u;
    this.me = me;
    this.scene = scene;
    this.rig = new Rig(u.hero, u.skin);
    this.g = new THREE.Group();
    this.g.add(this.rig.root);
    scene.add(this.g);
    this.color = color;
    this.ringM = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: me ? 0.95 : 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ring = new THREE.Mesh(me ? ringT : ringG, this.ringM);
    this.ring.position.y = 0.09;
    this.g.add(this.ring);
    if (me) {
      this.arr = new THREE.Mesh(arrow, this.ringM);
      this.arr.position.y = 0.1;
      this.g.add(this.arr);
    }
    this.fxo = {};
    this.a = 1;
    this.px = u.x;
    this.pz = u.z;
    this.dead = 0;
    this.started = u.act;
    this.released = u.rel;
    this.flashWas = 0;
  }
  // эффект создаётся при первом включении и плавно появляется
  toggle(name, on, dt, fx) {
    let e = this.fxo[name];
    if (!e) {
      if (!on) return;
      e = this.fxo[name] = MAKE[name]();
      e.k = 0;
      this.g.add(e.g);
    }
    if (on && !e.on) e.k = 0;
    e.on = on;
    e.g.visible = on;
    if (!on) return;
    e.k = Math.min(1, e.k + dt * 7);
    const s = 1 + 2.7 * (e.k - 1) ** 3 + 1.7 * (e.k - 1) ** 2;
    e.g.scale.setScalar(Math.max(0.01, s));
    e.step(dt, this.rig.t, fx, this.g.position, fx.cam, this.u);
  }
  update(dt, fx) {
    const u = this.u,
      g = this.g,
      rig = this.rig,
      sp = dt > 0 ? Math.hypot(u.x - this.px, u.z - this.pz) / dt : 0;
    this.px = u.x;
    this.pz = u.z;
    this.sp = (this.sp || 0) + (Math.min(9, sp) - (this.sp || 0)) * Math.min(1, dt * 14);
    let mv = Math.hypot(u.mvx, u.mvz);
    if (u.dash || u.leap || !this.live) mv = this.live ? mv : 0;
    g.position.set(u.x, u.y, u.z);
    const ch = u.chrono && u.chrono > fx.time,
      frozen = (u.ice && u.stun > 0) || ch;
    let act = u.act;
    if (u.channel && act && act.t > act.w * 0.8 && act.n !== 'bow') act = { ...act, t: Math.min(act.t, act.w + (act.d - act.w) * 0.45) };
    const nim = rig.nim ? { mood: u.mood, sleep: u.sleep > 0 } : null;
    rig.pose(dt, {
      ...nim,
      face: u.face,
      speed: u.falling ? 0 : mv,
      mdir: Math.atan2(u.mvx, u.mvz),
      act,
      stun: u.stun > 0 && !u.lift,
      lift: u.lift > 0,
      fall: u.falling,
      air: !!u.leap,
      dash: !!u.dash && !u.dash.forced,
      frozen,
      dead: u.dead,
      win: this.win,
      hurt: u.flash > 0,
    });
    let a = 1;
    if (u.hidden) a = 0;
    else if (u.invis > 0) a = u.reveal > 0 ? 0.7 : this.me || this.ally ? 0.35 : 0;
    if (u.own) a = 0.75;
    if (u.dead) {
      this.dead += dt;
      if (!u.falling) {
        a = Math.max(0, 1 - Math.max(0, this.dead - 0.7) * 1.6);
      } else a = 0;
    }
    this.a += (a - this.a) * Math.min(1, dt * 14);
    if (this.a > 0.98) this.a = 1;
    if (Math.abs(this.a - (this.la ?? 1)) > 0.01 || (a === 1 && this.la !== 1)) {
      rig.fade(this.a);
      this.la = this.a;
    }
    this.ring.visible = !u.dead && !u.falling && this.a > 0.3;
    if (this.arr) {
      this.arr.visible = this.ring.visible;
      this.arr.rotation.y = Math.atan2(u.ax - u.x, u.az - u.z);
    }
    this.ring.position.y = 0.09 - u.y;
    if (this.arr) this.arr.position.y = 0.1 - u.y;
    const alive = !u.dead && this.a > 0.3,
      eggOn = u.eggT > 0 && !u.dead;
    const flock = alive && u.flock > 0;
    rig.root.visible = !eggOn && !flock && this.a > 0.01;
    if (!!this.flocked !== flock) {
      if (this.flocked) fx.flockBurst?.(u); // стая снова собирается в пугало
      this.flocked = flock;
    }
    this.toggle('flock', flock, dt, fx);
    this.toggle('egg', eggOn, dt, fx);
    this.toggle('ninetails', alive && u.ninet > 0, dt, fx);
    this.toggle('solar', alive && u.reflect > 0 && u.hero !== 'klats', dt, fx);
    this.toggle('magnet', alive && u.reflect > 0 && u.hero === 'klats', dt, fx);
    this.toggle('power', alive && u.doubleT > 0, dt, fx);
    this.toggle('ice', alive && !!u.ice && u.stun > 0, dt, fx);
    this.toggle('stars', alive && !eggOn && u.stun > 0 && !frozen && !(u.sleep > 0), dt, fx);
    this.toggle('barrier', alive && !eggOn && u.shield > 0, dt, fx);
    this.toggle('anchor', alive && !eggOn && u.anchor > 0, dt, fx);
    if (u.flash > 0) rig.tint('#ffffff', 0.75);
    else if (u.doubleT > 0) rig.tint('#2f7bff', 0.3);
    else if (ch) rig.tint('#c98a1a', 0.45);
    else if (u.frost > 0) rig.tint('#2f8fd0', 0.4);
    else if (u.burn > 0) rig.tint('#d8480a', 0.3 + Math.sin(rig.t * 18) * 0.12);
    else if (u.shock > 0) rig.tint('#d8b020', Math.sin(rig.t * 40) > 0.3 ? 0.4 : 0.08);
    else if (u.rotT > 0) rig.tint('#5f9a1a', 0.35);
    else if (u.toxin > 0) rig.tint('#6fbf2a', 0.3);
    else if (u.fear > 0) rig.tint('#7a4fc0', 0.28);
    else if (u.vuln > 0) rig.tint('#ff6aa8', 0.25);
    else if (u.wet > 0) rig.tint('#2f8fd0', 0.2);
    else if (u.own) rig.tint('#ff6a10', 0.5);
    else rig.tint('#000000', 0);
    // castStart: слот берётся из боевой системы (act.k), а не угадывается по анимации
    if (u.act && u.act !== this.started) {
      this.started = u.act;
      if (alive && u.act.k && u.act.t < u.act.w) fx.castStart?.(u, u.act.k, u.act.w - u.act.t);
    }
    // castRelease: симуляция кладёт новый объект u.rel в момент выпуска — ровно один эффект на каст
    if (u.rel !== this.released) {
      this.released = u.rel;
      if (u.rel && alive) fx.cast(u, u.rel.k);
    }
    if (u.flash > this.flashWas + 0.02 && !u.dead) fx.impact(u.x, 1 + u.y, u.z, u.lastBy?.hero || u.hero, false, u.lastBy);
    this.flashWas = u.flash;
    this.trail(dt, fx, alive);
    this.swing(dt, alive);
    if (alive && !eggOn && !flock && dt > 0 && !u.falling) {
      if (this.a > 0.8) aura(fx, rig, u.hero, dt, { x: u.x, y: u.y, z: u.z });
      this.statuses(dt, fx, mv);
    }
  }
  trail(dt, fx, alive) {
    const u = this.u,
      moving = alive && !!(u.dash || u.leap || Math.hypot(u.vx, u.vz) > 8);
    if (this.u.hero === 'nerea') return; // у Нереи рывок — это волны и капли (nerea-fx), без лент
    if (this.rig.nim) {
      // свой шлейф: остаточные «пиксельные силуэты» вместо лент
      if (moving && dt > 0 && (this.ghost = (this.ghost || 0) - dt) <= 0) {
        this.ghost = 0.035;
        const x = u.x,
          y = u.y,
          z = u.z;
        fx.nimCubes(9, 0.32, HEROES[u.hero].c, (i, k, pp) => {
          pp.set(x + ((i % 3) - 1) * 0.17, y + 0.35 + Math.floor(i / 3) * 0.42, z + (((i * 7) % 3) - 1) * 0.08);
          return 0.17 * (1 - k);
        });
      }
      return;
    }
    if (!this.tr) {
      if (!moving) return;
      const th = u.hero === 'babah' && u.skin === 'stars' ? { c: '#ffd76a', c2: '#a8dcff' } : THEME[u.hero]; // аркана Бабаха — золото и звёздный свет
      this.tr = [new Trail(th.c, 0.55, { life: 0.22, k: 1.1 }), new Trail(th.c2, 0.12, { life: 0.3, k: 1.6 })];
      for (const t of this.tr) this.scene.add(t.mesh);
    }
    const p = V().set(u.x, u.y + 0.8, u.z);
    this.tr.forEach((t, i) => {
      if (i) p.y += 0.45;
      t.step(dt, fx.cam, moving ? p : null);
    });
    if (moving && dt > 0) dashFlair(this, fx, dt);
  }
  // след клинка: только пока идёт разгон и проводка удара
  swing(dt, alive) {
    const hold = this.rig.hold,
      cfg = hold?.h.trail;
    if (!cfg || dt <= 0) return;
    const on = alive && (hold.phase === 'strike' || hold.phase === 'impact' || hold.phase === 'follow');
    if (!this.wt) {
      if (!on) return;
      this.wt = new WeaponTrail(this.scene, cfg.color);
    }
    if (on) this.wt.step(dt, hold.point(cfg.tip, (this.tipV ??= V())), hold.point(cfg.base, (this.buttV ??= V())));
    else this.wt.step(dt, null);
  }
  statuses(dt, fx, mv) {
    const u = this.u,
      roll = rate => R() < dt * rate,
      near = (r, h) => [u.x + (R() - 0.5) * r, u.y + h + R() * 0.8, u.z + (R() - 0.5) * r];
    tideParticles(u, fx, roll, near);
    if (u.sleep > 0 && roll(5)) fx.zzz(u); // летящие фиолетовые Z с тонкой чёрной обводкой
    if (u.confuse > 0 && roll(14)) {
      const a = fx.rt * 7;
      fx.p(u.x + Math.cos(a) * 0.55, u.y + 2.15, u.z + Math.sin(a) * 0.55, {
        c: '#ff9ad8',
        tex: T.chip,
        sz: 0.24,
        l: 0.45,
        spin: 6,
        k: 1.5,
      });
    }
    if (u.coy > 0.08 && u.hero.startsWith('nim') && !u.falling && roll(30))
      fx.p(u.x + (R() - 0.5) * 0.7, u.y + 0.1, u.z + (R() - 0.5) * 0.7, { c: '#c98bff', tex: T.chip, sz: 0.2, l: 0.35, vy: -1.5, k: 1.5 });
    if (u.burn > 0 && roll(30))
      fx.p(...near(0.9, 0.2), { c: R() < 0.5 ? '#ff6a1a' : '#ffc04a', tex: T.flame, sz: 0.55, l: 0.4, vy: 1.8, rot: 0 });
    if (u.frost > 0 && roll(16)) fx.p(...near(0.9, 0.2), { c: '#cfefff', tex: T.snow, sz: 0.24, l: 0.7, vy: -0.5, spin: 3 });
    if (u.rotT > 0 && roll(12)) fx.p(...near(0.8, 0.3), { c: '#b8ff5a', tex: T.bubble, sz: 0.2, l: 0.8, vy: 1 });
    if (u.hasteT > 0 && mv > 3 && roll(24))
      fx.p(...near(0.7, 0.1), {
        c: HEROES[u.hero].c,
        tex: T.streak,
        sz: 0.16,
        l: 0.3,
        vx: -u.mvx * 0.7,
        vz: -u.mvz * 0.7,
        stretch: 0.3,
        k: 1.6,
      });
    if (u.sil > 0 && roll(7))
      fx.p(u.x + (R() - 0.5) * 0.5, u.y + 2.1, u.z + (R() - 0.5) * 0.5, { c: '#c9a0ff', tex: T.rune, sz: 0.35, l: 0.9, vy: 0.3 });
    if (u.root > 0 && roll(14)) fx.p(...near(0.9, -0.2), { c: '#d8a06a', tex: T.ring, sz: 0.35, l: 0.5, k: 1 });
    if (u.slowT > 0 && u.frost <= 0 && roll(8))
      fx.p(u.x + (R() - 0.5) * 0.8, 0.15, u.z + (R() - 0.5) * 0.8, { c: '#8a80a0', k: 1, tex: T.smoke, sz: 0.45, l: 0.6, a: 0.35 }, true);
    if (u.lift > 0 && roll(30))
      fx.p(u.x + (R() - 0.5) * 1.2, 0.1, u.z + (R() - 0.5) * 1.2, { c: '#c48cff', tex: T.streak, sz: 0.15, l: 0.5, vy: 4, stretch: 0.2 });
    if (u.own && roll(20)) fx.p(...near(0.8, 0.1), { c: '#ff8a2a', tex: T.flame, sz: 0.5, l: 0.35, vy: 1.6, rot: 0 });
    if (mv > 4.5 && !u.leap && this.rig.spec.kind !== 'float' && roll(6)) fx.dust(u.x, u.z, 1);
  }
  // смена облика на лету (тренировочное лобби): новый риг того же героя, кольцо/эффекты статусов остаются
  setSkin(skin) {
    this.u.skin = skin || null;
    this.wt?.dispose(); // шлейф оружия привязан к хвату старого рига
    this.wt = null;
    this.rig.dispose();
    this.rig = new Rig(this.u.hero, this.u.skin);
    this.g.add(this.rig.root);
  }
  dispose() {
    this.wt?.dispose();
    this.rig.dispose();
    this.ringM.dispose();
    for (const e of Object.values(this.fxo)) {
      e.g.traverse(o => {
        o.geometry?.dispose();
        if (o.material && o.material !== pm.toon && o.material !== pm.glow && o.material !== pm.line) o.material.dispose();
      });
    }
    for (const t of this.tr || []) {
      t.mesh.removeFromParent();
      t.mesh.geometry.dispose();
      t.mesh.material.dispose();
    }
    this.g.removeFromParent();
  }
}
