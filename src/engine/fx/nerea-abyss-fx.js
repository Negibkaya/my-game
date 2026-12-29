// Эффекты арканы Нереи «Владычица Бездны». Только визуал: перехватывает методы FX для юнитов с u.skin === 'abyss'.
// У каждой способности свой силуэт: медуза и челюсти (A), морской змей (Q), щупальца и глаз (E),
// призрачный скат (F), чёрная луна и кольцо гигантских щупалец (R). Палитра: чернила — маджента — бирюза.
// Геометрия общая и создаётся один раз; щупальца деформируют заранее выделенные буферы без аллокаций в кадре.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FX } from './fx.js';
import { shader, col as C, T } from './primitives.js';
import { bake, inst, makeMats } from '../models/kit/model-kit.js';
import { PI, LR, ball, spike, tube, cap, torus } from '../models/kit/hero-kit.js';

const TAU = PI * 2,
  R = Math.random,
  F = FX.prototype;
const INK = '#160a2e',
  VIOLET = '#5b1fb8',
  MAGENTA = '#ff2fd0',
  TEAL = '#4dffdf',
  BONE = '#ece3d4',
  FOE = '#ff3b4a';
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = k => 1 - (1 - k) ** 3;
const smooth = k => k * k * (3 - 2 * k);
const abyss = u => (u?.own || u)?.skin === 'abyss';
const isFoe = (fx, u) => !!fx.me && (u.own || u).team !== fx.me.team;

// ---------------------------------------------------------------- общая геометрия и материалы

const quad = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
const bellGeo = new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, PI * 0.56).rotateX(PI / 2);
const coreGeo = new THREE.IcosahedronGeometry(1, 1);
/** Лента щупальца медузы: вдоль -Z, uv.x — от корня к кончику. */
const tendrilGeo = new THREE.PlaneGeometry(1, 0.07, 20, 1).translate(0.5, 0, 0).rotateY(PI / 2);

const shared = m => ((m.userData.shared = 1), m);
const tentMat = shared(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

let kitMats;
const mats = () => {
  if (!kitMats) {
    kitMats = makeMats();
    for (const m of Object.values(kitMats)) if (m?.userData) m.userData.shared = 1;
  }
  return kitMats;
};
const cache = {};
/** Модель из деталей игрового набора: запекается один раз, дальше только инстансы. */
const model = (name, parts) => inst((cache[name] ??= bake(parts())), mats(), false);

// ---------------------------------------------------------------- модели

const levHead = () => [
  ball(INK, [0, 0.1, 0], [0.36, 0.27, 0.46], { c2: '#3a1d68', d: 1 }),
  spike(INK, [0, 0.14, 0.2], [0, 0.06, 0.82], 0.24, { flatten: 0.6 }),
  ...LR.flatMap(s => [
    ball(MAGENTA, [s * 0.25, 0.23, 0.27], [0.08, 0.06, 0.1], { g: 1.7 }),
    spike(BONE, [s * 0.2, 0.3, 0], [s * 0.52, 0.72, -0.48], 0.09),
    spike(BONE, [s * 0.28, 0.16, -0.14], [s * 0.66, 0.34, -0.55], 0.06),
    spike('#2a9c9a', [s * 0.3, 0.02, -0.05], [s * 0.82, 0.1, -0.48], 0.2, { flatten: 0.15 }),
    ...[0.34, 0.5, 0.66].map(z => spike(BONE, [s * (0.21 - z * 0.18), 0.04, z], [s * (0.23 - z * 0.18), -0.14, z + 0.03], 0.035)),
  ]),
  spike(TEAL, [0, 0.36, 0.05], [0, 0.66, -0.28], 0.08, { g: 1.3, flatten: 0.3 }),
];
const levJaw = () => [
  spike(INK, [0, 0, 0], [0, -0.06, 0.7], 0.2, { flatten: 0.45 }),
  ...LR.flatMap(s => [0.26, 0.42, 0.56].map(z => spike(BONE, [s * (0.17 - z * 0.14), 0, z], [s * (0.19 - z * 0.14), 0.15, z], 0.03))),
  ball(MAGENTA, [0, 0.01, 0.2], [0.09, 0.03, 0.18], { g: 1.2 }),
];
const levSeg = () => [
  ball(INK, [0, 0, 0], [0.3, 0.29, 0.34], { c2: '#3a1d68', d: 1 }),
  spike(TEAL, [0, 0.2, 0], [0, 0.56, -0.22], 0.13, { flatten: 0.2, g: 0.9 }),
  ...LR.flatMap(s => [
    ball(MAGENTA, [s * 0.27, -0.04, 0.06], 0.055, { g: 1.6 }),
    spike('#2a9c9a', [s * 0.2, -0.08, 0], [s * 0.55, -0.2, -0.25], 0.1, { flatten: 0.15 }),
  ]),
];
/** Дуга челюсти с клыками: две такие смыкаются на жертве. */
const jaw = () => [
  torus(INK, 0.5, 0.075, [0, 0, 0], { arc: PI, r: [PI / 2, 0, 0], seg: 16 }),
  ...Array.from({ length: 9 }, (_, i) => {
    const a = ((i + 0.5) / 9) * PI,
      x = Math.cos(a) * 0.5,
      z = Math.sin(a) * 0.5;
    return spike(BONE, [x, 0, z], [x * 0.82, -(i % 2 ? 0.2 : 0.34), z * 0.82], 0.06);
  }),
];
const eyeball = () => [
  ball('#d9cbe6', [0, 0, 0], 0.46, { d: 2, c2: VIOLET }),
  ball(MAGENTA, [0, 0.36, 0], [0.27, 0.13, 0.27], { g: 1.6, d: 2 }),
  ball(INK, [0, 0.47, 0], [0.045, 0.035, 0.2]),
  torus(INK, 0.3, 0.035, [0, 0.4, 0], { r: [PI / 2, 0, 0] }),
];
const manta = () => [
  ball(INK, [0, 0, 0], [0.26, 0.1, 0.5], { c2: VIOLET, d: 1 }),
  ...LR.flatMap(s => [
    spike(MAGENTA, [s * 0.12, 0.03, 0.42], [s * 0.2, 0.03, 0.72], 0.05, { g: 1.1 }),
    ball(TEAL, [s * 0.14, 0.08, 0.3], 0.045, { g: 1.6 }),
  ]),
  tube(INK, [[0, 0, -0.4], [0.08, 0, -0.85], [-0.07, 0, -1.3], [0.04, 0, -1.75]], 0.06, 0.008, { n: 16 }),
];
const mantaWing = s => () => [
  spike(VIOLET, [0, 0, 0.02], [s * 1.0, 0, -0.28], 0.34, { flatten: 0.1 }),
  spike(INK, [0, 0.02, 0.12], [s * 0.82, 0.01, -0.12], 0.14, { flatten: 0.2 }),
  ...[0.25, 0.45, 0.65].map(x => ball(MAGENTA, [s * x, 0.05, -0.07 - x * 0.2], 0.03, { g: 1.5 })),
];

// ---------------------------------------------------------------- живое щупальце

const N = 16,
  M = 7;
const tentIndex = [];
for (let i = 0; i < N; i++)
  for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j,
      b = a + M + 1;
    tentIndex.push(a, a + 1, b, b, a + 1, b + 1);
  }
// цвета неизменны: чернильная спина, тёмная тень по бокам, ряд горящих присосок снизу
const tentColors = (() => {
  const out = new Float32Array((N + 1) * (M + 1) * 3),
    c = new THREE.Color();
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * TAU,
        under = -Math.sin(a);
      if (under > 0.75 && i % 2 === 1 && i < N - 1) c.set(MAGENTA).multiplyScalar(1.15);
      else if (under > 0.4) c.set('#4a1c72');
      else c.set('#2a1252').multiplyScalar(0.75 + 0.55 * Math.max(0, Math.sin(a)));
      c.toArray(out, (i * (M + 1) + j) * 3);
    }
  return out;
})();
const P0 = new THREE.Vector3(),
  P1 = new THREE.Vector3(),
  TAN = new THREE.Vector3(),
  SIDE = new THREE.Vector3(),
  UPV = new THREE.Vector3();

/** Щупальце из (x,z): растёт вверх и изгибается в сторону `dir` на угол bend (рад) к кончику. */
function tentacle(radius) {
  const geo = new THREE.BufferGeometry(),
    pos = new THREE.BufferAttribute(new Float32Array((N + 1) * (M + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new THREE.BufferAttribute(tentColors, 3));
  geo.setIndex(tentIndex);
  const mesh = new THREE.Mesh(geo, tentMat);
  mesh.userData.geo = 1; // буфер свой — освободить вместе с эффектом
  mesh.frustumCulled = false;
  const a = pos.array;
  mesh.shape = (x, z, dir, len, bend, curl, wobble) => {
    const sx = Math.sin(dir),
      sz = Math.cos(dir),
      step = len / N;
    let px = x,
      py = -0.05,
      pz = z;
    for (let i = 0; i <= N; i++) {
      const s = i / N,
        ang = bend * s + curl * s * s * s, // 0 — вертикально вверх
        sway = Math.sin(wobble - s * 4.5) * 0.35 * s;
      const hor = Math.sin(ang),
        ver = Math.cos(ang);
      TAN.set(sx * hor + sz * sway, ver, sz * hor - sx * sway).normalize();
      SIDE.set(sz, 0, -sx);
      UPV.crossVectors(TAN, SIDE).normalize();
      SIDE.crossVectors(UPV, TAN);
      P0.set(px, py, pz);
      const rr = radius * (1 - s * 0.9);
      for (let j = 0; j <= M; j++) {
        const t = (j / M) * TAU,
          c = Math.cos(t) * rr,
          q = Math.sin(t) * rr,
          k = (i * (M + 1) + j) * 3;
        P1.copy(P0).addScaledVector(SIDE, c).addScaledVector(UPV, -q);
        a[k] = P1.x;
        a[k + 1] = P1.y;
        a[k + 2] = P1.z;
      }
      px += TAN.x * step;
      py += TAN.y * step;
      pz += TAN.z * step;
    }
    pos.needsUpdate = true;
  };
  return mesh;
}

// ---------------------------------------------------------------- шейдеры

// стекло бездны: чернильное тело, горящая кромка, прожилки
const abyssGlass = (base = 0.55) =>
  shader(
    `float fr=pow(1.-abs(dot(vN,vV)),1.5);
     float n=fbm(vec3(vUv.x*14.,vUv.y*6.-t*3.,t*.7));
     vec3 c=mix(deep,mid,smoothstep(.35,.7,n)); c=mix(c,hot,clamp(fr*1.1+smoothstep(.66,.74,n),0.,1.));
     gl_FragColor=vec4(c,clamp(base+fr*.5,0.,1.)*o);`,
    { deep: C(INK, 1), mid: C(VIOLET, 1), hot: C(MAGENTA, 1.15), base },
    { add: false },
  );
// колышущаяся лента (щупальца медузы)
const tendrilMat = phase =>
  shader(
    `float e=abs(vUv.y-.5)*2.; vec3 c=mix(mag,teal,smoothstep(.4,1.,vUv.x));
     gl_FragColor=vec4(c,(1.-vUv.x*.85)*(1.-e*.5)*o);`,
    { mag: C(MAGENTA, 1.1), teal: C(TEAL, 1.1), phase },
    {
      add: false,
      vs: 'uniform float t,phase; varying vec2 vUv; varying vec3 vP,vN,vV; void main(){ vUv=uv; vP=position; vec3 p=position; p.x+=sin(uv.x*9.-t*15.+phase)*uv.x*.22; p.y+=cos(uv.x*7.-t*11.+phase)*uv.x*.16; vec4 m=modelViewMatrix*vec4(p,1.); vN=normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }',
    },
  );
// чернильная клякса на земле
const splatMat = seed =>
  shader(
    `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x);
     float n=fbm(vec3(cos(a)*3.+seed,sin(a)*3.,1.)); float edge=(.45+n*.55)*min(1.,.4+k*5.);
     float al=smoothstep(edge,edge-.07,r); float rim=al*smoothstep(edge-.2,edge-.05,r);
     gl_FragColor=vec4(mix(ink,mag,rim*.85),al*(1.-smoothstep(.55,1.,k))*.88*o);`,
    { ink: C(INK, 1), mag: C(VIOLET, 1.2), seed },
    { add: false },
  );
// воронка кракена: спиральные прожилки вокруг бездонной середины
const mawMat = () =>
  shader(
    `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); if(r>1.) discard;
     float s=fbm(vec3(cos(a+r*6.+t*2.6)*2.6,sin(a+r*6.+t*2.6)*2.6,r*3.-t));
     float vein=smoothstep(.56,.66,s)*smoothstep(.2,.65,r);
     vec3 c=mix(vec3(.012,.002,.03),deep,smoothstep(.25,.95,r)); c=mix(c,mag,vein+smoothstep(.91,.99,r)*.7);
     gl_FragColor=vec4(c,(.82+vein*.18)*smoothstep(1.,.96,r)*o);`,
    { deep: C(VIOLET, 0.65), mag: C(MAGENTA, 1) },
    { add: false },
  );
// ударное кольцо
const shockMat = () =>
  shader(
    `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); float e=1.-pow(1.-k,3.);
     float n=fbm(vec3(cos(a)*8.,sin(a)*8.,k*3.)); float d=e*.94-r+(n-.5)*.07;
     float rim=smoothstep(-.015,.0,d)*smoothstep(.07*(1.-k)+.015,.0,d);
     float tail=smoothstep(.0,.03,d)*smoothstep(.36*(1.-k)+.04,.03,d)*.6;
     gl_FragColor=vec4(mix(deep,hot,rim),(rim+tail*(.4+n))*(1.-k*k));`,
    { deep: C(VIOLET, 1), hot: C('#ffc4f4', 1.2) },
    { add: false },
  );
// телеграф ульты: печать с глазом; граница радиуса чужой — красная
const sigilMat = c =>
  shader(
    `vec2 p=vUv*2.-1.; float d=length(p), a=atan(p.y,p.x); if(d>1.) discard;
     float rim=smoothstep(.022,.008,abs(d-.975))+smoothstep(.012,.0,abs(d-.9))*.7;
     float runes=step(.55,fract(sin(floor((a+t*.7)*9.)*91.7)*437.5))*smoothstep(.028,.0,abs(d-.937));
     float spokes=smoothstep(.93,1.,abs(cos(a*4.-t*1.6)))*smoothstep(.35,.5,d)*smoothstep(.88,.7,d);
     float lid=smoothstep(.016,.0,abs(abs(p.y)-.2*(1.-pow(p.x/.42,2.))*(.2+k*.8)))*step(abs(p.x),.42);
     float al=clamp(rim+runes+(spokes+lid)*(.35+k*.65)+.07+k*k*.2*d,0.,1.);
     gl_FragColor=vec4(mix(c,vec3(1.),lid*k*.4),al);`,
    { c: C(c, 1.1) },
    { add: false },
  );

// ---------------------------------------------------------------- базовые приёмы

function splat(fx, x, z, r, d = 1.4) {
  const m = new THREE.Mesh(quad, splatMat(R() * 20));
  m.position.set(x, 0.12, z);
  m.scale.set(r, 1, r);
  m.rotation.y = R() * TAU;
  fx.tw(m, d, k => (m.material.uniforms.k.value = k));
}
function shock(fx, x, z, r, d = 0.55) {
  const m = new THREE.Mesh(quad, shockMat());
  m.position.set(x, 0.2, z);
  m.scale.set(r, 1, r);
  fx.tw(m, d, k => (m.material.uniforms.k.value = k));
}
/** Брызги: тяжёлые чернильные капли + горящие споры. */
function burst(fx, x, y, z, n, sp = 3, up = 2.5) {
  if (fx.quiet) return;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      v = sp * (0.35 + R() * 0.8),
      glow = i % 3 === 0;
    fx.p(
      x,
      y,
      z,
      {
        c: glow ? (i % 2 ? TEAL : MAGENTA) : i % 2 ? INK : '#3b1474',
        k: glow ? 1.4 : 1,
        tex: glow ? T.dot : T.bubble,
        sz: glow ? 0.14 : 0.2 + R() * 0.16,
        l: 0.35 + R() * 0.4,
        vx: Math.sin(a) * v,
        vz: Math.cos(a) * v,
        vy: up * (R() - 0.2),
        g: 7,
      },
      !glow,
    );
  }
}
/** Частицы стягиваются в точку за время d (замах). */
function gather(fx, x, y, z, n, rad, d) {
  if (fx.quiet) return;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      q = rad * (0.6 + R() * 0.6),
      dx = Math.sin(a) * q,
      dz = Math.cos(a) * q,
      dy = (R() - 0.35) * q;
    fx.p(x + dx, y + dy, z + dz, { c: i % 3 ? MAGENTA : TEAL, tex: T.dot, sz: 0.13, l: d, vx: -dx / d, vy: -dy / d, vz: -dz / d, k: 1.3 });
  }
}
/** Челюсти из глубины: верхняя и нижняя дуги с клыками захлопываются на цели. */
function bite(fx, x, y, z, face, size) {
  const g = new THREE.Group(),
    top = model('jaw', jaw),
    bot = model('jaw', jaw);
  bot.rotation.z = PI;
  g.add(top, bot);
  g.position.set(x, y, z);
  g.rotation.y = face;
  fx.tw(g, 0.34, k => {
    const open = k < 0.3 ? 1 - (k / 0.3) ** 2 : 0, // клац
      out = clamp01((k - 0.6) / 0.4);
    top.position.y = open * 0.7 + 0.14;
    bot.position.y = -open * 0.7 - 0.14;
    top.rotation.x = -open * 0.7;
    bot.rotation.x = open * 0.7;
    g.scale.setScalar(Math.max(0.01, size * (1 - out * out)));
  });
}

// ---------------------------------------------------------------- A: медуза · Q: левиафан

function jellyfish(fx, p) {
  const g = new THREE.Group(),
    k = p.look === 'big' ? 1.6 : 1,
    bell = new THREE.Mesh(bellGeo, abyssGlass(0.55)),
    core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: C(TEAL, 1.2) }));
  core.scale.setScalar(0.1 * k);
  g.add(bell, core);
  const tails = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU,
      m = new THREE.Mesh(tendrilGeo, tendrilMat(i * 1.9));
    m.position.set(Math.cos(a) * 0.13 * k, Math.sin(a) * 0.13 * k, -0.02);
    m.rotation.z = a;
    m.scale.set(k, k, (0.75 + (i % 2) * 0.35) * k);
    m.frustumCulled = false;
    g.add(m);
    tails.push(m);
  }
  g.traverse(m => m.material && (m.material.userData.own = 1));
  fx.g.add(g);
  let t = 0,
    acc = 0;
  const update = dt => {
    t += dt;
    const pulse = Math.sin(t * 22);
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = Math.atan2(p.dx, p.dz);
    bell.scale.set(0.27 * k * (1 + pulse * 0.14), 0.27 * k * (1 + pulse * 0.14), 0.26 * k * (1 - pulse * 0.2));
    bell.material.uniforms.t.value = t;
    for (const m of tails) m.material.uniforms.t.value = t;
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.03) {
      acc -= 0.03;
      fx.p(p.x - p.dx * 0.4, p.y, p.z - p.dz * 0.4, { c: INK, k: 1, tex: T.smoke, sz: 0.42 * k, l: 0.3, a: 0.75, grow: 0.6 }, true);
      fx.p(p.x - p.dx * 0.5 + (R() - 0.5) * 0.3, p.y + (R() - 0.5) * 0.3, p.z - p.dz * 0.5 + (R() - 0.5) * 0.3, { c: R() < 0.5 ? TEAL : MAGENTA, tex: T.dot, sz: 0.1, l: 0.35, vy: -0.6, k: 1.4 });
    }
  };
  update(0);
  return {
    update,
    end: hit => {
      fx.kill({ o: g });
      if (!hit || fx.quiet) return;
      bite(fx, p.x, p.y, p.z, Math.atan2(p.dx, p.dz), 0.95 * k);
      burst(fx, p.x, p.y, p.z, 18, 3.4, 3);
      splat(fx, p.x, p.z, 0.9 * k);
      fx.light(p.x, 1.4, p.z, MAGENTA, 20, 0.22);
    },
  };
}

const SEGS = 9,
  GAP = 0.4;
function leviathan(fx, p) {
  const g = new THREE.Group(),
    head = new THREE.Group(),
    skull = model('levHead', levHead),
    lower = model('levJaw', levJaw);
  lower.position.set(0, -0.02, 0.05);
  head.add(skull, lower);
  g.add(head);
  const segs = [];
  for (let i = 0; i < SEGS; i++) {
    const s = model('levSeg', levSeg);
    g.add(s);
    segs.push(s);
  }
  fx.g.add(g);
  const x0 = p.x,
    z0 = p.z,
    size = Math.max(1.35, p.r * 1.5),
    wave = d => Math.sin(d * 1.75 - 0.3) * 0.52 + 0.62; // высота тела на пройденном пути d
  let t = 0,
    wake = 0,
    dist = 0;
  const update = dt => {
    t += dt;
    dist = Math.hypot(p.x - x0, p.z - z0);
    const yaw = Math.atan2(p.dx, p.dz);
    const y = wave(dist) * size;
    head.position.set(p.x, y + 0.12, p.z);
    head.rotation.set(-Math.cos(dist * 1.75 - 0.3) * 0.5, yaw, Math.sin(t * 9) * 0.1);
    head.scale.setScalar(size * Math.min(1, 0.35 + t * 6));
    lower.rotation.x = 0.35 + Math.sin(t * 14) * 0.18;
    segs.forEach((s, i) => {
      const back = (i + 1) * GAP * size,
        d = dist - back,
        side = Math.sin(t * 8 - i * 0.8) * 0.14 * size;
      s.visible = d > -0.5;
      s.position.set(p.x - p.dx * back + p.dz * side, wave(d) * size - (d < 0 ? -d * 1.6 : 0), p.z - p.dz * back - p.dx * side);
      s.rotation.set(-Math.cos(d * 1.75 - 0.3) * 0.55, yaw, 0);
      s.scale.setScalar(size * (1 - i * 0.075));
    });
    if (!dt || fx.quiet) return;
    if ((wake -= dt) <= 0) {
      wake = 0.07;
      splat(fx, p.x - p.dx * 0.5, p.z - p.dz * 0.5, size * 0.8, 1.1);
      burst(fx, p.x, 0.2, p.z, 5, 2.6, 3.4);
    }
  };
  update(0);
  return {
    update,
    end: () => {
      // змей не пропадает, а ныряет обратно в землю
      const base = segs.map(s => s.position.y),
        hy = head.position.y;
      fx.tw(g, 0.42, k => {
        head.position.y = hy - k * k * 2.6;
        head.rotation.x = k * 1.3;
        segs.forEach((s, i) => (s.position.y = base[i] - clamp01(k * 1.5 - i * 0.05) ** 2 * 2.4));
      });
      if (fx.quiet) return;
      burst(fx, p.x, 0.3, p.z, 30, 3.8, 4.5);
      splat(fx, p.x, p.z, size * 1.8, 1.8);
      shock(fx, p.x, p.z, size * 1.7);
    },
  };
}

const proj0 = F.proj;
F.proj = function (p) {
  if (!abyss(p.own)) return proj0.call(this, p);
  return p.look === 'icewave' ? leviathan(this, p) : jellyfish(this, p);
};

// ---------------------------------------------------------------- E: пасть кракена

const zone0 = F.zone;
F.zone = function (o) {
  if (o.kind !== 'tide' || !abyss(o.own)) return zone0.call(this, o);
  const fx = this,
    foe = isFoe(fx, o.own),
    g = new THREE.Group(),
    disc = new THREE.Mesh(quad, mawMat()),
    rim = new THREE.Mesh(
      new THREE.RingGeometry(0.965, 1.02, 64).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ color: foe ? FOE : '#ffb8ee', transparent: true, depthWrite: false }),
    ),
    eye = model('eye', eyeball),
    arms = Array.from({ length: 6 }, () => tentacle(0.17));
  rim.userData.geo = 1;
  rim.position.y = 0.17;
  disc.material.userData.own = rim.material.userData.own = 1;
  g.add(disc, rim, eye, ...arms);
  fx.g.add(g);
  let t = 0,
    acc = 0,
    r = o.r;
  const pose = (rise, t) => {
    for (let i = 0; i < arms.length; i++) {
      const a = (i / arms.length) * TAU + t * 0.45,
        beat = Math.sin(t * 2.4 + i * 1.9);
      // корень у кромки, кончик тянется к центру и хлещет
      arms[i].shape(Math.sin(a) * r * 0.8, Math.cos(a) * r * 0.8, a + PI, 2.1 * rise + 0.01, 1.05 + beat * 0.5, 2.3 - beat, t * 4.5 + i);
    }
    const blink = Math.abs(Math.sin(t * 1.25 + 1.2)) < 0.12 ? 0.25 : 1;
    eye.position.y = -0.35 + rise * 0.5 + Math.sin(t * 3) * 0.05;
    eye.rotation.set(Math.sin(t * 1.7) * 0.28, t * 0.8, Math.cos(t * 1.3) * 0.28);
    eye.scale.set(rise, Math.max(0.01, rise * blink), rise);
  };
  const update = (dt, o) => {
    t += dt;
    r = o.r * (0.35 + 0.65 * easeOut(clamp01(t * 3)));
    const fade = clamp01(Math.min(t * 4, o.t * 2.5));
    g.position.set(o.x, 0.07, o.z);
    disc.scale.set(r, 1, r);
    rim.scale.set(r, 1, r);
    disc.material.uniforms.t.value = t;
    disc.material.uniforms.o.value = fade;
    rim.material.opacity = 0.85 * fade;
    pose(easeOut(clamp01(t * 2.6)) * clamp01(o.t * 2.2), t);
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.05) {
      acc -= 0.05;
      const a = R() * TAU,
        q = o.r * (0.5 + R() * 0.5);
      fx.p(o.x + Math.sin(a) * q, 0.25, o.z + Math.cos(a) * q, { c: R() < 0.6 ? MAGENTA : TEAL, tex: T.dot, sz: 0.12, l: 0.6, vx: -Math.sin(a) * q * 1.4, vz: -Math.cos(a) * q * 1.4, vy: 0.8, k: 1.3 });
    }
  };
  update(0, o);
  burst(fx, o.x, 0.3, o.z, 26, 4, 4);
  shock(fx, o.x, o.z, o.r * 1.15, 0.5);
  return {
    update,
    end: () => {
      fx.tw(g, 0.3, k => {
        pose(1 - k, t + k * 0.3);
        disc.material.uniforms.o.value = 1 - k;
        rim.material.opacity = 0;
      });
    },
  };
};

// ---------------------------------------------------------------- замах, выпуск

const hand = u => [u.x + Math.sin(u.face) * 0.55 - Math.cos(u.face) * 0.4, 1.4 + (u.y || 0), u.z + Math.cos(u.face) * 0.55 + Math.sin(u.face) * 0.4];

const castStart0 = F.castStart;
F.castStart = function (u, k, w) {
  if (!abyss(u)) return castStart0?.call(this, u, k, w);
  if (this.quiet || k === 'F') return;
  const d = Math.max(0.1, w),
    [x, y, z] = hand(u);
  gather(this, x, y, z, k === 'R' ? 44 : k === 'A' ? 6 : 20, k === 'A' ? 0.6 : 1.5, d);
  if (k !== 'A') splat(this, u.x, u.z, k === 'R' ? 2.2 : 1.2, d + 0.6);
};

/** F: призрачный скат несёт Нерею и тянет за собой чернильный след. */
function mantaDive(fx, u) {
  const g = new THREE.Group(),
    body = model('manta', manta),
    wings = LR.map(s => model('wing' + s, mantaWing(s)));
  g.add(body, ...wings);
  g.scale.setScalar(1.35);
  let t = 0,
    out = 0,
    wake = 0;
  const h = fx.tw(g, 2.6, (_, o, dt = 0) => {
    t += dt;
    const on = !!u.dash && !u.dead && !u.falling;
    out = on ? 0 : out + dt;
    if (on) {
      g.position.set(u.x, (u.y || 0) + 0.28, u.z);
      g.rotation.y = u.face;
    } else {
      g.position.y -= dt * 2.4; // скат уходит под землю
      g.rotation.x += dt * 2;
    }
    wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(t * 17) * 0.45));
    if (out > 0.28 && t > 0.1) return h.end();
    if (!on || fx.quiet || (wake -= dt) > 0) return;
    wake = 0.05;
    splat(fx, u.x, u.z, 0.85, 1.6);
    burst(fx, u.x, 0.25, u.z, 5, 2, 2.2);
  });
  burst(fx, u.x, 0.4, u.z, 20, 3.2, 3);
}

/** R: над Нереей всходит чёрная луна и схлопывается в момент удара. */
function blackMoon(fx, u) {
  const g = new THREE.Group(),
    orb = new THREE.Mesh(coreGeo, abyssGlass(0.97)),
    halo = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.045, 6, 48), new THREE.MeshBasicMaterial({ color: C(MAGENTA, 1.2), transparent: true })),
    iris = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: C('#ffd6f6', 1.2) }));
  halo.userData.geo = 1;
  iris.scale.set(0.09, 0.55, 0.09);
  iris.position.z = 0.98;
  g.add(orb, halo, iris);
  g.traverse(m => m.material && (m.material.userData.own = 1));
  const x = u.x,
    z = u.z;
  fx.tw(g, 1.0, k => {
    const rise = easeOut(clamp01(k / 0.6)),
      implode = clamp01((k - 0.86) / 0.14);
    g.position.set(x, 1.2 + rise * 3.1, z);
    g.scale.setScalar(Math.max(0.01, (0.15 + rise * 0.85) * (1 - implode * 0.9)));
    orb.material.uniforms.t.value = k * 1.6;
    halo.rotation.set(1.25 + Math.sin(k * 7) * 0.2, k * 5, 0);
    iris.visible = k > 0.45;
  });
}

const cast0 = F.cast;
F.cast = function (u, k) {
  if (!abyss(u)) return cast0.call(this, u, k);
  if (this.quiet) return;
  const fx = this,
    f = u.face,
    [x, y, z] = hand(u),
    fwd = d => [u.x + Math.sin(f) * d, u.z + Math.cos(f) * d];
  if (k === 'A') {
    burst(fx, x, y - 0.2, z, 7, 2.2, 1);
    fx.p(x, y - 0.1, z, { c: MAGENTA, tex: T.star, sz: 1.2, l: 0.14, k: 1.5 });
  } else if (k === 'Q') {
    const [px, pz] = fwd(1);
    splat(fx, px, pz, 1.9, 1.8);
    shock(fx, px, pz, 2.1);
    burst(fx, px, 0.2, pz, 32, 4.5, 4.5);
    fx.shake(0.22, u.x, u.z);
  } else if (k === 'E') {
    burst(fx, x, y, z, 14, 1.6, 4);
    shock(fx, u.x, u.z, 1.3, 0.4);
  } else if (k === 'F') mantaDive(fx, u);
  else if (k === 'R') {
    blackMoon(fx, u);
    fx.light(u.x, 3, u.z, VIOLET, 40, 1);
  }
};

// ---------------------------------------------------------------- R: телеграф и удар

const tele0 = F.tele;
F.tele = function (x, z, r, Tm, c, own) {
  if (!abyss(own)) return tele0.call(this, x, z, r, Tm, c, own);
  const m = new THREE.Mesh(quad, sigilMat(isFoe(this, own) ? FOE : '#ff7ae4'));
  m.position.set(x, 0.14, z);
  m.scale.set(r, 1, r);
  let t = 0;
  return this.tw(m, Tm + 0.02, (k, o, dt = 0) => {
    m.material.uniforms.k.value = k;
    m.material.uniforms.t.value = t += dt;
  });
};

/** Кольцо гигантских щупалец: вырываются, замирают на миг и хлещут наружу. */
function rising(fx, x, z, r) {
  const g = new THREE.Group(),
    n = 12,
    arms = Array.from({ length: n }, () => tentacle(0.34));
  g.add(...arms);
  g.position.set(x, 0, z);
  fx.tw(g, 1.15, k => {
    const up = easeOut(clamp01(k / 0.2)),
      slam = clamp01((k - 0.36) / 0.16) ** 2,
      sink = clamp01((k - 0.68) / 0.32);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        q = r * (i % 2 ? 0.34 : 0.48),
        len = (i % 2 ? 2.7 : 3.5) * up * (1 - sink * sink);
      arms[i].shape(Math.sin(a) * q, Math.cos(a) * q, a, len + 0.01, -0.45 + slam * 2.15, -1.5 + slam * 2.0, k * 9 + i);
    }
  });
  fx.after(0.55, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      splat(fx, x + Math.sin(a) * r * 0.82, z + Math.cos(a) * r * 0.82, 1.15, 1.6);
      burst(fx, x + Math.sin(a) * r * 0.85, 0.2, z + Math.cos(a) * r * 0.85, 7, 2.4, 3.2);
    }
    fx.shake(0.45, x, z);
  });
  shock(fx, x, z, r * 1.06, 0.7);
  fx.after(0.18, () => shock(fx, x, z, r * 0.75, 0.6));
  splat(fx, x, z, r * 0.62, 2.4);
  burst(fx, x, 3.8, z, 60, 6, 3.5);
  fx.p(x, 3.6, z, { c: '#ffd6f6', tex: T.star, sz: 7, l: 0.18, k: 1.6 });
  fx.light(x, 2.6, z, MAGENTA, 60, 0.6);
  fx.shake(0.75, x, z);
  fx.snd('boom', x, z);
}

const boom0 = F.boom;
F.boom = function (x, z, r, c, kind, hero, own) {
  if (kind !== 'water' || !abyss(own)) return boom0.call(this, x, z, r, c, kind, hero, own);
  if (!this.quiet) rising(this, x, z, r);
};

// ---------------------------------------------------------------- попадание и добивание

const impact0 = F.impact;
F.impact = function (x, y, z, hero, strong, by) {
  if (!abyss(by)) return impact0.call(this, x, y, z, hero, strong, by);
  if (this.quiet) return;
  burst(this, x, y, z, 10, 2.6, 2.4);
  splat(this, x, z, 0.75, 1);
  this.p(x, y, z, { c: MAGENTA, tex: T.ring, sz: 1.4, l: 0.22, grow: 1.4, k: 1.4 });
};

/** Жертву добивания обвивают щупальца и утаскивают в Бездну. */
F.abyssKill = function (x, z) {
  if (this.quiet) return;
  const g = new THREE.Group(),
    arms = Array.from({ length: 5 }, () => tentacle(0.19)),
    eye = model('eye', eyeball);
  g.add(...arms, eye);
  g.position.set(x, 0, z);
  this.tw(g, 1.5, k => {
    const up = easeOut(clamp01(k / 0.25)),
      wrap = smooth(clamp01((k - 0.2) / 0.3)),
      down = clamp01((k - 0.65) / 0.35) ** 2;
    for (let i = 0; i < arms.length; i++) {
      const a = (i / arms.length) * TAU + wrap * 1.1;
      arms[i].shape(Math.sin(a) * 0.95, Math.cos(a) * 0.95, a + PI, 2.3 * up * (1 - down) + 0.01, 0.2 + wrap * 0.75, wrap * 2.6, k * 8 + i);
    }
    eye.position.y = 0.6 + up * 2.2 + down;
    eye.rotation.x = 1.1; // зрачок — в камеру
    eye.scale.setScalar(Math.max(0.01, up * (1 - down) * 0.75));
  });
  splat(this, x, z, 1.7, 2.6);
  burst(this, x, 0.5, z, 24, 3, 3.5);
  this.light(x, 1.8, z, MAGENTA, 30, 0.8);
};
