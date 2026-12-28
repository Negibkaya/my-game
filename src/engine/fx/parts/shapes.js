import * as THREE from 'three';
import { col as C, waveMat, columnMat, ribbonMesh, fillRibbon, jagged, decalTex, T } from '../primitives.js';
import { R, TAU, G, glow, UP, v1, v2, range, PI, V, vA, THEME, slashMat, arcGeo } from '../fx-assets.js';

/** Геометрические эффекты: волны, кольца, молнии, лучи, дуги. Подмешивается в FX.prototype. */
export const shapesMethods = {
  // ---------- декали и волны ----------
  decal(x, z, r, map, c, d = 2, o = {}) {
    const m = new THREE.Mesh(
      G.quad,
      new THREE.MeshBasicMaterial({
        map,
        color: C(c, Math.min(1.1, o.k ?? 1)),
        transparent: true,
        depthWrite: false,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    m.position.set(x, o.y ?? 0.07 + R() * 0.02, z);
    m.rotation.y = o.rot ?? R() * TAU;
    m.renderOrder = 1;
    return this.tw(m, d, (k, q, dt) => {
      const inK = Math.min(1, (k * d) / (o.in ?? 0.07)),
        e = o.grow ? 0.55 + 0.45 * (1 - (1 - inK) ** 3) : 1;
      m.scale.set(r * e, 1, r * e);
      m.material.opacity = (o.a ?? 1) * inK * Math.min(1, (1 - k) / (o.fade ?? 0.45));
      if (o.spin) m.rotation.y += o.spin * (dt || 0);
    });
  },
  wave(x, z, r, c, d = 0.45, y = 0.14) {
    const m = new THREE.Mesh(G.quad, waveMat(c));
    m.position.set(x, y, z);
    m.scale.set(r * 1.12, 1, r * 1.12);
    m.renderOrder = 3;
    this.tw(m, d, k => {
      m.material.uniforms.k.value = k;
    });
  },
  ring(x, z, r, c, d = 0.4, from = 0.2, y = 0.12) {
    // рваная энергетическая кромка вместо сплошного плоского бублика
    const m = new THREE.Mesh(G.quad, waveMat(c));
    m.position.set(x, y, z);
    m.scale.set(r * 1.1, 1, r * 1.1);
    m.rotation.y = R() * TAU;
    m.renderOrder = 3;
    this.tw(m, d, k => {
      m.material.uniforms.k.value = from * 0.5 + k * (1 - from * 0.5);
    });
  },
  pillar(x, z, r, c, d = 0.4, h = 7) {
    const g = new THREE.Group(),
      m = new THREE.Mesh(G.column, columnMat(c)),
      core = new THREE.Mesh(G.cyl, glow(c, 2.2, 0.9, true));
    g.add(m, core);
    g.position.set(x, h / 2, z);
    this.tw(g, d, k => {
      const s = r * (1 - k) ** 0.5;
      m.scale.set(s, h, s);
      core.scale.set(s * 0.25 * (1 - k), h, s * 0.25 * (1 - k));
      m.material.uniforms.t.value += 0.016;
      m.material.uniforms.o.value = 1 - k * k;
      core.material.opacity = 1 - k;
    });
  },
  seg(g, a, b, w, mat) {
    const m = new THREE.Mesh(G.cyl, mat);
    v1.copy(b).sub(a);
    const l = v1.length();
    m.position.copy(a).addScaledVector(v1, 0.5);
    m.quaternion.setFromUnitVectors(UP, v1.normalize());
    m.scale.set(w, l * 1.04, w);
    g.add(m);
    return m;
  },
  // ---------- молния / цепь ----------
  arc(a, b, c, w = 0.1, d = 0.2, o = {}) {
    if (!this.cam) return;
    const g = new THREE.Group(),
      depth = o.depth ?? (a.distanceTo(b) > 4 ? 5 : 3),
      n = 2 ** depth + 1;
    const main = ribbonMesh(n, c, 1.6, { core: 1 }),
      halo = ribbonMesh(n, c, 0.6, { core: 0 }),
      br = range(o.branch ?? 2).map(() => ribbonMesh(9, c, 1.4));
    g.add(halo, main, ...br);
    const amp = Math.min(2, a.distanceTo(b) * (o.amp ?? 0.2));
    let next = 0;
    this.tw(g, d, (k, q, dt) => {
      if ((next -= dt || 0) <= 0) {
        next = 0.045;
        const pts = jagged(a, b, amp, depth);
        fillRibbon(
          main.geometry,
          pts,
          this.cam,
          t => w * (1 - t * 0.35),
          () => 1,
        );
        fillRibbon(
          halo.geometry,
          pts,
          this.cam,
          () => w * 3.6,
          () => 0.45,
        );
        for (const m of br) {
          const i = 1 + ((R() * (pts.length - 2)) | 0),
            from = pts[i],
            to = from.clone().add(v2.set(R() - 0.5, -R() * 0.7, R() - 0.5).multiplyScalar(amp * 2.2));
          fillRibbon(
            m.geometry,
            jagged(from, to, amp * 0.5, 3),
            this.cam,
            t => w * 0.55 * (1 - t),
            t => 1 - t,
          );
        }
      }
      const f = ((k * 9) % 1 > 0.3 || k < 0.25 ? 1 : 0.35) * (1 - k * k);
      for (const m of g.children) m.material.uniforms.o.value = f;
    });
  },
  chain(a, b, d = 0.35) {
    const g = new THREE.Group(),
      mat = new THREE.MeshToonMaterial({ color: '#aab6ca', transparent: true });
    const n = Math.max(2, (a.distanceTo(b) / 0.24) | 0);
    v1.copy(b).sub(a).normalize();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(G.link, mat);
      m.position.lerpVectors(a, b, (i + 0.5) / n);
      m.lookAt(b);
      m.rotateZ(i % 2 ? PI / 2 : 0);
      g.add(m);
    }
    this.tw(g, d, k => {
      mat.opacity = 1 - k * k;
    });
  },
  bolt(x1, y1, z1, x2, y2, z2, c, w = 0.1, d = 0.24) {
    const a = V(x1, y1, z1),
      b = V(x2, y2, z2);
    if (c === '#aab6ca') return this.chain(a, b, d);
    this.arc(a, b, c, w * 1.15, d, { branch: w > 0.08 ? 4 : 2, amp: 0.16 });
    this.flash(x2, y2, z2, c, 0.9, 0.14);
    this.sparks(x2, y2, z2, c, 6, { sp: 6 });
  },
  beam(x1, z1, x2, z2, c, w = 0.2, d = 0.3) {
    const A = V(x1, 0.95, z1),
      B = V(x2, 0.95, z2),
      g = new THREE.Group();
    if (c === '#ff8fa8') {
      // язык лягушки
      const mat = new THREE.MeshToonMaterial({ color: '#ff7f9c', emissive: '#7a1830' }),
        body = new THREE.Mesh(G.cyl, mat),
        tip = new THREE.Mesh(G.sph, mat);
      g.add(body, tip);
      this.tw(g, d + 0.1, k => {
        const e = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65,
          tipP = vA.lerpVectors(A, B, Math.max(0.02, e));
        tipP.y += Math.sin(e * PI) * 0.25;
        v1.subVectors(tipP, A);
        const l = v1.length();
        body.position.copy(A).addScaledVector(v1, 0.5);
        body.quaternion.setFromUnitVectors(UP, v1.normalize());
        body.scale.set(w * 0.65, l, w * 0.65);
        tip.position.copy(tipP);
        tip.scale.set(w * 1.5, w * 1.1, w * 1.5);
      });
      this.themed('kvaks', x2, 0.9, z2, 10, { sp: 3 });
      return;
    }
    const core = this.seg(g, A, B, w * 0.5, glow('#ffffff', 2.4, 1, true)),
      mid = this.seg(g, A, B, w, glow(c, 1.8, 0.9, true)),
      out = this.seg(g, A, B, w * 2.6, glow(c, 1, 0.25, true));
    const rings = range(5).map(i => {
      const r = new THREE.Mesh(G.tor, glow(c, 1.8, 1, true));
      r.position.lerpVectors(A, B, i / 5);
      r.quaternion.copy(mid.quaternion);
      g.add(r);
      return r;
    });
    this.tw(g, d, k => {
      const s = (1 - k) * (1 + Math.sin(k * 60) * 0.15);
      core.scale.x = core.scale.z = w * 0.5 * s;
      mid.scale.x = mid.scale.z = w * s;
      out.scale.x = out.scale.z = w * 2.6 * s;
      rings.forEach((r, i) => {
        r.position.lerpVectors(A, B, ((i + k * 2) / 5) % 1);
        r.scale.setScalar(w * (1.6 + k * 3));
        r.material.opacity = 1 - k;
      });
    });
    for (let i = 0; i < 18; i++) {
      const k = R();
      this.sparks(x1 + (x2 - x1) * k, 0.95, z1 + (z2 - z1) * k, c, 1, { sp: 4 });
    }
    this.flash(x1, 0.95, z1, c, 1.8);
    this.flash(x2, 0.95, z2, c, 2.2, 0.22);
    this.decal(x2, z2, 0.8, decalTex('scorch'), '#1a0a08', 2);
    this.light(x1, 1.5, z1, c, 24);
  },
  // ---------- ближний бой ----------
  slash(u, f, r, arc, c) {
    const hero = u.hero,
      g = new THREE.Group(),
      th = THEME[hero],
      cc = hero === 'kitsu' ? '#ff6a1a' : c;
    const a = new THREE.Mesh(arcGeo(f, arc, r * 0.22, r), slashMat(cc)),
      b = new THREE.Mesh(arcGeo(f, arc, r * 0.72, r * 1.05), slashMat(hero === 'mortis' ? '#e2ffe8' : th?.c2 || '#ffffff'));
    a.userData.geo = b.userData.geo = 1;
    b.position.y = 0.18;
    a.renderOrder = b.renderOrder = 4;
    g.add(a, b);
    g.position.set(u.x, 0.85, u.z);
    let done = 0;
    this.tw(g, hero === 'mortis' ? 0.42 : 0.32, k => {
      a.material.uniforms.k.value = k;
      b.material.uniforms.k.value = Math.max(0, k - 0.04);
      g.position.set(u.x, 0.8 + (u.y || 0), u.z);
      const head = Math.min(1, k * 3);
      while (done < head * 9) {
        const t = done++ / 9,
          an = f + arc / 2 - arc * t,
          px = u.x + Math.sin(an) * r * 0.85,
          pz = u.z + Math.cos(an) * r * 0.85;
        this.themed(hero, px, 0.8 + (u.y || 0), pz, 2, { sp: 1.6, l: 0.45, dx: Math.cos(an) * -2, dz: Math.sin(an) * 2 });
        if (hero === 'bazalt' && done % 3 === 0) this.dust(px, pz, 3);
      }
    });
    const fx = u.x + Math.sin(f) * r * 0.75,
      fz = u.z + Math.cos(f) * r * 0.75;
    if (hero === 'bazalt') {
      this.decal(fx, fz, 1.1, decalTex('crack'), '#2a1a12', 1.6);
      this.rocks.add(fx, 0.1, fz, '#8a8490', { sp: 2 });
      this.rocks.add(fx, 0.1, fz, '#6f7480', { sp: 3 });
      this.wave(fx, fz, 1.2, '#ffab4d', 0.3);
    }
    if (hero === 'kvaks') {
      this.wave(fx, fz, 1.1, '#7fd8c8', 0.35);
      this.spray(fx, 0.5, fz, 12, { c: '#aef0e0', tex: T.dot, sz: 0.2, sp: 3, up: 3.5, g: 14, l: 0.55 });
    }
    if (arc > 5)
      for (let i = 0; i < 10; i++) {
        const an = (i / 10) * TAU;
        this.p(u.x + Math.sin(an) * 0.6, 0.85, u.z + Math.cos(an) * 0.6, {
          c: th?.c2,
          tex: T.shard,
          sz: 0.7,
          l: 0.28,
          vx: Math.sin(an) * 9,
          vz: Math.cos(an) * 9,
          dr: 4,
          stretch: 0.12,
        });
      }
  },
};
