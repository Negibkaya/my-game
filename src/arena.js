// Разрушаемый остров из гексов. Arena — чистая логика (работает и без графики), ArenaView — отрисовка.
import * as THREE from 'three';
import * as D from './dmath.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CFG } from './balance.js';
export const HEX = .8, SQ3 = Math.sqrt(3);
const EXTRA = 3; // пустые кольца вокруг острова: там ледяная тропа может достроить землю

const sq = v => v * v;
export class Arena {
  constructor(rings, rnd = Math.random) {
    this.rings = rings; this.R = rings + EXTRA; this.tiles = []; this.map = new Map(); this.rnd = rnd; this.dirty = new Set(); this.active = new Set();
    this.version = 0; this.time = 0; this.front = rings + 3; this.shrinkStart = CFG.arena.shrinkStart; this.tileHp = CFG.arena.tileHp; this.sudden = false; this.onFall = () => { }; this.onWarn = () => { };
    const R = this.R, ph = rnd() * 9;
    for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
      const x = HEX * SQ3 * (q + r / 2), z = HEX * 1.5 * r, d = D.hypot(x, z) / (HEX * SQ3 * .955), a = D.atan2(z, x);
      const order = d + D.sin(a * 3 + ph) * .7 + D.sin(a * 7 + ph * 2) * .35 + (rnd() - .5) * .9;
      const t = { i: this.tiles.length, q, r, x, z, d, order, hp: CFG.arena.tileHp, state: order < rings + .3 ? 'solid' : 'void', t: 0, y: 0, vy: 0, rx: 0, rz: 0, wx: 0, wz: 0, foot: 0, ice: 0, seed: rnd() };
      if (t.state === 'void') t.hp = 0;
      this.tiles.push(t); this.map.set(q + ',' + r, t);
    }
    this.nb = this.tiles.map(t => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([a, b]) => this.map.get((t.q + a) + ',' + (t.r + b))).filter(Boolean));
    this.solidCount = this.tiles.filter(t => t.state === 'solid').length; this.total = this.solidCount;
  }
  tileAt(x, z) {
    const r = z / (HEX * 1.5), q = x / (HEX * SQ3) - r / 2; let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r);
    const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dz >= dy) rz = -rx - ry;
    return this.map.get(rx + ',' + rz);
  }
  solid(x, z) { const t = this.tileAt(x, z); return !!t && (t.state === 'solid' || t.state === 'warn'); }
  safe(x, z) { const t = this.tileAt(x, z); return !!t && t.state === 'solid' && t.order < this.front - 1.1; }
  footing(x, z, r = .26) { return this.solid(x, z) || this.solid(x + r, z) || this.solid(x - r, z) || this.solid(x, z + r) || this.solid(x, z - r); }
  drop(t, delay) { if (t.state !== 'solid' && t.state !== 'warn') return; if (t.state === 'warn') t.t = Math.min(t.t, delay); else { t.state = 'warn'; t.t = delay; } t.warn0 = delay; this.active.add(t); this.dirty.add(t); this.version++; }
  // amt=1 — трещина, 2 — сразу обрушить
  damage(x, z, r, amt = 1) {
    let n = 0;
    for (const t of this.tiles) if (t.state === 'solid' && sq(t.x - x) + sq(t.z - z) < sq(r + .2)) { t.hp -= amt; n++; this.dirty.add(t); if (t.hp <= 0) this.drop(t, .22 + this.rnd() * .3); }
    return n;
  }
  damageLine(x, z, dx, dz, len, w, amt) { for (const t of this.tiles) if (t.state === 'solid') { const px = t.x - x, pz = t.z - z, k = px * dx + pz * dz; if (k > -.3 && k < len && Math.abs(px * dz - pz * dx) < w) { t.hp -= amt; this.dirty.add(t); if (t.hp <= 0) this.drop(t, .15 + k * .03); } } }
  shatterCracked(x, z, r) { let n = 0; for (const t of this.tiles) if (t.state === 'solid' && t.hp <= 1 && t.hp < this.tileHp && sq(t.x - x) + sq(t.z - z) < r * r) { this.drop(t, .15 + D.hypot(t.x - x, t.z - z) * .05); n++; } return n; }
  freeze(x, z, r, dur) { // достроить лёд над пустотой
    for (const t of this.tiles) if (sq(t.x - x) + sq(t.z - z) < r * r) {
      if (t.state === 'void' || t.state === 'falling') { t.state = 'solid'; t.hp = 1; t.ice = dur; t.y = -.6; t.vy = 0; t.rx = t.rz = t.wx = t.wz = 0; t.rise = 1; this.active.add(t); this.version++; }
      else if (t.ice) t.ice = dur;
      this.dirty.add(t);
    }
  }
  step(dt, feet = []) {
    this.time += dt; const T = this.time - this.shrinkStart;
    if (T > 0) {
      const fast = (this.rings - 2.6) / 110 * CFG.arena.shrinkSpeed; this.front = this.rings + .8 - T * fast;
      if (this.front < 3.4) { this.sudden = true; this.front = Math.max(-1, 3.4 - (T - (this.rings - 2.6) / fast) * .085 * CFG.arena.shrinkSpeed); }
      this.acc = (this.acc || 0) + dt;
      if (this.acc > .12) { this.acc = 0; for (const t of this.tiles) if (t.state === 'solid' && t.order > this.front && !t.ice) this.drop(t, CFG.arena.warnDelay + this.rnd() * .9); }
    }
    if (this.sudden) for (const p of feet) { const t = this.tileAt(p.x, p.z); if (t && t.state === 'solid') { t.foot += dt; if (t.foot > .55 && t.hp > 1) { t.hp = 1; this.dirty.add(t); } if (t.foot > 1.15) this.drop(t, .45); } }
    for (const t of this.active) {
      if (t.state === 'warn') { t.t -= dt; if (t.t <= 0) { t.state = 'falling'; t.vy = 0; t.hp = 0; t.ice = 0; t.wx = (this.rnd() - .5) * 2.4; t.wz = (this.rnd() - .5) * 2.4; this.version++; this.onFall(t); } }
      else if (t.state === 'falling') { t.vy -= 17 * dt; t.y += t.vy * dt; t.rx += t.wx * dt; t.rz += t.wz * dt; if (t.y < -34) { t.state = 'void'; this.active.delete(t); } }
      else { if (t.rise) { t.y += dt * 5; if (t.y >= 0) { t.y = 0; t.rise = 0; } } if (t.ice) { t.ice -= dt; if (t.ice <= 0) this.drop(t, .5); } else if (!t.rise) this.active.delete(t); }
      this.dirty.add(t);
    }
  }
  // шаг к цели по твёрдым плиткам (BFS), если напрямую — пропасть
  nextStep(x, z, gx, gz) {
    const s = this.tileAt(x, z), g = this.tileAt(gx, gz); if (!s || !g || s === g) return { x: gx, z: gz };
    const d = D.hypot(gx - x, gz - z), n = Math.ceil(d / .5); let clear = true;
    for (let i = 1; i <= n; i++) if (!this.solid(x + (gx - x) * i / n, z + (gz - z) * i / n)) { clear = false; break; }
    if (clear) return { x: gx, z: gz };
    const prev = new Map([[g, g]]), Q = [g];
    for (let i = 0; i < Q.length; i++) for (const n of this.nb[Q[i].i]) if (!prev.has(n) && n.state === 'solid') { prev.set(n, Q[i]); if (n === s) { let a = prev.get(s); const b = prev.get(a); if (b) a = b; return { x: a.x, z: a.z }; } Q.push(n); }
    return null;
  }
  centroid() { let x = 0, z = 0, n = 0; for (const t of this.tiles) if (t.state === 'solid' && t.order < this.front - .8) { x += t.x; z += t.z; n++; } return n ? { x: x / n, z: z / n, n } : { x: 0, z: 0, n: 0 }; }
}

export const THEMES = [
  { name: 'Заоблачный луг', cap: ['#79b851', '#86c45a', '#6cab4d', '#93cc62'], path: ['#d9c39a', '#cdb58a'], plaza: '#e9dcc0', rock: ['#8a6a55', '#7b5d4b'], tuft: '#5b9a43', ground: '#c9e85a', bloom: ['#ff9ec6', '#ffd94d', '#fff3f8'], props: ['tree', 'oak', 'bush', 'rock', 'shroom', 'tree', 'bush', 'rock'], pal: ['#4f9a56', '#62ad60', '#8d8794', '#a39caa', '#ffd27a'], sky: ['#6f8fd6', '#e9b8c4', '#fbe3cf'], sun: '#fff1d8', hemi: ['#dfeaff', '#a08a90'], crack: '#ff4a2e' },
  { name: 'Стылый шпиль', cap: ['#b4cbdd', '#a7c0d6', '#bfd5e4', '#9cb8d0'], path: ['#7288ab', '#687ea2'], plaza: '#8595b8', rock: ['#566a92', '#4a5c83'], tuft: '#a8d4e6', ground: '#ffffff', bloom: ['#ffffff', '#cfeeff', '#9fd8ff'], props: ['tree', 'crystal', 'rock', 'bush', 'crystal', 'tree', 'rock'], pal: ['#e6f1f8', '#a9c9dc', '#6f81a6', '#8797ba', '#8fe6ff'], sky: ['#1f2f63', '#4a6db0', '#a6d2ea'], sun: '#eaf3ff', hemi: ['#cfe2ff', '#6b78a8'], crack: '#ff3d5a' },
  { name: 'Пепельный кратер', cap: ['#5b4f5e', '#655767', '#524755', '#6d5d6b'], path: ['#8a6a5c', '#7e6054'], plaza: '#98786a', rock: ['#3b323f', '#332b37'], tuft: '#c96a3a', ground: '#ff8a3c', bloom: ['#ff8a3c', '#ffb35c', '#ff6a2e'], props: ['rock', 'crystal', 'dead', 'rock', 'crystal', 'dead'], pal: ['#6d5d6b', '#7d6a78', '#4a404e', '#5a4e5e', '#ff9a4a'], sky: ['#8f1d12', '#ff6a1f', '#ffd36a'], lava: 1, sun: '#ffe0c0', hemi: ['#ffd9c4', '#8a4a44'], crack: '#ffb02e' },
];

function hexGeo(profile) { const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 6).toNonIndexed(); g.computeVertexNormals(); return g; }
// декоративная геометрия земли: краска вершин градиентом по локальной высоте, затем поворот/масштаб/сдвиг
function decorPart(g, c1, c2, x = 0, y = 0, z = 0, o = {}) {
  if (g.index) g = g.toNonIndexed(); g.computeBoundingBox();
  const p = g.attributes.position, y0 = g.boundingBox.min.y, dy = (g.boundingBox.max.y - y0) || 1, a = new THREE.Color(c1), b = new THREE.Color(c2), arr = new Float32Array(p.count * 3), cc = new THREE.Color(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cc.copy(a).lerp(b, Math.min(1, Math.max(0, (v.y - y0) / dy))); arr.set([cc.r, cc.g, cc.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (o.s) g.scale(o.s[0], o.s[1], o.s[2]); if (o.r) { g.rotateX(o.r[0] || 0); g.rotateY(o.r[1] || 0); g.rotateZ(o.r[2] || 0); } g.translate(x, y, z); return g;
}
function grassGeo(th) { // пучок травинок: градиент от тёмного низа к светлой вершине
  const lo = new THREE.Color(th.tuft).multiplyScalar(.75), hi = new THREE.Color(th.tuft).lerp(new THREE.Color('#ffffff'), .5);
  return mergeGeometries([[0, 0, .38, .06, 0], [.09, .02, .33, .14, -.4], [-.08, .05, .3, -.1, .44], [.03, -.09, .28, .5, .1], [-.05, -.07, .34, .36, -.3], [.08, -.06, .25, -.3, -.52], [-.1, -.02, .27, .05, .55], [.05, .09, .31, -.35, -.15]].map(([x, z, h, rx, rz]) => decorPart(new THREE.ConeGeometry(.04, h, 4), lo, hi, x, h * .4, z, { r: [rx, 0, rz] })));
}
function pebbleGeo(th) {
  return mergeGeometries([[.15, 0, 0, 0, th.pal[2]], [.09, .18, .13, 1.2, th.pal[3]], [.06, -.14, -.07, 2.4, th.pal[2]]].map(([r, x, z, a, c]) => decorPart(new THREE.IcosahedronGeometry(r, 0), c, c, x, r * .32, z, { s: [1, .55, 1], r: [0, a, 0] })));
}
function bloomGeo(th) { // цветочки/снежные кристаллы/уголёчки — по палитре темы
  const stem = new THREE.Color(th.tuft).multiplyScalar(.6), parts = [];
  [[-.08, .03, .22, 0], [.05, -.05, .27, 1], [.13, .07, .19, 2]].forEach(([x, z, h, i]) => {
    parts.push(decorPart(new THREE.ConeGeometry(.013, h, 4), stem, stem, x * .55, h * .42, z * .55, { r: [z * 2.2, 0, -x * 2.2] }));
    parts.push(decorPart(new THREE.IcosahedronGeometry(.048, 0), th.bloom[i], th.bloom[i], x, h + .02, z));
  });
  return mergeGeometries(parts);
}
let crackTex;
function getCrackTex() {
  if (crackTex) return crackTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.lineCap = 'round';
  for (const [w, a] of [[9, .35], [4, 1]]) { g.lineWidth = w; g.strokeStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < 6; i++) { let an = i * 1.05 + .3, x = 4 * Math.cos(an), y = 4 * Math.sin(an); g.beginPath(); g.moveTo(x, y); for (let k = 1; k < 5; k++) { an += Math.sin(i * 7.3 + k * 4.1) * .55; x += Math.cos(an) * 13; y += Math.sin(an) * 13; g.lineTo(x, y); if (k === 2) { g.lineTo(x + Math.cos(an + 1) * 12, y + Math.sin(an + 1) * 12); g.moveTo(x, y); } } g.stroke(); } }
  return crackTex = new THREE.CanvasTexture(c);
}
export function skyPlane(th) {
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, a: { value: new THREE.Color(th.sky[0]) }, b: { value: new THREE.Color(th.sky[1]) }, c: { value: new THREE.Color(th.sky[2]) }, lava: { value: th.lava || 0 } }, depthWrite: false,
    vertexShader: 'varying vec2 p; varying float z; void main(){ p=position.xy; z=-(modelViewMatrix*vec4(position,1.)).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t,lava; uniform vec3 a,b,c; varying vec2 p; varying float z;
      float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);} float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float f(vec2 v){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(v);v=v*2.03+7.;w*=.5;}return s;}
      void main(){ vec2 v=p*.055+vec2(t*.05,t*.02); float q=f(v+f(v*1.3+t*.03)*1.6); float k=lava>.5? smoothstep(.62,.36,q):smoothstep(.25,.72,q);
        vec3 o=lava>.5? mix(a*.35,mix(b,c*1.3,smoothstep(.5,1.,k)),smoothstep(.0,.6,k)) : mix(a,mix(b,c,smoothstep(.45,1.,k)),smoothstep(0.,.75,k)); gl_FragColor=vec4(o,1.); #include <colorspace_fragment>
      }`.replace('gl_FragColor=vec4(o,1.); #include', 'o=mix(o,b,smoothstep(95.,190.,z)); gl_FragColor=vec4(o,1.);\n#include') });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), m); o.rotation.x = -Math.PI / 2; o.position.y = -27; o.renderOrder = -5; o.userData.mat = m; return o;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), Cl = new THREE.Color(), Cr = new THREE.Color(), ICE = new THREE.Color('#a8e8ff');
export class ArenaView {
  constructor(arena, th) {
    this.a = arena; this.th = th; this.group = new THREE.Group(); const n = arena.tiles.length, rnd = Math.random;
    this.capMat = new THREE.MeshToonMaterial({});
    // бесшовная земля: шум по мировым координатам поверх instance-цвета плитки (зона plaza/path/cap), паттерн идёт через швы
    this.capMat.onBeforeCompile = s => {
      s.uniforms.uAccent = { value: new THREE.Color(th.ground || '#ffffff') }; s.uniforms.uLava = { value: th.lava ? 1 : 0 };
      s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;\n#endif');
      s.fragmentShader = ('varying vec3 vWp;\nuniform vec3 uAccent;\nuniform float uLava;\nfloat gh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat gvnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }\nfloat gfbm(vec2 p){ float v = 0., a = .5; for(int i = 0; i < 4; i++){ v += a * gvnoise(p); p *= 2.03; a *= .5; } return v; }\n') + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vWp.xz; float n1 = gfbm(p * .32), n2 = gfbm(p * 1.6 + 7.), n3 = gfbm(p * 6. + 13.);
        diffuseColor.rgb *= (.82 + .36 * n1) * (.9 + .18 * n2);
        float gpch = smoothstep(.6, .82, gfbm(p * .55 + 31.));
        diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, gpch * .16 * (1. - uLava));
        float sp = step(.993, gh21(floor(p * 6.)));
        diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, sp * (.08 + .1 * n3) * (1. - uLava * .5));
        if (uLava > .5) diffuseColor.rgb += uAccent * smoothstep(.7, .9, gfbm(p * 2.8 + 3.)) * .3 * (.5 + .5 * n3); }`);
    };
    this.capMat.customProgramCacheKey = () => 'ground1';
    this.rockMat = new THREE.MeshLambertMaterial({ flatShading: true });
    this.cap = new THREE.InstancedMesh(hexGeo([[0, -.42], [HEX * 1.01, -.42], [HEX * 1.01, -.08], [HEX, 0], [0, 0]]), this.capMat, n);
    this.rock = new THREE.InstancedMesh(hexGeo([[0, -1], [HEX * .34, -1], [HEX * .72, -.5], [HEX, 0]]), this.rockMat, n);
    const cg = new THREE.CircleGeometry(HEX * .9, 6, Math.PI / 6); cg.rotateX(-Math.PI / 2);
    this.crack = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ map: getCrackTex(), transparent: true, depthWrite: false, color: new THREE.Color(th.crack).multiplyScalar(1.5), polygonOffset: true, polygonOffsetFactor: -2 }), n);
    this.cap.receiveShadow = true; this.cap.castShadow = false; this.group.add(this.rock, this.cap, this.crack);
    // мелкий декор земли (без коллизий): пучки травы с покачиванием, камешки, цветочки по теме
    this.timeU = { value: 0 };
    const grassMat = new THREE.MeshToonMaterial({ vertexColors: true }), timeU = this.timeU;
    grassMat.onBeforeCompile = s => { s.uniforms.uTime = timeU; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
      vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
      vec2 ip = vec2(0.);
#endif
      float swf = pow(clamp(transformed.y / .4, 0., 1.), 2.);
      transformed.x += sin(uTime * 1.9 + ip.x * 1.7 + ip.y * 2.3) * .05 * swf;
      transformed.z += cos(uTime * 1.4 + ip.x * 1.3 - ip.y) * .04 * swf;`); };
    grassMat.customProgramCacheKey = () => 'grass1';
    this.decor = []; const dc = { grass: 0, pebble: 0, bloom: 0 };
    const addD = (kind, t, s) => this.decor.push({ t, x: (rnd() - .5) * .85, z: (rnd() - .5) * .85, s, a: rnd() * 6.28, kind, i: dc[kind]++ });
    for (const t of arena.tiles) if (t.state === 'solid') {
      if (t.d >= 2.4) { if (rnd() > .22) addD('grass', t, .95 + rnd() * .55); if (rnd() > .74) addD('grass', t, .75 + rnd() * .5); }
      else if (rnd() > .8) addD('grass', t, .55 + rnd() * .3);
      if (rnd() > .8) addD('pebble', t, 1 + rnd() * .5);
      if (t.d >= 2.4 && rnd() > .8) addD('bloom', t, .8 + rnd() * .45);
    }
    this.decorMeshes = {
      grass: new THREE.InstancedMesh(grassGeo(th), grassMat, Math.max(1, dc.grass)),
      pebble: new THREE.InstancedMesh(pebbleGeo(th), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, dc.pebble)),
      bloom: new THREE.InstancedMesh(bloomGeo(th), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, dc.bloom)),
    };
    for (const k in dc) { const m = this.decorMeshes[k]; for (let i = 0; i < dc[k]; i++) m.setColorAt(i, Cl.setScalar(.8 + rnd() * .4)); if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); }
    this.decorBy = new Map(); this.decor.forEach(o => { if (!this.decorBy.has(o.t)) this.decorBy.set(o.t, []); this.decorBy.get(o.t).push(o); });
    for (const m of [this.cap, this.rock, this.crack]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    for (const t of arena.tiles) {
      const path = Math.abs(Math.sin(t.x * .33 + 1) * 3.4 - t.z * .8) < 1.1 || t.d < 2.4;
      t.base = new THREE.Color(t.d < 2.4 ? th.plaza : path ? th.path[0] : th.cap[1]); if (t.d > 1.4 && t.d < 2.4) t.base.multiplyScalar(.86);
      t.depth = 1.1 + Math.max(0, arena.rings - t.d) * .62 + t.seed * 1.7; t.h = 0; t.intro = .15 + t.d * .055 + t.seed * .15;
      this.rock.setColorAt(t.i, Cl.set(th.rock[t.i % 2])); this.cap.setColorAt(t.i, t.base);
    }
    this.introT = 0; this.refresh();
  }
  refresh() { for (const t of this.a.tiles) this.put(t); this.flush(); }
  put(t) {
    const vis = t.state !== 'void'; let y = t.y + t.h, x = t.x, z = t.z, s = vis ? 1 : 0, wob = 0;
    if (this.introT < 1.7) { const k = Math.min(1, Math.max(0, (this.introT - t.intro) / .55)), e = 1 - (1 - k) ** 3; y -= (1 - e) * 16; if (k <= 0) s = 0; }
    if (t.state === 'warn') { const k = 1 - Math.min(1, t.t / (t.warn0 || 1)); wob = .02 + k * .05; x += Math.sin(this.a.time * 47 + t.i) * wob; z += Math.cos(this.a.time * 41 + t.i * 2) * wob; y -= k * .16; }
    Q.setFromEuler(E.set(t.rx, 0, t.rz)); M.compose(P.set(x, y, z), Q, Sc.set(s, s, s)); this.cap.setMatrixAt(t.i, M);
    M.compose(P.set(x, y - .4, z), Q, Sc.set(s, s * (t.ice ? .4 : t.depth), s)); this.rock.setMatrixAt(t.i, M);
    const cr = vis && t.hp < this.a.tileHp && !t.ice && t.state !== 'falling' ? 1 : 0; M.compose(P.set(x, y + .015, z), Q, Sc.set(cr, 1, cr)); this.crack.setMatrixAt(t.i, M);
    if (t.ice) Cl.copy(ICE); else { Cl.copy(t.base); if (t.state === 'warn') Cl.lerp(Cr.set('#e2402e'), .35 + .3 * Math.sin(this.a.time * 14 + t.i)); else if (t.hp < this.a.tileHp) Cl.lerp(Cr.set('#a8382c'), .45); }
    this.cap.setColorAt(t.i, Cl);
    for (const o of this.decorBy.get(t) || []) { let k = t.hp > 0 && s > 0 ? o.s * s : 0; if (t.ice && o.kind !== 'pebble') k = 0; Q.setFromEuler(E.set(o.kind === 'grass' ? .1 : .02, o.a, .05)); M.compose(P.set(x + o.x, y, z + o.z), Q, Sc.set(k, k, k)); this.decorMeshes[o.kind].setMatrixAt(o.i, M); }
  }
  flush() { for (const m of [this.cap, this.rock, this.crack, ...Object.values(this.decorMeshes)]) m.instanceMatrix.needsUpdate = true; this.cap.instanceColor.needsUpdate = true; }
  update(dt) { this.timeU.value += dt; if (this.introT < 1.7) { this.introT += dt; this.refresh(); return; } if (this.a.dirty.size) { for (const t of this.a.dirty) this.put(t); this.a.dirty.clear(); this.flush(); } }
  dispose() { this.group.removeFromParent(); for (const m of [this.cap, this.rock, this.crack, ...Object.values(this.decorMeshes)]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
}
