// Особые гексы карт: по одному InstancedMesh на тип, анимация в шейдере.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HEX } from '../../core/arena/arena.js';

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3();

const NOISE = `
float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;

// Вода, лава, лёд и раскалённые плитки рисуются бесшовно в ground.js; здесь — только объёмные объекты.
const FRAG = {
  pad: `
    float ring = smoothstep(.07, 0., abs(r - fract(t * .9))) * (1. - r);
    float rim = smoothstep(.08, 0., abs(r - .82));
    // бегущие шевроны показывают направление прыжка (+y локально)
    float ch = vL.y * 2.2 + abs(vL.x) * 1.6 - t * 2.2;
    float arrow = step(.62, fract(ch)) * step(abs(vL.x), .42) * step(abs(vL.y), .56);
    vec3 c = vec3(.12,.1,.3) + vec3(.2,1.4,1.05) * (rim + ring * 1.4 + arrow * .85);
    gl_FragColor = vec4(c, .93);`,
};

function disc(r) {
  const g = new THREE.CircleGeometry(r, 24);
  g.rotateX(-Math.PI / 2);
  return g;
}

function material(type, time) {
  return new THREE.ShaderMaterial({
    uniforms: { t: time },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    vertexShader: `varying vec2 vL, vW; void main(){
      vL = vec2(position.x, position.z) / ${HEX.toFixed(2)};
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xz;
      gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float t; varying vec2 vL, vW; ${NOISE}
      void main(){ float r = length(vL); ${FRAG[type]}
      #include <colorspace_fragment>
      }`,
  });
}

function tuftGeo() {
  const parts = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      d = Math.sqrt((i + 0.5) / 24) * HEX * 0.92,
      h = 0.55 + ((i * 7) % 5) * 0.09,
      g = new THREE.ConeGeometry(0.075, h, 3, 3).toNonIndexed();
    g.translate(0, h / 2, 0);
    {
      // травинка изгибается к вершине — мягче, чем прямой конус
      const q = g.attributes.position,
        bend = 0.16 + (i % 4) * 0.05;
      for (let v = 0; v < q.count; v++) {
        const k = (q.getY(v) / h) ** 2;
        q.setXYZ(v, q.getX(v) + Math.cos(i * 1.7) * bend * k, q.getY(v), q.getZ(v) * (1 - 0.4 * k) + Math.sin(i * 1.7) * bend * k);
      }
      g.computeVertexNormals();
    }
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
    for (const type of Object.keys(FRAG)) this.meshes[type] = new THREE.InstancedMesh(disc(HEX * 0.98), material(type, this.time), n);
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
    M.makeScale(0, 0, 0);
    for (const m of Object.values(this.meshes)) {
      for (let i = 0; i < n; i++) m.setMatrixAt(i, M);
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
    if (prev && prev !== type) {
      this.meshes[prev].setMatrixAt(t.i, M.makeScale(0, 0, 0));
      this.meshes[prev].instanceMatrix.needsUpdate = true;
    }
    this.shown[t.i] = type;
    if (!type) return;
    const m = this.meshes[type];
    // трамплин повёрнут стрелкой на цель (и чуть меньше плитки, чтобы углы не вылезали)
    const pad = type === 'pad',
      k = pad ? 0.92 : 1;
    Q.setFromEuler(E.set(t.rx, pad ? t.padAng || 0 : t.seed * 6.28, t.rz));
    M.compose(P.set(x, y + (type === 'grass' ? 0 : 0.028), z), Q, S.set(k, 1, k));
    m.setMatrixAt(t.i, M);
    m.instanceMatrix.needsUpdate = true;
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
