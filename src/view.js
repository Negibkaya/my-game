// Отображение юнитов: риг, ауры героев, щиты, статусы, метки на земле.
import * as THREE from 'three';
import { Rig } from './models.js';
import { HEROES } from './heroes.js';
import { THEME } from './fx.js';
import { T, col, Trail, shader, shieldMat, runeTex } from './vfx.js';
import { lathe, tube, feather, gem, torus, ball, rbox, crystal, bake, inst, toon, outlineMat } from './modelkit.js';

const R = Math.random, PI = Math.PI, TAU = PI * 2, range = n => Array.from({ length: n }, (_, i) => i), V = () => new THREE.Vector3();
const ringG = new THREE.RingGeometry(.64, .74, 48).rotateX(-PI / 2), ringT = new THREE.RingGeometry(.62, .8, 48).rotateX(-PI / 2), dome = new THREE.IcosahedronGeometry(1, 4), quad = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
const arrow = (() => { const s = new THREE.Shape(); s.moveTo(0, 1.55); s.lineTo(.26, 1.1); s.lineTo(0, 1.2); s.lineTo(-.26, 1.1); return new THREE.ShapeGeometry(s).rotateX(PI / 2); })();
const pm = { toon: toon(), glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), line: outlineMat(.018) };
const cache = {};
const model = (key, parts) => inst(cache[key] ??= bake(parts()), pm);
const additive = (c, k = 1.5, o = 1) => new THREE.MeshBasicMaterial({ color: col(c, Math.min(1.2, k)), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });

// ---------- ауры: постоянная «живая» деталь каждого героя ----------
const pa = V(), pb = V();
export function aura(fx, rig, hero, dt, s = {}) {
  if (fx.quiet || dt <= 0) return;
  rig.auraT = (rig.auraT || 0) + dt; const x = s.x || 0, y = s.y || 0, z = s.z || 0, sc = rig.scale;
  const every = (key, sec) => { const k = 'a' + key; rig[k] = (rig[k] ?? R() * sec) - dt; if (rig[k] > 0) return false; rig[k] = sec * (.7 + R() * .6); return true; };
  const hand = h => h.getWorldPosition(pa);
  const around = (r, h0, h1) => { const a = R() * TAU; return [x + Math.cos(a) * r, y + h0 + R() * (h1 - h0), z + Math.sin(a) * r]; };
  switch (rig.spec.aura) {
    case 'nimba': { // под парящей Нимба мерцает квадратный след
      if (every(1, 1.1)) fx.nimSquare(x, z, .55 * sc, HEROES[hero].c, .9, .35, y + .11, .8);
      break;
    }
    case 'storm': {
      rig.hold.point(rig.spec.tip, pa);
      fx.p(pa.x, pa.y, pa.z, { c: '#8fe9ff', tex: T.glow, sz: .55 + Math.sin(rig.auraT * 13) * .08, l: .05, a: .7 });
      if (every(1, .32)) fx.arc(pa.clone(), pb.set(pa.x + (R() - .5) * .8, pa.y + (R() - .5) * .8, pa.z + (R() - .5) * .8).clone(), '#8fe4ff', .022, .09, { depth: 3, branch: 0, amp: .45 });
      if (every(2, .16)) fx.p(...around(.55, .1, 1.6), { c: R() < .7 ? '#8fe4ff' : '#ffe27a', tex: T.star, sz: .18, l: .35, k: 1.6 });
      break;
    }
    case 'rocks': {
      for (let i = 0; i < 3; i++) { const a = rig.auraT * .9 + i * 2.09; fx.p(x + Math.cos(a) * .95 * sc, y + .45 + Math.sin(rig.auraT * 2 + i * 2) * .22 + i * .2, z + Math.sin(a) * .95 * sc, { c: '#7a7480', k: 1, tex: T.chip, sz: .22, l: .045, rot: a * 2 }, true); }
      if (every(1, .2)) fx.p(x + (R() - .5) * .4, y + .9 + R() * .3, z + (R() - .5) * .4, { c: '#ff8a2a', tex: T.dot, sz: .12, l: .8, vy: .9, k: 1.8 });
      break;
    }
    case 'swamp': {
      if (every(1, .45)) fx.p(...around(.55, .1, .5), { c: '#b8f4d0', tex: T.bubble, sz: .18, l: 1, vy: .6, grow: .4, a: .8 });
      for (let i = 0; i < 2; i++) { const t = rig.auraT * (2.3 + i) + i * 3; fx.p(x + Math.cos(t) * .9, y + 1.5 + Math.sin(t * 2.7) * .25, z + Math.sin(t * 1.3) * .9, { c: '#d8ff6a', tex: T.dot, sz: .13, l: .12, k: 1.5 }); }
      break;
    }
    case 'frost': {
      if (every(1, .1)) fx.p(...around(.4 + R() * .6, .6, 2.1), { c: '#e8fbff', tex: T.snow, sz: .12 + R() * .12, l: 1.3, vy: -.45, vx: (R() - .5) * .3, spin: 2 });
      if (every(2, .14)) fx.p(...around(.4, .03, .15), { c: '#cfeeff', k: 1, tex: T.smoke, sz: .5, l: 1, grow: .8, a: .28 }, true);
      break;
    }
    case 'fire': {
      for (const h of [rig.handR, rig.handL]) {
        h.getWorldPosition(pa); pa.y -= .02;
        if (every(h === rig.handR ? 1 : 2, .045)) fx.p(pa.x + (R() - .5) * .08, pa.y + .06, pa.z + (R() - .5) * .08, { c: R() < .6 ? '#ff7a1f' : '#ffc04a', tex: T.flame, sz: .42, l: .28, vy: 1.5, rot: (R() - .5) * .5, k: 1.3 });
        fx.p(pa.x, pa.y, pa.z, { c: '#ff8a2a', tex: T.glow, sz: .55, l: .04, a: .55 });
      }
      if (every(3, .2)) fx.p(...around(.45, .2, 1), { c: '#ffd76a', tex: T.dot, sz: .1, l: .9, vy: 1, k: 1.8 });
      break;
    }
    case 'fuse': {
      rig.body.updateWorldMatrix(true, false); pa.set(-.05, .76, -.38).applyMatrix4(rig.body.matrixWorld);
      if (every(1, .05)) fx.p(pa.x, pa.y, pa.z, { c: '#ffd76a', tex: T.streak, sz: .08, l: .2, vx: (R() - .5) * 3, vy: R() * 2.5, vz: (R() - .5) * 3, g: 9, stretch: .3, k: 2 });
      fx.p(pa.x, pa.y, pa.z, { c: '#ffb13c', tex: T.star, sz: .25 + R() * .15, l: .04, rot: R() * 6 });
      if (every(2, .3)) fx.p(pa.x, pa.y + .1, pa.z, { c: '#8a8090', k: 1, tex: T.smoke, sz: .25, l: .9, vy: .7, grow: 1.4, a: .4 }, true);
      break;
    }
    case 'shadow': {
      if (every(1, .09)) fx.p(...around(.32, .05, .35), { c: R() < .6 ? '#2a1c44' : '#4a3080', k: 1, tex: T.smoke, sz: .5, l: .8, vy: .45, grow: .9, a: .42, spin: 2 }, true);
      for (const h of [rig.handR, rig.handL]) if (every(h === rig.handR ? 2 : 3, .12)) { hand(h); fx.p(pa.x, pa.y, pa.z, { c: '#b388ff', tex: T.dot, sz: .15, l: .4, vy: .5 }); }
      break;
    }
    case 'leaves': {
      if (every(1, .24)) { const a = R() * TAU; fx.p(x + Math.cos(a) * .7, y + .3 + R() * 1.4, z + Math.sin(a) * .7, { c: R() < .5 ? '#9fd45a' : '#cfe86a', k: 1, tex: T.leaf, sz: .2, l: 1.4, vx: -Math.sin(a) * 1.1, vz: Math.cos(a) * 1.1, vy: -.2, spin: 7 }, true); }
      if (every(2, .2)) fx.p(...around(.5, .2, 1.5), { c: '#9df0b4', tex: T.dot, sz: .11, l: .8, vy: .5 });
      break;
    }
    case 'phoenix': {
      // языки пламени вдоль клинка огненного меча
      if (every(3, .035)) { rig.hold.point(.22 + R() * .72, pa); fx.p(pa.x, pa.y, pa.z, { c: R() < .6 ? '#ff6a1a' : '#ffc04a', tex: T.flame, sz: .24 * sc, l: .24, vy: 1.1, rot: (R() - .5) * .6, k: 1.25 }); }
      rig.hold.point(.55, pa); fx.p(pa.x, pa.y, pa.z, { c: '#ff8a2a', tex: T.glow, sz: .7, l: .04, a: .35 });
      if (every(1, .08)) fx.p(...around(.55, .2, 1.4), { c: R() < .5 ? '#ffb23c' : '#ffe08a', tex: T.dot, sz: .11, l: .9, vy: .9, k: 1.8 });
      if (every(2, .7)) fx.p(...around(.6, 1, 1.6), { c: R() < .5 ? '#ffd76a' : '#ff8a3c', tex: T.feather, sz: .28, l: 1.6, vy: -.4, spin: 3, k: 1.1 });
      break;
    }
    case 'time': {
      for (let i = 0; i < 2; i++) { const a = rig.auraT * 1.8 + i * PI; fx.p(x + Math.cos(a) * .8, y + .5 + Math.sin(rig.auraT * 1.3 + i) * .35, z + Math.sin(a) * .8, { c: '#ffd070', tex: T.dot, sz: .2, l: .4, k: 1.6 }); }
      if (every(1, .4)) fx.p(...around(.6, .3, 1.6), { c: '#ffc65c', tex: T.rune, sz: .2, l: 1, vy: .4 });
      break;
    }
    case 'souls': {
      if (every(1, .11)) fx.p(...around(.45, .05, .6), { c: '#4ae89a', tex: T.flame, sz: .34, l: .7, vy: .9, a: .6, rot: 0 });
      if (every(2, 1.1)) fx.p(...around(.7, .9, 1.5), { c: '#c8ffe0', tex: T.skull, sz: .28, l: 1.4, vy: .45, a: .65 });
      break;
    }
    case 'steam': {
      rig.body.updateWorldMatrix(true, false);
      if (every(1, .13)) { pa.set(R() < .5 ? -.26 : -.04, .48, -.42).applyMatrix4(rig.body.matrixWorld); fx.p(pa.x, pa.y, pa.z, { c: '#e8eef4', k: 1, tex: T.smoke, sz: .28, l: .8, vy: 1.3, grow: 1.6, a: .42 }, true); }
      if (every(2, 1.3)) fx.sparks(x, y + .5, z, '#8ff0ff', 3, { sp: 3, sz: .09 });
      break;
    }
    case 'void': {
      for (let i = 0; i < 3; i++) { const a = -rig.auraT * 2.2 + i * 2.09; fx.p(x + Math.cos(a) * .62, y + .28 + i * .06, z + Math.sin(a) * .62, { c: i % 2 ? '#c48cff' : '#ff8a5c', tex: T.dot, sz: .17, l: .35, k: 1.6 }); }
      if (every(1, .18)) fx.p(...around(.45, 0, .4), { c: '#c48cff', tex: T.star, sz: .2, l: .7, vy: 1.1 });
      break;
    }
  }
}

// ---------- щиты и баффы ----------
function magnetShield() {
  const g = new THREE.Group(), mat = shieldMat('#2ab8ff', '#bff4ff', 1), m = new THREE.Mesh(dome, mat); m.scale.setScalar(1.22); m.position.y = .85; g.add(m);
  const rings = [0, 1].map(i => { const r = new THREE.Group(); r.add(model('magring' + i, () => [torus('#8f9bb0', 1.34, .028, [0, 0, 0], { m: 1, r: [PI / 2, 0, 0], seg: 64 }), ...range(4).flatMap(j => { const a = j * PI / 2 + i * .6, p = [Math.sin(a) * 1.34, 0, Math.cos(a) * 1.34]; return [rbox('#c58a45', .2, .15, .13, p, { r: [0, a, 0], m: 1 }), ball(i ? '#ff8a4c' : '#58e0ff', [p[0] * 1.07, 0, p[2] * 1.07], .048, { g: 1.9 })]; })])); r.position.y = .85; g.add(r); return r; });
  return { g, mats: [mat], step(dt, t, fx, p) { mat.uniforms.t.value += dt; rings[0].rotation.set(.38, t * 3.2, .2); rings[1].rotation.set(-.45, -t * 2.6, -.3); if (R() < dt * 14) { const a = R() * TAU, b = a + (R() - .5) * 1.6; fx.arc(new THREE.Vector3(p.x + Math.cos(a) * 1.25, p.y + .3 + R(), p.z + Math.sin(a) * 1.25), new THREE.Vector3(p.x + Math.cos(b) * 1.25, p.y + .3 + R() * 1.2, p.z + Math.sin(b) * 1.25), '#8ff0ff', .028, .1, { depth: 3, branch: 0, amp: .35 }); } } };
}
function solarShield() {
  const g = new THREE.Group(), mat = shieldMat('#ff8a2a', '#ffe9a0', 2), m = new THREE.Mesh(dome, mat); m.scale.setScalar(1.2); m.position.y = .85; g.add(m);
  const wings = new THREE.Group(); wings.add(model('solarwings', () => range(16).flatMap(i => { const a = i / 16 * TAU, p = [Math.sin(a) * 1.32, .5, Math.cos(a) * 1.32]; return [feather(i % 2 ? '#ffd76a' : '#ff9a3c', i % 2 ? .9 : 1.1, .34, { p, r: [-.22, a, .35], g: 1.15 }), feather('#fff6e4', .5, .2, { p: [p[0] * 1.02, .52, p[2] * 1.02], r: [-.25, a, .35], g: 1.05 })]; }))); g.add(wings);
  const halo = new THREE.Group(); halo.add(model('solarhalo', () => [torus('#ffd76a', .48, .035, [0, 0, 0], { g: 1.5, seg: 48 }), torus('#fff6c8', .36, .012, [0, 0, 0], { g: 1.7 }), ...range(12).map(i => { const a = i / 12 * TAU; return crystal('#ffe9a0', [Math.sin(a) * .5, Math.cos(a) * .5, 0], [Math.sin(a) * (i % 2 ? .72 : .9), Math.cos(a) * (i % 2 ? .72 : .9), 0], .05, { g: 1.5 }); }), ball('#fff4c0', [0, 0, 0], .11, { g: 1.8 })])); halo.position.y = 2.55; g.add(halo);
  return { g, mats: [mat], step(dt, t, fx, p, cam) { mat.uniforms.t.value += dt; wings.rotation.y = t * 2.4; const f = 1 + Math.sin(t * 9) * .04; wings.scale.set(f, 1, f); if (cam) halo.quaternion.copy(cam.quaternion); if (R() < dt * 30) { const a = R() * TAU; fx.p(p.x + Math.cos(a) * 1.2, p.y + .15, p.z + Math.sin(a) * 1.2, { c: '#ff9a2a', tex: T.flame, sz: .5, l: .45, vy: 2, rot: 0 }); } } };
}
function powerBuff() { // руна двойного урона
  const g = new THREE.Group(), rune = new THREE.Mesh(quad, additive('#3f8bff', 1.5)); rune.material.map = runeTex(6, 12, 1); rune.scale.set(1.15, 1, 1.15); rune.position.y = .1; g.add(rune);
  const blades = range(3).map(() => { const b = model('powerblade', () => [crystal('#cfe8ff', [0, 0, 0], [0, .62, 0], .11, { g: 1.5, c2: '#2f6bff' }), crystal('#6db7ff', [0, 0, 0], [0, -.22, 0], .08, { g: 1.3 }), torus('#f2c14b', .1, .028, [0, 0, 0], { r: [PI / 2, 0, 0], m: 1 })]); g.add(b); return b; });
  return { g, mats: [rune.material], step(dt, t, fx, p) { rune.rotation.y += dt * 2.5; blades.forEach((b, i) => { const a = t * 3 + i * 2.09; b.position.set(Math.cos(a) * 1.02, .9 + Math.sin(t * 4 + i * 2) * .18, Math.sin(a) * 1.02); b.rotation.set(Math.sin(a) * .25, -a, -Math.cos(a) * .25); }); if (R() < dt * 22) fx.p(p.x + (R() - .5) * 1.1, p.y + R() * .6, p.z + (R() - .5) * 1.1, { c: '#6db7ff', tex: T.streak, sz: .14, l: .5, vy: 3, stretch: .2, k: 1.8 }); } };
}
function iceBlock() {
  const g = new THREE.Group();
  const mat = shader(`float fr=pow(1.-abs(dot(vN,vV)),2.); vec3 c=mix(vec3(.18,.5,.85),vec3(.75,.95,1.25),clamp(fr+vP.y*.35,0.,1.)); float sp=step(.94,h31(floor(vP*13.)+floor(t*6.))); gl_FragColor=vec4(c+fr*.5+sp,(.3+fr*.55+sp*.6)*o);`, {}, { add: false, side: THREE.FrontSide });
  const shape = new THREE.LatheGeometry([[.001, 0], [.8, .08], [1, .66], [.001, 1]].map(p => new THREE.Vector2(...p)), 6).toNonIndexed(); shape.computeVertexNormals();
  const add = (x, z, w, h, rx, rz, ry) => { const m = new THREE.Mesh(shape, mat); m.position.set(x, -.04, z); m.scale.set(w, h, w); m.rotation.set(rx, ry, rz); g.add(m); };
  add(0, 0, .66, 2.25, 0, 0, .3); range(7).forEach(i => { const a = i / 7 * TAU; add(Math.cos(a) * .55, Math.sin(a) * .55, .2 + (i % 3) * .05, .75 + (i % 4) * .22, Math.sin(a) * .42, -Math.cos(a) * .42, i); });
  return { g, mats: [mat], step(dt, t, fx, p) { mat.uniforms.t.value += dt; if (R() < dt * 10) fx.p(p.x + (R() - .5) * 1.2, p.y + R() * 1.8, p.z + (R() - .5) * 1.2, { c: '#ffffff', tex: T.star, sz: .3, l: .3 }); } };
}
function stunStars() {
  const g = new THREE.Group(), halo = new THREE.Mesh(new THREE.TorusGeometry(.46, .012, 6, 40).rotateX(PI / 2), additive('#ffe27a', 1.2, .8)); g.add(halo);
  const stars = range(4).map(i => { const s = model('stunstar' + (i % 2), () => [...range(5).map(k => { const a = k * TAU / 5; return crystal(i % 2 ? '#ffffff' : '#ffe27a', [0, 0, 0], [Math.sin(a) * .17, Math.cos(a) * .17, 0], .05, { g: 1.6 }); })]); g.add(s); return s; });
  g.position.y = 2.15;
  return { g, mats: [halo.material], step(dt, t) { stars.forEach((s, i) => { const a = t * 5 + i * PI / 2; s.position.set(Math.cos(a) * .46, Math.sin(a * 2) * .07, Math.sin(a) * .46); s.rotation.set(0, PI / 4, t * 6 + i); }); } };
}
function phoenixEgg() {
  const g = new THREE.Group();
  const nest = model('nest', () => [...range(22).map(i => { const a = i * 2.4, r = .52 + (i % 3) * .06, y = .06 + (i % 5) * .035; return tube(['#8a5a34', '#6a4028', '#a9713d'][i % 3], [[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a + .6) * (r + .06), y + .05, Math.sin(a + .6) * (r + .06)], [Math.cos(a + 1.3) * r, y + (i % 2) * .07, Math.sin(a + 1.3) * r]], .035, .012); }), ...range(14).map(i => { const a = i / 14 * TAU; return feather(i % 2 ? '#ff8a3c' : '#ffd76a', .42, .17, { p: [Math.cos(a) * .5, .2, Math.sin(a) * .5], r: [-1.25, PI / 2 - a, 0] }); })]);
  g.add(nest);
  const prof = range(17).map(i => { const t = i / 16, a = t * PI; return [Math.sin(a) * (.52 - .09 * t) + .001, -Math.cos(a) * .66]; });
  const shellMat = shader(`vec3 p=vP*4.2; vec3 i=floor(p); float d1=9., d2=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 c=i+vec3(x,y,z); vec3 q=c+vec3(h31(c),h31(c+7.3),h31(c+19.1)); float d=distance(p,q); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; }
    float crack=smoothstep(.02+k*.13,0.,d2-d1); float reveal=step(1.-k*1.15-.12, fbm(vP*2.2)); crack*=reveal;
    float lit=.55+.5*max(0.,dot(vN,normalize(vec3(-.4,.7,.6)))); vec3 base=mix(vec3(.82,.42,.18),vec3(.98,.86,.62),smoothstep(-.6,.6,vP.y+(fbm(vP*6.)-.5)*.3)); base*=lit; base+=pow(max(0.,dot(vN,normalize(normalize(vec3(-.4,.7,.6))+vV))),30.)*.5;
    float fr=pow(1.-abs(dot(vN,vV)),2.5); float pulse=.75+.25*sin(t*(4.+k*12.));
    vec3 c=mix(base, vec3(2.4,1.1,.25)*pulse, crack) + vec3(1.2,.45,.08)*fr*(.3+k)*pulse; gl_FragColor=vec4(c,1.);`, {}, { add: false, side: THREE.FrontSide });
  shellMat.transparent = false; shellMat.depthWrite = true;
  const egg = new THREE.Group(), shell = new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 40), shellMat); shell.castShadow = true; egg.add(shell, new THREE.Mesh(shell.geometry, additive('#ff7a2e', 1, .12))); egg.children[1].scale.setScalar(1.09);
  egg.add(model('eggbands', () => [...[[-.34, .442], [.2, .452]].flatMap(([y, r]) => [torus('#f2c14b', r, .024, [0, y, 0], { r: [PI / 2, 0, 0], m: 1, seg: 48 }), ...range(10).map(i => { const a = i / 10 * TAU; return gem(i % 2 ? '#ff5a2a' : '#ffd76a', [Math.sin(a) * (r + .025), y, Math.cos(a) * (r + .025)], [.04, .06, .025], { g: 1.6, r: [0, a, 0] }); })]), ...range(5).flatMap(i => { const a = i / 5 * TAU, r = .475; return [-1, 1].map(s => tube('#f2c14b', [[Math.sin(a) * r, -.3, Math.cos(a) * r], [Math.sin(a + s * .28) * .52, -.1, Math.cos(a + s * .28) * .52], [Math.sin(a + s * .12) * .49, .1, Math.cos(a + s * .12) * .49], [Math.sin(a) * .475, .16, Math.cos(a) * .475]], .017, .008, { m: 1 })); })]));
  egg.position.y = .78; g.add(egg);
  const runes = new THREE.Mesh(quad, additive('#ff8a2a', 1.3)); runes.material.map = runeTex(8, 24, 1); runes.position.y = .05; runes.scale.set(1.3, 1, 1.3); g.add(runes);
  let et = 0, acc = 0;
  return {
    g, mats: [shellMat, runes.material], step(dt, t, fx, p, cam, u) {
      et += dt; acc += dt; const k = Math.min(1, Math.max(0, 1 - u.eggT / 5));
      egg.rotation.z = Math.sin(et * (3 + k * 7)) * (.03 + k * .13); egg.rotation.x = Math.cos(et * (2.3 + k * 5)) * (.02 + k * .08); const s = 1 + Math.sin(et * (2 + k * 6)) * .03 * (.4 + k); egg.scale.set(s, s, s);
      shellMat.uniforms.k.value = k; shellMat.uniforms.t.value += dt; runes.rotation.y += dt * (.6 + k * 3);
      while (acc > .06 - k * .035) { acc -= .06 - k * .035; const a = R() * TAU; fx.p(p.x + Math.cos(a) * .55, p.y + .15 + R() * .3, p.z + Math.sin(a) * .55, { c: R() < .5 ? '#ff6a1a' : '#ffc04a', tex: T.flame, sz: .45 + k * .45, l: .5, vy: 1.6 + k * 2, rot: 0, a: .5 + k * .4 }); if (R() < .3) fx.p(p.x + Math.cos(a) * .8, p.y + .2, p.z + Math.sin(a) * .8, { c: '#ffd76a', tex: R() < .25 ? T.feather : T.dot, sz: .16, l: 1.1, vy: 1.4, spin: 4, k: 1.6 }); }
    },
  };
}
const MAKE = { magnet: magnetShield, solar: solarShield, power: powerBuff, ice: iceBlock, stars: stunStars, egg: phoenixEgg };

export class UnitView {
  constructor(u, scene, color, me) {
    this.u = u; this.me = me; this.scene = scene; this.rig = new Rig(u.hero); this.g = new THREE.Group(); this.g.add(this.rig.root); scene.add(this.g); this.color = color;
    this.ringM = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: me ? .95 : .7, depthWrite: false, side: THREE.DoubleSide }); this.ring = new THREE.Mesh(me ? ringT : ringG, this.ringM); this.ring.position.y = .09; this.g.add(this.ring);
    if (me) { this.arr = new THREE.Mesh(arrow, this.ringM); this.arr.position.y = .1; this.g.add(this.arr); }
    this.fxo = {}; this.a = 1; this.px = u.x; this.pz = u.z; this.dead = 0; this.casted = null; this.flashWas = 0;
  }
  // эффект создаётся при первом включении и плавно появляется
  toggle(name, on, dt, fx) {
    let e = this.fxo[name];
    if (!e) { if (!on) return; e = this.fxo[name] = MAKE[name](); e.k = 0; this.g.add(e.g); }
    if (on && !e.on) e.k = 0; e.on = on; e.g.visible = on; if (!on) return;
    e.k = Math.min(1, e.k + dt * 7); const s = 1 + 2.7 * (e.k - 1) ** 3 + 1.7 * (e.k - 1) ** 2; e.g.scale.setScalar(Math.max(.01, s));
    e.step(dt, this.rig.t, fx, this.g.position, fx.cam, this.u);
  }
  update(dt, fx) {
    const u = this.u, g = this.g, rig = this.rig, sp = dt > 0 ? Math.hypot(u.x - this.px, u.z - this.pz) / dt : 0; this.px = u.x; this.pz = u.z; this.sp = (this.sp || 0) + (Math.min(9, sp) - (this.sp || 0)) * Math.min(1, dt * 14);
    let mv = Math.hypot(u.mvx, u.mvz); if (u.dash || u.leap || !this.live) mv = this.live ? mv : 0;
    g.position.set(u.x, u.y, u.z); const ch = u.chrono && u.chrono > fx.time, frozen = (u.ice && u.stun > 0) || ch;
    let act = u.act; if (u.channel && act && act.t > act.w * .8 && act.n !== 'bow') act = { ...act, t: Math.min(act.t, act.w + (act.d - act.w) * .45) };
    if (u.preview) { const { st, y } = u.preview; rig.pose(dt, st); g.position.y = y; rig.fade(1); rig.tint('#000000', 0); this.la = 1; this.ring.visible = false; if (this.arr) this.arr.visible = false; for (const e of Object.values(this.fxo)) e.g.visible = false; return; }
    const nim = rig.nim ? { mood: u.mood, sleep: u.sleep > 0 } : null;
    rig.pose(dt, { ...nim, face: u.face, speed: u.falling ? 0 : mv, act, stun: u.stun > 0 && !u.lift, lift: u.lift > 0, fall: u.falling, air: !!u.leap, dash: !!u.dash && !u.dash.forced, frozen, dead: u.dead, win: this.win, hurt: u.flash > 0 });
    let a = 1; if (u.hidden) a = 0; else if (u.invis > 0) a = u.reveal > 0 ? .7 : this.me ? .35 : 0; if (u.own) a = .75; if (u.dead) { this.dead += dt; if (!u.falling) { a = Math.max(0, 1 - Math.max(0, this.dead - .7) * 1.6); } else a = 0; }
    this.a += (a - this.a) * Math.min(1, dt * 14); if (this.a > .98) this.a = 1; if (Math.abs(this.a - (this.la ?? 1)) > .01 || (a === 1 && this.la !== 1)) { rig.fade(this.a); this.la = this.a; }
    this.ring.visible = !u.dead && !u.falling && this.a > .3; if (this.arr) { this.arr.visible = this.ring.visible; this.arr.rotation.y = Math.atan2(u.ax - u.x, u.az - u.z); } this.ring.position.y = .09 - u.y; if (this.arr) this.arr.position.y = .1 - u.y;
    const alive = !u.dead && this.a > .3, eggOn = u.eggT > 0 && !u.dead;
    rig.root.visible = !eggOn && this.a > .01;
    this.toggle('egg', eggOn, dt, fx);
    this.toggle('solar', alive && u.reflect > 0 && u.hero !== 'klats', dt, fx);
    this.toggle('magnet', alive && u.reflect > 0 && u.hero === 'klats', dt, fx);
    this.toggle('power', alive && u.doubleT > 0, dt, fx);
    this.toggle('ice', alive && !!u.ice && u.stun > 0, dt, fx);
    this.toggle('stars', alive && !eggOn && u.stun > 0 && !frozen && !(u.sleep > 0), dt, fx);
    if (u.flash > 0) rig.tint('#ffffff', .75); else if (u.doubleT > 0) rig.tint('#2f7bff', .3); else if (ch) rig.tint('#c98a1a', .45); else if (u.frost > 0) rig.tint('#2f8fd0', .4); else if (u.burn > 0) rig.tint('#d8480a', .3 + Math.sin(rig.t * 18) * .12); else if (u.shock > 0) rig.tint('#d8b020', Math.sin(rig.t * 40) > .3 ? .4 : .08); else if (u.rotT > 0) rig.tint('#5f9a1a', .35); else if (u.own) rig.tint('#ff6a10', .5); else rig.tint('#000000', 0);
    // момент удара/выстрела
    if (u.act && u.act.t >= u.act.w && this.casted !== u.act && alive) { this.casted = u.act; if (u.act.w > 0) { const n = u.act.n; fx.cast(u, ['punch', 'slash'].includes(n) || (u.cd.A > 0 && u.cdMax?.A - u.cd.A < .45) ? 'A' : 'Q'); } }
    if (u.flash > this.flashWas + .02 && !u.dead) fx.impact(u.x, 1 + u.y, u.z, (u.lastBy?.hero) || u.hero, false); this.flashWas = u.flash;
    this.trail(dt, fx, alive);
    if (alive && !eggOn && dt > 0 && !u.falling) {
      if (this.a > .8) aura(fx, rig, u.hero, dt, { x: u.x, y: u.y, z: u.z });
      this.statuses(dt, fx, mv);
    }
  }
  trail(dt, fx, alive) {
    const u = this.u, moving = alive && !!(u.dash || u.leap || (Math.hypot(u.vx, u.vz) > 8));
    if (this.rig.nim) { // свой шлейф: остаточные «пиксельные силуэты» вместо лент
      if (moving && dt > 0 && (this.ghost = (this.ghost || 0) - dt) <= 0) { this.ghost = .035; const x = u.x, y = u.y, z = u.z; fx.nimCubes(9, .32, HEROES[u.hero].c, (i, k, pp) => { pp.set(x + (i % 3 - 1) * .17, y + .35 + Math.floor(i / 3) * .42, z + ((i * 7) % 3 - 1) * .08); return .17 * (1 - k); }); }
      return;
    }
    if (!this.tr) { if (!moving) return; const th = THEME[u.hero]; this.tr = [new Trail(th.c, .55, { life: .22, k: 1.1 }), new Trail(th.c2, .12, { life: .3, k: 1.6 })]; for (const t of this.tr) this.scene.add(t.mesh); }
    const p = V().set(u.x, u.y + .8, u.z);
    this.tr.forEach((t, i) => { if (i) p.y += .45; t.step(dt, fx.cam, moving ? p : null); });
    if (moving && dt > 0) fx.themed(u.hero, u.x, u.y + .7, u.z, 1, { sp: 1, l: .5 });
  }
  statuses(dt, fx, mv) {
    const u = this.u, roll = rate => R() < dt * rate, near = (r, h) => [u.x + (R() - .5) * r, u.y + h + R() * .8, u.z + (R() - .5) * r];
    if (u.sleep > 0 && roll(5)) fx.nimCubes(7, 1.1, '#8fb4ff', (i, k, pp) => { const [a, b] = [[-1, 1], [0, 1], [1, 1], [0, 0], [-1, -1], [0, -1], [1, -1]][i], s = .06 + k * .05; pp.set(u.x + .3 + k * .6 + a * s, u.y + 2 + k * .9 + b * s, u.z); return s * (1 - k * k); });
    if (u.confuse > 0 && roll(14)) { const a = fx.rt * 7; fx.p(u.x + Math.cos(a) * .55, u.y + 2.15, u.z + Math.sin(a) * .55, { c: '#ff9ad8', tex: T.chip, sz: .24, l: .45, spin: 6, k: 1.5 }); }
    if (u.coy > .08 && u.hero.startsWith('nim') && !u.falling && roll(30)) fx.p(u.x + (R() - .5) * .7, u.y + .1, u.z + (R() - .5) * .7, { c: '#c98bff', tex: T.chip, sz: .2, l: .35, vy: -1.5, k: 1.5 });
    if (u.burn > 0 && roll(30)) fx.p(...near(.9, .2), { c: R() < .5 ? '#ff6a1a' : '#ffc04a', tex: T.flame, sz: .55, l: .4, vy: 1.8, rot: 0 });
    if (u.shock > 0 && roll(9)) { const a = near(1, .2), b = near(1, .2); fx.arc(V().set(...a), V().set(...b), '#ffe27a', .03, .1, { depth: 3, branch: 0, amp: .4 }); }
    if (u.frost > 0 && roll(16)) fx.p(...near(.9, .2), { c: '#cfefff', tex: T.snow, sz: .24, l: .7, vy: -.5, spin: 3 });
    if (u.rotT > 0 && roll(12)) fx.p(...near(.8, .3), { c: '#b8ff5a', tex: T.bubble, sz: .2, l: .8, vy: 1 });
    if (u.hasteT > 0 && mv > 3 && roll(24)) fx.p(...near(.7, .1), { c: HEROES[u.hero].c, tex: T.streak, sz: .16, l: .3, vx: -u.mvx * .7, vz: -u.mvz * .7, stretch: .3, k: 1.6 });
    if (u.sil > 0 && roll(7)) fx.p(u.x + (R() - .5) * .5, u.y + 2.1, u.z + (R() - .5) * .5, { c: '#c9a0ff', tex: T.rune, sz: .35, l: .9, vy: .3 });
    if (u.root > 0 && roll(14)) fx.p(...near(.9, -.2), { c: '#d8a06a', tex: T.ring, sz: .35, l: .5, k: 1 });
    if (u.slowT > 0 && u.frost <= 0 && roll(8)) fx.p(u.x + (R() - .5) * .8, .15, u.z + (R() - .5) * .8, { c: '#8a80a0', k: 1, tex: T.smoke, sz: .45, l: .6, a: .35 }, true);
    if (u.lift > 0 && roll(30)) fx.p(u.x + (R() - .5) * 1.2, .1, u.z + (R() - .5) * 1.2, { c: '#c48cff', tex: T.streak, sz: .15, l: .5, vy: 4, stretch: .2 });
    if (u.own && roll(20)) fx.p(...near(.8, .1), { c: '#ff8a2a', tex: T.flame, sz: .5, l: .35, vy: 1.6, rot: 0 });
    if (mv > 4.5 && !u.leap && this.rig.spec.kind !== 'float' && roll(6)) fx.dust(u.x, u.z, 1);
  }
  dispose() { this.rig.dispose(); this.ringM.dispose(); for (const e of Object.values(this.fxo)) { e.g.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== pm.toon && o.material !== pm.glow && o.material !== pm.line) o.material.dispose(); }); } for (const t of this.tr || []) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); t.mesh.material.dispose(); } this.g.removeFromParent(); }
}
