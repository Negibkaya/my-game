// Визуальные эффекты: у каждого героя свои частицы, удары, взрывы, телеграфы, зоны, стены и снаряды.
import * as THREE from 'three';
import { projMesh, propMesh } from './models.js';
import { snd } from './audio.js';
import { T, col as C, Particles, Trail, Debris, ribbonMesh, fillRibbon, jagged, shader, waveMat, fireMat, columnMat, shieldMat, swirlMat, runeTex, decalTex } from './vfx.js';

const R = Math.random, PI = Math.PI, TAU = PI * 2;
const UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), vA = new THREE.Vector3(), V = (x, y, z) => new THREE.Vector3(x, y, z);
const range = n => Array.from({ length: n }, (_, i) => i);
const G = {
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), column: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), disc: new THREE.CircleGeometry(1, 48).rotateX(-PI / 2),
  ring: new THREE.RingGeometry(.93, 1, 56).rotateX(-PI / 2), thick: new THREE.RingGeometry(.72, 1, 56).rotateX(-PI / 2), sph: new THREE.IcosahedronGeometry(1, 4), plane: new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), quad: new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 5).translate(0, .5, 0), box: new THREE.BoxGeometry(1, 1, 1), tor: new THREE.TorusGeometry(1, .06, 8, 56).rotateX(PI / 2), link: new THREE.TorusGeometry(.11, .032, 6, 14).scale(1, 1.5, 1).rotateX(PI / 2),
  crystal: new THREE.LatheGeometry([[.001, 0], [.72, .06], [1, .64], [.001, 1]].map(p => new THREE.Vector2(...p)), 6).toNonIndexed(), rock: new THREE.IcosahedronGeometry(1, 0),
};
G.crystal.computeVertexNormals();
const glow = (c, k = 1.5, o = 1, add = false) => new THREE.MeshBasicMaterial({ color: C(c, Math.min(1.35, k * .85)), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });

// фирменная «материя» героя: цвета и спрайты его частиц
export const THEME = {
  volta: { c: '#8fe4ff', c2: '#ffe27a', tex: T.streak, tex2: T.star, g: 4, sides: 6, glyph: 18, star: 1 },
  bazalt: { c: '#ffab4d', c2: '#c9b8a8', tex: T.chip, tex2: T.glow, g: 12, sides: 4, glyph: 8, solid: 1 },
  kvaks: { c: '#9fe05a', c2: '#7fd8c8', tex: T.bubble, tex2: T.dot, g: 3, sides: 5, glyph: 10 },
  ineya: { c: '#bdeeff', c2: '#ffffff', tex: T.snow, tex2: T.shard, g: 1.5, sides: 6, glyph: 12, star: 1 },
  kitsu: { c: '#ff8a2f', c2: '#ffe27a', tex: T.flame, tex2: T.dot, g: -4, sides: 3, glyph: 9, star: 1 },
  babah: { c: '#ffb13c', c2: '#ff5a2a', tex: T.flame, tex2: T.streak, g: 3, sides: 8, glyph: 16 },
  noks: { c: '#b388ff', c2: '#e8e4f5', tex: T.shard, tex2: T.star, g: 1, sides: 7, glyph: 14, star: 1 },
  silfa: { c: '#9df0b4', c2: '#cfe86a', tex: T.leaf, tex2: T.streak, g: 1.5, sides: 4, glyph: 16, star: 1 },
  icarus: { c: '#ff9a5c', c2: '#ffd76a', tex: T.feather, tex2: T.flame, g: 1, sides: 8, glyph: 24, star: 1 },
  eon: { c: '#ffc65c', c2: '#fff0c0', tex: T.rune, tex2: T.ring, g: -.5, sides: 12, glyph: 12 },
  mortis: { c: '#6dffb4', c2: '#e2ffe8', tex: T.skull, tex2: T.glow, g: -2, sides: 5, glyph: 13, star: 1 },
  klats: { c: '#58e0ff', c2: '#ff8a4c', tex: T.streak, tex2: T.smoke, g: 6, sides: 6, glyph: 24 },
  oro: { c: '#c48cff', c2: '#ff8a5c', tex: T.star, tex2: T.glow, g: -1, sides: 9, glyph: 9, star: 1 },
};

const iceMat = (c = '#8fdcff', deep = '#1f62c0') => shader(`float fr=pow(1.-abs(dot(vN,vV)),2.); float h=clamp(vP.y,0.,1.); vec3 col=mix(deep,c,h*h+fr*.6); float facet=.75+.45*abs(dot(vN,normalize(vec3(.5,.7,.5)))); col*=facet;
  float sp=step(.93,h31(floor(vP*11.)+floor(t*7.)))*.9; col+=fr*.7+sp; gl_FragColor=vec4(col,(.78+fr*.22)*o);`, { c: C(c, 1.1), deep: C(deep, 1) }, { add: false, side: THREE.FrontSide });
const slashMat = c => shader(`float head=min(1.35,k*3.); float tail=head-vUv.x; float n=fbm(vec3(vUv.x*4.-k*2.,vUv.y*13.,1.)); float body=step(0.,tail)*smoothstep(.85,0.,tail);
  float edge=smoothstep(.02,.7,vUv.y)*smoothstep(1.,.93,vUv.y); float al=body*edge*(.45+n*1.1)*(1.-smoothstep(.45,1.,k+ (n-.5)*.3)); float hot=smoothstep(.7,.95,vUv.y)*smoothstep(.4,0.,tail);
  gl_FragColor=vec4(mix(c,vec3(1.6),hot)*(1.+n*.25),al);`, { c: C(c, 1.1) });
function arcGeo(f, arc, r0, r1, n = 36) {
  const p = [], u = [], ix = [];
  for (let i = 0; i <= n; i++) { const a = f + arc / 2 - arc * i / n, k = i / n, inner = r1 - (r1 - r0) * Math.sin(PI * (.1 + k * .8)); p.push(Math.sin(a) * inner, 0, Math.cos(a) * inner, Math.sin(a) * r1, 0, Math.cos(a) * r1); u.push(k, 0, k, 1); if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export class FX {
  constructor(scene) {
    this.scene = scene; this.g = new THREE.Group(); this.sys = new THREE.Group(); scene.add(this.g, this.sys); this.items = []; this.trails = new Set();
    this.add = new Particles(2600, true); this.mix = new Particles(1400, false);
    this.rocks = new Debris(220, G.rock, new THREE.MeshToonMaterial({ color: '#ffffff' }));
    this.ice = new Debris(160, new THREE.OctahedronGeometry(1, 0), new THREE.MeshToonMaterial({ color: '#ffffff', emissive: '#2a6f9a', transparent: true, opacity: .9 }));
    this.sys.add(this.add.o, this.mix.o, this.rocks.o, this.ice.o);
    this.sh = 0; this.lights = range(3).map(() => { const l = new THREE.PointLight('#fff', 0, 11, 1.6); l.userData.t = 0; this.sys.add(l); return l; }); this.li = 0;
    this.on = {}; this.me = null; this.cam = null; this.props = new Map(); this.runeTops = new Map(); this.propHits = new Map(); this.rt = 0;
  }
  reset() { for (const i of this.items) this.kill(i); this.items = []; this.add.clear(); this.mix.clear(); this.rocks.clear(); this.ice.clear(); for (const t of this.trails) this.kill({ o: t.mesh }); this.trails.clear(); for (const m of this.props.values()) m.removeFromParent(); this.props.clear(); this.runeTops.clear(); this.propHits.clear(); this.sh = 0; this.me = null; for (const c of [...this.g.children]) this.kill({ o: c }); }
  kill(i) { i.o.removeFromParent(); i.o.traverse(m => { if (m.material?.userData.own) m.material.dispose(); if (m.userData.geo) m.geometry.dispose(); }); }
  tw(o, d, f) { const i = { o, t: 0, d, f }; o.traverse(m => { if (m.material && !m.material.vertexColors && !m.material.userData.shared) m.material.userData.own = 1; }); this.g.add(o); f?.(0, o, 0); this.items.push(i); return { end: () => { i.d = Math.min(i.d, i.t); }, i }; }
  after(d, f) { this.tw(new THREE.Object3D(), d, k => { if (k >= 0) return; }); this.items[this.items.length - 1].done = f; }
  update(dt) {
    this.rt += dt;
    for (const [p, o] of this.runeTops) { o.top.rotation.y += dt * 2.1 * o.dir; o.top.position.y = 1.05 + Math.sin(this.rt * 2.2 + p.x * 3 + p.z) * .12; if (o.float) o.g.position.y = .65 + Math.sin(this.rt * 1.6 + p.x * 2.1 + p.z * 1.3) * .13; if (o.grow < 1) { o.grow = Math.min(1, o.grow + dt * 2); o.g.scale.setScalar(Math.max(.01, (1 - (1 - o.grow) ** 3) * 1.15)); } }
    for (const [p, v] of this.propHits) { const m = this.props.get(p), nv = v - dt * 3.5; if (!m || nv <= 0) { this.propHits.delete(p); if (m) m.scale.setScalar(m.userData.bs || 1); continue; } this.propHits.set(p, nv); m.scale.setScalar((m.userData.bs || 1) * (1 + .16 * nv)); }
    for (let k = this.items.length; k--;) { const i = this.items[k]; i.t += dt; if (i.t >= i.d) { this.items.splice(k, 1); this.kill(i); i.done?.(); } else i.f?.(i.t / i.d, i.o, dt); }
    for (const t of this.trails) if (t.dead && !t.step(dt, this.cam, null)) { this.kill({ o: t.mesh }); this.trails.delete(t); }
    this.add.step(dt); this.mix.step(dt); this.rocks.step(dt); this.ice.step(dt); this.sh = Math.max(0, this.sh - dt * 1.9);
    for (const l of this.lights) if (l.userData.t > 0) { l.userData.t -= dt; l.intensity = l.userData.i * Math.max(0, l.userData.t / l.userData.d); }
  }
  // ---------- базовые ----------
  snd(n, x, z) { snd(n, x, z); }
  text(u, v, c, s) { this.on.text?.(u, v, c, s); }
  shake(a, x, z) { if (this.quiet) return; const m = this.me, d = m ? Math.hypot(m.x - x, m.z - z) : 0; this.sh = Math.min(1, Math.max(this.sh, a * Math.max(.15, 1 - d / 16))); }
  light(x, y, z, c, i = 30, d = .3) { const l = this.lights[this.li = (this.li + 1) % 3]; l.position.set(x, y, z); l.color.set(c); l.userData = { t: d, d, i: i * .45 }; l.intensity = i * .45; }
  // частица: s={c,k,tex,sz,l,vx..,g,dr,a,grow,rot,spin,stretch,floor}; normal - непрозрачный слой
  p(x, y, z, s, normal) { const c = C(s.c || '#ffffff', normal ? (s.k ?? 1) : Math.min(1.25, (s.k ?? 1.1) * .82)); (normal ? this.mix : this.add).add({ ...s, x, y, z, r: c.r, gr: c.g, b: c.b }); }
  // разлёт частиц по сфере/полусфере
  spray(x, y, z, n, s, normal) {
    if (this.quiet) return;
    for (let i = 0; i < n; i++) { const a = R() * TAU, e = s.flat ? R() * .2 : (R() - (s.hemi ? 0 : .3)) * 1.4, v = (s.sp ?? 4) * (.35 + R() * .8), r = s.r || 0; this.p(x + (R() - .5) * r * 2, y + (R() - .5) * r * .6, z + (R() - .5) * r * 2, { ...s, vx: Math.cos(a) * Math.cos(e) * v + (s.dx || 0), vy: Math.sin(e) * v + (s.up || 0), vz: Math.sin(a) * Math.cos(e) * v + (s.dz || 0), l: (s.l ?? .5) * (.65 + R() * .6), sz: (s.sz ?? .3) * (.6 + R() * .8), rot: s.rot ?? (R() - .5) * TAU, spin: s.spin != null ? (R() - .5) * s.spin : (R() - .5) * 4 }, normal); }
  }
  sparks(x, y, z, c, n = 10, o = {}) { this.spray(x, y, z, n, { c, k: 1.8, tex: T.streak, sz: .16, l: .34, sp: 9, dr: 4, g: 8, stretch: .28, ...o }); }
  puffs(x, y, z, c, n = 6, o = {}) { this.spray(x, y, z, n, { c, tex: T.smoke, sz: .9, l: .9, sp: 1.6, g: -.9, dr: 2.5, grow: 1.1, a: .55, spin: 1.5, ...o }, true); }
  flash(x, y, z, c, sz = 1.6, l = .16) { if (this.quiet) return; const q = Math.min(sz, 3.2); this.p(x, y, z, { c, k: 1, tex: T.glow, sz: q, l, a: .6 }); this.p(x, y, z, { c: '#ffffff', k: 1.15, tex: T.star, sz: q * .62, l: l * 1.2, rot: R() * TAU }); }
  themed(hero, x, y, z, n = 8, o = {}) {
    const th = THEME[hero]; if (!th || this.quiet) return;
    for (let i = 0; i < n; i++) {
      const alt = i % 3 === 0, tex = alt ? th.tex2 : th.tex, c = i % 2 ? th.c : th.c2, smoke = tex === T.smoke;
      const s = { c, tex, sz: tex === T.streak ? .18 : tex === T.glow ? .3 : .34, l: .6, sp: 3.5, g: th.g, dr: 2.4, stretch: tex === T.streak ? .25 : 0, k: 1.35, floor: tex === T.chip, ...o };
      if (tex === T.flame) { s.rot = (R() - .5) * .5; s.spin = 1; s.sz *= 1.4; }
      this.spray(x, y, z, 1, smoke ? { ...s, a: .4, grow: 1, sz: .7, k: 1 } : th.solid && tex === T.chip ? { ...s, c: i % 2 ? '#8a8490' : '#b3a8a0', k: 1 } : s, smoke || (th.solid && tex === T.chip) || tex === T.leaf);
    }
  }
  burst(x, y, z, c, n = 8, o = {}) {
    if (this.quiet) return; const add = o.add !== 0, sz = o.sz ?? .32;
    for (let i = 0; i < n; i++) {
      const streak = add && o.tex == null && i % 3 === 0 && (o.sp ?? 4) > 2.5, tex = o.tex ?? (add ? (streak ? T.streak : i % 5 === 1 ? T.star : T.dot) : sz > .45 ? T.smoke : T.chip);
      this.spray(x, y, z, 1, { c, k: add ? (streak ? 1.8 : 1.25) : 1, tex, sz: streak ? sz * .55 : tex === T.chip ? sz * .6 : sz * 1.15, sp: o.sp ?? 4, up: o.up, l: o.l ?? .5, g: o.g ?? (add ? 3 : tex === T.chip ? 9 : 4), dr: o.dr ?? 2.5, a: o.a ?? (add ? 1 : .8), grow: o.grow ? 1 : 0, r: o.r ?? .12, stretch: streak ? .25 : 0, floor: tex === T.chip }, !add);
    }
  }
  dust(x, z, n = 8) { this.puffs(x, .22, z, '#d8c6a8', Math.ceil(n * .8), { sp: 2.8, flat: 1, sz: .7, l: .65, g: -.6, a: .55, r: .35, dr: 3.5 }); if (n > 6) this.spray(x, .15, z, n / 3 | 0, { c: '#8a7460', tex: T.chip, sz: .13, l: .7, sp: 3, up: 3, g: 14, floor: 1 }, true); }
  smoke(x, y, z, n = 6, c = '#4a4350') { this.puffs(x, y, z, c, n, { sz: 1.1, l: 1.1, g: -1.5, r: .4, a: .55 }); }
  // ---------- декали и волны ----------
  decal(x, z, r, map, c, d = 2, o = {}) {
    const m = new THREE.Mesh(G.quad, new THREE.MeshBasicMaterial({ map, color: C(c, Math.min(1.1, o.k ?? 1)), transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(x, o.y ?? .07 + R() * .02, z); m.rotation.y = o.rot ?? R() * TAU; m.renderOrder = 1;
    return this.tw(m, d, (k, q, dt) => { const inK = Math.min(1, k * d / (o.in ?? .07)), e = o.grow ? .55 + .45 * (1 - (1 - inK) ** 3) : 1; m.scale.set(r * e, 1, r * e); m.material.opacity = (o.a ?? 1) * inK * Math.min(1, (1 - k) / (o.fade ?? .45)); if (o.spin) m.rotation.y += o.spin * (dt || 0); });
  }
  wave(x, z, r, c, d = .45, y = .14) { const m = new THREE.Mesh(G.quad, waveMat(c)); m.position.set(x, y, z); m.scale.set(r * 1.12, 1, r * 1.12); m.renderOrder = 3; this.tw(m, d, k => { m.material.uniforms.k.value = k; }); }
  ring(x, z, r, c, d = .4, from = .2, y = .12, geo = G.thick) { const m = new THREE.Mesh(geo, glow(c, 1.5)); m.position.set(x, y, z); this.tw(m, d, k => { const e = 1 - (1 - k) ** 3, s = r * (from + (1 - from) * e); m.scale.set(s, 1, s); m.material.opacity = (1 - k) * .75; }); }
  pillar(x, z, r, c, d = .4, h = 7) { const g = new THREE.Group(), m = new THREE.Mesh(G.column, columnMat(c)), core = new THREE.Mesh(G.cyl, glow(c, 2.2, .9, true)); g.add(m, core); g.position.set(x, h / 2, z); this.tw(g, d, k => { const s = r * (1 - k) ** .5; m.scale.set(s, h, s); core.scale.set(s * .25 * (1 - k), h, s * .25 * (1 - k)); m.material.uniforms.t.value += .016; m.material.uniforms.o.value = 1 - k * k; core.material.opacity = 1 - k; }); }
  seg(g, a, b, w, mat) { const m = new THREE.Mesh(G.cyl, mat); v1.copy(b).sub(a); const l = v1.length(); m.position.copy(a).addScaledVector(v1, .5); m.quaternion.setFromUnitVectors(UP, v1.normalize()); m.scale.set(w, l * 1.04, w); g.add(m); return m; }
  // ---------- молния / цепь ----------
  arc(a, b, c, w = .1, d = .2, o = {}) {
    if (!this.cam) return; const g = new THREE.Group(), depth = o.depth ?? (a.distanceTo(b) > 4 ? 5 : 3), n = 2 ** depth + 1;
    const main = ribbonMesh(n, c, 1.6, { core: 1 }), halo = ribbonMesh(n, c, .6, { core: 0 }), br = range(o.branch ?? 2).map(() => ribbonMesh(9, c, 1.4)); g.add(halo, main, ...br);
    const amp = Math.min(2, a.distanceTo(b) * (o.amp ?? .2)); let next = 0;
    this.tw(g, d, (k, q, dt) => {
      if ((next -= dt || 0) <= 0) { next = .045; const pts = jagged(a, b, amp, depth); fillRibbon(main.geometry, pts, this.cam, t => w * (1 - t * .35), () => 1); fillRibbon(halo.geometry, pts, this.cam, () => w * 3.6, () => .45); for (const m of br) { const i = 1 + (R() * (pts.length - 2) | 0), from = pts[i], to = from.clone().add(v2.set(R() - .5, -R() * .7, R() - .5).multiplyScalar(amp * 2.2)); fillRibbon(m.geometry, jagged(from, to, amp * .5, 3), this.cam, t => w * .55 * (1 - t), t => 1 - t); } }
      const f = (k * 9 % 1 > .3 || k < .25 ? 1 : .35) * (1 - k * k); for (const m of g.children) m.material.uniforms.o.value = f;
    });
  }
  chain(a, b, d = .35) { const g = new THREE.Group(), mat = new THREE.MeshToonMaterial({ color: '#aab6ca', transparent: true }); const n = Math.max(2, a.distanceTo(b) / .24 | 0); v1.copy(b).sub(a).normalize(); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(G.link, mat); m.position.lerpVectors(a, b, (i + .5) / n); m.lookAt(b); m.rotateZ(i % 2 ? PI / 2 : 0); g.add(m); } this.tw(g, d, k => { mat.opacity = 1 - k * k; }); }
  bolt(x1, y1, z1, x2, y2, z2, c, w = .1, d = .24) {
    const a = V(x1, y1, z1), b = V(x2, y2, z2);
    if (c === '#aab6ca') return this.chain(a, b, d);
    this.arc(a, b, c, w * 1.15, d, { branch: w > .08 ? 4 : 2, amp: .16 }); this.flash(x2, y2, z2, c, .9, .14); this.sparks(x2, y2, z2, c, 6, { sp: 6 });
  }
  beam(x1, z1, x2, z2, c, w = .2, d = .3) {
    const A = V(x1, .95, z1), B = V(x2, .95, z2), g = new THREE.Group();
    if (c === '#ff8fa8') { // язык лягушки
      const mat = new THREE.MeshToonMaterial({ color: '#ff7f9c', emissive: '#7a1830' }), body = new THREE.Mesh(G.cyl, mat), tip = new THREE.Mesh(G.sph, mat); g.add(body, tip);
      this.tw(g, d + .1, k => { const e = k < .35 ? k / .35 : 1 - (k - .35) / .65, tipP = vA.lerpVectors(A, B, Math.max(.02, e)); tipP.y += Math.sin(e * PI) * .25; v1.subVectors(tipP, A); const l = v1.length(); body.position.copy(A).addScaledVector(v1, .5); body.quaternion.setFromUnitVectors(UP, v1.normalize()); body.scale.set(w * .65, l, w * .65); tip.position.copy(tipP); tip.scale.set(w * 1.5, w * 1.1, w * 1.5); });
      this.themed('kvaks', x2, .9, z2, 10, { sp: 3 }); return;
    }
    const core = this.seg(g, A, B, w * .5, glow('#ffffff', 2.4, 1, true)), mid = this.seg(g, A, B, w, glow(c, 1.8, .9, true)), out = this.seg(g, A, B, w * 2.6, glow(c, 1, .25, true));
    const rings = range(5).map(i => { const r = new THREE.Mesh(G.tor, glow(c, 1.8, 1, true)); r.position.lerpVectors(A, B, i / 5); r.quaternion.copy(mid.quaternion); g.add(r); return r; });
    this.tw(g, d, k => { const s = (1 - k) * (1 + Math.sin(k * 60) * .15); core.scale.x = core.scale.z = w * .5 * s; mid.scale.x = mid.scale.z = w * s; out.scale.x = out.scale.z = w * 2.6 * s; rings.forEach((r, i) => { r.position.lerpVectors(A, B, (i + k * 2) / 5 % 1); r.scale.setScalar(w * (1.6 + k * 3)); r.material.opacity = 1 - k; }); });
    for (let i = 0; i < 18; i++) { const k = R(); this.sparks(x1 + (x2 - x1) * k, .95, z1 + (z2 - z1) * k, c, 1, { sp: 4 }); }
    this.flash(x1, .95, z1, c, 1.8); this.flash(x2, .95, z2, c, 2.2, .22); this.decal(x2, z2, .8, decalTex('scorch'), '#1a0a08', 2); this.light(x1, 1.5, z1, c, 24);
  }
  // ---------- ближний бой ----------
  slash(u, f, r, arc, c) {
    const hero = u.hero, g = new THREE.Group(), th = THEME[hero], cc = hero === 'kitsu' ? '#ff6a1a' : c;
    const a = new THREE.Mesh(arcGeo(f, arc, r * .22, r), slashMat(cc)), b = new THREE.Mesh(arcGeo(f, arc, r * .72, r * 1.05), slashMat(hero === 'mortis' ? '#e2ffe8' : th?.c2 || '#ffffff'));
    a.userData.geo = b.userData.geo = 1; b.position.y = .18; a.renderOrder = b.renderOrder = 4; g.add(a, b); g.position.set(u.x, .85, u.z);
    let done = 0;
    this.tw(g, hero === 'mortis' ? .42 : .32, k => {
      a.material.uniforms.k.value = k; b.material.uniforms.k.value = Math.max(0, k - .04); g.position.set(u.x, .8 + (u.y || 0), u.z);
      const head = Math.min(1, k * 3); while (done < head * 9) { const t = done++ / 9, an = f + arc / 2 - arc * t, px = u.x + Math.sin(an) * r * .85, pz = u.z + Math.cos(an) * r * .85; this.themed(hero, px, .8 + (u.y || 0), pz, 2, { sp: 1.6, l: .45, dx: Math.cos(an) * -2, dz: Math.sin(an) * 2 }); if (hero === 'bazalt' && done % 3 === 0) this.dust(px, pz, 3); }
    });
    const fx = u.x + Math.sin(f) * r * .75, fz = u.z + Math.cos(f) * r * .75;
    if (hero === 'bazalt') { this.decal(fx, fz, 1.1, decalTex('crack'), '#2a1a12', 1.6); this.rocks.add(fx, .1, fz, '#8a8490', { sp: 2 }); this.rocks.add(fx, .1, fz, '#6f7480', { sp: 3 }); this.wave(fx, fz, 1.2, '#ffab4d', .3); }
    if (hero === 'kvaks') { this.wave(fx, fz, 1.1, '#7fd8c8', .35); this.spray(fx, .5, fz, 12, { c: '#aef0e0', tex: T.dot, sz: .2, sp: 3, up: 3.5, g: 14, l: .55 }); }
    if (arc > 5) for (let i = 0; i < 10; i++) { const an = i / 10 * TAU; this.p(u.x + Math.sin(an) * .6, .85, u.z + Math.cos(an) * .6, { c: th?.c2, tex: T.shard, sz: .7, l: .28, vx: Math.sin(an) * 9, vz: Math.cos(an) * 9, dr: 4, stretch: .12 }); }
  }
  // вспышка в момент выпуска способности
  cast(u, k) {
    const h = u.hero, th = THEME[h]; if (!th || this.quiet) return;
    const dx = Math.sin(u.face), dz = Math.cos(u.face), x = u.x + dx * .85, z = u.z + dz * .85, y = 1.05 + (u.y || 0), big = k !== 'A';
    if (h === 'bazalt' || h === 'kvaks' || h === 'kitsu' && !big || h === 'mortis' && !big) return;
    this.flash(x, y, z, th.c, big ? 1.5 : .9, .14);
    this.themed(h, x, y, z, big ? 12 : 5, { sp: big ? 4 : 2.5, dx: dx * 3, dz: dz * 3, l: .4 });
    if (h === 'babah') { this.puffs(x, y, z, '#9a8f86', big ? 8 : 4, { sp: 1.5, dx: dx * 3, dz: dz * 3, sz: .7, l: .6 }); this.sparks(x, y, z, '#ffd76a', 10, { dx: dx * 7, dz: dz * 7, sp: 4 }); }
    if (h === 'volta') for (let i = 0; i < (big ? 3 : 1); i++) this.arc(V(x, y, z), V(x + (R() - .5) * 1.4 + dx * .5, y + (R() - .5), z + (R() - .5) * 1.4 + dz * .5), th.c, .035, .12, { depth: 3, branch: 0, amp: .35 });
    if (big) { this.wave(u.x, u.z, 1.5, th.c, .35); this.decal(u.x, u.z, 1.35, runeTex(th.sides, th.glyph, th.star), th.c, .55, { add: 1, k: 1.3, spin: 3, grow: 1, fade: .6 }); }
  }
  impact(x, y, z, hero, strong) {
    const th = THEME[hero]; if (!th || this.quiet) return;
    this.flash(x, y, z, th.c, strong ? 1.8 : 1.1, .12); this.p(x, y, z, { c: th.c, tex: T.ring, sz: strong ? 2.2 : 1.4, l: .22, grow: 1.4, k: 1.5 });
    this.sparks(x, y, z, th.c2, strong ? 10 : 5); this.themed(hero, x, y, z, strong ? 9 : 5, { sp: 4, up: 1.5 });
  }
  charge(u, d) {
    const hero = u.hero, th = THEME[hero], c = th.c, m = new THREE.Mesh(G.quad, new THREE.MeshBasicMaterial({ map: runeTex(th.sides, th.glyph, th.star), color: C(c, 1.05), transparent: true, depthWrite: false }));
    this.tw(m, d, (k, q, dt) => {
      m.position.set(u.x, .13, u.z); const s = 1.9 - k * .6; m.scale.set(s, 1, s); m.rotation.y += (dt || 0) * (2 + k * 10); m.material.opacity = Math.min(1, k * 3);
      const a = R() * TAU, rr = 1.5 + R() * .5, y = .4 + R() * 1.4; this.p(u.x + Math.cos(a) * rr, y, u.z + Math.sin(a) * rr, { c, tex: T.streak, sz: .16, l: .24, vx: -Math.cos(a) * 6, vz: -Math.sin(a) * 6, vy: (1.1 - y) * 4, stretch: .2, k: 1.7 });
      const dx = Math.sin(u.face), dz = Math.cos(u.face); this.p(u.x + dx * .65, 1.15 + (u.y || 0), u.z + dz * .65, { c, tex: T.glow, sz: .4 + k * 1.1, l: .06, k: 1.6 });
      if (R() < .3) this.themed(hero, u.x, .2, u.z, 1, { sp: .5, up: 3, l: .5 });
    });
  }
  colOf(u) { return this.colors?.(u) || '#ffffff'; }
  // ---------- телеграф: враждебные зоны всегда с красной кромкой, свои — цветом героя ----------
  tele(x, z, r, Tm, c, own) {
    const foe = !!this.me && (own?.own || own)?.team !== this.me.team, th = THEME[own?.hero] || THEME.volta, g = new THREE.Group(), cc = foe ? '#ff3b2a' : c;
    const rim = new THREE.Mesh(G.ring, glow(cc, 1.4, .95, !foe)), base = new THREE.Mesh(G.disc, glow(cc, 1, .13, !foe));
    const fill = new THREE.Mesh(G.quad, shader(`vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float e=smoothstep(.09,0.,abs(r-k)); float inner=step(r,k)*(.16+.3*r*r/(k*k+.01)); float pulse=smoothstep(.08,0.,abs(r-fract(t*1.8)))*.25; gl_FragColor=vec4(mix(c,vec3(1.8),e*.5),(inner+e*.85+pulse));`, { c: C(cc, 1) }, { add: !foe }));
    const rune = new THREE.Mesh(G.quad, new THREE.MeshBasicMaterial({ map: runeTex(th.sides, th.glyph, th.star), color: C(foe ? '#ff6a4a' : c, 1), transparent: true, depthWrite: false, opacity: 0 }));
    rim.scale.set(r, 1, r); base.scale.set(r, 1, r); fill.scale.set(r, 1, r); rune.scale.set(r * .93, 1, r * .93); rune.position.y = .012; g.add(base, fill, rune, rim); g.position.set(x, .1, z);
    return this.tw(g, Tm + .02, (k, q, dt) => { fill.material.uniforms.k.value = k; fill.material.uniforms.t.value += dt || 0; rune.material.opacity = Math.min(1, k * 4) * (.45 + k * .5); rune.rotation.y += (dt || 0) * (1 + k * 3); if (R() < .5 && !this.quiet) { const a = R() * TAU; this.p(x + Math.cos(a) * r, .15, z + Math.sin(a) * r, { c: cc, tex: T.dot, sz: .2, l: .5, vy: 1.5 + R() * 2 }); } });
  }
  teleLine(u, len, w, Tm) {
    const foe = !!this.me && (u.own || u).team !== this.me.team, m = new THREE.Mesh(G.plane, shader(`float x=abs(vUv.x-.5)*2.; float along=1.-vUv.y; float ch=smoothstep(.12,.0,abs(fract(along*9.-t*3.+x*.6)-.5)-.12); float edge=smoothstep(.82,.95,x); float al=.14+k*.2+ch*.3+edge*.7; gl_FragColor=vec4(c,al*smoothstep(1.,.9,along));`, { c: C(foe ? '#ff3b2a' : this.colOf(u), 1.2) }, { add: !foe }));
    this.tw(m, Tm, (k, q, dt) => { const dx = Math.sin(u.face), dz = Math.cos(u.face); m.position.set(u.x + dx * len / 2, .11, u.z + dz * len / 2); m.rotation.y = u.face; m.scale.set(w * 2 * (.4 + .6 * k), 1, len); m.material.uniforms.k.value = k; m.material.uniforms.t.value += dt || 0; });
  }
  // ---------- конструкции ----------
  crystals(x, z, r, n, d = 1.1, o = {}) {
    const g = new THREE.Group(), mat = iceMat(o.c, o.deep); g.position.set(x, 0, z);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, q = r * Math.sqrt((i + .35) / n) * .92, big = 1 - q / (r + .01) * .45;
      const cl = new THREE.Group(); cl.position.set(Math.cos(a) * q, 0, Math.sin(a) * q);
      for (let j = 0; j < 3; j++) { const m = new THREE.Mesh(G.crystal, mat), lean = j ? .5 + R() * .25 : R() * .18, ya = a + (j - 1) * 2.2 + R(); m.rotation.set(Math.sin(ya) * lean, R() * 6, -Math.cos(ya) * lean); m.userData.s = [(j ? .1 : .2) * big * (o.w || 1), (j ? .55 : 1.3) * big * (.7 + R() * .6) * (o.h || 1)]; cl.add(m); }
      cl.userData.delay = q / (r + .01) * .12; g.add(cl);
    }
    this.tw(g, d, (k, qq, dt) => {
      mat.uniforms.t.value += dt || 0; mat.uniforms.o.value = k > .85 ? (1 - k) / .15 : 1;
      for (const cl of g.children) { const t = Math.max(0, Math.min(1, (k * d - cl.userData.delay) / .14)), e = t === 0 ? .001 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; for (const m of cl.children) { const [w, h] = m.userData.s; m.scale.set(w * Math.min(1, t * 2), Math.max(.001, h * e), w * Math.min(1, t * 2)); } }
    });
    this.items[this.items.length - 1].done = () => { if (this.quiet) return; for (const cl of g.children) { const px = x + cl.position.x, pz = z + cl.position.z; for (let j = 0; j < 3; j++) this.ice.add(px, .2 + R() * .5, pz, j ? '#cdefff' : '#8fd4f8', { sp: 3, up: 3, sz: .14, sy: 1.8, l: .8 }); this.spray(px, .6, pz, 3, { c: '#e8fbff', tex: T.snow, sz: .3, sp: 2, l: .7, g: 2 }); } };
  }
  spikes(x, z, r, n, d = .8, c = '#8a7f86') {
    const g = new THREE.Group(), mat = new THREE.MeshToonMaterial({ color: c, transparent: true }); g.position.set(x, 0, z);
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i / n * TAU + j * .25, q = r * (j ? .48 : .82) * (.9 + R() * .2); const m = new THREE.Mesh(G.crystal, mat); m.position.set(Math.cos(a) * q, -.05, Math.sin(a) * q); const lean = .45 + R() * .25; m.rotation.set(Math.sin(a) * lean, R() * 6, -Math.cos(a) * lean); m.userData.s = [(j ? .2 : .3) * (.7 + R() * .6), (j ? .75 : 1.2) * (.6 + R() * .7)]; m.castShadow = true; g.add(m); }
    this.tw(g, d, k => { const e = k < .14 ? k / .14 : 1 - Math.max(0, (k - .6) / .4) ** 2; for (const m of g.children) { const [w, h] = m.userData.s; m.scale.set(w, Math.max(.001, h * e * (k < .2 ? 1.2 : 1)), w); } mat.opacity = k > .8 ? (1 - k) / .2 : 1; });
  }
  fireball(x, y, z, r, o = {}) {
    const g = new THREE.Group(), m = new THREE.Mesh(G.sph, fireMat(o.hot || '#ffe9a0', o.mid || '#ff6a1a', o.dark || '#4a1a20')), core = new THREE.Mesh(G.sph, fireMat('#ffffff', '#ffd76a', '#ff6a1a')); g.add(m, core); g.position.set(x, y, z);
    this.tw(g, o.d || .55, (k, q, dt) => { const e = 1 - (1 - k) ** 3; m.scale.setScalar(r * (.22 + .5 * e)); core.scale.setScalar(Math.max(.001, r * .42 * (.4 + e) * (1 - k))); m.material.uniforms.k.value = k; core.material.uniforms.k.value = Math.min(1, k * 1.5); m.material.uniforms.t.value += dt || 0; core.material.uniforms.t.value += (dt || 0) * 1.7; });
  }
  // ---------- взрывы: вид зависит от стихии и героя ----------
  boom(x, z, r, c, kind, hero) {
    const big = r > 2.5;
    if (kind === 'bolt') {
      this.arc(V(x + R() * 3 - 1.5, 15, z + R() * 3 - 1.5), V(x, 0, z), '#8fd8ff', big ? .24 : .16, .38, { branch: 6, depth: 6, amp: .13 });
      if (big) for (let i = 0; i < 6; i++) { const a = i * 1.05, px = x + Math.cos(a) * r * .72, pz = z + Math.sin(a) * r * .72; this.arc(V(px + R() - .5, 13, pz + R() - .5), V(px, 0, pz), '#ffe27a', .1, .42, { branch: 3, depth: 5, amp: .12 }); this.flash(px, .3, pz, '#ffe27a', 1.6, .2); this.decal(px, pz, .7, decalTex('scorch'), '#101a30', 2); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + R(), q = r * (.6 + R() * .5); this.arc(V(x, .2, z), V(x + Math.cos(a) * q, .15, z + Math.sin(a) * q), '#8fe4ff', .045, .3 + R() * .15, { depth: 4, branch: 1, amp: .28 }); }
      this.flash(x, .6, z, '#6fc4ff', r * 1.2, .16); this.pillar(x, z, r * .35, '#8fd8ff', .3, 9); this.wave(x, z, r, '#8fd8ff'); this.sparks(x, .4, z, '#ffe27a', 26, { sp: 12, up: 3 });
      this.decal(x, z, r * .75, decalTex('scorch'), '#101a30', 2.5); this.decal(x, z, r * .85, decalTex('crack'), '#8fe4ff', .9, { add: 1, k: 1.6 });
      this.light(x, 2.5, z, '#aee4ff', 70); this.shake(.35, x, z); snd('thunder', x, z); this.puffs(x, .3, z, '#5a6a88', 6, { sz: .8, l: .8 });
    } else if (kind === 'ice') {
      this.crystals(x, z, r * .88, Math.round(5 + r * 2.6), big ? 1.6 : 1.05, { h: big ? 1.35 : 1 });
      if (big) { this.crystals(x, z, .5, 1, 1.6, { w: 3.6, h: 2.6 }); this.spray(x, 5, z, 70, { c: '#ffffff', tex: T.snow, sz: .34, sp: 3, up: -4, g: 2, l: 1.4, r: r * .8, flat: 1 }); this.pillar(x, z, r * .5, '#bdeeff', .5, 8); this.shake(.6, x, z); }
      this.wave(x, z, r * 1.05, '#bdf1ff'); this.decal(x, z, r * 1.08, decalTex('frost'), '#8ccdf2', big ? 3.5 : 2.4, { a: .68, grow: 1 });
      this.puffs(x, .3, z, '#b8e2fa', big ? 14 : 7, { sp: 4.5, flat: 1, sz: .85, a: .3, l: .8, r: r * .4 }); this.spray(x, .5, z, big ? 30 : 16, { c: '#e8fbff', tex: T.shard, sz: .35, sp: 7, up: 2.5, g: 8, l: .5 }); this.spray(x, .8, z, 18, { c: '#ffffff', tex: T.snow, sz: .3, sp: 3, up: 1, g: 1, l: 1.1, r: r * .5 });
      this.flash(x, .8, z, '#5fbfff', r * .7); this.light(x, 1.6, z, '#8fdfff', 34, .4); snd('ice', x, z);
    } else if (kind === 'fire') {
      const meteor = hero === 'oro', fox = hero === 'kitsu';
      this.fireball(x, .55, z, r * 1.05, meteor ? { hot: '#ffd0a0', mid: '#ff5a5c', dark: '#3a1660' } : {});
      this.flash(x, .8, z, '#ffd080', r * 2); this.wave(x, z, r * 1.1, meteor ? '#c48cff' : '#ff9a3c', .42);
      this.sparks(x, .5, z, '#ffc04a', Math.round(10 + r * 6), { sp: 11, up: 4, g: 14, l: .55 });
      this.spray(x, .5, z, 9, { c: '#ff7a1f', tex: T.flame, sz: .9, sp: 3.5, up: 2, g: -2, l: .5, spin: 1, rot: 0 });
      this.spray(x, .5, z, 12, { c: '#ffd76a', tex: T.dot, sz: .16, sp: 4, up: 4, g: 3, dr: 1.2, l: 1.3 });
      this.puffs(x, .7, z, '#3a2a32', Math.round(6 + r * 2), { sp: 2.4, up: 1.4, sz: 1.2, l: 1.2, a: .6, r: r * .3 });
      for (let i = 0; i < 6 + r * 2; i++) this.rocks.add(x, .2, z, i % 3 ? '#4a3a34' : '#8a6a50', { sp: 5, up: 6, sz: .1 });
      this.decal(x, z, r * .95, decalTex('scorch'), '#1a0c08', 3, { a: .8 }); this.decal(x, z, r * .7, decalTex('crack'), '#ff7a1a', 1, { add: 1, k: 1.5 });
      if (meteor) { this.pillar(x, z, r * .4, '#ff8a5c', .45, 8); this.spikes(x, z, r * .8, 7, 1, '#4a3a68'); }
      if (fox) this.themed('kitsu', x, .5, z, 14, { sp: 5 });
      this.light(x, 1.8, z, '#ff9a3c', 60, .35); this.shake(.3, x, z); snd('boom', x, z);
    } else if (kind === 'rock') {
      this.spikes(x, z, r * .9, Math.round(5 + r * 1.6), big ? 1.1 : .85);
      for (let i = 0; i < 12 + r * 6; i++) this.rocks.add(x, .2, z, ['#8a8490', '#6f7480', '#5a5e6b', '#8a6a50'][i % 4], { sp: 5.5, up: 6.5, sz: .16, r: r * .5 });
      this.wave(x, z, r * 1.1, c, .45); this.decal(x, z, r * 1.15, decalTex('crack'), '#1d110c', 3, { grow: 1 }); this.decal(x, z, r * .95, decalTex('crack'), '#ff8a2a', .8, { add: 1, k: 1.7 });
      this.puffs(x, .3, z, '#cbb493', Math.round(10 + r * 4), { sp: 5.5, flat: 1, sz: 1.1, a: .6, l: .9, dr: 3.5, r: r * .3 });
      this.sparks(x, .3, z, '#ffb04d', 18, { sp: 8, up: 4 }); this.flash(x, .4, z, '#ffab4d', r * 1.4); this.shake(.55, x, z); snd('rock', x, z);
    } else if (kind === 'pull') {
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(G.thick, glow(c, 1.4)); m.position.set(x, .15 + i * .3, z); this.tw(m, .3 + i * .12, k => { const s = r * (1 - k) + .3; m.scale.set(s, 1, s); m.material.opacity = Math.sin(k * PI) * .6; }); }
      for (let i = 0; i < 34; i++) { const a = R() * TAU, q = r * (.45 + R() * .55), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, sp = q * 3; this.p(px, .2 + R() * .6, pz, { c: i % 2 ? '#ffab4d' : '#ffe0b0', tex: T.streak, sz: .2, l: .34, vx: -Math.cos(a) * sp, vz: -Math.sin(a) * sp, stretch: .22 }); if (i % 3 === 0) this.p(px, .3, pz, { c: '#8a8490', k: 1, tex: T.chip, sz: .3, l: .4, vx: -Math.cos(a) * sp, vz: -Math.sin(a) * sp, vy: 2, g: 8 }, true); }
      this.decal(x, z, r, runeTex(4, 8), c, .7, { add: 1, k: 1.2, spin: -5 }); this.dust(x, z, 14); this.shake(.25, x, z); snd('rock', x, z);
    } else if (kind === 'wind') {
      if (hero === 'icarus') { // солнечная волна крыла
        this.wave(x, z, r * 1.1, '#ffb33c', .5); this.wave(x, z, r * .75, '#fff0b0', .35, .5); this.decal(x, z, r, runeTex(8, 24, 1), '#ffc34a', .75, { add: 1, k: 1.4, spin: 2.5, grow: 1 });
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; this.p(x + Math.cos(a) * .7, .8 + R() * .5, z + Math.sin(a) * .7, { c: i % 2 ? '#ffd76a' : '#ff8a3c', tex: T.feather, sz: .55, l: .7, vx: Math.cos(a) * r * 3, vz: Math.sin(a) * r * 3, vy: R() * 2, g: 2, dr: 3.5, rot: -a, spin: 4 }); }
        this.spray(x, .3, z, 20, { c: '#ff8a2a', tex: T.flame, sz: .8, sp: r * 2.6, flat: 1, up: 1, l: .45, dr: 4, spin: 1, rot: 0 }); this.flash(x, 1, z, '#ffd76a', 3.5, .22); this.light(x, 2, z, '#ffb84a', 45, .35);
      } else if (hero === 'klats') { // магнитный импульс
        for (let i = 0; i < 3; i++) this.after(i * .07, () => this.wave(x, z, r * (1 + i * .06), i === 1 ? '#ff8a4c' : '#58e0ff', .35, .2 + i * .4));
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; this.arc(V(x, 1, z), V(x + Math.cos(a) * r, .4 + R(), z + Math.sin(a) * r), '#8ff0ff', .05, .25, { depth: 4, branch: 0, amp: .2 }); }
        this.decal(x, z, r, runeTex(6, 24), '#58e0ff', .6, { add: 1, k: 1.5, spin: -6, grow: 1 }); this.flash(x, 1, z, '#58e0ff', 3, .2); this.sparks(x, 1, z, '#bff4ff', 24, { sp: 12, flat: 1 });
      } else { // вихрь
        for (let i = 0; i < 3; i++) this.ring(x, z, r * (1 - i * .16), i ? c : '#ffffff', .32 + i * .1, .2, .2 + i * .4);
        this.wave(x, z, r * 1.1, c, .45);
        for (let j = 0; j < 4; j++) { const m = ribbonMesh(24, j % 2 ? '#ffffff' : c, 1.1); this.tw(m, .6, k => { if (!this.cam) return; const pts = range(24).map(i => { const t = i / 23, a = j * PI / 2 + k * 9 - t * 3.6, q = r * (.3 + k * .75) * (1 - t * .25); return V(x + Math.cos(a) * q, .25 + j * .3 + k * 1.2 - t * .5, z + Math.sin(a) * q); }); fillRibbon(m.geometry, pts, this.cam, t => .16 * Math.sin(t * PI), t => (1 - t) * .9); m.material.uniforms.o.value = 1 - k * k; }); }
        for (let i = 0; i < 28; i++) { const a = R() * TAU, q = .4 + R(), sp = 6 + R() * 4; this.p(x + Math.cos(a) * q, .3 + R(), z + Math.sin(a) * q, { c: i % 2 ? '#9df0b4' : '#cfe86a', k: 1.1, tex: T.leaf, sz: .36, l: .8, vx: -Math.sin(a) * sp + Math.cos(a) * 4, vz: Math.cos(a) * sp + Math.sin(a) * 4, vy: 1 + R() * 2, g: 3, dr: 2.6, rot: R() * 6, spin: (R() - .5) * 14 }, i % 3 > 0); }
      }
      this.dust(x, z, 14); this.sparks(x, .7, z, c, 12, { sp: 10, flat: 1 }); this.shake(.2, x, z); snd('wind', x, z);
    } else if (kind === 'time') {
      const g = new THREE.Group(), m = glow('#ffd070', 1.6, 1, true); const hands = [.72, .5].map((l, i) => { const p = new THREE.Group(), o = new THREE.Mesh(G.plane, m); o.position.z = l / 2; o.scale.set(.05, 1, l); p.add(o); p.userData.s = i ? 3 : 14; g.add(p); return p; }); g.position.set(x, .18, z);
      this.decal(x, z, r, decalTex('clock'), '#ffc65c', 1, { add: 1, k: 1.5, grow: 1, rot: 0 });
      this.tw(g, .9, k => { const s = r * Math.min(1, k * 6); g.scale.set(s, 1, s); for (const p of hands) p.rotation.y = -(1 - (1 - k) ** 3) * p.userData.s; m.opacity = 1 - k * k; });
      const dome = new THREE.Mesh(G.sph, shieldMat('#ffc65c', '#fff0c0', 3)); dome.position.set(x, 0, z); this.tw(dome, .5, (k, q, dt) => { dome.scale.setScalar(r * (.2 + .8 * (1 - (1 - k) ** 3))); dome.material.uniforms.o.value = (1 - k) ** 1.5; dome.material.uniforms.t.value += (dt || 0) * 4; });
      this.wave(x, z, r, '#ffc65c'); this.themed('eon', x, .8, z, 18, { sp: 5 }); snd('time', x, z);
    } else if (kind === 'void') {
      const m = new THREE.Mesh(G.sph, fireMat('#f0d0ff', '#8a3ad8', '#14062a')); m.position.set(x, .8, z); this.tw(m, .7, (k, q, dt) => { m.scale.setScalar(r * (.15 + .9 * (1 - (1 - k) ** 3))); m.material.uniforms.k.value = k; m.material.uniforms.t.value += (dt || 0) * 2; });
      this.wave(x, z, r * 1.8, '#c48cff', .55); this.wave(x, z, r * 1.2, '#ff8a5c', .4, .6); this.sparks(x, .8, z, '#e4c4ff', 40, { sp: 15, l: .5 }); this.themed('oro', x, .8, z, 24, { sp: 8 });
      this.pillar(x, z, r * .55, '#c48cff', .55, 12); this.decal(x, z, r * 1.3, decalTex('crack'), '#c48cff', 1.6, { add: 1, k: 1.5, grow: 1 }); for (let i = 0; i < 22; i++) this.rocks.add(x, .3, z, i % 2 ? '#3a2c58' : '#5a4a7a', { sp: 6, up: 8, sz: .18, r: 1 });
      this.flash(x, 1, z, '#d9b0ff', r * 3, .25); this.light(x, 2, z, '#c48cff', 80, .5); this.shake(.8, x, z); snd('boom', x, z); snd('void', x, z);
    } else {
      this.wave(x, z, r, c); this.flash(x, .5, z, c, r * 1.4); this.themed(hero, x, .5, z, 18, { sp: 6 }); this.puffs(x, .3, z, c, 7, { sp: 3, flat: 1, sz: .8, a: .4 });
      if (c === '#9fe05a') this.spray(x, .5, z, 16, { c: '#c6ff8a', tex: T.dot, sz: .24, sp: 5, up: 4, g: 14, l: .6 });
    }
  }
  cleave(x, z, dx, dz, L, c) {
    const f = Math.atan2(dx, dz), g = new THREE.Group(), blade = new THREE.Group();
    // призрачный меч-великан
    const mat = shader(`float n=fbm(vec3(vP.x*6.,vP.y*3.-t*5.,vP.z*3.)); float e=smoothstep(.3,.5,abs(vP.x)); gl_FragColor=vec4(mix(c,vec3(2.2),e*.7+smoothstep(.65,.85,n)),(.5+n*.6+e*.4)*o);`, { c: C(c, 1.3) });
    const shape = new THREE.Shape([[-.3, 0], [.3, 0], [.42, .62], [0, 1], [-.42, .62]].map(p => new THREE.Vector2(...p))), sg = new THREE.ShapeGeometry(shape).rotateX(PI / 2);
    const sword = new THREE.Mesh(sg, mat); sword.userData.geo = 1; sword.scale.set(1.5, 1, L * .9); sword.rotation.z = PI / 2; blade.add(sword); blade.position.set(x, .5, z); blade.rotation.order = 'YXZ'; blade.rotation.y = f;
    this.tw(blade, .55, (k, q, dt) => { blade.rotation.x = -1.55 * Math.max(0, 1 - k * 4) ** 2; mat.uniforms.o.value = 1 - Math.max(0, k - .4) / .6; mat.uniforms.t.value += dt || 0; });
    const m = new THREE.Mesh(G.plane, shader(`float x=abs(vUv.x-.5)*2.; float n=fbm(vec3(vUv.x*6.,vUv.y*14.-t*2.,0.)); float al=smoothstep(1.,.0,x+(n-.5)*.9)*(1.-k); gl_FragColor=vec4(mix(c,vec3(2.),smoothstep(.35,0.,x)*(1.-k)),al);`, { c: C(c, 1.4) })); m.position.set(x + dx * L / 2, .13, z + dz * L / 2); m.rotation.y = f; m.scale.set(2.6, 1, L); this.tw(m, 1.1, (k, q, dt) => { m.material.uniforms.k.value = k; m.material.uniforms.t.value += dt || 0; });
    g.visible = false;
    for (let i = 1; i < 9; i++) this.after(i * .028, () => { const a = x + dx * i * L / 9, b = z + dz * i * L / 9; this.decal(a, b, 1.2, decalTex('crack'), '#14241c', 2.5); this.spray(a, .3, b, 7, { c: '#6dffb4', tex: T.flame, sz: .9, sp: 1.6, up: 5, g: -1, l: .55, spin: 1, rot: 0 }); this.spray(a, .3, b, 2, { c: '#c8ffe0', tex: T.skull, sz: .6, sp: .8, up: 3.5, g: -1, l: .9, rot: 0, spin: 0 }); this.dust(a, b, 5); for (let j = 0; j < 3; j++) this.rocks.add(a, .2, b, j ? '#5a5e6b' : '#8a7f86', { sp: 4, up: 6, sz: .15 }); });
    this.light(x + dx * 4, 2, z + dz * 4, c, 80, .5); snd('boom', x, z);
  }
  blink(x1, z1, x2, z2, c, hero) {
    for (const [i, [x, z]] of [[x1, z1], [x2, z2]].entries()) {
      this.flash(x, 1, z, c, 2.4, .18); this.themed(hero, x, 1, z, 12, { sp: 4, up: 1 }); this.wave(x, z, 1.4, c, .35);
      for (let j = 0; j < 12; j++) this.p(x + (R() - .5) * .9, R() * .8, z + (R() - .5) * .9, { c, tex: T.streak, sz: .18, l: .35, vy: (i ? -2 : 1) * (5 + R() * 6), stretch: .25, k: 1.6 });
      if (hero === 'volta') this.arc(V(x, 6, z), V(x, 0, z), c, .1, .22); else this.pillar(x, z, .55, c, .3, 4);
      if (hero === 'noks') this.puffs(x, .8, z, '#2a1c44', 10, { sz: 1, a: .7 });
    }
    if (hero) this.decal(x2, z2, 1.2, runeTex(THEME[hero].sides, THEME[hero].glyph, THEME[hero].star), c, .6, { add: 1, k: 1.3, spin: 4 });
    for (let i = 0; i < 14; i++) { const k = i / 14; this.p(x1 + (x2 - x1) * k, 1, z1 + (z2 - z1) * k, { c, tex: T.glow, sz: .55, l: .12 + k * .2 }); }
  }
  death(u, cause) {
    const c = this.colOf(u);
    if (cause === 'fall') { this.puffs(u.x, -14, u.z, '#ffffff', 18, { sp: 6, sz: 2.2, l: 1.1, a: .6 }); this.themed(u.hero, u.x, -12, u.z, 16, { up: 14, g: 8, l: 1.2 }); }
    else {
      this.flash(u.x, 1, u.z, c, 4, .25); this.wave(u.x, u.z, 2.6, c, .55); this.pillar(u.x, u.z, .8, c, .7, 8); this.themed(u.hero, u.x, 1, u.z, 36, { sp: 7, up: 2, l: 1 }); this.sparks(u.x, 1, u.z, '#ffffff', 20, { sp: 12 });
      this.p(u.x, 1.2, u.z, { c: '#ffffff', tex: T.skull, sz: 1.3, l: 1.3, vy: 1.6, k: 1.3 }); this.spray(u.x, .6, u.z, 16, { c, tex: T.dot, sz: .25, sp: 1.4, up: 3, g: -1.5, l: 1.3, r: .4 }); this.shake(.4, u.x, u.z);
    }
    snd('death', u.x, u.z); this.on.death?.(u, cause);
  }
  tileFall(t) { if (R() < .55) { this.puffs(t.x, -.2, t.z, '#b7a58f', 2, { sp: 1.4, sz: .9, l: .8, a: .5, r: .6 }); this.rocks.add(t.x, -.1, t.z, '#8a6a55', { sp: 1.5, up: 1.5, sz: .12, r: .5, l: .5 }); } snd('crumble', t.x, t.z); }
  lob(x, z, tx, tz, Tm, look, c) {
    const m = projMesh(look, c), h = 3 + Math.hypot(tx - x, tz - z) * .18, tr = new Trail('#ff9a3c', .1); this.g.add(tr.mesh); this.trails.add(tr);
    this.tw(m, Tm, (k, q, dt) => { m.position.set(x + (tx - x) * k, .9 + h * 4 * k * (1 - k) * .6 - k * .7, z + (tz - z) * k); m.rotation.set(k * 9, k * 5, 0); tr.step(dt || 0, this.cam, m.position); this.sparks(m.position.x, m.position.y + .3, m.position.z, '#ffe27a', 1, { sp: 3, sz: .12 }); });
    this.items[this.items.length - 1].done = () => { tr.dead = 1; };
  }
  drop(x, z, Tm, look, c) {
    const m = projMesh(look, c), big = look === 'meteor'; if (!big) m.rotation.x = PI / 2;
    const tr = new Trail(big ? '#ff6a5c' : '#ffb84a', big ? .75 : .2, { n: 22, life: .3 }); this.g.add(tr.mesh); this.trails.add(tr);
    this.decal(x, z, big ? 1.8 : 1, decalTex('soft'), '#10081a', Tm + .05, { a: .55, in: Tm, grow: 1, fade: .05 });
    this.tw(m, Tm, (k, q, dt) => { const e = k * k, y = 15 * (1 - e); m.position.set(x - 4 * (1 - e), y, z - 2 * (1 - e)); if (big) m.rotation.set(k * 5, k * 3, 0); else m.lookAt(x, 0, z); tr.step(dt || 0, this.cam, m.position); this.spray(m.position.x, y + .3, m.position.z, big ? 3 : 1, { c: big ? '#ff7a3c' : '#ffb84a', tex: T.flame, sz: big ? 1.3 : .45, sp: .8, l: .35, g: -2, rot: 0, spin: 1 }); if (big) this.puffs(m.position.x, y + .6, m.position.z, '#4a2a48', 1, { sz: 1, l: .7 }); });
    this.items[this.items.length - 1].done = () => { tr.dead = 1; };
  }
  // ---------- снаряды ----------
  proj(p) {
    const m = projMesh(p.look, p.c), L = p.look, hero = p.own?.hero; this.g.add(m);
    const TR = { spark: ['#7fd8ff', .2], orb: [p.c, .2], big: [p.c, .5], shard: ['#8fe4ff', .2], arrow: ['#d8ffe0', .07], bigarrow: ['#b8ffd0', .3], glaive: ['#b388ff', .34], dagger: ['#b388ff', .1], rocket: ['#ff9a3c', .14], pellet: ['#ffc04a', .08], crescent: ['#ff6a1a', .55], bola: ['#ff8a2f', .3], gust: ['#e8fff0', .5], skel: ['#4ae89a', .22], firewave: ['#ff6a1a', .6] }[L];
    const trail = TR && new Trail(TR[0], TR[1], { life: L === 'glaive' || L === 'bigarrow' ? .28 : .18 }); if (trail) { this.g.add(trail.mesh); this.trails.add(trail); }
    let links, acc = 0, last = 0;
    if (p.chain) { links = range(26).map(i => { const o = new THREE.Mesh(G.link, LINK); this.g.add(o); return o; }); }
    const upd = dt => {
      const y = p.y + (L === 'skel' ? Math.abs(Math.sin(p.t * 14)) * .15 : 0); m.position.set(p.x, y, p.z); m.rotation.y = Math.atan2(p.dx, p.dz);
      if (p.spin) m.rotation.y += p.t * 24; if (L === 'bola') m.rotation.y += p.t * 16; if (L === 'bigarrow' || L === 'gust' || L === 'spark') m.rotation.z = p.t * 12; if (L === 'big') m.rotation.set(p.t * 2, p.t * 3, p.t); if (L === 'bomb') m.rotation.x = p.t * 9;
      if (L === 'rockwave' || L === 'icewave') { const s = Math.min(1, p.t * 7) * (.85 + Math.sin(p.t * 30) * .15); m.scale.set(1, s, 1); } if (L === 'orb') m.scale.setScalar(1 + Math.sin(p.t * 40) * .1);
      if (links) links.forEach((o, i) => { const k = (i + .5) / links.length; o.position.set(p.u.x + (p.x - p.u.x) * k, .95 + Math.sin(k * PI) * .12 + Math.sin(k * 14 - p.t * 30) * .05 * (1 - k), p.u.z + (p.z - p.u.z) * k); o.lookAt(p.x, .95, p.z); o.rotateZ(i % 2 ? PI / 2 : 0); o.visible = i < Math.hypot(p.x - p.u.x, p.z - p.u.z) / .2; });
      if (!dt) return;
      trail?.step(dt, this.cam, m.position);
      acc += dt; const tick = acc > .022; if (tick) acc = 0; const bx = p.x - p.dx * .25, bz = p.z - p.dz * .25;
      const halo = { spark: ['#8fd8ff', 1.1], orb: [p.c, 1.1], big: [p.c, 2], shard: ['#8fe4ff', .9], glaive: ['#b388ff', 1.1], firewave: ['#ff8a2a', 1.5], bigarrow: ['#9df0b4', 1.3], crescent: ['#ff6a1a', 1.5], pellet: ['#ffc04a', .5], dagger: ['#b388ff', .6] }[L];
      if (halo) this.p(p.x, y, p.z, { c: halo[0], tex: T.glow, sz: halo[1], l: .05, a: .55 });
      if (!tick) return;
      const spit = (c, tex, o = {}, n) => this.spray(bx, y, bz, 1, { c, tex, sz: .3, sp: 1, l: .35, ...o }, n);
      if (L === 'spark') { spit('#ffe27a', T.streak, { sp: 4, stretch: .25, sz: .12, k: 1.8 }); if (p.t - last > .06) { last = p.t; this.arc(V(p.x, y, p.z), V(p.x - p.dx + (R() - .5), y + (R() - .5), p.z - p.dz + (R() - .5)), '#8fe4ff', .03, .1, { depth: 3, branch: 0, amp: .4 }); } }
      else if (L === 'shard') { spit('#ffffff', T.snow, { sz: .3, g: 1 }); spit('#bfe8ff', T.smoke, { sz: .55, a: .3, grow: 1, l: .4, sp: .4 }, true); }
      else if (L === 'orb' || L === 'big') { spit(p.c, hero === 'eon' ? T.rune : T.star, { sz: L === 'big' ? .5 : .28, sp: 2, l: .45 }); spit(p.c, T.dot, { sz: .22, r: .35, sp: .5 }); if (L === 'big' && R() < .2) this.wave(p.x, p.z, .8, p.c, .35); }
      else if (L === 'arrow') { if (R() < .4) spit('#cfe86a', T.leaf, { sz: .2, l: .5, g: 2 }, true); }
      else if (L === 'bigarrow') { const a = p.t * 30; this.p(p.x + p.dz * Math.cos(a) * .45, y + Math.sin(a) * .45, p.z - p.dx * Math.cos(a) * .45, { c: '#cfe86a', tex: T.leaf, sz: .3, l: .5, rot: a, spin: 6 }, true); spit('#eaffef', T.streak, { sz: .16, sp: .2, vx: 0, stretch: .1 }); }
      else if (L === 'glaive') spit('#e8d8ff', T.star, { sz: .3, r: .4, sp: .6 });
      else if (L === 'dagger') spit('#b388ff', T.shard, { sz: .22 });
      else if (L === 'rocket') { spit('#ff9a3c', T.flame, { sz: .42, l: .16, rot: 0, sp: .4, k: 1.6 }); if (R() < .7) this.puffs(bx - p.dx * .3, y, bz - p.dz * .3, '#b8aeb4', 1, { sz: .55, l: .8, sp: .5, a: .5 }); }
      else if (L === 'pellet') { if (R() < .5) spit('#ffd76a', T.dot, { sz: .12 }); }
      else if (L === 'crescent') { for (let i = 0; i < 2; i++) this.spray(p.x + p.dz * (R() - .5) * 1.5, .7, p.z - p.dx * (R() - .5) * 1.5, 1, { c: i ? '#ffd24a' : '#ff5a1a', tex: T.flame, sz: .65, sp: .6, up: 1.4, l: .35, rot: 0, spin: 1 }); if (R() < .3) spit('#ffd76a', T.feather, { sz: .35, l: .6, g: 2 }); if (R() < .15) this.decal(p.x, p.z, .65, decalTex('scorch'), '#2a1008', 1.6, { a: .6 }); }
      else if (L === 'bola') spit('#ff8a2f', T.flame, { sz: .6, r: .35, rot: 0, sp: .5, g: -2 });
      else if (L === 'gust') { const a = p.t * 22 + R(); this.p(p.x + p.dz * Math.cos(a) * .8, y + Math.sin(a) * .6, p.z - p.dx * Math.cos(a) * .8, { c: '#cfe86a', tex: T.leaf, sz: .34, l: .45, vx: p.dx * 4, vz: p.dz * 4, rot: a, spin: 9 }, true); spit('#e8fff0', T.smoke, { sz: .8, a: .25, l: .35, grow: 1 }, true); }
      else if (L === 'skel') { spit('#6dffb4', T.flame, { sz: .5, l: .4, g: -2, rot: 0, sp: .4 }); if (R() < .25) this.dust(p.x, p.z, 1); }
      else if (L === 'firewave') { spit('#ff8a2a', T.flame, { sz: .45, rot: 0, sp: .3, l: .25 }); if (R() < .45) spit('#ffd76a', T.feather, { sz: .32, l: .65, g: 2, sp: 1.2 }); }
      else if (L === 'rockwave') { this.puffs(p.x, .25, p.z, '#cbb493', 1, { sz: 1, sp: 1.4, l: .7 }); for (let i = 0; i < 2; i++) this.rocks.add(p.x, .15, p.z, i ? '#8a8490' : '#6f7480', { sp: 3, up: 4.5, sz: .12, r: .7, l: .6 }); this.sparks(p.x, .2, p.z, '#ffab4d', 2, { sp: 4, up: 3 }); if (p.t - last > .075) { last = p.t; this.decal(p.x, p.z, .95, decalTex('crack'), '#1d110c', 2.2); this.decal(p.x, p.z, .7, decalTex('crack'), '#ff8a2a', .55, { add: 1, k: 1.6 }); } }
      else if (L === 'icewave') { this.puffs(p.x, .2, p.z, '#e4f6ff', 1, { sz: .9, a: .45, l: .6 }); spit('#ffffff', T.snow, { r: .7, sp: 1.5, up: 1.5, g: 2, l: .6 }); if (p.t - last > .085) { last = p.t; this.decal(p.x, p.z, 1, decalTex('frost'), '#dff6ff', 1.8, { a: .7 }); this.crystals(p.x - p.dx * .5, p.z - p.dz * .5, .55, 2, .65, { h: .55 }); } }
      else if (L === 'hook') { if (R() < .4) spit('#c9d3e4', T.star, { sz: .25 }); }
    };
    upd(0);
    return { update: upd, end: f => { m.removeFromParent(); links?.forEach(o => o.removeFromParent()); if (trail) trail.dead = 1; if (f) { this.impact(p.x, p.y + .1, p.z, hero, p.r > .4); if (L === 'shard') { for (let i = 0; i < 6; i++) this.ice.add(p.x, p.y, p.z, '#cdefff', { sp: 4, up: 3, sz: .09, sy: 1.8, l: .6 }); } if (p.r > .4) this.wave(p.x, p.z, 1.1, p.c, .3); } } };
  }
  // ---------- зоны ----------
  zone(o) {
    const g = new THREE.Group(); this.g.add(g); let f = () => { }, acc = 0;
    const flat = (mat, y = 0) => { const m = new THREE.Mesh(G.quad, mat); m.position.y = y; g.add(m); return m; };
    if (o.kind === 'rot') {
      const pool = flat(swirlMat('#2f5a1a', '#8fd83a', { add: false, sp: .9, tw: 3, base: .42 })), top = flat(swirlMat('#3a6a10', '#c6ff6a', { sp: -1.3, tw: -4, base: .0 }), .03), rim = new THREE.Mesh(G.ring, glow('#c6ff6a', 1.3, .8)); g.add(rim);
      f = (dt, o) => { const k = Math.min(1, (o.T - o.t) * 4) * Math.min(1, o.t * 3); pool.scale.set(o.r * k, 1, o.r * k); top.scale.set(o.r * k * .9, 1, o.r * k * .9); rim.scale.set(o.r * k * (.97 + Math.sin(o.t * 6) * .025), 1, o.r * k * (.97 + Math.sin(o.t * 6) * .025)); pool.material.uniforms.t.value += dt; top.material.uniforms.t.value += dt; pool.material.uniforms.o.value = .85 * k;
        acc += dt; while (acc > .03) { acc -= .03; const a = R() * TAU, q = Math.sqrt(R()) * o.r, x = o.x + Math.cos(a) * q, z = o.z + Math.sin(a) * q; this.puffs(x, .35, z, R() < .5 ? '#86bf3a' : '#4f7a2a', 1, { sp: .4, up: .7, sz: 1.3, l: 1.3, a: .32 }); if (R() < .5) this.p(x, .15, z, { c: '#d6ff8a', tex: T.bubble, sz: .14 + R() * .22, l: .9, vy: .8 + R(), grow: .6 }); if (R() < .06) this.p(x, .5, z, { c: '#c6ff6a', tex: T.skull, sz: .55, l: 1.1, vy: .9, a: .6 }); } };
    }
    if (o.kind === 'chrono') {
      const dome = new THREE.Mesh(G.sph, shieldMat('#ffb83c', '#fff0c0', 3)), clock = flat(new THREE.MeshBasicMaterial({ map: decalTex('clock'), color: C('#ffd070', 1.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), .02), fill = new THREE.Mesh(G.disc, glow('#6a4a18', 1, .28)); g.add(dome, fill);
      const hands = [.8, .55].map(l => { const p = new THREE.Group(), q = new THREE.Mesh(G.plane, glow('#fff0c0', 1.8, 1, true)); q.position.z = l / 2; q.scale.set(.035, 1, l); p.add(q); p.position.y = .05; g.add(p); return p; });
      const gears = range(3).map(i => { const q = new THREE.Mesh(G.quad, new THREE.MeshBasicMaterial({ map: runeTex(12, 12), color: C('#ffc65c', 1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })); q.position.y = .25 + i * .28; g.add(q); return q; });
      f = (dt, o) => { const k = Math.min(1, (o.T - o.t) * 7) * Math.min(1, o.t * 6); g.scale.setScalar(Math.max(.01, o.r * k)); dome.material.uniforms.t.value += dt * .35; dome.material.uniforms.o.value = .85; hands[0].rotation.y -= dt * .5; hands[1].rotation.y -= dt * .12; clock.rotation.y += dt * .05; gears.forEach((q, i) => { const s = .5 - i * .1; q.scale.set(s, .001, s); q.rotation.y += dt * (i % 2 ? -.4 : .3); }); if (R() < .6) { const a = R() * TAU, q = R() * o.r; this.p(o.x + Math.cos(a) * q, R() * 2.4, o.z + Math.sin(a) * q, { c: '#ffe9b0', tex: R() < .25 ? T.rune : T.dot, sz: .24, l: 1.2, k: 1.4 }); } };
    }
    if (o.kind === 'hole') {
      const core = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: '#030108' })), halo = new THREE.Mesh(G.sph, shader(`float fr=abs(dot(vN,vV)); float n=fbm(vP*3.+vec3(t*2.)); float al=pow(1.-fr,1.5)*smoothstep(0.,.35,fr)*2.4+smoothstep(.6,.8,n)*(1.-fr); gl_FragColor=vec4(mix(c,vec3(2.),pow(1.-fr,3.)),al*o);`, { c: C('#b46cff', 1.6) }, { side: THREE.FrontSide }));
      const disk = new THREE.Mesh(G.quad, swirlMat('#7a2ad8', '#ffb07a', { tw: 9, sp: 9, hole: .34, base: .15 })), disk2 = new THREE.Mesh(G.quad, swirlMat('#3a1a7a', '#e4a8ff', { tw: 8, sp: 6, hole: .12, base: .2 })), floor = flat(swirlMat('#14062a', '#7a3ac0', { add: false, tw: 6, sp: 2.5, base: .4 }));
      const rings = [0, 1].map(i => { const q = new THREE.Mesh(G.tor, glow(i ? '#ff8a5c' : '#e4a8ff', 1.8, 1, true)); g.add(q); return q; }); g.add(core, halo, disk, disk2);
      f = (dt, o) => { const k = Math.min(1, (o.T - o.t) * 4), e = o.t < .25 ? o.t / .25 : 1, z = 1.05 * k * e, y = 1.1; core.position.y = halo.position.y = disk.position.y = y; core.scale.setScalar(Math.max(.01, z * .8)); halo.scale.setScalar(Math.max(.01, z * 1.15)); disk.scale.set(z * 2.4, 1, z * 2.4); disk.rotation.set(.3, 0, .18); disk2.position.y = .55; disk2.scale.set(o.r * .7 * k, 1, o.r * .7 * k); floor.position.y = .02; floor.scale.set(o.r * k, 1, o.r * k);
        rings.forEach((q, i) => { q.position.y = y; q.scale.setScalar(z * (1.45 + i * .35)); q.rotation.set(i ? -.5 : .45, q.rotation.y + dt * (i ? -6 : 5), i ? -.4 : .35); }); for (const q of [halo, disk, disk2, floor]) q.material.uniforms.t.value += dt;
        for (let i = 0; i < 4; i++) { const a = R() * TAU, s = o.r * (.55 + R() * .5), ry = .2 + R() * 1.6; this.p(o.x + Math.cos(a) * s, ry, o.z + Math.sin(a) * s, { c: R() < .5 ? '#c48cff' : '#ff9a6c', tex: T.streak, sz: .16, l: .42, vx: -Math.cos(a) * s * 1.6 - Math.sin(a) * 5, vz: -Math.sin(a) * s * 1.6 + Math.cos(a) * 5, vy: (y - ry) * 2, stretch: .22, k: 1.6 }); }
        if (R() < .25) { const a = R() * TAU, s = o.r * .8; this.p(o.x + Math.cos(a) * s, .2, o.z + Math.sin(a) * s, { c: '#5a4a7a', k: 1, tex: T.chip, sz: .34, l: .7, vx: -Math.cos(a) * 5 - Math.sin(a) * 3, vz: -Math.sin(a) * 5 + Math.cos(a) * 3, vy: 1.6, spin: 8 }, true); }
        this.sh = Math.max(this.sh, .12); };
    }
    const up = (dt, o) => { g.position.set(o.x, .1, o.z); f(dt, o); }; up(0, o); g.traverse(m => { if (m.material) m.material.userData.own = 1; });
    return { update: up, end: () => this.kill({ o: g }) };
  }
  wall(o) {
    const g = new THREE.Group(); this.g.add(g); const dx = o.x2 - o.x1, dz = o.z2 - o.z1, L = Math.hypot(dx, dz); let tk = 0, next = 0;
    if (o.kind === 'storm') {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.3), shader(`vec2 u=vUv; float s=0.; for(int i=0;i<3;i++){ float fi=float(i); float y=.25+.25*fi+(fbm(vec3(u.x*7.,t*(3.+fi),fi*9.))-.5)*.6; s+=min(1.,.01/abs(u.y-y)); }
        float n=fbm(vec3(u.x*9.,u.y*4.-t*3.,t)); float al=s*.85+smoothstep(.55,.8,n)*.3+.16*(1.-u.y); al*=smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x)*smoothstep(1.,.75,u.y); gl_FragColor=vec4(mix(vec3(.25,.6,1.4),vec3(1.8,1.7,1.3),clamp(s*.8-.2,0.,1.)),al*o);`));
      m.userData.geo = 1; m.position.y = 1.2; m.rotation.y = -Math.atan2(dz, dx); g.position.set((o.x1 + o.x2) / 2, 0, (o.z1 + o.z2) / 2); g.add(m);
      const ends = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(dx / 2 * s, 0, dz / 2 * s); const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .2, 2.2, 6), new THREE.MeshToonMaterial({ color: '#3a4a7a' })); post.position.y = 1.1; post.userData.geo = 1; const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.26), glow('#8fe9ff', 2)); gem.position.y = 2.55; gem.userData.geo = 1; const r1 = new THREE.Mesh(G.tor, glow('#ffe27a', 1.6)); r1.scale.setScalar(.3); r1.position.y = 2.2; const r2 = r1.clone(); r2.position.y = .2; r2.scale.setScalar(.36); p.add(post, gem, r1, r2); g.add(p); return { p, gem }; });
      g.traverse(q => { if (q.material) q.material.userData.own = 1; });
      const A = V(o.x1, 2.5, o.z1), B = V(o.x2, 2.5, o.z2);
      this.decal((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, L * .55, decalTex('soft'), '#4aa8ff', o.t + .2, { add: 1, a: .25 });
      for (const [x, z] of [[o.x1, o.z1], [o.x2, o.z2]]) { this.arc(V(x, 12, z), V(x, 2.5, z), '#8fd8ff', .14, .3); this.flash(x, 2.5, z, '#8fe9ff', 2); }
      return { update: (dt, o) => { m.material.uniforms.t.value += dt; const k = Math.min(1, (o.T - o.t) * 6) * Math.min(1, o.t * 3); m.material.uniforms.o.value = k; for (const e of ends) { e.p.scale.set(1, Math.max(.01, k), 1); e.gem.rotation.y += dt * 4; e.gem.position.y = 2.55 + Math.sin(o.t * 6) * .08; }
        if ((next -= dt) <= 0 && k > .8) { next = .12; this.arc(A, B, R() < .5 ? '#8fe9ff' : '#ffe27a', .045, .14, { depth: 5, branch: 2, amp: .09 }); const s = R(); this.arc(V(o.x1 + dx * s, 2.2, o.z1 + dz * s), V(o.x1 + dx * s + (R() - .5), .1, o.z1 + dz * s + (R() - .5)), '#8fe9ff', .035, .12, { depth: 3, branch: 0, amp: .3 }); }
        if (R() < .7) { const s = R(); this.sparks(o.x1 + dx * s, .1 + R() * 2, o.z1 + dz * s, '#bfeaff', 1, { sp: 3, g: 4 }); } }, end: () => this.kill({ o: g }) };
    }
    const n = 9, hs = range(n).map(i => { const h = projMesh('hand', '#6dffb4'), k = (i + .5) / n; h.position.set(o.x1 + dx * k, 0, o.z1 + dz * k); h.rotation.y = R() * 6; h.userData.p = R() * 6; h.userData.s = 1.2 + R() * .7; g.add(h); this.dust(h.position.x, h.position.z, 3); this.decal(h.position.x, h.position.z, .75, decalTex('crack'), '#0e2018', o.t + .3); for (let j = 0; j < 3; j++) this.rocks.add(h.position.x, .1, h.position.z, '#6a5444', { sp: 2.5, up: 4, sz: .1 }); return h; });
    this.decal((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, L * .55, decalTex('soft'), '#3aff9a', o.t + .2, { add: 1, a: .3 });
    return { update: (dt, o) => { tk += dt; const e = Math.min(1, tk * 5) * Math.min(1, o.t * 4); for (const h of hs) { h.position.y = -1.6 * (1 - e); h.scale.setScalar(h.userData.s); h.rotation.x = Math.sin(tk * 4 + h.userData.p) * .22; h.rotation.z = Math.cos(tk * 3 + h.userData.p) * .2; }
      for (let i = 0; i < 2; i++) if (R() < .5) { const k = R(), x = o.x1 + dx * k + (R() - .5) * .6, z = o.z1 + dz * k + (R() - .5) * .6; this.p(x, .15, z, { c: '#4ae89a', tex: T.flame, sz: .55 + R() * .4, l: .7, vy: 1 + R(), a: .7 }); if (R() < .08) this.p(x, .8, z, { c: '#d8ffe8', tex: T.skull, sz: .5, l: 1, vy: 1, a: .7 }); } }, end: () => { for (const h of hs) this.dust(h.position.x, h.position.z, 3); g.removeFromParent(); } };
  }
  portal(o) {
    const g = new THREE.Group(); this.g.add(g);
    const P = [[o.a, '#4db8ff', '#bff0ff'], [o.b, '#ff9a3c', '#ffe0a0']].map(([p, c, c2]) => {
      const q = new THREE.Group(), sw = new THREE.Mesh(G.quad, swirlMat(c, c2, { tw: 8, sp: 6, base: .45 })), gear = new THREE.Group(), r = new THREE.Mesh(G.tor, glow(c, 1.9)), col = new THREE.Mesh(G.column, columnMat(c));
      const brass = new THREE.MeshToonMaterial({ color: '#c58a45' }); for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(G.box, brass), a = i / 10 * TAU; b.position.set(Math.sin(a) * 1.02, .03, Math.cos(a) * 1.02); b.rotation.y = a; b.scale.set(.24, .12, .2); gear.add(b); }
      sw.scale.set(.95, 1, .95); sw.position.y = .03; r.scale.setScalar(.95); col.scale.set(.82, 1.7, .82); col.position.y = .85; q.add(sw, gear, r, col); q.position.set(p.x, .1, p.z); g.add(q); this.flash(p.x, .8, p.z, c, 3, .25); this.wave(p.x, p.z, 1.7, c, .4); return { q, sw, gear, r, col, p, c };
    });
    g.traverse(m => { if (m.material) m.material.userData.own = 1; });
    return { update: (dt, o) => { const e = Math.min(1, (6 - o.t) * 5) * Math.min(1, o.t * 4); for (const { q, sw, gear, r, col, p, c } of P) { q.scale.setScalar(Math.max(.01, e)); sw.material.uniforms.t.value += dt; col.material.uniforms.t.value += dt; col.material.uniforms.o.value = .55; gear.rotation.y += dt * 1.6; r.position.y = .12 + Math.sin(o.t * 5) * .08; if (R() < .5) { const a = R() * TAU; this.p(p.x + Math.cos(a) * .7, .1, p.z + Math.sin(a) * .7, { c, tex: T.streak, sz: .14, l: .6, vy: 2 + R() * 2.5, stretch: .2, k: 1.7 }); } } }, end: () => this.kill({ o: g }) };
  }
  ray(u) {
    const g = new THREE.Group(); this.g.add(g);
    const a = new THREE.Mesh(G.cyl, glow('#ffffff', 2.4, 1, true)), b = new THREE.Mesh(G.cyl, glow('#ff5f4d', 2, .9, true));
    const flow = shader(`float an=atan(vP.x,vP.z); float n=fbm(vec3(cos(an)*3.,sin(an)*3.,vP.y*14.-t*16.)); float al=smoothstep(.4,.75,n)*.9+.12; gl_FragColor=vec4(mix(c,vec3(2.),smoothstep(.7,.9,n)),al*o);`, { c: C('#ff3a5a', 1.5) });
    const c = new THREE.Mesh(G.column, flow), coils = range(2).map(i => { const m = ribbonMesh(30, i ? '#ffb07a' : '#ff5f6d', 1.4); this.g.add(m); return m; });
    g.add(a, b, c); for (const m of [a, b, c]) { m.rotation.x = PI / 2; m.material.userData.own = 1; }
    let t = 0, done = 0, acc = 0;
    return {
      update: (dt, x, z, dx, dz, L) => {
        t += dt; acc += dt; const w = .2 + Math.sin(t * 50) * .03; g.position.set(x + dx * (.6 + L / 2), .95, z + dz * (.6 + L / 2)); g.rotation.y = Math.atan2(dx, dz); a.scale.set(w * .5, L, w * .5); b.scale.set(w, L, w); c.scale.set(w * 2.3, L, w * 2.3); flow.uniforms.t.value = t;
        if (this.cam) coils.forEach((m, j) => { const pts = range(30).map(i => { const s = i / 29, an = s * 18 - t * 22 + j * PI, q = .42 * Math.sin(PI * Math.min(.9, .1 + s)); return V(x + dx * (.6 + L * s) + dz * Math.cos(an) * q, .95 + Math.sin(an) * q, z + dz * (.6 + L * s) - dx * Math.cos(an) * q); }); fillRibbon(m.geometry, pts, this.cam, () => .06, () => .9); });
        const ex = x + dx * (L + .5), ez = z + dz * (L + .5);
        this.p(x + dx * .7, .95, z + dz * .7, { c: '#ff6a5d', tex: T.glow, sz: 1.5, l: .05 }); this.p(x + dx * .7, .95, z + dz * .7, { c: '#ffffff', tex: T.star, sz: 1.1, l: .05, rot: t * 9 });
        this.p(ex, .7, ez, { c: '#ff8a5c', tex: T.glow, sz: 2.2, l: .06 }); this.sparks(ex, .5, ez, '#ffb07a', 3, { sp: 8, up: 4 });
        if (acc > .09) { acc = 0; this.puffs(ex, .3, ez, '#4a2a2a', 1, { sz: .8, l: .7 }); this.decal(ex, ez, .7, decalTex('scorch'), '#140604', 2); this.decal(ex, ez, .5, decalTex('soft'), '#ff5a1a', .7, { add: 1, k: 1.4 }); }
        if (R() < .5) { const k = R() * L; this.sparks(x + dx * k, .9, z + dz * k, '#ff5f4d', 1, { sp: 3 }); }
        this.sh = Math.max(this.sh, .1);
      }, end: () => { if (!done) { done = 1; this.kill({ o: g }); for (const m of coils) this.kill({ o: m }); } },
    };
  }
  // ---------- реквизит ----------
  addProps(w, th) { this.pal = th.pal; for (const p of w.props) { const m = propMesh(p.kind, th.pal); m.position.set(p.x, 0, p.z); m.rotation.y = R() * 6.28; m.scale.setScalar(.95 + R() * .25); m.userData.bs = m.scale.x; this.g.add(m); this.props.set(p, m); } }
  propHit(p) { this.propHits.set(p, 1); snd('hit', p.x, p.z); }
  runeSpawn(p) { // парящая руна: вращающийся объект над светящимся кругом и лучом, видна издалека
    const heal = p.kind === 'runeHeal', c = heal ? '#7dff9a' : '#6db7ff', g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.scale.setScalar(.01);
    const mk = (geo, mat, x, y, z, o = {}, to = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.s) m.scale.set(...o.s); if (o.r) m.rotation.set(...o.r); if (o.geo) m.userData.geo = 1; to.add(m); return m; };
    mk(G.quad, new THREE.MeshBasicMaterial({ map: runeTex(heal ? 4 : 6, 12, 1), color: C(c, 1.4), transparent: true, depthWrite: false }), 0, .05, 0, { s: [1.15, 1, 1.15] });
    mk(new THREE.CylinderGeometry(.3, .48, 7, 16, 1, true), columnMat(c), 0, 3.6, 0, { geo: 1 });
    const pedM = new THREE.MeshToonMaterial({ color: heal ? '#8a8f9c' : '#5a4a3a' });
    mk(new THREE.CylinderGeometry(.3, .42, .24, 7), pedM, 0, .12, 0, { geo: 1 }); mk(new THREE.CylinderGeometry(.34, .34, .07, 7), pedM, 0, .27, 0, { geo: 1 });
    const top = new THREE.Group(); top.position.y = 1.05; g.add(top);
    if (heal) {
      mk(G.sph, glow('#54e080', 1.5, .95), 0, 0, 0, { s: [.34, .34, .34] }, top); mk(G.sph, glow('#eaffef', 1.9, .9), 0, 0, 0, { s: [.16, .16, .16] }, top);
      for (const zz of [.33, -.33]) { mk(G.box, glow('#eaffef', 1.8, .95), 0, 0, zz, { s: [.09, .4, .06] }, top); mk(G.box, glow('#eaffef', 1.8, .95), 0, 0, zz, { s: [.3, .09, .06] }, top); }
      mk(G.tor, glow('#ffd94d', 1.4, .9), 0, 0, 0, { s: [.54, .54, .54], r: [1.25, 0, .3] }, top);
    } else {
      mk(G.crystal, iceMat('#9fd4ff', '#1a4ad8'), 0, -.5, 0, { s: [.3, 1, .3] }, top);
      for (let i = 0; i < 3; i++) { const a = i * 2.09; mk(G.crystal, iceMat('#cfe8ff', '#2f7bff'), Math.sin(a) * .44, -.25, Math.cos(a) * .44, { s: [.1, .45, .1], r: [Math.cos(a) * .4, 0, -Math.sin(a) * .4] }, top); }
      mk(G.tor, glow('#58b7ff', 1.5, .9), 0, 0, 0, { s: [.56, .56, .56], r: [1.1, 0, .3] }, top);
    }
    g.traverse(m => { if (m.material) m.material.userData.own = 1; });
    if (p.float) g.position.y = .65;
    this.g.add(g); this.props.set(p, g); this.runeTops.set(p, { top, g, dir: heal ? 1 : -1, grow: 0, float: !!p.float });
    this.wave(p.x, p.z, 2.4, c, .6); this.pillar(p.x, p.z, .8, c, .6, 5); this.burst(p.x, 1, p.z, c, 24, { sp: 4 }); snd('ult', p.x, p.z); this.on.runeSpawn?.(p);
  }
  runeBonus(p, s) { const c = p.kind === 'runeHeal' ? '#7dff9a' : '#6db7ff'; this.burst(p.x, 1, p.z, c, 22, { sp: 5 }); this.flash(p.x, 1, p.z, c, 3, .25); if (s) { this.wave(s.x, s.z, 1.6, c, .5); this.pillar(s.x, s.z, .7, c, .5, 5); this.spray(s.x, .5, s.z, 14, { c, tex: p.kind === 'runeHeal' ? T.plus : T.shard, sz: .35, sp: 1.5, up: 3.5, l: .9 }); } snd('ult', p.x, p.z); this.on.runeBonus?.(p, s); }
  propDie(p) { const m = this.props.get(p); if (!m) return; this.props.delete(p); this.runeTops.delete(p); if (p.rune) { this.tw(m, .4, k => m.scale.setScalar(Math.max(.01, (1 - k) * 1.15))); return; } this.tw(m, .45, k => { m.rotation.z = k * 1.4; m.position.y = -k * .5; m.scale.multiplyScalar(.985); }); this.dust(p.x, p.z, 12); for (let i = 0; i < 12; i++) this.rocks.add(p.x, .5, p.z, i % 2 ? '#7a5232' : this.pal?.[0] || '#6f9a3e', { sp: 4, up: 5, sz: .15, r: .4 }); snd('rock', p.x, p.z); }
  propFall(p) { const m = this.props.get(p); if (!m) return; this.props.delete(p); this.tw(m, 1.8, k => { m.position.y = -30 * k * k; m.rotation.x = k * 3; }); }
  unit(u) { this.on.unit?.(u); } unitGone(u) { this.on.unitGone?.(u); }
}
const LINK = new THREE.MeshToonMaterial({ color: '#b4c0d4' }); LINK.userData.shared = 1;
