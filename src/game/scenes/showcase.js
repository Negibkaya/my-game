import { WeaponTrail } from '../../engine/fx/signature-fx.js';
import * as THREE from 'three';
import { HERO_IDS, HEROES } from '../../content/heroes/index.js';
import { Rig } from '../../engine/models/index.js';
import { ui, fx } from '../context.js';
import { skyPlane } from '../../engine/arena/sky.js';
import { scene, sun, hemi, cam, W, H } from '../render/stage.js';
import { THEMES } from '../../content/themes.js';
import { HEX } from '../../core/arena/arena.js';
import { propMesh } from '../../engine/models/props.js';
import { S } from '../config/settings.js';
import { getState } from '../../services/store/ui-store.js';
import { aura } from '../../engine/view/hero-aura.js';
import { SKINS, skinKey } from '../../content/skins.js';

const stars = u => u.hero === 'babah' && u.skin === 'stars';

// ---------- портреты: рендер каждой модели в маленький кадр
export function portraits() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  r.setSize(180, 180);
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(24, 1, 0.1, 30),
    l = new THREE.DirectionalLight('#fff', 2.3);
  l.position.set(2, 3, 4);
  s.add(l, new THREE.HemisphereLight('#fff', '#9a8ab0', 1.7));
  // базовые портреты плюс по одному на каждый скин (ключ `герой@скин`)
  const list = HERO_IDS.flatMap(id => [[id, ''], ...(SKINS[id] || []).map(s => [id, s.id])]);
  for (const [id, skin] of list) {
    const g = new Rig(id, skin);
    g.pose(0.3, { face: 0.5 });
    g.pose(0.3, { face: 0.5 });
    s.add(g.root);
    s.updateMatrixWorld(true);
    const y = g.head.getWorldPosition(new THREE.Vector3()).y + (g.nim ? 0.14 : 0.06);
    c.position.set(0, y + 0.55, 4.1);
    c.lookAt(0, y, 0);
    r.render(s, c);
    ui.img[skinKey(id, skin)] = r.domElement.toDataURL();
    g.dispose();
  }
  r.dispose();
  r.forceContextLoss();
}
// ---------- витрина героя в меню
export let theme;
export let sky;
export let show = null;
export const cen = new THREE.Vector3();
export const camP = new THREE.Vector3();
export function setTheme(t) {
  theme = t;
  if (sky) {
    sky.removeFromParent();
    sky.geometry.dispose();
    sky.userData.mat.dispose();
  }
  sky = skyPlane(t);
  scene.add(sky);
  scene.fog.color.set(t.sky[t.lava ? 1 : 1]);
  scene.background = new THREE.Color(t.sky[1]);
  sun.color.set(t.sun);
  hemi.color.set(t.hemi[0]);
  hemi.groundColor.set(t.hemi[1]);
}
export function showcase() {
  endShow();
  setTheme(THEMES[0]);
  const g = new THREE.Group();
  scene.add(g);
  const m = new THREE.MeshToonMaterial({ color: '#e9dcc0' }),
    m2 = new THREE.MeshLambertMaterial({ color: '#8a6a55', flatShading: true }),
    m3 = new THREE.MeshToonMaterial({ color: '#79b851' }),
    geo = new THREE.CylinderGeometry(0.77, 0.74, 0.4, 6),
    geo2 = new THREE.CylinderGeometry(0.72, 0.3, 1, 6);
  const bits = [];
  for (let q = -3; q <= 3; q++)
    for (let r = Math.max(-3, -q - 3); r <= Math.min(3, -q + 3); r++) {
      const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)),
        o = new THREE.Group(),
        a = new THREE.Mesh(geo, d < 2 ? m : m3),
        b = new THREE.Mesh(geo2, m2);
      if (d === 3 && (q * 7 + r * 5) % 3 !== 0) continue;
      a.receiveShadow = true;
      b.scale.y = 3.4 - d * 0.7;
      b.position.y = -0.2 - b.scale.y / 2;
      o.add(a, b);
      o.position.set(HEX * Math.sqrt(3) * (q + r / 2), -0.2, HEX * 1.5 * r);
      o.userData = { d, s: (q * 13 + r * 29) % 7 };
      g.add(o);
      if (d >= 2) bits.push(o);
    }
  const t = propMesh('tree', THEMES[0].pal),
    k = propMesh('rock', THEMES[0].pal);
  t.position.set(-2.1, 0, -1.9);
  k.position.set(2.2, 0, -1.2);
  g.add(t, k);
  show = { g, bits, rig: null, hero: S.hero, act: null, t: 0, next: 1.2 };
  setHero(getState().heroView || S.hero);
}
export function setHero(id, skin = S.skins[id]) {
  if (!show) return;
  clearPreview();
  show.rig?.dispose();
  show.wt?.dispose();
  show.wt = null;
  show.hero = id;
  show.skin = skin || null;
  show.rig = new Rig(id, show.skin);
  show.g.add(show.rig.root);
  show.act = null;
  demo('A');
}
export function demo(k) {
  if (!show) return;
  const ab = HEROES[show.hero].kit[k],
    [n, d] = ab.act || ['cast', 0.5];
  clearPreview();
  show.act = { n, k, t: 0, w: Math.max(0.3, ab.w || 0.15), d: Math.max(0.9, d * 1.5) };
  show.k = k;
  show.fired = false;
  show.next = 2.6;
}
export function endShow() {
  if (!show) return;
  clearPreview();
  show.rig?.dispose();
  show.wt?.dispose();
  show.g.removeFromParent();
  fx.reset();
  show = null;
}
// ---------- витрина Нереи: кроме позы показываем сам эффект (снаряд, змея, омут, цунами)
// (а ниже — витрина арканы Бабаха «Звёздный канонир»)
function clearPreview() {
  const p = show?.preview;
  if (!p) return;
  show.preview = null;
  p.v.end(false);
}
function preview(u, k) {
  const x = Math.sin(u.face),
    z = Math.cos(u.face);
  fx.cast(u, k);
  if (k === 'A' || k === 'Q') {
    const p = { own: u, look: k === 'Q' ? 'icewave' : 'orb', c: '#3fc8ff', x: x * 0.8, z: z * 0.8, y: k === 'Q' ? 0.5 : 1.1, dx: x, dz: z, r: k === 'Q' ? 0.95 : 0.3 };
    show.preview = { v: fx.proj(p), p, t: k === 'Q' ? 0.5 : 0.3, sp: k === 'Q' ? 7 : 9, hit: true };
  } else if (k === 'E') {
    const o = { own: u, u, kind: 'tide', x: 0, z: 0, r: 2.4, t: 2.2 };
    show.preview = { v: fx.zone(o), o, t: 2.2 };
  } else if (k === 'R') {
    fx.tele(0, 0, 4, 1, '#3fc8ff', u);
    fx.after(1, () => show && fx.boom(0, 0, 4, '#3fc8ff', 'water', 'nerea', u));
  }
}
// звёздная картечь, залп комет, комета-выпад, старт прыжка и сверхновая.
// В витрине камера стоит перед героем, поэтому эффекты уходят вправо от него, а не в объектив
function previewStars(u, k) {
  const c = '#ffd76a',
    boom = (x, z, r) => fx.boom(x, z, r, c, 'fire', 'babah', u);
  fx.cast(u, k);
  if (k === 'A') {
    const p = { own: u, look: 'pellet', c, x: 0.9, z: 0.3, y: 1.3, dx: 1, dz: 0.25, r: 0.3 };
    show.preview = { v: fx.proj(p), p, t: 0.3, sp: 9, hit: true };
  } else if (k === 'Q') {
    for (let i = 0; i < 3; i++) {
      const tx = 1.5 + i * 0.85,
        tz = 0.8 - i * 0.35,
        wait = 0.75 + i * 0.22;
      fx.tele(tx, tz, 1.3, wait, c, u);
      fx.after(0.14 * i, () => show && fx.lob(0, 0, tx, tz, wait, 'rocket', c, u));
      fx.after(wait, () => show && boom(tx, tz, 1.4));
    }
  } else if (k === 'E') {
    const p = { own: u, look: 'rocket', c, x: 0.9, z: 0.3, y: 1.2, dx: 1, dz: 0.25, r: 0.5 };
    show.preview = { v: fx.proj(p), p, t: 0.34, sp: 9, hit: true, boom: 1.6 };
  } else if (k === 'F') fx.after(0.55, () => show && boom(1.9, 0.5, 1.8));
  else if (k === 'R') {
    fx.tele(2.7, 0.6, 3.2, 1.9, c, u);
    fx.after(0.6, () => show && fx.megaBomb(2.7, 0.6, 1.2, u));
    fx.after(2.4, () => show && boom(2.7, 0.6, 3.8));
  }
}
function stepPreview(dt) {
  const s = show.preview;
  if (!s) return;
  s.t -= dt;
  if (s.p) {
    s.p.x += s.p.dx * s.sp * dt;
    s.p.z += s.p.dz * s.sp * dt;
    s.v.update(dt);
  } else {
    s.o.t = s.t;
    s.v.update(dt, s.o);
  }
  if (s.t <= 0) {
    show.preview = null;
    s.v.end(s.hit);
    if (s.boom) fx.boom(s.p.x, s.p.z, s.boom, '#ffd76a', 'fire', 'babah', s.p.own); // комета арканы Бабаха: звезда на месте попадания
  }
}
export function stepShow(dt) {
  const s = show,
    r = s.rig;
  s.t += dt;
  s.next -= dt;
  if (s.next <= 0) demo('AQEFR'[Math.floor(Math.random() * 5)]);
  stepPreview(dt);
  const yaw = 0.35 + Math.sin(s.t * 0.35) * 0.25,
    u = (s.unit ??= { x: 0, y: 0, z: 0 });
  Object.assign(u, { hero: s.hero, skin: s.skin, face: yaw });
  if (s.act) {
    s.act.t += dt;
    if (!s.fired && s.act.t > s.act.w) {
      s.fired = true;
      const c = HEROES[s.hero].c,
        n = s.act.n;
      if (s.hero === 'nerea') preview(u, s.k);
      else if (stars(u)) previewStars(u, s.k);
      else if (n === 'slash' || n === 'punch' || n === 'spin') fx.slash(u, yaw, 1.9, n === 'spin' ? 6.28 : 2, c);
      else fx.cast(u, s.k);
      if (s.k === 'R' && s.hero !== 'nerea' && !stars(u)) {
        fx.pillar(0, 0, 1, c, 0.7, 7);
        fx.wave(0, 0, 2.6, c, 0.6);
        fx.themed(s.hero, 0, 1, 0, 30, { sp: 5, up: 2, l: 1 });
      }
    }
    if (s.act.t > s.act.d) s.act = null;
  }
  r.pose(dt, { face: yaw, speed: 0, act: s.act });
  aura(fx, r, s.hero, dt);
  // след клинка в превью героя
  const hold = r.hold,
    trail = hold?.h.trail;
  if (trail && dt > 0) {
    const on = s.act && ['strike', 'impact', 'follow'].includes(hold.phase);
    if (on) (s.wt ??= new WeaponTrail(scene, trail.color)).step(dt, hold.point(trail.tip, new THREE.Vector3()), hold.point(trail.base, new THREE.Vector3()));
    else s.wt?.step(dt, null);
  }
  for (const o of s.bits) {
    const w = (s.t * 0.33 + o.userData.s * 0.37) % 5,
      f = o.userData.d === 3 && w > 3.6 ? (w - 3.6) / 1.4 : 0;
    o.position.y = -0.2 + Math.sin(s.t * 1.1 + o.userData.s) * 0.05 * (o.userData.d - 1) - f * f * 24;
  }
  const wide = W > 1060;
  // герой крупнее и выше центра: снизу по центру лежат карточки обликов
  cam.position.set(0, 4.8, 16.4);
  cam.lookAt(0, 0.75, 0);
  cam.setViewOffset(W, H, 0, wide ? H * 0.075 : H * 0.14, W, H);
  fx.time = 0;
}
