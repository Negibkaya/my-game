// Весь звук синтезируется на лету через WebAudio.
let ctx, out, nb;
export const audio = { on: true, mute: false, x: 0, z: 0 };
let volume = 0.7;
export function setVolume(v) {
  volume = Math.max(0, Math.min(1, v));
  if (out) out.gain.value = volume * 0.72;
}
export function wake() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const c = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = volume * 0.72;
    out.connect(c);
    c.connect(ctx.destination);
    nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
}
function env(v, a, d, t) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  g.connect(out);
  return g;
}
function tone(f, d, type = 'sine', v = 0.2, to = f, dl = 0) {
  const t = ctx.currentTime + dl,
    o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  o.connect(env(v, 0.004, d, t));
  o.start(t);
  o.stop(t + d + 0.05);
}
function noise(d, f, v = 0.2, type = 'lowpass', to = f, q = 1, dl = 0) {
  const t = ctx.currentTime + dl,
    s = ctx.createBufferSource();
  s.buffer = nb;
  s.loop = true;
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d);
  s.connect(b);
  b.connect(env(v, 0.004, d, t));
  s.start(t, Math.random() * 0.5);
  s.stop(t + d + 0.05);
}
const S = {
  hit: v => {
    noise(0.09, 1800, 0.3 * v, 'bandpass', 500);
    tone(190, 0.1, 'triangle', 0.3 * v, 70);
  },
  swing: v => noise(0.16, 700, 0.28 * v, 'bandpass', 2200, 1.4),
  shot: v => tone(620, 0.1, 'square', 0.08 * v, 220),
  cast: v => {
    tone(330, 0.2, 'triangle', 0.16 * v, 720);
  },
  zap: v => {
    tone(1400, 0.12, 'sawtooth', 0.1 * v, 180);
    noise(0.12, 4200, 0.14 * v, 'highpass');
  },
  thunder: v => {
    noise(0.6, 2600, 0.5 * v, 'lowpass', 90);
    tone(90, 0.4, 'sine', 0.4 * v, 38);
  },
  ice: v => {
    tone(1500, 0.22, 'sine', 0.1 * v, 2500);
    tone(2100, 0.3, 'triangle', 0.07 * v, 1300, 0.04);
    noise(0.14, 6000, 0.1 * v, 'highpass');
  },
  fire: v => noise(0.35, 500, 0.34 * v, 'lowpass', 1500),
  boom: v => {
    noise(0.5, 1500, 0.5 * v, 'lowpass', 70);
    tone(120, 0.4, 'sine', 0.5 * v, 32);
  },
  rock: v => {
    noise(0.45, 420, 0.55 * v, 'lowpass', 90);
    tone(74, 0.35, 'triangle', 0.4 * v, 36);
  },
  crumble: v => {
    noise(0.7, 260, 0.32 * v, 'lowpass', 60);
  },
  gun: v => {
    noise(0.14, 2400, 0.4 * v, 'lowpass', 300);
    tone(150, 0.1, 'square', 0.16 * v, 50);
  },
  rocket: v => noise(0.4, 900, 0.22 * v, 'bandpass', 2600),
  throw: v => noise(0.18, 500, 0.2 * v, 'bandpass', 1400),
  chain: v => {
    for (let i = 0; i < 5; i++) tone(1200 + i * 90, 0.05, 'square', 0.05 * v, 900, i * 0.035);
    noise(0.2, 900, 0.2 * v, 'bandpass', 1900);
  },
  slurp: v => {
    tone(170, 0.2, 'sine', 0.3 * v, 520);
  },
  blade: v => {
    noise(0.14, 5200, 0.16 * v, 'bandpass', 8200, 3);
    tone(2300, 0.1, 'triangle', 0.05 * v, 3100);
  },
  bow: v => {
    tone(260, 0.12, 'triangle', 0.2 * v, 110);
    noise(0.18, 2800, 0.15 * v, 'bandpass', 900);
  },
  wind: v => noise(0.45, 480, 0.4 * v, 'bandpass', 1700, 1.6),
  time: v => {
    tone(880, 0.4, 'sine', 0.14 * v, 440);
    tone(1320, 0.4, 'sine', 0.08 * v, 660, 0.06);
  },
  tick: v => {
    tone(1700, 0.03, 'square', 0.09 * v);
    tone(1150, 0.03, 'square', 0.09 * v, 1150, 0.07);
  },
  void: v => {
    tone(110, 0.45, 'sawtooth', 0.13 * v, 48);
    tone(520, 0.3, 'sine', 0.1 * v, 160);
  },
  shadow: v => {
    noise(0.5, 1600, 0.2 * v, 'lowpass', 160);
    tone(300, 0.5, 'sine', 0.12 * v, 90);
  },
  bone: v => {
    for (let i = 0; i < 4; i++) tone(700 - i * 90, 0.05, 'triangle', 0.16 * v, 380, i * 0.05);
  },
  laser: v => {
    tone(1900, 0.35, 'sawtooth', 0.1 * v, 260);
    tone(950, 0.3, 'square', 0.05 * v, 130);
  },
  reflect: v => {
    tone(900, 0.25, 'triangle', 0.2 * v, 1900);
  },
  blink: v => {
    tone(420, 0.16, 'sine', 0.22 * v, 1500);
    noise(0.16, 3000, 0.1 * v, 'highpass');
  },
  dash: v => noise(0.24, 600, 0.28 * v, 'bandpass', 2400),
  jump: v => {
    tone(170, 0.22, 'sine', 0.22 * v, 420);
  },
  stun: v => {
    tone(520, 0.1, 'square', 0.07 * v, 300);
    tone(390, 0.13, 'square', 0.07 * v, 230, 0.09);
  },
  fall: v => tone(720, 0.9, 'sine', 0.22 * v, 110),
  death: v => {
    tone(300, 0.5, 'sawtooth', 0.16 * v, 60);
    noise(0.4, 900, 0.25 * v, 'lowpass', 100);
  },
  count: v => tone(440, 0.13, 'square', 0.13 * v),
  go: v => {
    tone(660, 0.4, 'square', 0.14 * v, 880);
    tone(990, 0.4, 'triangle', 0.12 * v, 1320);
  },
  ui: v => tone(520, 0.05, 'triangle', 0.13 * v, 700),
  ult: v => {
    [392, 494, 587, 784].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14 * v, f, i * 0.07));
  },
  win: v => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2 * v, f, i * 0.12)),
  lose: v => [392, 330, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16 * v, f, i * 0.16)),
  deny: v => tone(150, 0.09, 'square', 0.08 * v, 110),
};
const last = {};
export function snd(n, x, z) {
  if (!ctx || !audio.on || audio.mute || !S[n]) return;
  const t = ctx.currentTime;
  if (t - (last[n] || -1) < (n === 'crumble' ? 0.16 : 0.045)) return;
  last[n] = t;
  let v = 1;
  if (x != null) v = Math.max(0.12, 1 - Math.hypot(x - audio.x, z - audio.z) / 24);
  try {
    S[n](v);
  } catch {}
}
