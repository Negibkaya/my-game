import * as THREE from 'three';
import { toon, outlineMat } from './kit/model-kit.js';

export const PI = Math.PI;
export const range = n => Array.from({ length: n }, (_, i) => i);
export const LR = [-1, 1];
export const pc = {};
export const pm = {
  toon: toon(),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  line: outlineMat(0.018),
};
pm.line.userData.shared = pm.toon.userData.shared = pm.glow.userData.shared = 1;
