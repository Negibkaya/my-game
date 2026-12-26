/** Общие детали моделей героев. */
import { cap, boot, LR, spike, PI, ball, torus, feather } from '../kit/hero-kit.js';

export const legs = (pants, shoe, trim, o = {}) => ({
  thigh: () => [cap(pants, [0, 0, 0], [0, -(o.tl || 0.19), 0], 0.1, 0.085)],
  shin: () => [cap(pants, [0, 0, 0], [0, -0.12, 0], 0.085, 0.08), ...boot(shoe, trim, o)],
});
export const ears = (skin, inner, y, x1, y1) =>
  LR.flatMap(s => [
    spike(skin, [s * 0.25, y, -0.02], [s * x1, y1, -0.1], 0.105, { flatten: 0.42 }),
    spike(inner, [s * 0.28, y + 0.012, 0.015], [s * (x1 - 0.1), y1 - 0.035, -0.045], 0.058, { flatten: 0.25 }),
  ]);
export const pad = (c, trim, s, k = 1) => [
  ball(c, [-s * 0.04 * k, 0.035, 0], [0.145 * k, 0.105 * k, 0.145 * k], { m: 0.5 }),
  torus(trim, 0.128 * k, 0.022, [-s * 0.045 * k, 0.005, 0], { r: [PI / 2, -s * 0.3, 0], m: 1 }),
];
export const leafR = (c, a, R, y, len, tilt, w = 0.55) =>
  feather(c, len, len * w, { p: [Math.sin(a) * R, y, Math.cos(a) * R], r: [-tilt, a, 0], th: 0.02 });
