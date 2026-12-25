// Общие детали стиля героев: гранёный low-poly, крупные чиби-головы, толстые кулаки и ботинки.
import * as THREE from 'three';
import { part, lathe as lathe0, cap as cap0, spike as spike0, torus as torus0, rbox as rbox0, plate, feather, crystal, rock, gem, tube as tube0, cyl as cyl0, hash } from './modelkit.js';

export { plate, feather, crystal, rock, gem, hash };
export const PI = Math.PI;
export const range = n => Array.from({ length: n }, (_, i) => i);
export const LR = [-1, 1];
export const GOLD = '#f6c04a', DGOLD = '#b8772a', DARK = '#1d1732', STEEL = '#c6d2e6', WOOD = '#7a4a2c';
export const gold = { m: 1, c2: DGOLD };

// все формы — с плоскими гранями
export const ball = (c, p, r, o = {}) => {
  const max = typeof r === 'number' ? r : Math.max(...r);
  return part(new THREE.IcosahedronGeometry(1, o.d ?? (max > .13 ? 2 : max > .045 ? 1 : 0)), c, { ...o, p, s: r, flat: true });
};
export const lathe = (c, pr, o = {}) => lathe0(c, pr, { seg: o.pleat ? undefined : 10, ...o, flat: true });
export const cap = (c, a, b, r1, r2 = r1, o = {}) => cap0(c, a, b, r1, r2, { seg: 7, ...o, flat: true });
export const cyl = (c, a, b, r1, r2 = r1, o = {}) => cyl0(c, a, b, r1, r2, { seg: 8, ...o, flat: true });
export const spike = (c, a, b, r, o = {}) => spike0(c, a, b, r, { seg: 6, ...o, flat: true });
export const torus = (c, R, r, p, o = {}) => torus0(c, R, r, p, { tseg: 5, seg: 14, ...o, flat: true });
export const tube = (c, pts, r1, r2 = r1, o = {}) => tube0(c, pts, r1, r2, { seg: 6, n: 12, ...o, flat: true });
export const rbox = (c, w, h, d, p, o = {}) => rbox0(c, w, h, d, p, { ...o, flat: true });
export const hoop = (c, y, R, r, o = {}) => torus(c, R, r, [o.x || 0, y, o.z || 0], { r: [PI / 2, 0, 0], ...o });

// ---------- лица ----------
// тёмный провал лица под капюшоном/чёлкой
export const voidFace = (c = '#1b1530', y = .21) => ball(c, [0, y, .15], [.235, .215, .165], { d: 2 });
// светящиеся раскосые глаза (координаты группы глаз)
export const glowEyes = (c, { z = .322, dx = .09, w = .05, h = .062, tilt = .28, core = '#ffffff' } = {}) => LR.flatMap(s => [
  ball(c, [s * dx, 0, z], [w, h, .022], { g: 1.5, r: [0, s * .25, s * tilt], d: 1 }),
  ball(core, [s * dx - .008, .014, z + .022], [w * .38, h * .4, .008], { g: 1.9, r: [0, s * .25, 0] }),
]);
// большие «мультяшные» глаза: чёрные с цветным бликом
export const beadEyes = (iris, { z = .29, dx = .12, w = .072, h = .092 } = {}) => LR.flatMap(s => [
  ball(DARK, [s * dx, 0, z], [w, h, .035], { r: [0, s * .34, 0], d: 1 }),
  ball(iris, [s * dx - .006, -.004, z + .034], [w * .5, h * .56, .012], { g: 1.4, r: [0, s * .34, 0], d: 1 }),
  ball('#ffffff', [s * dx - .025, .028, z + .048], .017, { g: 1.8 }),
]);

// кромка проёма: сверху острая, к подбородку сужается
export const faceRim = (c, r = .036, y = 0, c2 = c) => LR.map(s => tube(c, [[0, .485 + y, .245], [s * .12, .43 + y, .275], [s * .215, .31 + y, .275], [s * .225, .17 + y, .27], [s * .155, .055 + y, .268], [0, .01 + y, .262]], r, r * .8, { n: 16, seg: 6, c2 }));
// капюшон: объём позади лица + окантовка вокруг проёма + острый мысок
export const hood = (c, rim, { c2 = c, peak = true, y = .235 } = {}) => [
  ball(c, [0, y, -.035], [.335, .325, .305], { c2, d: 2 }),
  faceRim(rim, .04),
  peak && spike(c, [0, y + .2, -.04], [0, y + .43, -.22], .17, { seg: 7 }),
];

// ---------- конечности ----------
// кулак: крупный брусок с пальцами и большим пальцем
export function fist(c, y, s = 1, k = 1) {
  return [
    rbox(c, .13 * k, .12 * k, .13 * k, [0, y, .005], { round: .04 * k }),
    ...range(3).map(i => rbox(c, .036 * k, .06 * k, .05 * k, [(i - 1) * .042 * k, y - .045 * k, .065 * k], { round: .012 })),
    ball(c, [s * .062 * k, y + .005, .045 * k], [.032 * k, .045 * k, .038 * k]),
  ];
}
export const armSeg = (c, len, r = .08) => [cap(c, [0, 0, 0], [0, -len, 0], r, r * .88)];
// манжета/наруч у кисти
export const bracer = (c, trim, len, r = .095) => [
  lathe(c, [[r * .82, -len + .03], [r * 1.08, -len * .45], [r * .9, -len * .3]]),
  hoop(trim, -len + .055, r * .93, .022, { m: 1 }),
  hoop(trim, -len * .4, r * 1.04, .018, { m: 1 }),
];
export const boot = (c, trim, { w = .09, sole = DARK } = {}) => [
  lathe(c, [[w * .9, -.29], [w * .95, -.2], [w * 1.12, -.1]]),
  hoop(trim, -.11, w * 1.08, .022, { m: 1 }),
  rbox(c, w * 2, .1, .27, [0, -.262, .045], { round: .045 }),
  rbox(sole, w * 2.08, .03, .285, [0, -.308, .045], { round: .012 }),
];
// полы одежды с рваным низом из клиньев
export const skirt = (c, y0, y1, r0, r1, n, { c2 = c, from = 0, arc = PI * 2, len = .14 } = {}) => range(n).map(i => {
  const a = from + (i + .5) / n * arc, w = arc * r1 / n * .72;
  return plate(i % 2 ? c2 : c, [[-w * .55, y0 - y1], [w * .55, y0 - y1], [w, 0], [0, -len], [-w, 0]], .022, { p: [Math.sin(a) * r1, y1, Math.cos(a) * r1], r: [-Math.atan2(r1 - r0, y0 - y1), a, 0], bevel: .006 });
});
// сегмент плаща: широкие клинья, растёт вниз
export function capeSeg(c, c2, w0, w1, len, o = {}) {
  return range(4).map(i => {
    const k = (i + .5) / 4 - .5, x0 = k * w0, x1 = k * w1, z = k * k * w0 * .4;
    const a = w0 / 8 * 1.15, b = w1 / 8 * 1.2, tip = o.jag ? len + .1 + hash(i + 3) * .08 : len + .02;
    return plate(i % 2 ? c2 : c, [[x0 - a, .02], [x0 + a, .02], [x1 + b, -len + .02], [x1, -tip], [x1 - b, -len + .02]], .022, { p: [0, 0, z], bevel: .007 });
  });
}
