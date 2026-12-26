// Рельеф карт: разломы парящих островов и особые гексы. Всё на сидированном rnd — одинаково у всех клиентов.
import * as D from '../../shared/dmath.js';

const solidTiles = A => A.tiles.filter(t => t.state === 'solid');
const dist2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);

/** Большой гекс-остров режется на несколько малых: центральный и кольцо вокруг (диаграмма Вороного). */
export function splitIslands(A, rnd) {
  const R = A.rings * 1.3856,
    n = A.rings >= 11 ? 6 : 5,
    off = rnd() * 6.283,
    seeds = [{ x: 0, z: 0 }];
  for (let i = 0; i < n; i++) {
    const a = off + ((i + (rnd() - 0.5) * 0.45) / n) * 6.283,
      d = R * (0.66 + rnd() * 0.12);
    seeds.push({ x: D.sin(a) * d, z: D.cos(a) * d });
  }
  const wob = rnd() * 9;
  for (const t of solidTiles(A)) {
    // волнистые берега: координаты слегка искажаются перед поиском ближайшего центра
    const p = { x: t.x + D.sin(t.z * 0.55 + wob) * 0.9, z: t.z + D.sin(t.x * 0.6 + wob * 2) * 0.9 };
    let best = 0,
      bd = 1e9;
    for (let i = 0; i < seeds.length; i++) {
      const d = D.hypot(p.x - seeds[i].x, p.z - seeds[i].z) - (i ? 0 : R * 0.04);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    t.isl = best;
  }
  // разлом: между плитками разных островов не меньше ~2.7 (пешком не перешагнуть даже «на краешке»)
  for (const t of solidTiles(A)) {
    const near = A.nb[t.i].flatMap(n1 => [n1, ...A.nb[n1.i]]);
    if (near.some(o => o.state === 'solid' && o.isl !== t.isl && dist2(o, t) < 6.3)) {
      t.state = 'void';
      t.hp = 0;
    }
  }
  A.islands = seeds.length;
  A.solidCount = solidTiles(A).length;
  A.total = A.solidCount;
}

/** Пятно из соседних плиток, растущее случайным образом. */
function patch(A, rnd, size, type, ok) {
  const free = solidTiles(A).filter(ok);
  if (!free.length) return;
  const first = free[Math.floor(rnd() * free.length)],
    list = [first];
  first.hz = first.hz0 = type;
  for (let g = 0; list.length < size && g < size * 6; g++) {
    const from = list[Math.floor(rnd() * list.length)],
      nb = A.nb[from.i],
      t = nb[Math.floor(rnd() * nb.length)];
    if (t && t.state === 'solid' && ok(t)) {
      t.hz = t.hz0 = type;
      list.push(t);
    }
  }
}

function placePads(A, rnd) {
  const byIsl = Array.from({ length: A.islands }, (_, i) => solidTiles(A).filter(t => t.isl === i));
  const inner = t => A.nb[t.i].length === 6 && A.nb[t.i].every(n => n.state === 'solid');
  // цепочка: внешние острова по кругу, затем центр, затем снова внешние
  const order = [];
  for (let i = 1; i < A.islands; i++) if (byIsl[i].length > 3) order.push(i);
  if (byIsl[0].length > 3) order.push(0);
  if (order.length < 2) return;
  order.forEach((id, k) => {
    const next = byIsl[order[(k + 1) % order.length]],
      cx = next.reduce((s, t) => s + t.x, 0) / next.length,
      cz = next.reduce((s, t) => s + t.z, 0) / next.length;
    const pool = byIsl[id].filter(t => inner(t) && !t.hz && t.d > 2.4);
    const from = pool.length ? pool : byIsl[id].filter(t => !t.hz);
    if (!from.length) return;
    // трамплин — на той стороне острова, что смотрит на цель (с небольшим разбросом)
    let pad = null,
      best = 1e9;
    for (const t of from) {
      const s = D.hypot(t.x - cx, t.z - cz) + rnd() * 2.5;
      if (s < best) {
        best = s;
        pad = t;
      }
    }
    let land = null;
    best = 1e9;
    for (const t of next) {
      const s = D.hypot(t.x - cx, t.z - cz) + (inner(t) ? 0 : 6) + (t.hz ? 9 : 0);
      if (s < best) {
        best = s;
        land = t;
      }
    }
    pad.hz = pad.hz0 = 'pad';
    pad.to = land;
    pad.padAng = D.atan2(land.x - pad.x, land.z - pad.z);
  });
}

export function buildMap(A, id, rnd) {
  const free = t => !t.hz && t.d > 2.7;
  const k = A.rings;
  if (id === 'forest') {
    for (let i = 0; i < Math.round(k / 2.6) + 1; i++) patch(A, rnd, 4 + Math.floor(rnd() * 6), 'water', free);
    for (let i = 0; i < Math.round(k / 2.4) + 1; i++) patch(A, rnd, 3 + Math.floor(rnd() * 4), 'grass', free);
  } else if (id === 'ice') {
    for (let i = 0; i < Math.round(k / 2.2); i++) patch(A, rnd, 8 + Math.floor(rnd() * 8), 'ice', free);
  } else if (id === 'lava') {
    for (let i = 0; i < Math.round(k / 2) + 1; i++) patch(A, rnd, 2 + Math.floor(rnd() * 5), 'lava', free);
  } else if (id === 'sky') placePads(A, rnd);
}
