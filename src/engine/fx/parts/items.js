// Предметы и новые сущности: зелья из ящиков, мина, руны, башня Tesla, шаровая молния, лисьи огни, Царь-бомба.
import * as THREE from 'three';
import { R, G, glow, TAU } from '../fx-assets.js';
import { snd } from '../../audio/audio.js';
import { T, col as C, swirlMat, runeTex, shieldMat, decalTex } from '../primitives.js';

export const POTION_COLORS = { heal: '#ff4d6d', haste: '#ffd23f', invis: '#b77bff', cd: '#38b6ff' };

const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, ...o });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const add = (parent, geo, mat, pos = [0, 0, 0], scale, rot) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rot) m.rotation.set(...rot);
  parent.add(m);
  return m;
};
const lathe = pts =>
  new THREE.LatheGeometry(
    pts.map(p => new THREE.Vector2(...p)),
    20,
  );
const own = g => {
  g.traverse(m => {
    if (m.material) m.material.userData.own = 1;
    if (m.geometry && !Object.values(G).includes(m.geometry)) m.userData.geo = 1;
  });
  return g;
};
const disc = (parent, color, r, o = 0.6, y = 0.04) =>
  add(parent, G.quad, basic(C(color, 1), { map: decalTex('soft'), transparent: true, opacity: o, depthWrite: false }), [0, y, 0], r);

/** Знак руны: большой светящийся символ на прозрачном фоне. */
const glyphs = {};
function glyph(kind) {
  if (glyphs[kind]) return glyphs[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = g.strokeStyle = '#fff';
  g.shadowColor = 'rgba(0,20,40,.95)';
  g.shadowBlur = 14;
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  if (kind === 'runeHeal') {
    // росток жизни: капля и крест
    g.moveTo(64, 10);
    g.bezierCurveTo(92, 44, 108, 62, 108, 82);
    g.bezierCurveTo(108, 108, 88, 120, 64, 120);
    g.bezierCurveTo(40, 120, 20, 108, 20, 82);
    g.bezierCurveTo(20, 62, 36, 44, 64, 10);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.shadowBlur = 0;
    g.fillRect(55, 60, 18, 48);
    g.fillRect(40, 75, 48, 18);
  } else {
    // двойной урон: два клинка крест-накрест
    g.lineWidth = 15;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(64 - 44 * s, 108);
      g.lineTo(64 + 46 * s, 18);
      g.stroke();
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(64 - 40 * s, 74);
      g.lineTo(64 - 8 * s, 106);
      g.stroke();
      g.lineWidth = 15;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (glyphs[kind] = t);
}

export const itemsMethods = {
  /** Бутылка с зельем: крутится и подпрыгивает на месте разбитого ящика. */
  potionMesh(p) {
    const c = POTION_COLORS[p.loot],
      g = new THREE.Group(),
      b = new THREE.Group();
    g.add(b);
    const glass = new THREE.MeshToonMaterial({ color: '#cfeeff', transparent: true, opacity: 0.28, depthWrite: false });
    const body = lathe([
      [0, 0],
      [0.19, 0.01],
      [0.3, 0.12],
      [0.31, 0.27],
      [0.22, 0.42],
      [0.1, 0.49],
      [0.095, 0.66],
      [0.13, 0.69],
      [0.12, 0.73],
      [0, 0.73],
    ]);
    const liquid = lathe([
      [0, 0.03],
      [0.17, 0.04],
      [0.265, 0.13],
      [0.275, 0.26],
      [0.21, 0.36],
      [0, 0.36],
    ]);
    add(b, liquid, basic(C(c, 1)));
    add(b, G.sph, basic(C('#ffffff', 1.4), { transparent: true, opacity: 0.7 }), [0.08, 0.27, 0.19], 0.04);
    add(b, body, glass).renderOrder = 2;
    // тёмная обводка в стиле фигурок героев: бутылка читается целиком
    const ink = basic('#241536', { side: THREE.BackSide });
    add(b, body, ink, [0, -0.028, 0], [1.11, 1.075, 1.11]);
    add(b, new THREE.CylinderGeometry(0.1, 0.085, 0.15, 10), toon('#a8713f'), [0, 0.79, 0]);
    add(b, new THREE.TorusGeometry(0.115, 0.028, 8, 20), toon('#f2c14e'), [0, 0.6, 0], 1, [Math.PI / 2, 0, 0]);
    // этикетка с сердцем/молнией — цветной значок
    add(b, G.sph, basic('#fff6e0'), [0, 0.22, 0.29], [0.1, 0.1, 0.025]);
    add(b, G.sph, basic(C(c, 0.8)), [0, 0.22, 0.31], [0.05, 0.05, 0.015]);
    const halo = add(g, G.ring, glow(c, 1.6, 0.9, true), [0, 0.06, 0], 0.55);
    disc(g, c, 0.85, 0.75, 0.035);
    let spark = 0;
    g.userData.tick = (dt, t) => {
      b.rotation.y += dt * 2.6;
      b.rotation.z = 0.16;
      b.position.y = 0.22 + Math.sin(t * 3 + p.x) * 0.08;
      halo.scale.setScalar(0.5 + Math.sin(t * 4) * 0.05);
      spark += dt;
      if (spark > 0.16) {
        spark = 0;
        this.p(p.x + (R() - 0.5) * 0.6, 0.2 + R() * 0.4, p.z + (R() - 0.5) * 0.6, { c, tex: T.plus, sz: 0.16, l: 0.7, vy: 0.9, k: 1.6 });
      }
    };
    g.scale.setScalar(1.15);
    return own(g);
  },
  mineMesh(p) {
    const g = new THREE.Group(),
      body = new THREE.Group();
    g.add(body);
    add(body, new THREE.CylinderGeometry(0.36, 0.42, 0.14, 14), toon('#3b3a45'), [0, 0.08, 0]);
    add(body, new THREE.SphereGeometry(0.3, 18, 8, 0, TAU, 0, Math.PI / 2), toon('#4d5a3c'), [0, 0.14, 0], [1, 0.75, 1]);
    add(body, new THREE.TorusGeometry(0.33, 0.045, 8, 24), toon('#d9a520'), [0, 0.16, 0], 1, [Math.PI / 2, 0, 0]);
    const spike = new THREE.ConeGeometry(0.055, 0.2, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      add(body, spike, toon('#b9bcc8'), [Math.sin(a) * 0.33, 0.24, Math.cos(a) * 0.33], 1, [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9]);
    }
    add(body, new THREE.CylinderGeometry(0.08, 0.1, 0.08, 10), toon('#2a2933'), [0, 0.39, 0]);
    const lampM = basic('#ff2a20'),
      lamp = add(body, G.sph, lampM, [0, 0.47, 0], 0.085);
    const warn = add(g, G.ring, glow('#ff3b30', 1.3, 0.7), [0, 0.04, 0], 0.75);
    g.userData.tick = (dt, t) => {
      const armed = !(p.arm > 0),
        k = Math.sin(t * (armed ? 9 : 20)) > 0.3;
      lampM.color.copy(C(k ? '#ff3a2a' : '#5a1010', k ? 2.2 : 1));
      lamp.scale.setScalar(k ? 0.1 : 0.08);
      warn.scale.setScalar(0.62 + ((t * 0.9) % 1) * 0.3);
      warn.material.opacity = armed ? 0.75 * (1 - ((t * 0.9) % 1)) : 0.25;
    };
    return own(g);
  },
  teslaMesh(p) {
    const g = new THREE.Group(),
      metal = toon('#6c7590'),
      dark = toon('#343a4f'),
      copper = toon('#e08a3c');
    add(g, new THREE.CylinderGeometry(0.42, 0.52, 0.18, 8), dark, [0, 0.09, 0]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      add(g, new THREE.BoxGeometry(0.09, 0.62, 0.09), metal, [Math.sin(a) * 0.27, 0.42, Math.cos(a) * 0.27], 1, [
        -Math.cos(a) * 0.45,
        0,
        Math.sin(a) * 0.45,
      ]);
    }
    add(g, new THREE.CylinderGeometry(0.11, 0.17, 1.35, 10), metal, [0, 0.82, 0]);
    const coil = new THREE.TorusGeometry(0.2, 0.05, 8, 20),
      rings = [0, 1, 2, 3, 4].map(i => add(g, coil, copper, [0, 0.66 + i * 0.19, 0], 1 - i * 0.07, [Math.PI / 2, 0, 0]));
    add(g, new THREE.TorusGeometry(0.33, 0.085, 10, 28), toon('#c9d2e8'), [0, 1.65, 0], 1, [Math.PI / 2, 0, 0]);
    const orb = add(g, G.sph, basic(C('#bff2ff', 2)), [0, 1.93, 0], 0.2),
      shell = add(g, G.sph, glow('#58c8ff', 1.6, 0.45, true), [0, 1.93, 0], 0.34);
    const range = add(g, G.ring, glow('#3f9fe0', 0.8, 0.3, true), [0, 0.05, 0], 3.2);
    let acc = 0;
    g.userData.tick = (dt, t) => {
      orb.scale.setScalar(0.2 + Math.sin(t * 17) * 0.018);
      shell.scale.setScalar(0.34 + Math.sin(t * 9) * 0.05);
      range.material.opacity = 0.2 + Math.sin(t * 3) * 0.08;
      rings.forEach((r, i) => (r.position.y = 0.66 + i * 0.19 + Math.sin(t * 6 - i * 0.9) * 0.022));
      acc += dt;
      if (acc > 0.22 && !p.dead) {
        acc = 0;
        const a = R() * TAU;
        this.bolt(p.x, 1.93, p.z, p.x + Math.cos(a) * 0.65, 1.25 + R() * 0.9, p.z + Math.sin(a) * 0.65, '#9fe8ff', 0.025, 0.1);
      }
    };
    return own(g);
  },
  teslaPulse(x, z, r) {
    this.wave(x, z, r, '#3f8fd8', 0.3);
    this.flash(x, 1.9, z, '#4fb8ff', 1, 0.14);
    snd('zap', x, z);
  },
  /** Руна в духе MOBA: парящий кристалл со знаком, орбиты осколков и круг на земле. */
  runeMesh(p) {
    const heal = p.kind === 'runeHeal',
      c = heal ? '#39ff88' : '#3d9bff',
      light = heal ? '#d8ffe6' : '#d6ecff',
      g = new THREE.Group(),
      top = new THREE.Group();
    const floor = add(
      g,
      G.quad,
      basic(C(c, 0.95), { map: runeTex(heal ? 4 : 6, 12, 1), transparent: true, depthWrite: false }),
      [0, 0.05, 0],
      1.2,
    );
    const swirl = add(g, G.quad, swirlMat(c, c, { base: 0, sp: 2, tw: 6, hole: 0.15 }), [0, 0.07, 0], 0.85);
    disc(g, c, 1.3, 0.3, 0.03);
    top.position.y = 1.05;
    g.add(top);
    const stone = new THREE.Group();
    top.add(stone);
    add(stone, new THREE.OctahedronGeometry(0.5, 0), toon(c, { emissive: c, emissiveIntensity: 0.12 }), [0, 0, 0], [
      0.85, 1.15, 0.85,
    ]);
    add(stone, G.sph, glow(c, 0.9, 0.16, true), [0, 0, 0], 0.62);
    const sym = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glyph(p.kind), color: C('#ffffff', 1), depthTest: false, transparent: true }),
    );
    sym.scale.setScalar(0.7);
    sym.renderOrder = 8;
    top.add(sym);
    const rings = [0, 1].map(i => add(top, G.tor, glow(c, 1.1, 0.8, true), [0, 0, 0], 0.72 + i * 0.12, [1.1 - i * 2.2, 0, 0.3])),
      shard = new THREE.OctahedronGeometry(0.09, 0),
      shards = Array.from({ length: 5 }, () => add(top, shard, basic(C(light, 1.05))));
    let acc = 0;
    g.userData.tick = (dt, t) => {
      floor.rotation.y += dt * 0.6;
      swirl.material.uniforms.t.value += dt;
      stone.rotation.y += dt * 1.7 * (heal ? 1 : -1);
      top.position.y = 1.12 + Math.sin(t * 2.2) * 0.12;
      rings[0].rotation.y += dt * 2.4;
      rings[1].rotation.y -= dt * 1.8;
      shards.forEach((s, i) => {
        const a = t * 1.9 + (i / 5) * TAU;
        s.position.set(Math.cos(a) * 0.92, Math.sin(a * 2 + i) * 0.22, Math.sin(a) * 0.92);
        s.rotation.y += dt * 5;
      });
      acc += dt;
      if (acc > 0.09) {
        acc = 0;
        const a = R() * TAU,
          y = p.float ? 0.65 : 0;
        this.p(p.x + Math.cos(a) * 0.8, y + 0.1, p.z + Math.sin(a) * 0.8, { c, tex: heal ? T.plus : T.shard, sz: 0.22, l: 1, vy: 1.4, k: 1.2 });
      }
    };
    return own(g);
  },
  foxOrbs(o, g) {
    const orbs = [0, 1, 2].map(() => {
      const h = new THREE.Group();
      add(h, G.sph, basic(C('#fff0b0', 2)), [0, 0, 0], 0.11);
      add(h, G.sph, glow('#ff7a1a', 1.8, 0.6, true), [0, 0, 0], 0.25);
      g.add(h);
      return h;
    });
    let t = 0,
      acc = 0;
    return (dt, o) => {
      t += dt;
      acc += dt;
      orbs.forEach((h, i) => {
        const a = t * 3.2 + (i / 3) * TAU;
        h.visible = i < o.left;
        h.position.set(Math.cos(a) * 1.05, 1.15 + Math.sin(t * 5 + i * 2) * 0.16, Math.sin(a) * 1.05);
        if (h.visible && acc > 0.05)
          this.p(o.x + h.position.x, h.position.y, o.z + h.position.z, { c: '#ff8a2f', tex: T.flame, sz: 0.38, l: 0.3, vy: 0.8, rot: 0 });
      });
      if (acc > 0.05) acc = 0;
    };
  },
  ballOrb(o, g) {
    const h = new THREE.Group();
    h.position.y = 1.5;
    g.add(h);
    const core = add(h, G.sph, basic(C('#8fd8ff', 0.9)), [0, 0, 0], 0.3),
      shell = add(h, G.sph, shieldMat('#1f6fd0', '#9fe8ff', 0), [0, 0, 0], 0.75);
    add(h, G.sph, glow('#1f5fc0', 0.8, 0.22, true), [0, 0, 0], 0.95);
    const ring = add(g, G.ring, glow('#3f9fe0', 0.9, 0.7, true), [0, 0.07, 0], o.r);
    const floor = add(g, G.quad, swirlMat('#12386a', '#2f7fc0', { base: 0, sp: 3, tw: 5 }), [0, 0.05, 0], o.r);
    let t = 0,
      acc = 0;
    return (dt, o) => {
      t += dt;
      const k = Math.min(1, t * 4);
      h.scale.setScalar(k * (1 + Math.sin(t * 22) * 0.05));
      core.scale.setScalar(0.32 + Math.sin(t * 31) * 0.04);
      shell.material.uniforms.t.value += dt * 3;
      ring.scale.setScalar(o.r * k);
      floor.scale.setScalar(o.r * k);
      floor.material.uniforms.t.value += dt;
      acc += dt;
      while (acc > 0.1) {
        acc -= 0.1;
        const a = R() * TAU,
          d = 0.9 + R() * 1.5;
        this.bolt(o.x, 1.5, o.z, o.x + Math.cos(a) * d, 0.1 + R() * 1.6, o.z + Math.sin(a) * d, R() < 0.3 ? '#ffd23f' : '#4fb8ff', 0.02, 0.08);
      }
    };
  },
  /** Линия прицела тетивы Сильфы: крутится вместе с героем, пока идёт натяжение. */
  aimLine(u, Tm) {
    const m = new THREE.Mesh(G.quad, basic('#7dffb0', { transparent: true, opacity: 0.3, depthWrite: false })),
      tip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 3), basic('#3fe08a')),
      g = new THREE.Group();
    g.add(m, tip);
    tip.rotation.x = Math.PI / 2;
    own(g);
    const h = this.tw(g, Tm + 0.1, (k, q, dt) => {
      if (!u.channel && k > 0.02) {
        h?.end();
        g.visible = false;
        return;
      }
      const p = Math.min(1, (k * (Tm + 0.1)) / 1.1),
        len = 7 + 9 * p;
      g.position.set(u.x, 0.12, u.z);
      g.rotation.y = u.face;
      m.position.set(0, 0, len / 2 + 0.6);
      m.scale.set(0.08 + 0.2 * p, 1, len / 2);
      m.material.color.set(p >= 1 ? '#f4ff6a' : '#7dffb0');
      m.material.opacity = 0.3 + 0.3 * p;
      tip.position.set(0, 0.05, len + 0.9);
    });
  },
  /** Царь-бомба: крупная, мигает всё чаще и раздувается перед взрывом. */
  megaBomb(x, z, Tm) {
    const g = new THREE.Group(),
      bodyM = toon('#23222e');
    add(g, G.sph, bodyM, [0, 0.72, 0], 0.72);
    add(g, new THREE.CylinderGeometry(0.22, 0.26, 0.22, 12), toon('#77808f'), [0, 1.47, 0]);
    add(g, new THREE.TorusGeometry(0.2, 0.035, 8, 16, Math.PI), toon('#b98a50'), [0.18, 1.58, 0]);
    for (const s of [-1, 1]) add(g, G.sph, basic('#fff3c0'), [s * 0.24, 0.85, 0.66], [0.11, 0.15, 0.06]);
    for (const s of [-1, 1]) add(g, G.sph, basic('#181020'), [s * 0.24, 0.83, 0.72], 0.06);
    g.position.set(x, 0, z);
    own(g);
    this.tw(g, Tm, k => {
      const blink = Math.sin(k * k * 70) > 0.4;
      bodyM.color.set(blink ? '#c0392b' : '#23222e');
      g.scale.setScalar(Math.max(0.01, Math.min(1, k * 6) * (1 + k * k * 0.45 + (blink ? 0.06 : 0))));
      g.rotation.z = Math.sin(k * 40) * 0.08 * k;
      this.sparks(x + 0.36, 1.65, z, '#ffe27a', 1, { sp: 3, sz: 0.16 });
    });
    snd('rocket', x, z);
  },
};
