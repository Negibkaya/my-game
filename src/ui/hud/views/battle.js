import { HEROES, BLINK } from '../../../content/heroes/index.js';
import { SCHEMES } from '../../../engine/input/input.js';
import { icon } from '../icons.js';
import { spellDesc } from '../../../core/balance/balance.js';
import { $, SL, pts, esc, num } from '../dom.js';
import { COLORS } from '../../../shared/modes.js';
import { EVENTS } from '../../../content/maps.js';
import { set } from '../../../services/store/ui-store.js';
import { ULT_AT } from '../../../core/world/world.js';
import { kbScale } from '../../../core/world/knockback.js';

/** Боевой HUD: плашки, лента убийств, баннеры. Подмешивается в UI.prototype. */
export const battleMethods = {
  // ---------- бой
  battle(M, me) {
    this.clear();
    set({ heroView: null });
    this.M = M;
    this.me = me;
    const h = HEROES[me.hero],
      L = SCHEMES[this.S.scheme].lab;
    this.hud =
      $(`<div id="hud" style="--hc:${h.c}"><div class="veil"></div><div class="plates"></div><div class="chips"></div><div class="clock"></div><div class="goal"></div><div class="mapinfo" hidden></div><div class="mapev" hidden><i>➤</i><span></span><u></u></div><div class="feed"></div><div class="ban dg" hidden></div><div class="tip" hidden></div>
      <div class="dock"><div class="me-p"><img alt="" src="${this.img[me.hero]}"></div><div class="mid"><div class="hp"><u></u><i></i><b></b><span class="kbx" title="Чем меньше HP, тем сильнее тебя отталкивает" hidden></span></div><div class="slots">${SL.map(k => `<button class="sl ${k}" data-k="${k}">${icon(k === 'B' ? BLINK.i : h.kit[k].i)}<kbd>${L[k]}</kbd><em></em>${k === 'A' ? '<span class="pips"><i></i><i></i><i></i><i></i></span>' : ''}</button>`).join('')}</div></div></div></div>`);
    this.r.append(this.hud);
    const q = s => this.hud.querySelector(s);
    this.e = {
      chips: q('.chips'),
      clock: q('.clock'),
      mapinfo: q('.mapinfo'),
      mapev: q('.mapev'),
      goal: q('.goal'),
      feed: q('.feed'),
      ban: q('.ban'),
      tip: q('.tip'),
      hp: q('.hp'),
      i: q('.hp i'),
      u: q('.hp u'),
      b: q('.hp b'),
      kbx: q('.hp .kbx'),
      pl: q('.plates'),
      veil: q('.veil'),
      sl: Object.fromEntries(SL.map(k => [k, q('.sl.' + k)])),
      pips: [...this.hud.querySelectorAll('.pips i')],
    };
    this.e.goal.innerHTML = `<small>${M.players[0].tm ? 'Командный бой' : 'Каждый за себя'}</small>Раунд ${M.round} · до <b>${M.goal}</b> ${M.scoring === 'wins' ? 'побед' : pts(M.goal)}`;
    this.chips();
    const sl = q('.slots');
    sl.onpointerover = e => {
      const b = e.target.closest('.sl');
      if (!b) return;
      const k = b.dataset.k,
        a = k === 'B' ? BLINK : h.kit[k];
      this.e.tip.hidden = false;
      this.e.tip.innerHTML = `<b>${a.n}</b><br>${k === 'B' ? a.d : spellDesc(me.hero, k)}`;
    };
    sl.onpointerleave = () => {
      this.e.tip.hidden = true;
    };
    sl.onclick = e => {
      const b = e.target.closest('.sl');
      if (b && b.dataset.k !== 'A') this.on.arm(b.dataset.k);
    };
    this.np = new Map();
    this.dm = [];
    this.last = {};
  },
  mapInfo(name, map) {
    const el = this.e.mapinfo;
    if (!map) return;
    el.hidden = false;
    el.classList.remove('closed');
    el.innerHTML = `<div class="mi-inner"><button type="button" class="mi-head" title="Свернуть подсказки карты"><b>${name}</b></button><div class="mi-body">${map.features.map(f => `<p style="--c:${f.c}"><i></i><span><em>${f.n}</em> — ${f.d}</span></p>`).join('')}</div></div><button type="button" class="mi-badge" title="Показать подсказки карты">!</button>`;
    // открытая высота нужна для диагонального сворачивания в квадрат (width/height анимируются CSS);
    // --mh от прошлого боя сначала сбрасываем, иначе замер возьмёт старую высоту
    el.style.removeProperty('--mh');
    el.style.setProperty('--mh', el.offsetHeight + 'px');
    // свёрнутое состояние помним между раундами и боями
    let closed = false;
    try {
      closed = localStorage.getItem('obval-mapinfo') === 'closed';
    } catch {}
    el.classList.toggle('closed', closed);
    const toggle = () => {
      const now = el.classList.toggle('closed');
      try {
        localStorage.setItem('obval-mapinfo', now ? 'closed' : 'open');
      } catch {}
    };
    el.querySelector('.mi-head').onclick = toggle;
    el.querySelector('.mi-badge').onclick = toggle;
  },
  mapEvent(w) {
    const el = this.e.mapev,
      ev = w.ev,
      on = this.show && ev && (ev.state === 'warn' || ev.state === 'on');
    if (el.hidden === !!on) el.hidden = !on;
    if (!on) return;
    const info = EVENTS[ev.id],
      left = ev.state === 'warn' ? Math.ceil(ev.at - w.time) : Math.ceil(ev.dur - ev.t),
      text = ev.state === 'warn' ? `${info.n} через ${left}` : `${info.n} · ${left} с`;
    if (this.last.ev !== text) {
      this.last.ev = text;
      el.querySelector('span').textContent = text;
      el.style.setProperty('--c', info.c);
      el.classList.toggle('warn', ev.state === 'warn');
    }
    el.querySelector('u').style.transform = `scaleX(${ev.state === 'on' ? Math.max(0, 1 - ev.t / ev.dur) : 1})`;
    // стрелка ветра в экранных координатах (камера повёрнута на 45°)
    const dir = ev.dir,
      arrow = el.querySelector('i');
    arrow.hidden = !dir;
    if (dir) {
      const sx = (dir.x - dir.z) * Math.SQRT1_2,
        up = (-dir.x - dir.z) * Math.SQRT1_2;
      arrow.style.transform = `rotate(${Math.atan2(-up, sx)}rad)`;
    }
  },
  chip(p) {
    return `<div class="pc ${this.mine(p) ? 'me' : ''} ${p.u?.dead ? 'dead' : ''} ${p.gone ? 'gone' : ''}" style="--pc:${COLORS[p.color]}" title="${esc(p.name)}${p.gone ? ' — вышел из матча' : ''}"><img alt="" src="${this.img[p.hero]}">${p.gone ? '<i class="gone-x">✕</i>' : ''}${p.tm ? '' : `<b>${p.score}</b>`}</div>`;
  },
  chips() {
    const P = this.M.players,
      tm = P[0].tm;
    if (!tm) {
      this.e.chips.innerHTML = P.map(p => this.chip(p)).join('');
      return;
    }
    const mine = this.me.team,
      side = t => P.filter(p => p.team === t),
      sc = t => side(t)[0]?.score ?? 0;
    this.e.chips.innerHTML = `<div class="team ally">${side(mine)
      .map(p => this.chip(p))
      .join('')}</div><div class="vs"><b>${sc(mine)}</b><i>:</i><b>${sc(1 - mine)}</b></div><div class="team foe">${side(1 - mine)
      .map(p => this.chip(p))
      .join('')}</div>`;
  },
  plate(u) {
    const rel = u === this.me ? 'me' : u.team === this.me.team ? 'ally' : '';
    const el = $(
      `<div class="np ${rel}" style="--pc:${COLORS[u.p?.color] || '#ddd'}"><span class="s"></span><span class="n">${u === this.me ? 'Ты' : esc(u.name)}</span><div class="h"><i></i></div></div>`,
    );
    this.e.pl.append(el);
    const o = { el, s: el.querySelector('.s'), i: el.querySelector('.h i') };
    this.np.set(u, o);
    return o;
  },
  frame(w, proj, armed) {
    // раз в кадр
    const me = this.me,
      set = (k, v, f) => {
        if (this.last[k] !== v) {
          this.last[k] = v;
          f(v);
        }
      };
    for (const u of w.units) {
      if (u.own) continue;
      const o = this.np.get(u) || this.plate(u),
        vis = this.show && !u.dead && !u.falling && !u.hidden && !(u.team !== me.team && u.invis > 0 && u.reveal <= 0);
      if (o.v !== vis) {
        o.v = vis;
        o.el.style.display = vis ? '' : 'none';
      }
      if (!vis) continue;
      const p = proj(u.x, 2.35 * 1 + u.y, u.z);
      o.el.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - 40).toFixed(1)}px)`;
      const hp = Math.max(0, u.hp / u.max).toFixed(3);
      if (o.hp !== hp) {
        o.hp = hp;
        o.i.style.transform = `scaleX(${hp})`;
      }
      const s =
        u.sleep > 0
          ? 'Сон'
          : u.stun > 0
            ? u.ice
              ? 'Лёд'
              : u.lift > 0
                ? 'Невесомость'
                : 'Оглушение'
            : u.root > 0
              ? 'Обездвижен'
              : u.sil > 0
                ? 'Немота'
                : u.disarm > 0
                  ? 'Без атаки'
                  : u.confuse > 0
                    ? 'Путаница'
                    : u.slowT > 0 && u.slowM < 0.75
                      ? 'Замедление'
                      : u.hz === 'lava'
                        ? 'В лаве'
                        : u.hz === 'water'
                          ? 'В воде'
                          : '';
      if (o.st !== s) {
        o.st = s;
        o.s.textContent = s;
      }
    }
    const hp = Math.max(0, me.hp);
    set('hp', Math.ceil(hp), v => {
      this.e.b.textContent = `${v} / ${me.max}`;
      this.e.i.style.transform = this.e.u.style.transform = `scaleX(${hp / me.max})`;
      this.e.hp.classList.toggle('low', hp / me.max < 0.3);
      const k = kbScale(hp, me.max);
      this.e.kbx.hidden = k < 1.15;
      this.e.kbx.textContent = `отброс ×${k.toFixed(1).replace('.', ',')}`;
    });
    for (const k of SL) {
      const el = this.e.sl[k],
        lock = k === 'R' && w.time < ULT_AT,
        cd = Math.max(0, me.cd[k]),
        m = k === 'B' ? BLINK.cd : me.cdMax?.[k] || 1;
      let f = lock ? 1 : Math.min(1, cd / m);
      if (me.hero === 'noks' && k === 'A' && cd > 3) f = 1;
      const t = lock ? Math.ceil(ULT_AT - w.time) : cd > 0.05 && k !== 'A' ? (cd < 1 ? num(cd) : Math.ceil(cd)) : '';
      set('f' + k, f.toFixed(2), v => el.style.setProperty('--cd', v));
      set('t' + k, t, v => {
        el.querySelector('em').textContent = v;
        if (v === '' && this.last['p' + k]) {
          el.classList.remove('pop');
          void el.offsetWidth;
          el.classList.add('pop');
        }
        this.last['p' + k] = v !== '';
      });
      set('o' + k, lock || (me.sil > 0 && k !== 'A' && k !== 'B') || (me.disarm > 0 && k === 'A'), v => el.classList.toggle('off', v));
      set('a' + k, armed === k, v => el.classList.toggle('arm', v));
      set('r' + k, !!me.recast[k], v => el.classList.toggle('re', v));
    }
    set('pip', me.atkN, v => this.e.pips.forEach((p, i) => p.classList.toggle('x', i < v)));
    set('veil', me.dead ? 0 : me.falling ? 0.9 : hp / me.max < 0.3 ? 0.4 : 0, v => {
      this.e.veil.style.opacity = v;
    });
    this.mapEvent(w);
    const A = w.arena,
      T = Math.max(0, Math.ceil(A.shrinkStart - A.time));
    set(
      'clk',
      !w.live || T > 999
        ? ''
        : T > 0
          ? `Остров начнёт рушиться через ${T}`
          : A.sudden
            ? 'Земля рушится под ногами — не стой на месте!'
            : `Остров рушится: осталось ${Math.round((A.tiles.reduce((n, t) => n + (t.state === 'solid'), 0) / A.total) * 100)}%`,
      v => {
        this.e.clock.textContent = v;
        this.e.clock.classList.toggle('hot', A.sudden);
      },
    );
    for (let i = this.dm.length; i--;) {
      const d = this.dm[i];
      if (d.prop) {
        // HP пропса: обычное висит секунду после удара, руны — постоянно, пока живы
        if (d.prop.dead) {
          d.el.remove();
          this.dm.splice(i, 1);
          continue;
        }
        if (d.prop.rune) {
          d.t = 0;
          const tx = '' + Math.max(0, Math.ceil(d.prop.hp));
          if (d.el.textContent !== tx) d.el.textContent = tx;
        } else {
          d.t += 1 / 60;
          if (d.t > 1) {
            d.el.remove();
            this.dm.splice(i, 1);
            continue;
          }
        }
        const p = proj(d.x, d.y + d.t * 1.2, d.z);
        d.el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
        d.el.style.opacity = d.prop.rune ? 1 : Math.min(1, (1 - d.t) * 3);
        continue;
      }
      d.t += 1 / 60;
      if (d.t > 0.8) {
        d.el.remove();
        this.dm.splice(i, 1);
        continue;
      }
      const p = proj(d.x, d.y + d.t * 1.6, d.z);
      d.el.style.transform = `translate(${p.x + d.o}px,${p.y}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.12 - d.t) * 5})`;
      d.el.style.opacity = Math.min(1, (0.8 - d.t) * 4);
    }
  },
  pop(u, v, c, s) {
    if (!this.np || this.dm.length > 40) return;
    const mine = u === this.me,
      pre = c === 'heal' ? '+' : c === 'double' ? '×' : '';
    const m = this.dm.find(d => d.u === u && d.c === c && d.t < 0.12);
    if (m) {
      m.v += v;
      m.el.textContent = pre + num(m.v);
      return;
    }
    const el = $(`<div class="dm ${mine && c !== 'heal' ? 'me' : ''} ${c} ${v >= 5 ? 'big' : ''}">${pre}${num(v)}</div>`);
    this.e.pl.append(el);
    this.dm.push({ u, c, v, el, t: 0, x: u.x, y: 2.1 + u.y, z: u.z, o: (Math.random() - 0.5) * 34 });
  },
  // текущее HP пропса над ним: после удара на секунду, у рун — постоянно
  propHp(p) {
    if (!this.np || p.mine || p.dead) return;
    const text = '' + Math.max(0, Math.ceil(p.hp));
    const m = this.dm.find(d => d.prop === p);
    if (m) {
      m.t = 0;
      m.el.textContent = text;
      return;
    }
    if (this.dm.length > 40) return;
    const el = $(`<div class="dm proph">${text}</div>`);
    this.e.pl.append(el);
    this.dm.push({ prop: p, el, t: 0, x: p.x, y: p.rune ? 2.3 : 1.8, z: p.z });
  },
  kill(u, by, cause) {
    const N = x => `<b style="--k:${COLORS[x.p?.color] || '#fff'}">${x === this.me ? 'Ты' : esc(x.name)}</b>`;
    const d = $(
      `<div>${!by && (cause === 'lava' || cause === 'env') ? `${N(u)} ${cause === 'lava' ? (u === this.me ? 'сгорел в лаве' : 'сгорает в лаве') : u === this.me ? 'не пережил стихию' : 'не переживает стихию'}` : by ? `${N(by)} ${cause === 'fall' ? 'сбросил' + (by === this.me ? ' вниз' : '') : 'убил'} ${u === this.me ? '<b style="--k:' + COLORS[this.me.p.color] + '">тебя</b>' : N(u)}` : `${N(u)} ${u === this.me ? 'упал сам' : 'падает в бездну'}`}</div>`,
    );
    this.e.feed.append(d);
    while (this.e.feed.children.length > 5) this.e.feed.firstChild.remove();
    setTimeout(() => d.remove(), 6000);
    this.chips();
  },
  ban(t, sub = '', ms = 0) {
    const b = this.e.ban;
    clearTimeout(this.bt);
    if (!t) {
      b.hidden = true;
      return;
    }
    b.hidden = false;
    b.classList.remove('low');
    b.innerHTML = t + (sub ? `<small>${sub}</small>` : '');
    b.classList.remove('in');
    void b.offsetWidth;
    b.classList.add('in');
    this.bt = setTimeout(() => {
      if (ms) b.hidden = true;
      else b.classList.add('low');
    }, ms || 1500);
  },
  press(k) {
    const el = this.e?.sl[k];
    if (el) {
      el.classList.add('act');
      setTimeout(() => el.classList.remove('act'), 110);
    }
  },
};
