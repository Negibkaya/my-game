import { HEROES } from '../../content/heroes/index.js';
import { T } from '../fx/primitives.js';
import { R, PI, TAU, pa, pb } from './shared.js';

export function aura(fx, rig, hero, dt, s = {}) {
  if (fx.quiet || dt <= 0) return;
  rig.auraT = (rig.auraT || 0) + dt;
  const x = s.x || 0,
    y = s.y || 0,
    z = s.z || 0,
    sc = rig.scale;
  const every = (key, sec) => {
    const k = 'a' + key;
    rig[k] = (rig[k] ?? R() * sec) - dt;
    if (rig[k] > 0) return false;
    rig[k] = sec * (0.7 + R() * 0.6);
    return true;
  };
  const hand = h => h.getWorldPosition(pa);
  const around = (r, h0, h1) => {
    const a = R() * TAU;
    return [x + Math.cos(a) * r, y + h0 + R() * (h1 - h0), z + Math.sin(a) * r];
  };
  switch (rig.spec.aura) {
    case 'abyss': {
      // аркана Нереи: всплывающие биолюминесцентные споры и чернильная дымка под щупальцами
      if (every(1, 0.14)) fx.p(...around(0.6, 0.05, 1.6), { c: R() < 0.6 ? '#ff5ad9' : '#5dffe0', tex: T.dot, sz: 0.09, l: 1.3, vy: 0.55, a: 0.9 });
      if (every(2, 0.16)) fx.p(...around(0.45, 0.05, 0.25), { c: '#2a0f52', k: 1, tex: T.smoke, sz: 0.55, l: 0.9, grow: 1, a: 0.55 }, true);
      if (every(3, 0.7)) fx.p(...around(0.2, 0.03, 0.08), { c: '#c93fff', k: 1, tex: T.ring, sz: 0.7, l: 0.9, grow: 1.6, a: 0.45 }, true);
      break;
    }
    case 'stars': {
      // аркана Бабаха: звезда в рюкзаке за спиной пульсирует и искрит, дуло пушки светится
      rig.body.updateWorldMatrix(true, false);
      pa.set(0, 0.3, -0.47).applyMatrix4(rig.body.matrixWorld);
      fx.p(pa.x, pa.y, pa.z, { c: '#ffe9a0', tex: T.glow, sz: 0.65 + Math.sin(rig.auraT * 9) * 0.12, l: 0.04, a: 0.65 });
      if (every(1, 0.14)) fx.p(...around(0.55, 0.1, 1.7), { c: R() < 0.6 ? '#ffe08a' : '#a8dcff', tex: T.star, sz: 0.1 + R() * 0.07, l: 1.2, vy: 0.5, k: 1.5 });
      if (every(2, 0.24)) {
        const a = R() * TAU;
        fx.p(pa.x + Math.cos(a) * 0.24, pa.y + (R() - 0.4) * 0.24, pa.z + Math.sin(a) * 0.24, { c: '#fff6d8', tex: T.dot, sz: 0.07, l: 0.3, k: 1.8 });
      }
      if (every(3, 1.1)) fx.p(x, y + 0.04, z, { c: '#ffd76a', k: 1, tex: T.ring, sz: 0.7, l: 1.1, grow: 1.5, a: 0.32 }, true);
      rig.hold.point(0.55, pb);
      fx.p(pb.x, pb.y, pb.z, { c: '#ffcf5c', tex: T.glow, sz: 0.55 + Math.sin(rig.auraT * 11) * 0.1, l: 0.05, a: 0.5 });
      if (every(4, 0.35)) fx.p(pb.x, pb.y, pb.z, { c: '#ffe9a0', tex: T.star, sz: 0.22, l: 0.3, k: 1.6, spin: 5 });
      break;
    }
    case 'tide': {
      // Нерея: пузырьки и круги на воде под ногами
      if (every(1, 0.18)) fx.p(...around(0.5, 0.1, 1.9), { c: '#bff6ff', tex: T.bubble, sz: 0.16, l: 1.1, vy: 0.7, grow: 0.4, a: 0.8 });
      if (every(2, 0.45)) fx.p(...around(0.3, 0.03, 0.12), { c: '#8fe8ff', k: 1, tex: T.ring, sz: 0.8, l: 0.8, grow: 1.2, a: 0.4 }, true);
      break;
    }
    case 'spores': {
      // Мухомор: плывущие споры
      if (every(1, 0.12)) fx.p(...around(0.6, 0.2, 1.8), { c: R() < 0.5 ? '#ffd6e0' : '#ff8aa0', tex: T.dot, sz: 0.11, l: 1.4, vy: 0.5, vx: (R() - 0.5) * 0.4 });
      break;
    }
    case 'crows': {
      // Кар: перья падают с вороньей стаи
      if (every(1, 0.3)) fx.p(...around(0.7, 0.8, 1.9), { c: '#2a2236', tex: T.feather, sz: 0.26, l: 1.1, vy: -0.6, spin: 4, k: 1 }, true);
      break;
    }
    case 'nimba': {
      // под парящей Нимба мерцает квадратный след
      if (every(1, 1.1)) fx.nimSquare(x, z, 0.55 * sc, HEROES[hero].c, 0.9, 0.35, y + 0.11, 0.8);
      break;
    }
    case 'storm': {
      rig.hold.point(rig.spec.tip, pa);
      fx.p(pa.x, pa.y, pa.z, { c: '#8fe9ff', tex: T.glow, sz: 0.55 + Math.sin(rig.auraT * 13) * 0.08, l: 0.05, a: 0.7 });
      if (every(1, 0.32))
        fx.arc(
          pa.clone(),
          pb.set(pa.x + (R() - 0.5) * 0.8, pa.y + (R() - 0.5) * 0.8, pa.z + (R() - 0.5) * 0.8).clone(),
          '#8fe4ff',
          0.022,
          0.09,
          { depth: 3, branch: 0, amp: 0.45 },
        );
      if (every(2, 0.16)) fx.p(...around(0.55, 0.1, 1.6), { c: R() < 0.7 ? '#8fe4ff' : '#ffe27a', tex: T.star, sz: 0.18, l: 0.35, k: 1.6 });
      break;
    }
    case 'rocks': {
      for (let i = 0; i < 3; i++) {
        const a = rig.auraT * 0.9 + i * 2.09;
        fx.p(
          x + Math.cos(a) * 0.95 * sc,
          y + 0.45 + Math.sin(rig.auraT * 2 + i * 2) * 0.22 + i * 0.2,
          z + Math.sin(a) * 0.95 * sc,
          { c: '#7a7480', k: 1, tex: T.chip, sz: 0.22, l: 0.045, rot: a * 2 },
          true,
        );
      }
      if (every(1, 0.2))
        fx.p(x + (R() - 0.5) * 0.4, y + 0.9 + R() * 0.3, z + (R() - 0.5) * 0.4, {
          c: '#ff8a2a',
          tex: T.dot,
          sz: 0.12,
          l: 0.8,
          vy: 0.9,
          k: 1.8,
        });
      break;
    }
    case 'swamp': {
      if (every(1, 0.45)) fx.p(...around(0.55, 0.1, 0.5), { c: '#b8f4d0', tex: T.bubble, sz: 0.18, l: 1, vy: 0.6, grow: 0.4, a: 0.8 });
      for (let i = 0; i < 2; i++) {
        const t = rig.auraT * (2.3 + i) + i * 3;
        fx.p(x + Math.cos(t) * 0.9, y + 1.5 + Math.sin(t * 2.7) * 0.25, z + Math.sin(t * 1.3) * 0.9, {
          c: '#d8ff6a',
          tex: T.dot,
          sz: 0.13,
          l: 0.12,
          k: 1.5,
        });
      }
      break;
    }
    case 'frost': {
      if (every(1, 0.1))
        fx.p(...around(0.4 + R() * 0.6, 0.6, 2.1), {
          c: '#e8fbff',
          tex: T.snow,
          sz: 0.12 + R() * 0.12,
          l: 1.3,
          vy: -0.45,
          vx: (R() - 0.5) * 0.3,
          spin: 2,
        });
      if (every(2, 0.14)) fx.p(...around(0.4, 0.03, 0.15), { c: '#cfeeff', k: 1, tex: T.smoke, sz: 0.5, l: 1, grow: 0.8, a: 0.28 }, true);
      break;
    }
    case 'fire': {
      for (const h of [rig.handR, rig.handL]) {
        h.getWorldPosition(pa);
        pa.y -= 0.02;
        if (every(h === rig.handR ? 1 : 2, 0.045))
          fx.p(pa.x + (R() - 0.5) * 0.08, pa.y + 0.06, pa.z + (R() - 0.5) * 0.08, {
            c: R() < 0.6 ? '#ff7a1f' : '#ffc04a',
            tex: T.flame,
            sz: 0.42,
            l: 0.28,
            vy: 1.5,
            rot: (R() - 0.5) * 0.5,
            k: 1.3,
          });
        fx.p(pa.x, pa.y, pa.z, { c: '#ff8a2a', tex: T.glow, sz: 0.55, l: 0.04, a: 0.55 });
      }
      if (every(3, 0.2)) fx.p(...around(0.45, 0.2, 1), { c: '#ffd76a', tex: T.dot, sz: 0.1, l: 0.9, vy: 1, k: 1.8 });
      break;
    }
    case 'fuse': {
      rig.body.updateWorldMatrix(true, false);
      pa.set(-0.05, 0.76, -0.38).applyMatrix4(rig.body.matrixWorld);
      if (every(1, 0.05))
        fx.p(pa.x, pa.y, pa.z, {
          c: '#ffd76a',
          tex: T.streak,
          sz: 0.08,
          l: 0.2,
          vx: (R() - 0.5) * 3,
          vy: R() * 2.5,
          vz: (R() - 0.5) * 3,
          g: 9,
          stretch: 0.3,
          k: 2,
        });
      fx.p(pa.x, pa.y, pa.z, { c: '#ffb13c', tex: T.star, sz: 0.25 + R() * 0.15, l: 0.04, rot: R() * 6 });
      if (every(2, 0.3))
        fx.p(pa.x, pa.y + 0.1, pa.z, { c: '#8a8090', k: 1, tex: T.smoke, sz: 0.25, l: 0.9, vy: 0.7, grow: 1.4, a: 0.4 }, true);
      break;
    }
    case 'shadow': {
      if (every(1, 0.09))
        fx.p(
          ...around(0.32, 0.05, 0.35),
          { c: R() < 0.6 ? '#2a1c44' : '#4a3080', k: 1, tex: T.smoke, sz: 0.5, l: 0.8, vy: 0.45, grow: 0.9, a: 0.42, spin: 2 },
          true,
        );
      for (const h of [rig.handR, rig.handL])
        if (every(h === rig.handR ? 2 : 3, 0.12)) {
          hand(h);
          fx.p(pa.x, pa.y, pa.z, { c: '#b388ff', tex: T.dot, sz: 0.15, l: 0.4, vy: 0.5 });
        }
      break;
    }
    case 'leaves': {
      if (every(1, 0.24)) {
        const a = R() * TAU;
        fx.p(
          x + Math.cos(a) * 0.7,
          y + 0.3 + R() * 1.4,
          z + Math.sin(a) * 0.7,
          {
            c: R() < 0.5 ? '#9fd45a' : '#cfe86a',
            k: 1,
            tex: T.leaf,
            sz: 0.2,
            l: 1.4,
            vx: -Math.sin(a) * 1.1,
            vz: Math.cos(a) * 1.1,
            vy: -0.2,
            spin: 7,
          },
          true,
        );
      }
      if (every(2, 0.2)) fx.p(...around(0.5, 0.2, 1.5), { c: '#9df0b4', tex: T.dot, sz: 0.11, l: 0.8, vy: 0.5 });
      break;
    }
    case 'phoenix': {
      // языки пламени вдоль клинка огненного меча
      if (every(3, 0.035)) {
        rig.hold.point(0.22 + R() * 0.72, pa);
        fx.p(pa.x, pa.y, pa.z, {
          c: R() < 0.6 ? '#ff6a1a' : '#ffc04a',
          tex: T.flame,
          sz: 0.24 * sc,
          l: 0.24,
          vy: 1.1,
          rot: (R() - 0.5) * 0.6,
          k: 1.25,
        });
      }
      rig.hold.point(0.55, pa);
      fx.p(pa.x, pa.y, pa.z, { c: '#ff8a2a', tex: T.glow, sz: 0.7, l: 0.04, a: 0.35 });
      if (every(1, 0.08))
        fx.p(...around(0.55, 0.2, 1.4), { c: R() < 0.5 ? '#ffb23c' : '#ffe08a', tex: T.dot, sz: 0.11, l: 0.9, vy: 0.9, k: 1.8 });
      if (every(2, 0.7))
        fx.p(...around(0.6, 1, 1.6), { c: R() < 0.5 ? '#ffd76a' : '#ff8a3c', tex: T.feather, sz: 0.28, l: 1.6, vy: -0.4, spin: 3, k: 1.1 });
      break;
    }
    case 'time': {
      for (let i = 0; i < 2; i++) {
        const a = rig.auraT * 1.8 + i * PI;
        fx.p(x + Math.cos(a) * 0.8, y + 0.5 + Math.sin(rig.auraT * 1.3 + i) * 0.35, z + Math.sin(a) * 0.8, {
          c: '#ffd070',
          tex: T.dot,
          sz: 0.2,
          l: 0.4,
          k: 1.6,
        });
      }
      if (every(1, 0.4)) fx.p(...around(0.6, 0.3, 1.6), { c: '#ffc65c', tex: T.rune, sz: 0.2, l: 1, vy: 0.4 });
      break;
    }
    case 'souls': {
      if (every(1, 0.11)) fx.p(...around(0.45, 0.05, 0.6), { c: '#4ae89a', tex: T.flame, sz: 0.34, l: 0.7, vy: 0.9, a: 0.6, rot: 0 });
      if (every(2, 1.1)) fx.p(...around(0.7, 0.9, 1.5), { c: '#c8ffe0', tex: T.skull, sz: 0.28, l: 1.4, vy: 0.45, a: 0.65 });
      break;
    }
    case 'steam': {
      rig.body.updateWorldMatrix(true, false);
      if (every(1, 0.13)) {
        pa.set(R() < 0.5 ? -0.26 : -0.04, 0.48, -0.42).applyMatrix4(rig.body.matrixWorld);
        fx.p(pa.x, pa.y, pa.z, { c: '#e8eef4', k: 1, tex: T.smoke, sz: 0.28, l: 0.8, vy: 1.3, grow: 1.6, a: 0.42 }, true);
      }
      if (every(2, 1.3)) fx.sparks(x, y + 0.5, z, '#8ff0ff', 3, { sp: 3, sz: 0.09 });
      break;
    }
    case 'void': {
      for (let i = 0; i < 3; i++) {
        const a = -rig.auraT * 2.2 + i * 2.09;
        fx.p(x + Math.cos(a) * 0.62, y + 0.28 + i * 0.06, z + Math.sin(a) * 0.62, {
          c: i % 2 ? '#c48cff' : '#ff8a5c',
          tex: T.dot,
          sz: 0.17,
          l: 0.35,
          k: 1.6,
        });
      }
      if (every(1, 0.18)) fx.p(...around(0.45, 0, 0.4), { c: '#c48cff', tex: T.star, sz: 0.2, l: 0.7, vy: 1.1 });
      break;
    }
  }
}
