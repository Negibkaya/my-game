// Шлейфы рывков и прыжков: у каждого героя свой материал, а не одна перекрашенная искра.
import { R, V, TAU } from './fx-assets.js';
import { T, decalTex } from './primitives.js';

const jit = (a, k) => a + (R() - 0.5) * k;
const STEP = {
  mortis: (fx, u) => fx.p(jit(u.x, 0.4), jit(0.8, 0.8), jit(u.z, 0.4), { c: '#3dd68a', tex: T.smoke, sz: 0.9, l: 0.45, a: 0.45, grow: 0.6, vy: 0.6 }),
  volta: (fx, u) => fx.arc(V(u.x, jit(1, 1), u.z), V(jit(u.x, 1.4), jit(0.5, 1), jit(u.z, 1.4)), '#8fe4ff', 0.035, 0.14, { depth: 3, branch: 0, amp: 0.4 }),
  ineya: (fx, u) => fx.decal(u.x, u.z, 0.6, decalTex('frost'), '#a8e4ff', 1.1, { a: 0.6 }),
  kitsu: (fx, u) => fx.p(jit(u.x, 0.3), 0.3, jit(u.z, 0.3), { c: R() < 0.5 ? '#ff6a1a' : '#ffd76a', tex: T.flame, sz: 0.65, l: 0.45, vy: 1.6, rot: 0 }),
  bazalt: (fx, u) => {
    fx.dust(u.x, u.z, 4);
    fx.rocks.add(u.x, 0.15, u.z, '#77737f', { sp: 2, up: 3, sz: 0.09 });
  },
  atlant: (fx, u) => fx.dust(u.x, u.z, 6),
  noks: (fx, u) => fx.puffs(u.x, jit(0.8, 0.6), u.z, '#24123e', 2, { sp: 0.4, sz: 0.85, a: 0.6, l: 0.4 }),
  eon: (fx, u) => fx.p(u.x, 0.9, u.z, { c: '#ffc65c', tex: T.ring, sz: 1.1, l: 0.3, grow: -0.6, a: 0.7 }),
  icarus: (fx, u) => fx.p(jit(u.x, 0.6), jit(1, 0.6), jit(u.z, 0.6), { c: '#ffd09a', tex: T.feather, sz: 0.34, l: 0.7, vy: 0.3, g: 2, spin: 6 }),
  kar: (fx, u) => fx.p(jit(u.x, 0.6), jit(0.9, 0.6), jit(u.z, 0.6), { c: '#1a0d26', k: 1, tex: T.feather, sz: 0.36, l: 0.6, g: 2, spin: 7 }, true),
  muho: (fx, u) => fx.puffs(u.x, 0.4, u.z, '#ff8a96', 1, { sp: 0.3, sz: 0.6, l: 0.55, a: 0.5 }),
  oro: (fx, u) => {
    const a = R() * TAU;
    fx.p(u.x + Math.cos(a) * 0.5, 0.9, u.z + Math.sin(a) * 0.5, { c: '#c48cff', tex: T.star, sz: 0.3, l: 0.4 });
  },
};
const STAR_STEP = (fx, u) => {
  for (let i = 0; i < 2; i++)
    fx.p(jit(u.x, 0.5), jit(0.5, 0.6), jit(u.z, 0.5), { c: R() < 0.6 ? '#ffd76a' : '#a8dcff', k: 1.6, tex: R() < 0.3 ? T.star : T.dot, sz: 0.12, l: 0.45, vy: -0.5, g: 2 });
};
const RATE = { ineya: 16, volta: 24, eon: 16 };

export function dashFlair(view, fx, dt) {
  const u = view.u,
    fn = u.hero === 'babah' && u.skin === 'stars' ? STAR_STEP : STEP[u.hero]; // аркана Бабаха — звёздная пыль вместо огня
  view.flair = (view.flair || 0) - dt;
  if (view.flair > 0) return;
  view.flair = 1 / (RATE[u.hero] || 34);
  if (fn) fn(fx, u);
  else fx.themed(u.hero, u.x, u.y + 0.7, u.z, 1, { sp: 1, l: 0.5 });
}
