import * as D from '../../shared/dmath.js';
import { CFG } from '../balance/balance.js';

export const HEX = 0.8;
export const SQ3 = Math.sqrt(3);
export const EXTRA = 3; // пустые кольца вокруг острова: там ледяная тропа может достроить землю
// пустые кольца вокруг острова: там ледяная тропа может достроить землю
export const sq = v => v * v;
export class Arena {
  constructor(rings, rnd = Math.random) {
    this.rings = rings;
    this.R = rings + EXTRA;
    this.tiles = [];
    this.map = new Map();
    this.rnd = rnd;
    this.dirty = new Set();
    this.temp = new Set(); // плитки с временным эффектом (лужи, разлитая лава)
    this.islands = 0;
    this.active = new Set();
    this.version = 0;
    this.time = 0;
    this.front = rings + 3;
    this.shrinkStart = CFG.arena.shrinkStart;
    this.tileHp = CFG.arena.tileHp;
    this.sudden = false;
    this.onFall = () => {};
    this.onWarn = () => {};
    const R = this.R,
      ph = rnd() * 9;
    for (let q = -R; q <= R; q++)
      for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        const x = HEX * SQ3 * (q + r / 2),
          z = HEX * 1.5 * r,
          d = D.hypot(x, z) / (HEX * SQ3 * 0.955),
          a = D.atan2(z, x);
        const order = d + D.sin(a * 3 + ph) * 0.7 + D.sin(a * 7 + ph * 2) * 0.35 + (rnd() - 0.5) * 0.9;
        const t = {
          i: this.tiles.length,
          q,
          r,
          x,
          z,
          d,
          order,
          hp: CFG.arena.tileHp,
          state: order < rings + 0.3 ? 'solid' : 'void',
          t: 0,
          y: 0,
          vy: 0,
          rx: 0,
          rz: 0,
          wx: 0,
          wz: 0,
          foot: 0,
          ice: 0,
          hz: null, // особый гекс карты: water | grass | ice | lava | hot | pad
          hz0: null,
          hzT: 0,
          isl: 0,
          seed: rnd(),
        };
        if (t.state === 'void') t.hp = 0;
        this.tiles.push(t);
        this.map.set(q + ',' + r, t);
      }
    this.nb = this.tiles.map(t =>
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, -1],
        [-1, 1],
      ]
        .map(([a, b]) => this.map.get(t.q + a + ',' + (t.r + b)))
        .filter(Boolean),
    );
    this.solidCount = this.tiles.filter(t => t.state === 'solid').length;
    this.total = this.solidCount;
  }
  tileAt(x, z) {
    const r = z / (HEX * 1.5),
      q = x / (HEX * SQ3) - r / 2;
    let rx = Math.round(q),
      rz = Math.round(r),
      ry = Math.round(-q - r);
    const dx = Math.abs(rx - q),
      dz = Math.abs(rz - r),
      dy = Math.abs(ry + q + r);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dz >= dy) rz = -rx - ry;
    return this.map.get(rx + ',' + rz);
  }
  solid(x, z) {
    const t = this.tileAt(x, z);
    return !!t && (t.state === 'solid' || t.state === 'warn');
  }
  safe(x, z) {
    const t = this.tileAt(x, z);
    return !!t && t.state === 'solid' && t.order < this.front - 1.1;
  }
  footing(x, z, r = 0.26) {
    return this.solid(x, z) || this.solid(x + r, z) || this.solid(x - r, z) || this.solid(x, z + r) || this.solid(x, z - r);
  }
  drop(t, delay) {
    if (t.state !== 'solid' && t.state !== 'warn') return;
    if (t.state === 'warn') t.t = Math.min(t.t, delay);
    else {
      t.state = 'warn';
      t.t = delay;
    }
    t.warn0 = delay;
    this.active.add(t);
    this.dirty.add(t);
    this.version++;
  }
  // amt=1 — трещина, 2 — сразу обрушить
  damage(x, z, r, amt = 1) {
    let n = 0;
    for (const t of this.tiles)
      if (t.state === 'solid' && !(t.hold > this.time) && sq(t.x - x) + sq(t.z - z) < sq(r + 0.2)) {
        t.hp -= amt;
        n++;
        this.dirty.add(t);
        if (t.hp <= 0) this.drop(t, 0.22 + this.rnd() * 0.3);
      }
    return n;
  }
  damageLine(x, z, dx, dz, len, w, amt) {
    for (const t of this.tiles)
      if (t.state === 'solid' && !(t.hold > this.time)) {
        const px = t.x - x,
          pz = t.z - z,
          k = px * dx + pz * dz;
        if (k > -0.3 && k < len && Math.abs(px * dz - pz * dx) < w) {
          t.hp -= amt;
          this.dirty.add(t);
          if (t.hp <= 0) this.drop(t, 0.15 + k * 0.03);
        }
      }
  }
  /** Укрепление (Атлант): трещины затягиваются, плитки, которые должны были рухнуть от ударов, встают на место, и dur секунд их нельзя повредить. Обвал острова по краю это не отменяет. */
  mend(x, z, r, dur) {
    let n = 0;
    for (const t of this.tiles)
      if (sq(t.x - x) + sq(t.z - z) < sq(r + 0.2)) {
        if (t.state === 'solid') {
          t.hp = this.tileHp;
          t.hold = this.time + dur;
          this.dirty.add(t);
          n++;
        } else if (t.state === 'warn' && t.order <= this.front - 1.2 && !t.ice) {
          t.state = 'solid';
          t.hp = this.tileHp;
          t.hold = this.time + dur;
          t.t = 0;
          this.active.delete(t);
          this.dirty.add(t);
          this.version++;
          n++;
        }
      }
    return n;
  }
  shatterCracked(x, z, r) {
    let n = 0;
    for (const t of this.tiles)
      if (t.state === 'solid' && !(t.hold > this.time) && t.hp <= 1 && t.hp < this.tileHp && sq(t.x - x) + sq(t.z - z) < r * r) {
        this.drop(t, 0.15 + D.hypot(t.x - x, t.z - z) * 0.05);
        n++;
      }
    return n;
  }
  freeze(x, z, r, dur) {
    // достроить лёд над пустотой
    for (const t of this.tiles)
      if (sq(t.x - x) + sq(t.z - z) < r * r) {
        if (t.state === 'void' || t.state === 'falling') {
          t.state = 'solid';
          t.hp = 1;
          t.ice = dur;
          t.hz = t.hz0 = null;
          this.temp.delete(t);
          t.y = -0.6;
          t.vy = 0;
          t.rx = t.rz = t.wx = t.wz = 0;
          t.rise = 1;
          this.active.add(t);
          this.version++;
        } else if (t.ice) t.ice = dur;
        this.dirty.add(t);
      }
  }
  setHazard(t, type, dur) {
    if (t.hz0 === 'pad') return;
    t.hz = type;
    t.hzT = dur;
    this.temp.add(t);
    this.dirty.add(t);
  }
  /** Точка приземления трамплина: сама плитка, а если её уже нет — ближайшая целая на том же острове (или любая). */
  landing(to) {
    if (!to) return null;
    const ok = t => t.state === 'solid' && t.order < this.front - 0.6;
    if (ok(to)) return to;
    let best = null,
      bd = 1e9;
    for (const t of this.tiles)
      if (ok(t)) {
        const d = sq(t.x - to.x) + sq(t.z - to.z) + (t.isl === to.isl ? 0 : 1000);
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
    return best;
  }
  /** Куда тянуться боту: центр безопасной части своего острова (на сплошной карте — общий центр). */
  home(x, z) {
    if (!this.islands) return this.centroid();
    const s = this.tileAt(x, z);
    let sx = 0,
      sz = 0,
      n = 0;
    if (s)
      for (const t of this.tiles)
        if (t.isl === s.isl && t.state === 'solid' && t.order < this.front - 0.8) {
          sx += t.x;
          sz += t.z;
          n++;
        }
    if (n) return { x: sx / n, z: sz / n, n };
    const far = this.landing({ x, z, isl: -1, state: 'void' });
    return far ? { x: far.x, z: far.z, n: 0 } : { x: 0, z: 0, n: 0 };
  }
  step(dt, feet = []) {
    this.time += dt;
    for (const t of this.temp) {
      t.hzT -= dt;
      if (t.hzT <= 0) {
        t.hz = t.hz0;
        this.temp.delete(t);
        this.dirty.add(t);
      }
    }
    const T = this.time - this.shrinkStart;
    if (T > 0) {
      const fast = ((this.rings - 2.6) / 110) * CFG.arena.shrinkSpeed;
      this.front = this.rings + 0.8 - T * fast;
      if (this.front < 3.4) {
        this.sudden = true;
        this.front = Math.max(-1, 3.4 - (T - (this.rings - 2.6) / fast) * 0.085 * CFG.arena.shrinkSpeed);
      }
      this.acc = (this.acc || 0) + dt;
      if (this.acc > 0.12) {
        this.acc = 0;
        for (const t of this.tiles)
          if (t.state === 'solid' && t.order > this.front && !t.ice) this.drop(t, CFG.arena.warnDelay + this.rnd() * 0.9);
      }
    }
    if (this.sudden)
      for (const p of feet) {
        const t = this.tileAt(p.x, p.z);
        if (t && t.state === 'solid') {
          t.foot += dt;
          if (t.foot > 0.55 && t.hp > 1) {
            t.hp = 1;
            this.dirty.add(t);
          }
          if (t.foot > 1.15) this.drop(t, 0.45);
        }
      }
    for (const t of this.active) {
      if (t.state === 'warn') {
        t.t -= dt;
        if (t.t <= 0) {
          t.state = 'falling';
          t.vy = 0;
          t.hp = 0;
          t.ice = 0;
          t.wx = (this.rnd() - 0.5) * 2.4;
          t.wz = (this.rnd() - 0.5) * 2.4;
          this.version++;
          this.onFall(t);
        }
      } else if (t.state === 'falling') {
        t.vy -= 17 * dt;
        t.y += t.vy * dt;
        t.rx += t.wx * dt;
        t.rz += t.wz * dt;
        if (t.y < -34) {
          t.state = 'void';
          this.active.delete(t);
        }
      } else {
        if (t.rise) {
          t.y += dt * 5;
          if (t.y >= 0) {
            t.y = 0;
            t.rise = 0;
          }
        }
        if (t.ice) {
          t.ice -= dt;
          if (t.ice <= 0) this.drop(t, 0.5);
        } else if (!t.rise) this.active.delete(t);
      }
      this.dirty.add(t);
    }
  }
  // шаг к цели по твёрдым плиткам (BFS), если напрямую — пропасть; лаву по возможности обходим
  nextStep(x, z, gx, gz) {
    return this.path(x, z, gx, gz, true) || this.path(x, z, gx, gz, false);
  }
  path(x, z, gx, gz, avoid) {
    const s = this.tileAt(x, z),
      g = this.tileAt(gx, gz);
    if (!s || !g || s === g) return { x: gx, z: gz };
    const bad = t => avoid && (t.hz === 'lava' || t.hz === 'hot');
    const d = D.hypot(gx - x, gz - z),
      n = Math.ceil(d / 0.5);
    let clear = true;
    for (let i = 1; i <= n; i++) {
      const px = x + ((gx - x) * i) / n,
        pz = z + ((gz - z) * i) / n;
      if (!this.solid(px, pz) || bad(this.tileAt(px, pz))) {
        clear = false;
        break;
      }
    }
    if (clear) return { x: gx, z: gz };
    const prev = new Map([[g, g]]),
      Q = [g];
    for (let i = 0; i < Q.length; i++)
      for (const n of this.nb[Q[i].i])
        if (!prev.has(n) && (n === s || (n.state === 'solid' && !bad(n)))) {
          prev.set(n, Q[i]);
          if (n === s) {
            let a = prev.get(s);
            const b = prev.get(a);
            if (b) a = b;
            return { x: a.x, z: a.z };
          }
          Q.push(n);
        }
    return null;
  }
  centroid() {
    let x = 0,
      z = 0,
      n = 0;
    for (const t of this.tiles)
      if (t.state === 'solid' && t.order < this.front - 0.8) {
        x += t.x;
        z += t.z;
        n++;
      }
    return n ? { x: x / n, z: z / n, n } : { x: 0, z: 0, n: 0 };
  }
}
