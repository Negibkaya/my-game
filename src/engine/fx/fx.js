// Визуальные эффекты: у каждого героя свои частицы, удары, взрывы, телеграфы, зоны, стены и снаряды.
import * as THREE from 'three';
import { snd } from '../audio/audio.js';
import { col as C, Particles, Debris } from './primitives.js';
import { range, G } from './fx-assets.js';
import { particlesMethods } from './parts/particles.js';
import { shapesMethods } from './parts/shapes.js';
import { combatMethods } from './parts/combat.js';
import { entitiesMethods } from './parts/entities.js';
import { worldPropsMethods } from './parts/world-props.js';
import { itemsMethods } from './parts/items.js';

G.crystal.computeVertexNormals();

// фирменная «материя» героя: цвета и спрайты его частиц

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.g = new THREE.Group();
    this.sys = new THREE.Group();
    scene.add(this.g, this.sys);
    this.items = [];
    this.trails = new Set();
    this.add = new Particles(2600, true);
    this.mix = new Particles(1400, false);
    this.rocks = new Debris(220, G.rock, new THREE.MeshToonMaterial({ color: '#ffffff' }));
    this.ice = new Debris(
      160,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshToonMaterial({ color: '#ffffff', emissive: '#2a6f9a', transparent: true, opacity: 0.9 }),
    );
    this.sys.add(this.add.o, this.mix.o, this.rocks.o, this.ice.o);
    this.sh = 0;
    this.lights = range(3).map(() => {
      const l = new THREE.PointLight('#fff', 0, 11, 1.6);
      l.userData.t = 0;
      this.sys.add(l);
      return l;
    });
    this.li = 0;
    this.on = {};
    this.me = null;
    this.cam = null;
    this.props = new Map();
    this.propHits = new Map();
    this.rt = 0;
  }
  reset() {
    for (const i of this.items) this.kill(i);
    this.items = [];
    this.add.clear();
    this.mix.clear();
    this.rocks.clear();
    this.ice.clear();
    for (const t of this.trails) this.kill({ o: t.mesh });
    this.trails.clear();
    for (const m of this.props.values()) m.removeFromParent();
    this.props.clear();
    this.propHits.clear();
    this.sh = 0;
    this.me = null;
    for (const c of [...this.g.children]) this.kill({ o: c });
  }
  kill(i) {
    i.o.removeFromParent();
    i.o.traverse(m => {
      if (m.material?.userData.own) m.material.dispose();
      if (m.userData.geo) m.geometry.dispose();
    });
  }
  tw(o, d, f) {
    const i = { o, t: 0, d, f };
    o.traverse(m => {
      if (m.material && !m.material.vertexColors && !m.material.userData.shared) m.material.userData.own = 1;
    });
    this.g.add(o);
    f?.(0, o, 0);
    this.items.push(i);
    return {
      end: () => {
        i.d = Math.min(i.d, i.t);
      },
      i,
    };
  }
  after(d, f) {
    this.tw(new THREE.Object3D(), d, k => {
      if (k >= 0) return;
    });
    this.items[this.items.length - 1].done = f;
  }
  update(dt) {
    this.rt += dt;
    for (const [p, m] of this.props) {
      m.userData.tick?.(dt, this.rt);
      if (m.userData.pop < 1) {
        const k = (m.userData.pop = Math.min(1, m.userData.pop + dt * 3));
        m.scale.setScalar(Math.max(0.01, (m.userData.bs || 1) * (1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2)));
      }
      if (p.rune) {
        if (p.float) m.position.y = 0.65 + Math.sin(this.rt * 1.6 + p.x * 2.1 + p.z * 1.3) * 0.13;
        if ((m.userData.grow ?? 1) < 1) {
          m.userData.grow = Math.min(1, m.userData.grow + dt * 2);
          m.scale.setScalar(Math.max(0.01, (1 - (1 - m.userData.grow) ** 3) * 1.05));
        }
      }
    }
    for (const [p, v] of this.propHits) {
      const m = this.props.get(p),
        nv = v - dt * 3.5;
      if (!m || nv <= 0) {
        this.propHits.delete(p);
        if (m) m.scale.setScalar(m.userData.bs || 1);
        continue;
      }
      this.propHits.set(p, nv);
      m.scale.setScalar((m.userData.bs || 1) * (1 + 0.16 * nv));
    }
    for (let k = this.items.length; k--;) {
      const i = this.items[k];
      i.t += dt;
      if (i.t >= i.d) {
        this.items.splice(k, 1);
        this.kill(i);
        i.done?.();
      } else i.f?.(i.t / i.d, i.o, dt);
    }
    for (const t of this.trails)
      if (t.dead && !t.step(dt, this.cam, null)) {
        this.kill({ o: t.mesh });
        this.trails.delete(t);
      }
    this.add.step(dt);
    this.mix.step(dt);
    this.rocks.step(dt);
    this.ice.step(dt);
    this.sh = Math.max(0, this.sh - dt * 1.9);
    for (const l of this.lights)
      if (l.userData.t > 0) {
        l.userData.t -= dt;
        l.intensity = l.userData.i * Math.max(0, l.userData.t / l.userData.d);
      }
  }
  // ---------- карты и ивенты ----------
  mapEvent(phase, ev) {
    this.on.mapEvent?.(phase, ev);
  }
  envImpact(kind, x, z, r) {
    if (this.quiet) return;
    if (kind === 'bolt') {
      this.arc(new THREE.Vector3(x + (Math.random() - 0.5) * 3, 16, z + (Math.random() - 0.5) * 3), new THREE.Vector3(x, 0, z), '#8fd8ff', 0.22, 0.34, { depth: 6 });
      this.flash(x, 0.6, z, '#bfe8ff', 3, 0.2);
      this.wave(x, z, r, '#8fd8ff', 0.4);
      this.snd('thunder', x, z);
    } else if (kind === 'meteor') {
      this.flash(x, 0.6, z, '#ffb35c', 3.2, 0.25);
      this.wave(x, z, r * 1.2, '#ff7a1f', 0.5);
      this.burst(x, 0.4, z, '#ff8a2a', 26, { sp: 7, up: 4 });
      this.puffs(x, 0.3, z, '#4a3a38', 8, { sp: 3 });
      this.shake(0.45, x, z);
      this.snd('boom', x, z);
    } else if (kind === 'icicle') {
      this.wave(x, z, r, '#bfefff', 0.35);
      this.burst(x, 0.4, z, '#dff8ff', 18, { sp: 5, up: 3 });
      this.snd('ice', x, z);
    } else {
      this.wave(x, z, r, '#9be05a', 0.4);
      this.dust(x, z, 10);
      this.snd('rock', x, z);
    }
  }
  // ---------- базовые ----------
  snd(n, x, z) {
    snd(n, x, z);
  }
  text(u, v, c, s) {
    this.on.text?.(u, v, c, s);
  }
  shake(a, x, z) {
    if (this.quiet) return;
    const m = this.me,
      d = m ? Math.hypot(m.x - x, m.z - z) : 0;
    this.sh = Math.min(1, Math.max(this.sh, a * Math.max(0.15, 1 - d / 16)));
  }
  light(x, y, z, c, i = 30, d = 0.3) {
    const l = this.lights[(this.li = (this.li + 1) % 3)];
    l.position.set(x, y, z);
    l.color.set(c);
    l.userData = { t: d, d, i: i * 0.45 };
    l.intensity = i * 0.45;
  }
  // частица: s={c,k,tex,sz,l,vx..,g,dr,a,grow,rot,spin,stretch,floor}; normal - непрозрачный слой
  p(x, y, z, s, normal) {
    const c = C(s.c || '#ffffff', normal ? (s.k ?? 1) : Math.min(1.25, (s.k ?? 1.1) * 0.82));
    (normal ? this.mix : this.add).add({ ...s, x, y, z, r: c.r, gr: c.g, b: c.b });
  }
  // разлёт частиц по сфере/полусфере

  // ---------- декали и волны ----------

  // ---------- молния / цепь ----------

  // ---------- ближний бой ----------

  // вспышка в момент выпуска способности

  // ---------- телеграф: враждебные зоны всегда с красной кромкой, свои — цветом героя ----------

  // ---------- конструкции ----------

  // ---------- взрывы: вид зависит от стихии и героя ----------

  // ---------- снаряды ----------

  // ---------- зоны ----------

  // ---------- реквизит ----------
}

Object.assign(FX.prototype, particlesMethods, shapesMethods, combatMethods, entitiesMethods, worldPropsMethods, itemsMethods);
