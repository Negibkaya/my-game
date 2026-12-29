// Эффекты арканы Бабаха «Звёздный канонир». Только визуал: перехватывает методы FX для юнитов с u.skin === 'stars'.
// У каждой способности свой силуэт: звёзды-дробины (A), залп комет (Q), комета с хвостом на выпаде (E),
// звезда из-под ног и шлейф пыли (F), звезда в клетке и сверхновая (R). Палитра: ночь — латунь — звёздный свет.
// Геометрия общая и создаётся один раз; в кадре ничего не аллоцируется.
import * as THREE from 'three';
import { FX } from './fx.js';
import { shader, col as C, T, decalTex } from './primitives.js';
import { bake, inst, makeMats } from '../models/kit/model-kit.js';
import { PI, range, LR, ball, torus, plate } from '../models/kit/hero-kit.js';

const TAU = PI * 2,
  R = Math.random,
  F = FX.prototype;
const NIGHT = '#0b1030', // выжог: обугленная ночь
  INDIGO = '#2a3a9c',
  BRASS = '#f6c04a',
  GOLD = '#ffd76a',
  FLARE = '#fff6d8', // звёздный свет
  ICE = '#a8dcff', // холодный блик
  FOE = '#ff3b4a';
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = k => 1 - (1 - k) ** 3;
const stars = u => (u?.own || u)?.skin === 'stars';
const isFoe = (fx, u) => !!fx.me && (u.own || u).team !== fx.me.team;

// ---------------------------------------------------------------- общая геометрия и материалы

const quad = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
const coreGeo = new THREE.IcosahedronGeometry(1, 1);
/** Хвост кометы: основание у головы (z=0), кончик позади (z=−1); uv.y — 1 у головы, 0 на кончике. */
const tailGeo = new THREE.ConeGeometry(0.17, 1, 9, 1, true).rotateX(-PI / 2).translate(0, 0, -0.5);
const haloGeo = new THREE.TorusGeometry(1, 0.045, 6, 48).rotateX(PI / 2);
const DIR = new THREE.Vector3(),
  TIP = new THREE.Vector3();

/** Пяти-/восьмиконечная звезда: выдавленный силуэт в плоскости XY (нормаль +Z), первый луч вверх. */
const starPts = (r, q = 0.46, n = 5) =>
  range(n * 2).map(i => {
    const a = PI / 2 + (i / (n * 2)) * TAU,
      w = i % 2 ? q : 1;
    return [Math.cos(a) * r * w, Math.sin(a) * r * w];
  });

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

const pellet = () => [plate(GOLD, starPts(0.16), 0.05, { g: 1.25 }), ball(FLARE, [0, 0, 0], 0.045, { g: 1.7, d: 0 })];
const cometHead = () => [plate(GOLD, starPts(0.26), 0.08, { g: 1.15 }), ball(FLARE, [0, 0, 0], 0.06, { g: 1.7, d: 1 })];
const coreStar = () => [
  plate(GOLD, starPts(0.66), 0.2, { g: 1.15 }),
  plate(GOLD, starPts(0.66), 0.2, { g: 1.15, r: [0, PI / 2, 0] }),
  plate(FLARE, starPts(0.36), 0.24, { g: 1.6 }),
  plate(FLARE, starPts(0.36), 0.24, { g: 1.6, r: [0, PI / 2, 0] }),
];
const cageRing = () => [torus(BRASS, 0.86, 0.035, [0, 0, 0], { m: 1, seg: 28 }), ...LR.map(s => ball(FLARE, [s * 0.86, 0, 0], 0.05, { g: 1.5, d: 1 }))];
// плоская звезда вспышки на земле (единичный радиус), лежит в плоскости XZ
const burstStar = n => plate('#ffcf4a', starPts(1, 0.4, n), 0.012, { g: 1.0, r: [PI / 2, 0, 0] });
const fadeMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const softMat = (c, k = 1, o = 0.6) =>
  new THREE.MeshBasicMaterial({ color: C(c, k), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });

// ---------------------------------------------------------------- шейдеры

// хвост кометы: звёздный свет у головы, к кончику — золото и растворение
const tailMat = () =>
  shader(
    `float n=fbm(vec3(vUv.x*5.,vUv.y*3.5-t*7.,t*.5));
     float fade=pow(max(.0001,vUv.y),1.6); // uv.y: 1 у головы, 0 на кончике
     vec3 c=mix(gold,hot,smoothstep(.55,.95,vUv.y));
     gl_FragColor=vec4(c,fade*(.55+n*.55)*o);`,
    { hot: C(FLARE, 1.3), gold: C(GOLD, 1.1) },
  );
// звёздная карта-телеграф: кромка, пятиконечная звезда из пяти хорд, узлы созвездия и «пыль»; граница чужой — красная
const chartMat = c =>
  shader(
    `vec2 p=vUv*2.-1.; float d=length(p); if(d>1.) discard;
     float rim=smoothstep(.014,.005,abs(d-.965));
     float pen=0.; for(int i=0;i<5;i++){ float ph=2.827427+float(i)*1.256637; pen=max(pen,smoothstep(.012,.004,abs(dot(p,vec2(cos(ph),sin(ph)))-.31))); }
     float pts=0.; for(int i=0;i<5;i++){ float ph=1.570796+float(i)*1.256637; pts=max(pts,smoothstep(.05,.014,length(p-vec2(cos(ph),sin(ph))*.86))); }
     vec2 cell=floor(p*9.), f=fract(p*9.)-.5;
     float dust=step(.93,h31(vec3(cell,3.)))*smoothstep(.09,.03,length(f));
     float fill=step(d,k)*(.04+.1*d*d);
     float al=clamp(rim+pen*.75+pts+dust*(.35+k*.5)+fill,0.,1.);
     gl_FragColor=vec4(mix(c,vec3(1.7),pts),al);`,
    { c: C(c, 1.1) },
    { add: false },
  );

// ---------------------------------------------------------------- базовые приёмы

/** Вспышка-звёздочка в точке: четырёхлучевой блик и разлёт искр. */
function twinkle(fx, x, y, z, s = 1) {
  fx.p(x, y, z, { c: FLARE, k: 1.35, tex: T.star, sz: 1.4 * s, l: 0.13, rot: R() * TAU });
  fx.p(x, y, z, { c: GOLD, k: 1.1, tex: T.glow, sz: 1.0 * s, l: 0.22, a: 0.6 });
  sparks(fx, x, y, z, Math.round(5 * s), 3.5 * s);
}
/** Искры: золотые штрихи и холодные точки. flat — низкий разлёт по земле. */
function sparks(fx, x, y, z, n, sp = 4, flat = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.5,
      v = sp * (0.6 + R() * 0.6),
      gold = i % 3 !== 1;
    fx.p(x, y, z, {
      c: gold ? GOLD : ICE,
      k: 1.6,
      tex: gold ? T.streak : T.dot,
      sz: gold ? 0.16 : 0.09,
      l: 0.3 + R() * 0.2,
      vx: Math.sin(a) * v,
      vz: Math.cos(a) * v,
      vy: flat ? 0.6 : 1.5 + R() * 2.2,
      g: 6,
      dr: 3,
      stretch: gold ? 0.25 : 0,
    });
  }
}
/** Плоская звезда вспышки на земле: раскрывается, проворачивается и гаснет. */
function groundStar(fx, x, z, r, n = 8, d = 0.42, rot = 0) {
  const m = model('burst' + n, () => [burstStar(n)]),
    mat = fadeMat();
  m.traverse(o => o.material && (o.material = mat));
  m.position.set(x, 0.16 + R() * 0.03, z);
  m.rotation.y = rot;
  m.scale.setScalar(0.01);
  fx.tw(m, d, k => {
    const e = easeOut(Math.min(1, k * 2.2));
    m.scale.set(r * (0.25 + e * 0.85), 1, r * (0.25 + e * 0.85));
    m.rotation.y = rot + k * 0.5;
    mat.opacity = 1 - k * k;
  });
}
/** Звёздный выжог: тень ночи и золотые трещины-созвездие (без копоти базового Бабаха). */
function scorch(fx, x, z, r, d = 2.6) {
  fx.decal(x, z, r * 0.72, decalTex('soft'), NIGHT, d, { a: 0.3, fade: 1.2 });
  fx.decal(x, z, r * 0.9, decalTex('crack'), GOLD, Math.min(d, 1.7), { add: 1, k: 1.35, spin: 0.3, a: 0.85 });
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
    fx.p(x + dx, y + dy, z + dz, { c: i % 3 ? GOLD : ICE, k: 1.4, tex: i % 4 ? T.dot : T.star, sz: 0.11, l: d, vx: -dx / d, vy: -dy / d, vz: -dz / d });
  }
}
// дуло с полумесяцем — точка, откуда вылетают звёзды
const muzzle = u => [u.x + Math.sin(u.face) * 0.95, 1.3 + (u.y || 0), u.z + Math.cos(u.face) * 0.95];

// ---------------------------------------------------------------- A: звёздная картечь

function starPellet(fx, p) {
  const g = new THREE.Group(),
    s = model('pellet', pellet);
  g.add(s);
  fx.g.add(g);
  let t = 0,
    acc = 0;
  const update = dt => {
    t += dt;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = Math.atan2(p.dx, p.dz);
    s.rotation.z = t * 22; // звезда крутится вокруг направления полёта
    if (!dt || fx.quiet) return;
    fx.p(p.x, p.y, p.z, { c: FLARE, k: 1.3, tex: T.glow, sz: 0.5, l: 0.05, a: 0.5 });
    acc += dt;
    while (acc > 0.02) {
      acc -= 0.02;
      fx.p(p.x - p.dx * 0.15, p.y, p.z - p.dz * 0.15, { c: GOLD, k: 1.5, tex: T.streak, sz: 0.2, l: 0.16, vx: -p.dx * 2, vz: -p.dz * 2, stretch: 0.3 });
      if (R() < 0.3) fx.p(p.x, p.y, p.z, { c: ICE, k: 1.6, tex: T.dot, sz: 0.08, l: 0.3, vy: 0.4 });
    }
  };
  update(0);
  return {
    update,
    end: hit => {
      fx.kill({ o: g });
      if (hit && !fx.quiet) twinkle(fx, p.x, p.y, p.z, 0.8);
    },
  };
}

// ---------------------------------------------------------------- E: комета

function comet(fx, p) {
  const g = new THREE.Group(),
    head = model('comet', cometHead),
    tail = new THREE.Mesh(tailGeo, tailMat()),
    halo = new THREE.Mesh(coreGeo, softMat(GOLD, 1, 0.3));
  halo.scale.setScalar(0.24);
  g.add(head, tail, halo);
  halo.material.userData.own = 1;
  fx.g.add(g);
  let t = 0,
    acc = 0;
  const update = dt => {
    t += dt;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = Math.atan2(p.dx, p.dz);
    head.rotation.z = t * 11;
    const len = 1.1 + Math.sin(t * 23) * 0.15;
    tail.scale.set(1 + Math.sin(t * 31) * 0.15, 1 + Math.cos(t * 27) * 0.15, len);
    tail.material.uniforms.t.value = t;
    halo.scale.setScalar(0.24 + Math.sin(t * 19) * 0.04);
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.03) {
      acc -= 0.03;
      const bx = p.x - p.dx * 0.5,
        bz = p.z - p.dz * 0.5;
      fx.p(bx, p.y, bz, { c: R() < 0.6 ? GOLD : ICE, k: 1.6, tex: R() < 0.25 ? T.star : T.dot, sz: 0.1, l: 0.4, vy: -0.6 });
      fx.puffs(bx, p.y, bz, NIGHT, 1, { sp: 0.3, sz: 0.32, l: 0.55, a: 0.26, k: 0.9, grow: 1.3 });
    }
  };
  update(0);
  return {
    update,
    end: hit => {
      fx.kill({ o: g });
      if (!hit || fx.quiet) return;
      twinkle(fx, p.x, p.y, p.z, 1.3);
    },
  };
}

const proj0 = F.proj;
F.proj = function (p) {
  if (!stars(p.own)) return proj0.call(this, p);
  return p.look === 'rocket' ? comet(this, p) : starPellet(this, p);
};

// ---------------------------------------------------------------- Q, R: падающие кометы

const lob0 = F.lob;
F.lob = function (x, z, tx, tz, Tm, look, c, own) {
  if (!stars(own)) return lob0.call(this, x, z, tx, tz, Tm, look, c, own);
  const fx = this,
    g = new THREE.Group(),
    head = model('comet', cometHead),
    tail = new THREE.Mesh(tailGeo, tailMat()),
    h = 3 + Math.hypot(tx - x, tz - z) * 0.18;
  g.add(head, tail);
  tail.material.userData.own = 1;
  let t = 0,
    wake = 0;
  fx.tw(g, Tm, (k, o, dt = 0) => {
    t += dt;
    // та же траектория, что у базовой бомбы: площадка взрыва ждёт её в конце
    g.position.set(x + (tx - x) * k, 0.9 + h * 4 * k * (1 - k) * 0.6 - k * 0.7, z + (tz - z) * k);
    DIR.set(tx - x, h * 4 * (1 - 2 * k) * 0.6 - 0.7, tz - z).normalize();
    TIP.copy(g.position).add(DIR);
    g.lookAt(TIP); // +Z группы — по движению, хвост (кончик на −Z) тянется назад
    head.rotation.z = t * 9;
    tail.material.uniforms.t.value = t;
    if (!dt || fx.quiet || (wake -= dt) > 0) return;
    wake = 0.035;
    fx.p(g.position.x, g.position.y, g.position.z, { c: R() < 0.6 ? GOLD : ICE, k: 1.6, tex: R() < 0.2 ? T.star : T.dot, sz: 0.12, l: 0.45, vy: -0.8 });
  });
  const hnd = fx.items[fx.items.length - 1];
  hnd.done = () => {
    if (fx.quiet) return;
    fx.p(g.position.x, 0.5, g.position.z, { c: FLARE, k: 1.5, tex: T.star, sz: 1.3, l: 0.14 });
    sparks(fx, g.position.x, 0.3, g.position.z, 5, 3, 1);
  };
};

// ---------------------------------------------------------------- R: звезда в клетке тикает перед взрывом

const megaBomb0 = F.megaBomb;
F.megaBomb = function (x, z, Tm, own) {
  if (!stars(own)) return megaBomb0.call(this, x, z, Tm, own);
  const fx = this,
    g = new THREE.Group(),
    core = model('core', coreStar),
    a = model('cageA', cageRing),
    b = model('cageB', cageRing),
    halo = new THREE.Mesh(coreGeo, softMat(GOLD, 1, 0.22));
  b.rotation.y = PI / 2;
  halo.scale.setScalar(0.52);
  g.add(core, a, b, halo);
  halo.material.userData.own = 1;
  g.scale.setScalar(1.35);
  g.position.set(x, 1.0, z);
  fx.g.add(g);
  let t = 0,
    acc = 0,
    tick = 0;
  const pulse = k => {
    // ближе к взрыву звезда пульсирует чаще и в последний миг сжимается
    const rate = 6 + k * 22,
      s = (0.9 + Math.sin(t * rate) * 0.08 * (0.4 + k)) * (1 - clamp01((k - 0.86) / 0.14) * 0.75);
    core.scale.set(s, s, s);
    halo.scale.setScalar(s * 0.52 * (1.1 + Math.sin(t * rate) * 0.12) * (1 - k * 0.25));
    halo.material.opacity = 0.22 + Math.max(0, Math.sin(t * rate)) * 0.2;
  };
  fx.tw(g, Tm, (k, o, dt = 0) => {
    t += dt;
    g.position.y = 1.0 + Math.sin(t * 2.2) * 0.07;
    core.rotation.y = t * (0.8 + k * 3);
    a.rotation.x = t * 1.3;
    a.rotation.z = t * 0.7;
    b.rotation.z = -t * 1.6;
    b.rotation.y = PI / 2 + t * 0.9;
    pulse(k);
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.05) {
      acc -= 0.05;
      gather(fx, x, 1.0, z, 1, 1.7, 0.4);
    }
    if ((tick -= dt) <= 0) {
      tick = Math.max(0.12, 0.36 - k * 0.24);
      fx.snd('tick', x, z);
    }
  });
  fx.wave(x, z, 1.6, GOLD, 0.5);
};

// ---------------------------------------------------------------- взрывы по площади

/** Звёздный всплеск: блик, звезда на земле, кольцо, искры и осколки-звёзды. */
function starburst(fx, x, z, r) {
  fx.p(x, 0.7, z, { c: FLARE, k: 1.3, tex: T.star, sz: r * 1.9, l: 0.15, rot: R() * TAU });
  fx.p(x, 0.6, z, { c: GOLD, k: 1.1, tex: T.glow, sz: r * 1.9, l: 0.26, a: 0.6 });
  groundStar(fx, x, z, r * 1.12, 8, 0.42, R() * TAU);
  fx.wave(x, z, r * 1.15, GOLD, 0.4);
  fx.ring(x, z, r * 0.7, FLARE, 0.3);
  sparks(fx, x, 0.35, z, Math.round(8 + r * 4), 2.2 + r * 1.6, 1);
  sparks(fx, x, 0.5, z, 6, 3);
  for (let i = 0; i < Math.round(4 + r * 3); i++) fx.ice.add(x, 0.3, z, i % 2 ? GOLD : FLARE, { sp: 2 + r, up: 4 + r * 1.5, sz: 0.08, l: 0.8 });
  scorch(fx, x, z, r * 0.9);
  fx.light(x, 1.8, z, GOLD, 55, 0.32);
  fx.shake(0.32, x, z);
  fx.snd('boom', x, z);
}

/** Сверхновая: белая вспышка, две звезды на земле, три кольца, купол-кольцо в воздухе, столб света, искры и угли. */
function supernova(fx, x, z, r) {
  fx.p(x, 1.2, z, { c: '#ffffff', k: 1.6, tex: T.star, sz: r * 3.2, l: 0.24, rot: R() * TAU });
  fx.p(x, 1.0, z, { c: FLARE, k: 1.4, tex: T.glow, sz: r * 3.0, l: 0.5, a: 0.9 });
  groundStar(fx, x, z, r * 1.25, 8, 0.62, R() * TAU);
  groundStar(fx, x, z, r * 0.85, 5, 0.5, R() * TAU);
  fx.wave(x, z, r * 1.18, GOLD, 0.55);
  fx.after(0.1, () => fx.wave(x, z, r * 0.9, FLARE, 0.45));
  fx.after(0.22, () => fx.ring(x, z, r * 1.32, ICE, 0.5, 0.5));
  // воздушное кольцо-купол: взлетает и расширяется
  const ring = new THREE.Mesh(haloGeo, softMat(FLARE, 1.2, 0.8));
  ring.position.set(x, 0.3, z);
  ring.scale.setScalar(0.2);
  fx.tw(ring, 0.6, k => {
    const e = easeOut(k);
    ring.scale.setScalar(r * (0.2 + e * 1.25));
    ring.position.y = 0.3 + e * 2.2;
    ring.material.opacity = 0.8 * (1 - k * k);
  });
  fx.pillar(x, z, r * 0.42, FLARE, 0.55, 9);
  fx.pillar(x, z, r * 0.22, GOLD, 0.75, 7);
  sparks(fx, x, 0.35, z, 28, r * 1.7, 1);
  sparks(fx, x, 0.8, z, 14, 5);
  for (let i = 0; i < 24; i++) fx.ice.add(x, 0.4, z, i % 3 ? GOLD : ICE, { sp: 3 + r, up: 5 + r * 2, sz: 0.1, l: 1.1 });
  // угли: остывающий след взрыва
  let acc = 0;
  fx.tw(new THREE.Object3D(), 1.6, (k, o, dt = 0) => {
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.07) {
      acc -= 0.07;
      const a = R() * TAU,
        q = R() * r;
      fx.p(x + Math.sin(a) * q, 0.15, z + Math.cos(a) * q, { c: R() < 0.7 ? GOLD : ICE, k: 1.6, tex: R() < 0.3 ? T.star : T.dot, sz: 0.1 + R() * 0.08, l: 1.1, vy: 0.8 + R() * 0.9, vx: (R() - 0.5) * 0.4, vz: (R() - 0.5) * 0.4 });
    }
  });
  scorch(fx, x, z, r, 3.4);
  fx.light(x, 2.4, z, FLARE, 85, 0.6);
  fx.shake(0.8, x, z);
  fx.snd('boom', x, z);
  fx.snd('ult', x, z);
}

const boom0 = F.boom;
F.boom = function (x, z, r, c, kind, hero, own) {
  if (kind !== 'fire' || !stars(own)) return boom0.call(this, x, z, r, c, kind, hero, own);
  if (this.quiet) {
    this.flash(x, 0.7, z, GOLD, r * 1.4, 0.16); // на минималках взрыв обозначают вспышка и декаль
    this.decal(x, z, r * 0.72, decalTex('soft'), NIGHT, 2.2, { a: 0.3 });
    return;
  }
  if (r > 2.5) supernova(this, x, z, r);
  else starburst(this, x, z, r);
};

// ---------------------------------------------------------------- телеграф, замах, заряд

const tele0 = F.tele;
F.tele = function (x, z, r, Tm, c, own) {
  if (!stars(own)) return tele0.call(this, x, z, r, Tm, c, own);
  const m = new THREE.Mesh(quad, chartMat(isFoe(this, own) ? FOE : GOLD));
  m.position.set(x, 0.14, z);
  m.scale.set(r, 1, r);
  let t = 0;
  return this.tw(m, Tm + 0.02, (k, q, dt = 0) => {
    m.material.uniforms.k.value = k;
    m.material.uniforms.t.value = t += dt;
  });
};

const charge0 = F.charge;
F.charge = function (u, d) {
  if (!stars(u)) return charge0.call(this, u, d);
  const m = new THREE.Mesh(quad, chartMat(GOLD));
  this.tw(m, d, (k, q, dt = 0) => {
    m.position.set(u.x, 0.14, u.z);
    const s = 2.1 - k * 0.5;
    m.scale.set(s, 1, s);
    m.rotation.y += (dt || 0) * (1.5 + k * 6);
    m.material.uniforms.k.value = k * 0.6;
    m.material.uniforms.o.value = Math.min(1, k * 5) * (1 - k * k);
  });
};

const castStart0 = F.castStart;
F.castStart = function (u, k, w) {
  if (!stars(u)) return castStart0?.call(this, u, k, w);
  if (this.quiet || k === 'F') return;
  const d = Math.max(0.1, w),
    [x, y, z] = muzzle(u);
  gather(this, x, y, z, k === 'R' ? 40 : k === 'A' ? 5 : 18, k === 'A' ? 0.6 : 1.5, d);
};

// ---------------------------------------------------------------- выпуск способности

/** F: звезда выстреливает из-под ног, за полётом тянется звёздная пыль, приземление — маленький всплеск. */
function launchTrail(fx, u) {
  let t = 0,
    out = 0,
    wake = 0;
  const h = fx.tw(new THREE.Group(), 2.6, (_, o, dt = 0) => {
    t += dt;
    const on = !!u.leap && !u.dead && !u.falling;
    out = on ? 0 : out + dt;
    if (out > 0.04 && t > 0.08) {
      groundStar(fx, u.x, u.z, 1.2, 8, 0.35, R() * TAU);
      fx.wave(u.x, u.z, 1.4, GOLD, 0.35);
      sparks(fx, u.x, 0.3, u.z, 6, 3, 1);
      return h.end();
    }
    if (!on || fx.quiet || (wake -= dt) > 0) return;
    wake = 0.035;
    const y = (u.y || 0) + 0.15;
    fx.p(u.x, y, u.z, { c: GOLD, k: 1.2, tex: T.glow, sz: 0.9, l: 0.06, a: 0.6 });
    for (let i = 0; i < 2; i++)
      fx.p(u.x + (R() - 0.5) * 0.5, y + R() * 0.3, u.z + (R() - 0.5) * 0.5, { c: R() < 0.7 ? GOLD : ICE, k: 1.6, tex: R() < 0.3 ? T.star : T.dot, sz: 0.1 + R() * 0.1, l: 0.55, vy: -1.4, g: 2, vx: (R() - 0.5) * 0.6, vz: (R() - 0.5) * 0.6 });
  });
  groundStar(fx, u.x, u.z, 2.1, 8, 0.45);
  fx.wave(u.x, u.z, 2.2, GOLD, 0.45);
  sparks(fx, u.x, 0.25, u.z, 14, 4.5, 1);
  fx.light(u.x, 0.8, u.z, GOLD, 50, 0.3);
}

const cast0 = F.cast;
F.cast = function (u, k) {
  if (!stars(u)) return cast0.call(this, u, k);
  if (this.quiet) return;
  const fx = this,
    f = u.face,
    [x, y, z] = muzzle(u);
  if (k === 'A') {
    fx.p(x, y, z, { c: FLARE, k: 1.4, tex: T.star, sz: 1.0, l: 0.11, rot: R() * TAU });
    sparks(fx, x, y, z, 4, 3);
  } else if (k === 'Q') {
    fx.p(x, y + 0.3, z, { c: FLARE, k: 1.4, tex: T.star, sz: 1.3, l: 0.18, rot: R() * TAU });
    fx.p(x, y + 0.3, z, { c: GOLD, k: 1.1, tex: T.glow, sz: 1.1, l: 0.26, a: 0.55 });
    sparks(fx, x, y + 0.3, z, 10, 5);
    fx.light(x, y, z, GOLD, 26, 0.25);
  } else if (k === 'E') {
    fx.p(x, y, z, { c: FLARE, k: 1.6, tex: T.star, sz: 1.5, l: 0.15, rot: R() * TAU });
    for (let i = 0; i < 6; i++) fx.p(x, y + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, { c: GOLD, k: 1.6, tex: T.streak, sz: 0.2, l: 0.22, vx: Math.sin(f) * 7, vz: Math.cos(f) * 7, stretch: 0.3 });
  } else if (k === 'F') launchTrail(fx, u);
  else if (k === 'R') {
    fx.p(x, y + 0.4, z, { c: '#ffffff', k: 1.6, tex: T.star, sz: 2.6, l: 0.22, rot: R() * TAU });
    fx.p(x, y + 0.4, z, { c: FLARE, k: 1.3, tex: T.glow, sz: 2.2, l: 0.4, a: 0.85 });
    fx.pillar(u.x, u.z, 0.5, FLARE, 0.45, 6);
    sparks(fx, x, y + 0.4, z, 14, 6);
    fx.light(x, 2, z, FLARE, 60, 0.5);
  }
};

// ---------------------------------------------------------------- попадание, смерть, добивание

const impact0 = F.impact;
F.impact = function (x, y, z, hero, strong, by) {
  if (!stars(by)) return impact0.call(this, x, y, z, hero, strong, by);
  if (this.quiet) return;
  twinkle(this, x, y, z, strong ? 1.3 : 1);
};

const death0 = F.death;
F.death = function (u, cause) {
  death0.call(this, u, cause);
  if (!stars(u) || this.quiet || cause === 'fall') return;
  for (let i = 0; i < 10; i++) this.ice.add(u.x, 0.9, u.z, i % 2 ? GOLD : ICE, { sp: 3.5, up: 5, sz: 0.09, l: 1 });
  this.p(u.x, 1, u.z, { c: FLARE, k: 1.6, tex: T.star, sz: 2.2, l: 0.25 });
};

/** Фирменное добивание: поверженный взлетает в небо новой падающей звездой (зеркально Бездне Нереи). */
F.starsKill = function (x, z) {
  if (this.quiet) return;
  const fx = this,
    g = new THREE.Group(),
    s = model('comet', cometHead),
    tail = new THREE.Mesh(tailGeo, tailMat());
  g.add(s, tail);
  tail.scale.set(1.3, 1.3, 1.6);
  tail.rotation.x = -PI / 2; // хвост вниз, пока звезда идёт вверх
  tail.material.userData.own = 1;
  g.position.set(x, 0.4, z);
  fx.g.add(g);
  fx.wave(x, z, 1.7, GOLD, 0.5);
  fx.p(x, 0.7, z, { c: FLARE, k: 1.6, tex: T.star, sz: 2, l: 0.35, rot: R() * TAU });
  sparks(fx, x, 0.4, z, 10, 4, 1);
  fx.light(x, 1.2, z, GOLD, 40, 0.9);
  fx.snd('time', x, z);
  let t = 0;
  fx.tw(g, 1.5, (k, o, dt = 0) => {
    t += dt;
    g.position.set(x, 0.4 + k * k * k * 9.6, z); // первые полсекунды звезда ещё у тела
    s.rotation.y = t * 9;
    s.rotation.x = t * 6;
    g.scale.setScalar(1.6 - k * 0.9); // крупная у тела, в небо уходит маленькой
    tail.material.uniforms.t.value = t;
    if (dt <= 0) return;
    for (let i = 0; i < 2; i++)
      fx.p(x + (R() - 0.5) * 0.35, g.position.y, z + (R() - 0.5) * 0.35, { c: R() < 0.7 ? GOLD : ICE, k: 1.6, tex: R() < 0.25 ? T.star : T.dot, sz: 0.1 + R() * 0.08, l: 0.6, vy: -1.6, vx: (R() - 0.5) * 0.8, vz: (R() - 0.5) * 0.8 });
  });
  // наверху вспыхивает новая звезда
  fx.after(1.25, () => {
    fx.p(x, 9.6, z, { c: '#ffffff', k: 1.6, tex: T.star, sz: 2.6, l: 0.6, rot: R() * TAU });
    fx.p(x, 9.6, z, { c: ICE, k: 1.4, tex: T.glow, sz: 2.2, l: 0.9, a: 0.8 });
    fx.snd('ice', x, z);
  });
};
