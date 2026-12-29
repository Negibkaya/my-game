import { BLINK } from '../../../content/heroes/index.js';
import { ULT_AT } from '../constants.js';
import * as D from '../../../shared/dmath.js';
import { pmulFor } from '../../balance/balance.js';

/** Применение способностей. Подмешивается в World.prototype. */
export const castingMethods = {
  // ---------- применение ----------
  ready(u, k) {
    const ab = k === 'B' ? BLINK : u.kit[k];
    if (u.dead || !this.live) return false;
    if (u.recast[k]) return u.stun <= 0;
    if (u.cd[k] > 0 || (k === 'R' && this.time < ULT_AT)) return false;
    if (u.falling) return k === 'B';
    if (u.stun > 0 || u.lift > 0 || u.casting || u.channel || u.leap || (u.dash && k !== 'B') || u.dash?.forced) return false;
    if (k === 'A') return u.disarm <= 0;
    if (k !== 'B' && u.sil > 0) return false;
    if (u.root > 0 && ab.move) return false;
    return true;
  },
  tryCast(u, k, x, z) {
    if (!this.ready(u, k)) return false;
    if (u.hz === 'grass') u.reveal = 0.9; // из травы выдаёт любое действие
    if (u.recast[k]) {
      const f = u.recast[k];
      delete u.recast[k];
      f(x, z);
      return true;
    }
    if (k === 'B') {
      const a = this.aim(u, x, z, { pt: 1, rng: u.falling ? 5.6 : 4.2 });
      u.cd.B = BLINK.cd;
      this.teleport(u, a.x, a.z);
      u.invis = 0;
      this.fx.snd('blink', a.x, a.z);
      return true;
    }
    const ab = u.kit[k];
    let cd = ab.cd;
    if (k === 'A') {
      u.atkN++;
      u.atkReset = 2.4;
      if (u.atkN >= (ab.n || 4)) {
        u.atkN = 0;
        cd = Math.max(cd, 2.4);
      }
    }
    u.cd[k] = cd;
    u.cdMax = { ...u.cdMax, [k]: cd };
    this.start(u, k, ab, x, z);
    if (k !== 'A' && u.invis > 0) u.reveal = 0.7;
    const c = u.clone;
    if (c && k !== 'R') {
      c.casting = null;
      c.dash = null;
      this.start(c, k, ab, x, z);
    }
    return true;
  },
  start(u, k, ab, x, z) {
    const a = this.aim(u, x, z, ab),
      [n, d] = ab.act || ['cast', 0.45],
      w = ab.w ?? 0.12;
    u.face = D.atan2(a.dx, a.dz);
    u.act = { n, k, t: 0, w, d, alt: (u.alt = !u.alt) }; // k — настоящий слот способности: визуал его не угадывает
    u.casting = { k, ab, x, z, t: w, mv: ab.mv ?? (k === 'A' ? 0.7 : 0.4) };
    if (w > 0.3) this.fx.charge(u, w);
    if (ab.tele) this.fx.teleLine(u, ab.tele[0], ab.tele[1], w);
    if (w <= 0) this.fire(u);
  },
  fire(u) {
    const c = u.casting;
    u.casting = null;
    let a = this.aim(u, c.x, c.z, c.ab);
    if (u.blind > 0) a = this.blurAim(u, a, c.ab); // слепой стреляет и бьёт мимо
    this.fx.snd(c.ab.s || (c.k === 'A' ? 'shot' : 'cast'), u.x, u.z);
    const pm = pmulFor(u.hero, c.k);
    u._pmul = pm;
    u._dmgMul = pm.dmg;
    // номер взмаха обычной атаки: ящики ломаются только ими, и один взмах (даже из трёх дробин) — один урон
    this.atk = c.k === 'A' ? ++this.atkSeq : 0;
    this.slot = c.k; // снаряды этого каста помечаются слотом (p.k)
    c.ab.fn(this, u, a);
    this.slot = null;
    this.atk = 0;
    // событие castRelease: вид сравнивает объект по ссылке, поэтому эффект выпуска играет ровно один раз (и только если способность не прервали)
    if ((c.ab.w ?? 0.12) > 0) u.rel = { k: c.k };
    if (c.k !== 'A') u.charged = true;
  },
};
