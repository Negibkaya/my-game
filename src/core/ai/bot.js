// Боты: выбор цели, безопасное движение по рушащемуся острову, уклонение, упреждение.
import * as D from '../../shared/dmath.js';
import { HEROES } from '../../content/heroes/index.js';
import { isTree } from '../world/loot.js';
const hyp = D.hypot;
export const LEVELS = {
  easy: { n: 'Новичок', react: 0.42, err: 0.95, dodge: 0.25, think: 0.55, use: 0.45, save: 0.45, atk: 0.55 },
  normal: { n: 'Боец', react: 0.24, err: 0.5, dodge: 0.6, think: 0.32, use: 0.75, save: 0.8, atk: 0.85 },
  hard: { n: 'Мастер', react: 0.12, err: 0.2, dodge: 0.92, think: 0.16, use: 1, save: 0.97, atk: 1 },
};
export class Bot {
  constructor(u, w, lvl) {
    this.u = u;
    this.w = w;
    this.L = LEVELS[lvl] || LEVELS.normal;
    this.think = w.rnd() * 0.4;
    this.strafe = w.rnd() < 0.5 ? 1 : -1;
    this.strafeT = 1;
    this.seen = new Map();
    this.fallT = 0;
    this.atkT = 0;
    this.w8 = w.rnd();
    this.rnd = w.rnd;
  }
  pick() {
    const { u, w } = this,
      taken = new Map();
    const squad = w.units.some(o => o !== u && !o.own && o.team === u.team); // в командном бою союзники фокусируют одну цель, в FFA — расходятся
    for (const o of w.units)
      if (o.bot && o.bot !== this && o.bot.tgt && !o.dead && (!squad || o.team === u.team))
        taken.set(o.bot.tgt, (taken.get(o.bot.tgt) || 0) + 1);
    let b = null,
      bs = 1e9;
    for (const t of w.foes(u)) {
      if (t.falling || (t.invis > 0 && t.reveal <= 0 && hyp(t.x - u.x, t.z - u.z) > 2.2) || t.hidden) continue;
      const s =
        hyp(t.x - u.x, t.z - u.z) +
        t.hp * 0.16 +
        (taken.get(t) || 0) * (squad ? -1.4 : 3.2) -
        (t === this.tgt ? 2 : 0) -
        (u.lastBy === t && w.time - u.lastT < 3 ? 2 : 0);
      if (s < bs) {
        bs = s;
        b = t;
      }
    }
    this.tgt = b;
  }
  lead(t, sp, extra = 0) {
    const { u } = this,
      d = hyp(t.x - u.x, t.z - u.z),
      T = Math.min(1.2, d / sp + extra),
      k = this.L.err < 0.3 ? 1 : this.L.err < 0.7 ? 0.8 : 0.45;
    const e = this.L.err * (0.35 + d * 0.075);
    return {
      x: t.x + (t.mvx + t.vx * 0.4) * T * k + (this.rnd() - 0.5) * 2 * e,
      z: t.z + (t.mvz + t.vz * 0.4) * T * k + (this.rnd() - 0.5) * 2 * e,
    };
  }
  // насколько опасна точка (угрозы, край, трещины)
  risk(x, z, soon) {
    const { u, w } = this,
      A = w.arena;
    let r = 0;
    const t = A.tileAt(x, z);
    if (!t || (t.state !== 'solid' && t.state !== 'warn')) return 60;
    if (t.state === 'warn') r += t.t < 0.8 ? 45 : 16;
    else if (!t.ice && t.order > A.front - 1.2) r += 9;
    if (t.hp < 2) r += A.sudden ? 4 : 1.2;
    // особые гексы и ивенты карты
    if (t.hz === 'lava') r += 18;
    else if (t.hz === 'hot') r += 12;
    else if (t.hz === 'water') r += 2.5;
    for (const s of w.strikes) if (this.notice(s) && hyp(s.x - x, s.z - z) < s.r + 0.6) r += 24;
    for (const p of w.props) if (p.mine && !p.dead && hyp(p.x - x, p.z - z) < 1.6) r += 14;
    for (const s of w.twisters) if (hyp(s.x - x, s.z - z) < s.r) r += 16 * (1.2 - hyp(s.x - x, s.z - z) / s.r);
    if (w.wind && !A.solid(x + w.wind.x * 0.9, z + w.wind.z * 0.9)) r += 14;
    if (t.ice) r += 5 + (t.ice < 1.5 ? 20 : 0);
    if (A.sudden) r += t.foot * 12;
    for (const n of A.nb[t.i]) if (n.state !== 'solid') r += n.state === 'warn' ? 1.2 : 2.6;
    for (const a of w.areas) if (!w.ally(a.own, u) && this.notice(a) && hyp(a.x - x, a.z - z) < a.r + 0.75) r += 26;
    for (const a of w.zones) if (a.danger && !w.ally(a.own, u) && hyp(a.x - x, a.z - z) < a.r + 0.6) r += a.kind === 'hole' ? 30 : 11;
    if (soon)
      for (const p of w.projs)
        if (!w.ally(p.own, u) && this.notice(p)) {
          const dx = x - p.x,
            dz = z - p.z,
            k = dx * p.dx + dz * p.dz;
          if (k > -0.3 && k < 6 && Math.abs(dx * p.dz - dz * p.dx) < p.r + 0.75) r += 13;
        }
    return r;
  }
  notice(o) {
    let n = this.seen.get(o);
    if (n === undefined) {
      n = this.rnd() < this.L.dodge ? this.w.time + this.L.react : 1e9;
      this.seen.set(o, n);
      if (this.seen.size > 90) this.seen.delete(this.seen.keys().next().value);
    }
    return this.w.time >= n;
  }
  safePoint(rng, toward, sign = 1) {
    // лучшая точка приземления в радиусе
    const { u, w } = this;
    let b = null,
      bs = 1e9;
    const c = w.arena.home(u.x, u.z);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        d = rng * (0.35 + 0.65 * ((i * 0.618) % 1)),
        x = u.x + D.sin(a) * d,
        z = u.z + D.cos(a) * d;
      let s = this.risk(x, z) + hyp(x - c.x, z - c.z) * 0.55;
      if (toward) s += hyp(x - toward.x, z - toward.z) * sign;
      if (s < bs) {
        bs = s;
        b = { x, z, s };
      }
    }
    return b;
  }
  update(dt) {
    const { u, w, L } = this;
    if (u.dead) return;
    const A = w.arena;
    if (u.falling) {
      this.fallT += dt;
      u.mx = u.mz = 0;
      if (this.fallT > 0.12 + L.react && this.fallT < 5 && w.ready(u, 'B')) {
        this.fallT = 9;
        if (this.rnd() < L.save) {
          let b = null,
            bd = 1e9;
          for (const t of A.tiles)
            if (t.state === 'solid') {
              const d = hyp(t.x - u.x, t.z - u.z),
                s = d < 8.6 ? this.risk(t.x, t.z) + d * 0.8 : 1e9;
              if (s < bd) {
                bd = s;
                b = t;
              }
            }
          if (b) w.tryCast(u, 'B', b.x, b.z);
        }
      }
      return;
    }
    this.fallT = 0;
    this.strafeT -= dt;
    if (this.strafeT <= 0) {
      this.strafeT = 0.6 + this.rnd() * 1.4;
      if (this.rnd() < 0.5) this.strafe *= -1;
    }
    this.atkT -= dt;
    this.think -= dt;
    if (this.think <= 0) {
      this.think = L.think * (0.7 + this.rnd() * 0.6);
      this.pick();
      if (w.live) this.abilities();
      this.steer();
    }
    const t = this.tgt;
    if (t) {
      const p = u.channel ? { x: t.x + t.mvx * 0.15, z: t.z + t.mvz * 0.15 } : t;
      const k = 1 - D.exp(-dt * (3 + 8 * (1 - L.err)));
      u.ax += (p.x - u.ax) * k;
      u.az += (p.z - u.az) * k;
    }
    if (t && w.live && this.atkT <= 0 && w.ready(u, 'A')) {
      const ab = u.kit.A,
        d = hyp(t.x - u.x, t.z - u.z),
        r = ab.ai.k === 'melee' ? ab.rng + 0.1 : (ab.ai.rng || ab.rng) * 0.95,
        rn = w.props.find(p => p.rune && !p.dead),
        rd = rn ? hyp(rn.x - u.x, rn.z - u.z) : 1e9,
        useRune = rd < d + 1 && this.rnd() < L.use;
      if ((useRune ? rd : d) < r && t.invuln <= 0) {
        this.atkT = L.think * 0.5 + (1 - L.atk) * 0.8 * this.rnd();
        const p = useRune ? rn : ab.ai.k === 'melee' ? t : this.lead(t, ab.ai.sp, ab.w);
        w.tryCast(u, 'A', p.x, p.z);
      }
    }
    if (w.live && this.atkT <= 0 && w.ready(u, 'A')) this.loot(t);
  }
  // враг далеко, а рядом ящик или (если ранен) дерево — можно отвлечься
  loot(t) {
    const { u, w } = this,
      ab = u.kit.A,
      r = ab.ai.k === 'melee' ? ab.rng : (ab.ai.rng || ab.rng) * 0.8;
    if (t && hyp(t.x - u.x, t.z - u.z) < r + 2) return;
    const p = w.props.find(q => !q.dead && (q.crate || (u.hp < u.max && isTree(q.kind))) && hyp(q.x - u.x, q.z - u.z) < r);
    if (!p) return;
    this.atkT = 0.3 + this.rnd() * 0.5;
    u.ax = p.x;
    u.az = p.z;
    w.tryCast(u, 'A', p.x, p.z);
  }
  steer() {
    const { u, w, tgt: t, L } = this,
      A = w.arena,
      melee = u.kit.A.ai.k === 'melee',
      c = A.home(u.x, u.z);
    let gx = c.x,
      gz = c.z,
      want = 0;
    if (t) {
      const low = u.hp < 6 && u.hp < t.hp && L.err < 0.8;
      want = melee ? (low && u.cd.F > 0 ? 6 : 1.5) : Math.min(6.8, (u.kit.A.ai.rng || u.kit.A.rng) * 0.72);
      gx = t.x;
      gz = t.z;
    }
    const d = t ? hyp(gx - u.x, gz - u.z) : 9;
    // зелье рядом — стоит сделать крюк
    const pot = w.props.find(p => p.potion && !p.dead && hyp(p.x - u.x, p.z - u.z) < 5);
    if (pot && (!t || d > 3)) {
      gx = pot.x;
      gz = pot.z;
      want = 0;
    }
    let nav = null;
    if ((t || pot) && hyp(gx - u.x, gz - u.z) > want) {
      nav = A.nextStep(u.x, u.z, gx, gz);
      if (!nav) nav = this.cross(gx, gz) || c;
    } else if (A.islands && !c.n) nav = this.cross(c.x, c.z) || c; // свой остров кончается
    let bx = 0,
      bz = 0,
      bs = 1e9;
    const cur = this.risk(u.x, u.z, 1),
      cd = hyp(u.x - c.x, u.z - c.z);
    for (let i = -1; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        dx = i < 0 ? 0 : D.sin(a),
        dz = i < 0 ? 0 : D.cos(a);
      let s = i < 0 ? 1.5 : 0;
      for (const [k, wt] of [
        [0.7, 1],
        [1.5, 0.8],
        [2.6, 0.35],
      ])
        s += this.risk(u.x + dx * k, u.z + dz * k, 1) * wt * (i < 0 ? 1 : 1);
      const nx = u.x + dx * 1.5,
        nz = u.z + dz * 1.5;
      s += (hyp(nx - c.x, nz - c.z) - cd) * Math.min(1.6, 0.35 + cd * 0.1) * (A.sudden ? 1.5 : 1);
      if (t) {
        if (nav && d > want + 0.5) s += (hyp(nx - nav.x, nz - nav.z) - hyp(u.x - nav.x, u.z - nav.z)) * 2.6;
        else {
          const nd = hyp(nx - gx, nz - gz);
          s += Math.abs(nd - want) * (melee ? 2 : 1.6);
          const l = d || 1;
          s -= ((dx * (gz - u.z)) / l - (dz * (gx - u.x)) / l) * this.strafe * (melee ? 0.5 : 1.6);
        }
      }
      if (s < bs) {
        bs = s;
        bx = dx;
        bz = dz;
      }
    }
    u.mx = bx;
    u.mz = bz;
    this.curRisk = cur;
    if (cur > 40 && w.live) {
      for (const k of ['F', 'E', 'B']) {
        const ab = u.kit[k];
        if (k !== 'B' && ab.ai.k !== 'move' && ab.ai.k !== 'gap') continue;
        if (!w.ready(u, k) || (k === 'B' && this.rnd() > 0.35)) continue;
        const p = this.safePoint(k === 'B' ? 4.4 : ab.rng);
        if (p && p.s < 18) {
          w.tryCast(u, k, p.x, p.z);
          break;
        }
      }
    }
  }
  // цель за разломом: «Скачок» на другой берег, а пока он перезаряжается — идём к трамплину
  cross(gx, gz) {
    const { u, w } = this,
      A = w.arena,
      mine = A.tileAt(u.x, u.z);
    if (!A.islands || !mine) return null;
    if (w.live && w.ready(u, 'B') && this.rnd() < 0.4 + this.L.use * 0.5) {
      const now = hyp(gx - u.x, gz - u.z);
      let best = null,
        bs = now - 1.2;
      for (const t of A.tiles) {
        if (t.state !== 'solid' || t.isl === mine.isl || hyp(t.x - u.x, t.z - u.z) > 4.5) continue;
        const s = hyp(t.x - gx, t.z - gz);
        if (s < bs && this.risk(t.x, t.z) < 14) {
          bs = s;
          best = t;
        }
      }
      if (best) {
        w.tryCast(u, 'B', best.x, best.z);
        return null;
      }
    }
    let pad = null,
      bd = 1e9;
    for (const t of A.tiles)
      if (t.isl === mine.isl && t.state === 'solid' && t.hz === 'pad') {
        const d = hyp(t.x - u.x, t.z - u.z);
        if (d < bd) {
          bd = d;
          pad = t;
        }
      }
    return pad ? A.nextStep(u.x, u.z, pad.x, pad.z) : null;
  }
  abilities() {
    const { u, w, tgt: t, L } = this;
    if (!t || u.busy || t.invuln > 0) return;
    const d = hyp(t.x - u.x, t.z - u.z);
    if (u.recast.F && this.recT !== u.recast.F) {
      this.recT = u.recast.F;
    } else if (u.recast.F && this.rnd() < 0.2 && this.risk(u.x, u.z) > 14) {
      const p = w.projs.find(p => p.u === u && p.look === 'icewave');
      if (p && this.risk(p.x, p.z) < 12) return w.tryCast(u, 'F', p.x, p.z);
    }
    const ks = ['R', 'Q', 'E', 'F'];
    for (let i = 3; i > 0; i--) {
      const j = (this.rnd() * (i + 1)) | 0;
      [ks[i], ks[j]] = [ks[j], ks[i]];
    } // детерминированный шаффл (мультиплеер-lockstep), не sort с компаратором
    for (const k of ks) {
      if (!w.ready(u, k) || u.recast[k] || this.rnd() > L.use) continue;
      const ab = u.kit[k],
        a = ab.ai,
        r = a.rng || ab.rng;
      let p = null;
      if (a.k === 'aim' && d < r * 0.92) p = this.lead(t, a.sp, ab.w + (a.lead || 0) * 0.5);
      else if (a.k === 'area' && d < r + 1) p = this.lead(t, 60, a.delay * (t.stun > 0 ? 0 : 0.8));
      else if (a.k === 'self' && d < a.r && d > (a.min || 0)) p = t;
      else if (a.k === 'self' && a.def && w.projs.some(q => !w.ally(q.own, u) && this.notice(q) && hyp(q.x - u.x, q.z - u.z) < 2.6)) p = t;
      else if (a.k === 'gap' && d < r + 1 && d > 1.8) {
        p = this.lead(t, a.line ? 16 : 14, 0.05);
        if (a.thru) {
          const l = d || 1;
          p = { x: p.x + ((p.x - u.x) / l) * 1.3, z: p.z + ((p.z - u.z) / l) * 1.3 };
        }
        const l = hyp(p.x - u.x, p.z - u.z),
          m = Math.min(1, ab.rng / l);
        if (this.risk(u.x + (p.x - u.x) * m, u.z + (p.z - u.z) * m) > 15) p = null;
      } else if (a.k === 'move') {
        if (a.hurt) {
          let h = 0;
          for (const e of u.hist) if (w.time - e.t < 2.5) h += e.d;
          if (h >= 4) p = this.safePoint(ab.rng, t, -0.6);
        } else if (a.near ? d < 2.4 : d < 2.3 && !u.kit.A.ai.k.includes('melee')) p = this.safePoint(ab.rng, t, -0.8);
        else if (a.gap && d > 6 && d < 11 && u.hp > 7) p = this.safePoint(ab.rng, t, 1);
        if (p && p.s > 14) p = null;
      }
      if (p) {
        w.tryCast(u, k, p.x, p.z);
        return;
      }
    }
  }
}
