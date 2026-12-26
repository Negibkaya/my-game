import * as THREE from 'three';
import { toon, outlineMat, bake, inst } from '../models/kit/model-kit.js';
import { col } from '../fx/primitives.js';

export const R = Math.random;
export const PI = Math.PI;
export const TAU = PI * 2;
export const range = n => Array.from({ length: n }, (_, i) => i);
export const V = () => new THREE.Vector3();
export const ringG = new THREE.RingGeometry(0.64, 0.74, 48).rotateX(-PI / 2);
export const ringT = new THREE.RingGeometry(0.62, 0.8, 48).rotateX(-PI / 2);
export const dome = new THREE.IcosahedronGeometry(1, 4);
export const quad = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
export const arrow = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 1.55);
  s.lineTo(0.26, 1.1);
  s.lineTo(0, 1.2);
  s.lineTo(-0.26, 1.1);
  return new THREE.ShapeGeometry(s).rotateX(PI / 2);
})();
export const pm = {
  toon: toon(),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  line: outlineMat(0.018),
};
export const cache = {};
export const model = (key, parts) => inst((cache[key] ??= bake(parts())), pm);
export const additive = (c, k = 1.5, o = 1) =>
  new THREE.MeshBasicMaterial({
    color: col(c, Math.min(1.2, k)),
    transparent: true,
    opacity: o,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
// ---------- ауры: постоянная «живая» деталь каждого героя ----------
export const pa = V();
export const pb = V();
