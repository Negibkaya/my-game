// Риг героя: суставы, вторичная анимация (пружинные цепочки плащей/волос/хвостов), крылья, моргание, squash&stretch.
import * as THREE from 'three';
import { bake, inst, makeMats } from '../kit/model-kit.js';
import { SPEC } from '../heroes/index.js';
import { Hold } from './hold.js';
import { Life } from './life.js';

const PI = Math.PI;
const outCubic = k => 1 - (1 - k) ** 3;
const outBack = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const smooth = k => k * k * (3 - 2 * k);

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
  constructor(id) {
    const b = baked(id),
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
      const leg = (i, side) => {
        const a = pivot(this.root, side * hx, hip - 0.02, 0, inst(b.thigh[i], M));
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
    };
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
  }
  // st: {face, speed, act:{n,t,w,d,alt}, stun, fall, air, dash, frozen, dead, win, lift, hurt}
  pose(dt, st = {}) {
    const J = this.J,
      R = this.spec.rest || {};
    this.t += dt;
    const t = this.t;
    if (st.frozen) return;
    const sp = st.speed || 0;
    this.run += ((sp > 0.4 ? 1 : 0) - this.run) * Math.min(1, dt * 10);
    const run = this.run,
      big = this.spec.big;
    this.ph += dt * (big ? 9.5 : 12) * Math.min(1.5, sp / 5.5);
    const P = {
      tx: 0,
      ty: 0,
      tz: 0,
      hx: 0,
      hy: Math.sin(t * 0.7) * 0.13 * (1 - run),
      hz: Math.sin(t * 0.43) * 0.04 * (1 - run),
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
    };
    for (const k in R) P[k] += R[k];
    const br = Math.sin(t * 2.1),
      sw = Math.sin(this.ph),
      am = big ? 0.58 : 0.85,
      idle = 1 - run;
    // дыхание и перенос веса
    P.by += br * 0.012 + run * Math.abs(Math.cos(this.ph)) * (big ? 0.06 : 0.09);
    P.arx += br * 0.045;
    P.alx -= br * 0.045;
    P.arz -= br * 0.03;
    P.alz += br * 0.03;
    P.hx += br * 0.03;
    P.tz += Math.sin(t * 0.9) * 0.028 * idle;
    P.ty += Math.sin(t * 0.6) * 0.05 * idle;
    P.lrx = -sw * am * run;
    P.llx = sw * am * run;
    P.kr = Math.max(0, Math.sin(this.ph - 1.3)) * 1.35 * run;
    P.kl = Math.max(0, -Math.sin(this.ph - 1.3)) * 1.35 * run;
    P.arx += sw * 0.62 * run;
    P.alx -= sw * 0.62 * run;
    P.elr -= 0.25 * run;
    P.tx += 0.22 * run;
    P.ty += sw * 0.17 * run;
    P.tz += (big ? 0.1 : 0.045) * sw * run;
    P.hx -= 0.12 * run;
    if (this.spec.kind === 'float') {
      P.by += Math.sin(t * 2.3) * 0.07;
      P.tx += run * 0.25;
    }
    // наклон в поворот
    const face = st.face ?? 0;
    if (this.lastFace != null && dt > 0) {
      let d = face - this.lastFace;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.turn += (Math.max(-9, Math.min(9, d / dt)) - this.turn) * Math.min(1, dt * 8);
    }
    this.lastFace = face;
    P.rz -= this.turn * 0.022 * run;
    const a = st.act;
    let fast = 16;
    if (a && ACTS[a.n]) {
      const A = ACTS[a.n],
        k = a.w > 0 ? outCubic(Math.min(1, a.t / a.w)) : 1,
        s = a.t < a.w ? 0 : Math.min(1, (a.t - a.w) / Math.max(0.01, a.d - a.w));
      const hit = s <= 0 ? 0 : outBack(Math.min(1, s / 0.3)),
        rec = s < 0.55 ? 0 : (s - 0.55) / 0.45,
        sm = smooth(rec),
        alt = a.alt ? -1 : 1;
      for (const j in A) {
        const [w, h] = A[j];
        let key = j;
        if (alt < 0 && a.n === 'punch') key = { arx: 'alx', alx: 'arx', elr: 'ell', ell: 'elr', arz: 'alz' }[j] || j;
        let val = (w * k * (1 - hit) + h * hit) * (1 - sm);
        if (alt < 0 && (j === 'ty' || j === 'arz')) val = -val;
        if (key === 'spin') P.spin = s > 0 ? h * Math.min(1, s * 1.35) : w * k;
        else P[key] = P[key] * (j[0] === 'a' || j[0] === 'e' ? sm : 1) + val;
      }
      fast = 30;
    }
    if (st.dash) {
      P.tx += 0.55;
      P.arx = 0.9;
      P.alx = 0.9;
      P.elr = -0.3;
      P.ell = -0.3;
      P.lrx = -0.7;
      P.llx = 0.8;
      P.kr = 0.9;
      P.kl = 0.3;
    }
    if (st.stun) {
      P.hz = Math.sin(t * 9) * 0.3;
      P.hx = 0.3;
      P.tx = 0.22;
      P.tz = Math.sin(t * 4.5) * 0.1;
      P.arx = P.alx = 0.1;
      P.elr = P.ell = -0.2;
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
      P.rx = -1.5;
      P.arx = P.alx = -1.2;
      P.arz = -0.9;
      P.alz = 0.9;
      P.by = -this.hipY * 0.55 * Math.min(1, this.deadT * 4);
      fast = 10;
    }
    // отдача от урона
    if (st.hurt && !this.wasHurt) {
      this.hurt = 1;
      this.sqv -= 1.4;
    }
    this.wasHurt = !!st.hurt;
    this.hurt = Math.max(0, this.hurt - dt * 5);
    P.tx -= this.hurt * 0.3;
    P.hx -= this.hurt * 0.25;
    P.arz -= this.hurt * 0.35;
    P.alz += this.hurt * 0.35;
    this.life.update(this, P, st, dt);
    const f = 1 - Math.exp(-dt * fast);
    for (const k in P)
      if (k === 'spin' && (P.spin === 0 || Math.abs(P.spin - J.spin) > 4)) J.spin = P.spin;
      else J[k] += (P[k] - J[k]) * f;
    // squash & stretch
    if (this.wasAir && !st.air) this.sqv -= 3.2;
    if (!this.wasAir && st.air) this.sqv += 2.4;
    this.wasAir = !!st.air;
    const step = Math.min(dt, 0.033);
    this.sqv += (-this.sq * 210 - this.sqv * 14) * step;
    this.sq += this.sqv * step;
    this.apply(st, dt);
    this.hold?.update(dt, st);
  }
  apply(st, dt) {
    const J = this.J,
      t = this.t,
      sc = this.scale,
      sq = Math.max(-0.25, Math.min(0.25, this.sq));
    this.root.rotation.set(J.rx, (st.face ?? 0) + J.spin, J.rz, 'YXZ');
    this.root.scale.set(sc * (1 - sq * 0.55), sc * (1 + sq), sc * (1 - sq * 0.55));
    this.body.position.y = this.hipY + J.by;
    this.body.rotation.set(J.tx, J.ty, J.tz);
    this.head.rotation.set(J.hx - J.tx * 0.7, J.hy - J.ty * 0.6, J.hz);
    this.armR.rotation.set(J.arx, J.ary, J.arz);
    this.elR.rotation.set(J.elr, 0, 0);
    this.handR.rotation.set(J.wr, 0, 0);
    this.armL.rotation.set(J.alx, J.aly, J.alz);
    this.elL.rotation.set(J.ell, 0, 0);
    this.handL.rotation.set(J.wl, 0, 0);
    if (this.legR) {
      this.legR.rotation.x = J.lrx;
      this.legL.rotation.x = J.llx;
      this.knR.rotation.x = J.kr;
      this.knL.rotation.x = J.kl;
      this.legR.position.y = this.legL.position.y = this.hipY - 0.02 + J.by * 0.6;
    }
    if (this.legs)
      for (const p of this.legs) {
        const w = this.ph * 1.2 + p.userData.ph;
        p.rotation.x = -Math.max(0, Math.sin(w)) * 0.42 * this.run;
        p.rotation.y = Math.cos(w) * 0.3 * this.run;
        if (st.fall) p.rotation.x = Math.sin(t * 20 + p.userData.ph) * 0.5;
        else if (!this.run) p.rotation.x = -Math.max(0, Math.sin(t * 1.7 + p.userData.ph * 1.7) - 0.9) * 2;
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

// Позы действий: сустав: [замах, удар]
const ACTS = {
  slash: {
    ty: [1.15, -1.15],
    arx: [-1.8, -1.2],
    arz: [-1.3, 0.75],
    elr: [-0.7, -0.1],
    wr: [-0.2, 1.3],
    tx: [-0.08, 0.3],
    lrx: [0.2, -0.5],
    llx: [-0.3, 0.5],
    alx: [-0.4, 0.8],
    alz: [0.3, 0.6],
    by: [0.04, -0.08],
  },
  thrust: {
    ty: [0.75, -0.65],
    arx: [0.7, -1.6],
    elr: [-1.7, 0],
    wr: [1, 1.5],
    tx: [-0.12, 0.34],
    alx: [-0.9, 0.5],
    lrx: [0.3, -0.65],
    llx: [-0.3, 0.55],
    by: [0.02, -0.07],
  },
  shoot: {
    ty: [0.55, -0.35],
    arx: [-1, -1.55],
    elr: [-1.4, 0],
    wr: [1.4, 1.5],
    alx: [-0.9, -0.2],
    ell: [-0.8, -0.4],
    tx: [-0.14, 0.15],
    by: [-0.02, 0],
  },
  punch: {
    ty: [1, -1],
    arx: [0.6, -1.65],
    elr: [-2, 0],
    alx: [-0.9, 0.25],
    ell: [-1.6, -1.8],
    tx: [-0.05, 0.34],
    lrx: [0.3, -0.65],
    llx: [-0.4, 0.55],
    by: [-0.03, -0.06],
  },
  throw: {
    ty: [0.95, -0.8],
    arx: [-3, -0.9],
    arz: [-0.4, 0.25],
    elr: [-1.4, -0.05],
    wr: [0, 1.1],
    alx: [-1.2, 0.5],
    tx: [-0.32, 0.46],
    lrx: [0.3, -0.55],
    llx: [-0.3, 0.45],
    by: [0.06, -0.08],
  },
  cast: {
    arx: [-0.6, -1.7],
    alx: [-0.6, -1.7],
    arz: [-0.75, 0.12],
    alz: [0.75, -0.12],
    elr: [-1.7, 0],
    ell: [-1.7, 0],
    tx: [-0.24, 0.28],
    wr: [0.5, 0.4],
    by: [-0.09, 0.06],
  },
  slam: {
    arx: [-3.05, -0.6],
    alx: [-3.05, -0.6],
    arz: [-0.25, 0.12],
    alz: [0.25, -0.12],
    elr: [-0.55, 0],
    ell: [-0.55, 0],
    tx: [-0.4, 0.85],
    wr: [0, 0.9],
    by: [0.16, -0.17],
    hx: [-0.3, 0.22],
    kr: [0, 0.5],
    kl: [0, 0.5],
  },
  raise: {
    arx: [-0.3, -2.85],
    alx: [-0.3, -2.85],
    arz: [-0.55, -0.48],
    alz: [0.55, 0.48],
    elr: [-1.45, -0.12],
    ell: [-1.45, -0.12],
    tx: [0.3, -0.2],
    by: [-0.14, 0.13],
    hx: [0.24, -0.34],
    kr: [0.45, 0],
    kl: [0.45, 0],
  },
  spin: {
    spin: [-0.7, 12.566],
    arz: [-0.6, -1.55],
    alz: [0.6, 1.55],
    arx: [0, 0],
    alx: [0, 0],
    elr: [-1, 0],
    ell: [-1, 0],
    wr: [0, 1.57],
    by: [-0.1, 0.08],
  },
  bow: { ty: [-0.36, -0.36], arx: [-1.5, -1], arz: [-0.3, -0.8], elr: [-1.9, -0.9], hy: [0.3, 0.3], tx: [-0.04, 0.03] },
  leap: {
    tx: [0.55, -0.12],
    arx: [0.9, -2.25],
    alx: [0.9, -2.25],
    arz: [-0.3, -0.55],
    alz: [0.3, 0.55],
    elr: [-0.4, -0.4],
    ell: [-0.4, -0.4],
    by: [-0.22, 0.06],
    kr: [1.1, 0.45],
    kl: [1.1, 0.45],
    lrx: [-0.7, -0.3],
    llx: [-0.7, -0.3],
  },
  chan: {
    arx: [-1.6, -2.4],
    alx: [-1.6, -2.4],
    arz: [-0.4, -0.6],
    alz: [0.4, 0.6],
    elr: [-0.5, -0.3],
    ell: [-0.5, -0.3],
    hx: [-0.2, -0.35],
    tx: [0, -0.12],
    by: [0.05, 0.1],
  },
  aimhold: {
    arx: [-1.3, -1.45],
    elr: [-0.3, 0],
    wr: [1.3, 1.45],
    alx: [-1, -1.1],
    ell: [-0.5, -0.4],
    alz: [-0.2, -0.3],
    tx: [0.12, -0.14],
  },
};
