/** Геометрия отрезков. */
import { hyp, cl } from './math.js';

export function segNear(x, z, w) {
  const dx = w.x2 - w.x1,
    dz = w.z2 - w.z1,
    k = cl(((x - w.x1) * dx + (z - w.z1) * dz) / (dx * dx + dz * dz), 0, 1),
    cx = w.x1 + dx * k,
    cz = w.z1 + dz * k;
  return { x: cx, z: cz, d: hyp(x - cx, z - cz) };
}
export function segCross(ax, az, bx, bz, w) {
  const c = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  return (
    c(ax, az, bx, bz, w.x1, w.z1) * c(ax, az, bx, bz, w.x2, w.z2) < 0 &&
    c(w.x1, w.z1, w.x2, w.z2, ax, az) * c(w.x1, w.z1, w.x2, w.z2, bx, bz) < 0
  );
}
