// Механики карт в бою: особые гексы под ногами и случайный ивент раунда. Подмешивается в World.prototype.
// Правило детерминизма: только this.rnd и shared/dmath.js.
import * as D from '../../shared/dmath.js';
import { MAPS, EVENTS } from '../../content/maps.js';
import { HEROES } from '../../content/heroes/index.js';

export const EVENT_WARN = 3;

export const mapMethods = {
  /** Включить механики карты. Ивент выбирается один на раунд, срабатывает через 16–30 с боя и потом повторяется каждые 15–25 с паузы. */
  initMap(id) {
    const map = MAPS[id];
    if (!map) return;
    this.mapId = id;
    const ev = map.events[Math.floor(this.rnd() * map.events.length)];
    this.ev = { id: ev, at: 16 + this.rnd() * 14, state: 'wait', t: 0, dur: EVENTS[ev].dur, acc: 0 };
  },

  stopMap() {
    if (this.ev) this.ev.state = 'done';
    this.wind = null;
    this.kbScale = 1;
    this.strikes.length = 0;
    this.twisters.length = 0;
  },

  /** Особый гекс под ногами (в воздухе и в рывке не действует). */
  groundHz(u) {
    if (u.falling || u.leap || u.dash || u.lift > 0 || u.y > 0.2) return null;
    const t = this.arena.tileAt(u.x, u.z);
    return t && (t.state === 'solid' || t.state === 'warn') && !t.ice ? t.hz || null : null;
  },

  /** Множитель скорости перезарядки: вода тормозит, на островах и в невесомости мобильность быстрее. */
  cdRate(u, k) {
    let r = u.hz === 'water' ? (HEROES[u.hero]?.waterborn ? 1.25 : 0.5) : 1; // Нерея в воде — дома: перезарядка быстрее
    if (u.ninet > 0 && (k === 'Q' || k === 'E' || k === 'F')) r *= 2; // Девятихвостая Кицу
    if (this.mapId === 'sky') {
      const ab = k === 'B' ? null : u.kit[k],
        mobile = k === 'B' || !!ab?.move || ab?.ai?.k === 'move' || ab?.ai?.k === 'gap';
      if (mobile) {
        r *= k === 'B' ? 1.8 : 1.3;
        if (this.ev?.state === 'on' && this.ev.id === 'zerog') r *= 3;
      }
    }
    return r;
  },

  /** Эффекты гекса под бойцом, раз в тик до движения. */
  terrainStep(u, dt) {
    const hz = (u.hz = this.groundHz(u));
    if (u.padT > 0) u.padT -= dt;
    if (u.lavaT > 0) u.lavaT -= dt;
    if (!this.live) return;
    if (hz === 'water') u.burn = 0;
    else if (hz === 'lava') {
      if (!(u.lavaT > 0) && u.invuln <= 0) {
        u.lavaT = 0.5;
        u.burn = Math.max(u.burn, 2);
        this.envDamage(u, 1, 'lava');
        this.fx.burst(u.x, 0.3, u.z, '#ff7a2a', 9, { sp: 2, up: 3 });
        this.fx.snd('fire', u.x, u.z);
      }
    } else if (hz === 'grass') {
      if (u.hist.length && this.time - u.hist[u.hist.length - 1].t < 0.05) u.reveal = Math.max(u.reveal, 0.8);
      u.invis = Math.max(u.invis, 0.12);
    } else if (hz === 'pad') this.padJump(u);
  },

  padJump(u) {
    if (u.padT > 0 || u.stun > 0 || u.root > 0 || u.casting || u.channel) return;
    const pad = this.arena.tileAt(u.x, u.z);
    const to = this.arena.landing(pad.to);
    if (!to) return;
    u.padT = 2.5;
    u.vx = u.vz = 0;
    u.hz = null;
    u.leap = { x0: u.x, z0: u.z, x: to.x, z: to.z, t: 0, d: 0.85, h: 4.2 };
    u.face = D.atan2(to.x - u.x, to.z - u.z);
    this.fx.burst(u.x, 0.3, u.z, '#5dffd2', 22, { sp: 4, up: 6 });
    this.fx.snd('jump', u.x, u.z);
  },

  /** Урон от стихии: без владельца; убийство засчитывается тому, кто последним бил (сбросил в лаву). */
  envDamage(u, d, cause = 'env') {
    if (u.dead || u.own || u.invuln > 0 || u.falling || !this.live) return false;
    u.hp -= d;
    u.flash = 0.13;
    u.hist.push({ t: this.time, d });
    this.fx.text(u, d, 'dot');
    if (u.hp <= 0) this.kill(u, null, cause);
    return true;
  },

  // ---------- ивент ----------
  mapStep(dt) {
    const e = this.ev;
    this.strikeStep(dt);
    if (!e || e.state === 'done') return;
    if (e.state === 'wait') {
      if (this.time >= e.at - EVENT_WARN) {
        e.state = 'warn';
        this.prepareEvent(e);
        this.fx.mapEvent('warn', e);
      }
      return;
    }
    if (e.state === 'warn') {
      if (this.time >= e.at) {
        e.state = 'on';
        e.t = 0;
        this.startEvent(e);
        this.fx.mapEvent('start', e);
      }
      return;
    }
    e.t += dt;
    this.runEvent(e, dt);
    // e.state мог сменить stopMap из onKill прямо посреди runEvent — тогда не воскрешаем ивент
    if (e.t >= e.dur && e.state === 'on') {
      this.endEvent(e);
      // тот же ивент повторяется через паузу, пока идёт раунд; stopMap ставит 'done' и гасит навсегда
      e.state = 'wait';
      e.at = this.time + 15 + this.rnd() * 10;
      e.t = 0;
      e.acc = 0;
      e.gust = 0;
      e.wave2 = 0;
      this.fx.mapEvent('end', e);
    }
  },

  randomDir() {
    const a = this.rnd() * 6.283;
    return { x: D.sin(a), z: D.cos(a) };
  },

  prepareEvent(e) {
    if (e.id === 'gale' || e.id === 'squall') e.dir = this.randomDir();
    if (e.id === 'eruption') this.heatRing(EVENT_WARN + 0.05);
  },

  startEvent(e) {
    const A = this.arena;
    if (e.id === 'gale') this.wind = { x: e.dir.x * 2.2, z: e.dir.z * 2.2 };
    else if (e.id === 'squall') this.wind = { x: e.dir.x * 1.9, z: e.dir.z * 1.9 };
    else if (e.id === 'flood') {
      const solid = A.tiles.filter(t => t.state === 'solid');
      for (let i = 0; i < solid.length / 22; i++) {
        let t = solid[Math.floor(this.rnd() * solid.length)];
        for (let k = 0; k < 6; k++) {
          if (t.state === 'solid') A.setHazard(t, 'water', e.dur);
          const nb = A.nb[t.i];
          t = nb[Math.floor(this.rnd() * nb.length)];
        }
      }
    } else if (e.id === 'freezerain') {
      for (const t of A.tiles) if (t.state === 'solid' || t.state === 'warn') A.setHazard(t, 'ice', e.dur);
    } else if (e.id === 'eruption') {
      this.eruptHot();
    } else if (e.id === 'twisters') {
      const c = A.centroid(),
        a0 = this.rnd() * 6.283;
      for (let i = 0; i < 2; i++) {
        const a = a0 + i * 3.1416;
        this.twisters.push({ x: c.x + D.sin(a) * A.rings * 0.8, z: c.z + D.cos(a) * A.rings * 0.8, r: 3.2, t: e.dur });
      }
    } else if (e.id === 'zerog') {
      this.kbScale = 1.45;
      for (const u of this.units) u.cd.B = 0;
    }
  },

  runEvent(e, dt) {
    if (e.id === 'gale' || e.id === 'squall') {
      if (e.id === 'squall') {
        const n = Math.floor(e.t / 3);
        if (n !== (e.gust || 0)) {
          e.gust = n;
          e.dir = this.randomDir();
          this.wind = { x: e.dir.x * 1.9, z: e.dir.z * 1.9 };
          this.fx.mapEvent('gust', e);
        }
      }
      this.blow(dt);
    } else if (e.id === 'blizzard') {
      // кто далеко от всех врагов — растворяется в снегу
      for (const u of this.units) {
        if (u.dead || u.own) continue;
        if (!this.foes(u).some(o => D.hypot(o.x - u.x, o.z - u.z) < 5.5)) u.invis = Math.max(u.invis, 0.12);
      }
    } else if (e.id === 'roots') this.every_(e, dt, 1.0, () => this.rootStrike());
    else if (e.id === 'icicles') this.every_(e, dt, 0.36, () => this.skyStrike({ kind: 'icicle', r: 1.15, delay: 1, dmg: 2, frost: 2.2, crack: 1 }, 0.45));
    else if (e.id === 'meteors') this.every_(e, dt, 0.62, () => this.skyStrike({ kind: 'meteor', r: 1.5, delay: 1.3, dmg: 4, kb: 2.2, crack: 1, leave: 'lava' }, 0.45));
    else if (e.id === 'storm') this.every_(e, dt, 0.55, () => this.skyStrike({ kind: 'bolt', r: 1.2, delay: 0.95, dmg: 3, stun: 0.6 }, 0.55));
    else if (e.id === 'eruption') {
      if (e.t > 4.5 && !e.wave2) {
        e.wave2 = 1;
        this.heatRing(2);
      }
      if (e.t > 6.5 && e.wave2 === 1) {
        e.wave2 = 2;
        this.eruptHot();
      }
    } else if (e.id === 'twisters') this.twisterStep(dt);
  },

  endEvent() {
    this.wind = null;
    this.kbScale = 1;
    this.twisters.length = 0;
  },

  every_(e, dt, period, fn) {
    // последние 1.2 с новых ударов нет: уже объявленные успевают долететь
    if (e.t > e.dur - 1.2) return;
    e.acc += dt;
    if (e.acc >= period) {
      e.acc -= period;
      fn();
    }
  },

  blow(dt) {
    const w = this.wind;
    if (!w) return;
    for (const u of this.units) {
      if (u.dead || u.leap) continue;
      u.x += w.x * dt;
      u.z += w.z * dt;
    }
    for (const p of this.projs) {
      p.x += w.x * 0.8 * dt;
      p.z += w.z * 0.8 * dt;
    }
  },

  // ---------- удары с неба / из земли ----------
  strike(o) {
    o.t = o.delay;
    this.strikes.push(o);
    this.fx.tele(o.x, o.z, o.r, o.delay, '#ff3b2a', null);
  },

  randomFighter() {
    const a = this.alive().filter(u => !u.falling);
    return a.length ? a[Math.floor(this.rnd() * a.length)] : null;
  },

  /** aimed — доля ударов, метящих в бойца (с упреждением), остальные — по случайной плитке. */
  skyStrike(o, aimed) {
    let x, z;
    const u = this.rnd() < aimed ? this.randomFighter() : null;
    if (u) {
      x = u.x + u.mvx * o.delay * 0.6 + (this.rnd() - 0.5) * 1.2;
      z = u.z + u.mvz * o.delay * 0.6 + (this.rnd() - 0.5) * 1.2;
    } else {
      const solid = this.arena.tiles.filter(t => t.state === 'solid');
      if (!solid.length) return;
      const t = solid[Math.floor(this.rnd() * solid.length)];
      x = t.x;
      z = t.z;
    }
    this.strike({ ...o, x, z });
  },

  rootStrike() {
    for (let i = 0; i < 2; i++) {
      const u = this.randomFighter();
      if (!u) return;
      this.strike({ kind: 'root', x: u.x + u.mvx * 0.35 + (this.rnd() - 0.5) * 1.6 * i, z: u.z + u.mvz * 0.35, r: 1.3, delay: 0.85, dmg: 2, root: 1.3 });
    }
  },

  strikeStep(dt) {
    // обход по копии: смертельный удар может завершить раунд, а stopMap() очистит список
    for (const s of [...this.strikes]) {
      const i = this.strikes.indexOf(s);
      if (i < 0) continue;
      s.t -= dt;
      if (s.t > 0) continue;
      this.strikes.splice(i, 1);
      this.fx.envImpact(s.kind, s.x, s.z, s.r);
      for (const u of this.units) {
        if (u.dead || u.own || u.falling || u.y > 1.6 || u.invuln > 0) continue;
        const d = D.hypot(u.x - s.x, u.z - s.z);
        if (d > s.r + u.r * 0.6) continue;
        if (s.frost) this.frost(null, u, s.frost);
        if (s.root || s.stun) this.apply(u, { root: s.root, stun: s.stun });
        if (s.kb) this.push(u, (u.x - s.x) / (d || 1), (u.z - s.z) / (d || 1), s.kb);
        this.envDamage(u, s.dmg);
      }
      if (s.crack) this.arena.damage(s.x, s.z, s.r * 0.55, s.crack);
      if (s.leave) {
        const t = this.arena.tileAt(s.x, s.z);
        if (t && t.state === 'solid') this.arena.setHazard(t, s.leave, 7);
      }
    }
  },

  // ---------- извержение ----------
  /** Соседи лавы раскаляются (предупреждение), затем eruptHot превращает их в лаву. */
  heatRing(dur) {
    const A = this.arena,
      lava = A.tiles.filter(t => t.hz === 'lava' && (t.state === 'solid' || t.state === 'warn'));
    for (const t of lava)
      for (const n of A.nb[t.i]) if (n.state === 'solid' && !n.hz && this.rnd() < 0.8) A.setHazard(n, 'hot', dur + 0.3);
  },

  eruptHot() {
    for (const t of this.arena.tiles) if (t.hz === 'hot') this.arena.setHazard(t, 'lava', Math.max(1, this.ev.dur - this.ev.t));
  },

  twisterStep(dt) {
    for (const w of this.twisters) {
      let best = null,
        bd = 1e9;
      for (const u of this.alive()) {
        const d = D.hypot(u.x - w.x, u.z - w.z);
        if (!u.falling && d < bd) {
          bd = d;
          best = u;
        }
      }
      // смерчи расталкивают друг друга, чтобы не слипаться
      for (const o of this.twisters) {
        if (o === w) continue;
        const d = D.hypot(w.x - o.x, w.z - o.z);
        if (d < 5) {
          w.x += ((w.x - o.x) / (d || 1)) * dt * 2.5;
          w.z += ((w.z - o.z) / (d || 1)) * dt * 2.5;
        }
      }
      if (best && bd > 0.2) {
        w.x += ((best.x - w.x) / bd) * 2.3 * dt;
        w.z += ((best.z - w.z) / bd) * 2.3 * dt;
      }
      for (const u of this.units) {
        if (u.dead || u.own || u.falling || u.leap) continue;
        const d = D.hypot(u.x - w.x, u.z - w.z);
        if (d > w.r) continue;
        const pull = 2.6 * (1 - d / w.r) + 0.5;
        u.x += ((w.x - u.x) / (d || 1)) * Math.min(d, pull * dt);
        u.z += ((w.z - u.z) / (d || 1)) * Math.min(d, pull * dt);
        if (d < 1.25 && !(u.lavaT > 0) && u.invuln <= 0) {
          u.lavaT = 0.55;
          u.burn = Math.max(u.burn, 2);
          this.envDamage(u, 1, 'lava');
        }
      }
    }
  },
};
