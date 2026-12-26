// Интерфейс игры: боевой HUD, тренировочное лобби и админ-панель рисуются напрямую в DOM,
// все меню (главное, поиск, лобби, настройки, выбор героя, итоги) — React-компоненты в src/menu.
import { HEROES, HERO_IDS, BLINK } from './heroes.js'; import { SCHEMES } from './input.js'; import { icon } from './icons.js'; import { ULT_AT, SPEED } from './world.js';
import { getBalance, sanitizeBalance, defaultBalance, SLOTS, pmRelevant, pmBase, LEAPDUR, spellDesc } from './balance.js';
import { COLORS } from './modes.js';
import { set, getState, toast } from './store.js';
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); const SL = ['A', 'Q', 'E', 'F', 'R', 'B']; export const num = n => String(+n.toFixed(1)).replace('.', ',');
export const pts = n => n % 10 === 1 && n % 100 !== 11 ? 'очко' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'очка' : 'очков';
export class UI {
  constructor(root, S) { this.r = root; this.S = S; this.img = {}; }
  // ---------- меню (React)
  menu() { this.clear(); set({ screen: 'menu', modal: null, lobby: null, queue: null, result: null, hero: null }); }
  lobby(match) { this.clear(); set({ screen: 'hero', modal: null, result: null, hero: { online: false, round: match.round, goal: match.goal, scoring: match.scoring, team: !!match.players[0].tm, players: match.players.map(p => ({ name: p.name, hero: p.me ? this.S.hero : match.round ? p.hero : null, score: p.score, bot: !!p.bot, me: !!p.me, color: p.color, team: p.team })) } }); }
  pickScreen(st) { this.clear(); this.pickActive = st.phase === 'pick'; set({ screen: 'hero', modal: null, result: null, queue: null, hero: { online: true, phase: st.phase, isHost: st.isHost, timeLeft: st.timeLeft, scoring: st.scoring || st.settings?.scoring, goal: st.goal || st.settings?.goal, players: st.players, team: st.players.some(p => p.tm) || (!!st.settings && st.settings.mode !== 'ffa') } }); }
  pickUpdate(st) { const h = getState().hero; if (h) set({ hero: { ...h, timeLeft: st.timeLeft, players: st.players, isHost: st.isHost } }); }
  room(lobby) { this.pickActive = false; if (getState().screen !== 'menu') this.clear(); set({ screen: 'menu', modal: 'lobby', lobby, queue: null, hero: null, result: null }); }
  settings() { set({ modal: 'settings' }); }
  pause() { set({ screen: 'pause' }); }
  result(data) { set({ screen: 'result', result: data }); }
  netMsg(t) { if (this.hud) this.ban(t, '', 1800); else toast(t); }
  queueUi(q) { set({ queue: q }); }
  refresh() { set({ S: { ...this.S }, img: this.img }); }
  isAdmin() { return (this.S.name || '').trim().toLowerCase() === 'negibkiy'; }
  relabel() { if (!this.hud || !this.e) return; const L = SCHEMES[this.S.scheme].lab; for (const s of SL) this.e.sl[s].querySelector('kbd').textContent = L[s]; }
  mine(p) { return !p.bot && (!this.me || !p.u || p.u === this.me); }
  clear() { this.lob?.remove(); this.hud?.remove(); this.lob = this.hud = null; this.pickActive = false; this.close(); this.np = null; set({ screen: 'none', modal: null }); }
  // ---------- тренировочное лобби: герой против манекенов вживую
  // слева сверху — «Предпоказ» вкл/выкл: вкл = автопоказ способностей по кругу, выкл = обычный режим как в игре
  lab(hero, state, on) {
    this.lob?.remove(); this.lob = null; this.close(); set({ screen: 'none', modal: null }); // боевой HUD (ui.battle) не сносим — он рисует плашки и док HP
    const h = HEROES[hero], L = SCHEMES[this.S.scheme].lab;
    const tg = (k, n) => `<button class="tg ${state[k] ? 'on' : ''}" data-t="${k}">${n}</button>`;
    const l = this.lob = $(`<div id="lab" style="--hc:${h.c}">
      <button class="tg labprev ${state.auto ? 'on' : ''}" title="Предпоказ: герой сам показывает способности. Выключи — и играй как в бою: WASD, мышь, клавиши">Предпоказ: ${state.auto ? 'вкл' : 'выкл'}</button>
      <div class="lab-heroes">${HERO_IDS.map(id => `<button class="hc ${id === hero ? 'on' : ''}" data-h="${id}" style="--hc:${HEROES[id].c}" title="${HEROES[id].n}"><img alt="" src="${this.img[id]}">${HEROES[id].isNew ? '<i class="new">NEW</i>' : ''}<b>${HEROES[id].n}</b></button>`).join('')}</div>
      <div class="lab-opts">${tg('slow', 'Замедление')}${tg('close', 'Крупный план')}${tg('shoot', 'Обстрел')}<button class="tg exit">← Выйти</button></div>
      <div class="lab-info"><h2>${h.n}</h2><div class="ttl">${h.t}</div><div class="role">${h.role} · ${h.hp || 54} HP · ${['', 'легко освоить', 'средняя сложность', 'сложный'][h.hard]}</div>${['A', 'Q', 'E', 'F', 'R'].map(k => { const a = h.kit[k]; return `<button class="ab ${k === 'R' ? 'ult' : ''}" data-k="${k}"><span class="ic">${icon(a.i)}</span><span><h3><kbd>${L[k]}</kbd>${a.n}<small>${k === 'A' ? 'ЛКМ' : num(a.cd) + ' с'}</small></h3><p>${spellDesc(hero, k)}</p></span></button>`; }).join('')}</div></div>`);
    this.r.append(l);
    l.querySelector('.lab-heroes').onclick = e => { const b = e.target.closest('.hc'); if (b) on.hero(b.dataset.h); };
    l.querySelector('.lab-opts').onclick = e => { const b = e.target.closest('.tg'); if (!b) return; if (b.classList.contains('exit')) return on.exit(); b.classList.toggle('on'); on.toggle(b.dataset.t); };
    const prev = l.querySelector('.labprev');
    prev.onclick = () => { on.toggle('auto'); const on2 = prev.classList.toggle('on'); prev.textContent = `Предпоказ: ${on2 ? 'вкл' : 'выкл'}`; };
    l.querySelector('.lab-info').onclick = e => { const b = e.target.closest('.ab'); if (b) { on.cast(b.dataset.k); b.blur(); } };
  }
  labFlash(k) { const b = this.lob?.querySelector(`.lab-info .ab[data-k="${k}"]`); if (!b || k === 'B') return; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
  // ---------- админ-панель: только при нике Negibkiy
  admin(srcBal) {
    const B = srcBal ? sanitizeBalance(srcBal) : getBalance(), v2 = n => +(+n).toFixed(3);
    const F = (p, l, v, st = 'any', base = 0, inv = 0) => `<label><span>${l}</span><input type="number" data-p="${p}" value="${v2(v)}" step="${st}"${base ? ` data-base="${base}"${inv ? ' data-inv="1"' : ''}` : ''}></label>`;
    const heroHtml = HERO_IDS.map((id, i) => {
      const h = HEROES[id], s = B.heroes[id];
      return `<details class="adm-h" style="--hc:${h.c}" ${i === 0 ? 'open' : ''}><summary><span class="adm-port"><img alt="" src="${this.img[id] || ''}"></span><span class="adm-hname"><b style="color:${h.c}">${h.n}</b><small>${h.t}</small></span><span class="adm-hstat">${s.hp} HP · ${v2(SPEED * s.speed)} м/с</span><span class="adm-chev">▾</span></summary><div class="adm-grid adm-stats">${F(`heroes.${id}.hp`, 'HP', s.hp, 1)}${F(`heroes.${id}.speed`, 'Скорость (м/с)', SPEED * s.speed, 'any', SPEED)}</div>` +
        SLOTS.map(k => { const mf = { dmg: 'Урон', rad: 'Радиус', kb: 'Отброс', spd: 'Скорость (снаряд/рывок)', dur: 'Длительность / задержка (с)' };
          return `<div class="adm-ab"><div class="adm-ab-h"><kbd>${k}</kbd><b>${esc(h.kit[k].n)}</b></div><p class="adm-d" data-desk="${id}.${k}">${spellDesc(id, k)}</p><div class="adm-grid">${F(`heroes.${id}.cd.${k}`, 'КД (с)', s.cd[k])}${pmRelevant(id, k).map(mk => { const bs = pmBase(id, k, mk), leap = mk === 'spd' && LEAPDUR.has(id + '.' + k), mul = s.mul[k][mk]; return F(`heroes.${id}.mul.${k}.${mk}`, leap ? 'Время прыжка (с)' : mf[mk], leap ? bs / mul : bs * mul, 'any', bs, leap ? 1 : 0); }).join('')}${F(`heroes.${id}.w.${k}`, 'Замах (с)', s.w[k])}${h.kit[k].pt ? F(`heroes.${id}.rng.${k}`, 'Дальность', s.rng[k]) : ''}</div></div>`; }).join('') + '</details>';
    }).join('');
    const c = this.open(`<div class="adm-head"><div><h2>Админ-панель</h2><p class="adm-sub">Баланс, который кнопка «Сохранить» сделает базовым для следующих игр (в онлайне — для всех игроков). У каждой способности показаны только параметры, которые на неё реально влияют, а описание под ней живёт от значений полей.</p></div><button class="adm-x closeadm" aria-label="Закрыть">✕</button></div>
      <label class="adm-find"><input id="admfind" type="search" placeholder="Найти героя или способность…" autocomplete="off"></label>
      <div class="adm-scroll">
      <section class="adm-card"><h3 class="adm-sec">Поле</h3><div class="adm-grid">${F('arena.ringsAdd', 'Круги: ± к базе', B.arena.ringsAdd, 1)}${F('arena.shrinkSpeed', 'Скорость распада ×', B.arena.shrinkSpeed)}${F('arena.shrinkStart', 'Распад через (с)', B.arena.shrinkStart)}${F('arena.warnDelay', 'Задержка обрушения плитки (с)', B.arena.warnDelay)}${F('arena.tileHp', 'HP плитки', B.arena.tileHp, 1)}${F('arena.propHp', 'HP декора / пропсов', B.arena.propHp, 1)}</div></section>
      <section class="adm-card"><h3 class="adm-sec">Руны в центре поля</h3><div class="adm-grid">${F('runes.hp', 'HP руны', B.runes.hp, 1)}${F('runes.heal', 'Лечение руны (+HP)', B.runes.heal, 1)}${F('runes.doubleT', 'Двойной урон руны (с)', B.runes.doubleT)}${F('runes.first', 'Первая руна через (с)', B.runes.first, 1)}${F('runes.every', 'Руны каждые (с)', B.runes.every, 1)}${F('blinkCd', 'Скачок (B): КД (с)', B.blinkCd)}</div></section>
      <h3 class="adm-sec adm-heroes">Персонажи</h3>${heroHtml}
      </div>
      <div class="adm-foot"><div id="admstat"></div><div class="adm-foot-btns"><button class="sec reset">Сбросить к исходному</button><button class="sec closeadm">Закрыть</button><button class="go save">Сохранить</button></div></div>`);
    c.querySelector('.box').classList.add('wide');
    const stat = c.querySelector('#admstat');
    const collect = () => { const o = {}; for (const inp of c.querySelectorAll('[data-p]')) { let t = o; const ps = inp.dataset.p.split('.'); for (let i = 0; i < ps.length - 1; i++) t = t[ps[i]] ??= {}; let v = parseFloat(inp.value); if (inp.dataset.base) { const bs = +inp.dataset.base; v = inp.dataset.inv ? bs / v : v / bs; } t[ps[ps.length - 1]] = v; } return sanitizeBalance(o); };
    c.querySelector('.save').onclick = () => {
      this.on.saveBalance?.(collect());
      stat.textContent = 'Сохранено как базовый баланс — применится со следующего раунда (в онлайне разошлётся всем игрокам).';
    };
    c.addEventListener('input', () => { const d = collect(); for (const el of c.querySelectorAll('[data-desk]')) { const [hid, k] = el.dataset.desk.split('.'); el.textContent = spellDesc(hid, k, d.heroes[hid].mul[k]); } }); // описание спелла живёт за значениями полей
    c.querySelector('.reset').onclick = () => { this.admin(defaultBalance()); };
    c.querySelectorAll('.closeadm').forEach(b => b.onclick = () => this.close());
    const find = c.querySelector('#admfind');
    find.oninput = () => { const q = find.value.trim().toLowerCase(); c.querySelectorAll('.adm-h').forEach(d => { const hit = !q || d.textContent.toLowerCase().includes(q); d.style.display = hit ? '' : 'none'; if (q) d.open = hit; }); };
  }
  // ---------- бой
  battle(M, me) {
    this.clear(); this.M = M; this.me = me; const h = HEROES[me.hero], L = SCHEMES[this.S.scheme].lab;
    this.hud = $(`<div id="hud" style="--hc:${h.c}"><div class="veil"></div><div class="plates"></div><div class="chips"></div><div class="clock"></div><div class="goal"></div><div class="feed"></div><div class="ban dg" hidden></div><div class="tip" hidden></div>
      <div class="dock"><div class="me-p"><img alt="" src="${this.img[me.hero]}"></div><div class="mid"><div class="hp"><u></u><i></i><b></b></div><div class="slots">${SL.map(k => `<button class="sl ${k}" data-k="${k}">${icon(k === 'B' ? BLINK.i : h.kit[k].i)}<kbd>${L[k]}</kbd><em></em>${k === 'A' ? '<span class="pips"><i></i><i></i><i></i><i></i></span>' : ''}</button>`).join('')}</div></div></div></div>`);
    this.r.append(this.hud); const q = s => this.hud.querySelector(s); this.e = { chips: q('.chips'), clock: q('.clock'), goal: q('.goal'), feed: q('.feed'), ban: q('.ban'), tip: q('.tip'), hp: q('.hp'), i: q('.hp i'), u: q('.hp u'), b: q('.hp b'), pl: q('.plates'), veil: q('.veil'), sl: Object.fromEntries(SL.map(k => [k, q('.sl.' + k)])), pips: [...this.hud.querySelectorAll('.pips i')] };
    this.e.goal.innerHTML = `<small>${M.players[0].tm ? 'Командный бой' : 'Каждый за себя'}</small>Раунд ${M.round} · до <b>${M.goal}</b> ${M.scoring === 'wins' ? 'побед' : pts(M.goal)}`; this.chips(); const sl = q('.slots');
    sl.onpointerover = e => { const b = e.target.closest('.sl'); if (!b) return; const k = b.dataset.k, a = k === 'B' ? BLINK : h.kit[k]; this.e.tip.hidden = false; this.e.tip.innerHTML = `<b>${a.n}</b><br>${k === 'B' ? a.d : spellDesc(me.hero, k)}`; }; sl.onpointerleave = () => { this.e.tip.hidden = true; }; sl.onclick = e => { const b = e.target.closest('.sl'); if (b && b.dataset.k !== 'A') this.on.arm(b.dataset.k); };
    this.np = new Map(); this.dm = []; this.last = {};
  }
  chip(p) { return `<div class="pc ${this.mine(p) ? 'me' : ''} ${p.u?.dead ? 'dead' : ''} ${p.gone ? 'gone' : ''}" style="--pc:${COLORS[p.color]}" title="${esc(p.name)}${p.gone ? ' — вышел из матча' : ''}"><img alt="" src="${this.img[p.hero]}">${p.gone ? '<i class="gone-x">✕</i>' : ''}${p.tm ? '' : `<b>${p.score}</b>`}</div>`; }
  chips() {
    const P = this.M.players, tm = P[0].tm;
    if (!tm) { this.e.chips.innerHTML = P.map(p => this.chip(p)).join(''); return; }
    const mine = this.me.team, side = t => P.filter(p => p.team === t), sc = t => side(t)[0]?.score ?? 0;
    this.e.chips.innerHTML = `<div class="team ally">${side(mine).map(p => this.chip(p)).join('')}</div><div class="vs"><b>${sc(mine)}</b><i>:</i><b>${sc(1 - mine)}</b></div><div class="team foe">${side(1 - mine).map(p => this.chip(p)).join('')}</div>`;
  }
  plate(u) { const rel = u === this.me ? 'me' : u.team === this.me.team ? 'ally' : ''; const el = $(`<div class="np ${rel}" style="--pc:${COLORS[u.p?.color] || '#ddd'}"><span class="s"></span><span class="n">${u === this.me ? 'Ты' : esc(u.name)}</span><div class="h"><i></i></div></div>`); this.e.pl.append(el); const o = { el, s: el.querySelector('.s'), i: el.querySelector('.h i') }; this.np.set(u, o); return o; }
  frame(w, proj, armed) { // раз в кадр
    const me = this.me, set = (k, v, f) => { if (this.last[k] !== v) { this.last[k] = v; f(v); } };
    for (const u of w.units) { if (u.own) continue; const o = this.np.get(u) || this.plate(u), vis = this.show && !u.dead && !u.falling && !u.hidden && !(u.team !== me.team && u.invis > 0 && u.reveal <= 0); if (o.v !== vis) { o.v = vis; o.el.style.display = vis ? '' : 'none'; } if (!vis) continue; const p = proj(u.x, 2.35 * 1 + u.y, u.z); o.el.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - 40).toFixed(1)}px)`; const hp = Math.max(0, u.hp / u.max).toFixed(3); if (o.hp !== hp) { o.hp = hp; o.i.style.transform = `scaleX(${hp})`; } const s = u.sleep > 0 ? 'Сон' : u.stun > 0 ? (u.ice ? 'Лёд' : u.lift > 0 ? 'Невесомость' : 'Оглушение') : u.root > 0 ? 'Обездвижен' : u.sil > 0 ? 'Немота' : u.disarm > 0 ? 'Без атаки' : u.confuse > 0 ? 'Путаница' : u.slowT > 0 && u.slowM < .75 ? 'Замедление' : ''; if (o.st !== s) { o.st = s; o.s.textContent = s; } }
    const hp = Math.max(0, me.hp); set('hp', Math.ceil(hp), v => { this.e.b.textContent = `${v} / ${me.max}`; this.e.i.style.transform = this.e.u.style.transform = `scaleX(${hp / me.max})`; this.e.hp.classList.toggle('low', hp / me.max < .3); });
    for (const k of SL) { const el = this.e.sl[k], lock = k === 'R' && w.time < ULT_AT, cd = Math.max(0, me.cd[k]), m = k === 'B' ? BLINK.cd : me.cdMax?.[k] || 1; let f = lock ? 1 : Math.min(1, cd / m); if (me.hero === 'noks' && k === 'A' && cd > 3) f = 1; const t = lock ? Math.ceil(ULT_AT - w.time) : cd > .05 && k !== 'A' ? (cd < 1 ? num(cd) : Math.ceil(cd)) : ''; set('f' + k, f.toFixed(2), v => el.style.setProperty('--cd', v)); set('t' + k, t, v => { el.querySelector('em').textContent = v; if (v === '' && this.last['p' + k]) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } this.last['p' + k] = v !== ''; }); set('o' + k, lock || (me.sil > 0 && k !== 'A' && k !== 'B') || (me.disarm > 0 && k === 'A'), v => el.classList.toggle('off', v)); set('a' + k, armed === k, v => el.classList.toggle('arm', v)); set('r' + k, !!me.recast[k], v => el.classList.toggle('re', v)); }
    set('pip', me.atkN, v => this.e.pips.forEach((p, i) => p.classList.toggle('x', i < v))); set('veil', me.dead ? 0 : me.falling ? .9 : hp / me.max < .3 ? .4 : 0, v => { this.e.veil.style.opacity = v; });
    const A = w.arena, T = Math.max(0, Math.ceil(A.shrinkStart - A.time)); set('clk', !w.live || T > 999 ? '' : T > 0 ? `Остров начнёт рушиться через ${T}` : A.sudden ? 'Земля рушится под ногами — не стой на месте!' : `Остров рушится: осталось ${Math.round(A.tiles.reduce((n, t) => n + (t.state === 'solid'), 0) / A.total * 100)}%`, v => { this.e.clock.textContent = v; this.e.clock.classList.toggle('hot', A.sudden); });
    for (let i = this.dm.length; i--;) { const d = this.dm[i]; d.t += 1 / 60; if (d.t > .8) { d.el.remove(); this.dm.splice(i, 1); continue; } const p = proj(d.x, d.y + d.t * 1.6, d.z); d.el.style.transform = `translate(${p.x + d.o}px,${p.y}px) translate(-50%,-50%) scale(${1 + Math.max(0, .12 - d.t) * 5})`; d.el.style.opacity = Math.min(1, (.8 - d.t) * 4); }
  }
  pop(u, v, c, s) { if (!this.np || this.dm.length > 40) return; const mine = u === this.me, pre = c === 'heal' ? '+' : c === 'double' ? '×' : ''; const m = this.dm.find(d => d.u === u && d.c === c && d.t < .12); if (m) { m.v += v; m.el.textContent = pre + num(m.v); return; } const el = $(`<div class="dm ${mine && c !== 'heal' ? 'me' : ''} ${c} ${v >= 5 ? 'big' : ''}">${pre}${num(v)}</div>`); this.e.pl.append(el); this.dm.push({ u, c, v, el, t: 0, x: u.x, y: 2.1 + u.y, z: u.z, o: (Math.random() - .5) * 34 }); }
  kill(u, by, cause) { const N = x => `<b style="--k:${COLORS[x.p?.color] || '#fff'}">${x === this.me ? 'Ты' : esc(x.name)}</b>`; const d = $(`<div>${by ? `${N(by)} ${cause === 'fall' ? 'сбросил' + (by === this.me ? ' вниз' : '') : 'убил'} ${u === this.me ? '<b style="--k:' + COLORS[this.me.p.color] + '">тебя</b>' : N(u)}` : `${N(u)} ${u === this.me ? 'упал сам' : 'падает в бездну'}`}</div>`); this.e.feed.append(d); while (this.e.feed.children.length > 5) this.e.feed.firstChild.remove(); setTimeout(() => d.remove(), 6000); this.chips(); }
  ban(t, sub = '', ms = 0) { const b = this.e.ban; clearTimeout(this.bt); if (!t) { b.hidden = true; return; } b.hidden = false; b.classList.remove('low'); b.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); this.bt = setTimeout(() => { if (ms) b.hidden = true; else b.classList.add('low'); }, ms || 1500); }
  press(k) { const el = this.e?.sl[k]; if (el) { el.classList.add('act'); setTimeout(() => el.classList.remove('act'), 110); } }
  // ---------- окна
  // оверлей — в body, а не в #ui: иначе React-меню (.menus, z-index 3) перекрывает весь #ui (z-index 2) вместе с панелью
  open(html) { this.close(); this.cov = $(`<div id="cover"><div class="box">${html}</div></div>`); document.body.append(this.cov); this.cov.onclick = e => { if (e.target === this.cov) this.close(); }; return this.cov; } close() { this.cov?.remove(); this.cov = null; if (getState().screen === 'pause') set({ screen: 'none', modal: null }); }
  focus(on) { if (on) { this.f?.remove(); this.f = null; } else if (!this.f) { this.f = $(`<div id="foc"><div><div class="dg">Игра не в фокусе</div>Кликни сюда, чтобы клавиши снова работали</div></div>`); this.r.append(this.f); } }
}
