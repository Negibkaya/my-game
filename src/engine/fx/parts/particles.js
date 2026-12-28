import { R, TAU, THEME } from '../fx-assets.js';
import { T } from '../primitives.js';

/** Частицы: искры, дым, пыль, вспышки. Подмешивается в FX.prototype. */
export const particlesMethods = {
  // разлёт частиц по сфере/полусфере
  spray(x, y, z, n, s, normal) {
    if (this.quiet) return;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        e = s.flat ? R() * 0.2 : (R() - (s.hemi ? 0 : 0.3)) * 1.4,
        v = (s.sp ?? 4) * (0.35 + R() * 0.8),
        r = s.r || 0;
      this.p(
        x + (R() - 0.5) * r * 2,
        y + (R() - 0.5) * r * 0.6,
        z + (R() - 0.5) * r * 2,
        {
          ...s,
          vx: Math.cos(a) * Math.cos(e) * v + (s.dx || 0),
          vy: Math.sin(e) * v + (s.up || 0),
          vz: Math.sin(a) * Math.cos(e) * v + (s.dz || 0),
          l: (s.l ?? 0.5) * (0.65 + R() * 0.6),
          sz: (s.sz ?? 0.3) * (0.6 + R() * 0.8),
          rot: s.rot ?? (R() - 0.5) * TAU,
          spin: s.spin != null ? (R() - 0.5) * s.spin : (R() - 0.5) * 4,
        },
        normal,
      );
    }
  },
  sparks(x, y, z, c, n = 10, o = {}) {
    this.spray(x, y, z, n, { c, k: 1.8, tex: T.streak, sz: 0.16, l: 0.34, sp: 9, dr: 4, g: 8, stretch: 0.28, ...o });
  },
  puffs(x, y, z, c, n = 6, o = {}) {
    this.spray(x, y, z, n, { c, tex: T.smoke, sz: 0.9, l: 0.9, sp: 1.6, g: -0.9, dr: 2.5, grow: 1.1, a: 0.55, spin: 1.5, ...o }, true);
  },
  flash(x, y, z, c, sz = 1.6, l = 0.16) {
    if (this.quiet) return;
    const q = Math.min(sz, 3.2);
    // мягкое свечение и короткое белое ядро: без одинаковой «звёздочки» на каждом событии
    this.p(x, y, z, { c, k: 1, tex: T.glow, sz: q, l, a: 0.55 });
    this.p(x, y, z, { c: '#ffffff', k: 1.1, tex: T.glow, sz: q * 0.34, l: l * 0.6 });
  },
  themed(hero, x, y, z, n = 8, o = {}) {
    const th = THEME[hero];
    if (!th || this.quiet) return;
    for (let i = 0; i < n; i++) {
      const alt = i % 3 === 0,
        tex = alt ? th.tex2 : th.tex,
        c = i % 2 ? th.c : th.c2,
        smoke = tex === T.smoke;
      const s = {
        c,
        tex,
        sz: tex === T.streak ? 0.18 : tex === T.glow ? 0.3 : 0.34,
        l: 0.6,
        sp: 3.5,
        g: th.g,
        dr: 2.4,
        stretch: tex === T.streak ? 0.25 : 0,
        k: 1.35,
        floor: tex === T.chip,
        ...o,
      };
      if (tex === T.flame) {
        s.rot = (R() - 0.5) * 0.5;
        s.spin = 1;
        s.sz *= 1.4;
      }
      this.spray(
        x,
        y,
        z,
        1,
        smoke
          ? { ...s, a: 0.4, grow: 1, sz: 0.7, k: 1 }
          : th.solid && tex === T.chip
            ? { ...s, c: i % 2 ? '#8a8490' : '#b3a8a0', k: 1 }
            : s,
        smoke || (th.solid && tex === T.chip) || tex === T.leaf,
      );
    }
  },
  burst(x, y, z, c, n = 8, o = {}) {
    if (this.quiet) return;
    const add = o.add !== 0,
      sz = o.sz ?? 0.32;
    for (let i = 0; i < n; i++) {
      const streak = add && o.tex == null && i % 3 === 0 && (o.sp ?? 4) > 2.5,
        tex = o.tex ?? (add ? (streak ? T.streak : i % 5 === 1 ? T.star : T.dot) : sz > 0.45 ? T.smoke : T.chip);
      this.spray(
        x,
        y,
        z,
        1,
        {
          c,
          k: add ? (streak ? 1.8 : 1.25) : 1,
          tex,
          sz: streak ? sz * 0.55 : tex === T.chip ? sz * 0.6 : sz * 1.15,
          sp: o.sp ?? 4,
          up: o.up,
          l: o.l ?? 0.5,
          g: o.g ?? (add ? 3 : tex === T.chip ? 9 : 4),
          dr: o.dr ?? 2.5,
          a: o.a ?? (add ? 1 : 0.8),
          grow: o.grow ? 1 : 0,
          r: o.r ?? 0.12,
          stretch: streak ? 0.25 : 0,
          floor: tex === T.chip,
        },
        !add,
      );
    }
  },
  dust(x, z, n = 8) {
    this.puffs(x, 0.22, z, '#d8c6a8', Math.ceil(n * 0.8), { sp: 2.8, flat: 1, sz: 0.7, l: 0.65, g: -0.6, a: 0.55, r: 0.35, dr: 3.5 });
    if (n > 6) this.spray(x, 0.15, z, (n / 3) | 0, { c: '#8a7460', tex: T.chip, sz: 0.13, l: 0.7, sp: 3, up: 3, g: 14, floor: 1 }, true);
  },
  smoke(x, y, z, n = 6, c = '#4a4350') {
    this.puffs(x, y, z, c, n, { sz: 1.1, l: 1.1, g: -1.5, r: 0.4, a: 0.55 });
  },
};
