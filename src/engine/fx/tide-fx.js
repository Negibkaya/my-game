// VFX героев «Прилива»: вода Нереи, опоры и купол Атланта, ловушки и шипы Рыси, пугало Кара, споры Мухомора.
// Подключается из game/bootstrap.js — так же, как nimba-fx.js: добавляет виды зон и взрывов поверх базового FX.
import * as THREE from 'three';
import { FX } from './fx.js';
import { G, glow, R, TAU } from './fx-assets.js';
import { T, swirlMat, shieldMat } from './primitives.js';

const F = FX.prototype,
  zone0 = F.zone,
  boom0 = F.boom;
const toon = c => new THREE.MeshToonMaterial({ color: c });
const own = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.userData.geo = 1; // геометрия своя — освободим вместе с эффектом
  return m;
};

// общая рамка зоны: группа, плавное появление/исчезание, освобождение материалов
function makeZone(fx, o, build) {
  const g = new THREE.Group();
  fx.g.add(g);
  const f = build(g) || (() => {});
  const up = (dt, o) => {
    g.position.set(o.x, 0.1, o.z);
    f(dt, o, Math.max(0, Math.min(1, (o.T - o.t) * 4) * Math.min(1, o.t * 3)));
  };
  up(0, o);
  g.traverse(m => {
    if (m.material) m.material.userData.own = 1;
  });
  return { update: up, end: () => fx.kill({ o: g }) };
}
// плоская «лужа» зоны: закрученный шейдер и кромка
function pool(g, c1, c2, opt = {}) {
  const m = new THREE.Mesh(G.quad, swirlMat(c1, c2, { add: opt.add ?? false, sp: opt.sp ?? 1, tw: opt.tw ?? 5, base: opt.base ?? 0.4 })),
    rim = new THREE.Mesh(G.ring, glow(opt.rim || c2, 1.3, 0.8));
  g.add(m, rim);
  return (dt, o, k) => {
    const w = 0.97 + Math.sin(o.t * 5) * 0.02;
    m.scale.set(o.r * k, 1, o.r * k);
    rim.scale.set(o.r * k * w, 1, o.r * k * w);
    m.material.uniforms.t.value += dt;
    m.material.uniforms.o.value = (opt.o ?? 0.85) * k;
  };
}
const ang = i => (i / 7) * TAU + i * 0.9;

const ZONES = {
  // Омут Нереи: вода закручивается к центру
  tide(o) {
    const fx = this;
    return makeZone(fx, o, g => {
      const p = pool(g, '#0a3a6a', '#8ff0ff', { sp: 2.4, tw: 6, base: 0.5 });
      let acc = 0;
      return (dt, o, k) => {
        p(dt, o, k);
        acc += dt;
        while (acc > 0.03) {
          acc -= 0.03;
          const a = R() * TAU,
            q = Math.sqrt(R()) * o.r;
          fx.p(o.x + Math.cos(a) * q, 0.15, o.z + Math.sin(a) * q, {
            c: R() < 0.5 ? '#bff6ff' : '#5fd0ff',
            tex: T.bubble,
            sz: 0.14 + R() * 0.2,
            l: 0.8,
            vx: -Math.sin(a) * 2.2,
            vz: Math.cos(a) * 2.2,
            vy: 0.8 + R(),
            grow: 0.5,
          });
        }
      };
    });
  },
  // Свод небес Атланта: золотой купол над героем
  dome(o) {
    const fx = this;
    return makeZone(fx, o, g => {
      const p = pool(g, '#6a4a10', '#ffd77a', { sp: -1.2, tw: 3, base: 0.35 }),
        m = new THREE.Mesh(G.sph, shieldMat('#e0a43c', '#fff0c0', 1));
      g.add(m);
      return (dt, o, k) => {
        p(dt, o, k);
        m.scale.setScalar(Math.max(0.01, o.r * k * 0.98));
        m.position.y = 0.4;
        m.material.uniforms.t.value += dt;
        if (R() < dt * 24) {
          const a = R() * TAU,
            q = Math.sqrt(R()) * o.r;
          fx.p(o.x + Math.cos(a) * q, 3.6, o.z + Math.sin(a) * q, { c: '#d8c9a8', tex: T.chip, sz: 0.22, l: 0.8, vy: -4, spin: 6, k: 1 });
        }
      };
    });
  },
  // Капкан Рыси: врагу не виден, пока не сработал
  trap(o) {
    const fx = this;
    return makeZone(fx, o, g => {
      const jaws = range9().map(i => {
        const t = own(new THREE.ConeGeometry(0.075, 0.3, 4), toon('#b9c0cc'));
        g.add(t);
        return t;
      });
      g.add(
        own(new THREE.TorusGeometry(0.62, 0.07, 5, 14), toon('#8a5a2c'), 0, 0.08, 0).rotateX?.(Math.PI / 2) || null,
        own(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 10), toon('#3a342c'), 0, 0.06, 0),
      );
      return (dt, o, k) => {
        const foe = !!fx.me && (o.own.own || o.own).team !== fx.me.team;
        g.visible = !foe || !!o.sprung;
        const open = !o.sprung;
        jaws.forEach((t, i) => {
          const a = (i / 9) * TAU,
            r = open ? 0.55 : 0.18;
          t.position.set(Math.cos(a) * r, open ? 0.2 : 0.42, Math.sin(a) * r);
          t.rotation.set(open ? 0 : Math.sin(a) * 0.5, 0, open ? 0 : -Math.cos(a) * 0.5);
        });
        g.scale.setScalar(Math.max(0.01, k) * (o.r / 1.1));
      };
    });
  },
  // Шипы Рысь оставляет после отскока
  thorns(o) {
    const fx = this;
    return makeZone(fx, o, g => {
      const p = pool(g, '#3a2410', '#e0a35a', { sp: 0.4, tw: 2, base: 0.25, o: 0.55 }),
        sp = range9().map(i => {
          const t = own(new THREE.ConeGeometry(0.07, 0.42, 4), toon(i % 2 ? '#c9b28a' : '#8a6a44'));
          const a = ang(i),
            q = 0.25 + ((i * 37) % 10) / 10 * 0.7;
          t.userData.pos = [Math.cos(a) * q, Math.sin(a) * q];
          t.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
          g.add(t);
          return t;
        });
      return (dt, o, k) => {
        p(dt, o, k);
        for (const t of sp) {
          t.position.set(t.userData.pos[0] * o.r, 0.18 * k, t.userData.pos[1] * o.r);
          t.scale.setScalar(Math.max(0.01, k));
        }
      };
    });
  },
  // Пугало Кара: жердь, тыква, шляпа и вороны по кругу
  scarecrow(o) {
    const fx = this;
    return makeZone(fx, o, g => {
      const p = pool(g, '#2a1450', '#b388ff', { sp: -1.6, tw: 4, base: 0.35, rim: '#b388ff' }),
        post = new THREE.Group();
      post.add(
        own(new THREE.CylinderGeometry(0.07, 0.09, 2, 6), toon('#7a4a2c'), 0, 1, 0),
        own(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), toon('#7a4a2c'), 0, 1.45, 0).rotateZ?.(Math.PI / 2) || null,
        own(new THREE.IcosahedronGeometry(0.3, 1), toon('#ff9a2f'), 0, 2.1, 0),
        own(new THREE.ConeGeometry(0.34, 0.5, 6), toon('#2a1a3a'), 0, 2.58, 0),
        own(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 8), toon('#2a1a3a'), 0, 2.36, 0),
        own(new THREE.ConeGeometry(0.05, 0.12, 4), toon('#ffe27a'), -0.1, 2.14, 0.27).rotateX?.(Math.PI / 2) || null,
        own(new THREE.ConeGeometry(0.05, 0.12, 4), toon('#ffe27a'), 0.1, 2.14, 0.27).rotateX?.(Math.PI / 2) || null,
      );
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) post.add(own(new THREE.ConeGeometry(0.04, 0.3, 4), toon('#e6c35a'), s * (0.78 + i * 0.03), 1.45 + (i - 1) * 0.07, 0).rotateZ?.(-s * 1.57) || null);
      g.add(post);
      return (dt, o, k) => {
        p(dt, o, k);
        post.scale.setScalar(Math.max(0.01, k));
        post.rotation.z = Math.sin(fx.rt * 2) * 0.03;
        if (R() < dt * 16) {
          const a = fx.rt * 2.6 + R() * 6;
          fx.p(o.x + Math.cos(a) * o.r * 0.8, 1.3 + Math.sin(fx.rt * 3 + a) * 0.5, o.z + Math.sin(a) * o.r * 0.8, {
            c: '#2a2236',
            tex: T.feather,
            sz: 0.34,
            l: 0.5,
            vx: -Math.sin(a) * 3,
            vz: Math.cos(a) * 3,
            spin: 3,
            k: 1,
          });
        }
        if (R() < dt * 5) fx.p(o.x, 2.9, o.z, { c: '#c9a0ff', tex: T.skull, sz: 0.4, l: 0.8, vy: 0.8, a: 0.7 });
      };
    });
  },
  // Грибница Мухомора: поле спор с растущими грибочками по краю
  spores(o) {
    const fx = this;
    return makeZone(fx, o, g => {
      const p = pool(g, '#5a0f2a', '#ff8aa0', { sp: 1.1, tw: 3.5, base: 0.4 }),
        caps = range9()
          .slice(0, 7)
          .map(i => {
            const m = new THREE.Group();
            m.add(
              own(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 6), toon('#fff0d8'), 0, 0.15, 0),
              own(new THREE.SphereGeometry(0.2, 8, 5, 0, TAU, 0, Math.PI / 2), toon('#ff5d6c'), 0, 0.3, 0),
              own(new THREE.SphereGeometry(0.04, 5, 4), toon('#fff0d8'), 0.08, 0.46, 0.05),
              own(new THREE.SphereGeometry(0.035, 5, 4), toon('#fff0d8'), -0.07, 0.44, -0.07),
            );
            m.userData.a = ang(i);
            g.add(m);
            return m;
          });
      return (dt, o, k) => {
        p(dt, o, k);
        for (const m of caps) {
          m.position.set(Math.cos(m.userData.a) * o.r * 0.85, 0, Math.sin(m.userData.a) * o.r * 0.85);
          m.scale.setScalar(Math.max(0.01, k) * (1.2 + Math.sin(fx.rt * 3 + m.userData.a) * 0.08));
        }
        if (R() < dt * 30) {
          const a = R() * TAU,
            q = Math.sqrt(R()) * o.r;
          fx.p(o.x + Math.cos(a) * q, 0.2, o.z + Math.sin(a) * q, { c: R() < 0.5 ? '#ffd6e0' : '#ff8aa0', tex: T.dot, sz: 0.14, l: 1.3, vy: 0.9, vx: (R() - 0.5) * 0.6, a: 0.8 });
        }
      };
    });
  },
};
function range9() {
  return Array.from({ length: 9 }, (_, i) => i);
}
F.zone = function (o) {
  const f = ZONES[o.kind];
  return f ? f.call(this, o) : zone0.call(this, o);
};

// ---------- взрывы ----------
F.boom = function (x, z, r, c, kind, hero) {
  if (kind === 'water') {
    this.wave(x, z, r, c, 0.65);
    this.ring(x, z, r, '#b8fff0', 0.6, 0.1);
    this.ring(x, z, r * 0.62, c, 0.45, 0.15, 0.2);
    this.pillar(x, z, Math.min(2.4, r * 0.35), c, 0.45, 7);
    this.flash(x, 0.6, z, c, r * 1.1, 0.18);
    this.burst(x, 0.8, z, '#bff6ff', Math.min(46, 16 + r * 5), { sp: 6 + r * 0.5, up: 5 });
    for (let i = 0; i < 14; i++) {
      const a = R() * TAU,
        q = R() * r * 0.9;
      this.p(x + Math.cos(a) * q, 0.2, z + Math.sin(a) * q, { c: '#e6fbff', tex: T.bubble, sz: 0.3 + R() * 0.35, l: 0.8, vy: 3 + R() * 4, g: 8, grow: 0.3 });
    }
    this.shake(r > 4 ? 0.7 : 0.3, x, z);
    this.snd('boom', x, z);
    return;
  }
  if (kind === 'spore') {
    this.ring(x, z, r, c, 0.55, 0.15);
    this.wave(x, z, r, '#ffd6e0', 0.5);
    this.flash(x, 0.7, z, c, r, 0.15);
    this.puffs(x, 0.7, z, '#ff8aa0', 10 + Math.round(r * 2), { sp: 2.2, up: 1.4, sz: 1.5, l: 0.9, a: 0.5 });
    this.burst(x, 0.9, z, '#fff0d8', 18, { sp: 4, up: 3 });
    for (let i = 0; i < 12; i++) {
      const a = R() * TAU,
        q = R() * r;
      this.p(x + Math.cos(a) * q, 0.3, z + Math.sin(a) * q, { c: i % 2 ? '#ffd6e0' : '#ff5d6c', tex: T.dot, sz: 0.2, l: 1.1, vy: 1.4 + R() * 2, g: -1 });
    }
    this.snd('boom', x, z);
    return;
  }
  return boom0.call(this, x, z, r, c, kind, hero);
};

// ---------- Атлант: опора острова ----------
F.guard = function (x, z, r, c) {
  this.ring(x, z, r, c, 0.5, 0.3);
  this.ring(x, z, r * 0.6, '#fff0c0', 0.4, 0.2, 0.3);
  this.pillar(x, z, r * 0.5, c, 0.35, 5);
  this.burst(x, 0.6, z, c, 14, { sp: 4, up: 3 });
  this.snd('rock', x, z);
};
F.mend = function (x, z, r, c) {
  this.wave(x, z, r, c, 0.6);
  this.ring(x, z, r, '#fff0c0', 0.6, 0.3);
  for (let i = 0; i < 18; i++) {
    const a = R() * TAU,
      q = Math.sqrt(R()) * r;
    this.p(x + Math.cos(a) * q, 0.2, z + Math.sin(a) * q, { c: '#ffe9a0', tex: T.plus, sz: 0.38, l: 0.9, vy: 1.4 + R() * 1.4, a: 0.9 });
  }
  this.snd('rock', x, z);
};
