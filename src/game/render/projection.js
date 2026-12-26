import * as THREE from 'three';
import { cam, W, H } from './stage.js';
import { input } from '../context.js';

export const ray = new THREE.Raycaster();
export const ndc = new THREE.Vector2();
export const gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
export const hitP = new THREE.Vector3();
export const pv = new THREE.Vector3();
export const proj = (x, y, z) => {
  pv.set(x, y, z).project(cam);
  return { x: ((pv.x + 1) * W) / 2, y: ((1 - pv.y) * H) / 2 };
};
export const aim = () => {
  ndc.set((input.mouse.x / W) * 2 - 1, 1 - (input.mouse.y / H) * 2);
  ray.setFromCamera(ndc, cam);
  return ray.ray.intersectPlane(gp, hitP) || hitP;
};
