// «Жизнь» фигурок: характерные жесты в покое, мимика глаз, пружинистый шаг и реакции на замах/удар.
// Только визуал — на симуляцию не влияет, поэтому Math.random здесь можно.

const PI = Math.PI,
  sin = Math.sin;

// жест: длительность и добавка к позе. k — 0..1, e — огибающая (плавный вход и выход)
const CLIPS = {
  look: { d: 1.8, f: (P, k, e) => ((P.hy += sin(k * PI * 2) * 0.85), (P.ty += sin(k * PI * 2) * 0.22)), eye: k => sin(k * PI * 2) * 0.04 },
  hop: { d: 0.9, hops: 2, f: (P, k, e) => ((P.by += Math.abs(sin(k * PI * 2)) * 0.2), (P.arz -= e * 0.5), (P.alz += e * 0.5)) },
  stretch: {
    d: 1.7,
    f: (P, k, e) => ((P.arx -= e * 2.5), (P.alx -= e * 2.5), (P.tx -= e * 0.22), (P.hx -= e * 0.3), (P.by += e * 0.05)),
    squint: 1,
  },
  flex: {
    d: 1.5,
    f: (P, k, e) => {
      P.arz -= e * 1.35;
      P.alz += e * 1.35;
      P.elr -= e * 1.9;
      P.ell -= e * 1.9;
      P.ty += sin(k * PI * 4) * 0.25 * e;
      P.tx -= e * 0.12;
    },
  },
  laugh: {
    d: 1.3,
    f: (P, k, e, t) => ((P.by += Math.abs(sin(t * 17)) * 0.055 * e), (P.hx -= e * 0.35), (P.tx -= e * 0.1), (P.arx += sin(t * 17) * 0.15 * e)),
    squint: 1,
  },
  inspect: {
    d: 2,
    f: (P, k, e) => {
      P.arx -= e * 1.35;
      P.elr -= e * 0.9;
      P.wr += sin(k * PI * 5) * 0.9 * e;
      P.hy -= e * 0.45;
      P.hx += e * 0.18;
    },
  },
  wave: { d: 1.6, f: (P, k, e, t) => ((P.alx -= e * 2.6), (P.alz += e * (0.5 + sin(t * 13) * 0.35)), (P.hz += e * 0.16)), squint: 1 },
  shake: { d: 0.9, f: (P, k, e, t) => ((P.ty += sin(t * 30) * 0.22 * e), (P.hz += sin(t * 30 - 1) * 0.2 * e)), squint: 1 },
  twirl: { d: 0.85, f: (P, k, e) => ((P.spin += k * k * (3 - 2 * k) * PI * 2), (P.arz -= e * 1.2), (P.alz += e * 1.2), (P.by += e * 0.18)) },
  nod: { d: 1.2, f: (P, k, e) => ((P.hx += Math.max(0, sin(k * PI * 4)) * 0.32), (P.arx -= e * 0.35), (P.elr -= e * 0.8)) },
  float: { d: 2.4, f: (P, k, e) => ((P.by += e * 0.22), (P.arz -= e * 0.7), (P.alz += e * 0.7), (P.lrx -= e * 0.25), (P.llx += e * 0.15), (P.hx -= e * 0.15)), squint: 1 },
};

// характер героя: какие жесты он делает и как двигается
const HERO = {
  volta: { clips: ['float', 'look', 'inspect', 'twirl'], hover: 0.035 },
  bazalt: { clips: ['flex', 'shake', 'look', 'stretch'], stomp: 1.6 },
  kvaks: { clips: ['laugh', 'hop', 'look', 'inspect'], bounce: 1.4 },
  ineya: { clips: ['float', 'twirl', 'wave', 'look'], hover: 0.03 },
  kitsu: { clips: ['hop', 'flex', 'shake', 'twirl', 'wave'], bounce: 1.3, fast: 1 },
  babah: { clips: ['laugh', 'inspect', 'hop', 'shake'], bounce: 1.5 },
  noks: { clips: ['look', 'inspect', 'twirl', 'nod'], fast: 1 },
  silfa: { clips: ['inspect', 'look', 'stretch', 'hop'], bounce: 1.15 },
  icarus: { clips: ['stretch', 'flex', 'look', 'float'], hover: 0.025 },
  eon: { clips: ['inspect', 'nod', 'look', 'twirl'] },
  mortis: { clips: ['laugh', 'inspect', 'nod', 'shake'], stomp: 1.2 },
  klats: { clips: ['shake', 'look', 'hop', 'nod'], fast: 1 },
  oro: { clips: ['float', 'nod', 'look', 'stretch'] },
  nerea: { clips: ['float', 'twirl', 'wave', 'look'], hover: 0.03 },
  atlant: { clips: ['flex', 'stretch', 'look', 'shake'], stomp: 1.7 },
  rys: { clips: ['look', 'inspect', 'stretch', 'hop'], fast: 1, bounce: 1.2 },
  kar: { clips: ['shake', 'look', 'twirl', 'laugh'], fast: 1 },
  muho: { clips: ['laugh', 'hop', 'inspect', 'nod'], bounce: 1.4 },
};

export class Life {
  constructor(id) {
    this.p = HERO[id] || { clips: ['look', 'stretch'] };
    this.next = 1 + Math.random() * 3;
    this.clip = null;
    this.t = 0;
    this.eyeX = 0;
    this.squint = 0;
    this.stepSign = 0;
    this.act = null;
    this.hit = false;
  }
  update(rig, P, st, dt) {
    const p = this.p,
      t = rig.t,
      run = rig.run;
    const calm = run < 0.15 && !st.act && !st.stun && !st.fall && !st.dead && !st.air && !st.win && !st.dash && !st.lift;
    this.eyeX = 0;
    this.squint = 0;
    if (p.hover && !st.dead) P.by += sin(t * 2.3) * p.hover + p.hover;
    // пружинистый шаг: приземление на каждую ногу чуть плющит фигурку
    if (run > 0.5 && !st.air) {
      const s = Math.sign(sin(rig.ph));
      if (s !== this.stepSign) rig.sqv -= 0.55 * (p.stomp || 1);
      this.stepSign = s;
      P.by += Math.abs(sin(rig.ph)) * 0.03 * ((p.bounce || 1) - 0.5);
      P.hz += sin(rig.ph) * 0.07;
    }
    // замах — присел, удар — вытянулся
    if (st.act && st.act !== this.act && st.act.t < st.act.w) {
      this.act = st.act;
      this.hit = false;
      rig.sqv -= 0.9;
    }
    if (st.act && !this.hit && st.act.t >= st.act.w) {
      this.hit = true;
      rig.sqv += 1.5;
    }
    if (!calm) {
      this.clip = null;
      this.next = Math.max(this.next, 1.2);
      return;
    }
    if (!this.clip) {
      this.next -= dt;
      if (this.next > 0) return;
      let name = p.clips[(Math.random() * p.clips.length) | 0];
      if (name === this.last) name = p.clips[(p.clips.indexOf(name) + 1) % p.clips.length];
      this.last = name;
      this.clip = CLIPS[name];
      this.t = 0;
      if (this.clip.hops) rig.sqv += 2;
    }
    const c = this.clip;
    this.t += dt * (p.fast ? 1.2 : 1);
    const k = Math.min(1, this.t / c.d),
      e = Math.min(1, sin(k * PI) * 1.6);
    c.f(P, k, e, t);
    this.eyeX = c.eye ? c.eye(k) : 0;
    this.squint = c.squint && e > 0.5 ? 1 : 0;
    if (k >= 1) {
      this.clip = null;
      this.next = (p.fast ? 1.6 : 2.4) + Math.random() * 3;
    }
  }
  eyes(eyes, st, blink) {
    let sy = 1,
      sx = 1;
    if (st.dead) sy = 0.12;
    else if (st.fall || st.lift) sy = sx = 1.35;
    else if (st.win || this.squint) sy = 0.4;
    else if (st.stun) sy = 0.45;
    else if (blink < 0) sy = 0.12;
    else if (st.hurt) sy = 0.3;
    else if (st.act) sy = 0.72;
    eyes.scale.set(sx, sy, 1);
    eyes.position.x += (this.eyeX - eyes.position.x) * 0.3;
  }
}
