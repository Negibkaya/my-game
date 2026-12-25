// Снаряды Нимба (летят в +Z).
import { rbox, gem, torus } from '../modelkit.js';
const P = '#c98bff', W = '#f6e8ff';
const box = (c, w, h, d, p, o = {}) => rbox(c, w, h, d, p, { round: .012, flat: true, ...o });
const mask = (c, eyes) => [box('#2a1c50', .34, .34, .12, [0, 0, 0]), box(c, .44, .08, .16, [0, .2, -.02], { g: 1.4 }), ...[-1, 1].flatMap(s => [box(c, .08, .36, .16, [s * .2, 0, -.02], { g: 1.3 }), ...eyes(s)]), box(c, .18, .18, .18, [0, 0, -.28], { g: 1.2, r: [.6, .6, 0] }), box(c, .09, .09, .09, [0, 0, -.52], { g: 1.2 })];
export const NIM_PROJ = {
  nimmask0: c => mask(c, s => [box(W, .04, .12, .04, [s * .07, 0, .08], { g: 1.8 })]),
  nimmask1: c => mask(c, s => [box(W, .025, .08, .04, [s * .07 - .022, 0, .08], { g: 1.8, r: [0, 0, -.6] }), box(W, .025, .08, .04, [s * .07 + .022, 0, .08], { g: 1.8, r: [0, 0, .6] })]),
  nimmask2: c => mask(c, s => [box(W, .05, .09, .04, [s * .075, 0, .08], { g: 1.8, r: [0, 0, s * .6] })]),
  nimmask3: c => mask(c, s => [box(W, .09, .03, .04, [s * .075, 0, .08], { g: 1.8 })]),
  nimthought: () => [gem(W, [0, 0, 0], [.14, .2, .14], { g: 1.8 }), torus(P, .27, .03, [0, 0, 0], { g: 1.6, tseg: 4, seg: 6 }), torus('#8fb4ff', .27, .03, [0, 0, 0], { g: 1.6, tseg: 4, seg: 6, r: [1.57, 0, 0] })],
};
