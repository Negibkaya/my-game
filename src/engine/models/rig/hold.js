// Хват оружия: у оружия свои ключевые позы (относительно торса), а руки дотягиваются до рукоятей двухзвенной ИК.
// Поэтому кисти всегда лежат на рукояти — в покое, на бегу и во время ударов.
import * as THREE from 'three';
import { bake, inst, cyl } from '../kit/model-kit.js';
import { timeline } from '../anim/timeline.js';

const V = () => new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0),
  UP = new THREE.Vector3(0, 1, 0),
  FWD = new THREE.Vector3(0, 0, 1);
const S = V(),
  T = V(),
  D = V(),
  N = V(),
  E = V(),
  X = V(),
  Y = V(),
  Z = V();
const M4 = new THREE.Matrix4(),
  QU = new THREE.Quaternion(),
  QF = new THREE.Quaternion();
const stringCache = {};

// ориентация кости: -Y вдоль dir, локальная X остаётся «вбок», чтобы наплечники не проворачивались
function aim(q, dir) {
  Y.copy(dir).negate().normalize();
  X.set(1, 0, 0).addScaledVector(Y, -Y.x);
  if (X.lengthSq() < 0.04) X.set(0, 0, 1).addScaledVector(Y, -Y.z);
  X.normalize();
  Z.crossVectors(X, Y);
  return q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
}

export class Hold {
  constructor(rig, baked, mats, pivot) {
    const s = rig.spec,
      h = (this.h = s.hold);
    this.rig = rig;
    this.weapon = pivot(rig.body, h.idle[0], h.idle[1], h.idle[2], inst(baked.weapon, mats));
    this.weapon.rotation.order = 'YXZ';
    this.weapon.scale.setScalar(s.weaponScale || 1);
    this.cur = [...h.idle];
    this.goal = [...h.idle];
    this.base = [...h.idle];
    if (s.string) {
      const key = rig.id;
      stringCache[key] ??= bake([cyl(s.string.color, [0, 0, 0], [0, 1, 0], 0.006, 0.006, { g: 1.4, seg: 4 })]);
      this.strings = [s.string.top, s.string.bottom].map(end => {
        const g = inst(stringCache[key], mats, false);
        this.weapon.add(g);
        return { g, end: new THREE.Vector3(...end) };
      });
      this.rest = new THREE.Vector3(0, 0, s.string.top[2]);
      this.nockP = this.rest.clone();
      if (baked.nock) {
        this.nock = inst(baked.nock, mats, false);
        this.weapon.add(this.nock);
      }
    }
  }
  // целевая поза для текущего состояния
  target(st) {
    const h = this.h,
      a = st.act,
      run = this.rig.run,
      out = this.goal,
      base = this.base;
    // стойка ↔ бег
    for (let i = 0; i < 8; i++) base[i] = h.idle[i] + ((h.run || h.idle)[i] - h.idle[i]) * run;
    this.draw = 0;
    this.phase = null;
    const fixed = p => {
      for (let i = 0; i < 8; i++) out[i] = p[i];
      return out;
    };
    if (st.dead) return fixed([h.idle[0] - 0.05, h.idle[1] - 0.08, h.idle[2], 0.6, h.idle[4], h.idle[5], 1, 0]);
    if (st.fall || st.lift) return fixed(h.fall || [-0.52, 0.5, 0.1, -1.3, -0.4, 0.2, 1, 0]);
    if (st.win) return fixed(h.win || [-0.5, 0.64 + Math.abs(Math.sin(this.rig.t * 5)) * 0.06, 0.16, -1.5, 0, 0, 1, 0]);
    const A = a && h.acts[this.rig.actKey ?? a.n];
    if (!A) {
      // общие действия без своих ключей: вращение — оружие вытянуто в сторону
      if (a && a.n === 'spin') return fixed([-0.56, 0.32, 0.14, 0.05, -1.5, -1.5, 1, 0]);
      return fixed(base);
    }
    const W = timeline(a),
      [p0, p1] = A,
      p2 = A[2];
    this.phase = W.phase;
    for (let i = 0; i < 8; i++) {
      const c = p2 ? p2[i] : p1[i] + (p1[i] - p0[i]) * (i < 6 ? 0.14 : 0);
      out[i] = base[i] * W.i + p0[i] * W.a + p1[i] * W.b + c * W.c;
    }
    // дуга удара: рука не должна срезать путь сквозь торс и голову
    const bow = W.phase === 'strike' || W.phase === 'follow' ? Math.sin(W.k * Math.PI) : 0;
    out[2] += bow * 0.07;
    if (a.n === 'bow') this.draw = W.phase === 'windup' || W.phase === 'strike' ? Math.min(1, a.t / Math.max(0.01, a.w)) : 0;
    return out;
  }
  update(dt, st) {
    const rig = this.rig,
      goal = this.target(st),
      c = this.cur;
    // во время удара следуем кривой почти без инерции, иначе смягчаем переходы
    const f = 1 - Math.exp(-dt * (this.phase ? (this.phase === 'windup' || this.phase === 'recover' ? 26 : 70) : 13));
    for (let i = 0; i < 8; i++) c[i] += (goal[i] - c[i]) * f;
    // покачивание в такт шагам и дыханию
    const run = rig.run,
      bob = Math.cos(rig.ph * 2) * 0.026 * run + Math.sin(rig.t * 2.1) * 0.01 * (1 - run);
    const w = this.weapon;
    const lz = rig.J.bz;
    w.position.set(c[0], c[1] + bob, c[2] + Math.sin(rig.ph) * 0.06 * run + lz * 0.15);
    w.rotation.set(c[3] + Math.sin(rig.ph * 2) * 0.05 * run + Math.sin(rig.t * 2.1 + 0.6) * 0.018, c[4] + Math.sin(rig.ph) * 0.09 * run, c[5]);
    if (this.strings) this.updateString(st);
    w.updateMatrix();
    const sp = rig.spec,
      al = sp.al || 0.29,
      fl = sp.fl || 0.3;
    const clamp = v => Math.max(0, Math.min(1, v));
    if (this.h.R) this.reach(rig.armR, rig.elR, rig.handR, this.grip(this.h.R, this.draw), clamp(c[6]), -1, al, fl);
    else this.restore(rig.elR, rig.handR, al, fl);
    if (this.h.L && c[7] > 0.01) this.reach(rig.armL, rig.elL, rig.handL, this.grip(this.h.L), clamp(c[7]), 1, al, fl);
    else this.restore(rig.elL, rig.handL, al, fl);
    // правая рука тянет тетиву: у лука нет постоянной точки хвата
    if (!this.h.R && this.strings && c[6] > 0.01)
      this.reach(rig.armR, rig.elR, rig.handR, T.copy(this.nockP).applyMatrix4(w.matrix), clamp(c[6]), -1, al, fl);
  }
  grip(p) {
    return T.set(p[0], p[1], p[2]).applyMatrix4(this.weapon.matrix);
  }
  restore(elbow, hand, al, fl) {
    elbow.position.y = -al;
    hand.position.y = -fl;
  }
  updateString(st) {
    const pull = this.draw > 0 ? Math.max(this.draw, 0.05) : 0;
    this.nockP.set(0, 0, this.rest.z - 0.17 * pull);
    for (const { g, end } of this.strings) {
      D.subVectors(this.nockP, end);
      const len = D.length();
      g.position.copy(end);
      g.quaternion.setFromUnitVectors(UP, D.divideScalar(len));
      g.scale.set(1, len, 1);
    }
    if (this.nock) {
      this.nock.visible = pull > 0;
      this.nock.position.copy(this.nockP);
    }
  }
  // двухзвенная ИК в пространстве торса; weight плавно смешивает с обычной анимацией руки
  reach(arm, elbow, hand, target, weight, side, al, fl) {
    S.copy(arm.position);
    D.subVectors(target, S);
    const dist = D.length() || 0.001,
      stretch = Math.max(1, Math.min(1.22, dist / ((al + fl) * 0.97)));
    const a = al * stretch,
      b = fl * stretch,
      d = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.002, dist));
    D.divideScalar(dist);
    N.set(side * 0.9, -0.55, -0.45)
      .addScaledVector(D, -N.dot(D))
      .normalize(); // локоть — наружу и назад
    const cos = (a * a + d * d - b * b) / (2 * a * d),
      sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    E.copy(S)
      .addScaledVector(D, a * cos)
      .addScaledVector(N, a * sin);
    aim(QU, X.subVectors(E, S).clone());
    T.copy(S).addScaledVector(D, d);
    aim(QF, X.subVectors(T, E).clone());
    QF.premultiply(QU.clone().invert());
    arm.quaternion.slerp(QU, weight);
    elbow.quaternion.slerp(QF, weight);
    hand.quaternion.slerp(QU.identity(), weight);
    elbow.position.y = -(al + (a - al) * weight);
    hand.position.y = -(fl + (b - fl) * weight);
  }
  // точка на оружии в мировых координатах (для эффектов)
  point(z, out) {
    this.weapon.updateWorldMatrix(true, false);
    return out.set(0, 0, z).applyMatrix4(this.weapon.matrixWorld);
  }
}
