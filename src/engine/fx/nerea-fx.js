// VFX Нереи — своя «водная» грамматика, не похожая на другие стихии:
// капли с гравитацией (инстансы, расплющиваются о землю), корона всплеска, гребень волны с завитком,
// воронка омута со спиральными рукавами и кольцевое цунами.
// Геометрия общая и создаётся один раз; материалы живут вместе с эффектом. Только визуал.
import * as THREE from 'three';
import { FX } from './fx.js';
import { shader, col as C } from './primitives.js';

const TAU = Math.PI * 2,
  PI = Math.PI,
  R = Math.random,
  F = FX.prototype;
const easeOut = k => 1 - (1 - k) ** 3;
const DEEP = '#0a4f9e',
  AQUA = '#25c4f2',
  FOAM = '#eaffff';

// ---------------------------------------------------------------- общая геометрия

/** Капля: круглый нос (+Z), длинный острый хвост. */
const dropGeo = new THREE.LatheGeometry(
  [
    [0.001, -2.4],
    [0.28, -1.3],
    [0.72, -0.35],
    [1, 0.15],
    [0.82, 0.7],
    [0.001, 1],
  ].map(p => new THREE.Vector2(...p)),
  8,
).rotateX(PI / 2);

/** Поверхность по двум параметрам: fn(u, v) -> [x, y, z]; uv = (u, v). */
function surface(nu, nv, fn) {
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = i / nu,
        v = j / nv;
      pos.push(...fn(u, v));
      uv.push(u, v);
      if (i < nu && j < nv) {
        const a = i * (nv + 1) + j,
          b = a + nv + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// профиль обрушивающейся волны (z вперёд, y вверх): пологая спина -> гребень -> завиток вниз
const PROFILE = new THREE.CatmullRomCurve3(
  [
    [0, 0, -1.0],
    [0, 0.22, -0.55],
    [0, 0.7, -0.2],
    [0, 1.0, 0.18],
    [0, 0.92, 0.5],
    [0, 0.66, 0.56],
    [0, 0.56, 0.4],
  ].map(p => new THREE.Vector3(...p)),
);
/** Прямой гребень шириной 2 (для приливной волны): края сходят на нет и отстают. */
const crestGeo = surface(24, 16, (u, v) => {
  const x = u * 2 - 1,
    p = PROFILE.getPoint(v),
    h = Math.pow(Math.max(0, 1 - x * x), 0.45);
  return [x, p.y * h * (1 + Math.sin(u * 17) * 0.06), p.z - x * x * 0.55];
});
/** Кольцевой гребень радиуса 1: тот же профиль, развёрнутый наружу. */
const ringCrestGeo = surface(64, 14, (u, v) => {
  const a = u * TAU,
    p = PROFILE.getPoint(v),
    r = 1 + p.z * 0.2;
  return [Math.sin(a) * r, p.y * (1 + Math.sin(a * 9) * 0.14 + Math.sin(a * 23) * 0.07), Math.cos(a) * r];
});
/** Корона всплеска: цилиндр с зубчатой расходящейся кромкой. */
const crownGeo = surface(48, 5, (u, v) => {
  const a = u * TAU,
    tooth = 0.45 + 0.55 * Math.pow(Math.abs(Math.sin(u * PI * 9)), 3),
    r = 0.6 + v * v * 0.55;
  return [Math.sin(a) * r, v * tooth, Math.cos(a) * r];
});
/** Воронка омута: дно у центра, край приподнят. */
const funnelGeo = surface(56, 10, (u, v) => {
  const a = u * TAU,
    r = 0.08 + v * 0.92;
  return [Math.sin(a) * r, 0.05 + Math.pow(v, 2.2) * 0.3 * (1 - Math.max(0, v - 0.9) * 7), Math.cos(a) * r];
});
/** Спиральный рукав омута: лента от края к центру. */
const armGeo = surface(36, 2, (u, v) => {
  const a = u * 4.2,
    r = 0.96 - u * 0.86,
    w = Math.sin(u * PI) * 0.13;
  return [Math.sin(a) * (r + (v - 0.5) * w), 0.12 + (1 - u) * 0.2 + (v === 0.5 ? w * 1.1 : 0), Math.cos(a) * (r + (v - 0.5) * w)];
});
/** Витой столб воды (гейзер). */
const spoutGeo = surface(32, 14, (u, v) => {
  const a = u * TAU + v * 3.4,
    r = (0.55 - v * 0.34 + Math.pow(v, 6) * 0.75) * (1 + 0.22 * Math.sin(u * TAU * 4));
  return [Math.sin(a) * r, v, Math.cos(a) * r];
});
const quad = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);

// ---------------------------------------------------------------- материалы

// стена воды: глубина у основания, аква в толще, пена на гребне; потоки бегут вверх по профилю
const crestMat = (o = 1) => {
  const m = shader(
    `float n=fbm(vec3(vUv.x*14.,vUv.y*4.-t*3.,t*.6));
     float lip=smoothstep(.66,.86,vUv.y+(n-.5)*.3);
     float streak=smoothstep(.6,.72,fbm(vec3(vUv.x*46.,vUv.y*2.-t*4.,1.)));
     vec3 c=mix(deep,aqua,smoothstep(.05,.62,vUv.y)); c=mix(c,foam,clamp(lip+streak*.55,0.,1.));
     float al=(.62+.3*lip+streak*.2)*smoothstep(.0,.1,vUv.y)*o; gl_FragColor=vec4(c,al);`,
    { deep: C(DEEP, 1), aqua: C(AQUA, 1.05), foam: C(FOAM, 1.15) },
    { add: false },
  );
  m.uniforms.o.value = o;
  return m;
};
// стеклянная вода: френель-кромка и бегущие блики (снаряд, корона, гейзер)
const glassMat = (body = AQUA, base = 0.5) =>
  shader(
    `float fr=pow(1.-abs(dot(vN,vV)),1.6);
     float n=fbm(vec3(vUv.x*12.,vUv.y*5.-t*5.,t));
     float g=smoothstep(.58,.7,n);
     vec3 c=mix(deep,body,clamp(n*1.3,0.,1.)); c=mix(c,foam,clamp(fr*.9+g*.7,0.,1.));
     gl_FragColor=vec4(c,clamp(base+fr*.5+g*.35,0.,1.)*o);`,
    { deep: C(DEEP, 1), body: C(body, 1.05), foam: C(FOAM, 1.15), base },
    { add: false },
  );
// рябь на земле: несколько концентрических колец, расходящихся от центра
const rippleMat = (c = FOAM) =>
  shader(
    `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x);
     float e=easeK; float w=(fbm(vec3(cos(a)*4.,sin(a)*4.,k*2.))-.5)*.07;
     float al=0.; for(int i=0;i<3;i++){ float rr=e*.95-float(i)*.17; if(rr>0.) al+=smoothstep(.035,.0,abs(r+w-rr))*(1.-float(i)*.28); }
     al*= (1.-k)*o; gl_FragColor=vec4(c,al*step(r,1.));`.replace('easeK', '(1.-pow(1.-k,2.5))'),
    { c: C(c, 1.1) },
    { add: false },
  );
// гладь омута: тёмный центр, спиральная пена
const funnelMat = () =>
  shader(
    `float r=vUv.y; float s=fbm(vec3(cos(vUv.x*6.2831+r*5.-t*3.4)*2.4, sin(vUv.x*6.2831+r*5.-t*3.4)*2.4, r*4.+t));
     float band=smoothstep(.55,.68,s);
     vec3 c=mix(vec3(.01,.05,.14),aqua*.75,smoothstep(.1,.95,r)); c=mix(c,foam,band*smoothstep(.15,.6,r)+smoothstep(.9,.98,r));
     gl_FragColor=vec4(c,(.72+band*.2)*smoothstep(1.,.96,r)*o);`,
    { aqua: C(AQUA, 1), foam: C(FOAM, 1.1) },
    { add: false },
  );

// ---------------------------------------------------------------- частицы: капли

const MAX = 520;
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  D = new THREE.Vector3(),
  FWD = new THREE.Vector3(0, 0, 1),
  UPQ = new THREE.Quaternion();
const PAL = ['#eaffff', '#8fe8ff', '#35c8f4', '#1f8fe0'].map(c => new THREE.Color(c));

class Drops {
  constructor() {
    this.o = new THREE.InstancedMesh(dropGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 }), MAX);
    this.o.frustumCulled = false;
    this.o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX; i++) this.o.setColorAt(i, PAL[0]);
    this.o.count = 0;
    this.d = Array.from({ length: MAX }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, t: 0, l: 0, c: 0 }));
    this.n = 0;
  }
  add(x, y, z, vx, vy, vz, s = 0.06, l = 0.7, g = 13) {
    const p = this.n < MAX ? this.d[this.n++] : this.d[(R() * MAX) | 0];
    Object.assign(p, { x, y, z, vx, vy, vz, s, l, g, t: 0, c: (R() * PAL.length) | 0 });
  }
  clear() {
    this.n = 0;
    this.o.count = 0;
  }
  step(dt) {
    if (!this.n && !this.o.count) return;
    for (let i = 0; i < this.n; i++) {
      const p = this.d[i];
      p.t += dt;
      if (p.t >= p.l) {
        // замена последней живой — без выделений памяти
        const last = this.d[--this.n];
        this.d[this.n] = p;
        this.d[i] = last;
        i--;
        continue;
      }
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const floor = p.y < 0.05 && p.g > 0;
      if (floor) {
        p.y = 0.05;
        p.vx = p.vz = p.vy = 0;
        p.g = 0;
        p.l = Math.min(p.l, p.t + 0.22);
      }
      const fade = Math.min(1, (p.l - p.t) / 0.18);
      D.set(p.vx, p.vy, p.vz);
      const sp = D.length();
      P.set(p.x, p.y, p.z);
      if (sp > 0.05) {
        Q.setFromUnitVectors(FWD, D.divideScalar(sp));
        S.set(p.s * fade, p.s * fade, p.s * fade * (1 + Math.min(1.6, sp * 0.16)));
      } else {
        // лужица на земле
        Q.copy(UPQ);
        S.set(p.s * 2.2 * fade, p.s * 0.2, p.s * 2.2 * fade);
      }
      this.o.setMatrixAt(i, M.compose(P, Q, S));
      this.o.setColorAt(i, PAL[p.c]);
    }
    this.o.count = this.n;
    this.o.instanceMatrix.needsUpdate = true;
    if (this.o.instanceColor) this.o.instanceColor.needsUpdate = true;
  }
}
const drops = fx => {
  if (!fx.ndrops) {
    fx.ndrops = new Drops();
    fx.sys.add(fx.ndrops.o);
  }
  return fx.ndrops;
};
const update0 = F.update,
  reset0 = F.reset;
F.update = function (dt) {
  update0.call(this, dt);
  this.ndrops?.step(dt);
};
F.reset = function () {
  reset0.call(this);
  this.ndrops?.clear();
};

/** Веер капель из точки. dir — необязательное направление (угол), spread — раскрытие. */
function spatter(fx, x, y, z, n, { sp = 3, up = 3, s = 0.06, r = 0.1, dir = null, spread = TAU, l = 0.7 } = {}) {
  if (fx.quiet) return;
  const d = drops(fx);
  for (let i = 0; i < n; i++) {
    const a = dir == null ? R() * TAU : dir + (R() - 0.5) * spread,
      v = sp * (0.45 + R() * 0.75);
    d.add(x + Math.sin(a) * r, y, z + Math.cos(a) * r, Math.sin(a) * v, up * (0.4 + R() * 0.9), Math.cos(a) * v, s * (0.6 + R() * 0.8), l * (0.7 + R() * 0.6));
  }
}

// ---------------------------------------------------------------- базовые приёмы

function ripple(fx, x, z, r, d = 0.55, c = FOAM, y = 0.11) {
  const m = new THREE.Mesh(quad, rippleMat(c));
  m.position.set(x, y, z);
  m.scale.set(r, 1, r);
  fx.tw(m, d, k => (m.material.uniforms.k.value = k));
}
function crown(fx, x, y, z, rad, h, d = 0.38, o = 1) {
  const m = new THREE.Mesh(crownGeo, glassMat(AQUA, 0.45));
  m.position.set(x, y, z);
  m.rotation.y = R() * TAU;
  fx.tw(m, d, k => {
    const e = easeOut(k);
    m.scale.set(rad * (0.35 + e * 0.75), Math.max(0.001, h * Math.sin(PI * Math.min(1, 0.12 + k * 0.88))), rad * (0.35 + e * 0.75));
    m.material.uniforms.t.value = k * d;
    m.material.uniforms.o.value = o * (1 - k * k * k);
  });
}
function spout(fx, x, z, rad, h, d = 0.7) {
  const m = new THREE.Mesh(spoutGeo, glassMat(AQUA, 0.4));
  m.position.set(x, 0.05, z);
  fx.tw(m, d, k => {
    const up = easeOut(Math.min(1, k * 3)),
      down = Math.max(0, (k - 0.45) / 0.55);
    m.scale.set(rad * (1 - down * 0.6), Math.max(0.001, h * up * (1 - down * down)), rad * (1 - down * 0.6));
    m.rotation.y = k * 5;
    m.material.uniforms.t.value = k * d;
    m.material.uniforms.o.value = 1 - down * down;
  });
}
/** Эффект, который идёт, пока жив hook: f(dt, t) возвращает false, чтобы закончить. */
function follow(fx, max, obj, f) {
  let t = 0;
  const h = fx.tw(obj, max, (k, o, dt = 0) => {
    t += dt;
    if (f(dt, t) === false) h.end();
  });
  return h;
}

// ---------------------------------------------------------------- снаряды

/** Обычная атака: водяное «жало» с двумя витыми струйками. */
function waterLance(fx, p) {
  const g = new THREE.Group(),
    k = p.look === 'big' ? 1.7 : 1;
  const core = new THREE.Mesh(dropGeo, glassMat(AQUA, 0.6)),
    shell = new THREE.Mesh(dropGeo, glassMat('#8fe8ff', 0.05)),
    halo = new THREE.Mesh(crownGeo, glassMat(AQUA, 0.3));
  core.scale.set(0.17 * k, 0.17 * k, 0.26 * k);
  shell.scale.set(0.27 * k, 0.27 * k, 0.33 * k);
  halo.rotation.x = -PI / 2; // водяной «воротник» позади носа
  halo.scale.set(0.26 * k, 0.22 * k, 0.26 * k);
  g.add(core, shell, halo);
  g.traverse(m => m.material && (m.material.userData.own = 1));
  fx.g.add(g);
  let t = 0,
    acc = 0;
  const update = dt => {
    t += dt;
    const a = Math.atan2(p.dx, p.dz);
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = a;
    const wob = Math.sin(t * 34) * 0.12;
    shell.scale.set(0.27 * k * (1 + wob), 0.27 * k * (1 - wob), 0.33 * k);
    halo.rotation.y = t * 14;
    core.material.uniforms.t.value = shell.material.uniforms.t.value = halo.material.uniforms.t.value = t;
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.014) {
      acc -= 0.014;
      const back = R() * 0.35;
      for (const s of [0, PI]) {
        const w = t * 26 + s - back * 6,
          side = Math.cos(w) * 0.2 * k,
          up = Math.sin(w) * 0.2 * k;
        drops(fx).add(p.x - p.dx * (0.25 + back) + p.dz * side, p.y + up, p.z - p.dz * (0.25 + back) - p.dx * side, p.dx * 1.5, 0, p.dz * 1.5, 0.045 * k, 0.2, 0);
      }
      if (R() < 0.2) spatter(fx, p.x - p.dx * 0.4, p.y, p.z - p.dz * 0.4, 1, { sp: 0.8, up: 0.5, s: 0.04 });
    }
  };
  update(0);
  return {
    update,
    end: hit => {
      fx.kill({ o: g });
      if (!hit || fx.quiet) return;
      crown(fx, p.x, p.y - 0.35, p.z, 0.75 * k, 0.8 * k);
      spatter(fx, p.x, p.y, p.z, 18, { sp: 3.6, up: 3.4, s: 0.07 });
      ripple(fx, p.x, p.z, 1.2 * k);
      fx.light(p.x, 1.4, p.z, AQUA, 18, 0.2);
    },
  };
}

/** «Приливная волна»: настоящий гребень с завитком, пенный след на земле. */
function tideWave(fx, p) {
  const g = new THREE.Group(),
    wall = new THREE.Mesh(crestGeo, crestMat()),
    under = new THREE.Mesh(crestGeo, crestMat(0.6));
  under.position.z = -0.55;
  under.scale.set(0.82, 0.55, 1);
  g.add(wall, under);
  g.traverse(m => m.material && (m.material.userData.own = 1));
  fx.g.add(g);
  let t = 0,
    acc = 0,
    wake = 0;
  const w = Math.max(1.05, p.r * 1.35);
  const update = dt => {
    t += dt;
    const a = Math.atan2(p.dx, p.dz),
      grow = easeOut(Math.min(1, t * 6));
    g.position.set(p.x, 0.02, p.z);
    g.rotation.y = a;
    g.scale.set(w * (0.5 + grow * 0.5), Math.max(0.01, 1.45 * grow * (1 + Math.sin(t * 17) * 0.06)), 0.95);
    wall.material.uniforms.t.value = t;
    under.material.uniforms.t.value = t + 1.7;
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.016) {
      acc -= 0.016;
      const x = (R() - 0.5) * 1.7 * w,
        px = p.x + Math.cos(a) * x + p.dx * 0.35,
        pz = p.z - Math.sin(a) * x + p.dz * 0.35;
      drops(fx).add(px, 0.95 + R() * 0.3, pz, p.dx * (3 + R() * 3), 1 + R() * 2.5, p.dz * (3 + R() * 3), 0.04 + R() * 0.05, 0.5);
    }
    if ((wake -= dt) <= 0) {
      wake = 0.08;
      ripple(fx, p.x - p.dx * 0.7, p.z - p.dz * 0.7, w * 0.9, 0.65);
    }
  };
  update(0);
  return {
    update,
    end: () => {
      // волна не исчезает разом: гребень опрокидывается и растекается
      g.removeFromParent();
      const s = g.scale.clone();
      fx.tw(g, 0.34, k => {
        const e = easeOut(k);
        g.scale.set(s.x * (1 + e * 0.3), Math.max(0.01, s.y * (1 - e)), s.z * (1 + e * 1.1));
        wall.material.uniforms.o.value = 1 - k;
        under.material.uniforms.o.value = 0.6 * (1 - k);
      });
      if (fx.quiet) return;
      spatter(fx, p.x, 0.6, p.z, 30, { sp: 3, up: 3.5, s: 0.07, r: w * 0.5, dir: Math.atan2(p.dx, p.dz), spread: 2.6 });
      ripple(fx, p.x, p.z, w * 1.6, 0.6);
    },
  };
}

const proj0 = F.proj;
F.proj = function (p) {
  if (p.own?.hero !== 'nerea') return proj0.call(this, p);
  return p.look === 'icewave' ? tideWave(this, p) : waterLance(this, p);
};

// ---------------------------------------------------------------- омут

const zone0 = F.zone;
F.zone = function (o) {
  if (o.kind !== 'tide') return zone0.call(this, o);
  const fx = this,
    g = new THREE.Group(),
    disc = new THREE.Mesh(funnelGeo, funnelMat()),
    arms = new THREE.Group();
  const armMat = glassMat(AQUA, 0.55);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(armGeo, armMat);
    m.rotation.y = (i / 4) * TAU;
    arms.add(m);
  }
  // кромка: своим — белая пена, чужим — красная (телеграф угрозы)
  const foe = !!fx.me && (o.own.own || o.own).team !== fx.me.team;
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.965, 1.02, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: foe ? '#ff3b4a' : '#dffcff', transparent: true, depthWrite: false }));
  rim.userData.geo = 1;
  rim.position.y = 0.16;
  g.add(disc, arms, rim);
  g.traverse(m => m.material && (m.material.userData.own = 1));
  fx.g.add(g);
  let t = 0,
    acc = 0,
    pulse = 0;
  const update = (dt, o) => {
    t += dt;
    const k = Math.max(0, Math.min(1, t * 4, o.t * 2.5)),
      r = o.r * (0.35 + 0.65 * easeOut(Math.min(1, t * 3)));
    g.position.set(o.x, 0.06, o.z);
    disc.scale.set(r, 1, r);
    arms.scale.set(r, Math.max(0.01, k), r);
    rim.scale.set(r, 1, r);
    arms.rotation.y = -t * 3.6;
    disc.material.uniforms.t.value = armMat.uniforms.t.value = t;
    disc.material.uniforms.o.value = k;
    armMat.uniforms.o.value = k;
    rim.material.opacity = 0.85 * k;
    if (!dt || fx.quiet) return;
    acc += dt;
    while (acc > 0.025) {
      // капли затягивает по спирали к центру
      acc -= 0.025;
      const a = R() * TAU,
        q = o.r * (0.55 + R() * 0.45),
        sx = Math.sin(a),
        cz = Math.cos(a);
      drops(fx).add(o.x + sx * q, 0.3 + R() * 0.2, o.z + cz * q, -cz * 4 - sx * 2.2, 0.5 + R(), sx * 4 - cz * 2.2, 0.035 + R() * 0.035, 0.45, 3);
    }
    if ((pulse -= dt) <= 0) {
      pulse = 0.9;
      crown(fx, o.x, 0.05, o.z, 0.55, 0.9, 0.55);
    }
  };
  update(0, o);
  spatter(fx, o.x, 0.3, o.z, 30, { sp: 4, up: 4.5, r: o.r * 0.5 });
  ripple(fx, o.x, o.z, o.r * 1.25, 0.6);
  return { update, end: () => fx.kill({ o: g }) };
};

// ---------------------------------------------------------------- начало каста, выпуск, заряд

const gatherPoint = u => [u.x + Math.sin(u.face) * 0.55 - Math.cos(u.face) * 0.35, 1.35 + (u.y || 0), u.z + Math.cos(u.face) * 0.55 + Math.sin(u.face) * 0.35];

/** Замах: капли стягиваются к трезубцу, под ногами расходится рябь. */
const castStart0 = F.castStart;
F.castStart = function (u, k, w) {
  if (u.hero !== 'nerea') return castStart0?.call(this, u, k, w);
  if (this.quiet || k === 'F') return;
  const big = k !== 'A',
    n = k === 'R' ? 46 : big ? 22 : 7,
    T = Math.max(0.1, w),
    [x, y, z] = gatherPoint(u);
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      el = R() * 2 - 0.7,
      q = (big ? 1.4 : 0.65) * (0.7 + R() * 0.5),
      dx = Math.sin(a) * q,
      dz = Math.cos(a) * q,
      dy = el * q * 0.6;
    drops(this).add(x + dx, y + dy, z + dz, -dx / T, -dy / T, -dz / T, big ? 0.055 : 0.04, T, 0);
  }
  if (big) ripple(this, u.x, u.z, k === 'R' ? 2.4 : 1.4, T + 0.2);
};

const cast0 = F.cast;
F.cast = function (u, k) {
  if (u.hero !== 'nerea') return cast0.call(this, u, k);
  if (this.quiet) return;
  const fx = this,
    f = u.face,
    [x, y, z] = gatherPoint(u);
  if (k === 'A') {
    spatter(fx, x, y - 0.2, z, 9, { sp: 4.5, up: 1, s: 0.05, dir: f, spread: 0.9, l: 0.35 });
    ripple(fx, x, z, 0.6, 0.3);
  } else if (k === 'Q') {
    const px = u.x + Math.sin(f) * 0.9,
      pz = u.z + Math.cos(f) * 0.9;
    crown(fx, px, 0.05, pz, 1.1, 1.3, 0.45);
    spatter(fx, px, 0.2, pz, 30, { sp: 5, up: 4, s: 0.075, dir: f, spread: 1.7 });
    ripple(fx, px, pz, 2, 0.6);
    fx.shake(0.18, u.x, u.z);
  } else if (k === 'E') {
    spout(fx, x, z, 0.3, 2.4, 0.5);
    spatter(fx, x, y, z, 16, { sp: 2.5, up: 4 });
  } else if (k === 'F') {
    slide(fx, u);
  } else if (k === 'R') tsunamiGather(fx, u.x, u.z, 6);
};

/** «Скольжение»: две боковые волны у ног и пенный след, пока длится рывок. */
function slide(fx, u) {
  const g = new THREE.Group(),
    mat = crestMat(0.9);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(crestGeo, mat);
    m.position.set(s * 0.55, 0, -0.1);
    m.rotation.y = s * 2.2;
    m.scale.set(0.7, 0.75, 0.45);
    g.add(m);
  }
  const nose = new THREE.Mesh(crestGeo, mat);
  nose.position.z = 0.55;
  nose.scale.set(0.6, 0.5, 0.4);
  g.add(nose);
  let wake = 0,
    out = 0;
  spatter(fx, u.x, 0.2, u.z, 16, { sp: 3.5, up: 3 });
  crown(fx, u.x, 0.02, u.z, 0.8, 0.8);
  follow(fx, 2.5, g, (dt, t) => {
    const on = !!u.dash && !u.dead && !u.falling;
    out = on ? 0 : out + dt;
    if (on) {
      g.position.set(u.x, (u.y || 0) + 0.02, u.z);
      g.rotation.y = u.face;
    }
    mat.uniforms.t.value = t;
    mat.uniforms.o.value = 0.9 * Math.max(0, 1 - out * 4.5);
    if (out > 0.22 && t > 0.1) return false;
    if (!on || (wake -= dt) > 0) return;
    wake = 0.045;
    ripple(fx, u.x, u.z, 1.05, 0.8);
    spatter(fx, u.x, 0.25, u.z, 6, { sp: 2.6, up: 2.6, s: 0.055, dir: u.face + PI, spread: 2.4 });
  });
}

/** Замах цунами: вокруг поднимается кольцевой вал и стягивается к Нерее (1 с до удара). */
function tsunamiGather(fx, x, z, r) {
  const m = new THREE.Mesh(ringCrestGeo, crestMat(0.8));
  m.position.set(x, 0, z);
  let acc = 0;
  fx.tw(m, 1.0, (k, o, dt = 0) => {
    const s = r * (0.78 - 0.55 * k * k);
    m.scale.set(s, 0.25 + k * 1.1, s);
    // профиль развёрнут внутрь, пока вода собирается
    m.rotation.y = -k * 2;
    m.material.uniforms.t.value = k * 1.6;
    m.material.uniforms.o.value = 0.72 * Math.min(1, k * 5);
    acc += dt;
    while (acc > 0.02 && !fx.quiet) {
      acc -= 0.02;
      const a = R() * TAU;
      drops(fx).add(x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r, -Math.sin(a) * r * 1.3, 2.5 + R() * 3, -Math.cos(a) * r * 1.3, 0.07, 0.55, 8);
    }
  });
}

/** Удар цунами: кольцевой вал расходится на весь радиус, в центре — гейзер и ливень. */
function tsunami(fx, x, z, r) {
  for (const [delay, h, o, d] of [
    [0, 2.1, 0.92, 0.75],
    [0.13, 1.1, 0.7, 0.7],
  ]) {
    const m = new THREE.Mesh(ringCrestGeo, crestMat(o));
    m.position.set(x, 0, z);
    m.visible = false;
    fx.tw(m, d + delay, k => {
      const q = Math.max(0, (k * (d + delay) - delay) / d),
        s = 0.6 + (r / 1.1 - 0.6) * easeOut(Math.min(1, q * 1.15));
      m.visible = q > 0;
      m.scale.set(s, Math.max(0.01, h * Math.sin(PI * Math.min(1, 0.18 + q * 0.82))), s);
      m.material.uniforms.t.value = q * 1.4;
      m.material.uniforms.o.value = o * (1 - q * q * q);
    });
  }
  spout(fx, x, z, 1.15, 4.4, 1.0);
  crown(fx, x, 0.05, z, 2.1, 1.9, 0.6);
  ripple(fx, x, z, r * 1.2, 1.3);
  fx.after(0.25, () => ripple(fx, x, z, r * 0.8, 1.0));
  spatter(fx, x, 3.4, z, 80, { sp: 5.5, up: 4, s: 0.085, l: 1.2 });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    fx.after(0.18 + R() * 0.12, () => spatter(fx, x + Math.sin(a) * r * 0.9, 0.9, z + Math.cos(a) * r * 0.9, 4, { sp: 2.5, up: 4, s: 0.07, dir: a, spread: 1 }));
  }
  fx.light(x, 2.4, z, AQUA, 55, 0.55);
  fx.shake(0.75, x, z);
  fx.snd('boom', x, z);
}

const boom0 = F.boom;
F.boom = function (x, z, r, c, kind, hero) {
  if (hero !== 'nerea' || kind !== 'water') return boom0.call(this, x, z, r, c, kind, hero);
  if (!this.quiet) tsunami(this, x, z, r);
};

// ---------------------------------------------------------------- попадание

const impact0 = F.impact;
F.impact = function (x, y, z, hero, strong) {
  if (hero !== 'nerea') return impact0.call(this, x, y, z, hero, strong);
  if (this.quiet) return;
  crown(this, x, y - 0.55, z, 0.65, 0.75, 0.32);
  spatter(this, x, y, z, 12, { sp: 3, up: 3, s: 0.06 });
  ripple(this, x, z, 0.9, 0.4);
};

// ---------------------------------------------------------------- телеграф цунами
// Не сплошной диск: чёткая граница радиуса (чужая — красная) и волны, стягивающиеся внутрь. Пол остаётся виден.
const tele0 = F.tele;
F.tele = function (x, z, r, Tm, c, own) {
  if (own?.hero !== 'nerea') return tele0.call(this, x, z, r, Tm, c, own);
  const foe = !!this.me && (own.own || own).team !== this.me.team,
    m = new THREE.Mesh(
      quad,
      shader(
        `vec2 p=vUv*2.-1.; float d=length(p), a=atan(p.y,p.x); if(d>1.) discard;
         float tooth=abs(fract(a*7.64+t*.8)-.5);
         float rim=smoothstep(.022,.008,abs(d-.975))+smoothstep(.02,.0,abs(d-.91+tooth*.06))*.8;
         float waves=smoothstep(.09,.0,fract(d*4.+t*2.2))*smoothstep(.2,.9,d)*.4;
         float al=clamp(rim+waves*(.4+k)+.06+k*k*.14*d,0.,1.);
         gl_FragColor=vec4(c,al);`,
        { c: C(foe ? '#ff3b4a' : '#7feaff', 1.1) },
        { add: false },
      ),
    );
  m.position.set(x, 0.13, z);
  m.scale.set(r, 1, r);
  let t = 0;
  return this.tw(m, Tm + 0.02, (k, o, dt = 0) => {
    m.material.uniforms.k.value = k;
    m.material.uniforms.t.value = t += dt;
  });
};
