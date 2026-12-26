import { CFG } from '../../balance/balance.js';

/** Пропсы, руны и клоны. Подмешивается в World.prototype. */
export const entitiesMethods = {
  hurtProp(p, n, src, rn) {
    if (p.dead) return;
    p.hp -= p.rune ? (rn ?? n) : n;
    this.fx.burst(p.x, 0.8, p.z, p.kind === 'runeHeal' ? '#7dff9a' : p.kind === 'runeDouble' ? '#6db7ff' : '#d8c9a8', 6, { sp: 3, add: 0 });
    if (!p.rune) this.fx.propHit(p);
    if (p.hp <= 0) {
      p.dead = true;
      if (p.rune) this.runeBonus(p, src);
      this.fx.propDie(p);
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
