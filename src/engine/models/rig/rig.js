// Риг героя: суставы, вторичная анимация (пружинные цепочки плащей/волос/хвостов), крылья, моргание, squash&stretch.
import * as THREE from 'three';
import { bake, inst, makeMats } from '../kit/model-kit.js';
import { SPEC } from '../heroes/index.js';
import { Hold } from './hold.js';
import { Life } from './life.js';
import { timeline } from '../anim/timeline.js';

const PI = Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const BOOT = 0.31; // подошва ниже колена

const cache = {};
function baked(id) {
  if (cache[id]) return cache[id];
  const s = SPEC[id](),
    one = k => (s[k] ? bake(typeof s[k] === 'function' ? s[k](1) : s[k]) : null),
    two = k => (s[k] ? [bake(s[k](1)), bake(s[k](-1))] : null);
  return (cache[id] = {
    s,
    torso: one('torso'),
    head: one('head'),
    eyes: one('eyes'),
    weapon: one('weapon'),
    off: one('off'),
    leg: one('leg'),
    nock: one('nock'),
    arm: two('arm'),
    fore: two('fore'),
    thigh: two('thigh'),
    shin: two('shin'),
    wings:
      s.wings &&
      [1, -1].map(k => {
        const w = s.wings(k);
        return { inner: bake(w.inner), outer: bake(w.outer), elbow: w.elbow };
      }),
    chains: (s.chains || []).map(c => ({ ...c, segs: c.segs.map(bake) })),
    gears: (s.gears || []).map(g => ({ ...g, parts: bake(g.parts) })),
    orbit: s.orbit && bake(s.orbit.parts),
  });
}
const pivot = (parent, x, y, z, o) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (o) g.add(o);
  parent.add(g);
  return g;
};

export class Rig {
  constructor(id, model = id) {
    const b = baked(model),
      s = b.s,
      M = (this.mats = makeMats());
    this.id = id;
    this.spec = s;
    this.root = new THREE.Group();
    this.scale = s.s || 1;
    const hip = (this.hipY = s.hip ?? 0.62),
      [sx, sy] = s.sh || [0.27, 0.46],
      hx = s.hx || 0.11,
      al = s.al || 0.29,
      tl = s.tl || 0.3;
    this.body = pivot(this.root, 0, hip, 0, inst(b.torso, M));
    this.head = pivot(this.body, 0, s.headY ?? 0.56, 0, inst(b.head, M));
    this.eyes = pivot(this.head, 0, s.eyeY ?? 0.22, 0, inst(b.eyes, M, false));
    const arm = (i, side) => {
      const a = pivot(this.body, side * sx, sy, 0, inst(b.arm[i], M)),
        e = pivot(a, 0, -al, 0, inst(b.fore[i], M)),
        h = pivot(e, 0, -(s.fl || 0.3), 0);
      return [a, e, h];
    };
    [this.armR, this.elR, this.handR] = arm(0, -1);
    [this.armL, this.elL, this.handL] = arm(1, 1);
    this.head.scale.setScalar(s.hs || 1);
    if (s.hold) this.hold = new Hold(this, b, M, pivot);
    else if (b.weapon) this.handR.add(inst(b.weapon, M));
    if (b.off) this.handL.add(inst(b.off, M));
    if (b.thigh) {
      this.hips = pivot(this.root, 0, 0, 0);
      this.tl = tl;
      const leg = (i, side) => {
        const a = pivot(this.hips, side * hx, hip - 0.02, 0, inst(b.thigh[i], M));
        return [a, pivot(a, 0, -tl, 0, inst(b.shin[i], M))];
      };
      [this.legR, this.knR] = leg(0, -1);
      [this.legL, this.knL] = leg(1, 1);
    }
    if (b.leg)
      this.legs = [0.7, 1.57, 2.44, -0.7, -1.57, -2.44].map((a, i) => {
        const y = pivot(this.root, Math.sin(a) * 0.3, hip - 0.06, Math.cos(a) * 0.3);
        y.rotation.y = a;
        const p = pivot(y, 0, 0, 0, inst(b.leg, M));
        p.userData = { a, ph: (i % 2) * PI + (i > 2 ? PI : 0) };
        return p;
      });
    this.chains = b.chains.map(c => {
      const base = pivot(c.parent === 'head' ? this.head : this.body, ...c.at);
      base.rotation.order = 'YZX';
      base.rotation.set(0, c.yaw || 0, c.roll || 0);
      let at = base;
      const segs = c.segs.map((seg, i) => (at = pivot(at, 0, i ? -c.len : 0, 0, inst(seg, M))));
      return { c, segs, x: 0, vx: 0, z: 0, vz: 0 };
    });
    if (b.wings) {
      const at = s.wingAt || [0.12, 0.45, -0.18];
      this.wings = [1, -1].map((side, i) => {
        const w = b.wings[i],
          root = pivot(this.body, side * at[0], at[1], at[2], inst(w.inner, M)),
          tip = pivot(root, ...w.elbow, inst(w.outer, M));
        root.rotation.order = 'YZX';
        return { side, root, tip };
      });
      this.spread = 0;
    }
    this.gears = b.gears.map(g => {
      const parent = g.parent === 'body' ? this.body : g.parent === 'root' ? this.root : this.body;
      const holder = pivot(parent, ...g.at, inst(g.parts, M, false));
      return { g, o: holder.children[0] };
    });
    if (b.orbit)
      this.orbit = Array.from({ length: s.orbit.n }, (_, i) => {
        let mats = M;
        if (s.orbit.tint) {
          const glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: s.orbit.tint[i] });
          (this.extra ??= []).push(glow);
          mats = { ...M, glow };
        }
        const g = inst(b.orbit, mats, false);
        this.root.add(g);
        return g;
      });
    this.root.scale.setScalar(this.scale);
    this.J = {
      tx: 0,
      ty: 0,
      tz: 0,
      hx: 0,
      hy: 0,
      hz: 0,
      arx: 0,
      ary: 0,
      arz: 0,
      elr: 0,
      wr: 0,
      alx: 0,
      aly: 0,
      alz: 0,
      ell: 0,
      wl: 0,
      lrx: 0,
      llx: 0,
      kr: 0,
      kl: 0,
      by: 0,
      spin: 0,
      rx: 0,
      rz: 0,
      bz: 0,
      lry: 0,
    };
    this.legYaw = 0;
    this.dirSign = 1;
    this.lastSpeed = 0;
    this.accel = 0;
    this.combo = 0;
    this.t = Math.random() * 9;
    this.run = 0;
    this.ph = 0;
    this.deadT = 0;
    this.sq = 0;
    this.sqv = 0;
    this.hurt = 0;
    this.blink = 2 + Math.random() * 3;
    this.lastFace = null;
    this.turn = 0;
    this.lift = 0;
    this.life = new Life(id);
    this.swings = 0; // счётчик тычек: скины чередуют анимации атаки
  }
  // st: {face, speed, mdir, act:{n,t,w,d,alt}, stun, fall, air, dash, frozen, dead, win, lift, hurt}
  pose(dt, st = {}) {
    const J = this.J,
      R = this.spec.rest || {};
    this.t += dt;
    const t = this.t;
    if (st.frozen) return;
    const sp = st.speed || 0,
      big = this.spec.big,
      float = this.spec.kind === 'float',
      step = Math.min(dt, 0.033);
    this.run += ((sp > 0.4 ? 1 : 0) - this.run) * Math.min(1, dt * 9);
    const run = this.run,
      idle = 1 - run;
    // ускорение: на старте корпус «ныряет» вперёд, на остановке откидывается назад
    const acc = dt > 0 ? (sp - this.lastSpeed) / dt : 0;
    this.lastSpeed = sp;
    this.accel += (Math.max(-30, Math.min(30, acc)) - this.accel) * Math.min(1, dt * 7);
    // направление движения относительно взгляда: стрейф разворачивает таз, отход назад крутит цикл в обратную сторону
    const face = st.face ?? 0;
    let yaw = 0;
    if (sp > 0.4 && st.mdir != null) {
      yaw = wrap(st.mdir - face);
      const back = Math.abs(yaw) > (this.dirSign < 0 ? 1.65 : 2.05);
      this.dirSign = back ? -1 : 1;
      if (back) yaw = wrap(yaw - PI);
      yaw = Math.max(-1.2, Math.min(1.2, yaw));
    }
    this.legYaw += (yaw - this.legYaw) * Math.min(1, dt * 11);
    this.ph += dt * this.dirSign * (big ? 10 : 13) * Math.min(1.45, sp / 5.5);
    const P = {
      tx: 0,
      ty: 0,
      tz: 0,
      hx: 0,
      hy: Math.sin(t * 0.7) * 0.11 * idle,
      hz: Math.sin(t * 0.43) * 0.03 * idle,
      arx: 0,
      ary: 0,
      arz: 0,
      elr: 0,
      wr: 0,
      alx: 0,
      aly: 0,
      alz: 0,
      ell: 0,
      wl: 0,
      lrx: 0,
      llx: 0,
      kr: 0,
      kl: 0,
      by: 0,
      spin: 0,
      rx: 0,
      rz: 0,
      bz: 0,
      lry: 0,
    };
    for (const k in R) P[k] += R[k];
    const br = Math.sin(t * 2.1),
      sn = Math.sin(this.ph),
      cs = Math.cos(this.ph);
    // --- боевая стойка: колени согнуты, левая нога впереди, вес переминается ---
    const shift = Math.sin(t * 1.15);
    P.lrx += 0.06 * idle;
    P.llx += -0.36 * idle;
    P.kr += (0.2 + shift * 0.05) * idle;
    P.kl += (0.38 - shift * 0.05) * idle;
    P.tz += shift * 0.035 * idle;
    P.ty += (-0.14 + Math.sin(t * 0.6) * 0.04) * idle;
    P.hy += 0.1 * idle;
    P.tx += 0.07 * idle;
    P.by += br * 0.016 * idle;
    P.arx += br * 0.05 * idle;
    P.alx -= br * 0.04 * idle;
    P.arz -= (0.1 + br * 0.03) * idle;
    P.alz += (0.1 + br * 0.03) * idle;
    P.elr -= 0.2 * idle;
    P.ell -= 0.2 * idle;
    // --- бег: вынос бедра, захлёст голени, противоход плеч и таза, фаза полёта ---
    const amp = big ? 0.66 : 0.92,
      knee = big ? 1.2 : 1.7;
    P.lrx += (-sn * amp - 0.14) * run;
    P.llx += (sn * amp - 0.14) * run;
    P.kr += (0.22 + knee * Math.max(0, cs) ** 1.4 + 0.3 * Math.max(0, -sn)) * run;
    P.kl += (0.22 + knee * Math.max(0, -cs) ** 1.4 + 0.3 * Math.max(0, sn)) * run;
    P.by += (big ? 0.05 : 0.085) * (cs * cs - 0.3) * run;
    P.arx += sn * (big ? 0.7 : 1.05) * run;
    P.alx -= sn * (big ? 0.7 : 1.05) * run;
    P.arz -= 0.16 * run;
    P.alz += 0.16 * run;
    P.elr += (-0.95 + sn * 0.35) * run;
    P.ell += (-0.95 - sn * 0.35) * run;
    P.tx += (big ? 0.2 : 0.3) * run * this.dirSign;
    P.ty += -sn * (big ? 0.16 : 0.26) * run;
    P.tz += (big ? 0.11 : 0.05) * cs * run;
    P.hx -= 0.13 * run * this.dirSign;
    P.tx += this.accel * 0.006;
    // таз повёрнут по ходу движения, плечи довёрнуты обратно к цели
    P.lry = this.legYaw * run;
    P.ty += this.legYaw * 0.3 * run;
    P.rz += this.legYaw * 0.07 * run;
    if (float) {
      // парящие: полёт с наклоном, руки плавно отстают
      P.by += Math.sin(t * 2.3) * 0.07;
      P.tx += run * 0.2;
      P.arx += run * 0.7 - sn * 1.05 * run;
      P.alx += run * 0.7 + sn * 1.05 * run;
      P.arz -= 0.25 * run;
      P.alz += 0.25 * run;
    }
    // наклон в поворот
    if (this.lastFace != null && dt > 0) {
      const d = wrap(face - this.lastFace);
      this.turn += (Math.max(-9, Math.min(9, d / dt)) - this.turn) * Math.min(1, dt * 8);
    }
    this.lastFace = face;
    P.rz -= this.turn * 0.024 * run;
    P.hy += Math.max(-0.5, Math.min(0.5, this.turn * 0.04));

    // --- действие: замах → удар → проводка → возврат ---
    const a = st.act;
    let fast = 15;
    if (a && a !== this.lastAct) {
      // новый объект действия того же замаха приходит каждый кадр при канале — сравниваем по началу
      if (!this.lastAct || a.t < this.lastAct.t || a.n !== this.lastAct.n) {
        this.combo++;
        if (a.k === 'A') this.swings++;
      }
    }
    // скин может подменить анимацию слота своей (spec.slotActs → spec.acts и hold.acts)
    const own = a?.k && this.spec.slotActs?.[a.k],
      key = own ? (Array.isArray(own) ? own[this.swings % own.length] : own) : a?.n;
    this.actKey = a ? key : null;
    const A = a && (this.spec.acts?.[key] || ACTS[key]);
    if (A) {
      const W = timeline(a);
      this.lastAct = a;
      // кулачные удары чередуют руки
      const mirror = a.n === 'punch' && (a.alt || this.combo % 2 === 0);
      const hasLegs = 1 - run * 0.82;
      for (const j in A) {
        const [wu, hit, fol] = A[j];
        const joint = mirror ? MIRROR[j] || j : j;
        const flip = mirror && (j === 'ty' || j === 'tz' || j === 'hy' || j === 'arz' || j === 'alz') ? -1 : 1;
        const val = (wu * W.a + hit * W.b + fol * W.c) * flip;
        if (j === 'spin') {
          // полные обороты назад не раскручиваются
          P.spin = W.phase === 'recover' ? fol : val;
        } else if (LEG[j]) {
          P[joint] = P[joint] * (1 - (1 - W.i) * hasLegs) + val * hasLegs;
        } else if (ARM[j]) {
          P[joint] = P[joint] * W.i + val;
        } else P[joint] += val;
      }
      fast = W.phase === 'windup' || W.phase === 'recover' ? 28 : 70;
    } else this.lastAct = null;
    if (st.dash) {
      P.tx += a ? 0.1 : 0.45; // выпад уже наклоняет корпус сам
      P.bz += 0.08;
      if (!a) {
        P.arx = 1.0;
        P.alx = 1.0;
        P.elr = -0.35;
        P.ell = -0.35;
      }
      P.lrx = -1.0;
      P.llx = 0.75;
      P.kr = 1.1;
      P.kl = 0.45;
      P.hx -= 0.3;
    }
    if (st.air && !st.fall) {
      P.kr += 0.5;
      P.kl += 0.9;
      P.lrx -= 0.45;
      P.llx += 0.15;
    }
    if (st.stun) {
      P.hz = Math.sin(t * 7) * 0.26;
      P.hx = 0.3 + Math.sin(t * 3.5) * 0.08;
      P.tx = 0.22;
      P.tz = Math.sin(t * 3.5) * 0.14;
      P.arx = P.alx = 0.1;
      P.elr = P.ell = -0.2;
      P.lrx = -0.1;
      P.llx = 0.05;
      P.kr = P.kl = 0.42 + Math.sin(t * 7) * 0.08;
    }
    if (st.lift) {
      P.arx = P.alx = -2;
      P.arz = -0.8;
      P.alz = 0.8;
      P.rz = Math.sin(t * 5) * 0.4;
      P.lrx = -0.4;
      P.llx = 0.4;
    }
    if (st.fall) {
      P.arx = -2.6 + Math.sin(t * 22) * 0.5;
      P.alx = -2.6 - Math.sin(t * 22) * 0.5;
      P.arz = -0.6;
      P.alz = 0.6;
      P.lrx = Math.sin(t * 19) * 0.8;
      P.llx = -Math.sin(t * 19) * 0.8;
      P.rx = -0.7;
      fast = 20;
    }
    if (st.win) {
      const j = Math.abs(Math.sin(t * 5));
      P.by += j * 0.32;
      P.arx = -2.9;
      P.elr = -0.1;
      P.alx = -2.4 + j * 0.5;
      P.ell = -0.4;
      P.wr = 0;
      P.hx = -0.25;
      P.lrx = P.llx = 0;
      P.kr = P.kl = j * 0.3;
    }
    if (st.dead) {
      this.deadT += dt;
      const k = Math.min(1, this.deadT * 3.2);
      // оседание на колени, затем падение на спину
      P.rx = -1.5 * k * k;
      P.tx = 0.45 * (1 - k);
      P.hx = 0.5 * (1 - k) - 0.25 * k;
      P.arx = P.alx = -1.2 * k;
      P.arz = -0.9;
      P.alz = 0.9;
      P.lrx = -0.5 * (1 - k);
      P.llx = 0.2;
      P.kr = 1.4 * (1 - k) + 0.2;
      P.kl = 0.9 * (1 - k) + 0.4;
      P.by = -this.hipY * 0.55 * k;
      fast = 14;
    }
    // отдача от урона
    if (st.hurt && !this.wasHurt) {
      this.hurt = 1;
      this.hurtSide = Math.random() < 0.5 ? -1 : 1;
      this.sqv -= 0.9;
    }
    this.wasHurt = !!st.hurt;
    this.hurt = Math.max(0, this.hurt - dt * 4.5);
    const hk = this.hurt * this.hurt;
    P.tx -= hk * 0.42;
    P.hx -= hk * 0.36;
    P.ty += hk * 0.3 * (this.hurtSide || 1);
    P.bz -= hk * 0.09;
    P.arz -= hk * 0.4;
    P.alz += hk * 0.4;
    this.life.update(this, P, st, dt);
    const f = 1 - Math.exp(-dt * fast);
    for (const k in P)
      if (k === 'spin' && (P.spin === 0 || Math.abs(P.spin - J.spin) > 4)) J.spin = P.spin;
      else J[k] += (P[k] - J[k]) * f;
    // squash & stretch
    if (this.wasAir && !st.air) this.sqv -= 3.2;
    if (!this.wasAir && st.air) this.sqv += 2.4;
    this.wasAir = !!st.air;
    this.sqv += (-this.sq * 210 - this.sqv * 16) * step;
    this.sq += this.sqv * step;
    this.apply(st, dt);
    this.hold?.update(dt, st);
  }
  apply(st, dt) {
    const J = this.J,
      t = this.t,
      sc = this.scale,
      sq = Math.max(-0.18, Math.min(0.18, this.sq * 0.7));
    this.root.rotation.set(J.rx, (st.face ?? 0) + J.spin, J.rz, 'YXZ');
    this.root.scale.set(sc * (1 - sq * 0.55), sc * (1 + sq), sc * (1 - sq * 0.55));
    // опора на землю: таз опускается ровно настолько, чтобы нижняя нога касалась пола
    let drop = 0;
    if (this.legR && !st.air && !st.fall && !st.lift && !st.dead) {
      const ext = (l, k) => this.tl * Math.cos(l) + BOOT * Math.cos(l + k);
      drop = Math.max(0, this.tl + BOOT - Math.max(ext(J.lrx, J.kr), ext(J.llx, J.kl)));
    }
    const hop = this.legR ? Math.max(0, J.by) : 0;
    this.body.position.set(0, this.hipY + J.by - drop, J.bz);
    this.body.rotation.set(J.tx, J.ty, J.tz);
    this.head.rotation.set(J.hx - J.tx * 0.7, J.hy - J.ty * 0.75, J.hz - J.tz * 0.5);
    this.armR.rotation.set(J.arx, J.ary, J.arz);
    this.elR.rotation.set(J.elr, 0, 0);
    this.handR.rotation.set(J.wr, 0, 0);
    this.armL.rotation.set(J.alx, J.aly, J.alz);
    this.elL.rotation.set(J.ell, 0, 0);
    this.handL.rotation.set(J.wl, 0, 0);
    if (this.legR) {
      this.hips.rotation.y = J.lry;
      this.hips.position.set(0, hop * 0.8 - drop, J.bz * 0.45);
      this.legR.rotation.set(J.lrx, 0, -0.07);
      this.legL.rotation.set(J.llx, 0, 0.07);
      this.knR.rotation.x = J.kr;
      this.knL.rotation.x = J.kl;
    }
    if (this.legs)
      for (const p of this.legs) {
        const w = this.ph * 1.2 + p.userData.ph;
        p.rotation.x = -Math.max(0, Math.sin(w)) * 0.42 * this.run;
        p.rotation.y = Math.cos(w) * 0.34 * this.run;
        if (st.fall) p.rotation.x = Math.sin(t * 20 + p.userData.ph) * 0.5;
        else if (st.act && st.act.t < st.act.w + 0.12) p.rotation.x = -0.22;
        else if (this.run < 0.05) p.rotation.x = -Math.max(0, Math.sin(t * 1.7 + p.userData.ph * 1.7) - 0.9) * 2;
      }
    // моргание
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.6 + Math.random() * 3.5;
    this.life.eyes(this.eyes, st, this.blink);
    // пружинные цепочки
    const want = st.fall ? 1.8 : st.dash ? 1.35 : st.air ? 1 : this.run;
    const d = Math.min(dt, 0.033);
    const acc = want - this.lift;
    this.lift += acc * Math.min(1, dt * 8);
    for (const ch of this.chains) {
      const { c, segs } = ch,
        n = segs.length;
      ch.vx +=
        (-ch.x * 55 - ch.vx * 5.5 + acc * 9 + Math.abs(Math.cos(this.ph)) * this.run * 3 - this.run * 1.9 - J.tx * 0.8 + this.hurt * 6) * d;
      ch.x += ch.vx * d;
      ch.vz += (-ch.z * 45 - ch.vz * 5 + this.turn * 1.9 + Math.sin(this.ph) * this.run * 3) * d;
      ch.z += ch.vz * d;
      const lift = (c.lift ?? 0.6) * this.lift,
        wave = (c.wave ?? 0.06) * (1 + this.lift * 0.8),
        fr = 2.4 + this.lift * 6;
      for (let i = 0; i < n; i++) {
        const w = Math.sin(t * fr - i * 1.05 + (c.phase || 0)),
          rest = c.rest?.[i] ?? 0;
        segs[i].rotation.x =
          rest + (i ? lift * 0.12 : lift * 0.8) + w * wave * (0.4 + i * 0.35) + ch.x * (0.35 + i * 0.12) - (i ? 0 : c.up ? 0 : J.tx * 0.4);
        segs[i].rotation.z = ch.z * (0.25 + i * 0.12) + Math.sin(t * 1.6 - i + (c.phase || 0) * 2) * wave * 0.5;
      }
    }
    if (this.wings) {
      const open =
        st.air || st.fall || st.win
          ? 1
          : st.act && (st.act.n === 'raise' || st.act.n === 'leap' || st.act.n === 'cast')
            ? 0.85
            : st.act
              ? 0.5
              : st.dash
                ? 0.4
                : 0.12;
      this.spread += (open - this.spread) * Math.min(1, dt * (open > this.spread ? 11 : 4.5));
      const w = this.spread,
        fold = 1 - w,
        rate = st.fall ? 22 : st.air ? 15 : 2.1,
        amp = st.fall ? 0.32 : st.air ? 0.55 : 0.045 + this.run * 0.05;
      const flap = Math.sin(t * rate) * amp,
        lag = Math.sin(t * rate - 1.1) * amp;
      for (const { side, root, tip } of this.wings) {
        root.rotation.set(0, side * (0.12 + fold * 0.95), side * (flap - 0.02 + fold * 0.12 + w * 0.12));
        tip.rotation.set(0, side * fold * 0.3, side * (lag * 0.8 - fold * 1.02));
        tip.scale.setScalar(1 - fold * 0.12);
        root.scale.setScalar(0.82 + w * 0.3);
      }
    }
    for (const { g, o } of this.gears) if (o) o.rotation[g.axis || 'z'] += dt * g.speed * (1 + this.run + (st.act ? 3 : 0));
    if (this.orbit) {
      const o = this.spec.orbit,
        boost = st.act ? 1.25 : 1;
      this.orbit.forEach((g, i) => {
        const a = t * o.sp + (i / o.n) * PI * 2;
        g.position.set(Math.sin(a) * o.r * boost, o.y + Math.sin(t * 2 + i * 2) * 0.12, Math.cos(a) * o.r * boost);
        g.rotation.y = a;
      });
    }
  }
  tint(color, k) {
    this.mats.toon.emissive.set(color);
    this.mats.toon.emissiveIntensity = k;
  }
  fade(a) {
    for (const m of [this.mats.toon, this.mats.glow, this.mats.line, ...(this.extra || [])]) {
      if (m.transparent !== a < 1) {
        m.transparent = a < 1;
        m.needsUpdate = true;
      }
      m.opacity = a;
    }
    this.root.visible = a > 0.01;
  }
  dispose() {
    for (const m of [...Object.values(this.mats), ...(this.extra || [])]) m.dispose();
    this.root.removeFromParent();
  }
}

// Позы действий: сустав: [замах, контакт, проводка]. Ноги: отрицательный угол бедра — шаг вперёд.
const ACTS = {
  slash: {
    ty: [-1.0, 0.3, 1.05],
    tx: [-0.1, 0.22, 0.3],
    tz: [0.12, -0.08, -0.16],
    bz: [-0.08, 0.16, 0.18],
    arx: [-1.6, -1.45, -0.7],
    arz: [-1.35, -0.3, 0.85],
    elr: [-1.0, -0.1, -0.35],
    wr: [-0.3, 1.2, 1.4],
    alx: [-0.95, 0.35, 0.75],
    alz: [0.55, 0.75, 0.6],
    ell: [-1.2, -0.7, -0.6],
    lrx: [0.15, 0.45, 0.5],
    llx: [-0.2, -0.75, -0.8],
    kr: [0.55, 0.35, 0.35],
    kl: [0.55, 0.75, 0.85],
    by: [0.02, -0.04, -0.05],
  },
  thrust: {
    ty: [-0.8, 0.45, 0.55],
    tx: [-0.14, 0.34, 0.36],
    bz: [-0.14, 0.24, 0.26],
    arx: [0.75, -1.6, -1.6],
    elr: [-1.8, 0, 0],
    wr: [1, 1.5, 1.5],
    alx: [-1.2, 0.65, 0.75],
    ell: [-0.9, -0.3, -0.3],
    lrx: [-0.15, 0.7, 0.72],
    llx: [-0.35, -0.95, -0.98],
    kr: [0.8, 0.25, 0.25],
    kl: [0.5, 1.0, 1.05],
  },
  shoot: {
    ty: [-0.45, 0.12, 0],
    tx: [0.06, -0.2, -0.05],
    bz: [0.02, -0.13, -0.05],
    arx: [-1.45, -1.8, -1.5],
    elr: [-0.25, -0.35, -0.15],
    wr: [1.45, 1.2, 1.45],
    alx: [-1.2, -1.45, -1.2],
    ell: [-0.6, -0.8, -0.6],
    lrx: [0.3, 0.4, 0.35],
    llx: [-0.45, -0.35, -0.4],
    kr: [0.35, 0.55, 0.4],
    kl: [0.55, 0.35, 0.45],
  },
  punch: {
    ty: [-0.85, 0.75, 0.9],
    tx: [-0.08, 0.3, 0.34],
    bz: [-0.08, 0.22, 0.2],
    arx: [0.55, -1.65, -1.55],
    arz: [-0.35, 0.1, 0.2],
    elr: [-2.1, 0, -0.15],
    alx: [-1.0, 0.45, 0.6],
    ell: [-1.7, -2.0, -2.0],
    lrx: [0.1, 0.5, 0.5],
    llx: [-0.25, -0.75, -0.75],
    kr: [0.6, 0.3, 0.3],
    kl: [0.6, 0.85, 0.85],
    hx: [0.05, 0.1, 0.05],
  },
  throw: {
    ty: [-0.95, 0.45, 0.85],
    tx: [-0.38, 0.32, 0.55],
    bz: [-0.14, 0.14, 0.2],
    arx: [-3.0, -1.7, -0.4],
    arz: [-0.5, -0.1, 0.45],
    elr: [-1.7, -0.15, -0.1],
    wr: [-0.3, 1.0, 1.4],
    alx: [-1.7, 0.2, 0.7],
    alz: [0.2, 0.4, 0.5],
    lrx: [0.1, 0.4, 0.55],
    llx: [-0.6, -0.7, -0.75],
    kr: [0.75, 0.3, 0.45],
    kl: [0.2, 0.7, 0.85],
    by: [0.03, 0, -0.04],
  },
  cast: {
    tx: [-0.26, 0.26, 0.32],
    ty: [-0.45, 0.2, 0.28],
    bz: [-0.1, 0.13, 0.15],
    arx: [0.35, -1.7, -1.8],
    alx: [-0.5, -1.55, -1.65],
    arz: [-0.95, 0.05, 0.18],
    alz: [0.95, -0.05, -0.18],
    elr: [-1.6, -0.05, -0.2],
    ell: [-1.7, -0.1, -0.25],
    wr: [0.5, 0.4, 0.2],
    hx: [0.12, -0.08, -0.05],
    lrx: [0.25, 0.4, 0.4],
    llx: [-0.3, -0.6, -0.6],
    kr: [0.85, 0.3, 0.3],
    kl: [0.85, 0.65, 0.65],
  },
  slam: {
    arx: [-3.05, -1.25, -0.45],
    alx: [-3.05, -1.25, -0.45],
    arz: [-0.35, 0.05, 0.14],
    alz: [0.35, -0.05, -0.14],
    elr: [-0.85, -0.1, -0.05],
    ell: [-0.85, -0.1, -0.05],
    tx: [-0.42, 0.34, 0.58],
    wr: [-0.3, 0.7, 1.0],
    by: [0.16, -0.03, -0.1],
    bz: [-0.08, 0.16, 0.18],
    hx: [-0.25, 0.08, 0.14],
    lrx: [0.1, 0.1, 0.15],
    llx: [-0.25, -0.95, -1.15],
    kr: [0.2, 0.9, 1.35],
    kl: [0.25, 1.0, 1.4],
  },
  raise: {
    arx: [0.3, -2.95, -3.05],
    alx: [0.3, -2.95, -3.05],
    arz: [-0.7, -0.5, -0.62],
    alz: [0.7, 0.5, 0.62],
    elr: [-1.55, -0.12, -0.05],
    ell: [-1.55, -0.12, -0.05],
    tx: [0.36, -0.24, -0.3],
    by: [-0.04, 0.12, 0.1],
    hx: [0.28, -0.36, -0.42],
    lrx: [-0.5, 0.1, 0.1],
    llx: [-0.75, -0.2, -0.2],
    kr: [1.15, 0.1, 0.1],
    kl: [1.25, 0.2, 0.2],
  },
  spin: {
    spin: [-0.9, 4.4, 12.566],
    ty: [-0.6, 0.3, 0.2],
    arz: [-0.6, -1.55, -1.45],
    alz: [0.6, 1.55, 1.45],
    arx: [0.3, -0.2, -0.2],
    alx: [-0.3, 0.2, 0.2],
    elr: [-1.2, -0.05, -0.1],
    ell: [-1.2, -0.05, -0.1],
    wr: [0, 1.57, 1.57],
    tx: [0.2, 0.12, 0.1],
    lrx: [-0.3, -0.35, -0.3],
    llx: [-0.3, 0.45, 0.3],
    kr: [0.95, 0.45, 0.6],
    kl: [0.95, 0.4, 0.55],
  },
  bow: {
    ty: [-0.6, -0.55, -0.4],
    arx: [-1.55, -1.1, -0.9],
    arz: [-0.35, -0.95, -1.1],
    elr: [-2.0, -1.0, -0.8],
    hy: [0.3, 0.3, 0.25],
    tx: [-0.06, -0.14, -0.08],
    bz: [0, -0.1, -0.08],
    lrx: [0.35, 0.4, 0.38],
    llx: [-0.5, -0.45, -0.45],
    kr: [0.35, 0.45, 0.4],
    kl: [0.55, 0.45, 0.45],
  },
  leap: {
    tx: [0.55, -0.22, 0.45],
    arx: [1.0, -2.6, -0.9],
    alx: [1.0, -2.6, -0.9],
    arz: [-0.3, -0.55, -0.2],
    alz: [0.3, 0.55, 0.2],
    elr: [-0.4, -0.5, -0.2],
    ell: [-0.4, -0.5, -0.2],
    by: [-0.04, 0.05, -0.1],
    kr: [1.5, 1.2, 1.2],
    kl: [1.5, 0.7, 1.0],
    lrx: [-0.9, -0.7, -0.6],
    llx: [-0.9, 0.2, -0.9],
    hx: [0.2, -0.2, 0.1],
  },
  chan: {
    arx: [-1.2, -2.35, -2.45],
    alx: [-1.2, -2.35, -2.45],
    arz: [-0.6, -0.65, -0.7],
    alz: [0.6, 0.65, 0.7],
    elr: [-0.9, -0.3, -0.25],
    ell: [-0.9, -0.3, -0.25],
    hx: [-0.1, -0.35, -0.38],
    tx: [0.15, -0.14, -0.16],
    by: [0, 0.08, 0.1],
    lrx: [0.1, 0.15, 0.15],
    llx: [-0.45, -0.45, -0.45],
    kr: [0.6, 0.35, 0.35],
    kl: [0.6, 0.5, 0.5],
  },
  aimhold: {
    arx: [-1.3, -1.45, -1.4],
    elr: [-0.3, 0, -0.1],
    wr: [1.3, 1.45, 1.4],
    alx: [-1, -1.1, -1.05],
    ell: [-0.5, -0.4, -0.45],
    alz: [-0.2, -0.3, -0.25],
    tx: [0.14, -0.2, -0.08],
    bz: [0.04, -0.14, -0.06],
    lrx: [0.35, 0.45, 0.4],
    llx: [-0.55, -0.4, -0.45],
    kr: [0.55, 0.75, 0.65],
    kl: [0.75, 0.55, 0.65],
  },
};
const MIRROR = { arx: 'alx', alx: 'arx', elr: 'ell', ell: 'elr', arz: 'alz', alz: 'arz', lrx: 'llx', llx: 'lrx', kr: 'kl', kl: 'kr' };
const LEG = { lrx: 1, llx: 1, kr: 1, kl: 1 };
const ARM = { arx: 1, alx: 1, arz: 1, alz: 1, elr: 1, ell: 1, wr: 1 };
