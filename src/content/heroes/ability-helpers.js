/** Общие помощники способностей. */
import * as D from '../../shared/dmath.js';

export const fwd = (a, d) => ({ dx: a.dx, dz: a.dz, dist: d });
export const rot = (dx, dz, a) => ({ dx: dx * D.cos(a) + dz * D.sin(a), dz: dz * D.cos(a) - dx * D.sin(a) });
export const toPt = (u, a, sp = 17) => ({ dx: a.dx, dz: a.dz, dist: a.d, sp });
export const shot = o => (w, u, a) => w.proj({ u, dx: a.dx, dz: a.dz, ...o });
