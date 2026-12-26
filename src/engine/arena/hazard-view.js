// Особые гексы карт: по одному InstancedMesh на тип, анимация в шейдере.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HEX } from '../../core/arena/arena.js';

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3();

/** Цвет самой плитки под эффектом. */
export const HZ_BASE = {
  water: new THREE.Color('#1f5f8f'),
  lava: new THREE.Color('#5a1c10'),
  hot: new THREE.Color('#8a3018'),
  ice: new THREE.Color('#4f9fc8'),
  grass: new THREE.Color('#2f6b34'),
  pad: new THREE.Color('#4a3f78'),
};

const NOISE = `
float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 v){ vec2 i = floor(v), f = fract(v); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }`;

// vL — координаты внутри гекса (-1..1), vW — мировые: узор перетекает между соседними плитками
const FRAG = {
  water: `
    float a = vn(vW * 1.3 + vec2(t * .5, t * .3)), b = vn(vW * 2.4 - vec2(t * .4, t * .6));
    float caus = smoothstep(.09, 0., abs(a - b));
    vec3 c = mix(vec3(.04,.27,.55), vec3(.1,.55,.8), a) + caus * vec3(.45,.6,.65);
    gl_FragColor = vec4(c, .9);`,
  lava: `
    float a = vn(vW * 1.1 + vec2(t * .22, -t * .16)), b = vn(vW * 2.7 - vec2(t * .3, t * .12));
    float k = a * .65 + b * .35;
    vec3 c = mix(vec3(1.25,.16,.015), vec3(.12,.02,.012), smoothstep(.42, .62, k));
    c += vec3(.8,.3,.02) * smoothstep(.34, .2, k) * (.8 + .2 * sin(t * 4. + vW.x * 3.));
    // тёмный спёкшийся край отличает лавовый гекс от лавового моря под островом
    c = mix(c, vec3(.05,.008,.006), smoothstep(.68, .82, r) * .85);
    gl_FragColor = vec4(c, 1.);`,
  hot: `
    float crack = smoothstep(.07, 0., abs(vn(vW * 2.2) - .5));
    float pulse = .55 + .45 * sin(t * 11.);
    gl_FragColor = vec4(vec3(2., .55, .08), (.18 + crack * .8) * pulse + smoothstep(.72, .95, r) * .7);`,
  ice: `
    float s = smoothstep(.04, 0., abs(vn(vW * vec2(.9, 2.6)) - .5)) * .25;
    float shine = pow(max(0., sin((vW.x + vW.y) * 1.1 - t * 1.4)), 16.);
    vec3 c = mix(vec3(.07,.31,.52), vec3(.22,.55,.72), vn(vW * .8)) + s + shine * .16;
    c = mix(c, vec3(.55,.8,.92), smoothstep(.76, .9, r) * .6);
    gl_FragColor = vec4(c, .9);`,
  pad: `
    float ring = smoothstep(.07, 0., abs(r - fract(t * .9))) * (1. - r);
    float rim = smoothstep(.08, 0., abs(r - .78));
    // бегущие шевроны показывают направление прыжка (+y локально)
    float ch = vL.y * 2.2 + abs(vL.x) * 1.6 - t * 2.2;
    float arrow = step(.62, fract(ch)) * step(abs(vL.x), .42) * step(abs(vL.y), .56);
    vec3 c = vec3(.12,.1,.3) + vec3(.2,1.4,1.05) * (rim + ring * 1.4 + arrow * .85);
    gl_FragColor = vec4(c, .93);`,
};

function hexDisc(r) {
  const g = new THREE.CircleGeometry(r, 6, Math.PI / 6);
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
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      d = Math.sqrt((i + 0.5) / 17) * HEX * 0.74,
      h = 0.55 + ((i * 7) % 5) * 0.09,
      g = new THREE.ConeGeometry(0.11, h, 4, 2).toNonIndexed();
    g.translate(0, h / 2, 0);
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
    for (const type of Object.keys(FRAG)) this.meshes[type] = new THREE.InstancedMesh(hexDisc(HEX * 0.98), material(type, this.time), n);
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
    const type = s > 0 && !t.ice && t.hz ? t.hz : null,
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
    Q.setFromEuler(E.set(t.rx, pad ? t.padAng || 0 : 0, t.rz));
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
