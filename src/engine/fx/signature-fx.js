// «Почерк» героев (патч 1.3): у каждого своя форма удара, попадания, выпуска способности и взрыва.
// Отличия построены на форме и ритме, а не только на цвете. Подключается из game/bootstrap.js после tide-fx.
// Только визуал: симуляция этот файл не читает, поэтому Math.random здесь можно.
import * as THREE from 'three';
import { FX } from './fx.js';
import { G, glow, R, TAU, PI, V, THEME } from './fx-assets.js';
import { T, col as C, shader, decalTex, runeTex, ribbonMesh, fillRibbon } from './primitives.js';

const F = FX.prototype,
  base = { slash: F.slash, impact: F.impact, cast: F.cast, boom: F.boom };
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const easeOut = k => 1 - (1 - k) ** 3;

// ---------------------------------------------------------------- геометрия

/** Серп: толстый посередине, острый на концах. uv.x — вдоль взмаха (0 = начало), uv.y — 0 внутри, 1 кромка. */
function crescentGeo(face, arc, r, width, { n = 40, lift = 0, sharp = 0.75 } = {}) {
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = face - arc / 2 + arc * t, // справа налево — как идёт оружие
      w = width * Math.sin(PI * (0.04 + t * 0.92)) ** sharp,
      y = (t - 0.5) * lift;
    pos.push(Math.sin(a) * (r - w), y - 0.05, Math.cos(a) * (r - w), Math.sin(a) * r, y + 0.05, Math.cos(a) * r);
    uv.push(t, 0, t, 1);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// фронт взмаха пробегает дугу, хвост растворяется шумом
const bladeMat = (core, edge, { add = true, streak = 14, jag = 0.0 } = {}) =>
  shader(
    `float head=k*3.2; float tail=head-vUv.x; if(tail<0.) discard;
     float n=fbm(vec3(vUv.x*5.-k*3., vUv.y*streak, 2.));
     float body=smoothstep(.95,.0,tail);
     float rim=smoothstep(1.-.22-jag*n,.98,vUv.y);
     float fill=smoothstep(.0,.75,vUv.y)*(.35+.65*smoothstep(.35,.7,n));
     float erode=smoothstep(k*1.35-.35, k*1.35-.05, n+vUv.y*.35);
     float al=clamp((fill*.85+rim)*body*erode,0.,1.)*(1.-smoothstep(.72,1.,k));
     vec3 c=mix(edge,core,clamp(rim+smoothstep(.18,.0,tail)*.7,0.,1.));
     gl_FragColor=vec4(c,al);`,
    { core: C(core, 1.5), edge: C(edge, 1), streak, jag },
    { add },
  );

/** Эффект-серп, следующий за героем. */
function crescent(fx, u, face, o) {
  const mesh = new THREE.Mesh(
    crescentGeo(face, o.arc, o.r, o.width, o),
    bladeMat(o.core, o.edge, o),
  );
  mesh.userData.geo = 1;
  mesh.renderOrder = o.add === false ? 3 : 4;
  const g = new THREE.Group();
  g.add(mesh);
  // наклон плоскости взмаха вокруг направления удара
  if (o.roll) mesh.quaternion.setFromAxisAngle(V(Math.sin(face), 0, Math.cos(face)), o.roll);
  const delay = o.delay || 0,
    d = (o.d || 0.3) + delay;
  g.visible = !delay;
  fx.tw(g, d, k => {
    const t = (k * d - delay) / (d - delay);
    g.visible = t >= 0;
    g.position.set(u.x, (o.y ?? 0.8) + (u.y || 0), u.z);
    mesh.material.uniforms.k.value = Math.max(0, t);
  });
}

/** Две скрещённые иглы, повёрнутые к камере: «разрез» в точке попадания. */
const needleGeo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0.055, 0, 1, 0, 0, 0, -0.055, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
})();
function cut(fx, x, y, z, c, len = 1.1, angle = R() * PI, second = true) {
  if (!fx.cam) return;
  const g = new THREE.Group();
  const add = (a, l, color, w, k) => {
    const m = new THREE.Mesh(needleGeo, glow(color, k, 1, true));
    m.rotation.z = a;
    m.userData.l = l;
    m.userData.w = w;
    g.add(m);
  };
  add(angle, len, c, 2.6, 1.3);
  add(angle, len * 0.75, '#ffffff', 1, 1.6);
  if (second) add(angle + 1.9, len * 0.55, c, 1.6, 1.3);
  g.position.set(x, y, z);
  fx.tw(g, 0.2, k => {
    g.quaternion.copy(fx.cam.quaternion);
    const grow = easeOut(Math.min(1, k * 3.5));
    for (const m of g.children) {
      m.scale.set(m.userData.l * grow * (1 + k * 0.25), m.userData.w * (1 - k) ** 1.5, 1);
      m.material.opacity = 1 - k * k;
    }
  });
}

/** Рваная трещина по земле: тёмный разлом и светящаяся сердцевина. */
function fissure(fx, x, z, angle, len, c, { w = 0.17, d = 1.3, ink = 0.85 } = {}) {
  const n = 12,
    pts = [];
  let off = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    off += (R() - 0.5) * 0.3;
    off *= 0.8;
    pts.push([x + Math.sin(angle) * len * t + Math.cos(angle) * off, z + Math.cos(angle) * len * t - Math.sin(angle) * off]);
  }
  const strip = width => {
    const pos = [],
      idx = [];
    for (let i = 0; i <= n; i++) {
      const h = width * (1 - (i / n) * 0.85),
        sx = Math.cos(angle) * h,
        sz = -Math.sin(angle) * h;
      pos.push(pts[i][0] - sx, 0, pts[i][1] - sz, pts[i][0] + sx, 0, pts[i][1] + sz);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  };
  const g = new THREE.Group(),
    dark = new THREE.Mesh(strip(w), glow('#140d10', 1, ink)),
    hot = new THREE.Mesh(strip(w * 0.38), glow(c, 1.6, 1, true));
  dark.userData.geo = hot.userData.geo = 1;
  dark.position.y = 0.075;
  hot.position.y = 0.09;
  g.add(dark, hot);
  const total = n * 6;
  fx.tw(g, d, k => {
    const shown = Math.ceil(Math.min(1, (k * d) / 0.14) * n) * 6;
    dark.geometry.setDrawRange(0, Math.min(total, shown));
    hot.geometry.setDrawRange(0, Math.min(total, shown));
    dark.material.opacity = ink * Math.min(1, (1 - k) * 2.5);
    hot.material.opacity = Math.max(0, 1 - k * 2.2);
  });
}

/** Выросты из земли (камень, кость, лёд, золото): резко выстреливают и оседают. */
function eruption(fx, x, z, c, { h = 0.9, w = 0.18, lean = 0.3, delay = 0, d = 0.75, geo = G.crystal, tilt = 0 } = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: c, transparent: true }));
  const total = d + delay;
  m.position.set(x, -0.04, z);
  m.rotation.set((R() - 0.5) * lean + Math.cos(tilt) * lean, R() * TAU, (R() - 0.5) * lean - Math.sin(tilt) * lean);
  m.scale.set(0.001, 0.001, 0.001);
  let popped = false;
  fx.tw(m, total, k => {
    const t = k * total - delay;
    if (t < 0) return;
    if (!popped && !fx.quiet) {
      popped = true;
      if (R() < 0.3) fx.dust(x, z, 1);
    }
    const up = Math.min(1, t / 0.09),
      e = 1 + 2.7 * (up - 1) ** 3 + 1.7 * (up - 1) ** 2,
      down = Math.max(0, t / d - 0.6) / 0.4;
    m.scale.set(w, Math.max(0.001, h * e * (1 - down * down)), w);
    m.material.opacity = 1 - down * 0.6;
  });
}

/** Спиральные ленты: foxfire, вода, тёмный дым. */
function helix(fx, x, y, z, c, { n = 3, r = 0.8, h = 1.4, turns = 1.4, d = 0.55, w = 0.13, out = 0.4 } = {}) {
  for (let j = 0; j < n; j++) {
    const m = ribbonMesh(20, c, 1.3);
    fx.tw(m, d, k => {
      if (!fx.cam) return;
      const pts = Array.from({ length: 20 }, (_, i) => {
        const s = Math.max(0, k * 1.5 - (i / 19) * 0.55),
          a = (j / n) * TAU + s * turns * TAU,
          q = r * (1 - out + s * out);
        return V(x + Math.cos(a) * q, y + s * h, z + Math.sin(a) * q);
      });
      fillRibbon(
        m.geometry,
        pts,
        fx.cam,
        t => w * Math.sin(PI * (0.08 + t * 0.9)),
        t => 1 - t,
      );
      m.material.uniforms.o.value = 1 - k * k;
    });
  }
}

/** Конус дульной вспышки. */
const muzzleGeo = new THREE.ConeGeometry(1, 1, 7, 1, true).rotateX(-PI / 2).translate(0, 0, 0.5);
function muzzle(fx, x, y, z, face, c, len, rad) {
  const g = new THREE.Group(),
    outer = new THREE.Mesh(muzzleGeo, glow(c, 1.4, 0.9, true)),
    inner = new THREE.Mesh(muzzleGeo, glow('#fff6d0', 1.6, 1, true));
  g.add(outer, inner);
  g.position.set(x, y, z);
  g.rotation.y = face;
  fx.tw(g, 0.11, k => {
    const s = 0.5 + easeOut(k) * 0.8;
    outer.scale.set(rad * (1 - k), rad * (1 - k), len * s);
    inner.scale.set(rad * 0.5 * (1 - k), rad * 0.5 * (1 - k), len * s * 0.7);
    outer.rotation.z = k * 2;
    outer.material.opacity = 1 - k;
  });
}

/** Вертикальные кольца воздуха вдоль выстрела. */
function airRings(fx, x, y, z, face, c, n = 3) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(G.tor, glow(c, 1.3, 0.9, true));
    m.position.set(x + Math.sin(face) * i * 0.42, y, z + Math.cos(face) * i * 0.42);
    m.quaternion.setFromAxisAngle(Y_AXIS, face).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2));
    fx.tw(m, 0.2 + i * 0.05, k => {
      const s = (0.5 - i * 0.11) * (0.35 + easeOut(k));
      m.scale.set(s, s, s);
      m.material.opacity = (1 - k) * 0.85;
    });
  }
}

const forward = (u, d) => [u.x + Math.sin(u.face) * d, u.z + Math.cos(u.face) * d];

// ---------------------------------------------------------------- ближний бой
const SLASH = {
  // Мортис: призрачный клинок — тёмная тень и рваная изумрудная кромка, из дуги выходят души
  mortis(fx, u, f, r, arc) {
    crescent(fx, u, f, { r: r * 0.96, width: r * 0.62, arc, core: '#1d5a44', edge: '#06140f', add: false, d: 0.42, jag: 0.3, roll: 0.14 });
    crescent(fx, u, f, { r, width: r * 0.34, arc, core: '#eafff3', edge: '#2fd98a', d: 0.32, jag: 0.45, streak: 9, roll: 0.14 });
    for (let i = 0; i < 6; i++) {
      const a = f - arc / 2 + (arc * (i + 0.5)) / 6;
      fx.p(u.x + Math.sin(a) * r * 0.82, 0.8 + (u.y || 0), u.z + Math.cos(a) * r * 0.82, {
        c: '#8dffc4',
        tex: i % 2 ? T.skull : T.smoke,
        sz: i % 2 ? 0.3 : 0.55,
        l: 0.5 + R() * 0.2,
        vy: 1.4 + R(),
        a: 0.7,
        grow: 0.4,
      });
    }
  },
  // Клац и прочие клинки Икара: солнечный меч — широкая огненная дуга по диагонали
  icarus(fx, u, f, r, arc) {
    crescent(fx, u, f, { r, width: r * 0.5, arc, core: '#fff6c8', edge: '#ff6a14', d: 0.34, jag: 0.35, streak: 6, roll: -0.38 });
    crescent(fx, u, f, { r: r * 1.08, width: r * 0.08, arc: arc * 0.9, core: '#ffffff', edge: '#ffd76a', d: 0.26, delay: 0.03, roll: -0.38 });
    for (let i = 0; i < 7; i++) {
      const a = f - arc / 2 + arc * R();
      fx.p(u.x + Math.sin(a) * r * 0.9, 0.9, u.z + Math.cos(a) * r * 0.9, { c: '#ffb347', tex: T.feather, sz: 0.3, l: 0.7, vy: 0.6, g: 3, spin: 6 });
    }
  },
  // Кар: коса жнеца — длинная тонкая дуга дальше 180°, чёрные перья
  kar(fx, u, f, r, arc) {
    const A = Math.max(arc, 3.6);
    crescent(fx, u, f, { r: r * 1.03, width: r * 0.55, arc: A, core: '#32144f', edge: '#0d0618', add: false, d: 0.45, sharp: 1.6, jag: 0.2 });
    crescent(fx, u, f, { r: r * 1.05, width: r * 0.13, arc: A, core: '#f4e6ff', edge: '#9b5cf0', d: 0.34, sharp: 1.3 });
    for (let i = 0; i < 9; i++) {
      const a = f - A / 2 + A * R();
      fx.p(
        u.x + Math.sin(a) * r,
        0.9,
        u.z + Math.cos(a) * r,
        { c: '#1a0d26', k: 1, tex: T.feather, sz: 0.36, l: 0.8, vx: Math.cos(a) * 2.5, vz: -Math.sin(a) * 2.5, vy: 0.8, g: 2.5, spin: 7 },
        true,
      );
    }
  },
  // Кицунэ: три когтистые борозды, удары чередуют стороны
  kitsu(fx, u, f, r, arc) {
    u._claw = -(u._claw || 1);
    const roll = u._claw * 0.7;
    for (let i = 0; i < 3; i++)
      crescent(fx, u, f, {
        r: r * (1 - i * 0.14),
        width: r * 0.14,
        arc: arc * 0.8,
        core: '#fff2c0',
        edge: '#ff4d0a',
        d: 0.23,
        delay: i * 0.018,
        sharp: 1.5,
        roll,
        y: 0.66 + i * 0.17,
      });
    const [x, z] = forward(u, r * 0.75);
    fx.spray(x, 0.8, z, 5, { c: '#ff8a2f', tex: T.flame, sz: 0.45, sp: 2.5, up: 1.2, g: -3, l: 0.35, rot: 0 });
  },
  // Нокс: два стальных полумесяца кружат навстречу друг другу
  noks(fx, u, f, r, arc) {
    for (let i = 0; i < 2; i++)
      crescent(fx, u, f + i * PI, {
        r: r * (i ? 0.82 : 1),
        width: r * 0.12,
        arc: Math.min(arc, 4.4),
        core: '#ffffff',
        edge: '#8a5cf0',
        d: 0.34,
        delay: i * 0.05,
        sharp: 2,
        roll: i ? -0.22 : 0.22,
      });
    fx.spray(u.x, 0.85, u.z, 10, { c: '#d9ccff', tex: T.shard, sz: 0.24, sp: r * 3, flat: 1, dr: 4, l: 0.3, stretch: 0.14 });
  },
  // Атлант: не порез, а удар молотом — золотой гул, веер трещин и поднятые плиты
  atlant(fx, u, f, r, arc) {
    crescent(fx, u, f, { r: r * 0.92, width: r * 0.24, arc: arc * 0.9, core: '#fff3cf', edge: '#c98418', d: 0.26 });
    const [x, z] = forward(u, r * 0.62);
    for (let i = -2; i <= 2; i++) fissure(fx, x, z, f + i * 0.46, r * 0.62, '#ffc45a', { w: 0.13 });
    for (let i = 0; i < 5; i++) {
      const a = f + (i - 2) * 0.42;
      eruption(fx, x + Math.sin(a) * 0.55, z + Math.cos(a) * 0.55, '#a98650', { h: 0.48, w: 0.2, lean: 0.55, tilt: a, d: 0.55, geo: G.rock });
    }
    fx.wave(x, z, r * 0.7, '#ffd27a', 0.34);
    fx.dust(x, z, 10);
    fx.shake(0.22, x, z);
  },
  // Базальт: каменная волна бежит по конусу
  bazalt(fx, u, f, r, arc) {
    for (let step = 0; step < 3; step++) {
      const d = r * (0.42 + step * 0.27),
        count = 2 + step;
      for (let i = 0; i < count; i++) {
        const a = f + (count > 1 ? (i / (count - 1) - 0.5) * arc * 0.66 : 0),
          x = u.x + Math.sin(a) * d,
          z = u.z + Math.cos(a) * d;
        eruption(fx, x, z, i % 2 ? '#8a8490' : '#66636f', {
          h: 0.55 + step * 0.3,
          w: 0.2 + step * 0.05,
          lean: 0.28,
          tilt: a,
          delay: step * 0.045,
          d: 0.55,
        });
        if (step === 2) fx.rocks.add(x, 0.2, z, '#8a8490', { sp: 2.5, up: 4, sz: 0.1 });
      }
    }
    for (const s of [-0.34, 0.1, 0.4]) fissure(fx, u.x + Math.sin(f) * 0.5, u.z + Math.cos(f) * 0.5, f + s, r * 0.85, '#ffab4d', { w: 0.1 });
  },
  // Квакс: лопата швыряет веер болотной жижи и комьев
  kvaks(fx, u, f, r, arc) {
    crescent(fx, u, f, { r: r * 0.94, width: r * 0.46, arc, core: '#8a6a3c', edge: '#2e2414', add: false, d: 0.34, jag: 0.5, streak: 4 });
    crescent(fx, u, f, { r, width: r * 0.16, arc, core: '#e8ffd0', edge: '#6fbf5a', d: 0.26, jag: 0.6 });
    for (let i = 0; i < 16; i++) {
      const a = f - arc / 2 + arc * R(),
        v = 2.5 + R() * 2.5;
      fx.p(
        u.x + Math.sin(a) * r * 0.7,
        0.4,
        u.z + Math.cos(a) * r * 0.7,
        { c: i % 3 ? '#5c4626' : '#6f9a3a', k: 1, tex: i % 3 ? T.chip : T.dot, sz: 0.18 + R() * 0.12, l: 0.6, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 3 + R() * 2, g: 15, floor: 1 },
        true,
      );
    }
  },
};

F.slash = function (u, f, r, arc, c) {
  const fn = SLASH[u.hero];
  if (fn) return fn(this, u, f, r, arc);
  if (u.hero?.startsWith('nim')) return base.slash.call(this, u, f, r, arc, c);
  const th = THEME[u.hero];
  crescent(this, u, f, { r, width: r * 0.36, arc, core: '#ffffff', edge: th?.c || c, d: 0.3, jag: 0.25 });
};

// ---------------------------------------------------------------- попадания
const bladeHit = (c, len) => (fx, x, y, z) => {
  const a = R() * PI;
  cut(fx, x, y, z, c, len, a);
  fx.sparks(x, y, z, c, 7, { sp: 8, dx: Math.cos(a) * 5, l: 0.25 });
};
const bluntHit = (c, debris) => (fx, x, y, z, strong) => {
  fx.wave(x, z, strong ? 1.5 : 1.05, c, 0.26, y);
  for (let i = 0; i < (strong ? 7 : 4); i++) fx.rocks.add(x, y, z, debris, { sp: 4, up: 3, sz: 0.08 });
  fx.puffs(x, y - 0.3, z, '#cbb493', 4, { sp: 2.5, sz: 0.6, l: 0.45, a: 0.55 });
};
const HIT = {
  mortis: bladeHit('#5dffaa', 1.25),
  kar: bladeHit('#b47cff', 1.35),
  icarus: bladeHit('#ff9a2a', 1.2),
  noks: bladeHit('#a978ff', 0.9),
  kitsu(fx, x, y, z) {
    const a = 0.5 + R() * 0.5;
    for (let i = -1; i <= 1; i++) cut(fx, x, y + i * 0.2, z, '#ff6a1a', 0.75, a, false);
    fx.spray(x, y, z, 4, { c: '#ffc04a', tex: T.flame, sz: 0.45, sp: 2, up: 1.5, g: -3, l: 0.3, rot: 0 });
  },
  atlant: bluntHit('#ffd27a', '#b8914e'),
  bazalt: bluntHit('#ffab4d', '#77737f'),
  kvaks: bluntHit('#9fe05a', '#5c4626'),
  volta(fx, x, y, z) {
    for (let i = 0; i < 4; i++) {
      const a = R() * TAU;
      fx.arc(V(x, y, z), V(x + Math.cos(a) * 0.85, y + (R() - 0.5), z + Math.sin(a) * 0.85), '#8fe4ff', 0.05, 0.16, { depth: 3, branch: 0, amp: 0.45 });
    }
    cut(fx, x, y, z, '#ffe27a', 0.6);
  },
  ineya(fx, x, y, z) {
    for (let i = 0; i < 6; i++) fx.ice.add(x, y, z, i % 2 ? '#dff6ff' : '#8fd4f8', { sp: 3.5, up: 2, sz: 0.08, sy: 2.2, l: 0.5 });
    fx.spray(x, y, z, 6, { c: '#ffffff', tex: T.snow, sz: 0.24, sp: 2, l: 0.45 });
  },
  eon(fx, x, y, z) {
    fx.p(x, y, z, { c: '#ffc65c', tex: T.ring, sz: 1.3, l: 0.24, grow: 0.8 });
    for (let i = 0; i < 12; i += 3) {
      const a = (i / 12) * TAU;
      cut(fx, x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, z, '#fff0c0', 0.3, a, false);
    }
  },
  oro(fx, x, y, z) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      fx.p(x + Math.cos(a) * 0.9, y + Math.sin(a) * 0.55, z + Math.sin(a) * 0.3, { c: '#c48cff', tex: T.streak, sz: 0.2, l: 0.16, vx: -Math.cos(a) * 5, vy: -Math.sin(a) * 3, stretch: 0.25 });
    }
    fx.after(0.1, () => cut(fx, x, y, z, '#ff8a5c', 0.8, PI / 4));
  },
  nerea(fx, x, y, z) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      fx.p(x, y - 0.2, z, { c: i % 2 ? '#dffcff' : '#3fc8ff', tex: T.dot, sz: 0.18, l: 0.45, vx: Math.cos(a) * 2.6, vz: Math.sin(a) * 2.6, vy: 2.8, g: 13 });
    }
  },
  muho(fx, x, y, z) {
    fx.puffs(x, y, z, '#ff8a96', 6, { sp: 1.8, sz: 0.55, l: 0.6, a: 0.6 });
    fx.spray(x, y, z, 6, { c: '#fff0d8', tex: T.dot, sz: 0.11, sp: 2.5, g: -1, l: 0.7 });
  },
  babah(fx, x, y, z) {
    fx.spray(x, y, z, 5, { c: '#ffb13c', tex: T.flame, sz: 0.6, sp: 2.2, l: 0.24, rot: 0 });
    fx.puffs(x, y, z, '#5a5058', 4, { sp: 1.6, sz: 0.55, l: 0.6 });
  },
  klats(fx, x, y, z) {
    fx.sparks(x, y, z, '#bff4ff', 12, { sp: 10, g: 18, l: 0.35, floor: 1 });
    fx.puffs(x, y, z, '#38343c', 3, { sp: 1.2, sz: 0.45, l: 0.5 });
  },
  silfa(fx, x, y, z) {
    cut(fx, x, y, z, '#9df0b4', 0.8, R() * PI, false);
    fx.spray(x, y, z, 6, { c: '#cfe86a', tex: T.leaf, sz: 0.24, sp: 3, g: 5, l: 0.6, spin: 8 }, true);
  },
  rys(fx, x, y, z) {
    cut(fx, x, y, z, '#ffcf8a', 0.75, R() * PI, false);
    fx.spray(x, y, z, 7, { c: '#9fe05a', tex: T.streak, sz: 0.14, sp: 4, g: 6, l: 0.35, stretch: 0.2 });
  },
};
F.impact = function (x, y, z, hero, strong) {
  const fn = HIT[hero];
  if (!fn) return base.impact.call(this, x, y, z, hero, strong);
  if (this.quiet) return;
  fn(this, x, y, z, strong);
  this.p(x, y, z, { c: '#ffffff', k: 1.2, tex: T.glow, sz: strong ? 1.1 : 0.7, l: 0.08 }); // короткий белый «тик» контакта
};

// ---------------------------------------------------------------- выпуск способности
function stomp(fx, u, c, n = 3) {
  for (let i = 0; i < n; i++) fissure(fx, u.x, u.z, u.face + (i / n) * TAU + R(), 1.1 + R() * 0.5, c, { w: 0.09, d: 0.8 });
  fx.dust(u.x, u.z, 7);
}
const CAST = {
  babah(fx, u, x, y, z, big) {
    muzzle(fx, x, y - 0.15, z, u.face, '#ff8a2a', big ? 1.7 : 1.2, big ? 0.72 : 0.46);
    fx.puffs(x, y - 0.1, z, '#8a8078', big ? 7 : 3, { sp: 1.4, dx: Math.sin(u.face) * 3, dz: Math.cos(u.face) * 3, sz: 0.65, l: 0.65 });
  },
  klats(fx, u, x, y, z, big) {
    muzzle(fx, x, y - 0.2, z, u.face, '#58e0ff', big ? 1.2 : 0.75, big ? 0.3 : 0.17);
    fx.puffs(u.x, 1.3, u.z, '#e8f4ff', big ? 6 : 2, { sp: 1, up: 1.5, sz: 0.5, l: 0.6, a: 0.4 });
  },
  silfa(fx, u, x, y, z, big) {
    airRings(fx, x, y - 0.1, z, u.face, '#b6ffd0', big ? 3 : 2);
    if (big) fx.spray(x, y, z, 7, { c: '#9df0b4', tex: T.leaf, sz: 0.28, sp: 2.5, l: 0.55, spin: 8 }, true);
  },
  rys(fx, u, x, y, z, big) {
    airRings(fx, x, y - 0.15, z, u.face, '#ffd9a0', big ? 3 : 1);
    fx.sparks(x, y - 0.15, z, '#ffe8c0', 4, { dx: Math.sin(u.face) * 8, dz: Math.cos(u.face) * 8, sp: 2 });
  },
  ineya(fx, u, x, y, z, big) {
    fx.spray(x, y, z, big ? 9 : 4, { c: '#ffffff', tex: T.snow, sz: 0.26, sp: 1.6, l: 0.5, spin: 3 });
    if (big) {
      helix(fx, u.x, 0.15, u.z, '#bdeeff', { n: 3, r: 0.9, h: 1.3, turns: 0.9, w: 0.07 });
      fx.decal(u.x, u.z, 1.3, decalTex('frost'), '#a8e4ff', 0.9, { a: 0.7, grow: 1 });
    }
  },
  eon(fx, u, x, y, z, big) {
    fx.p(x, y, z, { c: '#ffc65c', tex: T.ring, sz: big ? 1.3 : 0.7, l: 0.25, grow: -0.5 });
    if (big) fx.decal(u.x, u.z, 1.4, decalTex('clock'), '#ffd070', 0.8, { add: 1, spin: -5, grow: 1 });
  },
  oro(fx, u, x, y, z, big) {
    for (let i = 0; i < (big ? 16 : 6); i++) {
      const a = R() * TAU,
        q = 0.8 + R() * 0.6,
        yy = y + (R() - 0.5);
      fx.p(x + Math.cos(a) * q, yy, z + Math.sin(a) * q, { c: i % 3 ? '#c48cff' : '#ff8a5c', tex: T.star, sz: 0.22, l: 0.22, vx: -Math.cos(a) * q * 4.5, vz: -Math.sin(a) * q * 4.5, vy: (y - yy) * 4.5 });
    }
    if (big) fx.decal(u.x, u.z, 1.3, runeTex(9, 9, 1), '#a86cff', 0.6, { add: 1, spin: 4, grow: 1 });
  },
  nerea(fx, u, x, y, z, big) {
    helix(fx, u.x, 0.1, u.z, '#6fe0ff', { n: big ? 3 : 1, r: 0.75, h: big ? 1.7 : 1, turns: 1.1 });
    fx.spray(x, y, z, big ? 8 : 4, { c: '#dffcff', tex: T.bubble, sz: 0.2, sp: 2, up: 1, l: 0.5 });
  },
  muho(fx, u, x, y, z, big) {
    fx.puffs(x, y, z, '#ff8a96', big ? 7 : 3, { sp: 1.6, sz: 0.55, l: 0.7, a: 0.55 });
    if (big) fx.spray(u.x, 0.3, u.z, 12, { c: '#fff0d8', tex: T.dot, sz: 0.12, sp: 2, up: 2.5, g: -1, l: 1, r: 0.6 });
  },
  kar(fx, u, x, y, z, big) {
    if (!big) return;
    helix(fx, u.x, 0.1, u.z, '#9b5cf0', { n: 2, r: 0.85, h: 1.2, w: 0.1 });
    fx.puffs(u.x, 0.3, u.z, '#1a0d26', 7, { sp: 2.4, flat: 1, sz: 0.8, a: 0.6, l: 0.8 });
  },
  mortis(fx, u, x, y, z, big) {
    if (!big) return;
    helix(fx, u.x, 0.05, u.z, '#4dffa0', { n: 2, r: 0.7, h: 1.9, turns: 0.7, w: 0.16, out: 0.1 });
    stomp(fx, u, '#4dffa0', 4);
  },
  atlant(fx, u, x, y, z, big) {
    if (big) stomp(fx, u, '#ffc45a', 5);
  },
  bazalt(fx, u, x, y, z, big) {
    if (!big) return;
    stomp(fx, u, '#ffab4d', 4);
    for (let i = 0; i < 6; i++) fx.rocks.add(u.x, 0.2, u.z, '#77737f', { sp: 3, up: 5, sz: 0.1, r: 0.6 });
  },
  kvaks(fx, u, x, y, z, big) {
    if (big) fx.spray(x, y, z, 10, { c: '#9fe05a', tex: T.bubble, sz: 0.24, sp: 2, up: 1.5, l: 0.6 });
  },
  kitsu(fx, u, x, y, z, big) {
    if (!big) return;
    helix(fx, u.x, 0.15, u.z, '#ff6a1a', { n: 3, r: 0.75, h: 1.3, turns: 1 });
  },
  icarus(fx, u, x, y, z, big) {
    if (!big) return;
    // солнечные крылья: две вертикальные дуги за спиной
    for (const s of [-1, 1])
      crescent(fx, u, u.face + PI + s * 0.9, { r: 1.5, width: 0.4, arc: 1.5, core: '#fff6c8', edge: '#ff8a14', d: 0.45, roll: s * 0.6, y: 1.25, sharp: 1.4 });
  },
  noks(fx, u, x, y, z, big) {
    if (big) fx.puffs(u.x, 0.6, u.z, '#2a1844', 8, { sp: 2, sz: 0.8, a: 0.65, l: 0.55 });
  },
};
F.cast = function (u, k) {
  const fn = CAST[u.hero];
  if (!fn) return base.cast.call(this, u, k);
  if (this.quiet) return;
  fn(this, u, u.x + Math.sin(u.face) * 0.85, 1.05 + (u.y || 0), u.z + Math.cos(u.face) * 0.85, k !== 'A');
};

// ---------------------------------------------------------------- взрывы по площади
const BOOM = {
  // Бабах: «мультяшный» взрыв — вспышка-звезда, гриб дыма, разлёт раскалённой шрапнели
  'babah:fire'(fx, x, z, r) {
    fx.fireball(x, 0.5, z, r * 0.9, { dark: '#2a1c1c' });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + R() * 0.3;
      cut(fx, x + Math.cos(a) * r * 0.45, 0.7, z + Math.sin(a) * r * 0.45, '#ffcf4a', r * 0.4, R() * PI, false);
      fx.p(x, 0.5, z, { c: '#ffb13c', tex: T.streak, sz: 0.26, l: 0.4, vx: Math.cos(a) * r * 5, vz: Math.sin(a) * r * 5, vy: 3 + R() * 3, g: 18, stretch: 0.3 });
    }
    for (let i = 0; i < 4; i++)
      fx.after(i * 0.06, () => fx.puffs(x, 0.5 + i * 0.5, z, i < 3 ? '#3a3036' : '#6a5a58', i === 3 ? 7 : 3, { sp: i === 3 ? 2.6 : 0.6, up: 1.2, sz: 1 + i * 0.12, l: 1, a: 0.7, r: 0.2 }));
    fx.wave(x, z, r * 1.15, '#ff9a3c', 0.36);
    fx.decal(x, z, r, decalTex('scorch'), '#1a0c08', 3, { a: 0.85 });
    fx.light(x, 1.8, z, '#ff9a3c', 60, 0.3);
    fx.shake(0.35, x, z);
    fx.snd('boom', x, z);
  },
  // Кицунэ: лисий огонь — девять языков по кругу и спираль
  'kitsu:fire'(fx, x, z, r) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU,
        px = x + Math.cos(a) * r * 0.72,
        pz = z + Math.sin(a) * r * 0.72;
      fx.after(i * 0.025, () => fx.spray(px, 0.3, pz, 5, { c: i % 2 ? '#ff6a1a' : '#ffd76a', tex: T.flame, sz: 0.75, sp: 0.5, up: 3, g: -4, l: 0.5, rot: 0 }));
    }
    helix(fx, x, 0.1, z, '#ff7a1f', { n: 4, r: r * 0.85, h: 2.1, turns: 0.9, out: 0.6, w: 0.19 });
    fx.decal(x, z, r, runeTex(3, 9, 1), '#ff8a2f', 0.9, { add: 1, spin: 6, grow: 1 });
    fx.light(x, 1.6, z, '#ff8a2f', 50, 0.35);
    fx.shake(0.25, x, z);
    fx.snd('boom', x, z);
  },
  // Икар: солнечная вспышка — лучи и столб света
  'icarus:fire'(fx, x, z, r) {
    for (let i = 0; i < 12; i++) fissure(fx, x, z, (i / 12) * TAU, r * (i % 2 ? 0.7 : 1.08), '#ffd76a', { w: 0.14, d: 0.6, ink: 0 });
    fx.pillar(x, z, r * 0.45, '#ffd76a', 0.4, 8);
    fx.wave(x, z, r * 1.05, '#fff0b0', 0.4);
    fx.spray(x, 0.4, z, 16, { c: '#ffb347', tex: T.feather, sz: 0.34, sp: r * 2, up: 3, g: 4, l: 0.9, spin: 6 });
    fx.light(x, 2.2, z, '#ffd76a', 55, 0.35);
    fx.shake(0.3, x, z);
    fx.snd('boom', x, z);
  },
  // Мортис: из земли вырываются кости, над ними — души
  'mortis:rock'(fx, x, z, r) {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + R() * 0.3,
        q = r * (0.3 + R() * 0.55);
      eruption(fx, x + Math.cos(a) * q, z + Math.sin(a) * q, i % 3 ? '#efe6cf' : '#bcae90', { h: 0.75 + R() * 0.5, w: 0.09, lean: 0.75, tilt: Math.PI / 2 - a, delay: R() * 0.07, d: 0.85 });
    }
    helix(fx, x, 0.1, z, '#4dffa0', { n: 3, r: r * 0.55, h: 1.9, w: 0.12 });
    fx.spray(x, 0.4, z, 9, { c: '#8dffc4', tex: T.skull, sz: 0.38, sp: 1.4, up: 2.4, g: -1, l: 0.85, r: r * 0.4 });
    fx.decal(x, z, r * 1.1, decalTex('crack'), '#0c2418', 2.4, { grow: 1 });
    fx.shake(0.4, x, z);
    fx.snd('bone', x, z);
  },
  // Атлант: золотые столпы поднимаются по кольцу
  'atlant:rock'(fx, x, z, r) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      eruption(fx, x + Math.cos(a) * r * 0.82, z + Math.sin(a) * r * 0.82, '#d49a38', { h: 1.1, w: 0.19, lean: 0.06, delay: 0.02 * i, d: 0.75, geo: G.crystal });
      fissure(fx, x, z, a + 0.39, r * 0.95, '#ffc45a', { w: 0.12 });
    }
    fx.decal(x, z, r * 1.05, runeTex(6, 6), '#ffd27a', 1, { add: 1, spin: 0.8, grow: 1 });
    fx.wave(x, z, r * 1.2, '#ffd27a', 0.45);
    fx.dust(x, z, 16);
    fx.shake(0.55, x, z);
    fx.snd('rock', x, z);
  },
};
F.boom = function (x, z, r, c, kind, hero) {
  const fn = BOOM[hero + ':' + kind] || (kind === 'fire' && hero === 'icarus' && BOOM['icarus:fire']);
  if (!fn || this.quiet) return base.boom.call(this, x, z, r, c, kind, hero);
  fn(this, x, z, r);
};

// ---------------------------------------------------------------- след оружия
const SEG = 28;
/** Лента между основанием и остриём клинка; живёт только во время удара. */
export class WeaponTrail {
  constructor(scene, color, life = 0.16) {
    this.life = life;
    this.pts = [];
    // заранее выделенные точки: в бою ничего не создаётся каждый кадр
    this.free = Array.from({ length: 9 }, () => ({ tip: new THREE.Vector3(), butt: new THREE.Vector3(), age: 0 }));
    this.tp = new THREE.Vector3();
    this.bt = new THREE.Vector3();
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(SEG * 6), 3);
    this.al = new THREE.BufferAttribute(new Float32Array(SEG * 4), 2); // x — «свежесть», y — поперёк клинка
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.al.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('uv', this.al);
    const idx = [];
    for (let i = 0; i < SEG - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    const m = shader(
      `float a=vUv.x; float tip=smoothstep(.55,1.,vUv.y); float al=a*a*(smoothstep(0.,.9,vUv.y)*.55+tip*.55);
       gl_FragColor=vec4(mix(c,vec3(1.6),tip*a*a),al);`,
      { c: C(color, 1.2) },
    );
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  step(dt, tip, butt) {
    for (const p of this.pts) p.age += dt;
    while (this.pts.length && this.pts[this.pts.length - 1].age > this.life) this.free.push(this.pts.pop());
    if (tip) {
      const p = this.free.pop();
      p.tip.copy(tip);
      p.butt.copy(butt);
      p.age = 0;
      this.pts.unshift(p);
      if (this.pts.length > 8) this.free.push(this.pts.pop());
    }
    const n = this.pts.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    // Catmull-Rom: дуга остаётся гладкой даже при малом числе кадров удара
    const at = (key, s, out) => {
      const i = Math.min(n - 2, Math.floor(s)),
        t = s - i,
        p0 = this.pts[Math.max(0, i - 1)][key],
        p1 = this.pts[i][key],
        p2 = this.pts[i + 1][key],
        p3 = this.pts[Math.min(n - 1, i + 2)][key];
      for (const a of ['x', 'y', 'z'])
        out[a] = 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t);
      return this.pts[i].age + (this.pts[i + 1].age - this.pts[i].age) * t;
    };
    const { tp, bt } = this;
    for (let i = 0; i < SEG; i++) {
      const s = (i / (SEG - 1)) * (n - 1),
        age = at('tip', s, tp);
      at('butt', s, bt);
      const fresh = Math.max(0, 1 - age / this.life) * (1 - i / SEG);
      this.pos.setXYZ(i * 2, bt.x, bt.y, bt.z);
      this.pos.setXYZ(i * 2 + 1, tp.x, tp.y, tp.z);
      this.al.setXY(i * 2, fresh, 0);
      this.al.setXY(i * 2 + 1, fresh, 1);
    }
    this.pos.needsUpdate = this.al.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

// ---------------------------------------------------------------- снаряды: общий «орб» получает своё устройство
const ORB = {
  // Эон: гироскоп из латунных колец
  eon(g, s) {
    const rings = [0, 1].map(i => {
      const m = new THREE.Mesh(G.tor, glow('#ffd070', 1.4, 0.95, true));
      m.scale.setScalar(s * (1 + i * 0.3));
      g.add(m);
      return m;
    });
    return t => rings.forEach((m, i) => m.rotation.set(t * (9 - i * 4), t * 3, i * 1.2 + t * 6));
  },
  // Оро: чёрная сердцевина и спутники по орбите
  oro(g, s) {
    const core = new THREE.Mesh(G.sph, glow('#160a26', 1, 0.95));
    core.scale.setScalar(s * 0.82);
    core.renderOrder = 5;
    g.add(core);
    const moons = [0, 1, 2].map(i => {
      const m = new THREE.Mesh(G.rock, glow(i ? '#c48cff' : '#ff8a5c', 1.5, 1, true));
      m.scale.setScalar(s * 0.22);
      g.add(m);
      return m;
    });
    return t =>
      moons.forEach((m, i) => {
        const a = t * 11 + (i / 3) * TAU;
        m.position.set(Math.cos(a) * s * 1.6, Math.sin(a * 0.7 + i) * s * 0.8, Math.sin(a) * s * 1.6);
      });
  },
  // Нерея: дрожащий водяной пузырь
  nerea(g, s) {
    const shell = new THREE.Mesh(
      G.sph,
      shader(
        `float fr=pow(1.-abs(dot(vN,vV)),2.); float w=smoothstep(.55,.75,fbm(vP*3.+vec3(0.,t*4.,0.)));
         gl_FragColor=vec4(mix(c,vec3(1.4),fr+w*.6),fr*.9+w*.45+.12);`,
        { c: C('#3fc8ff', 1) },
      ),
    );
    g.add(shell);
    return (t, dt) => {
      shell.material.uniforms.t.value += dt;
      shell.scale.set(s * (1.25 + Math.sin(t * 21) * 0.14), s * (1.25 - Math.sin(t * 21) * 0.14), s * 1.35);
    };
  },
};
const proj0 = F.proj;
F.proj = function (p) {
  const view = proj0.call(this, p),
    make = (p.look === 'orb' || p.look === 'big') && ORB[p.own?.hero];
  if (!make) return view;
  const g = new THREE.Group(),
    tick = make(g, p.look === 'big' ? 0.55 : 0.3);
  this.g.add(g);
  let t = 0;
  const update = dt => {
    view.update(dt);
    t += dt;
    g.position.set(p.x, p.y, p.z);
    tick(t, dt);
  };
  update(0);
  return {
    update,
    end: f => {
      g.removeFromParent();
      g.traverse(m => m.material?.dispose());
      view.end(f);
    },
  };
};
