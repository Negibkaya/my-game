// VFX Нимба. Свой визуальный язык: кубы-пиксели, квадратные кольца, лучи-нити и гексы острова.
import * as THREE from 'three';
import { FX } from './fx.js';
import { THEME } from './fx-assets.js';
import { T, col } from './primitives.js';
import { snd } from '../audio/audio.js';

const PI = Math.PI,
  TAU = PI * 2,
  R = Math.random,
  V = (x, y, z) => new THREE.Vector3(x, y, z);
const isNim = h => typeof h === 'string' && h.startsWith('nim');
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SQUARE = new THREE.RingGeometry(1.24, 1.4, 4, 1, PI / 4).rotateX(-PI / 2); // квадратная рамка
const mat = (c, o = 1) =>
  new THREE.MeshBasicMaterial({ color: col(c, 1.15), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });

Object.assign(THEME, {
  nimMasks: { c: '#ff9ad8', c2: '#c98bff', tex: T.chip, tex2: T.dot, g: -1, sides: 4, glyph: 4 },
});

const F = FX.prototype;
// --- базовые кирпичики ---
// облако кубов: from(i) -> [x,y,z], at(i,k,p) может двигать как угодно
F.nimCubes = function (n, dur, color, step) {
  if (this.quiet) return;
  const m = mat(color),
    mesh = new THREE.InstancedMesh(BOX, m, n),
    o = new THREE.Object3D(),
    seed = Array.from({ length: n }, () => [R(), R(), R()]);
  mesh.frustumCulled = false;
  m.userData.own = 1;
  this.tw(mesh, dur, k => {
    for (let i = 0; i < n; i++) {
      const s = step(i, k, o.position, seed[i]);
      o.scale.setScalar(Math.max(0.0001, s));
      o.rotation.set(k * 6 + i, k * 4 + i * 2, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    m.opacity = Math.min(1, (1 - k) * 2.5);
  });
};
// буква Z сна: фиолетовая, с тонкой чёрной обводкой (текстура одна на всех, рисуется лениво)
let zTex;
F.zzz = function (u) {
  if (this.quiet || !u) return;
  zTex ??= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.font = '900 196px "Dela Gothic One", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#0b0b12';
    g.lineWidth = 13;
    g.strokeText('Z', 128, 138);
    const gr = g.createLinearGradient(0, 40, 0, 220);
    gr.addColorStop(0, '#c9a7ff');
    gr.addColorStop(1, '#7a4bff');
    g.fillStyle = gr;
    g.fillText('Z', 128, 138);
    return new THREE.CanvasTexture(c);
  })();
  const m = new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false, opacity: 0 });
  const sp = new THREE.Sprite(m);
  sp.renderOrder = 6;
  this.tw(sp, 1.1, k => {
    sp.position.set(u.x + 0.35 + k * 0.55, u.y + 2.05 + k * 1.15, u.z);
    const s = (0.4 + k * 0.45) * 0.9;
    sp.scale.set(s, s, 1);
    m.rotation = -0.12 + k * 0.18;
    m.opacity = Math.sin(Math.min(1, k * 1.15) * PI);
  });
};
F.nimBurst = function (x, y, z, c, n = 14, sp = 3, size = 0.13, dur = 0.7) {
  this.nimCubes(n, dur, c, (i, k, p, [a, b, d]) => {
    const an = a * TAU,
      v = sp * (0.35 + b),
      e = 1 - (1 - k) ** 2;
    p.set(x + Math.cos(an) * v * e * dur, Math.max(0.06, y + (d - 0.3) * v * e * dur * 1.6 - k * k * 0.9), z + Math.sin(an) * v * e * dur);
    return size * (0.5 + d) * (1 - k * 0.7);
  });
};
F.nimSquare = function (x, z, r, c, dur = 0.45, from = 0.2, y = 0.13, spin = 1.2) {
  if (this.quiet) return;
  const m = new THREE.Mesh(SQUARE, mat(c));
  m.position.set(x, y, z);
  this.tw(m, dur, k => {
    const s = r * (from + (1 - from) * (1 - (1 - k) ** 3));
    m.scale.set(s, 1, s);
    m.rotation.y = k * spin;
    m.material.opacity = 1 - k * k;
  });
};
F.nimBeam = function (a, b, c, w = 0.09, dur = 0.4, delay = 0) {
  if (this.quiet) return;
  const g = new THREE.Group(),
    d = V().subVectors(b, a),
    l = d.length() || 0.01;
  const core = new THREE.Mesh(BOX, mat('#e9cfff', 0.9)),
    out = new THREE.Mesh(BOX, mat(c, 0.4));
  g.add(core, out);
  g.position.copy(a).addScaledVector(d, 0.5);
  g.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize());
  g.visible = !delay;
  this.tw(g, dur + delay, k => {
    const t = k * (dur + delay) - delay;
    g.visible = t >= 0;
    const u = Math.max(0, t / dur),
      s = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
    core.scale.set(w * s * 0.5, w * s * 0.5, l);
    out.scale.set(w * s * 1.7, w * s * 1.7, l);
    core.material.opacity = s * 0.85;
    out.material.opacity = s * 0.4;
  });
  const n = Math.min(16, Math.ceil(l * 2.4));
  this.after(delay, () =>
    this.nimCubes(n, 0.55, c, (i, k, p, [u, v, q]) => {
      p.lerpVectors(a, b, (i + u) / n);
      p.y += k * (0.4 + v) * 0.9;
      p.x += (q - 0.5) * k;
      return 0.11 * (1 - k);
    }),
  );
};

F.nimPulse = function (x, z, r, c) {
  this.nimSquare(x, z, r / 1.2, c, 0.45, 0.15, 0.14, 1.6);
  this.nimSquare(x, z, r / 1.45, '#ffffff', 0.35, 0.1, 0.18, -1.6);
  this.nimBurst(x, 0.5, z, c, 20, r * 1.8, 0.12, 0.5);
};
// --- II. Лики ---
const MOODC = ['#c98bff', '#ff9ad8', '#ff5d8f', '#8fb4ff'];
const GLYPH = [
  [
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [1, 1],
    [1, 0],
    [1, -1],
  ],
  [
    [-2, 0],
    [-1.4, 0.8],
    [-0.8, 0],
    [0.8, 0],
    [1.4, 0.8],
    [2, 0],
  ],
  [
    [-2, 1],
    [-1.3, 0.4],
    [-0.6, -0.2],
    [2, 1],
    [1.3, 0.4],
    [0.6, -0.2],
  ],
  [
    [-2, 0],
    [-1.4, 0],
    [-0.8, 0],
    [0.8, 0],
    [1.4, 0],
    [2, 0],
  ],
];
// большая пиксельная эмоция над головой, всегда лицом к камере
F.nimGlyph = function (u, m, dur = 0.7, s = 0.17) {
  this.nimCubes(GLYPH[m].length, dur, MOODC[m], (i, k, p) => {
    const [gx, gy] = GLYPH[m][i],
      e = Math.min(1, k * 6),
      q = this.cam ? this.cam.quaternion : null;
    p.set(gx * s * e, gy * s * e, 0);
    if (q) p.applyQuaternion(q);
    p.x += u.x;
    p.y += 2.55 + k * 0.35 + (u.y || 0);
    p.z += u.z;
    return s * 0.9 * (k > 0.75 ? (1 - k) * 4 : 1);
  });
};
F.nimMood = function (u, m) {
  this.nimGlyph(u, m, 0.8);
  this.nimSquare(u.x, u.z, 2, MOODC[m], 0.5);
  this.nimCubes(24, 0.6, MOODC[m], (i, k, p) => {
    const a = (i / 24) * TAU * 2 + k * 5,
      r = 0.75 - k * 0.3;
    p.set(u.x + Math.cos(a) * r, (i / 24) * 2 * Math.min(1, k * 2.4), u.z + Math.sin(a) * r);
    return 0.1 * (1 - k);
  });
  snd('time', u.x, u.z);
};
F.nimLullaby = function (u, f, rng, arc) {
  for (let w = 0; w < 4; w++)
    this.after(w * 0.07, () =>
      this.nimCubes(17, 0.55, w % 2 ? '#f6e8ff' : '#8fb4ff', (i, k, p) => {
        const a = f - arc / 2 + (arc * i) / 16,
          r = 0.5 + (rng - 0.5) * (1 - (1 - k) ** 2);
        p.set(u.x + Math.sin(a) * r, 0.7 + Math.sin(k * 9 + i * 0.8 + w) * 0.22, u.z + Math.cos(a) * r);
        return 0.14 * (1 - k * 0.6);
      }),
    );
  snd('slurp', u.x, u.z);
};
F.nimSwap = function (ax, az, bx, bz) {
  const d = V(bx - ax, 0, bz - az),
    side = V(-d.z, 0, d.x)
      .normalize()
      .multiplyScalar(Math.min(2, d.length() * 0.3));
  for (const [s, c] of [
    [1, '#c98bff'],
    [-1, '#ff9ad8'],
  ])
    this.nimCubes(26, 0.55, c, (i, k, p) => {
      const u = Math.max(0, Math.min(1, k * 1.7 - (i / 26) * 0.7)),
        t = s > 0 ? u : 1 - u;
      p.set(ax + d.x * t + side.x * Math.sin(u * PI) * s, 0.8 + Math.sin(u * PI) * 0.9, az + d.z * t + side.z * Math.sin(u * PI) * s);
      return 0.2 * (1 - i / 40);
    });
  for (const [x, z] of [
    [ax, az],
    [bx, bz],
  ]) {
    this.nimSquare(x, z, 1.1, '#f6e8ff', 0.4);
    this.nimBeam(V(x, 0, z), V(x, 3.2, z), '#ff9ad8', 0.5, 0.35);
  }
  snd('blink', ax, az);
};
F.nimMasquerade = function (x, z, r) {
  this.nimPulse(x, z, r, '#ff9ad8');
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU,
      m = j % 4;
    this.nimCubes(6, 1.1, MOODC[m], (i, k, p) => {
      const [gx, gy] = GLYPH[m][i],
        q = r * 0.8 * Math.min(1, k * 3),
        an = a + k * 2.4;
      p.set(
        x + Math.sin(an) * q + Math.cos(an) * gx * 0.14,
        1.1 + gy * 0.16 + Math.sin(k * 8 + j) * 0.1,
        z + Math.cos(an) * q - Math.sin(an) * gx * 0.14,
      );
      return 0.14 * (k > 0.7 ? (1 - k) / 0.3 : 1);
    });
  }
  this.shake(0.35, x, z);
  snd('void', x, z);
};
F.nimWake = function (t) {
  this.nimBurst(t.x, 1.4, t.z, '#8fb4ff', 16, 3.5, 0.14, 0.45);
  this.nimSquare(t.x, t.z, 1, '#ffffff', 0.3);
  snd('reflect', t.x, t.z);
};

// --- подмена общих эффектов для Нимба ---
const cast = F.cast,
  charge = F.charge,
  death = F.death,
  proj = F.proj,
  tele = F.tele,
  impact = F.impact,
  zone = F.zone;
// предупреждение об ударе: квадратные «уголки», сжимающиеся к центру, и растущая россыпь пикселей (чужие — красные)
F.tele = function (x, z, r, dur, c, own) {
  if (!isNim(own?.hero)) return tele.call(this, x, z, r, dur, c, own);
  const cc = own !== this.me ? '#ff3b4f' : c,
    g = new THREE.Group(),
    m = mat(cc, 0.95),
    fillM = mat(cc, 0.16),
    N = 36;
  g.position.set(x, 0.12, z);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 8).rotateX(-PI / 2), fillM);
  disc.scale.set(r, 1, r);
  const rim = Array.from({ length: N }, (_, i) => {
    const q = new THREE.Mesh(BOX, m),
      a = (i / N) * TAU;
    q.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    q.rotation.y = a;
    q.scale.set(((TAU * r) / N) * 0.62, 0.03, 0.09);
    g.add(q);
    return q;
  });
  const corners = [0, 1, 2, 3].map(() => {
    const h = new THREE.Group();
    for (const [w, d, px, pz] of [
      [0.42, 0.09, -0.165, 0],
      [0.09, 0.42, 0, -0.165],
    ]) {
      const q = new THREE.Mesh(BOX, m);
      q.scale.set(w, 0.04, d);
      q.position.set(px, 0, pz);
      h.add(q);
    }
    g.add(h);
    return h;
  });
  g.add(disc);
  disc.userData.geo = 1;
  m.userData.own = fillM.userData.own = 1;
  return this.tw(g, dur + 0.02, k => {
    const q = r * (1.15 - k * 0.85);
    corners.forEach((h, i) => {
      const a = PI / 4 + (i * PI) / 2 + (k * PI) / 2;
      h.position.set(Math.sin(a) * q, 0.02, Math.cos(a) * q);
      h.rotation.y = a - PI / 4;
    });
    rim.forEach((s, i) => {
      s.visible = i / N <= k * 1.15 || i % 3 === 0;
    });
    disc.scale.set(r * k, 1, r * k);
    fillM.opacity = 0.1 + k * 0.2;
  });
};
F.impact = function (x, y, z, hero, strong) {
  if (!isNim(hero)) return impact.call(this, x, y, z, hero, strong);
  this.nimBurst(x, y, z, THEME[hero].c, strong ? 12 : 7, strong ? 3.5 : 2.4, 0.12, 0.35);
};
// теневая маска «Теневого шага»: парящая маска с глазами текущего лика над квадратной рамкой
F.nimTrap = function (o) {
  if (this.quiet) return { update() {}, end() {} };
  const c = MOODC[o.moodTrap | 0] || MOODC[0],
    g = new THREE.Group();
  this.g.add(g);
  g.position.set(o.x, 0, o.z);
  const mats = [],
    m = (col, op = 1) => {
      const mm = mat(col, op);
      mats.push(mm);
      return mm;
    };
  const base = new THREE.Mesh(SQUARE, m(c, 0.95));
  base.position.y = 0.12;
  base.scale.set(0.68, 1, 0.68);
  g.add(base);
  const mask = new THREE.Group();
  mask.position.y = 0.95;
  g.add(mask);
  const body = new THREE.Mesh(BOX, m('#2a1c50'));
  body.scale.set(0.46, 0.56, 0.16);
  mask.add(body);
  const band = new THREE.Mesh(BOX, m(c));
  band.scale.set(0.5, 0.1, 0.18);
  band.position.set(0, 0.19, 0.01);
  mask.add(band);
  const eyeY = (o.moodTrap | 0) === 3;
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(BOX, m(c));
    e.scale.set(eyeY ? 0.16 : 0.07, eyeY ? 0.04 : 0.13, 0.04);
    e.position.set(s * 0.115, 0.02, 0.1);
    mask.add(e);
  }
  const bits = Array.from({ length: 4 }, () => {
    const q = new THREE.Mesh(BOX, m(c));
    q.scale.setScalar(0.07);
    g.add(q);
    return q;
  });
  let t = 0;
  return {
    update: (dt, oo) => {
      t += dt;
      const k = Math.min(1, (oo?.t ?? 1) * 2.2);
      g.scale.setScalar(Math.max(0.01, k));
      g.rotation.y = Math.sin(t * 1.7) * 0.3;
      base.rotation.y = t * 0.8;
      mask.position.y = 0.95 + Math.sin(t * 3) * 0.05;
      mask.rotation.x = -0.12 + Math.sin(t * 2.2) * 0.06;
      bits.forEach((q, i) => {
        const a = t * 2.6 + (i * PI) / 2;
        q.position.set(Math.cos(a) * 0.52, 0.95 + Math.sin(a * 2 + t) * 0.1, Math.sin(a) * 0.52);
        q.rotation.set(a, a, 0);
      });
    },
    end: () => {
      this.nimBurst(o.x, 0.9, o.z, c, 12, 2.4, 0.11, 0.4);
      g.removeFromParent();
      for (const mm of mats) mm.dispose();
    },
  };
};
F.zone = function (o) {
  return o.kind === 'nimtrap' ? this.nimTrap(o) : zone.call(this, o);
};
F.cast = function (u, k) {
  if (!isNim(u.hero)) return cast.call(this, u, k);
  const c = THEME[u.hero].c,
    x = u.x + Math.sin(u.face) * 0.7,
    z = u.z + Math.cos(u.face) * 0.7;
  this.nimBurst(x, 1.15 + (u.y || 0), z, c, k === 'A' ? 7 : 14, k === 'A' ? 2 : 3.2, 0.1, 0.4);
};
F.charge = function (u, d) {
  if (!isNim(u.hero)) return charge.call(this, u, d);
  const c = THEME[u.hero].c;
  this.nimCubes(20, d, c, (i, k, p, [a, b]) => {
    const t = (k * 2 + a) % 1,
      an = b * TAU + k * 3,
      r = (1 - t) * 1.7;
    p.set(u.x + Math.cos(an) * r, 0.2 + b * 0.5 + t * 1.1, u.z + Math.sin(an) * r);
    return 0.11 * t;
  });
  this.nimSquare(u.x, u.z, 1.3, c, d, 1, 0.12, -3);
};
F.death = function (u, cause) {
  if (!isNim(u.hero)) return death.call(this, u, cause);
  if (cause !== 'fall') {
    this.nimBurst(u.x, 1.1, u.z, THEME[u.hero].c, 40, 4, 0.2, 1.2);
    this.nimGlyph(u, 3, 1.3);
    this.nimSquare(u.x, u.z, 1.8, '#c98bff', 0.7);
  } else this.nimBurst(u.x, -8, u.z, THEME[u.hero].c, 30, 6, 0.35, 1);
  snd('death', u.x, u.z);
  this.on.death?.(u, cause);
};
// кубический шлейф за снарядами
F.proj = function (p) {
  const v = proj.call(this, p);
  if (!isNim(p.own?.hero) || !p.look.startsWith('nim')) return v;
  let acc = 0;
  const c = p.c;
  return {
    update: (dt, q) => {
      v.update(dt, q);
      acc += dt;
      while (acc > 0.045) {
        acc -= 0.045;
        const x = q.x,
          z = q.z,
          y = q.y;
        this.nimCubes(1, 0.3, c, (i, k, pos, [a, b, d]) => {
          pos.set(x + (a - 0.5) * 0.3, y + (b - 0.5) * 0.3 - k * 0.2, z + (d - 0.5) * 0.3);
          return 0.13 * (1 - k);
        });
      }
    },
    end: hit => {
      if (hit) this.nimBurst(p.x, p.y, p.z, c, 8, 2.2, 0.1, 0.35);
      v.end(false);
    },
  };
};
