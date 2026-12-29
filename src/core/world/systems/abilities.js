import * as D from '../../../shared/dmath.js';
import { hyp } from '../math.js';
import { KB } from '../knockback.js';
import { HEROES } from '../../../content/heroes/index.js';

/** Примитивы способностей: снаряды, зоны, конусы, рывки, стены. Подмешивается в World.prototype. */
export const abilitiesMethods = {
  // ---------- примитивы способностей ----------
  aim(u, x, z, ab) {
    let dx = x - u.x,
      dz = z - u.z,
      d = hyp(dx, dz);
    if (d < 0.01) {
      dx = D.sin(u.face);
      dz = D.cos(u.face);
      d = 1;
    } else {
      dx /= d;
      dz /= d;
    }
    if (ab?.pt && d > ab.rng) d = ab.rng;
    return { x: u.x + dx * d, z: u.z + dz * d, dx, dz, d };
  },
  proj(o) {
    const src = o.u.own || o.u;
    o.atk ??= this.atk;
    o.k ??= this.slot;
    o._pmul ??= src._pmul;
    o.dmgMul ??= src._dmgMul;
    const pm = o._pmul;
    if (pm) {
      if (o.sp != null) o.sp *= pm.spd;
      o.r = (o.r ?? 0.3) * pm.rad;
      o.kbMul ??= pm.kb;
    }
    const p = {
      y: 0.9,
      r: 0.3,
      sp: 13,
      rng: 9,
      dmg: 0,
      look: 'orb',
      c: HEROES[(o.u.own || o.u).hero].c,
      hits: new Set(),
      t: 0,
      go: 0,
      ...o,
    };
    p.own = o.u.own || o.u;
    const l = hyp(p.dx, p.dz);
    p.dx /= l;
    p.dz /= l;
    p.x ??= o.u.x + p.dx * 0.6;
    p.z ??= o.u.z + p.dz * 0.6;
    p.v = this.fx.proj(p);
    this.projs.push(p);
    return p;
  },
  area(o) {
    // круговой удар с предупреждением
    o.atk ??= this.atk;
    o.dmgMul ??= (o.u.own || o.u)._dmgMul;
    o.own = o.u.own || o.u;
    o._pmul ??= o.own._pmul;
    const pm = o._pmul;
    if (pm) {
      o.r *= pm.rad;
      if (o.delay != null) o.delay *= pm.dur;
      o.kbMul ??= pm.kb;
    }
    o.c ??= HEROES[o.own.hero].c;
    o.T = o.t = o.delay || 0;
    if (o.t > 0) {
      o.v = this.fx.tele(o.x, o.z, o.r, o.t, o.c, o.own);
      this.areas.push(o);
    } else this.boom(o);
    return o;
  },
  boom(o) {
    if (o.boomFx !== false) this.fx.boom(o.x, o.z, o.r, o.c, o.kind, o.own?.hero, o.own); // o.own — только для скинов, на симуляцию не влияет
    if (o.tile) this.arena.damage(o.x, o.z, o.tr ?? o.r * 0.85, o.tile);
    let n = 0;
    for (const t of this.foes(o.u))
      if (t.y < 1.6 && hyp(t.x - o.x, t.z - o.z) < o.r + t.r * 0.7) {
        const h = { ab: true, fx: o.x, fz: o.z, ...o };
        if (o.pull) {
          const d = hyp(t.x - o.x, t.z - o.z);
          h.kb = -Math.min(o.pull, Math.max(0, d - 1)) / KB.base; // притяжение не зависит от HP
        }
        if (o.dmgFor) h.dmg = o.dmgFor(t);
        if (this.hit(o.u, t, h)) {
          n++;
          o.each?.(t);
        }
      }
    for (const p of this.props) if (hyp(p.x - o.x, p.z - o.z) < o.r + p.r * 0.5) this.hurtProp(p, 1, o.u, o.dmg || 1, o.atk);
    o.done?.(n);
    return n;
  },
  cone(u, o) {
    // удар ближнего боя
    o.dmgMul ??= (u.own || u)._dmgMul;
    o._pmul ??= (u.own || u)._pmul;
    const pm = o._pmul;
    if (pm) {
      o.rng *= pm.rad;
      o.kbMul ??= pm.kb;
    }
    const f = D.atan2(o.dx, o.dz);
    let n = 0;
    this.fx.slash(u, f, o.rng, o.arc, o.c || HEROES[(u.own || u).hero].c);
    for (const t of this.foes(u)) {
      if (t.y > 1.5) continue;
      const dx = t.x - u.x,
        dz = t.z - u.z,
        d = hyp(dx, dz);
      if (d > o.rng + t.r) continue;
      let a = Math.abs(D.atan2(dx, dz) - f);
      if (a > Math.PI) a = Math.PI * 2 - a;
      if (a < o.arc / 2 + 0.25 || d < 0.8)
        if (this.hit(u, t, { dx: o.dx, dz: o.dz, ...o })) {
          n++;
          o.each?.(t);
        }
    }
    for (const p of this.props) {
      const dx = p.x - u.x,
        dz = p.z - u.z;
      if (hyp(dx, dz) < o.rng + p.r && dx * o.dx + dz * o.dz > 0) this.hurtProp(p, 1, u, o.dmg || 1, this.atk);
    }
    return n;
  },
  line(u, x, z, dx, dz, len, w, o) {
    o.dmgMul ??= (u.own || u)._dmgMul;
    o._pmul ??= (u.own || u)._pmul;
    const pm = o._pmul;
    if (pm) {
      w *= pm.rad;
      o.kbMul ??= pm.kb;
    }
    let n = 0;
    for (const t of this.foes(u)) {
      if (t.y > 1.8) continue;
      const px = t.x - x,
        pz = t.z - z,
        k = px * dx + pz * dz;
      if (k > -0.3 && k < len + 0.3 && Math.abs(px * dz - pz * dx) < w + t.r * 0.8 && this.hit(u, t, { dx, dz, ab: true, ...o })) {
        n++;
        o.each?.(t);
      }
    }
    for (const p of this.props) {
      const px = p.x - x,
        pz = p.z - z,
        k = px * dx + pz * dz;
      if (k > 0 && k < len && Math.abs(px * dz - pz * dx) < w + p.r) this.hurtProp(p, 1, u, o.dmg || 1, this.atk);
    }
    return n;
  },
  dash(u, o) {
    o.dmgMul ??= (u.own || u)._dmgMul;
    o._pmul ??= (u.own || u)._pmul;
    const pm = o._pmul;
    if (pm && o.sp != null) o.sp *= pm.spd;
    const d = { hits: new Set(), sp: 17, ...o, left: o.dist };
    u.dash = d;
    u.face = D.atan2(o.dx, o.dz);
    u.vx = u.vz = 0;
    this.fx.snd('dash', u.x, u.z);
    return d;
  },
  leap(u, o) {
    const pm = (u.own || u)._pmul;
    if (pm) o.d = (o.d ?? 0.45) / pm.spd;
    u.leap = { x0: u.x, z0: u.z, t: 0, h: 2, d: 0.45, ...o };
    u.vx = u.vz = 0;
    u.dash = null;
    u.face = D.atan2(o.x - u.x, o.z - u.z);
    this.fx.dust(u.x, u.z, 8);
    this.fx.snd('jump', u.x, u.z);
  },
  zone(o) {
    o.dmgMul ??= (o.u.own || o.u)._dmgMul;
    o.own = o.u.own || o.u;
    o._pmul ??= o.own._pmul;
    const pm = o._pmul;
    if (pm) {
      o.r *= pm.rad;
      o.t *= pm.dur;
    }
    o.c ??= HEROES[o.own.hero].c;
    o.T = o.t;
    o.acc = 0;
    o.v = this.fx.zone(o);
    this.zones.push(o);
    return o;
  },
  wall(o) {
    o.own = o.u.own || o.u;
    o._pmul ??= o.own._pmul;
    const pm = o._pmul;
    if (pm) {
      o.t *= pm.dur;
      const cx = (o.x1 + o.x2) / 2,
        cz = (o.z1 + o.z2) / 2;
      o.x1 = cx + (o.x1 - cx) * pm.rad;
      o.x2 = cx + (o.x2 - cx) * pm.rad;
      o.z1 = cz + (o.z1 - cz) * pm.rad;
      o.z2 = cz + (o.z2 - cz) * pm.rad;
    }
    o.T = o.t;
    o.v = this.fx.wall(o);
    this.walls.push(o);
    return o;
  },
  channel(u, d, o) {
    o.dmgMul ??= (u.own || u)._dmgMul;
    o._pmul ??= (u.own || u)._pmul;
    const pm = o._pmul;
    if (pm) d *= pm.dur;
    u.channel = { t: 0, d, mv: 0, ...o };
    u.act = { n: o.act || 'chan', k: u.act?.k, t: 0, w: d * 0.15, d: d * 1.15 };
    if (o.inv) u.invuln = d + 0.05;
  },
  teleport(u, x, z) {
    this.fx.blink(u.x, u.z, x, z, HEROES[(u.own || u).hero].c, (u.own || u).hero);
    u.x = x;
    u.z = z;
    u.vx = u.vz = 0;
    u.y = 0;
    u.vy = 0;
    u.falling = false;
    u.dash = u.leap = null;
    u.coy = 0;
  },
};
