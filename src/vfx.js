// Фирменные эффекты героев: спрайты-частицы, печати, шлейфы, декали, ауры.
// Только картинка: симуляцию не трогает, поэтому Math.random здесь безопасен.
import * as THREE from 'three';
const R = Math.random, PI = Math.PI, TAU = PI * 2;
const rr = (a, b) => a + R() * (b - a);
const col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
// ---------- атлас форм 4×4 ----------
export const SH = { dot: 0, spark: 1, snow: 2, leaf: 3, feather: 4, star: 5, gear: 6, skull: 7, bubble: 8, drop: 9, moon: 10, clock: 11, shard: 12, smoke: 13, flame: 14, rock: 15 };
function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }
function ngon(c, n, r, r2 = r, a0 = 0) { const m = r2 === r ? n : n * 2; poly(c, Array.from({ length: m }, (_, i) => { const a = a0 + i / m * TAU, q = i % 2 && r2 !== r ? r2 : r; return [Math.cos(a) * q, Math.sin(a) * q]; })); }
const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const line = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
function soft(c, x, y, r, a = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.45, `rgba(255,255,255,${a * .55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; circ(c, x, y, r); c.fillStyle = '#fff'; }
// рисуем в системе координат -50..50
const DRAW = [
  c => soft(c, 0, 0, 48),
  c => { soft(c, 0, 0, 22, .7); poly(c, [[0, -48], [5, -5], [48, 0], [5, 5], [0, 48], [-5, 5], [-48, 0], [-5, -5]]); },
  c => { c.lineWidth = 7; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * PI / 3); line(c, 0, 0, 0, -44); line(c, 0, -24, 12, -36); line(c, 0, -24, -12, -36); c.restore(); } },
  c => { c.beginPath(); c.moveTo(0, -46); c.quadraticCurveTo(34, -10, 0, 44); c.quadraticCurveTo(-34, -10, 0, -46); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 3; line(c, 0, -34, 0, 40); c.globalCompositeOperation = 'source-over'; },
  c => { c.beginPath(); c.moveTo(4, -48); c.bezierCurveTo(30, -20, 20, 20, 0, 34); c.bezierCurveTo(-18, 14, -18, -26, 4, -48); c.fill(); c.lineWidth = 4; line(c, -8, 48, 4, -30); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 3; for (const y of [-14, 4, 18]) { line(c, 0, y + 8, 18, y - 8); line(c, 0, y + 8, -16, y - 6); } c.globalCompositeOperation = 'source-over'; },
  c => { soft(c, 0, 0, 30, .6); ngon(c, 4, 46, 11, -PI / 2); },
  c => { ngon(c, 9, 44, 32); circ(c, 0, 0, 33); c.globalCompositeOperation = 'destination-out'; circ(c, 0, 0, 15); c.globalCompositeOperation = 'source-over'; },
  c => { circ(c, 0, -8, 32); c.fillRect(-18, 8, 36, 28); c.globalCompositeOperation = 'destination-out'; circ(c, -13, -6, 10); circ(c, 13, -6, 10); poly(c, [[0, 4], [-6, 15], [6, 15]]); for (const x of [-8, 0, 8]) c.fillRect(x - 2, 24, 4, 14); c.globalCompositeOperation = 'source-over'; },
  c => { c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 38, 0, TAU); c.stroke(); circ(c, -14, -15, 8); soft(c, 0, 0, 38, .25); },
  c => { c.beginPath(); c.moveTo(0, -46); c.bezierCurveTo(8, -20, 30, 0, 30, 16); c.arc(0, 16, 30, 0, PI); c.bezierCurveTo(-30, 0, -8, -20, 0, -46); c.fill(); },
  c => { circ(c, 0, 0, 42); c.globalCompositeOperation = 'destination-out'; circ(c, 18, -10, 36); c.globalCompositeOperation = 'source-over'; },
  c => { c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.stroke(); c.lineWidth = 6; line(c, 0, 0, 0, -28); line(c, 0, 0, 20, 8); circ(c, 0, 0, 6); },
  c => poly(c, [[0, -48], [14, -6], [4, 46], [-13, 2]]),
  c => { for (const [x, y, r] of [[-14, 6, 28], [16, 2, 30], [0, -15, 28], [2, 16, 26]]) soft(c, x, y, r, .55); },
  c => { c.beginPath(); c.moveTo(4, -48); c.bezierCurveTo(6, -18, 36, -6, 30, 20); c.bezierCurveTo(24, 50, -24, 50, -30, 20); c.bezierCurveTo(-34, 0, -20, -10, -16, -20); c.bezierCurveTo(-8, -4, -4, -4, 0, -8); c.bezierCurveTo(-8, -26, -2, -40, 4, -48); c.fill(); },
  c => poly(c, [[-30, -20], [4, -40], [38, -14], [30, 28], [-8, 40], [-38, 16]]),
];
let atlasT;
function atlas() {
  if (atlasT) return atlasT;
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  DRAW.forEach((d, i) => { c.save(); c.translate((i % 4) * 128 + 64, ((i / 4) | 0) * 128 + 64); c.scale(1.18, 1.18); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = 'round'; d(c); c.restore(); });
  atlasT = new THREE.CanvasTexture(cv); atlasT.flipY = false; atlasT.anisotropy = 4;
  return atlasT;
}
export class Sprites {
  constructor(n, add) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 }));
    const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.cl = new Float32Array(n * 4); this.d = new Float32Array(n * 3);
    for (const [k, a, s] of [['position', this.pos, 3], ['cl', this.cl, 4], ['dat', this.d, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { k: { value: 900 }, map: { value: atlas() } },
      vertexShader: 'attribute vec4 cl; attribute vec3 dat; uniform float k; varying vec4 vc; varying vec2 vr; void main(){ vc=cl; vr=dat.yz; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=dat.x*k/-m.z; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vc; varying vec2 vr; void main(){ vec2 p=gl_PointCoord-.5; float s=sin(vr.x), c=cos(vr.x); p=mat2(c,-s,s,c)*p+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) discard; float i=floor(vr.y+.5); vec2 cell=vec2(mod(i,4.),floor(i/4.)); float a=texture2D(map,(cell+p)/4.).a*vc.a; if(a<.01) discard; gl_FragColor=vec4(vc.rgb,a); \n#include <colorspace_fragment>\n }',
    });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 6;
  }
  // o: x,y,z, c, sh, sz, l; vx,vy,vz, g (гравитация), dr, rot, spin, a, grow, orbit {x,z,w,pull}
  add(o) {
    const p = this.p[this.i = (this.i + 1) % this.n], c = o.col || col(o.c || '#fff', o.k ?? 1.25);
    p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.dr = o.dr ?? 1;
    p.r = c.r; p.gn = c.g; p.b = c.b; p.a = o.a ?? 1; p.sh = o.sh || 0; p.sz = o.sz ?? .3; p.rot = o.rot ?? 0; p.spin = o.spin || 0; p.grow = o.grow || 0; p.orbit = o.orbit || null;
    p.l = p.L = o.l ?? .6;
  }
  clear() { for (const p of this.p) p.l = 0; this.step(0); }
  step(dt) {
    let live = false;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.l <= 0) { if (this.d[i * 3]) { this.d[i * 3] = 0; live = true; } continue; }
      live = true; p.l -= dt; p.vy -= p.g * dt; const f = Math.exp(-p.dr * dt); p.vx *= f; p.vy *= f; p.vz *= f;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      const o = p.orbit;
      if (o) { const dx = p.x - o.x, dz = p.z - o.z, a = o.w * dt, cs = Math.cos(a), sn = Math.sin(a), q = Math.exp(-(o.pull || 0) * dt); p.x = o.x + (dx * cs - dz * sn) * q; p.z = o.z + (dx * sn + dz * cs) * q; }
      const k = Math.max(0, p.l / p.L), inA = Math.min(1, (1 - k) * 8 + .2);
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.cl[i * 4] = p.r; this.cl[i * 4 + 1] = p.gn; this.cl[i * 4 + 2] = p.b; this.cl[i * 4 + 3] = Math.min(1, k * 2.2) * inA * p.a;
      this.d[i * 3] = p.sz * (p.grow ? 1 + p.grow * (1 - k) : .55 + k * .45); this.d[i * 3 + 1] = p.rot; this.d[i * 3 + 2] = p.sh;
    }
    if (live) for (const n of ['position', 'cl', 'dat']) this.g.attributes[n].needsUpdate = true;
  }
}
// ---------- шлейф-лента ----------
export class Ribbon {
  constructor(parent, c, { n = 18, life = .2, add = false, a = .85, k = 1.4 } = {}) {
    this.n = n; this.life = life; this.a = a; this.c = col(c, k); this.s = [];
    const g = this.g = new THREE.BufferGeometry(), ix = [];
    for (let i = 0; i < n - 1; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    g.setIndex(ix);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.m.userData.shared = 1; // освобождаем сами
    this.o = new THREE.Mesh(g, this.m); this.o.frustumCulled = false; this.o.visible = false; this.o.renderOrder = 4; parent.add(this.o);
  }
  push(a, b) { this.s.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if (this.s.length > this.n) this.s.pop(); }
  step(dt) {
    for (const q of this.s) q.t += dt;
    while (this.s.length && this.s[this.s.length - 1].t > this.life) this.s.pop();
    const m = this.s.length; this.o.visible = m > 1; if (m < 2) return;
    const P = this.g.attributes.position, C = this.g.attributes.color;
    for (let i = 0; i < this.n; i++) {
      const q = this.s[Math.min(i, m - 1)], k = i < m ? Math.max(0, 1 - q.t / this.life) : 0;
      P.setXYZ(i * 2, q.a.x, q.a.y, q.a.z); P.setXYZ(i * 2 + 1, q.b.x, q.b.y, q.b.z);
      C.setXYZW(i * 2, this.c.r, this.c.g, this.c.b, k * k * this.a * .15); C.setXYZW(i * 2 + 1, this.c.r, this.c.g, this.c.b, k * this.a);
    }
    P.needsUpdate = C.needsUpdate = true;
  }
  dispose() { this.o.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}
// ---------- текстуры печатей и следов ----------
const texCache = new Map();
function tex(key, draw) {
  let t = texCache.get(key); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.translate(128, 128); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; draw(c);
  t = new THREE.CanvasTexture(cv); t.anisotropy = 4; texCache.set(key, t); return t;
}
const stroke = (c, r, w, a = 1) => { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.globalAlpha = 1; };
function starPath(c, n, skip, r) { c.beginPath(); let k = 0; for (let i = 0; i <= n; i++) { const a = k / n * TAU - PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); k += skip; } c.stroke(); }
// мотив печати: [форма по кругу, сколько, узор в центре]
export function sigil(id) {
  const [glyph, n, center] = SIGILS[id];
  return tex('sig:' + id, c => {
    soft(c, 0, 0, 125, .16); stroke(c, 122, 5); stroke(c, 112, 2, .7); stroke(c, 80, 3, .9);
    for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU); c.translate(0, -96); c.scale(.3, .3); c.fillStyle = c.strokeStyle = '#fff'; DRAW[SH[glyph]](c); c.restore(); }
    c.lineWidth = 4; center(c);
  });
}
const SIGILS = {
  volta: ['spark', 8, c => { starPath(c, 8, 3, 78); poly(c, [[8, -52], [-24, 8], [-2, 8], [-10, 52], [26, -12], [4, -12]]); }],
  bazalt: ['rock', 6, c => { c.lineWidth = 7; starPath(c, 6, 1, 76); starPath(c, 6, 1, 50); for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * PI / 3); line(c, 0, -50, 0, -76); c.restore(); } ngon(c, 4, 26); }],
  kvaks: ['drop', 7, c => { stroke(c, 60, 5); stroke(c, 40, 3, .7); for (const [x, y, r] of [[-22, -14, 14], [20, 12, 19], [8, -30, 7], [-18, 26, 8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } }],
  ineya: ['shard', 12, c => { c.save(); c.scale(1.7, 1.7); c.lineWidth = 4; DRAW[2](c); c.restore(); starPath(c, 6, 2, 78); }],
  kitsu: ['flame', 9, c => { for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * TAU / 3); c.lineWidth = 11; c.beginPath(); c.arc(0, -30, 30, PI * .5, PI * 1.85); c.stroke(); c.restore(); } circ(c, 0, 0, 12); }],
  babah: ['gear', 6, c => { ngon(c, 11, 66, 34); c.globalCompositeOperation = 'destination-out'; circ(c, 0, 0, 26); c.globalCompositeOperation = 'source-over'; circ(c, 0, 0, 14); }],
  noks: ['moon', 8, c => { starPath(c, 7, 3, 78); c.save(); c.scale(.9, .9); DRAW[10](c); c.restore(); }],
  silfa: ['leaf', 10, c => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * PI / 2); c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(10, -50, 60, -50, 62, -20); c.bezierCurveTo(62, -4, 40, -4, 42, -20); c.stroke(); c.restore(); } }],
  icarus: ['feather', 12, c => { for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * PI / 8); poly(c, [[-6, -34], [0, i % 2 ? -62 : -76], [6, -34]]); c.restore(); } stroke(c, 27, 9); circ(c, 0, 0, 12); }],
  eon: ['clock', 4, c => { for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * PI / 6); c.lineWidth = i % 3 ? 3 : 8; line(c, 0, -62, 0, -78); c.restore(); } c.lineWidth = 7; line(c, 0, 0, 0, -54); line(c, 0, 0, 34, 14); circ(c, 0, 0, 9); }],
  mortis: ['skull', 6, c => { starPath(c, 5, 2, 79); c.globalCompositeOperation = 'destination-out'; circ(c, 0, 0, 30); c.globalCompositeOperation = 'source-over'; c.save(); c.scale(.62, .62); DRAW[7](c); c.restore(); }],
  klats: ['gear', 8, c => { starPath(c, 8, 1, 74); for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * PI / 4); line(c, 0, -20, 0, -68); circ(c, 0, -68, 6); c.restore(); } stroke(c, 24, 8); }],
  oro: ['star', 9, c => { for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * PI / 3); c.beginPath(); c.ellipse(0, 0, 76, 26, 0, 0, TAU); c.stroke(); circ(c, 76, 0, 8); c.restore(); } circ(c, 0, 0, 17); }],
};
export const marks = {
  crack: () => tex('crack', c => { c.strokeStyle = '#fff'; for (let i = 0; i < 9; i++) { let a = i / 9 * TAU + rr(-.2, .2), x = 0, y = 0; for (let j = 0; j < 5; j++) { const nx = x + Math.cos(a) * 24, ny = y + Math.sin(a) * 24; c.lineWidth = 9 - j * 1.7; line(c, x, y, nx, ny); if (j === 2 && R() < .6) line(c, nx, ny, nx + Math.cos(a + 1) * 22, ny + Math.sin(a + 1) * 22); x = nx; y = ny; a += rr(-.6, .6); } } }),
  scorch: () => tex('scorch', c => { for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * 72; soft(c, Math.cos(a) * d, Math.sin(a) * d, rr(18, 50), .38); } }),
  frost: () => tex('frost', c => { soft(c, 0, 0, 122, .45); c.lineWidth = 4; for (let i = 0; i < 16; i++) { c.save(); c.rotate(i / 16 * TAU + rr(-.1, .1)); const L = rr(72, 118); line(c, 0, -20, 0, -L); for (let y = 40; y < L - 10; y += 22) { line(c, 0, -y, 13, -y - 15); line(c, 0, -y, -13, -y - 15); } c.restore(); } }),
  ripple: () => tex('ripple', c => { stroke(c, 118, 7); stroke(c, 88, 4, .6); stroke(c, 55, 3, .35); }),
  swirl: () => tex('swirl', c => { c.lineWidth = 9; for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * TAU / 5); c.beginPath(); for (let j = 0; j <= 20; j++) { const q = j / 20, a = q * 3.2, d = 12 + q * 108; c[j ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } c.stroke(); c.restore(); } }),
  glow: () => tex('glow', c => soft(c, 0, 0, 126, 1)),
};
const PLANE = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
export function decal(fx, x, z, map, c, r, dur, { spin = 0, k = 1.3, a = .9, from = .6, y = .1, add = false, fadeIn = .08, follow = null } = {}) {
  const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map, color: col(c, k), transparent: true, depthWrite: false, opacity: 0, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, y, z); m.rotation.y = R() * TAU;
  return fx.tw(m, dur, (t, o, dt = .016) => {
    const s = r * (from + (1 - from) * (1 - (1 - Math.min(1, t * 4)) ** 3));
    m.scale.set(s, 1, s); m.rotation.y += spin * dt;
    if (follow) m.position.set(follow.x, y, follow.z);
    m.material.opacity = a * Math.min(1, t * dur / fadeIn) * Math.min(1, (1 - t) * 2.5);
  });
}
// разлёт частиц нужной формы
export function spray(fx, x, y, z, n, o) {
  if (fx.quiet) return;
  const sys = o.add ? fx.sadd : fx.smix;
  for (let i = 0; i < n; i++) {
    const a = o.dir != null ? o.dir + rr(-.5, .5) * (o.cone ?? 1) : R() * TAU, s = (o.sp ?? 3) * rr(.4, 1.15), rad = o.r || 0, ra = R() * TAU, rq = Math.sqrt(R()) * rad;
    sys.add({ ...o, c: Array.isArray(o.c) ? o.c[(R() * o.c.length) | 0] : o.c, x: x + Math.cos(ra) * rq, y: y + rr(-.15, .15), z: z + Math.sin(ra) * rq, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: (o.up ?? 1) * rr(.3, 1.3), sz: (o.sz ?? .3) * rr(.7, 1.3), l: (o.l ?? .7) * rr(.7, 1.3), rot: o.rot ?? R() * TAU, spin: o.spin ? rr(-o.spin, o.spin) : 0 });
  }
}
// частицы, стягивающиеся в героя по спирали
function gather(fx, x, z, n, o) {
  if (fx.quiet) return;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = rr(1.3, 2.2), l = o.l ?? .4;
    (o.add ? fx.sadd : fx.smix).add({ ...o, c: Array.isArray(o.c) ? o.c[(R() * o.c.length) | 0] : o.c, x: x + Math.cos(a) * d, y: rr(.2, 1.6), z: z + Math.sin(a) * d, vx: -Math.cos(a) * d / l * .9, vz: -Math.sin(a) * d / l * .9, vy: .3, dr: 0, l, orbit: { x, z, w: 4 }, rot: R() * TAU, spin: rr(-6, 6) });
  }
}
// ---------- стиль героя ----------
// p: палитра, fire: частица способности, move: след, idle(a, dt): фоновая аура, tip: длина оружия для шлейфа
const orbiters = (a, dt, n, rad, y, speed, o) => { // спутники, оставляющие короткий хвост
  for (let i = 0; i < n; i++) if (a.every('orb' + i, o.rate ?? .035, dt)) {
    const q = a.t * speed + i / n * TAU;
    a.emit({ ...o, x: a.x + Math.cos(q) * rad, y: y + Math.sin(a.t * 2.3 + i * 2) * .18, z: a.z + Math.sin(q) * rad });
  }
};
const around = (a, rad, y0, y1) => { const q = R() * TAU, d = Math.sqrt(R()) * rad; return { x: a.x + Math.cos(q) * d, y: a.y + rr(y0, y1), z: a.z + Math.sin(q) * d }; };
export const STYLE = {
  volta: { p: ['#2fb8ff', '#ffd83a', '#ffffff'], fire: 'spark', add: 0, trail: '#38c6ff', tip: .35,
    idle(a, dt) {
      orbiters(a, dt, 2, .72, a.y + .85, 5.5, { sh: SH.spark, c: '#38c6ff', sz: .27, l: .22, spin: 9 });
      if (a.every('arc', .28, dt)) { const p = around(a, .65, .15, 1.6), q = around(a, .65, .15, 1.6); a.fx.bolt(p.x, p.y, p.z, q.x, q.y, q.z, R() < .7 ? '#38b8ff' : '#ffd83a', .025, .12); }
      if (a.every('hand', .07, dt)) for (const h of a.hands()) a.emit({ x: h.x, y: h.y, z: h.z, sh: SH.spark, c: '#ffd83a', sz: .24, l: .14, rot: R() * 6 });
    },
    move(a) { a.emit({ ...around(a, .3, .05, .2), sh: SH.spark, c: '#38c6ff', sz: .4, l: .3, spin: 8 }); },
  },
  bazalt: { p: ['#ff8a1f', '#a2a8b8', '#6c6470'], fire: 'rock', add: 0, trail: '#ffab4d', tip: .3,
    idle(a, dt) {
      orbiters(a, dt, 4, .95, a.y + .42, 1.1, { sh: SH.rock, c: '#8d8794', sz: .22, l: .06, rate: .016, rot: 1, k: 1 });
      if (a.every('emb', .16, dt)) a.emit({ ...around(a, .55, .1, .6), sh: SH.dot, c: '#ff8a1f', sz: .15, l: .8, vy: 1.1 });
    },
    move(a) { a.emit({ ...around(a, .35, .05, .2), sh: SH.rock, c: '#8a7a70', k: 1, sz: .2, l: .45, vy: 2, g: 9 }); if (a.every('step', .26, .05)) { decal(a.fx, a.x, a.z, marks.crack(), '#4a3a30', .6, 1.1, { a: .7, k: 1 }); a.fx.dust(a.x, a.z, 3); } },
  },
  kvaks: { p: ['#7fd62b', '#e3b95c', '#48c8b0'], fire: 'drop', add: 0, trail: '#9fe05a', tip: .9,
    idle(a, dt) {
      if (a.every('bub', .14, dt)) a.emit({ ...around(a, .75, .05, .4), sh: SH.bubble, c: R() < .7 ? '#8fd83a' : '#48c8b0', sz: .22, l: 1.1, vy: .75, grow: .5 });
      if (a.every('rip', .9, dt)) decal(a.fx, a.x, a.z, marks.ripple(), '#6fd04a', 1.25, 1, { from: .25, a: .75 });
      orbiters(a, dt, 2, .85, a.y + 1.45, 3, { sh: SH.dot, c: '#d8ff3a', sz: .14, l: .2 }); // болотные мухи-светляки
    },
    move(a) { a.emit({ ...around(a, .35, .05, .2), sh: SH.drop, c: '#48c8b0', sz: .24, l: .45, vy: 2.2, g: 9 }); if (a.every('wet', .22, .05)) decal(a.fx, a.x, a.z, marks.ripple(), '#48c8b0', .75, .7, { from: .2, a: .7 }); },
  },
  ineya: { p: ['#3fbfff', '#bfeeff', '#ffffff'], fire: 'snow', add: 0, trail: '#7fdcff', tip: .35,
    idle(a, dt) {
      if (a.every('snow', .07, dt)) a.emit({ ...around(a, 1.1, 1.3, 2.4), sh: SH.snow, c: R() < .5 ? '#ffffff' : '#8fdcff', sz: .23, l: 1.4, vy: -.75, spin: 2, orbit: { x: a.x, z: a.z, w: .8 } });
      orbiters(a, dt, 3, .8, a.y + 1.05, 2.1, { sh: SH.shard, c: '#5fd0ff', sz: .27, l: .07, rate: .016 });
    },
    move(a) { a.emit({ ...around(a, .25, .1, .5), sh: SH.snow, c: '#dff8ff', sz: .25, l: .7, spin: 3 }); if (a.every('ice', .14, .04)) decal(a.fx, a.x, a.z, marks.frost(), '#bdf0ff', .75, 1.3, { a: .75 }); },
  },
  kitsu: { p: ['#ff6a12', '#ffd23a', '#ff3a1a'], fire: 'flame', add: 0, trail: '#ff8a2f', tip: .3,
    idle(a, dt) {
      for (let i = 0; i < 3; i++) if (a.every('wisp' + i, .03, dt)) { // блуждающие лисьи огни
        const q = a.t * 2.2 + i * TAU / 3, x = a.x + Math.cos(q) * .85, z = a.z + Math.sin(q) * .85, y = a.y + 1.05 + Math.sin(a.t * 3 + i * 2) * .25;
        a.emit({ x, y, z, sh: SH.flame, c: '#ff6a12', sz: .34, l: .22, vy: .8 }); a.emit({ x, y: y - .02, z, sh: SH.dot, c: '#ffe45a', sz: .18, l: .1 });
      }
      for (const h of a.hands()) if (R() < dt * 16) a.emit({ x: h.x, y: h.y, z: h.z, sh: SH.flame, c: '#ff8a1f', sz: .26, l: .3, vy: 1.2 });
    },
    move(a) { a.emit({ ...around(a, .25, .2, .7), sh: SH.flame, c: R() < .5 ? '#ff5a1a' : '#ffb01f', sz: .42, l: .35, vy: 1 }); if (a.every('burn', .2, .05)) decal(a.fx, a.x, a.z, marks.scorch(), '#3a1a10', .45, 1, { a: .5, k: 1 }); },
  },
  babah: { p: ['#ff9d1f', '#ffe14a', '#8fc046'], fire: 'star', add: 0, trail: '#ffb13c', tip: .65,
    idle(a, dt) {
      const h = a.headPos();
      if (a.every('fuse', .05, dt)) a.emit({ x: h.x, y: h.y + .45, z: h.z, sh: SH.spark, c: R() < .5 ? '#ffe14a' : '#ff6a1a', sz: .24, l: .24, vx: rr(-1.4, 1.4), vz: rr(-1.4, 1.4), vy: rr(.6, 2), g: 7 });
      if (a.every('smk', .22, dt)) a.emit({ x: h.x, y: h.y + .55, z: h.z, sh: SH.smoke, c: '#6a6272', k: 1, sz: .25, grow: 2.2, l: 1.1, vy: .8, a: .7 });
    },
    move(a) { if (a.every('puff', .1, .03)) a.emit({ ...around(a, .2, .15, .3), sh: SH.smoke, c: '#c8b8a0', k: 1, sz: .45, grow: 1.4, l: .55, a: .8 }); },
  },
  noks: { p: ['#8a4dff', '#c9a8ff', '#efeaff'], fire: 'moon', add: 0, trail: '#9a62ff', tip: .55, ghost: '#7a3dff',
    idle(a, dt) {
      if (a.every('mist', .09, dt)) a.emit({ ...around(a, .6, .05, .35), sh: SH.smoke, c: '#3d2470', k: 1, sz: .5, grow: 1, l: .9, vy: .35, a: .65 });
      orbiters(a, dt, 2, .75, a.y + 1.1, -3.2, { sh: SH.moon, c: '#b88cff', sz: .24, l: .12, rate: .022, rot: .4 });
    },
    move(a) { a.emit({ ...around(a, .3, .2, 1), sh: SH.shard, c: '#8a4dff', sz: .26, l: .35 }); },
  },
  silfa: { p: ['#35d977', '#c8ee3a', '#ffffff'], fire: 'leaf', add: 0, trail: '#6dea9a', tip: .5,
    idle(a, dt) {
      if (a.every('leaf', .11, dt)) { const p = around(a, .9, .1, .7); a.emit({ ...p, sh: SH.leaf, c: R() < .5 ? '#35d977' : '#c8ee3a', sz: .25, l: 1.2, vy: .7, spin: 7, orbit: { x: a.x, z: a.z, w: 3.4 } }); }
      if (a.every('wind', .03, dt)) { const q = a.t * 7; a.emit({ x: a.x + Math.cos(q) * .65, y: a.y + .15 + (a.t * .9 % 1) * 1.4, z: a.z + Math.sin(q) * .65, sh: SH.dot, c: '#e8fff0', sz: .12, l: .28 }); }
    },
    move(a) { a.emit({ ...around(a, .3, .1, .9), sh: SH.leaf, c: '#8fe04a', sz: .24, l: .6, spin: 9, vy: .6 }); },
  },
  icarus: { p: ['#ffb01f', '#fff2a8', '#ff6a2a'], fire: 'feather', add: 0, trail: '#ffc93a', tip: 1.05,
    idle(a, dt) {
      if (a.every('halo', .022, dt)) { const q = a.t * 4, h = a.headPos(); for (const s of [0, PI]) a.emit({ x: h.x + Math.cos(q + s) * .42, y: h.y + .52, z: h.z + Math.sin(q + s) * .42, sh: SH.dot, c: '#ffd21f', sz: .16, l: .3 }); }
      if (a.every('fth', .3, dt)) a.emit({ ...around(a, .85, 1.2, 2), sh: SH.feather, c: R() < .5 ? '#fff6dc' : '#ffc23a', sz: .3, l: 1.6, vy: -.5, spin: 2.5, orbit: { x: a.x, z: a.z, w: .9 } });
    },
    move(a) { a.emit({ ...around(a, .3, .5, 1.2), sh: R() < .35 ? SH.feather : SH.star, c: '#ffc21f', sz: .26, l: .55, spin: 4, vy: -.4 }); },
  },
  eon: { p: ['#ffb42a', '#fff0b8', '#b88a2a'], fire: 'clock', add: 0, trail: '#ffc65c', tip: .35, ghost: '#ffb42a', ground: { r: 1.15, spin: .55, a: .5 },
    idle(a, dt) {
      if (a.every('tick', 1 / 12, dt)) { a.tickN = (a.tickN || 0) + 1; const q = a.tickN / 12 * TAU; a.emit({ x: a.x + Math.cos(q) * 1.05, y: a.y + .18, z: a.z + Math.sin(q) * 1.05, sh: SH.star, c: '#ffc21f', sz: .24, l: .55 }); }
      if (a.every('sand', .1, dt)) a.emit({ ...around(a, .55, .2, .5), sh: SH.dot, c: '#ffd25a', sz: .13, l: 1.3, vy: .9 });
    },
    move(a) { if (a.every('clk', .13, .04)) a.emit({ ...around(a, .2, .5, 1.1), sh: SH.clock, c: '#ffc65c', sz: .32, l: .5, spin: 5 }); },
  },
  mortis: { p: ['#2fe08a', '#c8ffe0', '#e2b13c'], fire: 'skull', add: 0, trail: '#4dffa4', tip: 1.3,
    idle(a, dt) {
      orbiters(a, dt, 3, .82, a.y + .8, -2, { sh: SH.dot, c: '#2fe08a', sz: .3, l: .4, rate: .03 });
      if (a.every('soul', .5, dt)) a.emit({ ...around(a, .9, .1, .3), sh: SH.skull, c: '#6dffb4', sz: .3, l: 1.3, vy: .85, a: .85 });
      if (a.every('fog', .12, dt)) a.emit({ ...around(a, .75, 0, .2), sh: SH.smoke, c: '#1f7a58', k: 1, sz: .6, grow: 1, l: 1, a: .5 });
    },
    move(a) { a.emit({ ...around(a, .3, .1, .4), sh: SH.smoke, c: '#2a9a6a', k: 1, sz: .45, grow: 1.2, l: .6, a: .7 }); },
  },
  klats: { p: ['#ff4a35', '#2fd8ff', '#e8c06a'], fire: 'gear', add: 0, trail: '#ff6a55', tip: .25,
    idle(a, dt) {
      const b = a.backPos(.3);
      if (a.every('stm', .09, dt)) a.emit({ x: b.x, y: a.y + 1.35, z: b.z, sh: SH.smoke, c: '#f0ece4', k: 1, sz: .24, grow: 2.4, l: .8, vy: 1.5, a: .8 });
      if (a.every('scan', .02, dt)) { const q = a.face + Math.sin(a.t * 1.7) * .9, d = 1.25 + Math.sin(a.t * 5) * .2; a.emit({ x: a.x + Math.sin(q) * d, y: a.y + .14, z: a.z + Math.cos(q) * d, sh: SH.dot, c: '#ff2a1a', sz: .17, l: .12 }); }
      if (a.every('cog', .55, dt)) a.emit({ ...around(a, .7, .3, 1), sh: SH.gear, c: '#e8c06a', sz: .24, l: .9, vy: .7, spin: 5 });
    },
    move(a) { a.emit({ ...around(a, .6, .03, .1), sh: SH.spark, c: '#ffb42a', sz: .22, l: .2, vy: 1.2 }); },
  },
  oro: { p: ['#9a4dff', '#ff7a4a', '#4ac8ff'], fire: 'star', add: 0, trail: '#b06cff', tip: .35, ground: { r: 1.05, spin: -.35, a: .45 },
    idle(a, dt) {
      if (a.every('dust', .045, dt)) { const q = R() * TAU, d = rr(1.1, 1.5); a.emit({ x: a.x + Math.cos(q) * d, y: a.y + rr(.3, 1.7), z: a.z + Math.sin(q) * d, sh: R() < .3 ? SH.star : SH.dot, c: ['#b06cff', '#ff8a5c', '#5ad0ff'][(R() * 3) | 0], sz: .19, l: .9, dr: 0, orbit: { x: a.x, z: a.z, w: 3.2, pull: 1.3 } }); }
      if (a.every('lev', .7, dt)) decal(a.fx, a.x, a.z, marks.ripple(), '#b06cff', 1.15, .8, { from: .3, a: .6 });
    },
    move(a) { a.emit({ ...around(a, .3, .2, .8), sh: SH.star, c: '#b06cff', sz: .26, l: .5, spin: 4 }); },
  },
};
// ---------- аура героя: живёт вместе с моделью ----------
const va = new THREE.Vector3(), vb = new THREE.Vector3();
const SWING = { slash: 1, punch: 1, throw: 1, thrust: 1, spin: 1, slam: 1, shoot: .5 };
export class HeroAura {
  constructor(id, fx, rig, parent) {
    this.id = id; this.fx = fx; this.rig = rig; this.S = STYLE[id]; this.t = R() * 9; this.acc = {}; this.x = this.y = this.z = this.face = 0; this.ghosts = []; this.parent = parent; this.ghT = 0;
    this.trR = new Ribbon(fx.g, this.S.trail, { life: .2, a: .8 }); this.trL = new Ribbon(fx.g, this.S.trail, { life: .18, a: .7 });
    this.run = new Ribbon(fx.g, this.S.p[0], { life: .26, a: .45, n: 16, k: 1.2 });
    if (this.S.ground) {
      const g = this.S.ground;
      this.floor = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: sigil(id), color: col(this.S.p[0], 1.3), transparent: true, opacity: g.a, depthWrite: false }));
      this.floor.scale.set(g.r, 1, g.r); this.floor.visible = false; (fx.g.parent || fx.g).add(this.floor);
    }
    this.act = null; this.fired = false;
  }
  every(k, period, dt) { const v = (this.acc[k] ?? R() * period) + dt; if (v >= period) { this.acc[k] = v % period; return true; } this.acc[k] = v; return false; }
  emit(o) { if (!this.fx.quiet) (o.add ? this.fx.sadd : this.fx.smix).add(o); }
  hands() { return [this.rig.handR, this.rig.handL].map(h => h.getWorldPosition(new THREE.Vector3())); }
  headPos() { return this.rig.head.getWorldPosition(new THREE.Vector3()); }
  backPos(d) { return { x: this.x - Math.sin(this.face) * d, z: this.z - Math.cos(this.face) * d }; }
  // st: {x,y,z,face,speed,act,key,show,dash}
  update(dt, st) {
    const S = this.S, fx = this.fx; this.t += dt;
    this.x = st.x; this.y = st.y; this.z = st.z; this.face = st.face;
    const show = st.show && !fx.quiet, fast = st.speed > 2.5 || st.dash;
    this.trR.step(dt); this.trL.step(dt); this.run.step(dt); this.stepGhosts(dt);
    if (this.floor) { this.floor.visible = show; this.floor.position.set(st.x, .105, st.z); this.floor.rotation.y += dt * S.ground.spin; }
    if (!show) { this.act = st.act; this.fired = true; return; }
    this.rig.root.updateMatrixWorld(true);
    S.idle?.(this, dt);
    if (fast) {
      if (this.every('mv', .045, dt)) S.move?.(this);
      const nx = Math.cos(st.face) * .28, nz = -Math.sin(st.face) * .28;
      if (st.speed > 4.5 || st.dash) this.run.push(va.set(st.x + nx, st.y + .35, st.z + nz), vb.set(st.x - nx, st.y + .95, st.z - nz));
      if (S.ghost && (this.ghT -= dt) <= 0) { this.ghT = st.dash ? .035 : .11; this.ghost(S.ghost, st.dash ? .5 : .28); }
    }
    const a = st.act;
    if (a !== this.act) { this.act = a; this.fired = false; this.key = st.key; if (a) this.windup(a, st.key); }
    if (a) {
      const w = a.w || .1;
      if (!this.fired && a.t >= w) { this.fired = true; this.release(a, this.key); }
      if (!this.fired && this.key && this.key !== 'A') { if (this.every('gat', .025, dt)) gather(fx, st.x, st.z, this.key === 'R' ? 3 : 1, { sh: SH[S.fire], c: S.p, sz: this.key === 'R' ? .34 : .24, l: Math.max(.22, Math.min(.5, w - a.t + .1)), add: S.add }); }
      const s = (a.t - w * .6) / Math.max(.05, a.d - w * .6);
      if (SWING[a.n] && s > 0 && s < .6) this.sweep(a);
    }
  }
  sweep(a) {
    const L = this.S.tip;
    const hand = (h, rib) => { h.updateWorldMatrix(true, false); rib.push(va.set(0, 0, L * .25).applyMatrix4(h.matrixWorld), vb.set(0, -.05, Math.max(.3, L)).applyMatrix4(h.matrixWorld)); };
    hand(this.rig.handR, this.trR);
    if (a.n === 'spin' || a.n === 'slam' || a.n === 'punch') hand(this.rig.handL, this.trL);
  }
  windup(a, k) {
    if (!k || k === 'A') return;
    const S = this.S, big = k === 'R';
    decal(this.fx, this.x, this.z, sigil(this.id), S.p[0], big ? 2.6 : 1.45, (a.w || .1) + (big ? .9 : .45), { spin: big ? 1.6 : 3, from: .25, k: 1.35, y: .115, follow: this });
    if (big) { decal(this.fx, this.x, this.z, sigil(this.id), S.p[1], 3.5, (a.w || .1) + .8, { spin: -.8, a: .5, from: .5, y: .11, follow: this }); this.fx.light(this.x, 2, this.z, S.p[0], 60, .8); }
  }
  release(a, k) {
    const S = this.S, fx = this.fx, { x, z, face } = this, y = this.y, fwd = [x + Math.sin(face) * .75, y + .95, z + Math.cos(face) * .75], sh = SH[S.fire];
    if (!k) { if (a.n === 'slam') { decal(fx, x, z, marks.crack(), '#4a3a30', 1.7, 1.6, { k: 1, a: .8 }); spray(fx, x, .2, z, 16, { sh: SH[S.fire], c: S.p, sp: 5, up: 3, g: 9, sz: .3 }); } return; }
    if (k === 'A') { spray(fx, ...fwd, 6, { sh, c: S.p, dir: face, cone: 1.3, sp: 5, sz: .25, l: .3, spin: 8 }); spray(fx, ...fwd, 1, { sh: SH.star, c: S.p[0], sp: 0, up: 0, sz: .8, l: .14 }); return; }
    const big = k === 'R';
    spray(fx, ...fwd, big ? 8 : 12, { sh, c: S.p, dir: face, cone: 1.8, sp: 6, up: 2, g: 4, sz: .34, l: .6, spin: 8 });
    spray(fx, x, y + .5, z, big ? 46 : 14, { sh, c: S.p, sp: big ? 6.5 : 3.6, up: big ? 3.5 : 1.6, g: big ? 4 : 2, sz: big ? .44 : .3, l: big ? 1.1 : .6, spin: 7, dr: 1.6 });
    fx.ring(x, z, big ? 3.2 : 1.7, S.p[0], big ? .55 : .35);
    fx.light(x, 1.8, z, S.p[0], big ? 75 : 28, big ? .55 : .25);
    if (big) {
      fx.pillar(x, z, 1.15, S.p[0], .7, 9); fx.pillar(x, z, .45, '#ffffff', .4, 9); fx.ring(x, z, 5, S.p[1], .8, .1, .14); fx.shake(.45, x, z);
      for (let i = 0; i < 26; i++) { const q = i / 26 * TAU; this.emit({ x: x + Math.cos(q) * 1.6, y: y + .2, z: z + Math.sin(q) * 1.6, sh: SH.star, c: S.p[i % 2], sz: .35, l: 1, vy: rr(2.5, 5), dr: 1.5 }); }
    }
  }
  ghost(c, a) {
    const src = this.rig.root, g = src.clone(true), m = new THREE.MeshBasicMaterial({ color: col(c, 1.1), transparent: true, opacity: a, depthWrite: false });
    g.traverse(o => { if (o.isMesh) { if (o.material === this.rig.mats.line) o.visible = false; else o.material = m; o.castShadow = false; } });
    src.getWorldPosition(g.position); this.fx.g.add(g); this.ghosts.push({ g, m, t: 0, a });
  }
  stepGhosts(dt) { for (let i = this.ghosts.length; i--;) { const q = this.ghosts[i]; q.t += dt; const k = 1 - q.t / .32; if (k <= 0) { q.g.removeFromParent(); q.m.dispose(); this.ghosts.splice(i, 1); } else q.m.opacity = q.a * k; } }
  dispose() { this.stepGhosts(9); this.trR.dispose(); this.trL.dispose(); this.run.dispose(); if (this.floor) { this.floor.removeFromParent(); this.floor.material.dispose(); } }
}
// какая способность сейчас проигрывается (read-only по отношению к симуляции)
export function actKey(u, kit) {
  if (u.casting?.k) return u.casting.k;
  const a = u.act; if (!a) return null;
  for (const k of ['R', 'Q', 'E', 'F', 'A']) { const ab = kit[k], [n, d] = ab.act || ['cast', .45]; if (n === a.n && d === a.d && (ab.w ?? .12) === a.w) return k; }
  return null;
}
