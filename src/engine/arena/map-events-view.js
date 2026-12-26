// Картинка случайных ивентов: падающие метеоры и сосульки, корни, смерчи, ветер, снег, дождь и туман.
// Только читает world — на симуляцию не влияет, поэтому тут можно Math.random.
import * as THREE from 'three';

const R = () => Math.random() - 0.5;

function twisterMesh() {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const r = 0.45 + i * 0.22,
      m = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.18, r * 0.82, 0.55, 14, 1, true, i, 4.9),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(i % 2 ? '#ff5a14' : '#ffb02e'),
          transparent: true,
          opacity: 0.62 - i * 0.045,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
    m.position.y = 0.3 + i * 0.48;
    g.add(m);
  }
  return g;
}

function strikeMesh(kind) {
  if (kind === 'meteor') {
    const g = new THREE.Group(),
      rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), new THREE.MeshToonMaterial({ color: '#4a2a24', emissive: '#a83408' })),
      tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 2.8, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
    tail.position.y = 1.7;
    g.add(rock, tail);
    return g;
  }
  if (kind === 'icicle') {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.9, 6), new THREE.MeshToonMaterial({ color: '#d8f6ff', emissive: '#2a7aa8' }));
    m.rotation.x = Math.PI;
    return m;
  }
  if (kind === 'root') {
    const g = new THREE.Group(),
      mat = new THREE.MeshToonMaterial({ color: '#6b4a2a', emissive: '#1c3008' });
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.2 + (i % 3) * 0.3, 5), mat),
        a = i * 2.4,
        d = 0.25 + (i % 4) * 0.25;
      c.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      c.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      g.add(c);
    }
    return g;
  }
  return new THREE.Group(); // молния рисуется только в момент удара
}

function disposeTree(o) {
  o.removeFromParent();
  o.traverse(m => {
    m.geometry?.dispose();
    m.material?.dispose();
  });
}

export class MapEventsView {
  constructor(world, scene, fx) {
    this.w = world;
    this.scene = scene;
    this.fx = fx;
    this.g = new THREE.Group();
    scene.add(this.g);
    this.strikes = new Map();
    this.twisters = new Map();
    this.roots = [];
    this.fogNear = scene.fog.near;
    this.fogFar = scene.fog.far;
    this.fog = 0;
    this.acc = 0;
    this.t = 0;
  }

  update(dt) {
    const { w, fx } = this;
    this.t += dt;
    const on = w.ev?.state === 'on' ? w.ev.id : null;

    // предупреждённые удары: тело летит вниз / вылезает из земли
    const live = new Set(w.strikes);
    for (const s of w.strikes) {
      let m = this.strikes.get(s);
      if (!m) {
        m = strikeMesh(s.kind);
        this.strikes.set(s, m);
        this.g.add(m);
      }
      const k = Math.min(1, Math.max(0, 1 - s.t / s.delay));
      if (s.kind === 'root') {
        m.position.set(s.x, -0.9 + k * k * 0.35, s.z);
        if (Math.random() < dt * 14) fx.burst(s.x + R() * 2, 0.1, s.z + R() * 2, '#9be05a', 1, { sp: 0.6, up: 2, l: 0.5 });
      } else {
        m.position.set(s.x + (s.kind === 'meteor' ? (1 - k) * 3 : 0), 0.4 + (1 - k * k) * 15, s.z);
        if (s.kind === 'meteor') {
          m.children[0].rotation.x += dt * 5;
          m.rotation.z = -0.2;
        }
      }
    }
    for (const [s, m] of this.strikes) {
      if (live.has(s)) continue;
      this.strikes.delete(s);
      if (s.kind === 'root' && s.t <= 0) {
        m.position.y = 0.45;
        this.roots.push({ m, t: 1.1 });
      } else disposeTree(m);
    }
    for (let i = this.roots.length; i--;) {
      const r = this.roots[i];
      r.t -= dt;
      if (r.t < 0.35) r.m.position.y -= dt * 4;
      if (r.t <= 0) {
        disposeTree(r.m);
        this.roots.splice(i, 1);
      }
    }

    // смерчи
    const tw = new Set(w.twisters);
    for (const s of w.twisters) {
      let m = this.twisters.get(s);
      if (!m) {
        m = twisterMesh();
        this.twisters.set(s, m);
        this.g.add(m);
      }
      m.position.set(s.x, 0, s.z);
      m.children.forEach((c, i) => {
        c.rotation.y += dt * (11 - i);
        c.position.x = Math.sin(this.t * 5 + i * 0.8) * 0.06 * i;
        c.position.z = Math.cos(this.t * 4 + i * 0.7) * 0.06 * i;
      });
      if (Math.random() < dt * 30) fx.burst(s.x + R() * 2.4, 0.3, s.z + R() * 2.4, '#ff8a2a', 1, { sp: 1.5, up: 5, l: 0.8 });
    }
    for (const [s, m] of this.twisters)
      if (!tw.has(s)) {
        this.twisters.delete(s);
        disposeTree(m);
      }

    this.weather(dt, on);

    // туман бурана
    this.fog += ((on === 'blizzard' ? 1 : 0) - this.fog) * Math.min(1, dt * 1.5);
    this.scene.fog.near = this.fogNear + (34 - this.fogNear) * this.fog;
    this.scene.fog.far = this.fogFar + (66 - this.fogFar) * this.fog;
  }

  weather(dt, on) {
    if (!on) return;
    const { w, fx } = this,
      me = fx.me || { x: 0, z: 0 };
    this.acc += dt;
    const step = 1 / 60;
    if (this.acc < step) return;
    this.acc = Math.min(this.acc - step, step);
    const around = (spread = 30) => [me.x + R() * spread, me.z + R() * spread];
    const many = (n, f) => {
      for (let i = 0; i < n; i++) f(...around());
    };
    if (w.wind) {
      const { x: wx, z: wz } = w.wind,
        c = w.ev.id === 'squall' ? '#e8ddff' : '#dfffe6';
      many(3, (x, z) => {
        const y = 0.3 + Math.random() * 2.5;
        // цепочка точек вытянута по ветру — читается как порыв
        for (let k = 0; k < 4; k++)
          fx.p(x - wx * k * 0.13, y, z - wz * k * 0.13, { c, sz: 0.16 - k * 0.025, l: 0.55, vx: wx * 6, vz: wz * 6, a: 0.8 });
      });
      if (w.ev.id === 'gale' && Math.random() < 0.5) {
        const [x, z] = around();
        fx.p(x, 0.5 + Math.random() * 2, z, { c: '#7fbf4a', sz: 0.22, l: 1.4, vx: wx * 3.5, vz: wz * 3.5, vy: R(), spin: 8 }, true);
      }
    }
    if (on === 'blizzard') many(14, (x, z) => fx.p(x, Math.random() * 6, z, { c: '#ffffff', sz: 0.16 + Math.random() * 0.14, l: 1, vx: 5, vy: -1.5, vz: 2, a: 0.85 }, true));
    else if (on === 'flood') many(12, (x, z) => fx.p(x, 4 + Math.random() * 3, z, { c: '#9fd8ff', sz: 0.11, l: 0.4, vy: -16, vx: 0.8, a: 0.85 }));
    else if (on === 'freezerain') many(8, (x, z) => fx.p(x, 3 + Math.random() * 3, z, { c: '#dff8ff', sz: 0.13, l: 0.5, vy: -11, vx: 1.5 }));
    else if (on === 'eruption' || on === 'meteors') many(3, (x, z) => fx.p(x, -0.5, z, { c: '#ff7a1f', sz: 0.18, l: 2, vy: 2.5, vx: R(), vz: R() }));
    else if (on === 'zerog') many(4, (x, z) => fx.p(x, Math.random(), z, { c: Math.random() < 0.5 ? '#ff9ee8' : '#9ee8ff', sz: 0.17, l: 1.6, vy: 1.6 }));
    else if (on === 'storm') many(6, (x, z) => fx.p(x, 4 + Math.random() * 3, z, { c: '#aebfe8', sz: 0.09, l: 0.4, vy: -15, vx: 2 }));
  }

  dispose() {
    for (const m of this.strikes.values()) disposeTree(m);
    for (const m of this.twisters.values()) disposeTree(m);
    for (const r of this.roots) disposeTree(r.m);
    this.g.removeFromParent();
    this.scene.fog.near = this.fogNear;
    this.scene.fog.far = this.fogFar;
  }
}
