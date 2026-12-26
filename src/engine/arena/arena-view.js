import * as THREE from 'three';
import { HEX } from '../../core/arena/arena.js';
import { HazardView, HZ_BASE } from './hazard-view.js';
import { hexGeo, grassGeo, pebbleGeo, bloomGeo, getCrackTex } from './geometry.js';

export const M = new THREE.Matrix4();
export const Q = new THREE.Quaternion();
export const E = new THREE.Euler();
export const P = new THREE.Vector3();
export const Sc = new THREE.Vector3();
export const Cl = new THREE.Color();
export const Cr = new THREE.Color();
export const ICE = new THREE.Color('#a8e8ff');
export class ArenaView {
  constructor(arena, th) {
    this.a = arena;
    this.th = th;
    this.group = new THREE.Group();
    const n = arena.tiles.length,
      rnd = Math.random;
    this.capMat = new THREE.MeshToonMaterial({});
    // бесшовная земля: шум по мировым координатам поверх instance-цвета плитки (зона plaza/path/cap), паттерн идёт через швы
    this.capMat.onBeforeCompile = s => {
      s.uniforms.uAccent = { value: new THREE.Color(th.ground || '#ffffff') };
      s.uniforms.uLava = { value: th.lava ? 1 : 0 };
      s.vertexShader =
        'varying vec3 vWp;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;\n#endif',
        );
      s.fragmentShader =
        'varying vec3 vWp;\nuniform vec3 uAccent;\nuniform float uLava;\nfloat gh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat gvnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }\nfloat gfbm(vec2 p){ float v = 0., a = .5; for(int i = 0; i < 4; i++){ v += a * gvnoise(p); p *= 2.03; a *= .5; } return v; }\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      { vec2 p = vWp.xz; float n1 = gfbm(p * .32), n2 = gfbm(p * 1.6 + 7.), n3 = gfbm(p * 6. + 13.);
        diffuseColor.rgb *= (.82 + .36 * n1) * (.9 + .18 * n2);
        float gpch = smoothstep(.6, .82, gfbm(p * .55 + 31.));
        diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, gpch * .16 * (1. - uLava));
        float sp = step(.993, gh21(floor(p * 6.)));
        diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, sp * (.08 + .1 * n3) * (1. - uLava * .5));
        if (uLava > .5) diffuseColor.rgb += uAccent * smoothstep(.7, .9, gfbm(p * 2.8 + 3.)) * .3 * (.5 + .5 * n3); }`,
        );
    };
    this.capMat.customProgramCacheKey = () => 'ground1';
    this.rockMat = new THREE.MeshLambertMaterial({ flatShading: true });
    this.cap = new THREE.InstancedMesh(
      hexGeo([
        [0, -0.42],
        [HEX * 1.01, -0.42],
        [HEX * 1.01, -0.08],
        [HEX, 0],
        [0, 0],
      ]),
      this.capMat,
      n,
    );
    this.rock = new THREE.InstancedMesh(
      hexGeo([
        [0, -1],
        [HEX * 0.34, -1],
        [HEX * 0.72, -0.5],
        [HEX, 0],
      ]),
      this.rockMat,
      n,
    );
    const cg = new THREE.CircleGeometry(HEX * 0.9, 6, Math.PI / 6);
    cg.rotateX(-Math.PI / 2);
    this.crack = new THREE.InstancedMesh(
      cg,
      new THREE.MeshBasicMaterial({
        map: getCrackTex(),
        transparent: true,
        depthWrite: false,
        color: new THREE.Color(th.crack).multiplyScalar(1.5),
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      n,
    );
    this.cap.receiveShadow = true;
    this.cap.castShadow = false;
    this.group.add(this.rock, this.cap, this.crack);
    this.hazards = new HazardView(arena, this.group);
    // мелкий декор земли (без коллизий): пучки травы с покачиванием, камешки, цветочки по теме
    this.timeU = { value: 0 };
    const grassMat = new THREE.MeshToonMaterial({ vertexColors: true }),
      timeU = this.timeU;
    grassMat.onBeforeCompile = s => {
      s.uniforms.uTime = timeU;
      s.vertexShader =
        'uniform float uTime;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
      vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
      vec2 ip = vec2(0.);
#endif
      float swf = pow(clamp(transformed.y / .4, 0., 1.), 2.);
      transformed.x += sin(uTime * 1.9 + ip.x * 1.7 + ip.y * 2.3) * .05 * swf;
      transformed.z += cos(uTime * 1.4 + ip.x * 1.3 - ip.y) * .04 * swf;`,
        );
    };
    grassMat.customProgramCacheKey = () => 'grass1';
    this.decor = [];
    const dc = { grass: 0, pebble: 0, bloom: 0 };
    const addD = (kind, t, s) =>
      this.decor.push({ t, x: (rnd() - 0.5) * 0.85, z: (rnd() - 0.5) * 0.85, s, a: rnd() * 6.28, kind, i: dc[kind]++ });
    for (const t of arena.tiles)
      if (t.state === 'solid') {
        if (t.d >= 2.4) {
          if (rnd() > 0.22) addD('grass', t, 0.95 + rnd() * 0.55);
          if (rnd() > 0.74) addD('grass', t, 0.75 + rnd() * 0.5);
        } else if (rnd() > 0.8) addD('grass', t, 0.55 + rnd() * 0.3);
        if (rnd() > 0.8) addD('pebble', t, 1 + rnd() * 0.5);
        if (t.d >= 2.4 && rnd() > 0.8) addD('bloom', t, 0.8 + rnd() * 0.45);
      }
    this.decorMeshes = {
      grass: new THREE.InstancedMesh(grassGeo(th), grassMat, Math.max(1, dc.grass)),
      pebble: new THREE.InstancedMesh(pebbleGeo(th), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, dc.pebble)),
      bloom: new THREE.InstancedMesh(bloomGeo(th), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, dc.bloom)),
    };
    for (const k in dc) {
      const m = this.decorMeshes[k];
      for (let i = 0; i < dc[k]; i++) m.setColorAt(i, Cl.setScalar(0.8 + rnd() * 0.4));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
    }
    this.decorBy = new Map();
    this.decor.forEach(o => {
      if (!this.decorBy.has(o.t)) this.decorBy.set(o.t, []);
      this.decorBy.get(o.t).push(o);
    });
    for (const m of [this.cap, this.rock, this.crack]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    for (const t of arena.tiles) {
      const path = Math.abs(Math.sin(t.x * 0.33 + 1) * 3.4 - t.z * 0.8) < 1.1 || t.d < 2.4;
      t.base = new THREE.Color(t.d < 2.4 ? th.plaza : path ? th.path[0] : th.cap[1]);
      if (t.d > 1.4 && t.d < 2.4) t.base.multiplyScalar(0.86);
      t.depth = 1.1 + Math.max(0, arena.rings - t.d) * 0.62 + t.seed * 1.7;
      t.h = 0;
      t.intro = 0.15 + t.d * 0.055 + t.seed * 0.15;
      this.rock.setColorAt(t.i, Cl.set(th.rock[t.i % 2]));
      this.cap.setColorAt(t.i, t.base);
    }
    this.introT = 0;
    this.refresh();
  }
  refresh() {
    for (const t of this.a.tiles) this.put(t);
    this.flush();
  }
  put(t) {
    const vis = t.state !== 'void';
    let y = t.y + t.h,
      x = t.x,
      z = t.z,
      s = vis ? 1 : 0,
      wob = 0;
    if (this.introT < 1.7) {
      const k = Math.min(1, Math.max(0, (this.introT - t.intro) / 0.55)),
        e = 1 - (1 - k) ** 3;
      y -= (1 - e) * 16;
      if (k <= 0) s = 0;
    }
    if (t.state === 'warn') {
      const k = 1 - Math.min(1, t.t / (t.warn0 || 1));
      wob = 0.02 + k * 0.05;
      x += Math.sin(this.a.time * 47 + t.i) * wob;
      z += Math.cos(this.a.time * 41 + t.i * 2) * wob;
      y -= k * 0.16;
    }
    Q.setFromEuler(E.set(t.rx, 0, t.rz));
    M.compose(P.set(x, y, z), Q, Sc.set(s, s, s));
    this.cap.setMatrixAt(t.i, M);
    M.compose(P.set(x, y - 0.4, z), Q, Sc.set(s, s * (t.ice ? 0.4 : t.depth), s));
    this.rock.setMatrixAt(t.i, M);
    const cr = vis && t.hp < this.a.tileHp && !t.ice && t.state !== 'falling' ? 1 : 0;
    M.compose(P.set(x, y + 0.015, z), Q, Sc.set(cr, 1, cr));
    this.crack.setMatrixAt(t.i, M);
    if (t.ice) Cl.copy(ICE);
    else {
      Cl.copy(t.hz && HZ_BASE[t.hz] ? HZ_BASE[t.hz] : t.base);
      if (t.state === 'warn') Cl.lerp(Cr.set('#e2402e'), 0.35 + 0.3 * Math.sin(this.a.time * 14 + t.i));
      else if (t.hp < this.a.tileHp) Cl.lerp(Cr.set('#a8382c'), 0.45);
    }
    this.cap.setColorAt(t.i, Cl);
    this.hazards.put(t, x, y, z, s);
    for (const o of this.decorBy.get(t) || []) {
      let k = t.hp > 0 && s > 0 ? o.s * s : 0;
      if ((t.ice && o.kind !== 'pebble') || t.hz) k = 0;
      Q.setFromEuler(E.set(o.kind === 'grass' ? 0.1 : 0.02, o.a, 0.05));
      M.compose(P.set(x + o.x, y, z + o.z), Q, Sc.set(k, k, k));
      this.decorMeshes[o.kind].setMatrixAt(o.i, M);
    }
  }
  flush() {
    for (const m of [this.cap, this.rock, this.crack, ...Object.values(this.decorMeshes)]) m.instanceMatrix.needsUpdate = true;
    this.cap.instanceColor.needsUpdate = true;
  }
  update(dt) {
    this.timeU.value += dt;
    this.hazards.update(dt);
    if (this.introT < 1.7) {
      this.introT += dt;
      this.refresh();
      return;
    }
    if (this.a.dirty.size) {
      for (const t of this.a.dirty) this.put(t);
      this.a.dirty.clear();
      this.flush();
    }
  }
  dispose() {
    this.group.removeFromParent();
    this.hazards.dispose();
    for (const m of [this.cap, this.rock, this.crack, ...Object.values(this.decorMeshes)]) {
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
  }
}
