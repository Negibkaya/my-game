import { HEROES } from '../../../content/heroes/index.js';
import { hyp } from '../math.js';
import { KD } from '../constants.js';
import { kbDistance } from '../knockback.js';

/** Статусы, урон, лечение, смерть. Подмешивается в World.prototype. */
export const statusesMethods = {
  // ---------- урон и статусы ----------
  apply(t, o, s) {
    // «Стойкость» (Атлант): контроль не берёт
    if (t.anchor > 0 && (o.stun || o.root || o.slow || o.sleep || o.confuse || o.fear || o.disarm))
      o = { ...o, stun: 0, root: 0, slow: null, sleep: 0, confuse: 0, fear: 0, disarm: 0 };
    if (o.stun) {
      t.stun = Math.max(t.stun, o.stun);
      this.interrupt(t);
      if (!t.leap && !t.dash?.forced) t.dash = null;
      this.fx.snd('stun', t.x, t.z);
    }
    if (o.root) t.root = Math.max(t.root, o.root);
    if (o.sil) t.sil = Math.max(t.sil, o.sil);
    if (o.disarm) t.disarm = Math.max(t.disarm, o.disarm);
    if (o.slow) {
      const [m, d] = o.slow;
      if (m <= t.slowM || t.slowT <= 0) {
        t.slowM = m;
        t.slowT = Math.max(t.slowT, d);
      }
    }
    if (o.shock) {
      t.shock = o.shock;
      t.shockBy = s;
    }
    if (o.sleep) {
      t.sleep = o.sleep;
      t.stun = Math.max(t.stun, o.sleep);
      this.interrupt(t);
      t.dash = null;
    }
    if (o.confuse) t.confuse = Math.max(t.confuse, o.confuse);
    // новые состояния (systems/states.js)
    if (o.wet) t.wet = Math.max(t.wet, o.wet);
    if (o.bleed) {
      t.bleed = Math.max(t.bleed, o.bleed);
      t.bleedBy = s;
    }
    if (o.fear) {
      t.fear = Math.max(t.fear, o.fear);
      t.fearSrc = o.fx != null ? { x: o.fx, z: o.fz } : s;
      if (!t.leap && !t.dash?.forced) t.dash = null;
    }
    if (o.blind) t.blind = Math.max(t.blind, o.blind);
    if (o.vuln) t.vuln = Math.max(t.vuln, o.vuln);
    if (o.prey) {
      t.prey = Math.max(t.prey, o.prey);
      t.preyBy = s;
      t.invis = 0;
    }
    if (o.toxin) this.poison(t, s, o.toxin, o.toxinT);
  },
  haste(u, m, d) {
    const pm = (u.own || u)._pmul;
    if (pm) d *= pm.dur;
    u.hasteM = Math.max(u.hasteT > 0 ? u.hasteM : 1, m);
    u.hasteT = Math.max(u.hasteT, d);
  },
  interrupt(u) {
    u.casting = null;
    if (u.channel) {
      const c = u.channel;
      u.channel = null;
      u.invuln = 0;
      c.stop?.();
    }
  },
  hit(src, t, o) {
    const s = src.own || src;
    if (t.dead || t.own || this.ally(s, t) || t.invuln > 0 || t.y < -2) return false;
    let d = (o.dmg || 0) * (o.dmgMul ?? s._dmgMul ?? 1); // множитель урона из админ-балаанса (на способность)
    if (d > 0 && t.rotT > 0 && t.rotBy === s && !o.dot && o.ab) d += 1;
    if (d > 0 && t.sleep > 0 && !o.dot && !o.sleep) {
      if (o.ab) d *= 2; // обычная атака будит, но всегда бьёт на 1
      t.sleep = 0;
      t.stun = 0;
      this.fx.nimWake(t);
    } // будящий удар
    if (d > 0 && s.doubleT > 0) d *= 2; // руна двойного урона: ×2 на весь исходящий урон
    if (d > 0 && t.vuln > 0 && !o.dot) d *= 1.5; // «Хрупкость»
    if (o.ab && t.shock > 0 && t.shockBy === s) {
      t.shock = 0;
      const wet = t.wet > 0; // мокрого шок бьёт сильнее: оглушение 1,4 с и +1 урона
      o = { ...o, stun: Math.max(o.stun || 0, wet ? 1.4 : 0.8) };
      if (wet) {
        t.wet = 0;
        if (d > 0) d += 1;
      }
      this.fx.burst(t.x, 1, t.z, wet ? '#8fe9ff' : '#ffe27a', wet ? 24 : 14, { sp: 5 });
    }
    if (o.frost) this.frost(s, t, o.frost);
    let soaked = 0;
    if (d > 0 && t.shield > 0) {
      // щит впитывает урон (Атлант)
      soaked = Math.min(t.shield, d);
      t.shield -= soaked;
      d -= soaked;
      this.fx.text(t, soaked, 'shield', s);
      this.fx.burst(t.x, 1.3 + t.y, t.z, '#8ec5ff', 6, { sp: 3 });
      if (t.shield <= 0) t.shieldT = 0;
    }
    if (d > 0) {
      t.hp -= d;
      t.flash = 0.13;
      t.lastBy = s;
      t.lastT = this.time;
      t.hist.push({ t: this.time, d });
      s.dmgDone += d;
      this.fx.text(t, d, o.dot ? 'dot' : '', s);
      if (!o.quiet) {
        this.fx.burst(t.x, 1 + t.y, t.z, HEROES[s.hero].c, 7, { sp: 4, sz: 0.22, l: 0.35 });
        this.fx.snd('hit', t.x, t.z);
      }
    } else if (o.kb || o.stun || soaked) {
      t.lastBy = s;
      t.lastT = this.time;
    }
    this.apply(t, o, s);
    const kb = o.kb;
    if (kb) {
      let dx = o.dx,
        dz = o.dz;
      if (dx == null) {
        dx = t.x - (o.fx ?? src.x);
        dz = t.z - (o.fz ?? src.z);
        const l = hyp(dx, dz) || 1;
        dx /= l;
        dz /= l;
      }
      this.push(t, dx, dz, kbDistance(kb * (o.kbMul ?? s._pmul?.kb ?? 1) * (t.vuln > 0 ? 1.4 : 1), t.hp, t.max));
    }
    if (t.hp <= 0) this.kill(t, s, 'hit');
    return true;
  },
  push(t, dx, dz, dist) {
    if (t.anchor > 0) {
      this.fx.burst(t.x, 0.3, t.z, '#e0b25a', 5, { sp: 2, up: 1.5 }); // «Стойкость»: с места не сдвинуть
      return;
    }
    if (t.leap) return;
    if (t.dash) t.dash = null;
    t.vx += dx * dist * this.kbScale * KD;
    t.vz += dz * dist * this.kbScale * KD;
  },
  frost(s, t, dur) {
    if (t.wet > 0) {
      // мокрого лёд берёт сразу: оглушение без второго удара
      t.wet = 0;
      this.apply(t, { stun: 1.2 }, s);
      t.ice = 1;
      t.frost = 0;
      t.frostLock = this.time + 0.35;
      this.fx.burst(t.x, 0.8, t.z, '#dff8ff', 22, { sp: 4 });
      return;
    }
    if (t.frost > 0 && t.frostLock <= this.time) {
      this.apply(t, { stun: 1 }, s);
      t.ice = 1;
      t.frost = 0;
      this.fx.burst(t.x, 0.8, t.z, '#dff8ff', 16, { sp: 4 });
    } else {
      t.frost = dur;
      t.frostLock = this.time + 0.35;
      this.apply(t, { slow: [0.68, dur] }, s);
    }
  },
  heal(u, n) {
    u = u.own || u;
    const h = Math.min(n, u.max - u.hp);
    if (h > 0.05) {
      u.hp += h;
      this.fx.text(u, h, 'heal');
      this.fx.burst(u.x, 1, u.z, '#8dff9e', 8, { sp: 1.5, up: 3 });
    }
  },
  kill(u, by, cause) {
    if (u.dead) return;
    u.dead = true;
    u.hp = Math.max(0, u.hp);
    if (!by && u.lastBy && this.time - u.lastT < 6) by = u.lastBy;
    if (by === u) by = null;
    this.interrupt(u);
    u.dash = u.leap = null;
    if (by) by.kills++;
    if (u.clone) this.endClone(u);
    this.fx.death(u, cause);
    this.onKill(u, by, cause);
  },
};
