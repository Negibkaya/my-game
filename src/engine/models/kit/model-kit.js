// Набор для процедурного моделирования: гладкие формы, градиенты вершин, металл, контур по сглаженным нормалям.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
export const hash = n => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---------- сборка одной детали ----------
// o: {p, r, s, q, c2 (цвет низа), g (свечение), m (металл 0..1), flat}
export function part(geo, color, o = {}) {
  if (geo.index) geo = geo.toNonIndexed();
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  if (o.flat || !geo.attributes.normal) {
    geo.deleteAttribute('normal');
    geo.computeVertexNormals();
  }
  const pos = geo.attributes.position,
    n = pos.count,
    cl = new Float32Array(n * 3),
    mt = new Float32Array(n);
  geo.computeBoundingBox();
  const y0 = geo.boundingBox.min.y,
    h = geo.boundingBox.max.y - y0 || 1;
  const a = new THREE.Color(color),
    b = new THREE.Color(o.c2 ?? color),
    c = new THREE.Color();
  const k = o.g ? (o.g === true ? 1.9 : o.g) : 1;
  for (let i = 0; i < n; i++) {
    const t = (pos.getY(i) - y0) / h;
    c.copy(b).lerp(a, o.c2 ? t : 1);
    if (!o.g && !o.c2) c.multiplyScalar(0.9 + 0.14 * t); // мягкий объём: низ чуть темнее
    c.multiplyScalar(k);
    cl[i * 3] = c.r;
    cl[i * 3 + 1] = c.g;
    cl[i * 3 + 2] = c.b;
    mt[i] = o.m || 0;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  geo.setAttribute('mt', new THREE.BufferAttribute(mt, 1));
  const q = o.q || new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0])));
  const s = o.s == null ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
  geo.applyMatrix4(new THREE.Matrix4().compose(V(...(o.p || [0, 0, 0])), q, V(...s)));
  return { geo, glow: !!o.g };
}

// ---------- формы ----------
// детализация по размеру: мелочи (заклёпки, бусины) не тратят треугольники
const lod = r => (r < 0.03 ? 7 : r < 0.07 ? 10 : r < 0.16 ? 13 : 18);
export const ball = (c, p, r, o = {}) => {
  const seg = o.seg || lod(typeof r === 'number' ? r : Math.max(...r));
  return part(new THREE.SphereGeometry(1, seg, Math.max(5, (seg * 0.7) | 0)), c, { ...o, p, s: r });
};
export const gem = (c, p, r, o = {}) => part(new THREE.OctahedronGeometry(1, 0), c, { ...o, p, s: r, flat: true });
export const rbox = (c, w, h, d, p, o = {}) => {
  const rad = Math.min(o.round ?? Math.min(w, h, d) * 0.28, w / 2, h / 2, d / 2);
  const g = new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) < 0.07 ? 1 : 2, rad);
  if (o.taper != null) {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const t = a.getY(i) / h + 0.5,
        k = 1 + (o.taper - 1) * t;
      a.setX(i, a.getX(i) * k);
      a.setZ(i, a.getZ(i) * k);
    }
    g.computeVertexNormals();
  }
  return part(g, c, { ...o, p });
};
// тело вращения. profile: [[радиус, y], ...] снизу вверх. o.pleat=[кол-во складок, глубина], o.jag=[зубцов, высота]
export function lathe(c, profile, o = {}) {
  const seg = o.seg || (o.pleat ? o.pleat[0] * 6 : 22);
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)),
    seg,
    o.from ?? 0,
    o.arc ?? Math.PI * 2,
  );
  if (o.pleat || o.jag) {
    const a = g.attributes.position,
      ys = profile.map(q => q[1]),
      lo = Math.min(...ys),
      hi = Math.max(...ys);
    for (let i = 0; i < a.count; i++) {
      let x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i);
      const an = Math.atan2(x, z),
        t = 1 - (y - lo) / (hi - lo || 1);
      if (o.pleat) {
        const k = 1 + Math.cos(an * o.pleat[0]) * o.pleat[1] * (0.25 + t);
        x *= k;
        z *= k;
      }
      if (o.jag && t > 0.97) y -= o.jag[1] * Math.pow(Math.abs(Math.sin((an * o.jag[0]) / 2)), 1.4);
      a.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
  }
  return part(g, c, o);
}
// деталь «от точки a до точки b»
const orient = (a, b) => {
  const A = V(...a),
    d = V(...b).sub(A),
    l = d.length();
  return { l, q: new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), mid: A.addScaledVector(d, l / 2).toArray() };
};
// сужающаяся капсула (конечности, пальцы)
export function cap(c, a, b, r1, r2 = r1, o = {}) {
  const { l, q } = orient(a, b),
    pr = [];
  for (let i = 0; i <= 4; i++) {
    const t = -Math.PI / 2 + ((i / 4) * Math.PI) / 2;
    pr.push([Math.cos(t) * r1, Math.sin(t) * r1 * 0.85]);
  }
  for (let i = 0; i <= 4; i++) {
    const t = ((i / 4) * Math.PI) / 2;
    pr.push([Math.cos(t) * r2, l + Math.sin(t) * r2 * 0.85]);
  }
  const g = new THREE.LatheGeometry(
    pr.map(p => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])),
    o.seg || (Math.max(r1, r2) < 0.035 ? 6 : Math.max(r1, r2) < 0.065 ? 9 : 12),
  );
  return part(g, c, { ...o, p: a, q });
}
export function cyl(c, a, b, r1, r2 = r1, o = {}) {
  const { l, q, mid } = orient(a, b);
  return part(new THREE.CylinderGeometry(r2, r1, l, o.seg || 14, 1, !!o.open), c, { ...o, p: mid, q });
}
export function spike(c, a, b, r, o = {}) {
  const { l, q, mid } = orient(a, b);
  const g = new THREE.ConeGeometry(r, l, o.seg || 8, 1);
  if (o.flatten) g.scale(1, 1, o.flatten);
  return part(g, c, { ...o, p: mid, q });
}
export const torus = (c, R, r, p, o = {}) =>
  part(
    new THREE.TorusGeometry(R, r, o.tseg || (r < 0.018 ? 5 : 7), o.seg || (R < 0.05 ? 12 : R < 0.13 ? 20 : 32), o.arc ?? Math.PI * 2),
    c,
    { ...o, p },
  );
// трубка переменной толщины вдоль кривой
export function tube(c, pts, r1, r2 = r1, o = {}) {
  const cu = new THREE.CatmullRomCurve3(pts.map(p => V(...p))),
    n = o.n || 14,
    m = o.seg || (Math.max(r1, r2) < 0.03 ? 5 : 8);
  const fr = cu.computeFrenetFrames(n, false),
    pos = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      P = cu.getPointAt(t),
      rr = o.fn ? o.fn(t) : r1 + (r2 - r1) * t;
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2,
        v = fr.normals[i]
          .clone()
          .multiplyScalar(Math.cos(a) * rr)
          .addScaledVector(fr.binormals[i], Math.sin(a) * rr)
          .add(P);
      pos.push(v.x, v.y, v.z);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return part(g, c, o);
}
// выдавленный силуэт (клинки, пластины, перья). pts: [[x,y],...]; o.curve - сглаженный контур
export function plate(c, pts, depth, o = {}) {
  const s = new THREE.Shape();
  s.moveTo(...pts[0]);
  if (o.curve)
    s.splineThru(
      pts
        .slice(1)
        .concat([pts[0]])
        .map(p => new THREE.Vector2(...p)),
    );
  else for (let i = 1; i < pts.length; i++) s.lineTo(...pts[i]);
  const bv = o.bevel ?? depth * 0.4;
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: bv > 0,
    bevelSize: bv,
    bevelThickness: bv,
    bevelSegments: 1,
    curveSegments: 6,
  });
  g.translate(0, 0, -depth / 2);
  return part(g, c, { ...o, flat: true });
}
// перо: основание в начале координат, растёт вниз (-Y)
export function feather(c, len, w, o = {}) {
  return plate(
    c,
    [
      [0, 0.02],
      [w * 0.42, -len * 0.12],
      [w * 0.5, -len * 0.55],
      [w * 0.3, -len * 0.84],
      [0, -len],
      [-w * 0.22, -len * 0.8],
      [-w * 0.42, -len * 0.45],
      [-w * 0.3, -len * 0.1],
    ],
    o.th || 0.014,
    { bevel: 0.006, ...o },
  );
}
// шестигранный кристалл от основания вверх
export function crystal(c, base, tip, r, o = {}) {
  const { l, q } = orient(base, tip);
  const g = new THREE.LatheGeometry(
    [new THREE.Vector2(0.0001, 0), new THREE.Vector2(r * 0.72, l * 0.08), new THREE.Vector2(r, l * 0.62), new THREE.Vector2(0.0001, l)],
    6,
  );
  return part(g, c, { ...o, p: base, q, flat: true });
}
// гранёный камень
export function rock(c, p, r, seed = 1, o = {}) {
  const g = new THREE.IcosahedronGeometry(1, o.d ?? 1),
    a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i),
      k = 1 + (hash(Math.round(x * 31) * 7 + Math.round(y * 31) * 13 + Math.round(z * 31) * 17 + seed * 101) - 0.5) * (o.rough ?? 0.36);
    a.setXYZ(i, x * k, y * k, z * k);
  }
  return part(g, c, { ...o, p, s: r, flat: true });
}

// ---------- материалы ----------
const ramp = (() => {
  const d = new Uint8Array([108, 110, 114, 140, 182, 190, 194, 198, 214, 250, 255, 255]);
  const t = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
export function toon(o = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader =
      'attribute float mt; varying float vMt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMt = mt;');
    s.fragmentShader =
      'varying float vMt;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      {
        vec3 vd = normalize(vViewPosition);
        float ndv = saturate(dot(normal, vd));
        float rim = smoothstep(.55, .95, 1. - ndv);
        float side = saturate(dot(normal, normalize(vec3(.8, .45, .1))));
        outgoingLight += (diffuseColor.rgb * .55 + vec3(.11, .14, .22)) * rim * (.35 + side);
        vec3 hv = normalize(normalize(vec3(-.45, .75, .55)) + vd);
        float nh = saturate(dot(normal, hv));
        float sp = smoothstep(.35, .62, pow(nh, 26.));
        float band = smoothstep(.2, .28, normal.y) * (1. - smoothstep(.34, .46, normal.y));
        outgoingLight += vMt * (sp * (diffuseColor.rgb * .9 + .32) + band * diffuseColor.rgb * .35);
      }
      #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'toonx';
  return m;
}
export function outlineMat(width = 0.02, color = '#1a1324') {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = s => {
    s.vertexShader =
      'attribute vec3 sn;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + sn*${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'ol' + width;
  return m;
}
export const makeMats = () => ({
  toon: toon(),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  line: outlineMat(),
});

// сглаженные нормали для контура: усредняем по совпадающим позициям
function smoothNormals(g) {
  const p = g.attributes.position,
    nr = g.attributes.normal,
    map = new Map(),
    keys = new Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
    keys[i] = k;
    let v = map.get(k);
    if (!v) map.set(k, (v = V()));
    v.x += nr.getX(i);
    v.y += nr.getY(i);
    v.z += nr.getZ(i);
  }
  for (const v of map.values()) v.normalize();
  const sn = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) map.get(keys[i]).toArray(sn, i * 3);
  g.setAttribute('sn', new THREE.BufferAttribute(sn, 3));
}
const merge = l => (l.length ? mergeGeometries(l.map(p => p.geo)) : null);
export function bake(parts) {
  const list = parts.flat(3).filter(Boolean);
  const solid = merge(list.filter(p => !p.glow)),
    glow = merge(list.filter(p => p.glow));
  if (solid) smoothNormals(solid);
  for (const p of list) p.geo.dispose();
  return { solid, glow };
}
export function inst(b, mats, shadow = true) {
  const g = new THREE.Group();
  if (!b) return g;
  if (b.solid) {
    const m = new THREE.Mesh(b.solid, mats.toon);
    m.castShadow = shadow;
    g.add(m);
    if (mats.line) g.add(new THREE.Mesh(b.solid, mats.line));
  }
  if (b.glow) g.add(new THREE.Mesh(b.glow, mats.glow));
  return g;
}
