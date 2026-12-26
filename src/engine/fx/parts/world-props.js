import { propMesh } from '../../models/props.js';
import { R, G, glow, iceMat } from '../fx-assets.js';
import { snd } from '../../audio/audio.js';
import * as THREE from 'three';
import { col as C, columnMat, runeTex, T } from '../primitives.js';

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
    const m = propMesh(p.kind, this.pal);
    m.position.set(p.x, 0, p.z);
    m.scale.setScalar(0.01);
    m.userData.bs = 1;
    this.g.add(m);
    this.props.set(p, m);
    this.tw(m, 0.3, k => m.scale.setScalar(Math.max(0.01, k)));
  },
  runeSpawn(p) {
    // парящая руна: вращающийся объект над светящимся кругом и лучом, видна издалека
    const heal = p.kind === 'runeHeal',
      c = heal ? '#7dff9a' : '#6db7ff',
      g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.scale.setScalar(0.01);
    const mk = (geo, mat, x, y, z, o = {}, to = g) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (o.s) m.scale.set(...o.s);
      if (o.r) m.rotation.set(...o.r);
      if (o.geo) m.userData.geo = 1;
      to.add(m);
      return m;
    };
    mk(
      G.quad,
      new THREE.MeshBasicMaterial({ map: runeTex(heal ? 4 : 6, 12, 1), color: C(c, 1.4), transparent: true, depthWrite: false }),
      0,
      0.05,
      0,
      { s: [1.15, 1, 1.15] },
    );
    mk(new THREE.CylinderGeometry(0.3, 0.48, 7, 16, 1, true), columnMat(c), 0, 3.6, 0, { geo: 1 });
    const pedM = new THREE.MeshToonMaterial({ color: heal ? '#8a8f9c' : '#5a4a3a' });
    mk(new THREE.CylinderGeometry(0.3, 0.42, 0.24, 7), pedM, 0, 0.12, 0, { geo: 1 });
    mk(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 7), pedM, 0, 0.27, 0, { geo: 1 });
    const top = new THREE.Group();
    top.position.y = 1.05;
    g.add(top);
    if (heal) {
      mk(G.sph, glow('#54e080', 1.5, 0.95), 0, 0, 0, { s: [0.34, 0.34, 0.34] }, top);
      mk(G.sph, glow('#eaffef', 1.9, 0.9), 0, 0, 0, { s: [0.16, 0.16, 0.16] }, top);
      for (const zz of [0.33, -0.33]) {
        mk(G.box, glow('#eaffef', 1.8, 0.95), 0, 0, zz, { s: [0.09, 0.4, 0.06] }, top);
        mk(G.box, glow('#eaffef', 1.8, 0.95), 0, 0, zz, { s: [0.3, 0.09, 0.06] }, top);
      }
      mk(G.tor, glow('#ffd94d', 1.4, 0.9), 0, 0, 0, { s: [0.54, 0.54, 0.54], r: [1.25, 0, 0.3] }, top);
    } else {
      mk(G.crystal, iceMat('#9fd4ff', '#1a4ad8'), 0, -0.5, 0, { s: [0.3, 1, 0.3] }, top);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.09;
        mk(
          G.crystal,
          iceMat('#cfe8ff', '#2f7bff'),
          Math.sin(a) * 0.44,
          -0.25,
          Math.cos(a) * 0.44,
          { s: [0.1, 0.45, 0.1], r: [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4] },
          top,
        );
      }
      mk(G.tor, glow('#58b7ff', 1.5, 0.9), 0, 0, 0, { s: [0.56, 0.56, 0.56], r: [1.1, 0, 0.3] }, top);
    }
    g.traverse(m => {
      if (m.material) m.material.userData.own = 1;
    });
    if (p.float) g.position.y = 0.65;
    this.g.add(g);
    this.props.set(p, g);
    this.runeTops.set(p, { top, g, dir: heal ? 1 : -1, grow: 0, float: !!p.float });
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
    if (loot !== 'nothing' && loot !== 'mine') {
      this.wave(s.x, s.z, 1.3, c, 0.45);
      snd('ult', p.x, p.z);
    }
    this.on.crate?.(s, loot);
  },
  propDie(p) {
    const m = this.props.get(p);
    if (!m) return;
    this.props.delete(p);
    this.runeTops.delete(p);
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
