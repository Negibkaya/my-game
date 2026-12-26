import { CFG } from '../../balance/balance.js';
import { LOOT, rollLoot, isTree } from '../loot.js';
import { kbDistance } from '../knockback.js';
import { hyp } from '../math.js';

/** Пропсы, руны и клоны. Подмешивается в World.prototype. */
export const entitiesMethods = {
  // atk — номер взмаха обычной атаки (0/undefined — способность)
  hurtProp(p, n, src, rn, atk) {
    if (p.dead || p.potion) return;
    if (p.mine) {
      this.explodeMine(p); // попадание по мине её подрывает
      return;
    }
    if (p.tesla) {
      // свои свою катушку не ломают; обычная атака по металлу бьёт за 2
      if (src && this.ally(p.own, src)) return;
      if (atk) {
        if (p.lastAtk === atk) return;
        p.lastAtk = atk;
        rn = n = 2;
      }
      p.hp -= rn ?? n;
      this.fx.burst(p.x, 1.2, p.z, '#9fe8ff', 8, { sp: 4 });
      this.fx.propHit(p);
      if (p.hp <= 0) this.endTesla(p);
      return;
    }
    if (p.crate) {
      if (!atk || p.lastAtk === atk) return;
      p.lastAtk = atk;
      n = 1;
    }
    p.hp -= p.rune ? (rn ?? n) : n;
    this.fx.burst(p.x, 0.8, p.z, p.kind === 'runeHeal' ? '#7dff9a' : p.kind === 'runeDouble' ? '#6db7ff' : '#d8c9a8', 6, { sp: 3, add: 0 });
    if (!p.rune) this.fx.propHit(p);
    if (p.hp <= 0) {
      p.dead = true;
      if (p.rune) this.runeBonus(p, src);
      this.fx.propDie(p);
      const s = src?.own || src;
      if (s && !s.dead) {
        if (p.crate) this.openCrate(p, s);
        else if (isTree(p.kind)) this.heal(s, LOOT.treeHeal);
      }
    }
  },
  // содержимое ящика достаётся тому, кто его разбил
  openCrate(p, s) {
    const loot = rollLoot(this.rnd());
    if (loot === 'mine') this.spawnMine(p);
    else if (loot !== 'nothing') this.spawnPotion(p, loot);
    this.fx.crateOpen(p, s, loot);
  },
  // зелье лежит на месте ящика, достаётся тому, кто первым на него наступит
  spawnPotion(p, loot) {
    const q = { x: p.x, z: p.z, r: 0.35, hp: 1, max: 1, kind: 'potion', potion: 1, loot, arm: 0.45, life: LOOT.potionLife };
    this.props.push(q);
    this.fx.propSpawn(q);
  },
  potionStep(dt) {
    for (const p of this.props) {
      if (!p.potion || p.dead) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.dead = true;
        this.fx.propDie(p);
        continue;
      }
      if ((p.arm -= dt) > 0) continue;
      for (const u of this.units)
        if (!u.dead && !u.own && !u.falling && !u.leap && u.y < 1 && hyp(u.x - p.x, u.z - p.z) < p.r + u.r) {
          p.dead = true;
          this.drink(u, p.loot);
          this.fx.potionTake(p, u);
          break;
        }
    }
  },
  drink(s, loot) {
    if (loot === 'heal') this.heal(s, LOOT.heal);
    else if (loot === 'haste') this.haste(s, LOOT.haste.mul, LOOT.haste.t);
    else if (loot === 'invis') {
      s.invis = Math.max(s.invis, LOOT.invisT);
      s.reveal = 0;
    } else if (loot === 'cd') {
      for (const k of ['Q', 'E', 'F', 'R', 'B']) if (s.cd[k] > 0) s.cd[k] = Math.max(0, s.cd[k] - LOOT.cdCut);
    }
  },
  // мина — настоящая сущность на земле там, где был ящик: срабатывает, когда на неё наступят (или по ней попадут)
  spawnMine(p) {
    const m = { x: p.x, z: p.z, r: 0.4, hp: 1, max: 1, kind: 'mine', mine: 1, arm: LOOT.mine.delay };
    this.props.push(m);
    this.fx.propSpawn(m);
  },
  mineStep(dt) {
    for (const p of this.props) {
      if (!p.mine || p.dead) continue;
      p.arm -= dt;
      if (p.arm > 0) continue;
      for (const u of this.units)
        if (!u.dead && !u.falling && !u.leap && u.y < 1 && hyp(u.x - p.x, u.z - p.z) < p.r + u.r) {
          this.explodeMine(p);
          break;
        }
    }
  },
  explodeMine(p) {
    if (p.dead) return;
    p.dead = true;
    this.fx.boom(p.x, p.z, 1.7, '#ff6a2e', 'fire');
    this.fx.snd('boom', p.x, p.z);
    this.fx.propDie(p);
    for (const u of this.units) {
      if (u.dead || u.falling || u.y > 1.6 || u.invuln > 0) continue;
      const dx = u.x - p.x,
        dz = u.z - p.z,
        l = hyp(dx, dz);
      if (l > 1.7 + u.r * 0.6) continue;
      const d = Math.min(LOOT.mine.dmg, Math.max(0, u.hp - 1)); // сама мина не добивает — опасен полёт после неё
      if (d > 0) {
        u.hp -= d;
        u.flash = 0.13;
        this.fx.text(u, d, '', u);
      }
      if (u.sleep > 0) {
        u.sleep = 0;
        u.stun = 0;
      }
      this.interrupt(u);
      this.push(u, l < 0.01 ? 1 : dx / (l || 1), l < 0.01 ? 0 : dz / l, kbDistance(LOOT.mine.kb, u.hp, u.max));
    }
  },
  // Башня Tesla (Вольта): без урона, микростан и отталкивание; одна на героя
  spawnTesla(u, x, z) {
    for (const p of this.props) if (p.tesla && p.own === u && !p.dead) this.endTesla(p);
    const p = { x, z, r: 0.45, hp: 10, max: 10, kind: 'tesla', tesla: 1, own: u, life: 10, zt: 0.6 };
    this.props.push(p);
    this.fx.propSpawn(p);
  },
  endTesla(p) {
    p.dead = true;
    this.fx.burst(p.x, 1.2, p.z, '#9fe8ff', 20, { sp: 6 });
    this.fx.propDie(p);
  },
  teslaStep(dt) {
    for (const p of this.props) {
      if (!p.tesla || p.dead) continue;
      p.life -= dt;
      if (p.life <= 0 || p.own.dead) {
        this.endTesla(p);
        continue;
      }
      p.zt -= dt;
      if (p.zt > 0) continue;
      let zapped = 0;
      for (const t of this.foes(p.own))
        if (!t.falling && !t.leap && t.y < 1.6 && hyp(t.x - p.x, t.z - p.z) < 3.2 + t.r * 0.5) {
          if (this.hit(p.own, t, { stun: 0.25, kb: 2.6, fx: p.x, fz: p.z })) {
            zapped++;
            this.fx.bolt(p.x, 1.95, p.z, t.x, 1, t.z, '#9fe8ff', 0.1, 0.25);
          }
        }
      if (zapped) {
        p.zt = 1.4;
        this.fx.teslaPulse(p.x, p.z, 3.2);
      }
    }
  },
  spawnRune() {
    const old = this.props.find(p => p.rune && !p.dead);
    this.runeNext += CFG.runes.every;
    if (old) {
      old.dead = true;
      this.fx.propDie(old);
    }
    const t = this.arena.tileAt(0, 0),
      x = t ? t.x : 0,
      z = t ? t.z : 0;
    const kind = this.runeN++ % 2 ? 'runeHeal' : 'runeDouble',
      p = { x, z, r: 0.5, hp: CFG.runes.hp, max: CFG.runes.hp, kind, rune: 1, float: !this.arena.solid(x, z) }; // нет платформы под центром — руна парит и спавнится всё равно
    this.props.push(p);
    this.fx.runeSpawn(p);
  },
  runeBonus(p, src) {
    // бонус уходит нанёсшему последний удар; руна лечения не перелечивает (heal упирается в max)
    const s = src?.own || src;
    if (s && !s.dead) {
      if (p.kind === 'runeHeal') this.heal(s, CFG.runes.heal);
      else {
        s.doubleT = CFG.runes.doubleT;
        this.fx.text(s, 2, 'double', s);
      }
    }
    this.fx.runeBonus(p, s && !s.dead ? s : null);
  },
  spawnClone(u, x, z, t) {
    if (u._pmul) t *= u._pmul.dur;
    this.endClone(u);
    const c = this.add({ hero: u.hero, name: '', own: u, x, z, face: u.face, hp: 20, life: t });
    u.clone = c;
    this.fx.unit(c);
    this.fx.boom(x, z, 1.2, '#ff9a3c');
  },
  endClone(u) {
    const c = u.clone;
    if (!c) return;
    u.clone = null;
    c.dead = true;
    c.gone = true;
    this.fx.unitGone(c);
    this.units.splice(this.units.indexOf(c), 1);
  },
};
