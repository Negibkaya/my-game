// Единая временная шкала действия для торса, ног и оружия.
// Фазы: замах (anticipation) → разгон удара → контакт ровно в момент act.w (когда симуляция наносит урон)
// → короткий «хитстоп» → проводка (follow-through) → удержание → возврат в стойку.
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const outCubic = k => 1 - (1 - k) ** 3;
const inPow = (k, p) => k ** p;
const smooth = k => k * k * (3 - 2 * k);

const W = { i: 1, a: 0, b: 0, c: 0, phase: 'idle', k: 0 };
function set(i, a, b, c, phase, k) {
  W.i = i;
  W.a = a;
  W.b = b;
  W.c = c;
  W.phase = phase;
  W.k = k;
  return W;
}

/** Веса ключей {i: стойка, a: замах, b: контакт, c: проводка}. Возвращается общий объект. */
export function timeline(act) {
  const w = Math.max(0, act.w || 0),
    d = Math.max(w + 0.12, act.d || 0),
    t = act.t,
    rest = d - w;
  const coil = w * 0.7;
  if (t < coil) {
    const k = outCubic(clamp01(t / coil));
    return set(1 - k, k, 0, 0, 'windup', k);
  }
  if (t < w) {
    const k = inPow(clamp01((t - coil) / Math.max(0.001, w - coil)), 2.2);
    return set(0, 1 - k, k, 0, 'strike', k);
  }
  const stop = Math.min(0.045, rest * 0.12),
    followEnd = w + rest * 0.36,
    holdEnd = w + rest * 0.56;
  if (t < w + stop) return set(0, 0, 1, 0, 'impact', 0);
  if (t < followEnd) {
    const k = outCubic(clamp01((t - w - stop) / Math.max(0.001, followEnd - w - stop)));
    return set(0, 0, 1 - k, k, 'follow', k);
  }
  if (t < holdEnd) return set(0, 0, 0, 1, 'hold', 0);
  const k = smooth(clamp01((t - holdEnd) / Math.max(0.001, d - holdEnd)));
  return set(k, 0, 0, 1 - k, 'recover', k);
}
