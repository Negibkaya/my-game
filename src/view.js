// Отображение юнитов: риг + статусы + метки на земле.
import * as THREE from 'three';
import { Rig, toon } from './models.js';
import { HEROES } from './heroes.js';
const ringG = new THREE.RingGeometry(.62, .74, 36).rotateX(-Math.PI / 2), ringT = new THREE.RingGeometry(.6, .8, 36).rotateX(-Math.PI / 2), star = new THREE.OctahedronGeometry(.1), cube = new THREE.IcosahedronGeometry(.95, 0), sph = new THREE.IcosahedronGeometry(1.15, 3), arrow = (() => { const s = new THREE.Shape(); s.moveTo(0, 1.55); s.lineTo(.26, 1.1); s.lineTo(0, 1.2); s.lineTo(-.26, 1.1); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); })();
const mStar = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe27a').multiplyScalar(1.6) }), mIce = new THREE.MeshToonMaterial({ color: '#bdf0ff', transparent: true, opacity: .55, emissive: '#3fa9d8', emissiveIntensity: .4, depthWrite: false }), mSh = new THREE.MeshBasicMaterial({ color: new THREE.Color('#58e0ff').multiplyScalar(1.3), transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending });
export class UnitView {
  constructor(u, scene, color, me) {
    this.u = u; this.me = me; this.rig = new Rig(u.hero); this.g = new THREE.Group(); this.g.add(this.rig.root); scene.add(this.g); this.color = color;
    this.ringM = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: me ? .95 : .7, depthWrite: false, side: THREE.DoubleSide }); this.ring = new THREE.Mesh(me ? ringT : ringG, this.ringM); this.ring.position.y = .09; this.g.add(this.ring);
    if (me) { this.arr = new THREE.Mesh(arrow, this.ringM); this.arr.position.y = .1; this.g.add(this.arr); }
    this.stars = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(star, mStar); s.position.set(Math.sin(i * 2.09) * .45, 0, Math.cos(i * 2.09) * .45); this.stars.add(s); } this.stars.position.y = 2.15; this.ice = new THREE.Mesh(cube, mIce); this.ice.position.y = .8; this.ice.scale.set(.85, 1.15, .85); this.sh = new THREE.Mesh(sph, mSh); this.sh.position.y = .95; this.g.add(this.stars, this.ice, this.sh); this.a = 1; this.px = u.x; this.pz = u.z; this.dead = 0;
  }
  update(dt, fx, al = 0) {
    const u = this.u, g = this.g, R = this.rig, sp = dt > 0 ? Math.hypot(u.x - this.px, u.z - this.pz) / dt : 0; this.px = u.x; this.pz = u.z; this.sp = (this.sp || 0) + (Math.min(9, sp) - (this.sp || 0)) * Math.min(1, dt * 14);
    let mv = Math.hypot(u.mvx, u.mvz); if (u.dash || u.leap || !this.live) mv = this.live ? mv : 0;
    g.position.set(u.x, u.y, u.z); const ch = u.chrono && u.chrono > fx.time, frozen = (u.ice && u.stun > 0) || ch;
    let act = u.act; if (u.channel && act && act.t > act.w * .8 && act.n !== 'bow') act = { ...act, t: Math.min(act.t, act.w + (act.d - act.w) * .45) };
    R.pose(dt, { face: u.face, speed: u.falling ? 0 : mv, act, stun: u.stun > 0 && !u.lift, lift: u.lift > 0, fall: u.falling, air: !!u.leap, dash: !!u.dash && !u.dash.forced, frozen, dead: u.dead, win: this.win });
    let a = 1; if (u.hidden) a = 0; else if (u.invis > 0) a = u.reveal > 0 ? .7 : this.me ? .35 : 0; if (u.own) a = .75; if (u.dead) { this.dead += dt; if (!u.falling) { a = Math.max(0, 1 - Math.max(0, this.dead - .7) * 1.6); } else a = 0; }
    this.a += (a - this.a) * Math.min(1, dt * 14); if (this.a > .98) this.a = 1; if (Math.abs(this.a - (this.la ?? 1)) > .01 || (a === 1 && this.la !== 1)) { R.fade(this.a); this.la = this.a; }
    this.ring.visible = !u.dead && !u.falling && this.a > .3; if (this.arr) { this.arr.visible = this.ring.visible; this.arr.rotation.y = Math.atan2(u.ax - u.x, u.az - u.z); } this.ring.position.y = .09 - u.y; if (this.arr) this.arr.position.y = .1 - u.y;
    const al2 = !u.dead && this.a > .3; this.stars.visible = !!(al2 && u.stun > 0 && !frozen); this.stars.rotation.y += dt * 5; this.ice.visible = !!(al2 && u.ice && u.stun > 0); this.sh.visible = u.reflect > 0 || u.doubleT > 0; if (this.sh.visible) this.sh.scale.setScalar(1 + Math.sin(R.t * 18) * .03);
    if (u.flash > 0) R.tint('#ffffff', .75); else if (u.doubleT > 0) R.tint('#2f7bff', .65); else if (ch) R.tint('#c98a1a', .45); else if (u.frost > 0) R.tint('#2f8fd0', .4); else if (u.burn > 0) R.tint('#d8480a', .3 + Math.sin(R.t * 18) * .12); else if (u.shock > 0) R.tint('#d8b020', Math.sin(R.t * 40) > .3 ? .4 : .08); else if (u.rotT > 0) R.tint('#5f9a1a', .35); else if (u.own) R.tint('#ff6a10', .5); else R.tint('#000000', 0);
    if (al2 && dt > 0) { const r = Math.random(); if (u.burn > 0 && r < .4) fx.burst(u.x, .8 + u.y, u.z, '#ff8a2f', 1, { sp: .8, up: 2, g: -1, r: .5 }); if (u.shock > 0 && r > .85) fx.burst(u.x, 1, u.z, '#ffe27a', 2, { sp: 3, l: .25 }); if (u.hasteT > 0 && mv > 3 && r < .5) fx.burst(u.x, .5, u.z, HEROES[u.hero].c, 1, { sp: .4, l: .4, r: .4 }); if (u.sil > 0 && r < .15) fx.burst(u.x, 1.9, u.z, '#c9a0ff', 1, { sp: .5 }); if (mv > 4.5 && !u.leap && R.spec.kind !== 'float' && r < .09) fx.dust(u.x, u.z, 1); }
  }
  dispose() { this.rig.dispose(); this.ringM.dispose(); this.g.removeFromParent(); }
}
