import { hyp, cl } from '../math.js';
import { segNear, segCross } from '../geometry.js';
import * as D from '../../../shared/dmath.js';
import { HEROES } from '../../../content/heroes/index.js';
import { KD, FALL_DEATH } from '../constants.js';

/** Тик симуляции: юниты, столкновения, снаряды. Подмешивается в World.prototype. */
export const simulationMethods = {
  // ---------- шаг ----------
  step(dt) {
    if (this.live) {
      this.time += dt;
      if (this.time >= this.runeNext) this.spawnRune();
      this.mapStep(dt);
      this.mineStep(dt);
      this.teslaStep(dt);
      this.potionStep(dt);
    }
    for (let i = this.timers.length; i--;) {
      const T = this.timers[i];
      T.t -= dt;
      if (T.t <= 0) {
        this.timers.splice(i, 1);
        T.fn();
      }
    }
    for (const u of [...this.units]) if (!u.dead) this.unitStep(u, dt);
    const L = this.units.filter(u => !u.dead && !u.falling && !u.leap && u.y < 1 && !u.own);
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < L.length; j++) {
        const a = L[i],
          b = L[j],
          dx = b.x - a.x,
          dz = b.z - a.z,
          d = hyp(dx, dz) || 0.01,
          o = a.r + b.r - d;
        if (o > 0) {
          const k = o / d / 2;
          a.x -= dx * k;
          a.z -= dz * k;
          b.x += dx * k;
          b.z += dz * k;
        }
      }
    for (const o of [...this.areas]) {
      o.t -= dt;
      if (o.t <= 0) {
        this.areas.splice(this.areas.indexOf(o), 1);
        o.v?.end();
        if (!(o.own.dead && o.chan)) this.boom(o);
      }
    }
    for (const o of [...this.zones]) {
      o.t -= dt;
      if (o.follow) {
        o.x = o.follow.x;
        o.z = o.follow.z;
      }
      const dead = o.t <= 0 || (o.follow && o.follow.dead);
      if (!dead) {
        if (o.dmgMul != null) o.own._dmgMul = o.dmgMul;
        if (o._pmul) o.own._pmul = o._pmul;
        for (const t of this.foes(o.u)) if (t.y < 1.6 && !t.falling && hyp(t.x - o.x, t.z - o.z) < o.r + 0.2) o.on?.(t, dt);
        o.step?.(dt);
      }
      o.v.update(dt, o);
      if (dead) {
        this.zones.splice(this.zones.indexOf(o), 1);
        if (o._pmul) o.own._pmul = o._pmul;
        o.v.end();
        o.end?.();
      }
    }
    for (const o of [...this.walls]) {
      o.t -= dt;
      if (o.block)
        for (const t of this.foes(o.u))
          if (!t.leap && !t.falling) {
            const c = segNear(t.x, t.z, o);
            if (c.d < 0.75) {
              if (!o.hit.has(t)) {
                o.hit.add(t);
                this.hit(o.u, t, { dmg: 1, ab: true, root: 0.6 });
              }
              const l = c.d || 1;
              t.x += ((t.x - c.x) / l) * (0.75 - c.d);
              t.z += ((t.z - c.z) / l) * (0.75 - c.d);
            }
          }
      o.v.update(dt, o);
      if (o.t <= 0) {
        this.walls.splice(this.walls.indexOf(o), 1);
        o.v.end();
      }
    }
    for (const o of [...this.portals]) {
      o.t -= dt;
      for (const u of this.units)
        if (!u.dead && !u.falling && u.portT <= 0)
          for (const [a, b] of [
            [o.a, o.b],
            [o.b, o.a],
          ])
            if (hyp(u.x - a.x, u.z - a.z) < 0.75) {
              u.portT = 1.2;
              const vx = u.vx,
                vz = u.vz;
              this.teleport(u, b.x, b.z);
              u.vx = vx;
              u.vz = vz;
              break;
            }
      o.v.update(dt, o);
      if (o.t <= 0) {
        this.portals.splice(this.portals.indexOf(o), 1);
        o.v.end();
      }
    }
    for (const p of [...this.projs]) this.projStep(p, dt);
    for (const p of this.props)
      if (!p.dead && !p.rune && !this.arena.footing(p.x, p.z)) {
        p.dead = true;
        this.fx.propFall(p);
      } // руны не падают: парящая руна висит над пустотой
    if (this.live) this.arena.step(dt, L);
  },
  unitStep(u, dt) {
    for (const k in u.cd) if (u.cd[k] > 0) u.cd[k] -= dt * this.cdRate(u, k);
    for (const k of [
      'stun',
      'root',
      'sil',
      'disarm',
      'slowT',
      'hasteT',
      'shock',
      'burn',
      'frost',
      'rotT',
      'invis',
      'reveal',
      'invuln',
      'reflect',
      'flash',
      'portT',
      'doubleT',
      'eggT',
      'sleep',
      'confuse',
      'ninet',
      'wet',
      'bleed',
      'fear',
      'blind',
      'shieldT',
      'flock',
      'anchor',
      'vuln',
      'toxinT',
      'prey',
    ])
      if (u[k] > 0) u[k] -= dt;
    if (u.shieldT <= 0) u.shield = 0;
    if (u.toxinT <= 0) u.toxin = 0;
    if (u.stun <= 0) u.ice = 0;
    if (u.slowT <= 0) u.slowM = 1;
    if (u.hasteT <= 0) u.hasteM = 1;
    if (u.atkReset > 0 && (u.atkReset -= dt) <= 0) u.atkN = 0;
    if (u.hist.length && this.time - u.hist[0].t > 3) u.hist.shift();
    if (u.mark && u.mark.t < this.time) u.mark = null;
    if (u.act && (u.act.t += dt) > u.act.d) u.act = null;
    if (u.life && (u.life -= dt) <= 0) {
      this.endClone(u.own);
      return;
    }
    if (u.falling) {
      u.vy -= 13 * dt;
      u.y += u.vy * dt;
      u.x += u.vx * dt;
      u.z += u.vz * dt;
      u.vx *= 0.98;
      u.vz *= 0.98;
      if (u.y < FALL_DEATH) {
        if (u.own) this.endClone(u.own);
        else this.kill(u, null, 'fall');
      }
      return;
    }
    if (u.flock > 0) u.hz = null; // стая летит: лава, вода и каток не действуют
    else this.terrainStep(u, dt);
    if (u.dead) return;
    this.statesStep(u, dt);
    if (u.dead) return;
    if (u.casting) {
      const c = u.casting;
      if (!u.own) {
        u.face = D.atan2(c.x - u.x, c.z - u.z);
      }
      if ((c.t -= dt) <= 0) this.fire(u);
    }
    if (u.channel) {
      const c = u.channel;
      c.t += dt;
      if (c.dmgMul != null) u._dmgMul = c.dmgMul;
      if (c._pmul) u._pmul = c._pmul;
      c.tick?.(dt, c);
      if (u.channel === c && c.t >= c.d) {
        u.channel = null;
        u.invuln = 0;
        c.end?.();
      }
    }
    if (u.lift > 0) {
      u.lift -= dt;
      const k = 1 - u.lift / u.liftMax;
      u.y = D.sin(Math.min(1, k * 1.15) * Math.PI) * 1.7;
      if (u.lift <= 0) {
        u.y = 0;
        u.liftEnd?.();
        u.liftEnd = null;
      }
      u.x += u.vx * dt;
      u.z += u.vz * dt;
      u.vx *= 0.97;
      u.vz *= 0.97;
      return;
    }
    if (u.leap) {
      const L = u.leap;
      L.t += dt;
      const k = Math.min(1, L.t / L.d);
      u.x = L.x0 + (L.x - L.x0) * k;
      u.z = L.z0 + (L.z - L.z0) * k;
      u.y = L.h * 4 * k * (1 - k);
      if (k >= 1) {
        u.leap = null;
        u.y = 0;
        this.fx.dust(u.x, u.z, 10);
        L.land?.();
      }
      return;
    }
    if (u.dash) {
      const D = u.dash,
        s = Math.min(D.left, D.sp * dt);
      u.x += D.dx * s;
      u.z += D.dz * s;
      D.left -= s;
      if (D.trail) this.fx.burst(u.x, 0.6, u.z, D.trail, 2, { sp: 0.8, l: 0.4, sz: 0.4 });
      D.step?.();
      if (D.on)
        for (const t of this.foes(u))
          if (!D.hits.has(t) && t.y < 1.5 && !t.falling && hyp(t.x - u.x, t.z - u.z) < 1.15) {
            D.hits.add(t);
            if (D.dmgMul != null) (u.own || u)._dmgMul = D.dmgMul;
            if (D._pmul) (u.own || u)._pmul = D._pmul;
            D.on(t);
            if (D.stop) {
              D.left = 0;
              break;
            }
          }
      if (this.collide(u) && !D.ghost) D.left = 0;
      if (D.left <= 0.001 && u.dash === D) {
        u.dash = null;
        D.end?.();
      }
      if (u.dash) return;
    } else {
      const kn = hyp(u.vx, u.vz),
        ctl = 1 - Math.min(0.85, kn / 9);
      let sp =
        u.speed * (u.slowT > 0 ? u.slowM : 1) * (u.hasteT > 0 ? u.hasteM : 1) * (u.casting ? u.casting.mv : u.channel ? u.channel.mv : 1);
      // особые гексы и буран
      const icy = u.hz === 'ice';
      sp *= u.hz === 'water' ? (HEROES[u.hero].waterborn ? 1.2 : 0.6) : u.hz === 'lava' ? 0.72 : icy ? 1.12 : 1;
      if (u.fear > 0) sp *= 1.1; // от страха бегут быстрее
      if (this.ev?.state === 'on' && this.ev.id === 'blizzard') sp *= 0.82;
      if (u.stun > 0 || u.root > 0 || !this.live) sp = 0;
      const scared = u.fear > 0, // страх: стик игнорируется, бежим от источника
        mx = scared ? u.flx : u.mx,
        mz = scared ? u.flz : u.mz,
        m = hyp(mx, mz),
        k = 1 - D.exp(-dt * (icy && u.root <= 0 ? 1.9 : 16)),
        n = (m > 1 ? 1 / m : 1) * (u.confuse > 0 && !scared ? -1 : 1);
      u.mvx += (mx * n * sp - u.mvx) * k;
      u.mvz += (mz * n * sp - u.mvz) * k;
      u.x += (u.mvx * ctl + u.vx) * dt;
      u.z += (u.mvz * ctl + u.vz) * dt;
      const f = D.exp(-KD * (icy ? 0.55 : 1) * dt);
      u.vx *= f;
      u.vz *= f;
      if (kn > 6) this.fx.burst(u.x, 0.15, u.z, '#d9cdb8', 1, { sp: 0.8, add: 0, l: 0.5, sz: 0.5 });
      if (!u.casting && !u.channel && !u.act && m > 0.1 && u.stun <= 0) {
        let d = D.atan2(mx, mz) - u.face;
        d = D.atan2(D.sin(d), D.cos(d));
        u.face += d * (1 - D.exp(-dt * 14));
      }
      if (!(u.flock > 0)) this.collide(u);
    }
    if (u.flock > 0) u.coy = 0;
    else if (!this.arena.footing(u.x, u.z)) {
      if ((u.coy += dt) > (HEROES[u.hero].hover || 0.07)) {
        u.falling = true;
        u.vy = -1;
        u.vx = u.vx * 0.6 + u.mvx * 0.5;
        u.vz = u.vz * 0.6 + u.mvz * 0.5;
        this.interrupt(u);
        this.fx.snd('fall', u.x, u.z);
        if (u.own) this.endClone(u.own);
      }
    } else u.coy = 0;
  },
  collide(u) {
    let h = false;
    for (const p of this.props)
      if (!p.dead && !p.potion && !p.mine) {
        const dx = u.x - p.x,
          dz = u.z - p.z,
          d = hyp(dx, dz) || 0.01,
          o = u.r * 0.8 + p.r - d;
        if (o > 0) {
          u.x += (dx / d) * o;
          u.z += (dz / d) * o;
          h = true;
        }
      }
    return h;
  },
  projStep(p, dt) {
    p.t += dt;
    let end = false,
      sp = p.sp;
    const own = p.own;
    for (const z of this.zones) if (z.freezeProj && !this.ally(z.own, own) && hyp(p.x - z.x, p.z - z.z) < z.r) sp = 0;
    if (p.homing && sp) {
      let b,
        bd = 9;
      for (const t of this.foes(own)) {
        const d = hyp(t.x - p.x, t.z - p.z),
          dot = ((t.x - p.x) * p.dx + (t.z - p.z) * p.dz) / (d || 1);
        if (d < bd && dot > 0.1 && !(t.invis > 0 && t.reveal <= 0)) {
          bd = d;
          b = t;
        }
      }
      if (b) {
        const a = D.atan2(p.dx, p.dz);
        let d = D.atan2(b.x - p.x, b.z - p.z) - a;
        d = D.atan2(D.sin(d), D.cos(d));
        const n = a + cl(d, -p.homing * dt, p.homing * dt);
        p.dx = D.sin(n);
        p.dz = D.cos(n);
      }
    }
    if (p.back) {
      const dx = p.u.x - p.x,
        dz = p.u.z - p.z,
        d = hyp(dx, dz);
      p.dx = dx / d;
      p.dz = dz / d;
      if (d < 0.8 || own.dead) {
        p.catch?.();
        return this.endProj(p, false);
      }
    }
    const st = sp * dt,
      ox = p.x,
      oz = p.z;
    p.x += p.dx * st;
    p.z += p.dz * st;
    p.go += st;
    for (const o of this.portals)
      if (!p.ported)
        for (const [a, b] of [
          [o.a, o.b],
          [o.b, o.a],
        ])
          if (hyp(p.x - a.x, p.z - a.z) < 0.8) {
            p.x = b.x;
            p.z = b.z;
            p.ported = 1;
            break;
          }
    for (const w of this.walls)
      if (!this.ally(w.own, own) && w.block && p.y < 2 && segCross(ox, oz, p.x, p.z, w)) {
        this.endProj(p, true);
        return;
      } else if (w.own === own && w.boost && !p.boosted && segCross(ox, oz, p.x, p.z, w)) {
        p.boosted = 1;
        p.dmg += 1.5;
        p.rng += 7;
        p.sp *= 1.35;
        this.fx.burst(p.x, 1, p.z, '#ffe27a', 12, { sp: 4 });
      }
    p.step?.(p, dt);
    if (sp && !p.noHit)
      for (const t of this.foes(own))
        if (!p.hits.has(t) && t.y < 1.5 && t.y > -1.4 && hyp(t.x - p.x, t.z - p.z) < p.r + t.r) {
          if (t.reflect > 0 && !p.noRefl) {
            p.own = t;
            p.u = t;
            p.dx *= -1;
            p.dz *= -1;
            p.go = 0;
            p.back = false;
            p.boom = false;
            p.hits.clear();
            this.fx.burst(p.x, 1, p.z, '#8fe9ff', 14, { sp: 5 });
            this.fx.snd('reflect', p.x, p.z);
            return;
          }
          p.hits.add(t);
          if (t.invuln > 0) continue;
          if (p.dmgMul != null) own._dmgMul = p.dmgMul;
          if (p._pmul) own._pmul = p._pmul;
          if (p.on) p.on(t, p);
          else this.hit(p.u, t, { dx: p.dx, dz: p.dz, ...p.h, dmg: p.dmg, dmgMul: p.dmgMul, kbMul: p.kbMul });
          if (!p.pierce) {
            end = true;
            break;
          }
        }
    if (p.eat)
      for (const q of this.projs)
        if (!this.ally(q.own, own) && !q.eat && hyp(q.x - p.x, q.z - p.z) < p.r + q.r + 0.2) this.endProj(q, true);
    // thru — снаряд проходит насквозь и не останавливается, но пропы (в т.ч. руны) на пути дамажит; иначе чакрам Нокса летал сквозь руны без урона
    if (!end)
      for (const o of this.props)
        if (!o.dead && !o.potion && hyp(o.x - p.x, o.z - p.z) < o.r + p.r * 0.7) {
          if (!p.pbrk?.has(o)) {
            this.hurtProp(o, p.pierce ? 3 : 1, p.u, p.pierce ? Math.max(3, p.dmg || 0) : Math.max(1, p.dmg || 0), p.atk);
            (p.pbrk ??= new Set()).add(o);
          }
          if (!p.pierce && !p.thru) {
            end = true;
            break;
          }
        }
    if (!end && p.go >= p.rng) {
      if (p.boom && !p.back) {
        p.back = true;
        p.hits.clear();
        p.pbrk?.clear();
      } else if (!p.back) end = true;
    } // обратный путь бьёт снова — как юнитов (hits), так и пропы (pbrk)
    if (end) this.endProj(p, true);
    else p.v.update(dt, p);
  },
  endProj(p, fx) {
    const i = this.projs.indexOf(p);
    if (i < 0) return;
    this.projs.splice(i, 1);
    if (p._pmul) p.own._pmul = p._pmul;
    p.v.end(fx);
    p.end?.(p);
  },
};
