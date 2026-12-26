import * as THREE from 'three';
import { projMesh } from '../../models/projectiles.js';
import { T, Trail, decalTex, col as C, shader, shieldMat, swirlMat, runeTex, columnMat, ribbonMesh, fillRibbon } from '../primitives.js';
import { R, PI, V, range, G, TAU, glow } from '../fx-assets.js';
import { LINK } from '../fx-assets.js';

/** Визуал сущностей мира: снаряды, зоны, стены, порталы. Подмешивается в FX.prototype. */
export const entitiesMethods = {
  // ---------- снаряды ----------
  proj(p) {
    const m = projMesh(p.look, p.c),
      L = p.look,
      hero = p.own?.hero;
    this.g.add(m);
    const TR = {
      spark: ['#7fd8ff', 0.2],
      orb: [p.c, 0.2],
      big: [p.c, 0.5],
      shard: ['#8fe4ff', 0.2],
      arrow: ['#d8ffe0', 0.07],
      bigarrow: ['#b8ffd0', 0.3],
      glaive: ['#b388ff', 0.34],
      dagger: ['#b388ff', 0.1],
      rocket: ['#ff9a3c', 0.14],
      pellet: ['#ffc04a', 0.08],
      crescent: ['#ff6a1a', 0.55],
      bola: ['#ff8a2f', 0.3],
      gust: ['#e8fff0', 0.5],
      skel: ['#4ae89a', 0.22],
      firewave: ['#ff6a1a', 0.6],
    }[L];
    const trail = TR && new Trail(TR[0], TR[1], { life: L === 'glaive' || L === 'bigarrow' ? 0.28 : 0.18 });
    if (trail) {
      this.g.add(trail.mesh);
      this.trails.add(trail);
    }
    let links,
      acc = 0,
      last = 0;
    if (p.chain) {
      links = range(26).map(i => {
        const o = new THREE.Mesh(G.link, LINK);
        this.g.add(o);
        return o;
      });
    }
    const upd = dt => {
      const y = p.y + (L === 'skel' ? Math.abs(Math.sin(p.t * 14)) * 0.15 : 0);
      m.position.set(p.x, y, p.z);
      m.rotation.y = Math.atan2(p.dx, p.dz);
      if (p.spin) m.rotation.y += p.t * 24;
      if (L === 'bola') m.rotation.y += p.t * 16;
      if (L === 'bigarrow' || L === 'gust' || L === 'spark') m.rotation.z = p.t * 12;
      if (L === 'big') m.rotation.set(p.t * 2, p.t * 3, p.t);
      if (L === 'bomb') m.rotation.x = p.t * 9;
      if (L === 'rockwave' || L === 'icewave') {
        const s = Math.min(1, p.t * 7) * (0.85 + Math.sin(p.t * 30) * 0.15);
        m.scale.set(1, s, 1);
      }
      if (L === 'orb') m.scale.setScalar(1 + Math.sin(p.t * 40) * 0.1);
      if (links)
        links.forEach((o, i) => {
          const k = (i + 0.5) / links.length;
          o.position.set(
            p.u.x + (p.x - p.u.x) * k,
            0.95 + Math.sin(k * PI) * 0.12 + Math.sin(k * 14 - p.t * 30) * 0.05 * (1 - k),
            p.u.z + (p.z - p.u.z) * k,
          );
          o.lookAt(p.x, 0.95, p.z);
          o.rotateZ(i % 2 ? PI / 2 : 0);
          o.visible = i < Math.hypot(p.x - p.u.x, p.z - p.u.z) / 0.2;
        });
      if (!dt) return;
      trail?.step(dt, this.cam, m.position);
      acc += dt;
      const tick = acc > 0.022;
      if (tick) acc = 0;
      const bx = p.x - p.dx * 0.25,
        bz = p.z - p.dz * 0.25;
      const halo = {
        spark: ['#8fd8ff', 1.1],
        orb: [p.c, 1.1],
        big: [p.c, 2],
        shard: ['#8fe4ff', 0.9],
        glaive: ['#b388ff', 1.1],
        firewave: ['#ff8a2a', 1.5],
        bigarrow: ['#9df0b4', 1.3],
        crescent: ['#ff6a1a', 1.5],
        pellet: ['#ffc04a', 0.5],
        dagger: ['#b388ff', 0.6],
      }[L];
      if (halo) this.p(p.x, y, p.z, { c: halo[0], tex: T.glow, sz: halo[1], l: 0.05, a: 0.55 });
      if (!tick) return;
      const spit = (c, tex, o = {}, n) => this.spray(bx, y, bz, 1, { c, tex, sz: 0.3, sp: 1, l: 0.35, ...o }, n);
      if (L === 'spark') {
        spit('#ffe27a', T.streak, { sp: 4, stretch: 0.25, sz: 0.12, k: 1.8 });
        if (p.t - last > 0.06) {
          last = p.t;
          this.arc(V(p.x, y, p.z), V(p.x - p.dx + (R() - 0.5), y + (R() - 0.5), p.z - p.dz + (R() - 0.5)), '#8fe4ff', 0.03, 0.1, {
            depth: 3,
            branch: 0,
            amp: 0.4,
          });
        }
      } else if (L === 'shard') {
        spit('#ffffff', T.snow, { sz: 0.3, g: 1 });
        spit('#bfe8ff', T.smoke, { sz: 0.55, a: 0.3, grow: 1, l: 0.4, sp: 0.4 }, true);
      } else if (L === 'orb' || L === 'big') {
        spit(p.c, hero === 'eon' ? T.rune : T.star, { sz: L === 'big' ? 0.5 : 0.28, sp: 2, l: 0.45 });
        spit(p.c, T.dot, { sz: 0.22, r: 0.35, sp: 0.5 });
        if (L === 'big' && R() < 0.2) this.wave(p.x, p.z, 0.8, p.c, 0.35);
      } else if (L === 'arrow') {
        if (R() < 0.4) spit('#cfe86a', T.leaf, { sz: 0.2, l: 0.5, g: 2 }, true);
      } else if (L === 'bigarrow') {
        const a = p.t * 30;
        this.p(
          p.x + p.dz * Math.cos(a) * 0.45,
          y + Math.sin(a) * 0.45,
          p.z - p.dx * Math.cos(a) * 0.45,
          { c: '#cfe86a', tex: T.leaf, sz: 0.3, l: 0.5, rot: a, spin: 6 },
          true,
        );
        spit('#eaffef', T.streak, { sz: 0.16, sp: 0.2, vx: 0, stretch: 0.1 });
      } else if (L === 'glaive') spit('#e8d8ff', T.star, { sz: 0.3, r: 0.4, sp: 0.6 });
      else if (L === 'dagger') spit('#b388ff', T.shard, { sz: 0.22 });
      else if (L === 'rocket') {
        spit('#ff9a3c', T.flame, { sz: 0.42, l: 0.16, rot: 0, sp: 0.4, k: 1.6 });
        if (R() < 0.7) this.puffs(bx - p.dx * 0.3, y, bz - p.dz * 0.3, '#b8aeb4', 1, { sz: 0.55, l: 0.8, sp: 0.5, a: 0.5 });
      } else if (L === 'pellet') {
        if (R() < 0.5) spit('#ffd76a', T.dot, { sz: 0.12 });
      } else if (L === 'crescent') {
        for (let i = 0; i < 2; i++)
          this.spray(p.x + p.dz * (R() - 0.5) * 1.5, 0.7, p.z - p.dx * (R() - 0.5) * 1.5, 1, {
            c: i ? '#ffd24a' : '#ff5a1a',
            tex: T.flame,
            sz: 0.65,
            sp: 0.6,
            up: 1.4,
            l: 0.35,
            rot: 0,
            spin: 1,
          });
        if (R() < 0.3) spit('#ffd76a', T.feather, { sz: 0.35, l: 0.6, g: 2 });
        if (R() < 0.15) this.decal(p.x, p.z, 0.65, decalTex('scorch'), '#2a1008', 1.6, { a: 0.6 });
      } else if (L === 'bola') spit('#ff8a2f', T.flame, { sz: 0.6, r: 0.35, rot: 0, sp: 0.5, g: -2 });
      else if (L === 'gust') {
        const a = p.t * 22 + R();
        this.p(
          p.x + p.dz * Math.cos(a) * 0.8,
          y + Math.sin(a) * 0.6,
          p.z - p.dx * Math.cos(a) * 0.8,
          { c: '#cfe86a', tex: T.leaf, sz: 0.34, l: 0.45, vx: p.dx * 4, vz: p.dz * 4, rot: a, spin: 9 },
          true,
        );
        spit('#e8fff0', T.smoke, { sz: 0.8, a: 0.25, l: 0.35, grow: 1 }, true);
      } else if (L === 'skel') {
        spit('#6dffb4', T.flame, { sz: 0.5, l: 0.4, g: -2, rot: 0, sp: 0.4 });
        if (R() < 0.25) this.dust(p.x, p.z, 1);
      } else if (L === 'firewave') {
        spit('#ff8a2a', T.flame, { sz: 0.45, rot: 0, sp: 0.3, l: 0.25 });
        if (R() < 0.45) spit('#ffd76a', T.feather, { sz: 0.32, l: 0.65, g: 2, sp: 1.2 });
      } else if (L === 'rockwave') {
        this.puffs(p.x, 0.25, p.z, '#cbb493', 1, { sz: 1, sp: 1.4, l: 0.7 });
        for (let i = 0; i < 2; i++) this.rocks.add(p.x, 0.15, p.z, i ? '#8a8490' : '#6f7480', { sp: 3, up: 4.5, sz: 0.12, r: 0.7, l: 0.6 });
        this.sparks(p.x, 0.2, p.z, '#ffab4d', 2, { sp: 4, up: 3 });
        if (p.t - last > 0.075) {
          last = p.t;
          this.decal(p.x, p.z, 0.95, decalTex('crack'), '#1d110c', 2.2);
          this.decal(p.x, p.z, 0.7, decalTex('crack'), '#ff8a2a', 0.55, { add: 1, k: 1.6 });
        }
      } else if (L === 'icewave') {
        this.puffs(p.x, 0.2, p.z, '#e4f6ff', 1, { sz: 0.9, a: 0.45, l: 0.6 });
        spit('#ffffff', T.snow, { r: 0.7, sp: 1.5, up: 1.5, g: 2, l: 0.6 });
        if (p.t - last > 0.085) {
          last = p.t;
          this.decal(p.x, p.z, 1, decalTex('frost'), '#dff6ff', 1.8, { a: 0.7 });
          this.crystals(p.x - p.dx * 0.5, p.z - p.dz * 0.5, 0.55, 2, 0.65, { h: 0.55 });
        }
      } else if (L === 'hook') {
        if (R() < 0.4) spit('#c9d3e4', T.star, { sz: 0.25 });
      }
    };
    upd(0);
    return {
      update: upd,
      end: f => {
        m.removeFromParent();
        links?.forEach(o => o.removeFromParent());
        if (trail) trail.dead = 1;
        if (f) {
          this.impact(p.x, p.y + 0.1, p.z, hero, p.r > 0.4);
          if (L === 'shard') {
            for (let i = 0; i < 6; i++) this.ice.add(p.x, p.y, p.z, '#cdefff', { sp: 4, up: 3, sz: 0.09, sy: 1.8, l: 0.6 });
          }
          if (p.r > 0.4) this.wave(p.x, p.z, 1.1, p.c, 0.3);
        }
      },
    };
  },
  // ---------- зоны ----------
  zone(o) {
    const g = new THREE.Group();
    this.g.add(g);
    let f = () => {},
      acc = 0;
    const flat = (mat, y = 0) => {
      const m = new THREE.Mesh(G.quad, mat);
      m.position.y = y;
      g.add(m);
      return m;
    };
    if (o.kind === 'ball') f = this.ballOrb(o, g);
    else if (o.kind === 'foxfire') f = this.foxOrbs(o, g);
    else if (o.kind === 'rot') {
      const pool = flat(swirlMat('#2f5a1a', '#8fd83a', { add: false, sp: 0.9, tw: 3, base: 0.42 })),
        top = flat(swirlMat('#3a6a10', '#c6ff6a', { sp: -1.3, tw: -4, base: 0.0 }), 0.03),
        rim = new THREE.Mesh(G.ring, glow('#c6ff6a', 1.3, 0.8));
      g.add(rim);
      f = (dt, o) => {
        const k = Math.min(1, (o.T - o.t) * 4) * Math.min(1, o.t * 3);
        pool.scale.set(o.r * k, 1, o.r * k);
        top.scale.set(o.r * k * 0.9, 1, o.r * k * 0.9);
        rim.scale.set(o.r * k * (0.97 + Math.sin(o.t * 6) * 0.025), 1, o.r * k * (0.97 + Math.sin(o.t * 6) * 0.025));
        pool.material.uniforms.t.value += dt;
        top.material.uniforms.t.value += dt;
        pool.material.uniforms.o.value = 0.85 * k;
        acc += dt;
        while (acc > 0.03) {
          acc -= 0.03;
          const a = R() * TAU,
            q = Math.sqrt(R()) * o.r,
            x = o.x + Math.cos(a) * q,
            z = o.z + Math.sin(a) * q;
          this.puffs(x, 0.35, z, R() < 0.5 ? '#86bf3a' : '#4f7a2a', 1, { sp: 0.4, up: 0.7, sz: 1.3, l: 1.3, a: 0.32 });
          if (R() < 0.5) this.p(x, 0.15, z, { c: '#d6ff8a', tex: T.bubble, sz: 0.14 + R() * 0.22, l: 0.9, vy: 0.8 + R(), grow: 0.6 });
          if (R() < 0.06) this.p(x, 0.5, z, { c: '#c6ff6a', tex: T.skull, sz: 0.55, l: 1.1, vy: 0.9, a: 0.6 });
        }
      };
    }
    if (o.kind === 'chrono') {
      const dome = new THREE.Mesh(G.sph, shieldMat('#ffb83c', '#fff0c0', 3)),
        clock = flat(
          new THREE.MeshBasicMaterial({
            map: decalTex('clock'),
            color: C('#ffd070', 1.3),
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
          0.02,
        ),
        fill = new THREE.Mesh(G.disc, glow('#6a4a18', 1, 0.28));
      g.add(dome, fill);
      const hands = [0.8, 0.55].map(l => {
        const p = new THREE.Group(),
          q = new THREE.Mesh(G.plane, glow('#fff0c0', 1.8, 1, true));
        q.position.z = l / 2;
        q.scale.set(0.035, 1, l);
        p.add(q);
        p.position.y = 0.05;
        g.add(p);
        return p;
      });
      const gears = range(3).map(i => {
        const q = new THREE.Mesh(
          G.quad,
          new THREE.MeshBasicMaterial({
            map: runeTex(12, 12),
            color: C('#ffc65c', 1.4),
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            opacity: 0.55,
          }),
        );
        q.position.y = 0.25 + i * 0.28;
        g.add(q);
        return q;
      });
      f = (dt, o) => {
        const k = Math.min(1, (o.T - o.t) * 7) * Math.min(1, o.t * 6);
        g.scale.setScalar(Math.max(0.01, o.r * k));
        dome.material.uniforms.t.value += dt * 0.35;
        dome.material.uniforms.o.value = 0.85;
        hands[0].rotation.y -= dt * 0.5;
        hands[1].rotation.y -= dt * 0.12;
        clock.rotation.y += dt * 0.05;
        gears.forEach((q, i) => {
          const s = 0.5 - i * 0.1;
          q.scale.set(s, 0.001, s);
          q.rotation.y += dt * (i % 2 ? -0.4 : 0.3);
        });
        if (R() < 0.6) {
          const a = R() * TAU,
            q = R() * o.r;
          this.p(o.x + Math.cos(a) * q, R() * 2.4, o.z + Math.sin(a) * q, {
            c: '#ffe9b0',
            tex: R() < 0.25 ? T.rune : T.dot,
            sz: 0.24,
            l: 1.2,
            k: 1.4,
          });
        }
      };
    }
    if (o.kind === 'hole') {
      const core = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: '#030108' })),
        halo = new THREE.Mesh(
          G.sph,
          shader(
            `float fr=abs(dot(vN,vV)); float n=fbm(vP*3.+vec3(t*2.)); float al=pow(1.-fr,1.5)*smoothstep(0.,.35,fr)*2.4+smoothstep(.6,.8,n)*(1.-fr); gl_FragColor=vec4(mix(c,vec3(2.),pow(1.-fr,3.)),al*o);`,
            { c: C('#b46cff', 1.6) },
            { side: THREE.FrontSide },
          ),
        );
      const disk = new THREE.Mesh(G.quad, swirlMat('#7a2ad8', '#ffb07a', { tw: 9, sp: 9, hole: 0.34, base: 0.15 })),
        disk2 = new THREE.Mesh(G.quad, swirlMat('#3a1a7a', '#e4a8ff', { tw: 8, sp: 6, hole: 0.12, base: 0.2 })),
        floor = flat(swirlMat('#14062a', '#7a3ac0', { add: false, tw: 6, sp: 2.5, base: 0.4 }));
      const rings = [0, 1].map(i => {
        const q = new THREE.Mesh(G.tor, glow(i ? '#ff8a5c' : '#e4a8ff', 1.8, 1, true));
        g.add(q);
        return q;
      });
      g.add(core, halo, disk, disk2);
      f = (dt, o) => {
        const k = Math.min(1, (o.T - o.t) * 4),
          e = o.t < 0.25 ? o.t / 0.25 : 1,
          z = 1.05 * k * e,
          y = 1.1;
        core.position.y = halo.position.y = disk.position.y = y;
        core.scale.setScalar(Math.max(0.01, z * 0.8));
        halo.scale.setScalar(Math.max(0.01, z * 1.15));
        disk.scale.set(z * 2.4, 1, z * 2.4);
        disk.rotation.set(0.3, 0, 0.18);
        disk2.position.y = 0.55;
        disk2.scale.set(o.r * 0.7 * k, 1, o.r * 0.7 * k);
        floor.position.y = 0.02;
        floor.scale.set(o.r * k, 1, o.r * k);
        rings.forEach((q, i) => {
          q.position.y = y;
          q.scale.setScalar(z * (1.45 + i * 0.35));
          q.rotation.set(i ? -0.5 : 0.45, q.rotation.y + dt * (i ? -6 : 5), i ? -0.4 : 0.35);
        });
        for (const q of [halo, disk, disk2, floor]) q.material.uniforms.t.value += dt;
        for (let i = 0; i < 4; i++) {
          const a = R() * TAU,
            s = o.r * (0.55 + R() * 0.5),
            ry = 0.2 + R() * 1.6;
          this.p(o.x + Math.cos(a) * s, ry, o.z + Math.sin(a) * s, {
            c: R() < 0.5 ? '#c48cff' : '#ff9a6c',
            tex: T.streak,
            sz: 0.16,
            l: 0.42,
            vx: -Math.cos(a) * s * 1.6 - Math.sin(a) * 5,
            vz: -Math.sin(a) * s * 1.6 + Math.cos(a) * 5,
            vy: (y - ry) * 2,
            stretch: 0.22,
            k: 1.6,
          });
        }
        if (R() < 0.25) {
          const a = R() * TAU,
            s = o.r * 0.8;
          this.p(
            o.x + Math.cos(a) * s,
            0.2,
            o.z + Math.sin(a) * s,
            {
              c: '#5a4a7a',
              k: 1,
              tex: T.chip,
              sz: 0.34,
              l: 0.7,
              vx: -Math.cos(a) * 5 - Math.sin(a) * 3,
              vz: -Math.sin(a) * 5 + Math.cos(a) * 3,
              vy: 1.6,
              spin: 8,
            },
            true,
          );
        }
        this.sh = Math.max(this.sh, 0.12);
      };
    }
    const up = (dt, o) => {
      g.position.set(o.x, 0.1, o.z);
      f(dt, o);
    };
    up(0, o);
    g.traverse(m => {
      if (m.material) m.material.userData.own = 1;
    });
    return { update: up, end: () => this.kill({ o: g }) };
  },
  wall(o) {
    const g = new THREE.Group();
    this.g.add(g);
    const dx = o.x2 - o.x1,
      dz = o.z2 - o.z1,
      L = Math.hypot(dx, dz);
    let tk = 0,
      next = 0;
    if (o.kind === 'storm') {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(L, 2.3),
        shader(`vec2 u=vUv; float s=0.; for(int i=0;i<3;i++){ float fi=float(i); float y=.25+.25*fi+(fbm(vec3(u.x*7.,t*(3.+fi),fi*9.))-.5)*.6; s+=min(1.,.01/abs(u.y-y)); }
        float n=fbm(vec3(u.x*9.,u.y*4.-t*3.,t)); float al=s*.85+smoothstep(.55,.8,n)*.3+.16*(1.-u.y); al*=smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x)*smoothstep(1.,.75,u.y); gl_FragColor=vec4(mix(vec3(.25,.6,1.4),vec3(1.8,1.7,1.3),clamp(s*.8-.2,0.,1.)),al*o);`),
      );
      m.userData.geo = 1;
      m.position.y = 1.2;
      m.rotation.y = -Math.atan2(dz, dx);
      g.position.set((o.x1 + o.x2) / 2, 0, (o.z1 + o.z2) / 2);
      g.add(m);
      const ends = [-1, 1].map(s => {
        const p = new THREE.Group();
        p.position.set((dx / 2) * s, 0, (dz / 2) * s);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, 2.2, 6), new THREE.MeshToonMaterial({ color: '#3a4a7a' }));
        post.position.y = 1.1;
        post.userData.geo = 1;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), glow('#8fe9ff', 2));
        gem.position.y = 2.55;
        gem.userData.geo = 1;
        const r1 = new THREE.Mesh(G.tor, glow('#ffe27a', 1.6));
        r1.scale.setScalar(0.3);
        r1.position.y = 2.2;
        const r2 = r1.clone();
        r2.position.y = 0.2;
        r2.scale.setScalar(0.36);
        p.add(post, gem, r1, r2);
        g.add(p);
        return { p, gem };
      });
      g.traverse(q => {
        if (q.material) q.material.userData.own = 1;
      });
      const A = V(o.x1, 2.5, o.z1),
        B = V(o.x2, 2.5, o.z2);
      this.decal((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, L * 0.55, decalTex('soft'), '#4aa8ff', o.t + 0.2, { add: 1, a: 0.25 });
      for (const [x, z] of [
        [o.x1, o.z1],
        [o.x2, o.z2],
      ]) {
        this.arc(V(x, 12, z), V(x, 2.5, z), '#8fd8ff', 0.14, 0.3);
        this.flash(x, 2.5, z, '#8fe9ff', 2);
      }
      return {
        update: (dt, o) => {
          m.material.uniforms.t.value += dt;
          const k = Math.min(1, (o.T - o.t) * 6) * Math.min(1, o.t * 3);
          m.material.uniforms.o.value = k;
          for (const e of ends) {
            e.p.scale.set(1, Math.max(0.01, k), 1);
            e.gem.rotation.y += dt * 4;
            e.gem.position.y = 2.55 + Math.sin(o.t * 6) * 0.08;
          }
          if ((next -= dt) <= 0 && k > 0.8) {
            next = 0.12;
            this.arc(A, B, R() < 0.5 ? '#8fe9ff' : '#ffe27a', 0.045, 0.14, { depth: 5, branch: 2, amp: 0.09 });
            const s = R();
            this.arc(
              V(o.x1 + dx * s, 2.2, o.z1 + dz * s),
              V(o.x1 + dx * s + (R() - 0.5), 0.1, o.z1 + dz * s + (R() - 0.5)),
              '#8fe9ff',
              0.035,
              0.12,
              { depth: 3, branch: 0, amp: 0.3 },
            );
          }
          if (R() < 0.7) {
            const s = R();
            this.sparks(o.x1 + dx * s, 0.1 + R() * 2, o.z1 + dz * s, '#bfeaff', 1, { sp: 3, g: 4 });
          }
        },
        end: () => this.kill({ o: g }),
      };
    }
    const n = 9,
      hs = range(n).map(i => {
        const h = projMesh('hand', '#6dffb4'),
          k = (i + 0.5) / n;
        h.position.set(o.x1 + dx * k, 0, o.z1 + dz * k);
        h.rotation.y = R() * 6;
        h.userData.p = R() * 6;
        h.userData.s = 1.2 + R() * 0.7;
        g.add(h);
        this.dust(h.position.x, h.position.z, 3);
        this.decal(h.position.x, h.position.z, 0.75, decalTex('crack'), '#0e2018', o.t + 0.3);
        for (let j = 0; j < 3; j++) this.rocks.add(h.position.x, 0.1, h.position.z, '#6a5444', { sp: 2.5, up: 4, sz: 0.1 });
        return h;
      });
    this.decal((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, L * 0.55, decalTex('soft'), '#3aff9a', o.t + 0.2, { add: 1, a: 0.3 });
    return {
      update: (dt, o) => {
        tk += dt;
        const e = Math.min(1, tk * 5) * Math.min(1, o.t * 4);
        for (const h of hs) {
          h.position.y = -1.6 * (1 - e);
          h.scale.setScalar(h.userData.s);
          h.rotation.x = Math.sin(tk * 4 + h.userData.p) * 0.22;
          h.rotation.z = Math.cos(tk * 3 + h.userData.p) * 0.2;
        }
        for (let i = 0; i < 2; i++)
          if (R() < 0.5) {
            const k = R(),
              x = o.x1 + dx * k + (R() - 0.5) * 0.6,
              z = o.z1 + dz * k + (R() - 0.5) * 0.6;
            this.p(x, 0.15, z, { c: '#4ae89a', tex: T.flame, sz: 0.55 + R() * 0.4, l: 0.7, vy: 1 + R(), a: 0.7 });
            if (R() < 0.08) this.p(x, 0.8, z, { c: '#d8ffe8', tex: T.skull, sz: 0.5, l: 1, vy: 1, a: 0.7 });
          }
      },
      end: () => {
        for (const h of hs) this.dust(h.position.x, h.position.z, 3);
        g.removeFromParent();
      },
    };
  },
  portal(o) {
    const g = new THREE.Group();
    this.g.add(g);
    const P = [
      [o.a, '#4db8ff', '#bff0ff'],
      [o.b, '#ff9a3c', '#ffe0a0'],
    ].map(([p, c, c2]) => {
      const q = new THREE.Group(),
        sw = new THREE.Mesh(G.quad, swirlMat(c, c2, { tw: 8, sp: 6, base: 0.45 })),
        gear = new THREE.Group(),
        r = new THREE.Mesh(G.tor, glow(c, 1.9)),
        col = new THREE.Mesh(G.column, columnMat(c));
      const brass = new THREE.MeshToonMaterial({ color: '#c58a45' });
      for (let i = 0; i < 10; i++) {
        const b = new THREE.Mesh(G.box, brass),
          a = (i / 10) * TAU;
        b.position.set(Math.sin(a) * 1.02, 0.03, Math.cos(a) * 1.02);
        b.rotation.y = a;
        b.scale.set(0.24, 0.12, 0.2);
        gear.add(b);
      }
      sw.scale.set(0.95, 1, 0.95);
      sw.position.y = 0.03;
      r.scale.setScalar(0.95);
      col.scale.set(0.82, 1.7, 0.82);
      col.position.y = 0.85;
      q.add(sw, gear, r, col);
      q.position.set(p.x, 0.1, p.z);
      g.add(q);
      this.flash(p.x, 0.8, p.z, c, 3, 0.25);
      this.wave(p.x, p.z, 1.7, c, 0.4);
      return { q, sw, gear, r, col, p, c };
    });
    g.traverse(m => {
      if (m.material) m.material.userData.own = 1;
    });
    return {
      update: (dt, o) => {
        const e = Math.min(1, (6 - o.t) * 5) * Math.min(1, o.t * 4);
        for (const { q, sw, gear, r, col, p, c } of P) {
          q.scale.setScalar(Math.max(0.01, e));
          sw.material.uniforms.t.value += dt;
          col.material.uniforms.t.value += dt;
          col.material.uniforms.o.value = 0.55;
          gear.rotation.y += dt * 1.6;
          r.position.y = 0.12 + Math.sin(o.t * 5) * 0.08;
          if (R() < 0.5) {
            const a = R() * TAU;
            this.p(p.x + Math.cos(a) * 0.7, 0.1, p.z + Math.sin(a) * 0.7, {
              c,
              tex: T.streak,
              sz: 0.14,
              l: 0.6,
              vy: 2 + R() * 2.5,
              stretch: 0.2,
              k: 1.7,
            });
          }
        }
      },
      end: () => this.kill({ o: g }),
    };
  },
  ray(u) {
    const g = new THREE.Group();
    this.g.add(g);
    const a = new THREE.Mesh(G.cyl, glow('#ffffff', 2.4, 1, true)),
      b = new THREE.Mesh(G.cyl, glow('#ff5f4d', 2, 0.9, true));
    const flow = shader(
      `float an=atan(vP.x,vP.z); float n=fbm(vec3(cos(an)*3.,sin(an)*3.,vP.y*14.-t*16.)); float al=smoothstep(.4,.75,n)*.9+.12; gl_FragColor=vec4(mix(c,vec3(2.),smoothstep(.7,.9,n)),al*o);`,
      { c: C('#ff3a5a', 1.5) },
    );
    const c = new THREE.Mesh(G.column, flow),
      coils = range(2).map(i => {
        const m = ribbonMesh(30, i ? '#ffb07a' : '#ff5f6d', 1.4);
        this.g.add(m);
        return m;
      });
    g.add(a, b, c);
    for (const m of [a, b, c]) {
      m.rotation.x = PI / 2;
      m.material.userData.own = 1;
    }
    let t = 0,
      done = 0,
      acc = 0;
    return {
      update: (dt, x, z, dx, dz, L) => {
        t += dt;
        acc += dt;
        const w = 0.2 + Math.sin(t * 50) * 0.03;
        g.position.set(x + dx * (0.6 + L / 2), 0.95, z + dz * (0.6 + L / 2));
        g.rotation.y = Math.atan2(dx, dz);
        a.scale.set(w * 0.5, L, w * 0.5);
        b.scale.set(w, L, w);
        c.scale.set(w * 2.3, L, w * 2.3);
        flow.uniforms.t.value = t;
        if (this.cam)
          coils.forEach((m, j) => {
            const pts = range(30).map(i => {
              const s = i / 29,
                an = s * 18 - t * 22 + j * PI,
                q = 0.42 * Math.sin(PI * Math.min(0.9, 0.1 + s));
              return V(
                x + dx * (0.6 + L * s) + dz * Math.cos(an) * q,
                0.95 + Math.sin(an) * q,
                z + dz * (0.6 + L * s) - dx * Math.cos(an) * q,
              );
            });
            fillRibbon(
              m.geometry,
              pts,
              this.cam,
              () => 0.06,
              () => 0.9,
            );
          });
        const ex = x + dx * (L + 0.5),
          ez = z + dz * (L + 0.5);
        this.p(x + dx * 0.7, 0.95, z + dz * 0.7, { c: '#ff6a5d', tex: T.glow, sz: 1.5, l: 0.05 });
        this.p(x + dx * 0.7, 0.95, z + dz * 0.7, { c: '#ffffff', tex: T.star, sz: 1.1, l: 0.05, rot: t * 9 });
        this.p(ex, 0.7, ez, { c: '#ff8a5c', tex: T.glow, sz: 2.2, l: 0.06 });
        this.sparks(ex, 0.5, ez, '#ffb07a', 3, { sp: 8, up: 4 });
        if (acc > 0.09) {
          acc = 0;
          this.puffs(ex, 0.3, ez, '#4a2a2a', 1, { sz: 0.8, l: 0.7 });
          this.decal(ex, ez, 0.7, decalTex('scorch'), '#140604', 2);
          this.decal(ex, ez, 0.5, decalTex('soft'), '#ff5a1a', 0.7, { add: 1, k: 1.4 });
        }
        if (R() < 0.5) {
          const k = R() * L;
          this.sparks(x + dx * k, 0.9, z + dz * k, '#ff5f4d', 1, { sp: 3 });
        }
        this.sh = Math.max(this.sh, 0.1);
      },
      end: () => {
        if (!done) {
          done = 1;
          this.kill({ o: g });
          for (const m of coils) this.kill({ o: m });
        }
      },
    };
  },
};
