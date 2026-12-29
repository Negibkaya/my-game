import * as D from '../../../shared/dmath.js';
import { hyp } from '../math.js';

/**
 * Новые состояния пяти героев «Прилива» (Нерея, Атлант, Рысь, Кар, Мухомор).
 * Подмешивается в World.prototype. Только dmath и rnd мира — иначе онлайн-бой разойдётся.
 *
 *  wet     — «Мокрый»: огонь гаснет, лёд замораживает с первого раза, шок оглушает на 1,4 с и бьёт на +1 (statuses.js)
 *  bleed   — кровотечение: 1 урона за каждые BLEED_STEP метров пути (бег, отброс, рывок); у «добычи» кровь идёт в 1,5 раза быстрее
 *  prey    — добыча: невидимость и трава не скрывают
 *  fear    — страх: герой бежит прочь от источника (fearSrc) и не слушается стика; способности доступны
 *  blind   — слепота: каждый каст уходит в сторону на случайный угол
 *  shield  — щит поглощает урон; держится shieldT секунд
 *  anchor  — стойкость: нельзя отбросить, оглушить, усыпить, замедлить, напугать
 *  vuln    — хрупкость: входящий урон ×1,5, отброс ×1,4
 *  toxin   — яд: до 3 стаков, чем больше стаков, тем чаще тик; на 3 стаках заражает соседей
 */
export const BLEED_STEP = 4;
export const TOXIN_MAX = 3;

export const statesMethods = {
  /** +n стаков яда (максимум 3). Яд снимает только время. */
  poison(t, s, n = 1, dur = 4) {
    s = s.own || s;
    if (t.dead || t.own || t.invuln > 0 || this.ally(s, t)) return;
    const had = t.toxin;
    t.toxin = Math.min(TOXIN_MAX, t.toxin + n);
    t.toxinT = Math.max(t.toxinT, dur);
    t.toxinBy = s;
    if (!had) t.toxinTick = 0.7;
    if (t.toxin > had) this.fx.burst(t.x, 1.4 + t.y, t.z, '#9be84a', 7, { sp: 2, up: 2 });
  },
  /** Щит: прибавка n, потолок cap, держится dur секунд. */
  addShield(u, n, dur, cap = 99) {
    u = u.own || u;
    u.shield = Math.max(u.shield, Math.min(cap, u.shield + n)); // щиты только складываются: маленький потолок не срезает уже накопленное
    u.shieldT = Math.max(u.shieldT, dur);
    this.fx.burst(u.x, 1.2 + u.y, u.z, '#8ec5ff', 8, { sp: 2.5, up: 2 });
  },
  /** Снимает щит и стойкость (например, при смерти или смене фазы). */
  clearGuard(u) {
    u.shield = u.shieldT = u.anchor = 0;
  },
  /** Слепой каст: направление уходит на случайный угол до ±0,5 рад. */
  blurAim(u, a, ab) {
    const g = (this.rnd() - 0.5) * 1.0,
      c = D.cos(g),
      s = D.sin(g),
      dx = a.dx * c + a.dz * s,
      dz = a.dz * c - a.dx * s,
      d = a.d;
    this.fx.burst(u.x, 2.1 + u.y, u.z, '#3b2a4a', 4, { sp: 1, up: 1 });
    return { ...a, dx, dz, x: u.x + dx * d, z: u.z + dz * d, blur: 1, pt: ab?.pt };
  },
  /** Заражение: яд на 3 стаках перекидывается по одному стаку на здоровых врагов рядом. */
  contagion(u) {
    const by = u.toxinBy || u;
    for (const o of this.foes(by))
      if (o !== u && o.toxin <= 0 && !o.falling && o.y < 1.6 && hyp(o.x - u.x, o.z - u.z) < 3.4) {
        this.poison(o, by, 1, 3.4);
        this.fx.bolt(u.x, 1.3, u.z, o.x, 1.3, o.z, '#9be84a', 0.05, 0.28);
      }
  },
  /** Раз в тик на каждого бойца: кровь, яд, пар от воды, направление страха, истечение щита. */
  statesStep(u, dt) {
    if (u.own) return;
    if (u.px === undefined) {
      u.px = u.x;
      u.pz = u.z;
    }
    const m = hyp(u.x - u.px, u.z - u.pz);
    u.px = u.x;
    u.pz = u.z;
    // мокрый тушит огонь: пар, мокрота уходит
    if (u.wet > 0 && u.burn > 0) {
      u.burn = 0;
      u.wet = Math.max(0, u.wet - 1.2);
      this.fx.burst(u.x, 1.2 + u.y, u.z, '#e6f6ff', 12, { sp: 2, up: 3 });
    }
    // кровотечение: платишь за каждый метр; телепорт (>2,5 м за тик) не считается
    if (u.bleed > 0) {
      if (m < 2.5) u.bleedD += m * (u.prey > 0 ? 1.5 : 1);
      if (u.bleedD >= BLEED_STEP) {
        u.bleedD -= BLEED_STEP;
        this.fx.burst(u.x, 0.9 + u.y, u.z, '#d8283c', 8, { sp: 2.5, up: 2 });
        this.hit(u.bleedBy || u, u, { dmg: 1, dot: 1, quiet: 1 });
        if (u.dead) return;
      }
    } else u.bleedD = 0;
    // яд
    if (u.toxin > 0) {
      u.toxinTick -= dt;
      if (u.toxinTick <= 0) {
        u.toxinTick = 2.4 / u.toxin;
        this.fx.burst(u.x, 1.2 + u.y, u.z, '#9be84a', 5, { sp: 1.5, up: 2 });
        this.hit(u.toxinBy || u, u, { dmg: 1, dot: 1, quiet: 1 });
        if (u.dead) return;
      }
      if (u.toxin >= 3 && (u.spreadT -= dt) <= 0) {
        u.spreadT = 1.2;
        this.contagion(u);
      }
    }
    // добыча не может спрятаться
    if (u.prey > 0) {
      u.invis = 0;
      u.reveal = Math.max(u.reveal, 0.2);
    }
    // страх: куда бежать (от источника), стик игнорируется
    if (u.fear > 0) {
      const f = u.fearSrc || { x: u.x, z: u.z - 1 };
      let dx = u.x - f.x,
        dz = u.z - f.z;
      const l = hyp(dx, dz);
      if (l < 0.05) {
        dx = D.sin(u.face);
        dz = D.cos(u.face);
      } else {
        dx /= l;
        dz /= l;
      }
      u.flx = dx;
      u.flz = dz;
    }
  },
};
