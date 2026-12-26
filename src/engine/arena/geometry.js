import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function hexGeo(profile) {
  const g = new THREE.LatheGeometry(
    profile.map(p => new THREE.Vector2(...p)),
    6,
  ).toNonIndexed();
  g.computeVertexNormals();
  return g;
}
// скальное основание: многогранник с неровными боками, чтобы из-под травы не торчали гексы
export function rockGeo(profile) {
  const g = new THREE.LatheGeometry(
    profile.map(p => new THREE.Vector2(...p)),
    11,
  ).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.round(Math.atan2(z, x) * 100) / 100,
      k = 1 + Math.sin(a * 3 + y * 5) * 0.09 + Math.sin(a * 5 - y * 3) * 0.06;
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}
// декоративная геометрия земли: краска вершин градиентом по локальной высоте, затем поворот/масштаб/сдвиг
export function decorPart(g, c1, c2, x = 0, y = 0, z = 0, o = {}) {
  if (g.index) g = g.toNonIndexed();
  g.computeBoundingBox();
  const p = g.attributes.position,
    y0 = g.boundingBox.min.y,
    dy = g.boundingBox.max.y - y0 || 1,
    a = new THREE.Color(c1),
    b = new THREE.Color(c2),
    arr = new Float32Array(p.count * 3),
    cc = new THREE.Color(),
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    cc.copy(a).lerp(b, Math.min(1, Math.max(0, (v.y - y0) / dy)));
    arr.set([cc.r, cc.g, cc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (o.s) g.scale(o.s[0], o.s[1], o.s[2]);
  if (o.r) {
    g.rotateX(o.r[0] || 0);
    g.rotateY(o.r[1] || 0);
    g.rotateZ(o.r[2] || 0);
  }
  g.translate(x, y, z);
  return g;
}
export function grassGeo(th) {
  // пучок травинок: градиент от тёмного низа к светлой вершине
  const lo = new THREE.Color(th.tuft).multiplyScalar(0.75),
    hi = new THREE.Color(th.tuft).lerp(new THREE.Color('#ffffff'), 0.5);
  return mergeGeometries(
    [
      [0, 0, 0.38, 0.06, 0],
      [0.09, 0.02, 0.33, 0.14, -0.4],
      [-0.08, 0.05, 0.3, -0.1, 0.44],
      [0.03, -0.09, 0.28, 0.5, 0.1],
      [-0.05, -0.07, 0.34, 0.36, -0.3],
      [0.08, -0.06, 0.25, -0.3, -0.52],
      [-0.1, -0.02, 0.27, 0.05, 0.55],
      [0.05, 0.09, 0.31, -0.35, -0.15],
    ].map(([x, z, h, rx, rz]) => decorPart(new THREE.ConeGeometry(0.04, h, 4), lo, hi, x, h * 0.4, z, { r: [rx, 0, rz] })),
  );
}
export function pebbleGeo(th) {
  return mergeGeometries(
    [
      [0.15, 0, 0, 0, th.pal[2]],
      [0.09, 0.18, 0.13, 1.2, th.pal[3]],
      [0.06, -0.14, -0.07, 2.4, th.pal[2]],
    ].map(([r, x, z, a, c]) => decorPart(new THREE.IcosahedronGeometry(r, 0), c, c, x, r * 0.32, z, { s: [1, 0.55, 1], r: [0, a, 0] })),
  );
}
export function bloomGeo(th) {
  // цветочки/снежные кристаллы/уголёчки — по палитре темы
  const stem = new THREE.Color(th.tuft).multiplyScalar(0.6),
    parts = [];
  [
    [-0.08, 0.03, 0.22, 0],
    [0.05, -0.05, 0.27, 1],
    [0.13, 0.07, 0.19, 2],
  ].forEach(([x, z, h, i]) => {
    parts.push(decorPart(new THREE.ConeGeometry(0.013, h, 4), stem, stem, x * 0.55, h * 0.42, z * 0.55, { r: [z * 2.2, 0, -x * 2.2] }));
    parts.push(decorPart(new THREE.IcosahedronGeometry(0.048, 0), th.bloom[i], th.bloom[i], x, h + 0.02, z));
  });
  return mergeGeometries(parts);
}
export let crackTex;
export function getCrackTex() {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  g.lineCap = 'round';
  for (const [w, a] of [
    [9, 0.35],
    [4, 1],
  ]) {
    g.lineWidth = w;
    g.strokeStyle = `rgba(255,255,255,${a})`;
    for (let i = 0; i < 6; i++) {
      let an = i * 1.05 + 0.3,
        x = 4 * Math.cos(an),
        y = 4 * Math.sin(an);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 1; k < 5; k++) {
        an += Math.sin(i * 7.3 + k * 4.1) * 0.55;
        x += Math.cos(an) * 13;
        y += Math.sin(an) * 13;
        g.lineTo(x, y);
        if (k === 2) {
          g.lineTo(x + Math.cos(an + 1) * 12, y + Math.sin(an + 1) * 12);
          g.moveTo(x, y);
        }
      }
      g.stroke();
    }
  }
  return (crackTex = new THREE.CanvasTexture(c));
}
