import { propMesh } from '../../models/props.js';
import { R } from '../fx-assets.js';
import { snd } from '../../audio/audio.js';
import { T } from '../primitives.js';
import { POTION_COLORS } from './items.js';

/** Декор, руны и появление/исчезновение юнитов. Подмешивается в FX.prototype. */
export const worldPropsMethods = {
  // ---------- реквизит ----------
  addProps(w, th) {
    this.pal = th.pal;
    for (const p of w.props) {
      const m = propMesh(p.kind, th.pal);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = R() * 6.28;
      m.scale.setScalar(p.crate ? 0.68 : 0.95 + R() * 0.25); // ящик компактный, не огромный
      m.userData.bs = m.scale.x;
      this.g.add(m);
      this.props.set(p, m);
    }
  },
  propHit(p) {
    this.propHits.set(p, 1);
    const hurt = p.crate && this.props.get(p);
    if (hurt) hurt.rotation.z = 0.14; // надломленный ящик кренится
    snd('hit', p.x, p.z);
    this.on.propHit?.(p); // HUD показывает текущее HP пропса на секунду
  },
  // проп, появившийся посреди боя (мина из ящика)
  propSpawn(p) {
    const m = p.mine ? this.mineMesh(p) : p.potion ? this.potionMesh(p) : p.tesla ? this.teslaMesh(p) : propMesh(p.kind, this.pal),
      size = m.scale.x;
    m.position.set(p.x, 0, p.z);
    m.scale.setScalar(0.01);
    m.userData.bs = size;
    this.g.add(m);
    this.props.set(p, m);
    m.userData.pop = 0; // появление анимируется в update: tw() по окончании убрал бы модель со сцены
  },
  potionTake(p, u) {
    const m = this.props.get(p),
      c = POTION_COLORS[p.loot];
    if (m) {
      this.props.delete(p);
      this.tw(m, 0.25, k => {
        m.position.set(p.x + (u.x - p.x) * k, k * 1.4, p.z + (u.z - p.z) * k);
        m.scale.setScalar(Math.max(0.01, 1.15 * (1 - k)));
      });
    }
    this.wave(u.x, u.z, 1.4, c, 0.45);
    this.pillar(u.x, u.z, 0.55, c, 0.45, 4);
    this.spray(u.x, 0.5, u.z, 14, { c, tex: p.loot === 'heal' ? T.plus : T.shard, sz: 0.3, sp: 1.6, up: 3.2, l: 0.8 });
    snd('slurp', p.x, p.z);
    this.on.crate?.(u, p.loot);
  },
  runeSpawn(p) {
    const c = p.kind === 'runeHeal' ? '#39ff88' : '#3d9bff',
      g = this.runeMesh(p);
    g.position.set(p.x, p.float ? 0.65 : 0, p.z);
    g.scale.setScalar(0.01);
    g.userData.grow = 0;
    this.g.add(g);
    this.props.set(p, g);
    this.wave(p.x, p.z, 2.4, c, 0.6);
    this.pillar(p.x, p.z, 0.8, c, 0.6, 5);
    this.burst(p.x, 1, p.z, c, 24, { sp: 4 });
    snd('ult', p.x, p.z);
    this.on.runeSpawn?.(p);
  },
  runeBonus(p, s) {
    const c = p.kind === 'runeHeal' ? '#7dff9a' : '#6db7ff';
    this.burst(p.x, 1, p.z, c, 22, { sp: 5 });
    this.flash(p.x, 1, p.z, c, 3, 0.25);
    if (s) {
      this.wave(s.x, s.z, 1.6, c, 0.5);
      this.pillar(s.x, s.z, 0.7, c, 0.5, 5);
      this.spray(s.x, 0.5, s.z, 14, { c, tex: p.kind === 'runeHeal' ? T.plus : T.shard, sz: 0.35, sp: 1.5, up: 3.5, l: 0.9 });
    }
    snd('ult', p.x, p.z);
    this.on.runeBonus?.(p, s);
  },
  crateOpen(p, s, loot) {
    const c = { heal: '#7dff9a', haste: '#ffe27a', invis: '#c9a6ff', cd: '#6db7ff', mine: '#ff5a4a', nothing: '#b8b0c4' }[loot];
    this.burst(p.x, 0.8, p.z, c, loot === 'nothing' ? 8 : 20, { sp: 4 });
    // эффект объявляется, когда зелье подберут
    if (loot === 'nothing' || loot === 'mine') this.on.crate?.(s, loot);
  },
  propDie(p) {
    const m = this.props.get(p);
    if (!m) return;
    this.props.delete(p);
    if (p.rune) {
      this.tw(m, 0.4, k => m.scale.setScalar(Math.max(0.01, (1 - k) * 1.15)));
      return;
    }
    this.tw(m, 0.45, k => {
      m.rotation.z = k * 1.4;
      m.position.y = -k * 0.5;
      m.scale.multiplyScalar(0.985);
    });
    this.dust(p.x, p.z, 12);
    for (let i = 0; i < 12; i++)
      this.rocks.add(p.x, 0.5, p.z, i % 2 ? '#7a5232' : p.crate ? '#d6a45a' : this.pal?.[0] || '#6f9a3e', {
        sp: 4,
        up: 5,
        sz: 0.15,
        r: 0.4,
      });
    snd('rock', p.x, p.z);
  },
  propFall(p) {
    const m = this.props.get(p);
    if (!m) return;
    this.props.delete(p);
    this.tw(m, 1.8, k => {
      m.position.y = -30 * k * k;
      m.rotation.x = k * 3;
    });
  },
  unit(u) {
    this.on.unit?.(u);
  },
  unitGone(u) {
    this.on.unitGone?.(u);
  },
};
