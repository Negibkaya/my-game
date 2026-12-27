/** Общая геометрия, материалы и палитры эффектов. */
import * as THREE from 'three';
import { col as C, T, shader } from './primitives.js';

export const R = Math.random;
export const PI = Math.PI;
export const TAU = PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);
export const v1 = new THREE.Vector3();
export const v2 = new THREE.Vector3();
export const vA = new THREE.Vector3();
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const range = n => Array.from({ length: n }, (_, i) => i);
export const G = {
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10, 1, true),
  column: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true),
  disc: new THREE.CircleGeometry(1, 48).rotateX(-PI / 2),
  ring: new THREE.RingGeometry(0.93, 1, 56).rotateX(-PI / 2),
  thick: new THREE.RingGeometry(0.72, 1, 56).rotateX(-PI / 2),
  sph: new THREE.IcosahedronGeometry(1, 2), // было detail 4 (5120 тр.): светящиеся шары не нуждаются в такой детализации
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
  quad: new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  tor: new THREE.TorusGeometry(1, 0.06, 6, 24).rotateX(PI / 2),
  link: new THREE.TorusGeometry(0.11, 0.032, 6, 14).scale(1, 1.5, 1).rotateX(PI / 2),
  crystal: new THREE.LatheGeometry(
    [
      [0.001, 0],
      [0.72, 0.06],
      [1, 0.64],
      [0.001, 1],
    ].map(p => new THREE.Vector2(...p)),
    6,
  ).toNonIndexed(),
  rock: new THREE.IcosahedronGeometry(1, 0),
};
export const glow = (c, k = 1.5, o = 1, add = false) =>
  new THREE.MeshBasicMaterial({
    color: C(c, Math.min(1.35, k * 0.85)),
    transparent: true,
    opacity: o,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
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
  eon: { c: '#ffc65c', c2: '#fff0c0', tex: T.rune, tex2: T.ring, g: -0.5, sides: 12, glyph: 12 },
  mortis: { c: '#6dffb4', c2: '#e2ffe8', tex: T.skull, tex2: T.glow, g: -2, sides: 5, glyph: 13, star: 1 },
  klats: { c: '#58e0ff', c2: '#ff8a4c', tex: T.streak, tex2: T.smoke, g: 6, sides: 6, glyph: 24 },
  oro: { c: '#c48cff', c2: '#ff8a5c', tex: T.star, tex2: T.glow, g: -1, sides: 9, glyph: 9, star: 1 },
  // «Прилив»
  nerea: { c: '#3fc8ff', c2: '#b8fff0', tex: T.bubble, tex2: T.dot, g: 1, sides: 6, glyph: 12 },
  atlant: { c: '#e0a43c', c2: '#fff0c0', tex: T.chip, tex2: T.ring, g: 6, sides: 4, glyph: 8, solid: 1 },
  rys: { c: '#e0a35a', c2: '#9fe05a', tex: T.leaf, tex2: T.streak, g: 2, sides: 5, glyph: 11 },
  kar: { c: '#ff9a2f', c2: '#8a5bd6', tex: T.feather, tex2: T.smoke, g: -0.5, sides: 7, glyph: 13, star: 1 },
  muho: { c: '#ff5d6c', c2: '#fff0d8', tex: T.bubble, tex2: T.smoke, g: -1, sides: 8, glyph: 10 },
};
export const iceMat = (c = '#8fdcff', deep = '#1f62c0') =>
  shader(
    `float fr=pow(1.-abs(dot(vN,vV)),2.); float h=clamp(vP.y,0.,1.); vec3 col=mix(deep,c,h*h+fr*.6); float facet=.75+.45*abs(dot(vN,normalize(vec3(.5,.7,.5)))); col*=facet;
  float sp=step(.93,h31(floor(vP*11.)+floor(t*7.)))*.9; col+=fr*.7+sp; gl_FragColor=vec4(col,(.78+fr*.22)*o);`,
    { c: C(c, 1.1), deep: C(deep, 1) },
    { add: false, side: THREE.FrontSide },
  );
export const slashMat = c =>
  shader(
    `float head=min(1.35,k*3.); float tail=head-vUv.x; float n=fbm(vec3(vUv.x*4.-k*2.,vUv.y*13.,1.)); float body=step(0.,tail)*smoothstep(.85,0.,tail);
  float edge=smoothstep(.02,.7,vUv.y)*smoothstep(1.,.93,vUv.y); float al=body*edge*(.45+n*1.1)*(1.-smoothstep(.45,1.,k+ (n-.5)*.3)); float hot=smoothstep(.7,.95,vUv.y)*smoothstep(.4,0.,tail);
  gl_FragColor=vec4(mix(c,vec3(1.6),hot)*(1.+n*.25),al);`,
    { c: C(c, 1.1) },
  );
export function arcGeo(f, arc, r0, r1, n = 36) {
  const p = [],
    u = [],
    ix = [];
  for (let i = 0; i <= n; i++) {
    const a = f + arc / 2 - (arc * i) / n,
      k = i / n,
      inner = r1 - (r1 - r0) * Math.sin(PI * (0.1 + k * 0.8));
    p.push(Math.sin(a) * inner, 0, Math.cos(a) * inner, Math.sin(a) * r1, 0, Math.cos(a) * r1);
    u.push(k, 0, k, 1);
    if (i < n) {
      const b = i * 2;
      ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export const LINK = new THREE.MeshToonMaterial({ color: '#b4c0d4' });
LINK.userData.shared = 1;
