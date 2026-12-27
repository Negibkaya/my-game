// Объёмные детали особых клеток карт.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HEX } from '../../core/arena/arena.js';

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3();

// Воду, лаву, лёд и раскалённые трещины рисует шейдер поверхности (terrain.js).
// Здесь остаются только объёмные вещи: высокая трава и круглые трамплины.
function padMaterial(time) {
  return new THREE.ShaderMaterial({
    uniforms: { t: time },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    vertexShader: `varying vec2 vL; void main(){
      vL = vec2(position.x, position.z) / ${(HEX * 0.92).toFixed(3)};
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float t; varying vec2 vL;
      void main(){ float r = length(vL);
      float ring = smoothstep(.07, 0., abs(r - fract(t * .9))) * (1. - r);
      float rim = smoothstep(.08, 0., abs(r - .82));
      // бегущие шевроны показывают направление прыжка (+y локально)
      float ch = vL.y * 2.2 + abs(vL.x) * 1.6 - t * 2.2;
      float arrow = step(.62, fract(ch)) * step(abs(vL.x), .42) * step(abs(vL.y), .56);
      vec3 c = vec3(.12,.1,.3) + vec3(.2,1.4,1.05) * (rim + ring * 1.4 + arrow * .85);
      gl_FragColor = vec4(c, .93 * smoothstep(1., .9, r));
      #include <colorspace_fragment>
      }`,
  });
}

function tuftGeo() {
  const parts = [];
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4,
      d = Math.sqrt((i + 0.5) / 38) * HEX * (0.92 + ((i * 5) % 3) * 0.08),
      h = 0.45 + ((i * 7) % 5) * 0.11,
      g = new THREE.ConeGeometry(0.06, h, 3, 3).toNonIndexed();
    g.translate(0, h / 2, 0);
    // травинка слегка изогнута и наклонена в свою сторону
    const bp = g.attributes.position;
    for (let v = 0; v < bp.count; v++) {
      const k = (bp.getY(v) / h) ** 2 * 0.22;
      bp.setXYZ(v, bp.getX(v) + Math.cos(a * 1.7) * k, bp.getY(v), bp.getZ(v) * 0.45 + Math.sin(a * 1.7) * k);
    }
    g.computeVertexNormals();
    const p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      lo = new THREE.Color('#1f5c2a'),
      hi = new THREE.Color(i % 3 ? '#6fbf4a' : '#a6d957'),
      c = new THREE.Color();
    for (let v = 0; v < p.count; v++) c.lerpColors(lo, hi, Math.min(1, p.getY(v) / h)).toArray(col, v * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.translate(Math.cos(a) * d, 0, Math.sin(a) * d);
    parts.push(g);
  }
  const out = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return out;
}

export class HazardView {
  constructor(arena, group) {
    const n = arena.tiles.length;
    this.time = { value: 0 };
    this.meshes = {};
    const disc = new THREE.CircleGeometry(HEX * 0.92, 32);
    disc.rotateX(-Math.PI / 2);
    this.meshes.pad = new THREE.InstancedMesh(disc, padMaterial(this.time), n);
    const grass = new THREE.MeshToonMaterial({ vertexColors: true, transparent: true, opacity: 0.9 });
    grass.onBeforeCompile = s => {
      s.uniforms.uT = this.time;
      s.vertexShader =
        'uniform float uT;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float sw = transformed.y * transformed.y;
          transformed.x += sin(uT * 2.1 + instanceMatrix[3][0] * 1.7 + transformed.z * 3.) * .16 * sw;
          transformed.z += cos(uT * 1.6 + instanceMatrix[3][2] * 1.3) * .1 * sw;`,
        );
    };
    grass.customProgramCacheKey = () => 'tallgrass';
    this.meshes.grass = new THREE.InstancedMesh(tuftGeo(), grass, n);
    // инстансы кладутся плотно от нуля: скрытые экземпляры с нулевым масштабом всё равно
    // гоняют вершины каждый кадр (у травы было 817×684 треугольников при ~15 живых кустах)
    this.slot = { grass: new Int32Array(n).fill(-1), pad: new Int32Array(n).fill(-1) };
    this.owner = { grass: new Int32Array(n), pad: new Int32Array(n) };
    this.used = { grass: 0, pad: 0 };
    for (const m of Object.values(this.meshes)) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(m);
    }
    this.shown = new Array(n).fill(null);
  }
  /** Поставить эффект плитки t в позицию плитки (или убрать). */
  put(t, x, y, z, s) {
    const type = s > 0 && !t.ice && this.meshes[t.hz] ? t.hz : null,
      prev = this.shown[t.i];
    if (prev && prev !== type) this.release(prev, t.i);
    this.shown[t.i] = type;
    if (!type) return;
    const m = this.meshes[type];
    let slot = this.slot[type][t.i];
    if (slot < 0) {
      slot = this.used[type]++;
      this.slot[type][t.i] = slot;
      this.owner[type][slot] = t.i;
      m.count = this.used[type];
    }
    // трамплин повёрнут стрелкой на цель; кусты травы — случайно, чтобы не читалась сетка
    const pad = type === 'pad';
    Q.setFromEuler(E.set(t.rx, pad ? t.padAng || 0 : t.seed * 6.28, t.rz));
    M.compose(P.set(x, y + (pad ? 0.028 : 0), z), Q, S.set(1, pad ? 1 : 0.85 + t.seed * 0.3, 1));
    m.setMatrixAt(slot, M);
    m.instanceMatrix.needsUpdate = true;
  }
  /** Убрать инстанс плитки swap-remove: последний живой переезжает в освободившийся слот. */
  release(type, ti) {
    const slot = this.slot[type][ti];
    if (slot < 0) return;
    const m = this.meshes[type],
      last = --this.used[type];
    if (slot !== last) {
      m.getMatrixAt(last, M);
      m.setMatrixAt(slot, M);
      const moved = this.owner[type][last];
      this.slot[type][moved] = slot;
      this.owner[type][slot] = moved;
    }
    m.setMatrixAt(last, M.makeScale(0, 0, 0));
    m.count = this.used[type];
    m.instanceMatrix.needsUpdate = true;
    this.slot[type][ti] = -1;
  }
  update(dt) {
    this.time.value += dt;
  }
  dispose() {
    for (const m of Object.values(this.meshes)) {
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
  }
}
