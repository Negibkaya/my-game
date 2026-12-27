// Визуал состояний «Прилива» на юните: купол щита, кольцо стойкости, частицы воды, крови, страха, слепоты, яда и хрупкости.
import * as THREE from 'three';
import { shieldMat, T } from '../fx/primitives.js';
import { torus, rock } from '../models/kit/model-kit.js';
import { R, PI, TAU, range, dome, model } from './shared.js';
import { MAKE } from './status-effects.js';

function barrier() {
  // щит Атланта: шестигранный купол, плотность растёт вместе с запасом щита
  const g = new THREE.Group(),
    mat = shieldMat('#6fb0ff', '#fff0c0', 1),
    m = new THREE.Mesh(dome, mat);
  m.scale.setScalar(1.18);
  m.position.y = 0.85;
  g.add(m);
  return {
    g,
    mats: [mat],
    step(dt, t, fx, p, cam, u) {
      mat.uniforms.t.value += dt;
      mat.uniforms.o.value = Math.min(1, 0.35 + (u?.shield || 0) / 10);
    },
  };
}
function anchor() {
  // стойкость: золотое кольцо с камнями вращается у ног
  const g = new THREE.Group();
  g.add(
    model('tideAnchor', () => [
      torus('#e0a43c', 0.9, 0.05, [0, 0.08, 0], { m: 1, r: [PI / 2, 0, 0], seg: 28 }),
      ...range(6).map(i => {
        const a = (i / 6) * TAU;
        return rock('#8a8ea4', [Math.sin(a) * 0.9, 0.18, Math.cos(a) * 0.9], [0.13, 0.2, 0.13], 40 + i, { rough: 0.3, d: 0 });
      }),
    ]),
  );
  return {
    g,
    mats: [],
    step(dt, t, fx, p) {
      g.rotation.y = t * 0.6;
      if (R() < dt * 10) fx.p(p.x + (R() - 0.5) * 1.4, p.y + 0.1, p.z + (R() - 0.5) * 1.4, { c: '#e0b25a', tex: T.chip, sz: 0.16, l: 0.5, vy: 1.5, k: 1 });
    },
  };
}
Object.assign(MAKE, { barrier, anchor });

export function tideParticles(u, fx, roll, near) {
  const head = () => [u.x + (R() - 0.5) * 0.6, u.y + 2.1, u.z + (R() - 0.5) * 0.6];
  if (u.wet > 0 && roll(14)) fx.p(...near(0.8, 0.5), { c: '#7fd8ff', tex: T.bubble, sz: 0.16, l: 0.7, vy: -1.4, a: 0.8 });
  if (u.bleed > 0 && roll(10)) fx.p(...near(0.5, 0.3), { c: '#d8283c', tex: T.dot, sz: 0.14, l: 0.5, vy: -2.2, k: 1.4 });
  if (u.prey > 0 && roll(2.5)) fx.p(u.x, u.y + 2.75, u.z, { c: '#ff5a3a', tex: T.ring, sz: 0.8, l: 0.4, grow: 0.8, k: 1.4 });
  if (u.fear > 0 && roll(9)) fx.p(...head(), { c: '#c9a0ff', tex: T.skull, sz: 0.3, l: 0.7, vy: 1.2, a: 0.8 });
  if (u.blind > 0 && roll(10)) fx.p(u.x + (R() - 0.5) * 0.5, u.y + 1.75, u.z + (R() - 0.5) * 0.5, { c: '#1a1226', tex: T.smoke, sz: 0.5, l: 0.6, a: 0.6, grow: 0.6 });
  if (u.toxin > 0 && roll(5 + u.toxin * 6)) fx.p(...near(0.8, 0.3), { c: '#9be84a', tex: T.bubble, sz: 0.18, l: 0.9, vy: 1, grow: 0.4 });
  if (u.vuln > 0 && roll(8)) fx.p(...near(0.8, 0.5), { c: '#ff9ad8', tex: T.shard, sz: 0.26, l: 0.5, vy: -0.8, spin: 5 });
}
