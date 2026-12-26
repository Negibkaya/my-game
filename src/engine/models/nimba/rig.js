// Собственная анимационная система Нимба (не использует ACTS и Rig остальных героев):
//  • клипы из ключевых поз (замах → выброс → возврат) с разными кривыми;
//  • каждый канал позы ведёт своя пружина (с инерцией и лёгким перелётом);
//  • полёт вместо шагов, ткань на пружинах, ореол с отдельной «хореографией», пиксельная пыль.
import * as THREE from 'three';
import { inst, makeMats } from '../kit/model-kit.js';
import { bakedParts } from './model.js';

const PI = Math.PI,
  TAU = PI * 2,
  sin = Math.sin,
  cos = Math.cos,
  abs = Math.abs,
  max = Math.max,
  min = Math.min;
const clamp01 = k => max(0, min(1, k));
const EASE = {
  io: k => k * k * (3 - 2 * k),
  out: k => 1 - (1 - k) ** 3,
  in: k => k * k * k,
  pop: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  lin: k => k,
};

// каналы позы: [наклон, поворот, крен] суставов + lift (высота), fwd (сдвиг вперёд)
const CH = ['root', 'pelvis', 'chest', 'neck', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL', 'hipR', 'knR', 'hipL', 'knL'];
const zero = () => {
  const p = { lift: 0, fwd: 0 };
  for (const c of CH) p[c] = [0, 0, 0];
  return p;
};
const mix = (out, b, k) => {
  for (const c in b) {
    if (c === 'lift' || c === 'fwd') out[c] += (b[c] - out[c]) * k;
    else for (let i = 0; i < 3; i++) out[c][i] += (b[c][i] - out[c][i]) * k;
  }
};

// Клипы. Время ключа: 0..1 — замах (до момента способности), 1..2 — после. halo — режим ореола.
// Правая рука: shR, рука вперёд = отрицательный наклон; в сторону = отрицательный крен (левая — положительный).
const K = (t, p, e = 'io') => ({ t, p, e });
const CLIPS = {
  // шёпот: ладонь у лица и «сдувает» пиксели
  nWhisper: {
    halo: 'crown',
    keys: [
      K(
        0.75,
        {
          chest: [0.05, 0.3, 0],
          neck: [0.15, -0.25, 0.2],
          shR: [-1.05, 0, 0.45],
          elR: [-2.2, 0, 0],
          wrR: [-0.3, 0, 0],
          shL: [0.2, 0, 0.35],
          lift: 0.02,
        },
        'out',
      ),
      K(
        1.2,
        {
          chest: [0.18, -0.15, 0],
          neck: [-0.1, 0.1, -0.1],
          shR: [-1.6, 0, -0.3],
          elR: [-0.3, 0, 0],
          wrR: [0.5, 0, 0],
          shL: [0.55, 0, 0.55],
          fwd: 0.06,
        },
        'pop',
      ),
    ],
  },
  // смена лица: руки проводят перед лицом, поворот корпуса
  nMask: {
    halo: 'spin',
    keys: [
      K(
        0.9,
        {
          root: [0, -0.5, 0],
          neck: [0.3, 0, 0],
          shR: [-2.1, 0, 0.55],
          shL: [-1.7, 0, -0.55],
          elR: [-1.7, 0, 0],
          elL: [-1.9, 0, 0],
          lift: -0.03,
        },
        'out',
      ),
      K(
        1.3,
        {
          root: [0, TAU, 0],
          neck: [-0.15, 0, 0.2],
          shR: [-0.3, 0, -1.25],
          shL: [-0.3, 0, 1.25],
          elR: [-0.4, 0, 0],
          elL: [-0.4, 0, 0],
          knR: [1.1, 0, 0],
          hipR: [-0.4, 0, 0],
          lift: 0.16,
        },
        'io',
      ),
    ],
  },
  // колыбельная: мягкое раскачивание, ладони сложены под щекой
  nLull: {
    halo: 'tilt',
    keys: [
      K(
        0.9,
        {
          chest: [0, 0.2, 0.18],
          neck: [0.1, 0, 0.42],
          shR: [-1.15, 0, 0.5],
          shL: [-1.15, 0, -0.5],
          elR: [-2.1, 0, 0],
          elL: [-2.1, 0, 0],
          lift: 0.08,
        },
        'io',
      ),
      K(
        1.35,
        {
          chest: [0.12, -0.2, -0.14],
          neck: [0.05, 0, -0.3],
          shR: [-1.45, 0, -0.55],
          shL: [-1.45, 0, 0.55],
          elR: [-0.35, 0, 0],
          elL: [-0.35, 0, 0],
          wrR: [-0.6, 0, 0],
          wrL: [-0.6, 0, 0],
          lift: 0.14,
        },
        'out',
      ),
    ],
  },
  // теневой шаг: шаг назад с броском маски, затем рывок вперёд
  nFeint: {
    halo: 'hand',
    keys: [
      K(
        0.8,
        {
          root: [0.15, -0.5, 0],
          chest: [-0.15, 0.6, 0],
          neck: [0, -0.4, 0],
          shR: [0.9, 0, -0.4],
          elR: [-1.8, 0, 0],
          shL: [-1.2, 0, 0.5],
          elL: [-0.4, 0, 0],
          hipL: [-0.3, 0, 0],
          knL: [0.7, 0, 0],
          lift: -0.08,
        },
        'out',
      ),
      K(
        1.2,
        {
          root: [0.95, 0, 0],
          chest: [0.35, -0.4, 0],
          neck: [-0.3, 0.3, 0],
          shR: [-2.2, 0, -0.3],
          elR: [-0.15, 0, 0],
          shL: [0.7, 0, 0.8],
          elL: [-0.6, 0, 0],
          hipR: [0.5, 0, 0],
          knR: [0.4, 0, 0],
          hipL: [-0.8, 0, 0],
          knL: [1.4, 0, 0],
          fwd: 0.16,
          lift: 0.18,
        },
        'pop',
      ),
    ],
  },
  // маскарад: реверанс с разлётом плаща
  nMasq: {
    halo: 'wide',
    keys: [
      K(
        0.7,
        {
          chest: [0.55, 0, 0],
          neck: [0.45, 0, 0],
          shR: [0.35, 0, -0.9],
          shL: [-0.9, 0, -0.55],
          elL: [-1.9, 0, 0],
          hipL: [0.6, 0, 0],
          knL: [1.3, 0, 0],
          knR: [0.45, 0, 0],
          lift: -0.2,
        },
        'io',
      ),
      K(
        1.25,
        {
          chest: [-0.35, 0, 0],
          neck: [-0.35, 0, 0.25],
          shR: [-0.4, 0, -2.2],
          shL: [-0.4, 0, 2.2],
          wrR: [-0.8, 0, 0],
          wrL: [-0.8, 0, 0],
          knR: [0.25, 0, 0],
          lift: 0.34,
        },
        'pop',
      ),
    ],
  },
};

// сэмпл клипа: ключи интерполируются, после последнего — мягкий возврат в базовую позу
function sample(clip, ph, base, out) {
  const keys = clip.keys;
  let prev = K(0, base),
    i = 0;
  while (i < keys.length && ph > keys[i].t) {
    prev = { ...keys[i], p: full(base, keys[i].p) };
    i++;
  }
  let next = keys[i],
    np;
  if (next) np = full(base, next.p);
  else {
    next = K(2, base, 'io');
    np = base;
    if (ph < 1.62) {
      copy(out, prev.p);
      return;
    }
    prev = { ...prev, t: 1.62 };
  }
  const k = EASE[next.e](clamp01((ph - prev.t) / max(0.001, next.t - prev.t)));
  copy(out, prev.p);
  mix(out, np, k);
}
const full = (base, p) => {
  const o = zero();
  copy(o, base);
  for (const c in p) {
    if (c === 'lift' || c === 'fwd') o[c] = p[c];
    else o[c] = p[c].slice();
  }
  return o;
};
const copy = (a, b) => {
  for (const c in b) {
    if (c === 'lift' || c === 'fwd') a[c] = b[c];
    else {
      a[c][0] = b[c][0];
      a[c][1] = b[c][1];
      a[c][2] = b[c][2];
    }
  }
};

const HIP = 0.62,
  N_HALO = 5,
  N_MOTE = 16,
  N_SHED = 26;
const MOOD_FACE = ['calm', 'joy', 'fury', 'dream'];
const pivot = (parent, x, y, z, o) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (o) g.add(o);
  parent.add(g);
  return g;
};

export class NimbaRig {
  constructor(id) {
    const b = bakedParts(),
      M = (this.mats = makeMats());
    this.id = id;
    this.nim = true;
    this.spec = { aura: 'nimba', kind: 'float', s: 1 };
    this.scale = 1;
    // Высота урезана сегментами рига (HIP/шея/колено), а не масштабом: ширина с фронта как у остальных героев.
    // Сама фигурка при этом ниже, но парит над землёй — макушка выходит примерно на рост Инеи.
    this.root = new THREE.Group();
    this.root.scale.setScalar(this.scale);
    this.root.position.y = 0.2;
    this.flip = pivot(this.root, 0, HIP, 0); // общий наклон тела вокруг таза
    const J = (this.joint = {});
    J.pelvis = pivot(this.flip, 0, 0, 0, inst(b.pelvis, M));
    J.chest = pivot(J.pelvis, 0, 0.12, 0, inst(b.chest, M));
    J.neck = pivot(J.chest, 0, 0.3, 0.01, inst(b.head, M));
    for (const [n, s, i] of [
      ['R', -1, 0],
      ['L', 1, 1],
    ]) {
      // крен кисти-плеча считается от опущенного положения
      J['sh' + n] = pivot(J.chest, s * 0.245, 0.24, 0, inst(b.arm[s === 1 ? 0 : 1], M));
      J['el' + n] = pivot(J['sh' + n], 0, -0.26, 0, inst(b.fore, M));
      J['wr' + n] = pivot(J['el' + n], 0, -0.24, 0, inst(b.hand[i === 0 ? 1 : 0], M));
      J['hip' + n] = pivot(this.flip, s * 0.09, -0.06, 0, inst(b.thigh, M));
      J['kn' + n] = pivot(J['hip' + n], 0, -0.26, 0, inst(b.shin, M));
    }
    this.body = J.pelvis;
    this.head = J.neck;
    this.handR = pivot(J.wrR, 0, -0.08, 0);
    this.handL = pivot(J.wrL, 0, -0.08, 0);
    // лицо
    this.faceG = pivot(J.neck, 0, 0.235, 0);
    this.faces = {};
    for (const [k, v] of Object.entries(b.faces)) {
      const g = inst(v, M, false);
      g.visible = k === 'calm';
      this.faceG.add(g);
      this.faces[k] = g;
    }
    this.faceKey = 'calm';
    // полы плаща: 6 панелей вокруг талии с разрезом спереди
    this.panels = [0.5, 1.45, 2.6, -2.6, -1.45, -0.5].map((a, i) => {
      const yaw = pivot(J.pelvis, sin(a) * 0.15, -0.01, cos(a) * 0.13);
      yaw.rotation.y = a;
      return { g: pivot(yaw, 0, 0, 0, inst(b.panels[i], M)), a, v: 0, x: 0.2 };
    });
    // хвосты шарфа
    this.tails = [
      [-0.09, 0.02],
      [0.09, -0.02],
    ].map(([x], i) => {
      const at = pivot(J.chest, x, 0.3, -0.19),
        s1 = pivot(at, 0, 0, 0, inst(b.tail, M)),
        s2 = pivot(s1, 0, -0.17, 0, inst(b.tail2, M));
      return { s1, s2, x: 0.4, v: 0, ph: i * 1.7, roll: i ? 0.22 : -0.22 };
    });
    // ореол: независимые сегменты
    this.halo = Array.from({ length: N_HALO }, () => {
      const g = inst(b.halo, M, false);
      this.root.add(g);
      return { g, p: new THREE.Vector3(0, 2.2, 0), s: 1, yaw: 0 };
    });
    // пиксельная пыль и «россыпь» при гибели
    const glow = new THREE.MeshBasicMaterial({ color: '#b978ff', transparent: true, opacity: 0.92 });
    this.moteMat = glow;
    this.extra = [glow];
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.motes = new THREE.InstancedMesh(cube, glow, N_MOTE + N_SHED);
    this.motes.frustumCulled = false;
    this.root.add(this.motes);
    this.cubeGeo = cube;
    this.pose0 = zero();
    this.cur = zero();
    this.vel = zero();
    this.tgt = zero();
    this.t = Math.random() * 9;
    this.run = 0;
    this.ph = 0;
    this.deadT = 0;
    this.hurt = 0;
    this.airT = 0;
    this.land = 0;
    this.lastFace = null;
    this.turn = 0;
    this.blink = 2;
    this.sq = 0;
    this.sqv = 0;
    this.clipK = 0;
    this.haloSpin = 0;
    this.tmp = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.sc = new THREE.Vector3();
    this.e = new THREE.Euler();
  }

  // базовые слои: покой, ходьба-дрейф, скольжение, воздух, падение и т.д.
  locomotion(st, P) {
    const t = this.t,
      run = this.run,
      sp = st.speed || 0;
    const walk = clamp01((sp - 0.35) / 0.8) * (1 - clamp01((sp - 3.2) / 1.2)),
      glide = clamp01((sp - 3.2) / 1.2),
      idle = 1 - max(walk, glide);
    const br = sin(t * 1.7),
      w = sin(this.ph),
      c = cos(this.ph);
    // покой: парит, одна нога чуть подогнута, руки отведены
    P.lift = 0.13 + sin(t * 1.55) * 0.055;
    P.chest = [br * 0.025, 0, sin(t * 0.7) * 0.02];
    P.neck = [sin(t * 0.55) * 0.05, sin(t * 0.37) * 0.2 * idle, 0.06 * sin(t * 0.41)];
    P.shR = [0.05 + br * 0.05, 0, -0.42 - br * 0.05];
    P.shL = [0.05 - br * 0.05, 0, 0.42 + br * 0.05];
    P.elR = [-0.45 - br * 0.06, 0, 0];
    P.elL = [-0.3 + br * 0.06, 0, 0];
    P.wrR = [sin(t * 1.3) * 0.15, 0, 0];
    P.wrL = [sin(t * 1.3 + 2) * 0.15, 0, 0];
    P.hipR = [-0.04, 0, -0.05];
    P.hipL = [-0.28 + br * 0.04, 0, 0.05];
    P.knR = [0.14, 0, 0];
    P.knL = [0.62 - br * 0.06, 0, 0];
    // каждые ~7 с разглядывает пиксель на ладони
    const fid = clamp01(sin(t * 0.9) * 3 - 2) * idle;
    if (fid > 0) {
      mix(P, { shR: [-1.15, 0, -0.1], elR: [-1.35, 0, 0], wrR: [-0.9, 0, 0], neck: [0.3, -0.28, 0.12] }, fid);
    }
    if (walk > 0)
      mix(
        P,
        {
          // неспешный «шаг по воздуху»
          lift: 0.09 + abs(c) * 0.05,
          chest: [0.12, w * 0.14, 0],
          neck: [-0.04, -w * 0.1, 0],
          shR: [w * 0.55, 0, -0.3],
          shL: [-w * 0.55, 0, 0.3],
          elR: [-0.35 - max(0, -w) * 0.4, 0, 0],
          elL: [-0.35 - max(0, w) * 0.4, 0, 0],
          hipR: [-w * 0.55 - 0.1, 0, -0.03],
          hipL: [w * 0.55 - 0.1, 0, 0.03],
          knR: [0.2 + max(0, c) * 0.9, 0, 0],
          knL: [0.2 + max(0, -c) * 0.9, 0, 0],
        },
        walk,
      );
    if (glide > 0)
      mix(
        P,
        {
          // быстрый полёт: корпус вперёд, руки и ноги шлейфом, ноги не «шагают»
          root: [0.5, 0, 0],
          lift: 0.2 + sin(t * 9) * 0.02,
          chest: [0.05, sin(t * 4) * 0.05, 0],
          neck: [-0.42, 0, 0],
          shR: [0.85 + sin(t * 8) * 0.08, 0, -0.55],
          shL: [0.85 - sin(t * 8) * 0.08, 0, 0.55],
          elR: [-0.25, 0, 0],
          elL: [-0.25, 0, 0],
          wrR: [-0.4, 0, 0],
          wrL: [-0.4, 0, 0],
          hipR: [0.15 + sin(t * 7) * 0.09, 0, -0.02],
          hipL: [0.5 - sin(t * 7) * 0.09, 0, 0.02],
          knR: [0.55, 0, 0],
          knL: [0.95, 0, 0],
        },
        glide,
      );
    P.root[2] -= this.turn * 0.035 * run;
  }
  states(st, P, dt) {
    const t = this.t;
    if (st.air) {
      // прыжок: группировка → раскрытие
      this.airT += dt;
      const k = clamp01(this.airT / 0.28);
      mix(
        P,
        k < 0.55
          ? {
              hipR: [-1.45, 0, 0],
              hipL: [-1.1, 0, 0],
              knR: [2.1, 0, 0],
              knL: [1.9, 0, 0],
              shR: [-0.4, 0, -0.5],
              shL: [-0.4, 0, 0.5],
              elR: [-1.5, 0, 0],
              elL: [-1.5, 0, 0],
              chest: [0.3, 0, 0],
              lift: 0,
            }
          : {
              hipR: [-0.55, 0, -0.1],
              hipL: [0.45, 0, 0.1],
              knR: [0.9, 0, 0],
              knL: [1.25, 0, 0],
              shR: [-0.35, 0, -1.6],
              shL: [-0.35, 0, 1.6],
              elR: [-0.3, 0, 0],
              elL: [-0.3, 0, 0],
              chest: [-0.18, 0, 0],
              neck: [-0.1, 0, 0],
              lift: 0.08,
            },
        1,
      );
    } else this.airT = 0;
    if (st.dash)
      mix(
        P,
        {
          root: [0.8, 0, 0],
          neck: [-0.65, 0, 0],
          shR: [1.1, 0, -0.3],
          shL: [1.1, 0, 0.3],
          elR: [-0.1, 0, 0],
          elL: [-0.1, 0, 0],
          hipR: [0.3, 0, 0],
          hipL: [0.6, 0, 0],
          knR: [0.3, 0, 0],
          knL: [0.8, 0, 0],
          lift: 0.16,
        },
        1,
      );
    if (st.stun && !st.sleep)
      mix(
        P,
        {
          chest: [0.3, sin(t * 3) * 0.2, sin(t * 4) * 0.14],
          neck: [0.35, sin(t * 5) * 0.3, sin(t * 6.5) * 0.28],
          shR: [0.1, 0, -0.12],
          shL: [0.1, 0, 0.12],
          elR: [-0.1, 0, 0],
          elL: [-0.1, 0, 0],
          knR: [0.4, 0, 0],
          knL: [0.5, 0, 0],
          lift: 0.02,
        },
        1,
      );
    if (st.sleep)
      mix(
        P,
        {
          root: [0, 0, 0.16],
          chest: [0.3, 0, 0],
          neck: [0.5, 0, 0.25 + sin(t * 1.4) * 0.05],
          shR: [-0.15, 0, -0.06],
          shL: [-0.15, 0, 0.06],
          elR: [-0.25, 0, 0],
          elL: [-0.25, 0, 0],
          hipR: [-0.35, 0, 0],
          hipL: [-0.55, 0, 0],
          knR: [0.8, 0, 0],
          knL: [1.1, 0, 0],
          lift: 0.06 + sin(t * 1.4) * 0.03,
        },
        1,
      );
    if (st.lift)
      mix(
        P,
        {
          root: [sin(t * 3) * 0.3, (t * 3) % TAU, 0.5],
          shR: [-1.6, 0, -1.4],
          shL: [-0.4, 0, 1.7],
          knR: [1.2, 0, 0],
          knL: [0.4, 0, 0],
          lift: 0.1,
        },
        1,
      );
    if (st.fall)
      mix(
        P,
        {
          root: [-0.95, 0, sin(t * 6) * 0.25],
          neck: [0.45, 0, 0],
          shR: [-1.9 + sin(t * 17) * 0.6, 0, -0.7],
          shL: [-1.9 - sin(t * 17 + 1) * 0.6, 0, 0.7],
          elR: [-0.4, 0, 0],
          elL: [-0.4, 0, 0],
          hipR: [-1 + sin(t * 13) * 0.5, 0, -0.15],
          hipL: [-0.6 - sin(t * 13) * 0.5, 0, 0.15],
          knR: [1, 0, 0],
          knL: [0.7, 0, 0],
          lift: 0,
        },
        1,
      );
    if (st.win) {
      // пируэт с поклоном
      const c = t % 3.2,
        spin = EASE.io(clamp01(c / 1.1)),
        bow = clamp01(sin(clamp01((c - 1.5) / 1.4) * PI) * 1.6);
      mix(
        P,
        {
          root: [0, spin * TAU, 0],
          lift: 0.2 + sin(clamp01(c / 1.1) * PI) * 0.45,
          shR: [-0.3, 0, -2],
          shL: [-0.3, 0, 2],
          elR: [-0.4, 0, 0],
          elL: [-0.4, 0, 0],
          knL: [1.4, 0, 0],
          hipL: [-0.6, 0, 0],
          neck: [-0.15, 0, 0.25],
        },
        1,
      );
      if (bow > 0)
        mix(P, { chest: [0.55, 0, 0], neck: [0.2, 0, 0], shR: [-0.9, 0, 0.55], shL: [0.5, 0, 1.2], elR: [-1.7, 0, 0], lift: 0.08 }, bow);
    }
    if (st.dead)
      mix(
        P,
        {
          root: [-0.25, 0, 0],
          chest: [-0.3, 0, 0],
          neck: [-0.45, 0, 0],
          shR: [-0.2, 0, -0.9],
          shL: [-0.2, 0, 0.9],
          hipR: [0.1, 0, -0.1],
          hipL: [0.3, 0, 0.1],
          knR: [0.4, 0, 0],
          knL: [0.7, 0, 0],
          lift: 0.25 + min(1, this.deadT) * 0.5,
        },
        1,
      );
  }

  pose(dt, st = {}) {
    if (st.frozen) return;
    this.t += dt;
    const t = this.t,
      sp = st.speed || 0;
    this.run += ((sp > 0.4 ? 1 : 0) - this.run) * min(1, dt * 7);
    this.ph += dt * (4.6 + min(sp, 4) * 1.15);
    const face = st.face ?? 0;
    if (this.lastFace != null && dt > 0) {
      let d = face - this.lastFace;
      d = Math.atan2(sin(d), cos(d));
      this.turn += (max(-9, min(9, d / dt)) - this.turn) * min(1, dt * 6);
    }
    this.lastFace = face;
    const P = this.tgt;
    copy(P, this.pose0);
    this.locomotion(st, P);
    // клип действия
    const a = st.act,
      clip = a && CLIPS[a.n];
    let ph = 0,
      stiff = 190;
    if (clip && !st.dead) {
      ph = a.t < a.w ? a.t / max(0.001, a.w) : 1 + clamp01((a.t - a.w) / max(0.01, a.d - a.w));
      const out = (this.clipOut ??= zero());
      sample(clip, ph, P, out);
      copy(P, out);
      stiff = 620;
    }
    this.states(st, P, dt);
    if (st.hurt && !this.wasHurt) {
      this.hurt = 1;
      this.sqv -= 1.2;
      this.vel.chest[0] -= 7;
      this.vel.neck[0] -= 5;
      this.vel.shR[2] -= 6;
      this.vel.shL[2] += 6;
    }
    this.wasHurt = !!st.hurt;
    this.hurt = max(0, this.hurt - dt * 4);
    if (st.dead) this.deadT += dt;
    else this.deadT = 0;
    // пружины: каждый канал догоняет цель с инерцией
    const damp = 2 * Math.sqrt(stiff) * 0.78,
      steps = Math.ceil(min(dt, 0.1) / 0.012) || 1,
      h = min(dt, 0.1) / steps,
      C = this.cur,
      V = this.vel;
    for (let s = 0; s < steps; s++)
      for (const c in P) {
        if (c === 'lift' || c === 'fwd') {
          V[c] += ((P[c] - C[c]) * stiff - V[c] * damp) * h;
          C[c] += V[c] * h;
          continue;
        }
        for (let i = 0; i < 3; i++) {
          if (c === 'root' && i === 1) {
            C[c][1] = P[c][1];
            continue;
          } // обороты без пружины
          V[c][i] += ((P[c][i] - C[c][i]) * stiff - V[c][i] * damp) * h;
          C[c][i] += V[c][i] * h;
        }
      }
    // squash & stretch
    if (this.wasAir && !st.air) {
      this.sqv -= 2.4;
      this.vel.lift -= 1.8;
    }
    this.wasAir = !!st.air;
    const d2 = min(dt, 0.033);
    this.sqv += (-this.sq * 240 - this.sqv * 16) * d2;
    this.sq += this.sqv * d2;
    this.apply(st, dt, clip, ph);
  }

  apply(st, dt, clip, ph) {
    const C = this.cur,
      t = this.t,
      J = this.joint,
      sq = max(-0.2, min(0.2, this.sq)),
      sc = this.scale;
    this.root.rotation.set(0, st.face ?? 0, 0);
    this.root.scale.set(sc * (1 - sq * 0.5), sc * (1 + sq), sc * (1 - sq * 0.5));
    this.flip.position.set(0, HIP + C.lift, C.fwd);
    this.flip.rotation.set(C.root[0], C.root[1], C.root[2], 'YXZ');
    for (const c of CH) if (c !== 'root') J[c].rotation.set(C[c][0], C[c][1], C[c][2]);
    // полы плаща: разлетаются на скорости, кружении и в прыжке
    const sp = st.speed || 0,
      flare =
        (st.air ? 0.55 : 0) +
        (st.fall ? 1.3 : 0) +
        (st.win ? 0.6 : 0) +
        (clip && ph > 1 && ph < 1.6 ? 0.35 : 0) +
        min(0.45, abs(this.turn) * 0.07),
      d = min(dt, 0.033);
    for (const p of this.panels) {
      const back = -cos(p.a),
        want =
          0.1 +
          flare +
          min(1, sp / 5.3) * max(0, back) * 0.85 +
          (back < 0 ? -legLead(p, J) : 0) +
          sin(t * 2.2 + p.a * 2) * 0.035 -
          C.root[0] * max(0, -back) * 0.5;
      p.v += ((want - p.x) * 60 - p.v * 7) * d;
      p.x += p.v * d;
      p.g.rotation.x = -p.x;
    }
    for (const s of this.tails) {
      const want = 0.3 + min(1.1, sp * 0.2) + flare * 0.9 - C.root[0] * 0.6 - C.chest[0] * 0.5;
      s.v += ((want - s.x) * 38 - s.v * 4.5) * d;
      s.x += s.v * d;
      s.s1.rotation.set(s.x + sin(t * 3 + s.ph) * 0.07, 0, s.roll + sin(t * 2 + s.ph) * 0.08 - this.turn * 0.04);
      s.s2.rotation.set(sin(t * (3 + sp) - 1.2 + s.ph) * (0.18 + min(0.2, sp * 0.04)), 0, 0);
    }
    this.face(st, dt, clip);
    this.haloStep(st, dt, clip, ph);
    this.cubes(st, dt, clip, ph);
  }

  face(st, dt, clip) {
    let k = MOOD_FACE[st.mood || 0];
    if (st.emote) k = st.emote;
    else if (st.dead) k = 'dead';
    else if (st.sleep) k = 'dream';
    else if (st.fall || st.stun || st.lift || this.hurt > 0.2) k = 'alert';
    else if (st.win) k = 'joy';
    else if (clip && st.mood == null) k = 'calm';
    if (k !== this.faceKey) {
      this.faces[this.faceKey].visible = false;
      this.faces[k].visible = true;
      this.faceKey = k;
      this.pop = 1;
    }
    this.blink -= dt;
    if (this.blink < -0.11) this.blink = 1.8 + Math.random() * 3.4;
    this.pop = max(0, (this.pop || 0) - dt * 6);
    const shut = this.blink < 0 && (k === 'calm' || k === 'fury');
    this.faceG.scale.set(1 + this.pop * 0.25, shut ? 0.12 : 1 + this.pop * 0.25, 1);
    this.faceG.position.y = 0.235;
    if (st.speed > 3.2) this.faces[k].position.x = 0;
    else this.faces[k].position.x = sin(this.t * 0.37) * 0.012;
  }

  // ореол: у каждого режима своя геометрия; сегменты догоняют точки с задержкой
  haloStep(st, dt, clip, ph) {
    const t = this.t,
      C = this.cur,
      count = st.halo ?? N_HALO;
    const mode = st.dead ? 'scatter' : st.fall ? 'trail' : st.stun && !st.sleep ? 'askew' : clip ? clip.halo : st.win ? 'spin' : 'crown';
    const active = clip && ph > 0.1 && ph < 1.7;
    this.haloSpin += dt * ({ wide: 5, spin: 11, sky: 4 + (ph || 0) * 4, hand: 8, askew: 2.5 }[mode] ?? 0.8 + (st.speed > 3 ? 1.6 : 0));
    this.flip.updateMatrix();
    this.joint.pelvis.updateMatrix();
    this.joint.chest.updateMatrix();
    this.joint.neck.updateMatrix();
    const head = this.v
      .set(0, 0.27, 0)
      .applyMatrix4(this.joint.neck.matrix)
      .applyMatrix4(this.joint.chest.matrix)
      .applyMatrix4(this.joint.pelvis.matrix)
      .applyMatrix4(this.flip.matrix);
    const hx = head.x,
      hy = head.y,
      hz = head.z;
    let hand = null;
    if (mode === 'hand' && active) {
      this.root.updateWorldMatrix(true, true);
      hand = this.handR.getWorldPosition(new THREE.Vector3());
      this.root.worldToLocal(hand);
    }
    const hs = (this.hs ??= new THREE.Vector3()),
      follow = 1 - Math.exp(-dt * (mode === 'crown' ? 22 : 14));
    this.halo.forEach((s, i) => {
      const a = this.haloSpin + (i * TAU) / N_HALO;
      let x,
        y,
        z,
        size = 1,
        r = 0.37;
      if (mode === 'hand' && hand) {
        x = hand.x + sin(a) * 0.2;
        y = hand.y + cos(a) * 0.2;
        z = hand.z + 0.08;
        size = 0.7;
      } else if (mode === 'wide' && active) {
        r = 0.85;
        x = sin(a) * r;
        y = hy - 0.5 + sin(a * 2 + t * 5) * 0.12;
        z = cos(a) * r;
        size = 1.25;
      } else if (mode === 'sky' && active) {
        const up = clamp01(ph),
          down = clamp01((ph - 1) / 0.45);
        r = 0.37 + up * 0.55 - down * 0.7;
        x = sin(a) * r;
        y = hy + 0.38 + up * 0.75 - down * 1;
        z = cos(a) * r;
        size = 1 + up * 0.35;
      } else if (mode === 'spin') {
        x = hx + sin(a) * 0.52;
        y = hy + sin(a) * 0.36;
        z = hz + cos(a) * 0.52;
      } else if (mode === 'tilt' && active) {
        x = hx + sin(a) * 0.45;
        y = hy + 0.34 + sin(a) * 0.22;
        z = hz + cos(a) * 0.45;
      } else if (mode === 'trail') {
        x = hx + sin(a) * 0.2;
        y = hy + 0.5 + i * 0.14;
        z = hz - 0.1 - i * 0.06;
        size = 1 - i * 0.09;
      } else if (mode === 'askew') {
        x = hx + sin(a) * 0.42 + sin(t * 3) * 0.15;
        y = hy + 0.22 + sin(a + t * 2) * 0.2;
        z = hz + cos(a) * 0.42;
      } else if (mode === 'sink') {
        x = sin(a) * 0.6;
        y = 0.1;
        z = cos(a) * 0.6;
        size = 1.1;
      } else if (mode === 'scatter') {
        const k = min(1, this.deadT * 1.7);
        r = 0.4 + k * (0.5 + i * 0.09);
        x = sin(a) * r;
        y = max(0.07, hy + 0.34 + k * 1.1 - k * k * 2.6);
        z = cos(a) * r;
      } else {
        x = hx + sin(a) * r;
        y = hy + 0.37 + sin(t * 2.1 + i * 1.26) * 0.028;
        z = hz + cos(a) * r;
      }
      hs.set(x, y, z);
      s.p.lerp(hs, follow);
      s.g.position.copy(s.p);
      const show = i < count ? 1 : 0;
      s.s += (show * size - s.s) * min(1, dt * 14);
      s.g.scale.setScalar(max(0.001, s.s));
      s.g.visible = s.s > 0.02;
      s.g.rotation.set(
        mode === 'scatter' ? t * 2 + i : 0,
        mode === 'hand' && hand ? 0 : a,
        mode === 'hand' && hand ? -a : mode === 'spin' ? sin(a) * 0.5 : 0,
      );
    });
  }

  // пиксельные кубики: спокойно всплывают, стягиваются к руке при замахе, рассыпаются при гибели
  cubes(st, dt, clip, ph) {
    const t = this.t,
      m = this.tmp,
      q = this.q,
      e = this.e,
      v = this.v,
      sc = this.sc;
    let hand = null;
    if (clip && ph < 1.5) {
      this.root.updateWorldMatrix(true, true);
      hand = this.handV ??= new THREE.Vector3();
      this.handR.getWorldPosition(hand);
      this.root.worldToLocal(hand);
    }
    const k = hand ? clamp01(ph < 1 ? ph : 1 - (ph - 1) * 2) : 0;
    this.clipK += (k - this.clipK) * min(1, dt * 14);
    for (let i = 0; i < N_MOTE; i++) {
      const life = (t * (0.16 + (i % 5) * 0.028) + i * 0.137) % 1,
        a = i * 2.4 + t * (0.25 + (i % 3) * 0.1),
        r = 0.42 + (i % 4) * 0.11;
      let x = sin(a) * r,
        y = 0.2 + life * 1.75,
        z = cos(a) * r - min(0.9, (st.speed || 0) * 0.1) * life,
        s = sin(life * PI) * (0.03 + (i % 3) * 0.017);
      if (hand && this.clipK > 0.01) {
        const c = this.clipK * (i % 2 ? 1 : 0.75),
          aa = t * 9 + i,
          rr = 0.1 + (i % 4) * 0.055;
        x += (hand.x + sin(aa) * rr - x) * c;
        y += (hand.y + cos(aa * 1.3) * rr - y) * c;
        z += (hand.z + cos(aa) * rr - z) * c;
        s += c * 0.014;
      }
      if (st.dead) s *= 1 - clamp01(this.deadT * 2);
      e.set(t * 0.7 + i, t * 0.5 + i * 2, 0);
      q.setFromEuler(e);
      m.compose(v.set(x, y, z), q, sc.setScalar(max(0.0001, s)));
      this.motes.setMatrixAt(i, m);
    }
    const dk = st.dead ? this.deadT : 0;
    for (let i = 0; i < N_SHED; i++) {
      let s = 0.0001,
        x = 0,
        y = 0,
        z = 0;
      if (dk > 0) {
        const a = i * 2.39996,
          sp = 0.35 + (i % 5) * 0.22,
          y0 = 0.4 + (i / N_SHED) * 1.4,
          u = max(0, dk - (1 - i / N_SHED) * 0.25);
        x = sin(a) * sp * u * 1.5;
        z = cos(a) * sp * u * 1.5;
        y = max(0.05, y0 + u * (1 + (i % 3)) - u * u * 3.4);
        s = u > 0 ? max(0, 0.13 - u * 0.06) : 0;
      }
      e.set(t * 3 + i, t * 2 + i, 0);
      q.setFromEuler(e);
      m.compose(v.set(x, y, z), q, sc.setScalar(max(0.0001, s)));
      this.motes.setMatrixAt(N_MOTE + i, m);
    }
    this.motes.instanceMatrix.needsUpdate = true;
    // тело растворяется в кубики
    const gone = st.dead ? clamp01((this.deadT - 0.15) * 1.6) : 0;
    this.flip.scale.x = this.flip.scale.z = 1 - gone * 0.92;
    if (st.dead) this.flip.scale.y = 1 - gone * 0.92;
  }

  tint(color, k) {
    this.mats.toon.emissive.set(color);
    this.mats.toon.emissiveIntensity = k;
  }
  fade(a) {
    for (const m of [this.mats.toon, this.mats.glow, this.mats.line, this.moteMat]) {
      const tr = a < 1;
      if (m.transparent !== tr && m !== this.moteMat) {
        m.transparent = tr;
        m.needsUpdate = true;
      }
      m.opacity = m === this.moteMat ? a * 0.92 : a;
    }
    this.root.visible = a > 0.01;
  }
  dispose() {
    for (const m of [...Object.values(this.mats), this.moteMat]) m.dispose();
    this.cubeGeo.dispose();
    this.motes.dispose();
    this.root.removeFromParent();
  }
}
// передние полы приподнимаются, когда нога под ними уходит вперёд
function legLead(p, J) {
  return Math.min(0, (sin(p.a) < 0 ? J.hipR : J.hipL).rotation.x) * 0.7;
}
