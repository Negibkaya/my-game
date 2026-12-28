import { runeTex, T, col as C, shader, fireMat, ribbonMesh, fillRibbon, shieldMat, decalTex, Trail } from '../primitives.js';
import { R, V, THEME, TAU, G, glow, iceMat, PI, range } from '../fx-assets.js';
import * as THREE from 'three';
import { snd } from '../../audio/audio.js';
import { projMesh } from '../../models/projectiles.js';

/** Эффекты способностей, ударов и смертей. Подмешивается в FX.prototype. */
export const combatMethods = {
  // вспышка в момент выпуска способности
  cast(u, k) {
    const h = u.hero,
      th = THEME[h];
    if (!th || this.quiet) return;
    const dx = Math.sin(u.face),
      dz = Math.cos(u.face),
      x = u.x + dx * 0.85,
      z = u.z + dz * 0.85,
      y = 1.05 + (u.y || 0),
      big = k !== 'A';
    if (h === 'bazalt' || h === 'kvaks' || (h === 'kitsu' && !big) || (h === 'mortis' && !big)) return;
    this.flash(x, y, z, th.c, big ? 1.5 : 0.9, 0.14);
    this.themed(h, x, y, z, big ? 12 : 5, { sp: big ? 4 : 2.5, dx: dx * 3, dz: dz * 3, l: 0.4 });
    if (h === 'babah') {
      this.puffs(x, y, z, '#9a8f86', big ? 8 : 4, { sp: 1.5, dx: dx * 3, dz: dz * 3, sz: 0.7, l: 0.6 });
      this.sparks(x, y, z, '#ffd76a', 10, { dx: dx * 7, dz: dz * 7, sp: 4 });
    }
    if (h === 'volta')
      for (let i = 0; i < (big ? 3 : 1); i++)
        this.arc(V(x, y, z), V(x + (R() - 0.5) * 1.4 + dx * 0.5, y + (R() - 0.5), z + (R() - 0.5) * 1.4 + dz * 0.5), th.c, 0.035, 0.12, {
          depth: 3,
          branch: 0,
          amp: 0.35,
        });
    if (big) {
      this.wave(u.x, u.z, 1.5, th.c, 0.35);
      this.decal(u.x, u.z, 1.35, runeTex(th.sides, th.glyph, th.star), th.c, 0.55, { add: 1, k: 1.3, spin: 3, grow: 1, fade: 0.6 });
    }
  },
  impact(x, y, z, hero, strong) {
    const th = THEME[hero];
    if (!th || this.quiet) return;
    this.flash(x, y, z, th.c, strong ? 1.8 : 1.1, 0.12);
    this.p(x, y, z, { c: th.c, tex: T.ring, sz: strong ? 2.2 : 1.4, l: 0.22, grow: 1.4, k: 1.5 });
    this.sparks(x, y, z, th.c2, strong ? 10 : 5);
    this.themed(hero, x, y, z, strong ? 9 : 5, { sp: 4, up: 1.5 });
  },
  charge(u, d) {
    const hero = u.hero,
      th = THEME[hero],
      c = th.c,
      m = new THREE.Mesh(
        G.quad,
        new THREE.MeshBasicMaterial({ map: runeTex(th.sides, th.glyph, th.star), color: C(c, 1.05), transparent: true, depthWrite: false }),
      );
    this.tw(m, d, (k, q, dt) => {
      m.position.set(u.x, 0.13, u.z);
      const s = 1.9 - k * 0.6;
      m.scale.set(s, 1, s);
      m.rotation.y += (dt || 0) * (2 + k * 10);
      m.material.opacity = Math.min(1, k * 3);
      const a = R() * TAU,
        rr = 1.5 + R() * 0.5,
        y = 0.4 + R() * 1.4;
      this.p(u.x + Math.cos(a) * rr, y, u.z + Math.sin(a) * rr, {
        c,
        tex: T.streak,
        sz: 0.16,
        l: 0.24,
        vx: -Math.cos(a) * 6,
        vz: -Math.sin(a) * 6,
        vy: (1.1 - y) * 4,
        stretch: 0.2,
        k: 1.7,
      });
      const dx = Math.sin(u.face),
        dz = Math.cos(u.face);
      this.p(u.x + dx * 0.65, 1.15 + (u.y || 0), u.z + dz * 0.65, { c, tex: T.glow, sz: 0.4 + k * 1.1, l: 0.06, k: 1.6 });
      if (R() < 0.3) this.themed(hero, u.x, 0.2, u.z, 1, { sp: 0.5, up: 3, l: 0.5 });
    });
  },
  colOf(u) {
    return this.colors?.(u) || '#ffffff';
  },
  // ---------- телеграф: враждебные зоны всегда с красной кромкой, свои — цветом героя ----------
  tele(x, z, r, Tm, c, own) {
    const foe = !!this.me && (own?.own || own)?.team !== this.me.team,
      th = THEME[own?.hero] || THEME.volta,
      g = new THREE.Group(),
      cc = foe ? '#ff3b2a' : c;
    const rim = new THREE.Mesh(G.ring, glow(cc, 1.4, 0.95, !foe)),
      base = new THREE.Mesh(G.disc, glow(cc, 1, 0.13, !foe));
    const fill = new THREE.Mesh(
      G.quad,
      shader(
        `vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float e=smoothstep(.09,0.,abs(r-k)); float inner=step(r,k)*(.16+.3*r*r/(k*k+.01)); float pulse=smoothstep(.08,0.,abs(r-fract(t*1.8)))*.25; gl_FragColor=vec4(mix(c,vec3(1.8),e*.5),(inner+e*.85+pulse));`,
        { c: C(cc, 1) },
        { add: !foe },
      ),
    );
    const rune = new THREE.Mesh(
      G.quad,
      shader(
        `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x)/6.28318; if(r>1.||r<.84) discard;
         float seg=step(.5,fract(a*sides*3.-t*.5)); float tick=step(.9,fract(a*sides*12.))*smoothstep(.84,.9,r);
         float al=(seg*smoothstep(.9,.93,r)*smoothstep(.97,.95,r)+tick*.7)*o; gl_FragColor=vec4(c,al);`,
        { c: C(foe ? '#ff6a4a' : c, 1.1), sides: th.sides },
        { add: !foe },
      ),
    );
    rim.scale.set(r, 1, r);
    base.scale.set(r, 1, r);
    fill.scale.set(r, 1, r);
    rune.scale.set(r * 0.93, 1, r * 0.93);
    rune.position.y = 0.012;
    g.add(base, fill, rune, rim);
    g.position.set(x, 0.1, z);
    return this.tw(g, Tm + 0.02, (k, q, dt) => {
      fill.material.uniforms.k.value = k;
      fill.material.uniforms.t.value += dt || 0;
      rune.material.uniforms.o.value = Math.min(1, k * 4) * (0.45 + k * 0.5);
      rune.material.uniforms.t.value += dt || 0;
      if (R() < 0.5 && !this.quiet) {
        const a = R() * TAU;
        this.p(x + Math.cos(a) * r, 0.15, z + Math.sin(a) * r, { c: cc, tex: T.dot, sz: 0.2, l: 0.5, vy: 1.5 + R() * 2 });
      }
    });
  },
  teleLine(u, len, w, Tm) {
    const foe = !!this.me && (u.own || u).team !== this.me.team,
      m = new THREE.Mesh(
        G.plane,
        shader(
          `float x=abs(vUv.x-.5)*2.; float along=1.-vUv.y; float ch=smoothstep(.12,.0,abs(fract(along*9.-t*3.+x*.6)-.5)-.12); float edge=smoothstep(.82,.95,x); float al=.14+k*.2+ch*.3+edge*.7; gl_FragColor=vec4(c,al*smoothstep(1.,.9,along));`,
          { c: C(foe ? '#ff3b2a' : this.colOf(u), 1.2) },
          { add: !foe },
        ),
      );
    this.tw(m, Tm, (k, q, dt) => {
      const dx = Math.sin(u.face),
        dz = Math.cos(u.face);
      m.position.set(u.x + (dx * len) / 2, 0.11, u.z + (dz * len) / 2);
      m.rotation.y = u.face;
      m.scale.set(w * 2 * (0.4 + 0.6 * k), 1, len);
      m.material.uniforms.k.value = k;
      m.material.uniforms.t.value += dt || 0;
    });
  },
  // ---------- конструкции ----------
  crystals(x, z, r, n, d = 1.1, o = {}) {
    const g = new THREE.Group(),
      mat = iceMat(o.c, o.deep);
    g.position.set(x, 0, z);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        q = r * Math.sqrt((i + 0.35) / n) * 0.92,
        big = 1 - (q / (r + 0.01)) * 0.45;
      const cl = new THREE.Group();
      cl.position.set(Math.cos(a) * q, 0, Math.sin(a) * q);
      for (let j = 0; j < 3; j++) {
        const m = new THREE.Mesh(G.crystal, mat),
          lean = j ? 0.5 + R() * 0.25 : R() * 0.18,
          ya = a + (j - 1) * 2.2 + R();
        m.rotation.set(Math.sin(ya) * lean, R() * 6, -Math.cos(ya) * lean);
        m.userData.s = [(j ? 0.1 : 0.2) * big * (o.w || 1), (j ? 0.55 : 1.3) * big * (0.7 + R() * 0.6) * (o.h || 1)];
        cl.add(m);
      }
      cl.userData.delay = (q / (r + 0.01)) * 0.12;
      g.add(cl);
    }
    this.tw(g, d, (k, qq, dt) => {
      mat.uniforms.t.value += dt || 0;
      mat.uniforms.o.value = k > 0.85 ? (1 - k) / 0.15 : 1;
      for (const cl of g.children) {
        const t = Math.max(0, Math.min(1, (k * d - cl.userData.delay) / 0.14)),
          e = t === 0 ? 0.001 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
        for (const m of cl.children) {
          const [w, h] = m.userData.s;
          m.scale.set(w * Math.min(1, t * 2), Math.max(0.001, h * e), w * Math.min(1, t * 2));
        }
      }
    });
    this.items[this.items.length - 1].done = () => {
      if (this.quiet) return;
      for (const cl of g.children) {
        const px = x + cl.position.x,
          pz = z + cl.position.z;
        for (let j = 0; j < 3; j++)
          this.ice.add(px, 0.2 + R() * 0.5, pz, j ? '#cdefff' : '#8fd4f8', { sp: 3, up: 3, sz: 0.14, sy: 1.8, l: 0.8 });
        this.spray(px, 0.6, pz, 3, { c: '#e8fbff', tex: T.snow, sz: 0.3, sp: 2, l: 0.7, g: 2 });
      }
    };
  },
  spikes(x, z, r, n, d = 0.8, c = '#8a7f86') {
    const g = new THREE.Group(),
      mat = new THREE.MeshToonMaterial({ color: c, transparent: true });
    g.position.set(x, 0, z);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++) {
        const a = (i / n) * TAU + j * 0.25,
          q = r * (j ? 0.48 : 0.82) * (0.9 + R() * 0.2);
        const m = new THREE.Mesh(G.crystal, mat);
        m.position.set(Math.cos(a) * q, -0.05, Math.sin(a) * q);
        const lean = 0.45 + R() * 0.25;
        m.rotation.set(Math.sin(a) * lean, R() * 6, -Math.cos(a) * lean);
        m.userData.s = [(j ? 0.2 : 0.3) * (0.7 + R() * 0.6), (j ? 0.75 : 1.2) * (0.6 + R() * 0.7)];
        m.castShadow = true;
        g.add(m);
      }
    this.tw(g, d, k => {
      const e = k < 0.14 ? k / 0.14 : 1 - Math.max(0, (k - 0.6) / 0.4) ** 2;
      for (const m of g.children) {
        const [w, h] = m.userData.s;
        m.scale.set(w, Math.max(0.001, h * e * (k < 0.2 ? 1.2 : 1)), w);
      }
      mat.opacity = k > 0.8 ? (1 - k) / 0.2 : 1;
    });
  },
  fireball(x, y, z, r, o = {}) {
    const g = new THREE.Group(),
      m = new THREE.Mesh(G.sph, fireMat(o.hot || '#ffe9a0', o.mid || '#ff6a1a', o.dark || '#4a1a20')),
      core = new THREE.Mesh(G.sph, fireMat('#ffffff', '#ffd76a', '#ff6a1a'));
    g.add(m, core);
    g.position.set(x, y, z);
    this.tw(g, o.d || 0.55, (k, q, dt) => {
      const e = 1 - (1 - k) ** 3;
      m.scale.setScalar(r * (0.22 + 0.5 * e));
      core.scale.setScalar(Math.max(0.001, r * 0.42 * (0.4 + e) * (1 - k)));
      m.material.uniforms.k.value = k;
      core.material.uniforms.k.value = Math.min(1, k * 1.5);
      m.material.uniforms.t.value += dt || 0;
      core.material.uniforms.t.value += (dt || 0) * 1.7;
    });
  },
  // ---------- взрывы: вид зависит от стихии и героя ----------
  boom(x, z, r, c, kind, hero) {
    const big = r > 2.5;
    if (kind === 'bolt') {
      this.arc(V(x + R() * 3 - 1.5, 15, z + R() * 3 - 1.5), V(x, 0, z), '#8fd8ff', big ? 0.24 : 0.16, 0.38, {
        branch: 6,
        depth: 6,
        amp: 0.13,
      });
      if (big)
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05,
            px = x + Math.cos(a) * r * 0.72,
            pz = z + Math.sin(a) * r * 0.72;
          this.arc(V(px + R() - 0.5, 13, pz + R() - 0.5), V(px, 0, pz), '#ffe27a', 0.1, 0.42, { branch: 3, depth: 5, amp: 0.12 });
          this.flash(px, 0.3, pz, '#ffe27a', 1.6, 0.2);
          this.decal(px, pz, 0.7, decalTex('scorch'), '#101a30', 2);
        }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + R(),
          q = r * (0.6 + R() * 0.5);
        this.arc(V(x, 0.2, z), V(x + Math.cos(a) * q, 0.15, z + Math.sin(a) * q), '#8fe4ff', 0.045, 0.3 + R() * 0.15, {
          depth: 4,
          branch: 1,
          amp: 0.28,
        });
      }
      this.flash(x, 0.6, z, '#6fc4ff', r * 1.2, 0.16);
      this.pillar(x, z, r * 0.35, '#8fd8ff', 0.3, 9);
      this.wave(x, z, r, '#8fd8ff');
      this.sparks(x, 0.4, z, '#ffe27a', 26, { sp: 12, up: 3 });
      this.decal(x, z, r * 0.75, decalTex('scorch'), '#101a30', 2.5);
      this.decal(x, z, r * 0.85, decalTex('crack'), '#8fe4ff', 0.9, { add: 1, k: 1.6 });
      this.light(x, 2.5, z, '#aee4ff', 70);
      this.shake(0.35, x, z);
      snd('thunder', x, z);
      this.puffs(x, 0.3, z, '#5a6a88', 6, { sz: 0.8, l: 0.8 });
    } else if (kind === 'ice') {
      this.crystals(x, z, r * 0.88, Math.round(5 + r * 2.6), big ? 1.6 : 1.05, { h: big ? 1.35 : 1 });
      if (big) {
        this.crystals(x, z, 0.5, 1, 1.6, { w: 3.6, h: 2.6 });
        this.spray(x, 5, z, 70, { c: '#ffffff', tex: T.snow, sz: 0.34, sp: 3, up: -4, g: 2, l: 1.4, r: r * 0.8, flat: 1 });
        this.pillar(x, z, r * 0.5, '#bdeeff', 0.5, 8);
        this.shake(0.6, x, z);
      }
      this.wave(x, z, r * 1.05, '#bdf1ff');
      this.decal(x, z, r * 1.08, decalTex('frost'), '#8ccdf2', big ? 3.5 : 2.4, { a: 0.68, grow: 1 });
      this.puffs(x, 0.3, z, '#b8e2fa', big ? 14 : 7, { sp: 4.5, flat: 1, sz: 0.85, a: 0.3, l: 0.8, r: r * 0.4 });
      this.spray(x, 0.5, z, big ? 30 : 16, { c: '#e8fbff', tex: T.shard, sz: 0.35, sp: 7, up: 2.5, g: 8, l: 0.5 });
      this.spray(x, 0.8, z, 18, { c: '#ffffff', tex: T.snow, sz: 0.3, sp: 3, up: 1, g: 1, l: 1.1, r: r * 0.5 });
      this.flash(x, 0.8, z, '#5fbfff', r * 0.7);
      this.light(x, 1.6, z, '#8fdfff', 34, 0.4);
      snd('ice', x, z);
    } else if (kind === 'fire') {
      const meteor = hero === 'oro',
        fox = hero === 'kitsu';
      this.fireball(x, 0.55, z, r * 1.05, meteor ? { hot: '#ffd0a0', mid: '#ff5a5c', dark: '#3a1660' } : {});
      this.flash(x, 0.8, z, '#ffd080', r * 2);
      this.wave(x, z, r * 1.1, meteor ? '#c48cff' : '#ff9a3c', 0.42);
      this.sparks(x, 0.5, z, '#ffc04a', Math.round(10 + r * 6), { sp: 11, up: 4, g: 14, l: 0.55 });
      this.spray(x, 0.5, z, 9, { c: '#ff7a1f', tex: T.flame, sz: 0.9, sp: 3.5, up: 2, g: -2, l: 0.5, spin: 1, rot: 0 });
      this.spray(x, 0.5, z, 12, { c: '#ffd76a', tex: T.dot, sz: 0.16, sp: 4, up: 4, g: 3, dr: 1.2, l: 1.3 });
      this.puffs(x, 0.7, z, '#3a2a32', Math.round(6 + r * 2), { sp: 2.4, up: 1.4, sz: 1.2, l: 1.2, a: 0.6, r: r * 0.3 });
      for (let i = 0; i < 6 + r * 2; i++) this.rocks.add(x, 0.2, z, i % 3 ? '#4a3a34' : '#8a6a50', { sp: 5, up: 6, sz: 0.1 });
      this.decal(x, z, r * 0.95, decalTex('scorch'), '#1a0c08', 3, { a: 0.8 });
      this.decal(x, z, r * 0.7, decalTex('crack'), '#ff7a1a', 1, { add: 1, k: 1.5 });
      if (meteor) {
        this.pillar(x, z, r * 0.4, '#ff8a5c', 0.45, 8);
        this.spikes(x, z, r * 0.8, 7, 1, '#4a3a68');
      }
      if (fox) this.themed('kitsu', x, 0.5, z, 14, { sp: 5 });
      this.light(x, 1.8, z, '#ff9a3c', 60, 0.35);
      this.shake(0.3, x, z);
      snd('boom', x, z);
    } else if (kind === 'rock') {
      this.spikes(x, z, r * 0.9, Math.round(5 + r * 1.6), big ? 1.1 : 0.85);
      for (let i = 0; i < 12 + r * 6; i++)
        this.rocks.add(x, 0.2, z, ['#8a8490', '#6f7480', '#5a5e6b', '#8a6a50'][i % 4], { sp: 5.5, up: 6.5, sz: 0.16, r: r * 0.5 });
      this.wave(x, z, r * 1.1, c, 0.45);
      this.decal(x, z, r * 1.15, decalTex('crack'), '#1d110c', 3, { grow: 1 });
      this.decal(x, z, r * 0.95, decalTex('crack'), '#ff8a2a', 0.8, { add: 1, k: 1.7 });
      this.puffs(x, 0.3, z, '#cbb493', Math.round(10 + r * 4), { sp: 5.5, flat: 1, sz: 1.1, a: 0.6, l: 0.9, dr: 3.5, r: r * 0.3 });
      this.sparks(x, 0.3, z, '#ffb04d', 18, { sp: 8, up: 4 });
      this.flash(x, 0.4, z, '#ffab4d', r * 1.4);
      this.shake(0.55, x, z);
      snd('rock', x, z);
    } else if (kind === 'pull') {
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(G.thick, glow(c, 1.4));
        m.position.set(x, 0.15 + i * 0.3, z);
        this.tw(m, 0.3 + i * 0.12, k => {
          const s = r * (1 - k) + 0.3;
          m.scale.set(s, 1, s);
          m.material.opacity = Math.sin(k * PI) * 0.6;
        });
      }
      for (let i = 0; i < 34; i++) {
        const a = R() * TAU,
          q = r * (0.45 + R() * 0.55),
          px = x + Math.cos(a) * q,
          pz = z + Math.sin(a) * q,
          sp = q * 3;
        this.p(px, 0.2 + R() * 0.6, pz, {
          c: i % 2 ? '#ffab4d' : '#ffe0b0',
          tex: T.streak,
          sz: 0.2,
          l: 0.34,
          vx: -Math.cos(a) * sp,
          vz: -Math.sin(a) * sp,
          stretch: 0.22,
        });
        if (i % 3 === 0)
          this.p(
            px,
            0.3,
            pz,
            { c: '#8a8490', k: 1, tex: T.chip, sz: 0.3, l: 0.4, vx: -Math.cos(a) * sp, vz: -Math.sin(a) * sp, vy: 2, g: 8 },
            true,
          );
      }
      this.decal(x, z, r, runeTex(4, 8), c, 0.7, { add: 1, k: 1.2, spin: -5 });
      this.dust(x, z, 14);
      this.shake(0.25, x, z);
      snd('rock', x, z);
    } else if (kind === 'wind') {
      if (hero === 'icarus') {
        // солнечная волна крыла
        this.wave(x, z, r * 1.1, '#ffb33c', 0.5);
        this.wave(x, z, r * 0.75, '#fff0b0', 0.35, 0.5);
        this.decal(x, z, r, runeTex(8, 24, 1), '#ffc34a', 0.75, { add: 1, k: 1.4, spin: 2.5, grow: 1 });
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU;
          this.p(x + Math.cos(a) * 0.7, 0.8 + R() * 0.5, z + Math.sin(a) * 0.7, {
            c: i % 2 ? '#ffd76a' : '#ff8a3c',
            tex: T.feather,
            sz: 0.55,
            l: 0.7,
            vx: Math.cos(a) * r * 3,
            vz: Math.sin(a) * r * 3,
            vy: R() * 2,
            g: 2,
            dr: 3.5,
            rot: -a,
            spin: 4,
          });
        }
        this.spray(x, 0.3, z, 20, { c: '#ff8a2a', tex: T.flame, sz: 0.8, sp: r * 2.6, flat: 1, up: 1, l: 0.45, dr: 4, spin: 1, rot: 0 });
        this.flash(x, 1, z, '#ffd76a', 3.5, 0.22);
        this.light(x, 2, z, '#ffb84a', 45, 0.35);
      } else if (hero === 'klats') {
        // магнитный импульс
        for (let i = 0; i < 3; i++)
          this.after(i * 0.07, () => this.wave(x, z, r * (1 + i * 0.06), i === 1 ? '#ff8a4c' : '#58e0ff', 0.35, 0.2 + i * 0.4));
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          this.arc(V(x, 1, z), V(x + Math.cos(a) * r, 0.4 + R(), z + Math.sin(a) * r), '#8ff0ff', 0.05, 0.25, {
            depth: 4,
            branch: 0,
            amp: 0.2,
          });
        }
        this.decal(x, z, r, runeTex(6, 24), '#58e0ff', 0.6, { add: 1, k: 1.5, spin: -6, grow: 1 });
        this.flash(x, 1, z, '#58e0ff', 3, 0.2);
        this.sparks(x, 1, z, '#bff4ff', 24, { sp: 12, flat: 1 });
      } else {
        // вихрь
        for (let i = 0; i < 3; i++) this.ring(x, z, r * (1 - i * 0.16), i ? c : '#ffffff', 0.32 + i * 0.1, 0.2, 0.2 + i * 0.4);
        this.wave(x, z, r * 1.1, c, 0.45);
        for (let j = 0; j < 4; j++) {
          const m = ribbonMesh(24, j % 2 ? '#ffffff' : c, 1.1);
          this.tw(m, 0.6, k => {
            if (!this.cam) return;
            const pts = range(24).map(i => {
              const t = i / 23,
                a = (j * PI) / 2 + k * 9 - t * 3.6,
                q = r * (0.3 + k * 0.75) * (1 - t * 0.25);
              return V(x + Math.cos(a) * q, 0.25 + j * 0.3 + k * 1.2 - t * 0.5, z + Math.sin(a) * q);
            });
            fillRibbon(
              m.geometry,
              pts,
              this.cam,
              t => 0.16 * Math.sin(t * PI),
              t => (1 - t) * 0.9,
            );
            m.material.uniforms.o.value = 1 - k * k;
          });
        }
        for (let i = 0; i < 28; i++) {
          const a = R() * TAU,
            q = 0.4 + R(),
            sp = 6 + R() * 4;
          this.p(
            x + Math.cos(a) * q,
            0.3 + R(),
            z + Math.sin(a) * q,
            {
              c: i % 2 ? '#9df0b4' : '#cfe86a',
              k: 1.1,
              tex: T.leaf,
              sz: 0.36,
              l: 0.8,
              vx: -Math.sin(a) * sp + Math.cos(a) * 4,
              vz: Math.cos(a) * sp + Math.sin(a) * 4,
              vy: 1 + R() * 2,
              g: 3,
              dr: 2.6,
              rot: R() * 6,
              spin: (R() - 0.5) * 14,
            },
            i % 3 > 0,
          );
        }
      }
      this.dust(x, z, 14);
      this.sparks(x, 0.7, z, c, 12, { sp: 10, flat: 1 });
      this.shake(0.2, x, z);
      snd('wind', x, z);
    } else if (kind === 'time') {
      const g = new THREE.Group(),
        m = glow('#ffd070', 1.6, 1, true);
      const hands = [0.72, 0.5].map((l, i) => {
        const p = new THREE.Group(),
          o = new THREE.Mesh(G.plane, m);
        o.position.z = l / 2;
        o.scale.set(0.05, 1, l);
        p.add(o);
        p.userData.s = i ? 3 : 14;
        g.add(p);
        return p;
      });
      g.position.set(x, 0.18, z);
      this.decal(x, z, r, decalTex('clock'), '#ffc65c', 1, { add: 1, k: 1.5, grow: 1, rot: 0 });
      this.tw(g, 0.9, k => {
        const s = r * Math.min(1, k * 6);
        g.scale.set(s, 1, s);
        for (const p of hands) p.rotation.y = -(1 - (1 - k) ** 3) * p.userData.s;
        m.opacity = 1 - k * k;
      });
      const dome = new THREE.Mesh(G.sph, shieldMat('#ffc65c', '#fff0c0', 3));
      dome.position.set(x, 0, z);
      this.tw(dome, 0.5, (k, q, dt) => {
        dome.scale.setScalar(r * (0.2 + 0.8 * (1 - (1 - k) ** 3)));
        dome.material.uniforms.o.value = (1 - k) ** 1.5;
        dome.material.uniforms.t.value += (dt || 0) * 4;
      });
      this.wave(x, z, r, '#ffc65c');
      this.themed('eon', x, 0.8, z, 18, { sp: 5 });
      snd('time', x, z);
    } else if (kind === 'void') {
      const m = new THREE.Mesh(G.sph, fireMat('#f0d0ff', '#8a3ad8', '#14062a'));
      m.position.set(x, 0.8, z);
      this.tw(m, 0.7, (k, q, dt) => {
        m.scale.setScalar(r * (0.15 + 0.9 * (1 - (1 - k) ** 3)));
        m.material.uniforms.k.value = k;
        m.material.uniforms.t.value += (dt || 0) * 2;
      });
      this.wave(x, z, r * 1.8, '#c48cff', 0.55);
      this.wave(x, z, r * 1.2, '#ff8a5c', 0.4, 0.6);
      this.sparks(x, 0.8, z, '#e4c4ff', 40, { sp: 15, l: 0.5 });
      this.themed('oro', x, 0.8, z, 24, { sp: 8 });
      this.pillar(x, z, r * 0.55, '#c48cff', 0.55, 12);
      this.decal(x, z, r * 1.3, decalTex('crack'), '#c48cff', 1.6, { add: 1, k: 1.5, grow: 1 });
      for (let i = 0; i < 22; i++) this.rocks.add(x, 0.3, z, i % 2 ? '#3a2c58' : '#5a4a7a', { sp: 6, up: 8, sz: 0.18, r: 1 });
      this.flash(x, 1, z, '#d9b0ff', r * 3, 0.25);
      this.light(x, 2, z, '#c48cff', 80, 0.5);
      this.shake(0.8, x, z);
      snd('boom', x, z);
      snd('void', x, z);
    } else {
      this.wave(x, z, r, c);
      this.flash(x, 0.5, z, c, r * 1.4);
      this.themed(hero, x, 0.5, z, 18, { sp: 6 });
      this.puffs(x, 0.3, z, c, 7, { sp: 3, flat: 1, sz: 0.8, a: 0.4 });
      if (c === '#9fe05a') this.spray(x, 0.5, z, 16, { c: '#c6ff8a', tex: T.dot, sz: 0.24, sp: 5, up: 4, g: 14, l: 0.6 });
    }
  },
  cleave(x, z, dx, dz, L, c) {
    const f = Math.atan2(dx, dz),
      g = new THREE.Group(),
      blade = new THREE.Group();
    // призрачный меч-великан
    const mat = shader(
      `float n=fbm(vec3(vP.x*6.,vP.y*3.-t*5.,vP.z*3.)); float e=smoothstep(.3,.5,abs(vP.x)); gl_FragColor=vec4(mix(c,vec3(2.2),e*.7+smoothstep(.65,.85,n)),(.5+n*.6+e*.4)*o);`,
      { c: C(c, 1.3) },
    );
    const shape = new THREE.Shape(
        [
          [-0.3, 0],
          [0.3, 0],
          [0.42, 0.62],
          [0, 1],
          [-0.42, 0.62],
        ].map(p => new THREE.Vector2(...p)),
      ),
      sg = new THREE.ShapeGeometry(shape).rotateX(PI / 2);
    const sword = new THREE.Mesh(sg, mat);
    sword.userData.geo = 1;
    sword.scale.set(1.5, 1, L * 0.9);
    sword.rotation.z = PI / 2;
    blade.add(sword);
    blade.position.set(x, 0.5, z);
    blade.rotation.order = 'YXZ';
    blade.rotation.y = f;
    this.tw(blade, 0.55, (k, q, dt) => {
      blade.rotation.x = -1.55 * Math.max(0, 1 - k * 4) ** 2;
      mat.uniforms.o.value = 1 - Math.max(0, k - 0.4) / 0.6;
      mat.uniforms.t.value += dt || 0;
    });
    const m = new THREE.Mesh(
      G.plane,
      shader(
        `float x=abs(vUv.x-.5)*2.; float n=fbm(vec3(vUv.x*6.,vUv.y*14.-t*2.,0.)); float al=smoothstep(1.,.0,x+(n-.5)*.9)*(1.-k); gl_FragColor=vec4(mix(c,vec3(2.),smoothstep(.35,0.,x)*(1.-k)),al);`,
        { c: C(c, 1.4) },
      ),
    );
    m.position.set(x + (dx * L) / 2, 0.13, z + (dz * L) / 2);
    m.rotation.y = f;
    m.scale.set(2.6, 1, L);
    this.tw(m, 1.1, (k, q, dt) => {
      m.material.uniforms.k.value = k;
      m.material.uniforms.t.value += dt || 0;
    });
    g.visible = false;
    for (let i = 1; i < 9; i++)
      this.after(i * 0.028, () => {
        const a = x + (dx * i * L) / 9,
          b = z + (dz * i * L) / 9;
        this.decal(a, b, 1.2, decalTex('crack'), '#14241c', 2.5);
        this.spray(a, 0.3, b, 7, { c: '#6dffb4', tex: T.flame, sz: 0.9, sp: 1.6, up: 5, g: -1, l: 0.55, spin: 1, rot: 0 });
        this.spray(a, 0.3, b, 2, { c: '#c8ffe0', tex: T.skull, sz: 0.6, sp: 0.8, up: 3.5, g: -1, l: 0.9, rot: 0, spin: 0 });
        this.dust(a, b, 5);
        for (let j = 0; j < 3; j++) this.rocks.add(a, 0.2, b, j ? '#5a5e6b' : '#8a7f86', { sp: 4, up: 6, sz: 0.15 });
      });
    this.light(x + dx * 4, 2, z + dz * 4, c, 80, 0.5);
    snd('boom', x, z);
  },
  blink(x1, z1, x2, z2, c, hero) {
    for (const [i, [x, z]] of [
      [x1, z1],
      [x2, z2],
    ].entries()) {
      this.flash(x, 1, z, c, 2.4, 0.18);
      this.themed(hero, x, 1, z, 12, { sp: 4, up: 1 });
      this.wave(x, z, 1.4, c, 0.35);
      for (let j = 0; j < 12; j++)
        this.p(x + (R() - 0.5) * 0.9, R() * 0.8, z + (R() - 0.5) * 0.9, {
          c,
          tex: T.streak,
          sz: 0.18,
          l: 0.35,
          vy: (i ? -2 : 1) * (5 + R() * 6),
          stretch: 0.25,
          k: 1.6,
        });
      if (hero === 'volta') this.arc(V(x, 6, z), V(x, 0, z), c, 0.1, 0.22);
      else this.pillar(x, z, 0.55, c, 0.3, 4);
      if (hero === 'noks') this.puffs(x, 0.8, z, '#2a1c44', 10, { sz: 1, a: 0.7 });
    }
    if (hero) this.decal(x2, z2, 1.2, runeTex(THEME[hero].sides, THEME[hero].glyph, THEME[hero].star), c, 0.6, { add: 1, k: 1.3, spin: 4 });
    for (let i = 0; i < 14; i++) {
      const k = i / 14;
      this.p(x1 + (x2 - x1) * k, 1, z1 + (z2 - z1) * k, { c, tex: T.glow, sz: 0.55, l: 0.12 + k * 0.2 });
    }
  },
  death(u, cause) {
    const c = this.colOf(u);
    if (cause === 'fall') {
      this.puffs(u.x, -14, u.z, '#ffffff', 18, { sp: 6, sz: 2.2, l: 1.1, a: 0.6 });
      this.themed(u.hero, u.x, -12, u.z, 16, { up: 14, g: 8, l: 1.2 });
    } else {
      this.flash(u.x, 1, u.z, c, 4, 0.25);
      this.wave(u.x, u.z, 2.6, c, 0.55);
      this.pillar(u.x, u.z, 0.8, c, 0.7, 8);
      this.themed(u.hero, u.x, 1, u.z, 36, { sp: 7, up: 2, l: 1 });
      this.sparks(u.x, 1, u.z, '#ffffff', 20, { sp: 12 });
      this.p(u.x, 1.2, u.z, { c: '#ffffff', tex: T.skull, sz: 1.3, l: 1.3, vy: 1.6, k: 1.3 });
      this.spray(u.x, 0.6, u.z, 16, { c, tex: T.dot, sz: 0.25, sp: 1.4, up: 3, g: -1.5, l: 1.3, r: 0.4 });
      this.shake(0.4, u.x, u.z);
    }
    snd('death', u.x, u.z);
    this.on.death?.(u, cause);
  },
  tileFall(t) {
    if (R() < 0.55) {
      this.puffs(t.x, -0.2, t.z, '#b7a58f', 2, { sp: 1.4, sz: 0.9, l: 0.8, a: 0.5, r: 0.6 });
      this.rocks.add(t.x, -0.1, t.z, '#8a6a55', { sp: 1.5, up: 1.5, sz: 0.12, r: 0.5, l: 0.5 });
    }
    snd('crumble', t.x, t.z);
  },
  lob(x, z, tx, tz, Tm, look, c) {
    const m = projMesh(look, c),
      h = 3 + Math.hypot(tx - x, tz - z) * 0.18,
      tr = new Trail('#ff9a3c', 0.1);
    this.g.add(tr.mesh);
    this.trails.add(tr);
    this.tw(m, Tm, (k, q, dt) => {
      m.position.set(x + (tx - x) * k, 0.9 + h * 4 * k * (1 - k) * 0.6 - k * 0.7, z + (tz - z) * k);
      m.rotation.set(k * 9, k * 5, 0);
      tr.step(dt || 0, this.cam, m.position);
      this.sparks(m.position.x, m.position.y + 0.3, m.position.z, '#ffe27a', 1, { sp: 3, sz: 0.12 });
    });
    this.items[this.items.length - 1].done = () => {
      tr.dead = 1;
    };
  },
  drop(x, z, Tm, look, c) {
    const m = projMesh(look, c),
      big = look === 'meteor';
    if (!big) m.rotation.x = PI / 2;
    const tr = new Trail(big ? '#ff6a5c' : '#ffb84a', big ? 0.75 : 0.2, { n: 22, life: 0.3 });
    this.g.add(tr.mesh);
    this.trails.add(tr);
    this.decal(x, z, big ? 1.8 : 1, decalTex('soft'), '#10081a', Tm + 0.05, { a: 0.55, in: Tm, grow: 1, fade: 0.05 });
    this.tw(m, Tm, (k, q, dt) => {
      const e = k * k,
        y = 15 * (1 - e);
      m.position.set(x - 4 * (1 - e), y, z - 2 * (1 - e));
      if (big) m.rotation.set(k * 5, k * 3, 0);
      else m.lookAt(x, 0, z);
      tr.step(dt || 0, this.cam, m.position);
      this.spray(m.position.x, y + 0.3, m.position.z, big ? 3 : 1, {
        c: big ? '#ff7a3c' : '#ffb84a',
        tex: T.flame,
        sz: big ? 1.3 : 0.45,
        sp: 0.8,
        l: 0.35,
        g: -2,
        rot: 0,
        spin: 1,
      });
      if (big) this.puffs(m.position.x, y + 0.6, m.position.z, '#4a2a48', 1, { sz: 1, l: 0.7 });
    });
    this.items[this.items.length - 1].done = () => {
      tr.dead = 1;
    };
  },
};
