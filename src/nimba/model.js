// Модель Нимба в стиле после редизайна героев (heroKit): игрушечная фигурка, а не маленькая взрослая странница.
// Крупная голова в капюшоне, тёмное лицо-маска с большими светящимися глазами (выражения — эмоциями Ликов),
// толстый шарф, знак на груди, крупные кремовые кулаки-варежки, грубые ботинки, разорванный ореол.
// Смотрит в +Z, правая рука — на стороне -X. Формы — из heroKit, как у остальных героев.
import { ball, lathe, cyl, cap, rbox, plate, spike, torus, voidFace, hood, fist, armSeg, bracer } from '../heroKit.js';
import { bake as bakeGeo } from '../modelkit.js';

export const PAL = { hood: '#7a55c2', hood2: '#5d3f9e', scarf: '#4c2f9e', coat: '#4d3a8c', coat2: '#66479f', dark: '#2a2250', void: '#150f2b', cream: '#efe0d8', glow: '#cf93ff', neon: '#a760ff' };
const P = PAL, PI = Math.PI, LR = [-1, 1];
// гранёный блок
const box = (c, w, h, d, p, o = {}) => rbox(c, w, h, d, p, { round: Math.min(w, h, d) * .16, ...o });
// гранёное тело вращения
const facet = (c, prof, o = {}) => lathe(c, prof, o);

function head() {
  return [
    // тёмное лицо-маска и капюшон с окантовкой проёма (heroKit, как у остальных)
    voidFace(P.void),
    ...hood(P.hood, '#b48cff', { c2: P.hood2 }),
    // боковые поля капюшона и рога-шипы по бокам
    ...LR.flatMap(s => [
      box(P.hood2, .11, .28, .2, [s * .315, .15, -.03], { r: [0, 0, s * .14] }),
      spike(P.hood, [s * .2, .44, -.03], [s * .34, .56, -.09], .115, { flatten: .6, seg: 4 }),
    ]),
    // маленький ромб-знак на лбу
    box(P.neon, .07, .07, .03, [0, .465, .17], { r: [0, 0, PI / 4], g: 1.3 }),
  ];
}
// выражения лица: крупные светящиеся глаза на маске, наборы переключаются на лету (rig.face)
const eye = (x, y, w, h, rz = 0, c = P.glow) => ball(c, [x, y, .3], [w, h, .02], { g: 1.6, r: [0, 0, rz] });
const eyeCore = (x, y, w, h) => ball('#ffffff', [x - .012, y + .016, .324], [w * .4, h * .42, .008], { g: 1.9 });
const bar = (x, y, w, h, rz = 0, c = P.glow) => box(c, w, h, .028, [x, y, .3], { r: [0, 0, rz], g: 1.5 });
export const FACES = {
  calm: () => LR.flatMap(s => [eye(s * .095, 0, .054, .084, s * .16), eyeCore(s * .095, 0, .054, .084)]),
  joy: () => LR.flatMap(s => [bar(s * .095 - .028, 0, .046, .104, -.62), bar(s * .095 + .028, 0, .046, .104, .62)]),
  alert: () => [...LR.map(s => eye(s * .095, -.005, .056, .098, s * .06)), ...LR.map(s => bar(s * .095, .125, .075, .032, s * -.25, '#e8c8ff'))],
  fury: () => LR.flatMap(s => [eye(s * .098, -.012, .056, .07, -s * .5, '#ff6fa8'), eyeCore(s * .098, -.012, .056, .07), bar(s * .095, .085, .11, .036, s * .42, '#ff6fa8')]),
  dream: () => LR.map(s => bar(s * .095, 0, .112, .034)),
  dead: () => LR.flatMap(s => [bar(s * .095, 0, .034, .112, .75), bar(s * .095, 0, .034, .112, -.75)]),
};

export function parts() {
  return {
    pelvis: [
      facet(P.dark, [[.14, -.13], [.235, -.02], [.205, .08], [.15, .14]]),
      facet(P.coat2, [[.215, -.005], [.21, .045]], {}), // пояс
      box(P.neon, .07, .07, .035, [0, .02, .21], { r: [0, 0, PI / 4], g: 1.2 }),
    ],
    chest: [
      // компактное широкое тело-бочонок
      facet(P.coat, [[.145, -.04], [.19, .06], [.24, .19], [.25, .3], [.165, .39], [.09, .42]]),
      // грудь под плащом: два объёма спереди, в игрушечной пропорции
      ...LR.map(s => ball(P.coat, [s * .09, .19, .165], [.115, .105, .11])),
      // запах плаща: толстый ромб по центру
      box(P.dark, .05, .2, .04, [0, .09, .2], { r: [.18, 0, 0] }),
      ...LR.map(s => box(P.coat2, .07, .27, .05, [s * .2, .2, .15], { r: [-.05, s * .55, s * .2] })),
      // знак-камертон на груди, крупнее
      box(P.neon, .04, .1, .035, [0, .215, .27], { g: 1.45 }),
      box(P.neon, .12, .032, .035, [0, .26, .265], { g: 1.45 }),
      ...LR.map(s => box(P.neon, .032, .07, .035, [s * .05, .295, .25], { g: 1.45 })),
      // накидка на плечах
      facet(P.hood2, [[.35, .21], [.27, .34], [.13, .44]], { from: .95, arc: PI * 2 - 1.9, seg: 9 }),
      // толстый шарф в два витка + узел
      torus(P.scarf, .185, .07, [0, .385, .01], { r: [PI / 2 + .12, 0, 0] }),
      box(P.scarf, .13, .1, .1, [.07, .36, .17], { r: [.15, 0, -.1] }),
      box(P.scarf, .1, .09, .09, [-.1, .33, .16], { r: [.1, 0, .22] }),
    ],
    head: head(),
    arm: s => [
      ball(P.hood, [s * .02, .01, 0], [.135, .125, .135]),
      ...armSeg(P.coat, .26, .09),
    ],
    fore: () => [
      cap(P.coat2, [0, 0, 0], [0, -.24, 0], .098, .086),
      ...bracer(P.dark, P.neon, .24, .108),
    ],
    // крупные кулаки-варежки, как fist() у остальных героев
    hand: s => fist(P.cream, -.065, s, 1.35),
    thigh: () => [cyl(P.dark, [0, .02, 0], [0, -.26, 0], .108, .078)],
    // короткий грубый ботинок под укороченную голень
    shin: () => [
      lathe(P.dark, [[.118, -.24], [.125, -.14], [.105, -.02]], { c2: P.coat2 }),
      torus(P.coat2, .115, .024, [0, -.13, 0], { r: [PI / 2, 0, 0] }),
      rbox(P.dark, .24, .1, .27, [0, -.205, .045], { round: .045 }),
      rbox('#150f2b', .25, .032, .285, [0, -.252, .045], { round: .012 }),
    ],
    // пола плаща (растёт вниз)
    panel: (w, len) => [
      plate(P.coat, [[-w * .36, 0], [w * .36, 0], [w * .5, -len * .9], [w * .1, -len], [-w * .5, -len * .82]], .026, { bevel: .007 }),
      plate(P.coat2, [[-w * .46, -len * .7], [w * .46, -len * .76], [w * .48, -len * .86], [-w * .48, -len * .79]], .036, { bevel: .004 }),
    ],
    tail: [plate(P.scarf, [[-.075, 0], [.075, 0], [.09, -.2], [-.085, -.22]], .026, { bevel: .007 })],
    tail2: [plate(P.scarf, [[-.085, 0], [.085, .01], [.06, -.19], [-.065, -.2]], .022, { bevel: .006 })],
    // сегмент ореола: дуга из двух блоков, крупнее
    halo: [box(P.neon, .13, .065, .085, [-.055, 0, -.01], { r: [0, -.2, 0], g: 1.3 }), box(P.glow, .13, .065, .085, [.055, 0, -.01], { r: [0, .2, 0], g: 1.3 })],
    cube: [box(P.neon, 1.15, 1.15, 1.15, [0, 0, 0], { g: 1.3 })],
  };
}
let cache = null;
export function bakedParts() {
  if (cache) return cache;
  const s = parts(), two = f => [f(1), f(-1)].map(x => bakeGeo(x));
  return cache = {
    pelvis: bakeGeo(s.pelvis), chest: bakeGeo(s.chest), head: bakeGeo(s.head), arm: two(s.arm), fore: bakeGeo(s.fore()), hand: two(s.hand), thigh: bakeGeo(s.thigh()), shin: bakeGeo(s.shin()),
    panels: [[.26, .38], [.25, .41], [.26, .5], [.26, .52], [.25, .41], [.26, .38]].map(([w, l]) => bakeGeo(s.panel(w, l))),
    tail: bakeGeo(s.tail), tail2: bakeGeo(s.tail2), halo: bakeGeo(s.halo), cube: bakeGeo(s.cube),
    faces: Object.fromEntries(Object.entries(FACES).map(([k, f]) => [k, bakeGeo(f())])),
  };
}
