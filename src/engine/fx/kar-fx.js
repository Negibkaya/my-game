// Ульта Кара «Воронья стая»: герой превращается в стаю настоящих 3D-ворон (машут крыльями, кружат и клюют),
// на земле — тень стаи и граница радиуса клевка (чужая — красная). Только визуал.
import * as THREE from 'three';
import { FX } from './fx.js';
import { T } from './primitives.js';
import { MAKE } from '../view/status-effects.js';

const TAU = Math.PI * 2,
  F = FX.prototype,
  R = Math.random;
const RADIUS = 2.6, // совпадает с base.rad ульты в content/heroes/roster/kar.js
  CROWS = 14;

const tri = pts => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.computeVertexNormals();
  return g;
};
const bodyGeo = new THREE.IcosahedronGeometry(1, 1).scale(0.11, 0.1, 0.2);
const headGeo = new THREE.IcosahedronGeometry(0.085, 1);
const beakGeo = new THREE.ConeGeometry(0.038, 0.14, 4).rotateX(Math.PI / 2);
const eyeGeo = new THREE.IcosahedronGeometry(0.022, 0);
// хвост веером и крыло с тремя «пальцами» маховых перьев
const tailGeo = tri([
  [0, 0, -0.12],
  [-0.12, 0, -0.38],
  [0, 0, -0.32],
  [0, 0, -0.12],
  [0, 0, -0.32],
  [0.12, 0, -0.38],
]);
const wingPts = [
  [0, 0, 0.1],
  [0.3, 0, 0.14],
  [0.56, 0, 0.03],
  [0.42, 0, -0.02],
  [0.5, 0, -0.12],
  [0.32, 0, -0.08],
  [0.34, 0, -0.2],
  [0.16, 0, -0.11],
  [0, 0, -0.12],
];
const fan = pts => tri(pts.slice(1, -1).flatMap((p, i) => [pts[0], p, pts[i + 2]]));
const wingR = fan(wingPts),
  wingL = fan(wingPts.map(([x, y, z]) => [-x, y, z]));
const ringGeo = new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2),
  discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const body = new THREE.MeshToonMaterial({ color: '#2b2140', emissive: '#1a1030', side: THREE.DoubleSide }),
  wingMat = new THREE.MeshToonMaterial({ color: '#2a1c44', emissive: '#3b2070', side: THREE.DoubleSide }),
  beak = new THREE.MeshBasicMaterial({ color: '#ffb13c' }),
  eye = new THREE.MeshBasicMaterial({ color: '#ff5a2a' });

function crow() {
  const g = new THREE.Group(),
    add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
  add(bodyGeo, body);
  add(headGeo, body, 0, 0.05, 0.19);
  add(beakGeo, beak, 0, 0.035, 0.31);
  for (const s of [-1, 1]) add(eyeGeo, eye, s * 0.062, 0.075, 0.235);
  add(tailGeo, wingMat);
  const l = add(wingL, wingMat, -0.06, 0.03),
    r = add(wingR, wingMat, 0.06, 0.03);
  g.userData.wings = [l, r];
  return g;
}

const feathers = (fx, x, y, z, n, sp = 4) => {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      v = sp * (0.4 + R() * 0.8);
    fx.p(x, y + R() * 0.8, z, { c: i % 3 ? '#1d1430' : '#7b4fc4', k: 1, tex: T.feather, sz: 0.24 + R() * 0.2, l: 0.6 + R() * 0.5, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: R() * 3, g: 4, dr: 2, spin: 5 }, true);
  }
};

MAKE.flock = () => {
  const g = new THREE.Group(),
    birds = Array.from({ length: CROWS }, (_, i) => {
      const b = crow();
      // одна крупная ворона-вожак в центре, остальные кружат
      b.userData.o = { r: i ? 0.65 + (i % 4) * 0.46 : 0, h: i ? 0.55 + ((i * 7) % 11) * 0.15 : 1.35, v: (i % 2 ? 2.6 : 3.3) * (i % 5 ? 1 : -1), a: (i / CROWS) * TAU * 3, s: i ? 0.85 + (i % 3) * 0.14 : 2 };
      g.add(b);
      return b;
    });
  const ringMat = new THREE.MeshBasicMaterial({ color: '#c99bff', transparent: true, opacity: 0.75, depthWrite: false }),
    shadeMat = new THREE.MeshBasicMaterial({ color: '#170a2e', transparent: true, opacity: 0.3, depthWrite: false }),
    ring = new THREE.Mesh(ringGeo, ringMat),
    shade = new THREE.Mesh(discGeo, shadeMat);
  g.add(ring, shade);
  let drop = 0;
  const e = {
    g,
    step(dt, t, fx, pos, cam, u) {
      const open = e.k,
        left = u.flock,
        // клевок: раз в 0,8 с стая бросается наружу и возвращается
        peck = Math.pow(Math.max(0, Math.sin((t * TAU) / 0.8)), 6);
      birds.forEach((b, i) => {
        const o = b.userData.o,
          a = o.a + t * o.v,
          r = o.r * (0.3 + 0.7 * open) * (1 + (i % 3 === 1 ? peck * 1.1 : 0));
        b.position.set(Math.cos(a) * r, o.h + Math.sin(t * 4 + i * 1.7) * 0.14 - (i % 3 === 1 ? peck * 0.5 : 0), Math.sin(a) * r);
        b.rotation.set(Math.sin(t * 3 + i) * 0.18, i ? Math.atan2(-Math.sin(a) * o.v, Math.cos(a) * o.v) : u.face, i ? Math.sign(o.v) * 0.3 : 0, 'YXZ');
        const flap = Math.sin(t * (i ? 17 : 11) + i * 2.3) * 0.85;
        b.userData.wings[0].rotation.z = -flap;
        b.userData.wings[1].rotation.z = flap;
        // последняя секунда: стая мерцает — пора лететь к твёрдой земле
        b.visible = left > 1 || Math.sin(t * 28 + i * 0.4) > -0.6;
        b.scale.setScalar(o.s * Math.max(0.05, open));
      });
      const foe = !!fx.me && (u.own || u).team !== fx.me.team;
      ringMat.color.set(foe ? '#ff3b4a' : '#c99bff');
      ringMat.opacity = 0.55 + peck * 0.4;
      ring.position.y = 0.13 - u.y;
      shade.position.y = 0.11 - u.y;
      ring.scale.setScalar(RADIUS * open);
      shade.scale.setScalar(1.25 * open);
      if (dt > 0 && !fx.quiet && (drop -= dt) <= 0) {
        drop = 0.09;
        feathers(fx, u.x + (R() - 0.5) * 2, u.y + 0.6, u.z + (R() - 0.5) * 2, 1, 1);
      }
    },
  };
  return e;
};

/** Рассыпание в стаю и сборка обратно. */
F.flockBurst = function (u) {
  if (this.quiet) return;
  feathers(this, u.x, 0.5 + (u.y || 0), u.z, 34, 6);
  this.puffs(u.x, 1 + (u.y || 0), u.z, '#24123c', 12, { sp: 2.6, sz: 1.1, l: 0.7 });
  this.ring(u.x, u.z, 2.2, '#8a5bd6', 0.45);
  this.shake(0.25, u.x, u.z);
};
const cast0 = F.cast;
F.cast = function (u, k) {
  if (u.hero !== 'kar' || k !== 'R') return cast0.call(this, u, k);
  this.flockBurst(u);
  this.snd('cast', u.x, u.z);
};
