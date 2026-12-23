// Процедурные модели: каждая часть тела — слитая геометрия с цветами вершин, без внешних ассетов.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const col = new THREE.Color(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- примитивы ----------
function fin(geo, color, x = 0, y = 0, z = 0, o = {}) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv'); geo.computeVertexNormals(); geo.computeBoundingBox();
  const h = geo.boundingBox.getSize(V()).multiplyScalar(.5), c = geo.boundingBox.getCenter(V());
  const p = geo.attributes.position, n = p.count, sn = new Float32Array(n * 3), cl = new Float32Array(n * 3);
  col.set(color); if (o.g) col.multiplyScalar(o.g === true ? 1.9 : o.g);
  const v = V();
  for (let i = 0; i < n; i++) { // sn — сглаженные нормали для контура
    v.fromBufferAttribute(p, i).sub(c); v.x /= h.x || 1; v.y /= h.y || 1; v.z /= h.z || 1; v.normalize();
    sn.set([v.x, v.y, v.z], i * 3); cl.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute('sn', new THREE.BufferAttribute(sn, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  const r = o.r || [0, 0, 0], s = o.s || [1, 1, 1];
  qt.setFromEuler(eu.set(r[0], r[1], r[2]));
  m4.compose(V(x, y, z), qt, V(s[0], s[1], s[2])); geo.applyMatrix4(m4);
  const a = geo.attributes.sn;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, i).applyQuaternion(qt); a.setXYZ(i, v.x, v.y, v.z); }
  return { geo, glow: !!o.g };
}
const B = (w, h, d, c, x, y, z, o = {}) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (o.t != null) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * o.t); p.setZ(i, p.getZ(i) * (o.tz ?? o.t)); } }
  return fin(g, c, x, y, z, o);
};
const C = (rt, rb, h, n, c, x, y, z, o) => fin(new THREE.CylinderGeometry(rt, rb, h, n), c, x, y, z, o);
const K = (r, h, n, c, x, y, z, o) => fin(new THREE.ConeGeometry(r, h, n), c, x, y, z, o);
const S = (r, c, x, y, z, o = {}) => fin(new THREE.IcosahedronGeometry(r, o.d ?? 1), c, x, y, z, o);
const T = (R, r, c, x, y, z, o = {}) => fin(new THREE.TorusGeometry(R, r, 5, o.n ?? 14, o.arc ?? Math.PI * 2), c, x, y, z, o);
const eyes = (c, y, z, dx = .12, r = .05, o = {}) => [-1, 1].map(s => S(r, c, s * dx, y, z, { g: o.g ?? 1.6, s: o.s || [1, 1.35, .6] }));

// ---------- материалы ----------
const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([120, 120, 190, 255]), 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
export const toon = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o });
export function outlineMat(width = .028, color = '#17131f') {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 sn;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + sn*${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'ol' + width;
  return m;
}
export const makeMats = () => ({ toon: toon(), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), line: outlineMat() });

const merge = l => l.length ? mergeGeometries(l.map(p => p.geo)) : null;
const bake = parts => ({ solid: merge(parts.filter(p => !p.glow)), glow: merge(parts.filter(p => p.glow)) });
function inst(b, mats, shadow = true) {
  const g = new THREE.Group();
  if (!b) return g;
  if (b.solid) { const m = new THREE.Mesh(b.solid, mats.toon); m.castShadow = shadow; g.add(m, new THREE.Mesh(b.solid, mats.line)); }
  if (b.glow) g.add(new THREE.Mesh(b.glow, mats.glow));
  return g;
}

// ---------- 13 героев ----------
// Модель смотрит в +Z, правая рука — на стороне -X. Начало координат торса — таз, головы — шея, руки — плечо, кисти — ладонь.
const limb = (r1, r2, l, c, n = 7) => C(r1, r2, l, n, c, 0, -l / 2, 0);
const SPEC = {
  volta: () => ({
    torso: [C(.17, .2, .3, 8, '#24335f', 0, .33, 0), C(.2, .46, .56, 9, '#2f4585', 0, -.08, 0), C(.462, .49, .07, 9, '#f2c14b', 0, -.36, 0), C(.215, .225, .08, 8, '#f2c14b', 0, .2, 0),
      B(.13, .5, .03, '#f2c14b', 0, -.1, .3, { r: [-.38, 0, 0] }), S(.07, '#8fe9ff', 0, .36, .17, { g: true, d: 0 }), C(.24, .13, .14, 8, '#e9eefc', 0, .5, 0)],
    head: [S(.27, '#f3cfae', 0, .22, 0), ...eyes('#4fd7ff', .22, .25), S(.3, '#eaf2ff', 0, .3, -.06, { s: [1, .92, 1] }),
      ...[[-.2, .5, .1, -.5], [0, .6, .02, .1], [.2, .5, -.04, .7], [-.28, .3, -.12, -1.2], [.3, .28, -.14, 1.3]].map(([x, y, z, r]) => K(.11, .38, 4, '#eaf2ff', x, y, z, { r: [-.3, 0, -r] })),
      T(.29, .025, '#f2c14b', 0, .33, 0, { r: [1.45, 0, 0] }), K(.05, .17, 4, '#ffe27a', 0, .43, .28, { g: 1.5 })],
    arm: s => [S(.12, '#f2c14b', 0, 0, 0), limb(.07, .08, .28, '#24335f')], fore: s => [C(.08, .14, .28, 7, '#2f4585', 0, -.13, 0), S(.085, '#f3cfae', 0, -.31, 0)],
    thigh: s => [limb(.08, .07, .3, '#1d274b')], shin: s => [limb(.07, .06, .24, '#1d274b'), B(.13, .1, .24, '#f2c14b', 0, -.27, .04)],
    weapon: [C(.028, .028, 1.5, 6, '#6d4b35', 0, 0, .1, { r: [1.57, 0, 0] }), S(.13, '#8fe9ff', 0, 0, .98, { g: 1.8, d: 0, s: [.8, .8, 1.5] }),
      B(.05, .05, .36, '#f2c14b', -.13, 0, .92, { r: [0, .35, 0] }), B(.05, .05, .36, '#f2c14b', .13, 0, .92, { r: [0, -.35, 0] }), C(.05, .05, .1, 6, '#f2c14b', 0, 0, .74, { r: [1.57, 0, 0] })],
    rest: { arx: -.25, elr: -1.05, arz: -.62, alz: .2 },
  }),
  bazalt: () => ({
    s: 1.12, hip: .56, sh: [.5, .5], hx: .22, headY: .52, al: .34, tl: .24, big: 1,
    torso: [S(.44, '#6f7480', 0, .3, 0, { s: [1.18, .95, .92] }), S(.3, '#5a5e6b', 0, -.02, 0, { s: [1.1, .75, .9], d: 0 }), S(.2, '#848a96', -.36, .56, -.05, { d: 0 }), S(.22, '#848a96', .36, .56, -.05, { d: 0 }),
      S(.21, '#7fae4a', -.2, .68, -.12, { s: [1.3, .4, 1.1] }), S(.17, '#93c257', .3, .74, -.05, { s: [1.2, .4, 1.1] }), S(.1, '#ff9a3c', 0, .3, .4, { g: 1.9, d: 0, s: [1, 1.5, .5] }),
      B(.04, .24, .03, '#ff9a3c', -.18, .22, .385, { g: 1.7, r: [0, -.3, .7] }), B(.04, .22, .03, '#ff9a3c', .18, .4, .385, { g: 1.7, r: [0, .3, .8] }), K(.09, .3, 4, '#5a5e6b', 0, .72, -.3, { r: [-.5, 0, 0] })],
    head: [B(.36, .3, .32, '#7b808c', 0, .13, .1, { t: .85 }), B(.42, .1, .22, '#5a5e6b', 0, .22, .2), ...eyes('#ffb04d', .13, .27, .09, .045, { s: [1.4, .7, .5] }), B(.3, .1, .12, '#666b78', 0, 0, .24), S(.13, '#7fae4a', .05, .33, .02, { s: [1.4, .4, 1.2] })],
    arm: s => [S(.19, '#7b808c', 0, -.02, 0, { d: 0 }), C(.11, .13, .3, 6, '#5a5e6b', 0, -.2, 0)], fore: s => [S(.2, '#6f7480', 0, -.12, 0, { d: 0, s: [.9, 1.1, .9] }), B(.34, .3, .36, '#848a96', 0, -.36, .02, { t: .85 }), B(.35, .05, .06, '#ff9a3c', 0, -.36, .19, { g: 1.5 })],
    thigh: s => [S(.17, '#5a5e6b', 0, -.08, 0, { d: 0, s: [1, 1.3, 1] })], shin: s => [C(.14, .2, .26, 6, '#6f7480', 0, -.14, 0), B(.32, .12, .38, '#5a5e6b', 0, -.27, .05)],
    rest: { arz: -.22, alz: .22, elr: -.35, ell: -.35, arx: .05, alx: .05 },
  }),
  kvaks: () => ({
    s: 1.08, hip: .44, sh: [.42, .42], hx: .22, headY: .5, tl: .2, al: .26, big: 1,
    torso: [S(.45, '#5fae5a', 0, .22, 0, { d: 2, s: [1.08, 1, 1] }), S(.4, '#e8dfa0', 0, .18, .13, { d: 2, s: [.92, .95, .9] }), T(.44, .045, '#8a5a34', 0, .02, 0, { r: [1.57, 0, 0], n: 16 }), B(.13, .11, .06, '#e2b13c', 0, .02, .48),
      S(.07, '#4a9150', -.34, .4, -.2), S(.09, '#4a9150', .3, .3, -.3), S(.07, '#4a9150', .1, .5, -.36), C(.13, .16, .34, 8, '#7a5232', .16, .3, -.46, { r: [.2, 0, .3] })],
    head: [S(.38, '#6cbd63', 0, .1, .04, { d: 2, s: [1.1, .72, .95] }), ...[-1, 1].flatMap(s => [S(.14, '#6cbd63', s * .22, .32, .16), S(.1, '#fff6d8', s * .23, .34, .24), S(.055, '#1c1a24', s * .235, .345, .325, { s: [1, 1.4, .5] })]),
      B(.52, .035, .1, '#3c7043', 0, .04, .36), S(.03, '#3c7043', -.06, .17, .4), S(.03, '#3c7043', .06, .17, .4),
      C(.04, .43, .24, 12, '#e3b95c', 0, .5, -.16, { r: [-.42, 0, .06] }), T(.42, .028, '#b98a3a', 0, .39, -.11, { r: [1.15, .06, 0], n: 18 }), C(.16, .22, .05, 10, '#c8483c', 0, .52, -.17, { r: [-.42, 0, .06] })],
    arm: s => [S(.13, '#5fae5a', 0, 0, 0), limb(.1, .09, .26, '#5fae5a')], fore: s => [limb(.09, .08, .22, '#6cbd63'), S(.13, '#7fcf74', 0, -.28, .02, { s: [1.1, .8, 1.2] })],
    thigh: s => [S(.16, '#5fae5a', 0, -.04, .02, { s: [1, 1.1, 1.3] })], shin: s => [limb(.09, .07, .2, '#5fae5a'), B(.28, .07, .4, '#7fcf74', 0, -.21, .1, { t: .8 })],
    weapon: [C(.035, .035, 1.2, 6, '#8a5a34', 0, 0, .15, { r: [1.57, 0, 0] }), T(.24, .05, '#8f9bb0', 0, 0, .74, { r: [1.57, 1.57, 0], arc: 3.14 }), B(.07, .07, .44, '#aab6ca', 0, 0, .72), K(.09, .18, 4, '#aab6ca', 0, .24, .76, { r: [1.2, 0, 0] }), K(.09, .18, 4, '#aab6ca', 0, -.24, .76, { r: [1.9, 0, 0] })],
    rest: { arx: -.3, elr: -.9, arz: -.25, alz: .3, ell: -.4 },
  }),
  ineya: () => ({
    torso: [C(.16, .19, .3, 8, '#dff3ff', 0, .33, 0), C(.19, .5, .62, 7, '#5f9fd8', 0, -.1, 0), C(.5, .53, .09, 7, '#f7fcff', 0, -.4, 0), S(.27, '#f7fcff', 0, .5, -.02, { s: [1.15, .5, 1], d: 1 }), B(.06, .5, .04, '#f7fcff', 0, -.08, .33, { r: [-.46, 0, 0] }), S(.06, '#b9f4ff', 0, .43, .24, { g: 1.7, d: 0 })],
    head: [S(.27, '#f1dcd6', 0, .22, 0), ...eyes('#58c8ff', .22, .25), S(.3, '#3b6fb6', 0, .29, -.07, { s: [1, .95, 1] }), B(.5, .13, .2, '#3b6fb6', 0, .42, .13, { r: [-.3, 0, 0] }),
      S(.12, '#3b6fb6', .16, .06, -.28), S(.1, '#3b6fb6', .2, -.12, -.3), S(.085, '#4a82cc', .22, -.28, -.29), T(.06, .025, '#f7fcff', .22, -.37, -.29, { r: [1.57, 0, 0] }), K(.06, .18, 5, '#4a82cc', .22, -.47, -.29, { r: [3.14, 0, 0] }),
      ...[-2, -1, 0, 1, 2].map(i => K(.05, .22 + (2 - Math.abs(i)) * .09, 4, '#a9ecff', i * .11, .55 - Math.abs(i) * .035, .1 - Math.abs(i) * .05, { g: 1.25, r: [.1, 0, -i * .2] }))],
    arm: s => [S(.12, '#f7fcff', 0, 0, 0), limb(.07, .08, .28, '#5f9fd8')], fore: s => [C(.08, .13, .24, 7, '#5f9fd8', 0, -.11, 0), C(.14, .14, .07, 7, '#f7fcff', 0, -.24, 0), S(.08, '#f1dcd6', 0, -.32, 0)],
    thigh: s => [limb(.08, .07, .3, '#2f5a94')], shin: s => [limb(.07, .06, .24, '#2f5a94'), B(.14, .1, .24, '#f7fcff', 0, -.27, .04)],
    orbit: { n: 4, r: .62, y: .95, sp: 1.5, parts: [S(.09, '#a9ecff', 0, 0, 0, { g: 1.35, d: 0, s: [.6, 1.9, .6] })] },
    rest: { arz: -.35, alz: .35, elr: -.5, ell: -.5 },
  }),
  kitsu: () => ({
    torso: [C(.23, .17, .4, 8, '#c93a2c', 0, .3, 0), C(.19, .22, .16, 8, '#2b2430', 0, .04, 0), B(.12, .34, .04, '#ffe7c4', 0, .34, .185, { t: 1.5 }), T(.2, .04, '#ffcf4d', 0, .1, 0, { r: [1.57, 0, 0] }), B(.09, .3, .03, '#ffcf4d', -.13, -.06, .2, { r: [-.15, 0, .15] }), S(.17, '#ffe7c4', 0, .5, .03, { s: [1.3, .5, 1.1] })],
    head: [S(.29, '#f07a2b', 0, .2, 0, { s: [1.05, .95, 1] }), S(.17, '#ffe7c4', 0, .12, .17, { s: [1.25, .8, 1] }), K(.1, .26, 6, '#ffe7c4', 0, .12, .36, { r: [1.57, 0, 0] }), S(.045, '#2b2430', 0, .14, .49), ...eyes('#ffd34d', .24, .25, .13, .05),
      ...[-1, 1].flatMap(s => [K(.13, .36, 4, '#f07a2b', s * .19, .5, -.02, { r: [0, .7, -s * .25] }), K(.07, .22, 4, '#2b2430', s * .195, .5, .05, { r: [.1, .7, -s * .25] })]), B(.6, .07, .55, '#c93a2c', 0, .34, 0, { t: .96 }), S(.05, '#ffcf4d', 0, .36, .29, { d: 0 })],
    arm: s => [S(.13, '#c93a2c', 0, 0, 0), limb(.075, .07, .27, '#f07a2b')], fore: s => [limb(.07, .075, .18, '#ffe7c4'), S(.13, '#ff7a1f', 0, -.28, 0, { g: 1.6 }), S(.09, '#ffe27a', 0, -.29, .02, { g: 2 }), K(.08, .2, 5, '#ff9a2f', 0, -.18, -.08, { g: 1.5, r: [-.4, 0, 0] })],
    thigh: s => [C(.12, .13, .28, 7, '#2b2430', 0, -.12, 0)], shin: s => [C(.12, .07, .2, 7, '#2b2430', 0, -.07, 0), limb(.055, .05, .27, '#f07a2b'), B(.13, .09, .25, '#ffe7c4', 0, -.27, .05)],
    tail: { at: [0, .02, -.2], n: 3, parts: [S(.15, '#f07a2b', 0, .06, -.16, { s: [.9, .9, 1.4] }), S(.2, '#f07a2b', 0, .2, -.42, { s: [.95, 1.05, 1.3] }), S(.15, '#fff0d8', 0, .42, -.6, { s: [.9, 1.3, 1] }), K(.09, .22, 5, '#ffb347', 0, .62, -.64, { g: 1.5 })] },
    rest: { arx: -.6, elr: -1.3, alx: -.5, ell: -1.4, arz: -.2, alz: .2, tx: .12 },
  }),
  babah: () => ({
    s: .98, hip: .46, sh: [.29, .4], hx: .15, headY: .48, tl: .22, al: .24,
    torso: [C(.24, .28, .42, 8, '#a4632f', 0, .22, 0), C(.29, .29, .07, 8, '#4a3527', 0, .06, 0), B(.12, .1, .05, '#e6c35a', 0, .06, .28), B(.08, .4, .5, '#4a3527', -.14, .24, 0), B(.08, .4, .5, '#4a3527', .14, .24, 0),
      C(.2, .2, .44, 9, '#8f2f2a', 0, .3, -.36), T(.2, .025, '#e6c35a', 0, .42, -.36, { r: [1.57, 0, 0] }), T(.2, .025, '#e6c35a', 0, .18, -.36, { r: [1.57, 0, 0] }), C(.02, .02, .2, 5, '#d8c9a0', 0, .6, -.36, { r: [0, 0, .3] }), S(.05, '#ffcf4d', -.03, .71, -.36, { g: 2 }), ...[-.1, .02, .14].map(x => S(.05, '#33313c', x, .1, .29))],
    head: [S(.33, '#8fc046', 0, .18, 0, { s: [1.12, .9, 1] }), K(.07, .24, 5, '#a8d65c', 0, .13, .36, { r: [1.7, 0, 0] }), ...[-1, 1].flatMap(s => [K(.12, .5, 4, '#8fc046', s * .5, .24, -.04, { r: [0, 0, -s * 1.25], s: [1, 1, .5] }), C(.11, .11, .1, 8, '#6d4b35', s * .13, .27, .27, { r: [1.57, 0, 0] }), C(.085, .085, .03, 8, '#ffe27a', s * .13, .27, .335, { g: 1.35, r: [1.57, 0, 0] })]),
      T(.33, .03, '#4a3527', 0, .27, 0, { r: [1.57, 0, 0] }), S(.3, '#4a3527', 0, .3, -.04, { s: [1.05, .75, 1] }), B(.28, .03, .06, '#3c3a20', 0, .02, .28), K(.025, .08, 4, '#fff6d8', -.09, .06, .31), K(.025, .08, 4, '#fff6d8', .08, .06, .31)],
    arm: s => [S(.11, '#a4632f', 0, 0, 0), limb(.07, .07, .24, '#8fc046')], fore: s => [C(.08, .1, .18, 7, '#4a3527', 0, -.08, 0), S(.1, '#8fc046', 0, -.24, 0)],
    thigh: s => [limb(.1, .1, .22, '#5b6b8c')], shin: s => [limb(.09, .09, .18, '#5b6b8c'), B(.2, .14, .32, '#4a3527', 0, -.2, .05)],
    weapon: [C(.11, .13, .7, 9, '#4b5566', 0, .02, .28, { r: [1.57, 0, 0] }), C(.2, .13, .2, 9, '#e6c35a', 0, .02, .7, { r: [1.57, 0, 0] }), C(.12, .12, .03, 9, '#ff8a3c', 0, .02, .8, { g: 1.6, r: [1.57, 0, 0] }), C(.14, .14, .08, 9, '#e6c35a', 0, .02, 0, { r: [1.57, 0, 0] }), B(.08, .2, .12, '#6d4b35', 0, -.1, -.02), S(.05, '#ffcf4d', 0, .17, .05, { g: 1.6 })],
    rest: { arx: -.2, elr: -1.2, arz: -.1, wr: 1.35, alx: -.7, ell: -1, alz: -.1 },
  }),
  noks: () => ({
    torso: [C(.2, .15, .4, 7, '#33264f', 0, .3, 0), C(.16, .22, .2, 7, '#221935', 0, .04, 0), B(.05, .44, .04, '#8d5bff', -.05, .3, .18, { r: [0, 0, .6] }), C(.23, .22, .06, 7, '#8d5bff', 0, .1, 0), B(.16, .4, .03, '#33264f', 0, -.14, .2, { r: [-.1, 0, 0] }), S(.24, '#4a3778', 0, .5, 0, { s: [1.15, .5, 1.05] }), S(.05, '#d9c8ff', 0, .47, .24, { g: 1.6, d: 0 })],
    head: [S(.25, '#1a1428', 0, .2, .02), ...eyes('#c79bff', .22, .24, .1, .05, { g: 2.2, s: [1.5, .7, .5] }), K(.36, .62, 7, '#4a3778', 0, .36, -.05, { r: [-.22, 0, 0] }), S(.3, '#4a3778', 0, .2, -.09, { s: [1.05, 1.05, .9] }), T(.26, .045, '#5f479a', 0, .23, .1, { r: [.1, 0, 0] })],
    arm: s => [B(.2, .12, .24, '#4a3778', -s * .03, .03, 0, { t: .6 }), limb(.065, .06, .28, '#221935')], fore: s => [C(.06, .085, .24, 6, '#5f479a', 0, -.11, 0), S(.075, '#1a1428', 0, -.29, 0)],
    thigh: s => [limb(.085, .075, .3, '#221935')], shin: s => [C(.075, .06, .26, 6, '#33264f', 0, -.12, 0), B(.12, .09, .26, '#1a1428', 0, -.27, .05)],
    weapon: [C(.03, .03, .2, 6, '#8a6d3c', 0, 0, 0, { r: [1.57, 0, 0] }), B(.18, .04, .05, '#c9a552', 0, 0, .11), T(.32, .035, '#d9c8ff', 0, .22, .33, { g: 1.35, r: [0, 1.57, 0], arc: 2.2, n: 8 }), B(.03, .1, .3, '#e8e4f5', 0, 0, .28)],
    off: [C(.03, .03, .2, 6, '#8a6d3c', 0, 0, 0, { r: [1.57, 0, 0] }), B(.16, .04, .05, '#c9a552', 0, 0, .11), K(.06, .46, 4, '#e8e4f5', 0, 0, .34, { r: [1.57, 0, 0], s: [1, 1, .4] })],
    cape: { at: [0, .5, -.16], parts: [B(.1, .6, .03, '#8d5bff', -.1, -.26, -.1, { r: [.35, 0, -.12], t: .7 }), B(.1, .75, .03, '#a57aff', .08, -.32, -.14, { r: [.4, 0, .1], t: .7 })] },
    rest: { arx: .25, elr: -.6, alx: .25, ell: -.6, arz: -.3, alz: .3, tx: .18 },
  }),
  silfa: () => ({
    torso: [C(.19, .15, .38, 8, '#3f8f63', 0, .3, 0), C(.16, .34, .3, 8, '#59b57d', 0, -.02, 0), ...[0, 1, 2, 3, 4, 5].map(i => K(.1, .24, 4, '#2f6f4d', Math.sin(i * 1.047) * .28, -.2, Math.cos(i * 1.047) * .28, { r: [3.14, 0, 0] })), B(.05, .46, .05, '#a9713d', .03, .3, .18, { r: [0, 0, -.6] }), C(.165, .165, .05, 8, '#a9713d', 0, .14, 0), C(.1, .08, .46, 7, '#a9713d', -.14, .34, -.24, { r: [.15, 0, .35] }), ...[-.24, -.2, -.28].map((x, i) => K(.04, .16, 4, '#f4f0dc', x, .62, -.27 + i * .04, { r: [0, 0, .35] }))],
    head: [S(.27, '#f6d3b0', 0, .22, 0), ...eyes('#2f9f68', .22, .25), S(.3, '#e9793f', 0, .3, -.06, { s: [1.02, .95, 1] }), K(.12, .34, 5, '#e9793f', -.15, .38, .2, { r: [.5, 0, 2.2] }), T(.285, .025, '#cfe86a', 0, .35, 0, { r: [1.35, 0, 0] }), K(.06, .24, 4, '#cfe86a', .27, .46, -.05, { r: [0, 0, -.6] }), ...[-1, 1].map(s => K(.05, .2, 4, '#f6d3b0', s * .32, .24, -.03, { r: [0, 0, -s * 1.1] }))],
    arm: s => [S(.1, '#cfe86a', 0, 0, 0, { d: 0 }), limb(.06, .06, .28, '#f6d3b0')], fore: s => [C(.06, .08, .22, 7, '#a9713d', 0, -.11, 0), S(.075, '#f6d3b0', 0, -.29, 0)],
    thigh: s => [limb(.08, .07, .3, '#f6d3b0')], shin: s => [C(.085, .065, .26, 7, '#2f6f4d', 0, -.12, 0), B(.12, .09, .25, '#2f6f4d', 0, -.27, .05)],
    off: [T(.62, .035, '#8a5a34', 0, .58, 0, { r: [0, 1.57, -1.57 - 1.05], arc: 2.1, n: 12 }), B(.012, .012, 1.07, '#f4f0dc', 0, .27, 0), C(.045, .045, .2, 6, '#cfe86a', 0, -.03, 0, { r: [1.57, 0, 0] })],
    cape: { at: [0, .78, -.24], parts: [S(.12, '#e9793f', 0, 0, -.03), C(.1, .05, .34, 6, '#e9793f', 0, -.13, -.14, { r: [.6, 0, 0] }), K(.06, .3, 5, '#f79a5c', 0, -.36, -.27, { r: [3.14 + .4, 0, 0] })] },
    rest: { alx: -.7, ell: -.6, alz: .15, arx: -.1, elr: -.8, arz: -.15 },
  }),
  icarus: () => ({
    torso: [C(.17, .16, .34, 8, '#f2ead8', 0, .3, 0), C(.19, .34, .5, 8, '#e8b85a', 0, -.1, 0), C(.195, .2, .07, 8, '#a9713d', 0, .12, 0),
      S(.07, '#ffb84a', 0, .36, .17, { g: 1.8, d: 0 }), S(.26, '#f7fcff', 0, .48, -.03, { d: 1, s: [1.25, .45, 1.1] }), B(.1, .16, .03, '#ffd76a', 0, .2, .34, { r: [-.3, 0, 0] })],
    head: [S(.26, '#f3cfae', 0, .22, 0), ...eyes('#ff9a3c', .22, .25), S(.29, '#f7fcff', 0, .3, -.07, { s: [1, .95, 1] }),
      ...[[-.14, .5, .12, -.5], [0, .58, .02, .05], [.14, .5, -.04, .6], [-.22, .42, -.12, -1], [.22, .42, -.13, 1.1]].map(([x, y, z, r]) => K(.09, .34, 4, '#ff8a3c', x, y, z, { r: [-.45, 0, -r] })),
      T(.27, .025, '#e8b85a', 0, .34, 0, { r: [1.45, 0, 0] }), K(.05, .16, 4, '#ffd76a', 0, .44, .26, { g: 1.3 }),
      ...[-1, 1].map(s => K(.05, .2, 4, '#f7fcff', s * .3, .22, -.02, { r: [0, 0, -s * 1.15] }))],
    arm: s => [S(.11, '#f7fcff', 0, 0, 0), limb(.07, .08, .28, '#f2ead8')], fore: s => [C(.08, .13, .24, 7, '#e8b85a', 0, -.11, 0), S(.08, '#f3cfae', 0, -.3, 0)],
    thigh: s => [limb(.08, .07, .3, '#f2ead8')], shin: s => [C(.075, .06, .26, 7, '#e8b85a', 0, -.12, 0), B(.13, .09, .25, '#a9713d', 0, -.27, .04), K(.05, .18, 4, '#f7fcff', 0, -.18, -.1, { r: [2.6, 0, 0] })],
    weapon: [C(.028, .028, 1.5, 6, '#8a5a34', 0, 0, .1, { r: [1.57, 0, 0] }), K(.07, .34, 5, '#ffd76a', 0, 0, 1.02, { r: [1.57, 0, 0], g: 1.6 }),
      K(.06, .26, 4, '#f7fcff', .08, -.05, .82, { r: [2.1, .4, 0] }), K(.06, .26, 4, '#f7fcff', -.08, .05, .82, { r: [-2.1, -.4, 0] }), K(.06, .22, 4, '#f7fcff', .06, .04, -.58, { r: [1.25, .3, 0] }), K(.06, .22, 4, '#f7fcff', -.06, -.04, -.58, { r: [-1.25, -.3, 0] })],
    off: [C(.24, .26, .05, 10, '#e8b85a', 0, 0, .05, { r: [1.57, 0, 0] }), S(.09, '#ffe9b0', 0, 0, .11, { g: 1.2, d: 0 }), T(.24, .02, '#a9713d', 0, 0, .08)],
    wings: s => [S(.19, '#f7fcff', s * .17, .08, -.02, { d: 1, s: [1.4, .55, .7] }),
      K(.1, 1.25, 4, '#f7fcff', s * .54, .1, -.04, { r: [0, 0, -s * 1.35], s: [1, 1, .35] }),
      K(.09, 1.05, 4, '#ffe9b0', s * .48, .18, -.11, { r: [0, 0, -s * 1.28], s: [1, 1, .35] }),
      K(.08, .85, 4, '#f7fcff', s * .41, .24, -.17, { r: [0, 0, -s * 1.2], s: [1, 1, .35] }),
      K(.06, .5, 4, '#ffd76a', s * .27, .15, -.08, { r: [0, 0, -s * 1.45], s: [1, 1, .4] }),
      K(.05, .34, 4, '#ffb35c', s * 1.1, .18, -.08, { r: [0, 0, -s * 1.5], g: 1.5 })],
    rest: { arx: -.35, elr: -.9, arz: -.35, alx: -.25, ell: -.7, alz: .3 },
  }),
  eon: () => ({
    kind: 'float', hip: .62,
    torso: [C(.2, .17, .36, 8, '#3a3358', 0, .32, 0), C(.17, .36, .5, 8, '#4a4170', 0, -.08, 0), C(.36, .05, .4, 8, '#3a3358', 0, -.53, -.04, { r: [.12, 0, 0] }), T(.36, .03, '#e8b85a', 0, -.33, 0, { r: [1.57, 0, 0], n: 16 }), C(.27, .2, .14, 8, '#e8b85a', 0, .48, 0), C(.1, .02, .13, 6, '#ffe9b0', 0, .33, .2, { g: 1.2 }), C(.02, .1, .13, 6, '#ffb84a', 0, .2, .2, { g: 1.7 }),
      T(.62, .035, '#e8b85a', 0, .62, -.3, { n: 24 }), T(.5, .015, '#ffd98a', 0, .62, -.3, { n: 24, g: 1.4 }), ...Array.from({ length: 12 }, (_, i) => B(.04, i % 3 ? .08 : .16, .03, '#e8b85a', Math.sin(i * .5236) * .56, .62 + Math.cos(i * .5236) * .56, -.3, { r: [0, 0, -i * .5236] })), B(.035, .36, .03, '#ffe9b0', .08, .76, -.28, { g: 1.6, r: [0, 0, -.55] }), B(.035, .26, .03, '#ffe9b0', -.1, .62, -.28, { g: 1.6, r: [0, 0, 1.4] })],
    head: [S(.24, '#171324', 0, .2, .02), S(.075, '#ffc65c', 0, .21, .24, { g: 2.1, s: [1, 1, .5] }), T(.13, .02, '#e8b85a', 0, .21, .245), S(.3, '#4a4170', 0, .22, -.07, { s: [1.05, 1.1, .95] }), T(.25, .04, '#e8b85a', 0, .22, .1), K(.16, .34, 6, '#4a4170', 0, .54, -.12, { r: [-.35, 0, 0] })],
    arm: s => [S(.12, '#e8b85a', 0, 0, 0), limb(.07, .08, .28, '#3a3358')], fore: s => [C(.08, .16, .3, 7, '#4a4170', 0, -.12, 0), T(.15, .02, '#e8b85a', 0, -.27, 0, { r: [1.57, 0, 0] }), S(.08, '#ffcf7a', 0, -.32, 0, { g: 1.2 })],
    orbit: { n: 3, r: .72, y: .8, sp: -1.1, parts: [T(.09, .025, '#e8b85a', 0, 0, 0, { n: 8 }), S(.04, '#ffcf7a', 0, 0, 0, { g: 1.7 })] },
    rest: { arz: -.45, alz: .45, elr: -.8, ell: -.8, arx: -.2, alx: -.2 },
  }),
  mortis: () => ({
    s: 1.1, sh: [.36, .5],
    torso: [C(.3, .2, .4, 7, '#39414f', 0, .34, 0), C(.13, .13, .16, 6, '#d9d2ba', 0, .08, 0), C(.24, .3, .2, 7, '#39414f', 0, -.05, 0), ...[-1, 1].map(s => B(.16, .34, .04, '#2a6b52', s * .1, -.2, .24, { r: [-.12, 0, s * .06] })), ...[.24, .34, .44].map(y => B(.34, .035, .05, '#d9d2ba', 0, y, .26)), B(.05, .3, .05, '#d9d2ba', 0, .34, .26), S(.07, '#5dffb0', 0, .34, .24, { g: 2, d: 0 }), C(.32, .24, .1, 8, '#5b6577', 0, .54, 0)],
    head: [S(.26, '#e9e2ca', 0, .24, 0, { s: [1, 1, 1.02] }), B(.26, .14, .22, '#d9d2ba', 0, .06, .08, { t: 1.1 }), ...[-.08, 0, .08].map(x => B(.012, .08, .02, '#39322b', x, .05, .2)), ...[-1, 1].flatMap(s => [S(.08, '#221d28', s * .11, .24, .2), S(.04, '#5dffb0', s * .11, .24, .265, { g: 2.2 })]), K(.03, .07, 3, '#221d28', 0, .15, .26),
      C(.27, .25, .1, 8, '#e2b13c', 0, .42, 0), ...Array.from({ length: 6 }, (_, i) => K(.055, .2, 4, '#e2b13c', Math.sin(i * 1.047) * .25, .55, Math.cos(i * 1.047) * .25)), S(.04, '#5dffb0', 0, .43, .27, { g: 1.8, d: 0 })],
    arm: s => [S(.18, '#5b6577', -s * .02, .04, 0, { s: [1.1, .8, 1.1], d: 0 }), K(.06, .22, 4, '#d9d2ba', -s * -.08, .2, 0, { r: [0, 0, s * -.5] }), limb(.05, .045, .3, '#d9d2ba')], fore: s => [C(.09, .07, .22, 6, '#5b6577', 0, -.1, 0), S(.08, '#d9d2ba', 0, -.3, 0)],
    thigh: s => [limb(.08, .06, .3, '#d9d2ba')], shin: s => [C(.1, .08, .26, 6, '#39414f', 0, -.12, 0), B(.17, .1, .3, '#39414f', 0, -.27, .05)],
    weapon: [C(.035, .035, .36, 6, '#4a3527', 0, 0, 0, { r: [1.57, 0, 0] }), B(.44, .07, .08, '#e2b13c', 0, 0, .2), B(.17, .045, .95, '#8f9bb0', 0, 0, .7), B(.05, .055, .88, '#5dffb0', 0, 0, .68, { g: 1.6 }), K(.12, .26, 4, '#8f9bb0', 0, 0, 1.3, { r: [1.57, .785, 0], s: [1, 1, .3] }), S(.06, '#5dffb0', 0, 0, -.2, { g: 1.6, d: 0 })],
    cape: { at: [0, .5, -.24], parts: [B(.6, .85, .04, '#2a6b52', 0, -.4, -.06, { r: [.16, 0, 0], t: .75 }), ...[-.22, 0, .22].map(x => K(.1, .24, 4, '#2a6b52', x, -.92, -.14, { r: [3.14, 0, 0], s: [1, 1, .25] }))] },
    rest: { arx: -.05, elr: -1, arz: -.6, alz: .25, ell: -.3 },
  }),
  klats: () => ({
    kind: 'spider', s: 1.05, hip: .62,
    torso: [C(.36, .44, .2, 8, '#b5793a', 0, .02, 0), C(.44, .34, .14, 8, '#7c4f28', 0, -.13, 0), T(.42, .035, '#e8c06a', 0, .1, 0, { r: [1.57, 0, 0], n: 16 }), ...Array.from({ length: 8 }, (_, i) => S(.035, '#e8c06a', Math.sin(i * .785) * .42, -.03, Math.cos(i * .785) * .42)), C(.09, .11, .34, 7, '#5b6577', -.2, .28, -.28, { r: [-.25, 0, .15] }), C(.11, .09, .06, 7, '#e8c06a', -.23, .46, -.33, { r: [-.25, 0, .15] }), B(.3, .16, .1, '#5b6577', 0, .0, .42), ...[-.09, 0, .09].map(x => B(.04, .1, .03, '#ff5f4d', x, .0, .48, { g: 1.5 }))],
    head: [S(.32, '#b7e4ea', 0, .12, 0, { d: 2, s: [1, .9, 1] }), C(.33, .35, .08, 10, '#e8c06a', 0, -.02, 0), T(.31, .025, '#e8c06a', 0, .12, 0, { n: 16 }), T(.31, .025, '#e8c06a', 0, .12, 0, { r: [0, 1.57, 0], n: 16 }), C(.13, .15, .16, 9, '#5b6577', 0, .14, .28, { r: [1.57, 0, 0] }), S(.115, '#ff4d3d', 0, .14, .37, { g: 1.9, s: [1, 1, .6] }), S(.045, '#fff0d8', .03, .17, .42, { g: 2 }), C(.015, .015, .3, 5, '#5b6577', .14, .48, -.1, { r: [0, 0, -.25] }), S(.05, '#58e0ff', .18, .63, -.1, { g: 1.9 })],
    sh: [.4, .1], headY: .16, al: .2,
    arm: s => [S(.12, '#7c4f28', 0, 0, 0), limb(.06, .06, .2, '#5b6577', 6)], fore: s => [C(.1, .12, .2, 7, '#b5793a', 0, -.1, 0), ...[-1, 1].map(k => K(.05, .22, 4, '#8f9bb0', k * .07, -.28, 0, { r: [3.14, 0, k * .2] }))],
    leg: [C(.055, .05, .46, 6, '#7c4f28', 0, .12, .2, { r: [1.05, 0, 0] }), S(.08, '#e8c06a', 0, .23, .4), C(.05, .025, .82, 6, '#b5793a', 0, -.16, .52, { r: [-.3, 0, 0] }), S(.05, '#5b6577', 0, -.57, .64)],
    rest: { arx: -1, elr: -.7, alx: -1, ell: -.7, arz: -.1, alz: .1 },
  }),
  oro: () => ({
    kind: 'float', hip: .72,
    torso: [C(.24, .17, .38, 8, '#4b2f7a', 0, .3, 0), C(.18, .28, .16, 8, '#e06a3a', 0, .02, 0), B(.12, .5, .05, '#e06a3a', -.04, .3, .19, { r: [0, 0, .75] }), ...[-1, 1].flatMap(s => [C(.13, .11, .44, 7, '#e06a3a', s * .24, -.08, .12, { r: [1.2, 0, s * 1.1] }), C(.09, .06, .4, 7, '#4b2f7a', s * .16, -.13, .32, { r: [0, 0, s * 1.35] }), S(.08, '#4b2f7a', -s * .08, -.13, .36)]), ...[0, 1, 2, 3, 4, 5, 6].map(i => S(.055, '#ffcf6a', Math.sin((i - 3) * .42) * .23, .47 - Math.cos((i - 3) * .42) * .1, .1 + Math.cos((i - 3) * .42) * .13)), T(.55, .022, '#b48cff', 0, -.22, .05, { r: [1.57, 0, 0], n: 22, g: 1.6 })],
    head: [S(.29, '#5a3a90', 0, .22, 0, { d: 2 }), ...eyes('#ffffff', .22, .26, .11, .05, { g: 1.7, s: [1.3, .6, .5] }), S(.05, '#ffcf6a', 0, .37, .245, { g: 1.9, d: 0 }), T(.1, .025, '#e8b85a', -.3, .1, 0, { r: [0, .4, 0], n: 8 }), T(.1, .025, '#e8b85a', .3, .1, 0, { r: [0, -.4, 0], n: 8 }), C(.09, .05, .24, 6, '#241a3c', 0, .5, -.06), S(.1, '#241a3c', 0, .64, -.06), C(.08, .02, .26, 5, '#f2efe6', 0, -.06, .22, { r: [-.2 + 3.14, 0, 0] })],
    arm: s => [S(.12, '#e06a3a', 0, 0, 0), limb(.075, .07, .28, '#4b2f7a')], fore: s => [limb(.07, .06, .22, '#5a3a90'), T(.075, .025, '#e8b85a', 0, -.18, 0, { r: [1.57, 0, 0], n: 8 }), S(.085, '#5a3a90', 0, -.3, 0)],
    orbit: { n: 3, r: .82, y: 1.05, sp: 2, tint: ['#ff8a5c', '#7ad7ff', '#c48cff'], parts: [S(.13, '#ffffff', 0, 0, 0, { g: 1.25 })] },
    rest: { arx: -.5, elr: -1.2, alx: -.5, ell: -1.2, arz: -.3, alz: .3 },
  }),
};

const cache = {};
function baked(id) {
  if (cache[id]) return cache[id];
  const s = SPEC[id](), f = k => s[k] ? bake(typeof s[k] === 'function' ? s[k](1) : s[k]) : null, f2 = k => s[k] ? [bake(s[k](1)), bake(s[k](-1))] : null;
  return cache[id] = { s, torso: f('torso'), head: f('head'), weapon: f('weapon'), off: f('off'), arm: f2('arm'), fore: f2('fore'), thigh: f2('thigh'), shin: f2('shin'), wings: f2('wings'), leg: s.leg && bake(s.leg), cape: s.cape && bake(s.cape.parts), tail: s.tail && bake(s.tail.parts), orbit: s.orbit && bake(s.orbit.parts) };
}

const pivot = (parent, x, y, z, o) => { const g = new THREE.Group(); g.position.set(x, y, z); if (o) g.add(o); parent.add(g); return g; };

export class Rig {
  constructor(id) {
    const b = baked(id), s = b.s, M = this.mats = makeMats();
    this.id = id; this.spec = s; this.root = new THREE.Group(); this.scale = s.s || 1;
    const hip = this.hipY = s.hip ?? .62, [sx, sy] = s.sh || [.27, .46], hx = s.hx || .11, al = s.al || .29, tl = s.tl || .3;
    this.body = pivot(this.root, 0, hip, 0, inst(b.torso, M));
    this.head = pivot(this.body, 0, s.headY ?? .56, 0, inst(b.head, M));
    const mk = (i, side) => { const a = pivot(this.body, side * sx, sy, 0, inst(b.arm[i], M)), e = pivot(a, 0, -al, 0, inst(b.fore[i], M)), h = pivot(e, 0, -.3, 0); return [a, e, h]; };
    [this.armR, this.elR, this.handR] = mk(0, -1); [this.armL, this.elL, this.handL] = mk(1, 1);
    if (b.weapon) this.handR.add(inst(b.weapon, M));
    if (b.off) this.handL.add(inst(b.off, M));
    if (b.thigh) { const lg = (i, side) => { const a = pivot(this.root, side * hx, hip - .02, 0, inst(b.thigh[i], M)), k = pivot(a, 0, -tl, 0, inst(b.shin[i], M)); return [a, k]; };[this.legR, this.knR] = lg(0, -1);[this.legL, this.knL] = lg(1, 1); }
    if (b.leg) this.legs = [.7, 1.57, 2.44, -.7, -1.57, -2.44].map((a, i) => { const y = pivot(this.root, Math.sin(a) * .3, hip - .06, Math.cos(a) * .3); y.rotation.y = a; const p = pivot(y, 0, 0, 0, inst(b.leg, M)); p.userData = { a, ph: (i % 2) * Math.PI + (i > 2 ? Math.PI : 0) }; return p; });
    if (b.cape) { const c = s.cape.at; this.cape = pivot(this.body, c[0], c[1], c[2], inst(b.cape, M)); }
    if (b.wings) { this.wingR = pivot(this.body, -.13, .48, -.17, inst(b.wings[1], M)); this.wingL = pivot(this.body, .13, .48, -.17, inst(b.wings[0], M)); this.wingSpread = 0; this.wingFlap = 0; }
    if (b.tail) { const c = s.tail.at; this.tails = Array.from({ length: s.tail.n }, (_, i) => { const t = pivot(this.body, c[0], c[1], c[2], inst(b.tail, M)); t.userData.k = i - (s.tail.n - 1) / 2; return t; }); }
    if (b.orbit) { this.orbit = Array.from({ length: s.orbit.n }, (_, i) => { const mats = s.orbit.tint ? { ...M, glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: s.orbit.tint[i] }) } : M; const g = inst(b.orbit, mats, false); this.root.add(g); return g; }); }
    this.root.scale.setScalar(this.scale);
    this.J = { tx: 0, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, arx: 0, ary: 0, arz: 0, elr: 0, wr: 0, alx: 0, aly: 0, alz: 0, ell: 0, wl: 0, lrx: 0, llx: 0, kr: 0, kl: 0, by: 0, spin: 0, rx: 0, rz: 0, cape: 0 };
    this.t = Math.random() * 9; this.run = 0; this.ph = 0; this.deadT = 0;
  }
  // st: {speed, act:{n,t,w,d}, stun, fall, air, dash, frozen, dead, win, sway}
  pose(dt, st = {}) {
    const J = this.J, R = this.spec.rest || {}; this.t += dt; const t = this.t;
    if (st.frozen) return;
    const sp = st.speed || 0; this.run += ((sp > .4 ? 1 : 0) - this.run) * Math.min(1, dt * 12); const run = this.run, big = this.spec.big;
    this.ph += dt * (big ? 9.5 : 12) * Math.min(1.5, sp / 5.5);
    const P = { tx: 0, ty: 0, tz: 0, hx: 0, hy: Math.sin(t * .7) * .12 * (1 - run), hz: 0, arx: 0, ary: 0, arz: 0, elr: 0, wr: 0, alx: 0, aly: 0, alz: 0, ell: 0, wl: 0, lrx: 0, llx: 0, kr: 0, kl: 0, by: 0, spin: 0, rx: 0, rz: 0, cape: 0 };
    for (const k in R) P[k] += R[k];
    const br = Math.sin(t * 2.1), sw = Math.sin(this.ph), am = big ? .55 : .8;
    P.by += br * .012 + run * Math.abs(Math.cos(this.ph)) * (big ? .05 : .075); P.arx += br * .04; P.alx -= br * .04; P.hx += br * .03;
    P.lrx = -sw * am * run; P.llx = sw * am * run; P.kr = Math.max(0, Math.sin(this.ph - 1.3)) * 1.25 * run; P.kl = Math.max(0, -Math.sin(this.ph - 1.3)) * 1.25 * run;
    P.arx += sw * .55 * run; P.alx -= sw * .55 * run; P.tx += .2 * run; P.ty += sw * .14 * run; P.tz += (big ? .1 : .04) * sw * run; P.hx -= .12 * run; P.cape = .1 + run * .75 + Math.sin(t * 6) * .07 * (run + .4);
    if (this.spec.kind === 'float') { P.by += Math.sin(t * 2.3) * .07; P.tx += run * .25; P.cape += .2; }
    if (this.wingR) { const wt = (st.air || st.fall) ? 1 : (st.act && (st.act.n === 'raise' || st.act.n === 'leap')) ? .55 : st.dash ? .4 : 0; this.wingSpread += (wt - this.wingSpread) * Math.min(1, dt * 7); this.wingFlap = this.wingSpread * (st.fall ? Math.sin(t * 22) * .3 : Math.sin(t * 15) * .38); }
    const a = st.act; let fast = 16;
    if (a && ACTS[a.n]) {
      const A = ACTS[a.n], k = a.w > 0 ? Math.min(1, a.t / a.w) : 1, s = a.t < a.w ? 0 : Math.min(1, (a.t - a.w) / Math.max(.01, a.d - a.w));
      const hit = Math.min(1, s / .28), rec = s < .5 ? 0 : (s - .5) / .5, sm = rec * rec * (3 - 2 * rec), alt = a.alt ? -1 : 1;
      for (const j in A) {
        const [w, h] = A[j]; let key = j;
        if (alt < 0 && a.n === 'punch') key = ({ arx: 'alx', alx: 'arx', elr: 'ell', ell: 'elr', arz: 'alz' })[j] || j;
        let val = (w * k * (1 - hit) + h * hit) * (1 - sm); if (alt < 0 && (j === 'ty' || j === 'arz')) val = -val;
        if (key === 'spin') P.spin = s > 0 ? h * Math.min(1, s * 1.35) : w * k; else P[key] = P[key] * (j[0] === 'a' || j[0] === 'e' ? sm : 1) + val;
      }
      fast = 30;
    }
    if (st.dash) { P.tx += .55; P.arx = .9; P.alx = .9; P.elr = -.3; P.ell = -.3; P.lrx = -.7; P.llx = .8; P.kr = .9; P.kl = .3; P.cape = 1.5; }
    if (st.air) { P.lrx = -.9; P.llx = -.4; P.kr = 1.3; P.kl = 1; P.cape = 1.4; }
    if (st.stun) { P.hz = Math.sin(t * 9) * .3; P.hx = .3; P.tx = .22; P.tz = Math.sin(t * 4.5) * .1; P.arx = P.alx = .1; P.elr = P.ell = -.2; }
    if (st.lift) { P.arx = P.alx = -2; P.arz = -.8; P.alz = .8; P.rz = Math.sin(t * 5) * .4; P.lrx = -.4; P.llx = .4; }
    if (st.fall) { P.arx = -2.6 + Math.sin(t * 22) * .5; P.alx = -2.6 - Math.sin(t * 22) * .5; P.arz = -.6; P.alz = .6; P.lrx = Math.sin(t * 19) * .8; P.llx = -Math.sin(t * 19) * .8; P.rx = -.7; P.cape = -1.5; fast = 20; }
    if (st.win) { const j = Math.abs(Math.sin(t * 5)); P.by += j * .32; P.arx = -2.9; P.elr = -.1; P.alx = -2.4 + j * .5; P.ell = -.4; P.wr = 0; P.hx = -.25; P.lrx = P.llx = 0; P.kr = P.kl = j * .3; }
    if (st.dead) { this.deadT += dt; P.rx = -1.5; P.arx = P.alx = -1.2; P.arz = -.9; P.alz = .9; P.by = -this.hipY * .55 * Math.min(1, this.deadT * 4); fast = 10; }
    const f = 1 - Math.exp(-dt * fast);
    for (const k in P) if (k === 'spin' && (P.spin === 0 || Math.abs(P.spin - J.spin) > 4)) J.spin = P.spin; else J[k] += (P[k] - J[k]) * f;
    this.apply(st);
  }
  apply(st) {
    const J = this.J, t = this.t;
    this.root.rotation.set(J.rx, (st.face ?? 0) + J.spin, J.rz, 'YXZ');
    this.body.position.y = this.hipY + J.by; this.body.rotation.set(J.tx, J.ty, J.tz); this.head.rotation.set(J.hx - J.tx * .7, J.hy - J.ty * .6, J.hz);
    this.armR.rotation.set(J.arx, J.ary, J.arz); this.elR.rotation.x = J.elr; this.handR.rotation.x = J.wr;
    this.armL.rotation.set(J.alx, J.aly, J.alz); this.elL.rotation.x = J.ell; this.handL.rotation.x = J.wl;
    if (this.legR) { this.legR.rotation.x = J.lrx; this.legL.rotation.x = J.llx; this.knR.rotation.x = J.kr; this.knL.rotation.x = J.kl; this.legR.position.y = this.legL.position.y = this.hipY - .02 + J.by * .6; }
    if (this.legs) for (const p of this.legs) { const w = this.ph * 1.2 + p.userData.ph; p.rotation.x = -Math.max(0, Math.sin(w)) * .42 * this.run; p.rotation.y = Math.cos(w) * .3 * this.run; if (st.fall) p.rotation.x = Math.sin(t * 20 + p.userData.ph) * .5; }
    if (this.cape) this.cape.rotation.x = J.cape * .75;
    if (this.wingR) { const w = this.wingSpread || 0, fl = this.wingFlap || 0, fold = 1 - w; this.wingR.rotation.set(0, -.35 * fold, .6 * fold - fl); this.wingL.rotation.set(0, .35 * fold, -.6 * fold + fl); }
    if (this.tails) for (const p of this.tails) p.rotation.set(-.15 + J.cape * -.12 + Math.sin(t * 3 + p.userData.k) * .1, p.userData.k * .55 + Math.sin(t * 2.6 + p.userData.k * 2) * .18, 0);
    if (this.orbit) { const o = this.spec.orbit; this.orbit.forEach((g, i) => { const a = t * o.sp + i / o.n * 6.283; g.position.set(Math.sin(a) * o.r, o.y + Math.sin(t * 2 + i * 2) * .1, Math.cos(a) * o.r); g.rotation.y = a; }); }
  }
  tint(color, k) { this.mats.toon.emissive.set(color); this.mats.toon.emissiveIntensity = k; }
  fade(a) { const M = this.mats; for (const m of [M.toon, M.glow, M.line]) { if (m.transparent !== a < 1) { m.transparent = a < 1; m.needsUpdate = true; } m.opacity = a; } this.root.visible = a > .01; }
  dispose() { for (const m of Object.values(this.mats)) m.dispose(); this.root.removeFromParent(); }
}

// Позы действий: сустав: [замах, удар]
const ACTS = {
  slash: { ty: [1.05, -1.05], arx: [-1.7, -1.2], arz: [-1.2, .7], elr: [-.7, -.1], wr: [-.2, 1.3], tx: [0, .25], lrx: [.2, -.5], llx: [-.3, .5], alx: [-.4, .7] },
  thrust: { ty: [.7, -.6], arx: [.6, -1.6], elr: [-1.6, 0], wr: [1, 1.5], tx: [-.05, .3], alx: [-.8, .4], lrx: [.3, -.6], llx: [-.3, .5] },
  shoot: { ty: [.5, -.3], arx: [-1, -1.55], elr: [-1.3, 0], wr: [1.4, 1.5], alx: [-.8, -.2], ell: [-.8, -.4], tx: [-.1, .12] },
  punch: { ty: [.9, -.9], arx: [.5, -1.6], elr: [-1.9, 0], alx: [-.9, .2], ell: [-1.6, -1.7], tx: [0, .3], lrx: [.3, -.6], llx: [-.4, .5] },
  throw: { ty: [.8, -.7], arx: [-2.9, -1], arz: [-.3, .2], elr: [-1.2, -.1], wr: [0, 1.1], alx: [-1, .4], tx: [-.25, .4], lrx: [.3, -.5], llx: [-.3, .4] },
  cast: { arx: [-.6, -1.7], alx: [-.6, -1.7], arz: [-.7, .1], alz: [.7, -.1], elr: [-1.6, 0], ell: [-1.6, 0], tx: [-.2, .25], wr: [.5, .4], by: [-.05, .04] },
  slam: { arx: [-3, -.7], alx: [-3, -.7], arz: [-.2, .1], alz: [.2, -.1], elr: [-.5, 0], ell: [-.5, 0], tx: [-.35, .8], wr: [0, .9], by: [.12, -.14], hx: [-.3, .2], kr: [0, .4], kl: [0, .4] },
  raise: { arx: [-.3, -2.8], alx: [-.3, -2.8], arz: [-.5, -.45], alz: [.5, .45], elr: [-1.4, -.15], ell: [-1.4, -.15], tx: [.25, -.18], by: [-.12, .1], hx: [.2, -.3] },
  spin: { spin: [-.6, 12.566], arz: [-.6, -1.5], alz: [.6, 1.5], arx: [0, 0], alx: [0, 0], elr: [-1, 0], ell: [-1, 0], wr: [0, 1.57], by: [-.08, .06] },
  bow: { ty: [-1.1, -1.05], alx: [-1.55, -1.55], alz: [.9, .9], ell: [0, 0], wl: [0, 0], arx: [-1.5, -1.3], arz: [.6, -1.1], elr: [-1.9, -.7], hy: [.9, .9] },
  leap: { tx: [.5, -.1], arx: [.8, -2.2], alx: [.8, -2.2], arz: [-.3, -.5], alz: [.3, .5], elr: [-.4, -.4], ell: [-.4, -.4], by: [-.18, .05], kr: [.9, .4], kl: [.9, .4], lrx: [-.6, -.3], llx: [-.6, -.3] },
  chan: { arx: [-1.6, -2.4], alx: [-1.6, -2.4], arz: [-.4, -.6], alz: [.4, .6], elr: [-.5, -.3], ell: [-.5, -.3], hx: [-.2, -.35], tx: [0, -.12], by: [.05, .1] },
  aimhold: { arx: [-1.3, -1.45], elr: [-.3, 0], wr: [1.3, 1.45], alx: [-1, -1.1], ell: [-.5, -.4], alz: [-.2, -.3], tx: [.1, .05] },
};

// ---------- снаряды, реквизит ----------
const PSPEC = {
  spark: c => [S(.16, '#ffffff', 0, 0, 0, { g: 2, d: 0, s: [.7, .7, 1.8] }), S(.24, c, 0, 0, -.12, { g: 1.6, d: 0, s: [.7, .7, 1.9] })],
  orb: c => [S(.17, '#ffffff', 0, 0, 0, { g: 1.8 }), S(.24, c, 0, 0, -.1, { g: 1.4, s: [.9, .9, 1.3] })],
  big: c => [S(.42, c, 0, 0, 0, { g: 1.3 }), T(.62, .04, '#ffffff', 0, 0, 0, { g: 1.4, r: [.7, 0, 0] }), T(.62, .04, c, 0, 0, 0, { g: 1.8, r: [-.7, .5, 0] })],
  shard: c => [S(.2, c, 0, 0, 0, { g: 1.4, d: 0, s: [.6, .6, 2.1] }), S(.1, '#ffffff', 0, 0, .1, { g: 1.7, d: 0, s: [.6, .6, 2] })],
  arrow: c => [C(.025, .025, .9, 5, '#8a5a34', 0, 0, -.1, { r: [1.57, 0, 0] }), K(.08, .24, 4, c, 0, 0, .45, { r: [1.57, 0, 0], g: 1.7 }), B(.16, .02, .2, '#f4f0dc', 0, 0, -.5), B(.02, .16, .2, '#f4f0dc', 0, 0, -.5)],
  bigarrow: c => [K(.2, .7, 4, '#ffffff', 0, 0, .5, { r: [1.57, 0, 0], g: 1.8 }), C(.06, .06, 1.5, 5, c, 0, 0, -.4, { r: [1.57, 0, 0], g: 1.6 }), T(.34, .035, c, 0, 0, .1, { g: 1.6 }), T(.26, .03, '#ffffff', 0, 0, -.4, { g: 1.3 })],
  glaive: c => [T(.34, .06, '#e8e4f5', 0, 0, 0, { r: [1.57, 0, 0], arc: 2.3, n: 9 }), T(.34, .06, c, 0, 0, 0, { r: [1.57, 0, 3.14], arc: 2.3, n: 9, g: 1.6 }), S(.09, c, 0, 0, 0, { g: 2 })],
  dagger: c => [K(.09, .5, 4, '#e8e4f5', 0, 0, .2, { r: [1.57, 0, 0], s: [1, 1, .4] }), B(.2, .04, .05, c, 0, 0, -.06, { g: 1.6 }), C(.03, .03, .18, 5, '#33264f', 0, 0, -.16, { r: [1.57, 0, 0] })],
  hook: c => [T(.3, .07, '#aab6ca', 0, 0, .1, { r: [1.57, 0, 1.57], arc: 3.14, n: 9 }), B(.09, .09, .6, '#8f9bb0', 0, 0, -.02), K(.11, .24, 4, '#c9d3e4', -.3, 0, .06, { r: [-1.57, 0, 0] }), K(.11, .24, 4, '#c9d3e4', .3, 0, .06, { r: [-1.57, 0, 0] }), T(.09, .03, '#aab6ca', 0, 0, -.38, { r: [1.57, 0, 0], n: 8 })],
  rocket: c => [C(.12, .12, .46, 8, '#d8d2c4', 0, 0, 0, { r: [1.57, 0, 0] }), K(.12, .24, 8, c, 0, 0, .34, { r: [1.57, 0, 0] }), B(.4, .03, .16, c, 0, 0, -.2), B(.03, .4, .16, c, 0, 0, -.2), C(.08, .1, .06, 8, '#ffcf4d', 0, 0, -.26, { r: [1.57, 0, 0], g: 2 })],
  bomb: c => [S(.22, '#33313c', 0, 0, 0), C(.06, .06, .08, 6, '#e6c35a', 0, .22, 0), S(.07, '#ffcf4d', 0, .31, 0, { g: 2 })],
  pellet: c => [S(.1, c, 0, 0, 0, { g: 2, d: 0, s: [.8, .8, 1.6] })],
  crescent: c => [T(.75, .1, c, 0, 0, -.6, { r: [1.57, 0, .52], arc: 2.1, n: 12, g: 1.7 }), T(.7, .05, '#ffffff', 0, .04, -.56, { r: [1.57, 0, .52], arc: 2.1, n: 12, g: 1.7 })],
  bola: c => [S(.16, c, .3, 0, 0, { g: 1.7 }), S(.16, c, -.3, 0, 0, { g: 1.7 }), C(.025, .025, .6, 5, '#ffe27a', 0, 0, 0, { r: [0, 0, 1.57], g: 1.5 })],
  rockwave: c => [K(.42, .9, 5, '#6f7480', 0, .1, 0, { r: [.35, 0, 0] }), K(.28, .7, 4, '#848a96', -.42, 0, -.15, { r: [.3, 0, .3] }), K(.28, .7, 4, '#5a5e6b', .42, 0, -.15, { r: [.3, 0, -.3] }), S(.16, c, 0, -.1, .3, { g: 1.8, d: 0 })],
  icewave: c => [K(.3, 1.1, 4, c, 0, .1, .1, { g: 1.15, r: [.3, 0, 0] }), K(.24, .8, 4, '#dff8ff', -.4, 0, -.1, { g: 1.1, r: [.3, 0, .3] }), K(.24, .8, 4, '#dff8ff', .4, 0, -.1, { g: 1.1, r: [.3, 0, -.3] })],
  gust: c => [T(.45, .05, '#ffffff', 0, 0, .1, { g: 1.3 }), T(.34, .05, c, 0, 0, .35, { g: 1.5 }), T(.55, .04, c, 0, 0, -.25, { g: 1.2 })],
  skel: c => [S(.17, '#e9e2ca', 0, .52, 0), S(.035, c, -.06, .53, .15, { g: 2 }), S(.035, c, .06, .53, .15, { g: 2 }), C(.12, .08, .3, 6, '#d9d2ba', 0, .2, 0), B(.05, .3, .05, '#d9d2ba', -.08, -.1, .1, { r: [-.4, 0, 0] }), B(.05, .3, .05, '#d9d2ba', .08, -.1, -.08, { r: [.4, 0, 0] }), B(.05, .05, .32, '#d9d2ba', -.17, .28, .14), B(.05, .04, .5, '#8f9bb0', -.17, .34, .44), B(.26, .3, .04, '#39414f', .17, .22, .16)],
  hand: c => [C(.07, .09, .5, 6, '#d9d2ba', 0, .2, 0), S(.13, '#e9e2ca', 0, .52, 0, { d: 0 }), ...[-1.5, -.5, .5, 1.5].flatMap(i => [C(.03, .035, .26, 5, '#e9e2ca', i * .07, .7, .03, { r: [.25, 0, -i * .16] }), C(.018, .03, .2, 5, '#d9d2ba', i * .1, .88, .13, { r: [.9, 0, -i * .16] })]), S(.06, c, 0, .52, .1, { g: 1.8, d: 0 })],
  meteor: c => [S(.55, '#3c3350', 0, 0, 0, { d: 1 }), S(.46, c, 0, -.12, 0, { g: 1.8 }), S(.2, '#ffffff', .2, -.3, .2, { g: 1.6 })],
  spear: c => [C(.03, .03, .85, 5, '#8a5a34', 0, 0, -.15, { r: [1.57, 0, 0] }), K(.08, .34, 5, c, 0, 0, .42, { r: [1.57, 0, 0], g: 1.7 }), S(.05, '#ffffff', 0, 0, .3, { g: 1.8, d: 0 }),
    K(.07, .22, 4, '#f7fcff', .07, -.06, -.5, { r: [1.9, .4, 0] }), K(.07, .22, 4, '#f7fcff', -.07, .06, -.5, { r: [-1.9, -.4, 0] })],
};
const pc = {}, pm = { toon: toon(), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), line: outlineMat(.02) }; pm.line.userData.shared = 1;
export function projMesh(look, color) { const k = look + color; pc[k] ??= bake((PSPEC[look] || PSPEC.orb)(color)); return inst(pc[k], pm); }

const PROPS = {
  tree: a => [C(.09, .14, .7, 6, '#7a5232', 0, .35, 0), K(.62, .8, 7, a[0], 0, .95, 0), K(.48, .7, 7, a[1], 0, 1.4, 0), K(.32, .6, 7, a[0], 0, 1.82, 0)],
  rock: a => [S(.5, a[2], 0, .25, 0, { d: 0, s: [1, .9, 1] }), S(.3, a[3], .34, .15, .2, { d: 0 }), S(.2, a[0], -.05, .62, 0, { s: [1.3, .4, 1.2] })],
  oak: a => [C(.1, .17, .8, 6, '#7a5232', 0, .4, 0), C(.05, .08, .55, 5, '#7a5232', .22, .85, .04, { r: [0, 0, -.7] }),
    S(.5, a[0], 0, 1.08, 0, { d: 1, s: [1.15, .82, 1.15] }), S(.38, a[1], -.38, .9, .12, { d: 1 }), S(.36, a[1], .36, .94, -.1, { d: 1 }),
    ...[[-.25, 1.22, .3], [.2, 1.32, .16], [.02, .98, .48]].map(([x, y, z]) => S(.055, a[4], x, y, z, { d: 0 }))],
  bush: a => [S(.36, a[0], 0, .28, 0, { d: 1, s: [1.3, .72, 1.3] }), S(.27, a[1], -.3, .22, .1, { d: 1 }), S(.25, a[1], .29, .2, -.06, { d: 1 }),
    ...[[-.2, .46, .22], [.15, .5, .05], [.3, .38, -.18], [-.35, .35, -.1]].map(([x, y, z]) => S(.05, a[4], x, y, z, { d: 0 }))],
  dead: a => [C(.05, .15, 1.15, 6, a[2], 0, .57, 0, { r: [.1, 0, .16] }), C(.025, .05, .75, 5, a[2], .24, .98, .04, { r: [0, 0, -1.05] }),
    C(.02, .045, .65, 5, a[3], -.22, 1.08, -.04, { r: [.35, 0, .95] }), C(.015, .035, .5, 5, a[3], .02, 1.28, .08, { r: [-.25, 0, -.45] }), K(.04, .26, 4, a[3], -.38, 1.18, .02, { r: [0, 0, 1.25] })],
  shroom: a => [C(.06, .09, .3, 6, '#eadfc6', -.14, .15, 0), K(.24, .2, 7, a[0], -.14, .36, 0),
    C(.045, .07, .22, 6, '#eadfc6', .15, .11, .08), K(.17, .16, 7, a[4], .15, .27, .08),
    C(.04, .06, .16, 5, '#eadfc6', .02, .08, -.16), K(.13, .13, 7, a[1], .02, .2, -.16), S(.07, a[4], -.2, .42, .08, { d: 0 })],
  crystal: a => [S(.34, a[2], 0, .1, 0, { d: 0, s: [1.3, .6, 1.3] }), ...[[0, .7, 0, 0, .2, 1.3], [-.26, .45, .1, .5, .14, .9], [.26, .42, -.08, -.5, .14, .85]].map(([x, y, z, r, w, h]) => C(.0, w, h * .4, 5, a[4], x - Math.sin(r) * h * .35, y + h * .32, z, { g: 1.15, r: [0, 0, r] })), ...[[0, .55, 0, 0, .2, .9], [-.2, .35, .1, .5, .14, .6], [.2, .32, -.08, -.5, .14, .55]].map(([x, y, z, r, w, h]) => C(w, w * .8, h, 5, a[4], x, y, z, { g: 1, r: [0, 0, r] }))],
};
export function propMesh(kind, pal) { const k = 'p' + kind + pal[0]; pc[k] ??= bake(PROPS[kind](pal)); return inst(pc[k], pm); }
export const heroIds = Object.keys(SPEC);
