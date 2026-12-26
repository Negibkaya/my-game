import * as THREE from 'three';
import { shieldMat, T, runeTex, shader } from '../fx/primitives.js';
import { torus, ball, rbox, feather, crystal, tube, gem } from '../models/kit/model-kit.js';
import { R, PI, TAU, range, dome, model, quad, additive } from './shared.js';

// ---------- щиты и баффы ----------
export function magnetShield() {
  const g = new THREE.Group(),
    mat = shieldMat('#2ab8ff', '#bff4ff', 1),
    m = new THREE.Mesh(dome, mat);
  m.scale.setScalar(1.22);
  m.position.y = 0.85;
  g.add(m);
  const rings = [0, 1].map(i => {
    const r = new THREE.Group();
    r.add(
      model('magring' + i, () => [
        torus('#8f9bb0', 1.34, 0.028, [0, 0, 0], { m: 1, r: [PI / 2, 0, 0], seg: 64 }),
        ...range(4).flatMap(j => {
          const a = (j * PI) / 2 + i * 0.6,
            p = [Math.sin(a) * 1.34, 0, Math.cos(a) * 1.34];
          return [
            rbox('#c58a45', 0.2, 0.15, 0.13, p, { r: [0, a, 0], m: 1 }),
            ball(i ? '#ff8a4c' : '#58e0ff', [p[0] * 1.07, 0, p[2] * 1.07], 0.048, { g: 1.9 }),
          ];
        }),
      ]),
    );
    r.position.y = 0.85;
    g.add(r);
    return r;
  });
  return {
    g,
    mats: [mat],
    step(dt, t, fx, p) {
      mat.uniforms.t.value += dt;
      rings[0].rotation.set(0.38, t * 3.2, 0.2);
      rings[1].rotation.set(-0.45, -t * 2.6, -0.3);
      if (R() < dt * 14) {
        const a = R() * TAU,
          b = a + (R() - 0.5) * 1.6;
        fx.arc(
          new THREE.Vector3(p.x + Math.cos(a) * 1.25, p.y + 0.3 + R(), p.z + Math.sin(a) * 1.25),
          new THREE.Vector3(p.x + Math.cos(b) * 1.25, p.y + 0.3 + R() * 1.2, p.z + Math.sin(b) * 1.25),
          '#8ff0ff',
          0.028,
          0.1,
          { depth: 3, branch: 0, amp: 0.35 },
        );
      }
    },
  };
}
export function solarShield() {
  const g = new THREE.Group(),
    mat = shieldMat('#ff8a2a', '#ffe9a0', 2),
    m = new THREE.Mesh(dome, mat);
  m.scale.setScalar(1.2);
  m.position.y = 0.85;
  g.add(m);
  const wings = new THREE.Group();
  wings.add(
    model('solarwings', () =>
      range(16).flatMap(i => {
        const a = (i / 16) * TAU,
          p = [Math.sin(a) * 1.32, 0.5, Math.cos(a) * 1.32];
        return [
          feather(i % 2 ? '#ffd76a' : '#ff9a3c', i % 2 ? 0.9 : 1.1, 0.34, { p, r: [-0.22, a, 0.35], g: 1.15 }),
          feather('#fff6e4', 0.5, 0.2, { p: [p[0] * 1.02, 0.52, p[2] * 1.02], r: [-0.25, a, 0.35], g: 1.05 }),
        ];
      }),
    ),
  );
  g.add(wings);
  const halo = new THREE.Group();
  halo.add(
    model('solarhalo', () => [
      torus('#ffd76a', 0.48, 0.035, [0, 0, 0], { g: 1.5, seg: 48 }),
      torus('#fff6c8', 0.36, 0.012, [0, 0, 0], { g: 1.7 }),
      ...range(12).map(i => {
        const a = (i / 12) * TAU;
        return crystal(
          '#ffe9a0',
          [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0],
          [Math.sin(a) * (i % 2 ? 0.72 : 0.9), Math.cos(a) * (i % 2 ? 0.72 : 0.9), 0],
          0.05,
          { g: 1.5 },
        );
      }),
      ball('#fff4c0', [0, 0, 0], 0.11, { g: 1.8 }),
    ]),
  );
  halo.position.y = 2.55;
  g.add(halo);
  return {
    g,
    mats: [mat],
    step(dt, t, fx, p, cam) {
      mat.uniforms.t.value += dt;
      wings.rotation.y = t * 2.4;
      const f = 1 + Math.sin(t * 9) * 0.04;
      wings.scale.set(f, 1, f);
      if (cam) halo.quaternion.copy(cam.quaternion);
      if (R() < dt * 30) {
        const a = R() * TAU;
        fx.p(p.x + Math.cos(a) * 1.2, p.y + 0.15, p.z + Math.sin(a) * 1.2, { c: '#ff9a2a', tex: T.flame, sz: 0.5, l: 0.45, vy: 2, rot: 0 });
      }
    },
  };
}
export function powerBuff() {
  // руна двойного урона
  const g = new THREE.Group(),
    rune = new THREE.Mesh(quad, additive('#3f8bff', 1.5));
  rune.material.map = runeTex(6, 12, 1);
  rune.scale.set(1.15, 1, 1.15);
  rune.position.y = 0.1;
  g.add(rune);
  const blades = range(3).map(() => {
    const b = model('powerblade', () => [
      crystal('#cfe8ff', [0, 0, 0], [0, 0.62, 0], 0.11, { g: 1.5, c2: '#2f6bff' }),
      crystal('#6db7ff', [0, 0, 0], [0, -0.22, 0], 0.08, { g: 1.3 }),
      torus('#f2c14b', 0.1, 0.028, [0, 0, 0], { r: [PI / 2, 0, 0], m: 1 }),
    ]);
    g.add(b);
    return b;
  });
  return {
    g,
    mats: [rune.material],
    step(dt, t, fx, p) {
      rune.rotation.y += dt * 2.5;
      blades.forEach((b, i) => {
        const a = t * 3 + i * 2.09;
        b.position.set(Math.cos(a) * 1.02, 0.9 + Math.sin(t * 4 + i * 2) * 0.18, Math.sin(a) * 1.02);
        b.rotation.set(Math.sin(a) * 0.25, -a, -Math.cos(a) * 0.25);
      });
      if (R() < dt * 22)
        fx.p(p.x + (R() - 0.5) * 1.1, p.y + R() * 0.6, p.z + (R() - 0.5) * 1.1, {
          c: '#6db7ff',
          tex: T.streak,
          sz: 0.14,
          l: 0.5,
          vy: 3,
          stretch: 0.2,
          k: 1.8,
        });
    },
  };
}
export function iceBlock() {
  const g = new THREE.Group();
  const mat = shader(
    `float fr=pow(1.-abs(dot(vN,vV)),2.); vec3 c=mix(vec3(.18,.5,.85),vec3(.75,.95,1.25),clamp(fr+vP.y*.35,0.,1.)); float sp=step(.94,h31(floor(vP*13.)+floor(t*6.))); gl_FragColor=vec4(c+fr*.5+sp,(.3+fr*.55+sp*.6)*o);`,
    {},
    { add: false, side: THREE.FrontSide },
  );
  const shape = new THREE.LatheGeometry(
    [
      [0.001, 0],
      [0.8, 0.08],
      [1, 0.66],
      [0.001, 1],
    ].map(p => new THREE.Vector2(...p)),
    6,
  ).toNonIndexed();
  shape.computeVertexNormals();
  const add = (x, z, w, h, rx, rz, ry) => {
    const m = new THREE.Mesh(shape, mat);
    m.position.set(x, -0.04, z);
    m.scale.set(w, h, w);
    m.rotation.set(rx, ry, rz);
    g.add(m);
  };
  add(0, 0, 0.66, 2.25, 0, 0, 0.3);
  range(7).forEach(i => {
    const a = (i / 7) * TAU;
    add(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.2 + (i % 3) * 0.05, 0.75 + (i % 4) * 0.22, Math.sin(a) * 0.42, -Math.cos(a) * 0.42, i);
  });
  return {
    g,
    mats: [mat],
    step(dt, t, fx, p) {
      mat.uniforms.t.value += dt;
      if (R() < dt * 10)
        fx.p(p.x + (R() - 0.5) * 1.2, p.y + R() * 1.8, p.z + (R() - 0.5) * 1.2, { c: '#ffffff', tex: T.star, sz: 0.3, l: 0.3 });
    },
  };
}
export function stunStars() {
  const g = new THREE.Group(),
    halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 6, 40).rotateX(PI / 2), additive('#ffe27a', 1.2, 0.8));
  g.add(halo);
  const stars = range(4).map(i => {
    const s = model('stunstar' + (i % 2), () => [
      ...range(5).map(k => {
        const a = (k * TAU) / 5;
        return crystal(i % 2 ? '#ffffff' : '#ffe27a', [0, 0, 0], [Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0], 0.05, { g: 1.6 });
      }),
    ]);
    g.add(s);
    return s;
  });
  g.position.y = 2.15;
  return {
    g,
    mats: [halo.material],
    step(dt, t) {
      stars.forEach((s, i) => {
        const a = t * 5 + (i * PI) / 2;
        s.position.set(Math.cos(a) * 0.46, Math.sin(a * 2) * 0.07, Math.sin(a) * 0.46);
        s.rotation.set(0, PI / 4, t * 6 + i);
      });
    },
  };
}
export function phoenixEgg() {
  const g = new THREE.Group();
  const nest = model('nest', () => [
    ...range(22).map(i => {
      const a = i * 2.4,
        r = 0.52 + (i % 3) * 0.06,
        y = 0.06 + (i % 5) * 0.035;
      return tube(
        ['#8a5a34', '#6a4028', '#a9713d'][i % 3],
        [
          [Math.cos(a) * r, y, Math.sin(a) * r],
          [Math.cos(a + 0.6) * (r + 0.06), y + 0.05, Math.sin(a + 0.6) * (r + 0.06)],
          [Math.cos(a + 1.3) * r, y + (i % 2) * 0.07, Math.sin(a + 1.3) * r],
        ],
        0.035,
        0.012,
      );
    }),
    ...range(14).map(i => {
      const a = (i / 14) * TAU;
      return feather(i % 2 ? '#ff8a3c' : '#ffd76a', 0.42, 0.17, {
        p: [Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5],
        r: [-1.25, PI / 2 - a, 0],
      });
    }),
  ]);
  g.add(nest);
  const prof = range(17).map(i => {
    const t = i / 16,
      a = t * PI;
    return [Math.sin(a) * (0.52 - 0.09 * t) + 0.001, -Math.cos(a) * 0.66];
  });
  const shellMat = shader(
    `vec3 p=vP*4.2; vec3 i=floor(p); float d1=9., d2=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 c=i+vec3(x,y,z); vec3 q=c+vec3(h31(c),h31(c+7.3),h31(c+19.1)); float d=distance(p,q); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; }
    float crack=smoothstep(.02+k*.13,0.,d2-d1); float reveal=step(1.-k*1.15-.12, fbm(vP*2.2)); crack*=reveal;
    float lit=.55+.5*max(0.,dot(vN,normalize(vec3(-.4,.7,.6)))); vec3 base=mix(vec3(.82,.42,.18),vec3(.98,.86,.62),smoothstep(-.6,.6,vP.y+(fbm(vP*6.)-.5)*.3)); base*=lit; base+=pow(max(0.,dot(vN,normalize(normalize(vec3(-.4,.7,.6))+vV))),30.)*.5;
    float fr=pow(1.-abs(dot(vN,vV)),2.5); float pulse=.75+.25*sin(t*(4.+k*12.));
    vec3 c=mix(base, vec3(2.4,1.1,.25)*pulse, crack) + vec3(1.2,.45,.08)*fr*(.3+k)*pulse; gl_FragColor=vec4(c,1.);`,
    {},
    { add: false, side: THREE.FrontSide },
  );
  shellMat.transparent = false;
  shellMat.depthWrite = true;
  const egg = new THREE.Group(),
    shell = new THREE.Mesh(
      new THREE.LatheGeometry(
        prof.map(p => new THREE.Vector2(...p)),
        40,
      ),
      shellMat,
    );
  shell.castShadow = true;
  egg.add(shell, new THREE.Mesh(shell.geometry, additive('#ff7a2e', 1, 0.12)));
  egg.children[1].scale.setScalar(1.09);
  egg.add(
    model('eggbands', () => [
      ...[
        [-0.34, 0.442],
        [0.2, 0.452],
      ].flatMap(([y, r]) => [
        torus('#f2c14b', r, 0.024, [0, y, 0], { r: [PI / 2, 0, 0], m: 1, seg: 48 }),
        ...range(10).map(i => {
          const a = (i / 10) * TAU;
          return gem(i % 2 ? '#ff5a2a' : '#ffd76a', [Math.sin(a) * (r + 0.025), y, Math.cos(a) * (r + 0.025)], [0.04, 0.06, 0.025], {
            g: 1.6,
            r: [0, a, 0],
          });
        }),
      ]),
      ...range(5).flatMap(i => {
        const a = (i / 5) * TAU,
          r = 0.475;
        return [-1, 1].map(s =>
          tube(
            '#f2c14b',
            [
              [Math.sin(a) * r, -0.3, Math.cos(a) * r],
              [Math.sin(a + s * 0.28) * 0.52, -0.1, Math.cos(a + s * 0.28) * 0.52],
              [Math.sin(a + s * 0.12) * 0.49, 0.1, Math.cos(a + s * 0.12) * 0.49],
              [Math.sin(a) * 0.475, 0.16, Math.cos(a) * 0.475],
            ],
            0.017,
            0.008,
            { m: 1 },
          ),
        );
      }),
    ]),
  );
  egg.position.y = 0.78;
  g.add(egg);
  const runes = new THREE.Mesh(quad, additive('#ff8a2a', 1.3));
  runes.material.map = runeTex(8, 24, 1);
  runes.position.y = 0.05;
  runes.scale.set(1.3, 1, 1.3);
  g.add(runes);
  let et = 0,
    acc = 0;
  return {
    g,
    mats: [shellMat, runes.material],
    step(dt, t, fx, p, cam, u) {
      et += dt;
      acc += dt;
      const k = Math.min(1, Math.max(0, 1 - u.eggT / 5));
      egg.rotation.z = Math.sin(et * (3 + k * 7)) * (0.03 + k * 0.13);
      egg.rotation.x = Math.cos(et * (2.3 + k * 5)) * (0.02 + k * 0.08);
      const s = 1 + Math.sin(et * (2 + k * 6)) * 0.03 * (0.4 + k);
      egg.scale.set(s, s, s);
      shellMat.uniforms.k.value = k;
      shellMat.uniforms.t.value += dt;
      runes.rotation.y += dt * (0.6 + k * 3);
      while (acc > 0.06 - k * 0.035) {
        acc -= 0.06 - k * 0.035;
        const a = R() * TAU;
        fx.p(p.x + Math.cos(a) * 0.55, p.y + 0.15 + R() * 0.3, p.z + Math.sin(a) * 0.55, {
          c: R() < 0.5 ? '#ff6a1a' : '#ffc04a',
          tex: T.flame,
          sz: 0.45 + k * 0.45,
          l: 0.5,
          vy: 1.6 + k * 2,
          rot: 0,
          a: 0.5 + k * 0.4,
        });
        if (R() < 0.3)
          fx.p(p.x + Math.cos(a) * 0.8, p.y + 0.2, p.z + Math.sin(a) * 0.8, {
            c: '#ffd76a',
            tex: R() < 0.25 ? T.feather : T.dot,
            sz: 0.16,
            l: 1.1,
            vy: 1.4,
            spin: 4,
            k: 1.6,
          });
      }
    },
  };
}
// Девятихвостая: веер из девяти огненных хвостов за спиной
export function nineTails() {
  const g = new THREE.Group(),
    fan = new THREE.Group();
  g.add(fan);
  const outer = new THREE.MeshBasicMaterial({ color: '#ff7a1a' }),
    tipM = new THREE.MeshBasicMaterial({ color: '#fff0b0' });
  const geo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.25, -0.4),
      new THREE.Vector3(0, 0.72, -0.62),
      new THREE.Vector3(0, 1.15, -0.5),
    ]),
    16,
    0.11,
    7,
  );
  // веретено: тонко у основания, пышно посередине, остро на конце
  const p = geo.attributes.position,
    rad = 7 + 1;
  for (let i = 0; i < p.count; i++) {
    const s = Math.floor(i / rad),
      k = s / 16,
      c = geo.parameters.path.getPointAt(k),
      w = 0.35 + Math.sin(Math.min(1, k * 1.05) * PI) * 1.05;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * w, c.y + (p.getY(i) - c.y) * w, c.z + (p.getZ(i) - c.z) * w);
  }
  geo.computeVertexNormals();
  const tails = Array.from({ length: 9 }, (_, i) => {
    const t = new THREE.Group(),
      m = new THREE.Mesh(geo, outer),
      tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), tipM);
    tip.position.set(0, 1.15, -0.5);
    t.add(m, tip);
    t.rotation.z = (i - 4) * 0.33;
    t.scale.setScalar(1 - Math.abs(i - 4) * 0.045);
    fan.add(t);
    return t;
  });
  fan.position.set(0, 0.62, -0.15);
  let acc = 0;
  return {
    g,
    mats: [outer, tipM],
    step(dt, t, fx, pos, cam, u) {
      g.rotation.y = u.face;
      tails.forEach((o, i) => {
        o.rotation.z = (i - 4) * 0.33 + Math.sin(t * 3.4 + i * 0.8) * 0.12;
        o.rotation.x = Math.sin(t * 2.6 + i * 1.3) * 0.18 - (i % 2) * 0.22;
      });
      acc += dt;
      if (acc > 0.05) {
        acc = 0;
        fx.p(pos.x + (R() - 0.5), pos.y + 0.3 + R() * 1.4, pos.z + (R() - 0.5), { c: '#ff8a2f', tex: T.flame, sz: 0.35, l: 0.45, vy: 1.8, rot: 0 });
      }
    },
  };
}
export const MAKE = { ninetails: nineTails, magnet: magnetShield, solar: solarShield, power: powerBuff, ice: iceBlock, stars: stunStars, egg: phoenixEgg };
