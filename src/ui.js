import { HEROES, HERO_IDS, BLINK } from './heroes.js'; import { SCHEMES } from './input.js'; import { icon } from './icons.js'; import { LEVELS } from './ai.js'; import { ULT_AT, SPEED } from './world.js';
import { getBalance, sanitizeBalance, defaultBalance, SLOTS, pmRelevant, pmBase, LEAPDUR, spellDesc } from './balance.js';
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); const SL = ['A', 'Q', 'E', 'F', 'R', 'B']; const num = n => String(+n.toFixed(1)).replace('.', ',');
export const PCOL = ['#7fe08a', '#ff6a55', '#5fb4ff', '#ffc94d', '#c48cff', '#ff9ad0'];
export const pts = n => n % 10 === 1 && n % 100 !== 11 ? 'очко' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'очка' : 'очков';
export class UI {
  constructor(root, S) { this.r = root; this.S = S; this.img = {}; this.tested = new Set(); }
  seg(k, label, opts) { return `<div class="opt" data-k="${k}"><label>${label}</label><div class="seg">${opts.map(([v, n]) => `<button data-v="${v}" class="${String(this.S[k]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`; }
  bind(el, cb) { el.addEventListener('click', e => { const b = e.target.closest('.seg button'); if (!b) return; const o = b.closest('.opt'), k = o.dataset.k, v = b.dataset.v; this.S[k] = isNaN(+v) ? v : +v; o.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); this.on.set(k); cb?.(k); }); }
  // ---------- лобби / выбор героя между раундами
  lobby(match) {
    this.clear(); const S = this.S, l = this.lob = $(`<div id="lobby"><div class="top"><h1 class="logo" aria-label="Обвал"><i>О</i><i>Б</i><i>В</i><i>А</i><i>Л</i></h1><p>${match ? `Раунд ${match.round + 1}. Можно сменить героя.` : 'Каждый сам за себя на острове, который разваливается под ногами. Побеждает последний, кто не упал.'}</p><div class="sp"></div>${match ? `<div class="scores">${match.players.map((p, i) => this.chip(p, i)).join('')}</div>` : ''}</div>
      <div class="heroes">${HERO_IDS.map(h => `<button class="hc" data-h="${h}" style="--hc:${HEROES[h].c}"><img alt="" src="${this.img[h]}">${HEROES[h].isNew ? '<i class="new">NEW</i>' : ''}<b>${HEROES[h].n}</b></button>`).join('')}</div><div class="stage"><button class="sec labbtn" title="Зайти в тренировочное лобби и пощупать героя вживую">▶ Тренировочное лобби</button><div class="keys"></div></div><div class="info"></div>
      <div class="bar">${match ? '' : this.seg('bots', 'Соперники', [1, 2, 3, 4, 5].map(n => [n, n])) + this.seg('level', 'Уровень ботов', Object.entries(LEVELS).map(([k, v]) => [k, v.n])) + this.seg('goal', 'Матч до', [[10, '10'], [20, '20'], [30, '30 очков']])}${match ? '<button class="sec quit">Выйти из матча</button>' : '<button class="sec mback">← Меню</button>'}<button class="go">${match ? 'Следующий раунд' : 'В бой'}</button></div></div>`);
    this.r.append(l); this.bind(l, k => { if (k === 'scheme') { this.info(); this.keys(); } });
    l.querySelector('.heroes').onclick = e => { const b = e.target.closest('.hc'); if (b) { S.hero = b.dataset.h; this.info(); this.on.hero(S.hero); } }; l.querySelector('.go').onclick = () => this.on.start(); l.querySelector('.labbtn').onclick = () => this.on.menu('labLobby'); if (match) l.querySelector('.quit').onclick = () => this.on.quit(); const mb = l.querySelector('.mback'); if (mb) mb.onclick = () => this.on.menu('back'); this.info(); this.keys();
  }
  // ---------- главное меню (фон — демо-бой ботов)
  menu() {
    this.clear(); const S = this.S;
    const m = this.menuEl = $(`<div id="menu"><div class="menu-col"><h1 class="logo big" aria-label="Обвал"><i>О</i><i>Б</i><i>В</i><i>А</i><i>Л</i></h1>
      <button class="mbtn prime" data-a="quick">Поиск онлайн</button>
      <button class="mbtn" data-a="lobby">Лобби</button>
      <div class="mpanel" hidden>
        <label>Твой ник<input id="pname" maxlength="16" placeholder="Игрок" value="${esc(S.name || '')}"></label>
        <div class="mrow"><button class="sec create">Создать лобби</button></div>
        <div class="mrow"><input id="code" maxlength="6" placeholder="Код лобби"><button class="sec join">Войти</button></div>
        ${this.seg('rsize', 'Игроков в матче', [2, 3, 4, 5, 6].map(n => [n, n]))}${this.seg('fillbots', 'Боты-заполнение', [['on', 'Да'], ['off', 'Нет']])}${this.seg('goal', 'Матч до', [[10, '10'], [20, '20'], [30, '30 очков']])}
        <div id="netmsg"></div><button class="sec qcancel" hidden>Отменить поиск</button>
      </div>
      <button class="mbtn" data-a="bots">Против ботов</button>
      <button class="mbtn gallery" data-a="lab">Тренировочное лобби</button>
      <div id="adminslot">${this.isAdmin() ? '<button class="mbtn adminbtn" data-a="admin">Админ-панель</button>' : ''}</div>
      <button class="mbtn" data-a="settings">Настройки</button>
      <p class="mfoot">Онлайн: «Поиск» подберёт матч, в «Лобби» можно создать своё и дать код друзьям. Без сети — всегда можно против ботов.</p></div></div>`);
    this.r.append(m); this.bind(m);
    const panel = m.querySelector('.mpanel'), nameIn = m.querySelector('#pname');
    nameIn.oninput = () => { S.name = nameIn.value; this.refreshAdmin(); };
    nameIn.onchange = () => { S.name = nameIn.value.trim(); this.on.set('name'); this.refreshAdmin(); };
    this.refreshAdmin();
    m.querySelector('[data-a=lobby]').onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) nameIn.focus(); };
    for (const a of ['quick', 'bots', 'settings', 'lab']) m.querySelector(`[data-a=${a}]`).onclick = () => this.on.menu(a);
    m.querySelector('.create').onclick = () => { S.name = nameIn.value.trim(); this.on.createRoom({ size: +S.rsize || 6, fill: S.fillbots === 'on', goal: +S.goal || 20 }); };
    m.querySelector('.join').onclick = () => { const code = m.querySelector('#code').value.trim().toUpperCase(); S.name = nameIn.value.trim(); if (code) this.on.joinRoom(code); else this.netMsg('Введи код лобби.'); };
    m.querySelector('.qcancel').onclick = () => this.on.cancelQueue();
  }
  queueUi(on, text) { const m = this.r.querySelector('#menu'); if (!m) return; const p = m.querySelector('.mpanel'); if (p) p.hidden = false; const e = m.querySelector('#netmsg'); if (e) e.textContent = text || ''; const b = m.querySelector('.qcancel'); if (b) b.hidden = !on; }
  netMsg(t) { const e = this.r.querySelector('#netmsg'); if (e) { e.textContent = t; return; } const p = this.r.querySelector('#menu .mpanel'); if (p) { p.hidden = false; const e2 = p.querySelector('#netmsg'); if (e2) e2.textContent = t; return; } if (this.hud) this.ban(t, '', 1800); else if (this.lob) { const e3 = this.lob.querySelector('#netmsg'); if (e3) e3.textContent = t; } }
  settings() {
    const c = this.open(`<h2>Настройки</h2><label>Твой ник<input id="sname" maxlength="16" placeholder="Игрок" value="${esc(this.S.name || '')}"></label>${this.seg('sound', 'Звук', [['on', 'Включён'], ['off', 'Выключен']])}${this.seg('gfx', 'Графика', [['high', 'Высокая'], ['low', 'Быстрая']])}<div class="row"><button class="go">Готово</button></div>`);
    this.bind(c); const inp = c.querySelector('#sname');
    inp.oninput = () => { this.S.name = inp.value; this.refreshAdmin(); };
    inp.onchange = () => { this.S.name = inp.value.trim(); this.on.set('name'); this.refreshAdmin(); };
    c.querySelector('.go').onclick = () => this.close();
  }
  // ---------- тренировочное лобби: герой против манекенов вживую
  // слева сверху — «Предпоказ» вкл/выкл: вкл = автопоказ способностей по кругу, выкл = обычный режим как в игре
  lab(hero, state, on) {
    this.lob?.remove(); this.lob = null; this.close(); // боевой HUD (ui.battle) не сносим — он рисует плашки и док HP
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
  // ---------- админ-панель: только при нике Negibkiy, кнопка — над «Настройки» в главном меню
  isAdmin() { return (this.S.name || '').trim().toLowerCase() === 'negibkiy'; }
  refreshAdmin() { const slot = this.r.querySelector('#adminslot'); if (!slot) return; slot.innerHTML = this.isAdmin() ? '<button class="mbtn adminbtn" data-a="admin">Админ-панель</button>' : ''; const b = slot.querySelector('button'); if (b) b.onclick = () => this.on.menu('admin'); }
  admin(srcBal) {
    const B = srcBal ? sanitizeBalance(srcBal) : getBalance(), v2 = n => +(+n).toFixed(3);
    const F = (p, l, v, st = 'any', base = 0, inv = 0) => `<label>${l}<input type="number" data-p="${p}" value="${v2(v)}" step="${st}"${base ? ` data-base="${base}"${inv ? ' data-inv="1"' : ''}` : ''}></label>`;
    const heroHtml = HERO_IDS.map((id, i) => {
      const h = HEROES[id], s = B.heroes[id];
      return `<details class="adm-h" ${i === 0 ? 'open' : ''}><summary><img alt="" src="${this.img[id] || ''}"><b style="color:${h.c}">${h.n}</b><span>${h.t}</span></summary><div class="adm-grid">${F(`heroes.${id}.hp`, 'HP', s.hp, 1)}${F(`heroes.${id}.speed`, 'Скорость передвижения (м/с)', SPEED * s.speed, 'any', SPEED)}</div>` +
        SLOTS.map(k => { const mf = { dmg: 'Урон', rad: 'Радиус', kb: 'Отброс', spd: 'Скорость снаряда/рывка', dur: 'Длительность/задержка (с)' };
          return `<div class="adm-ab"><b>${k} · ${esc(h.kit[k].n)}</b><p class="adm-d" data-desk="${id}.${k}">${spellDesc(id, k)}</p><div class="adm-grid">${F(`heroes.${id}.cd.${k}`, 'КД (с)', s.cd[k])}${pmRelevant(id, k).map(mk => { const bs = pmBase(id, k, mk), leap = mk === 'spd' && LEAPDUR.has(id + '.' + k), mul = s.mul[k][mk]; return F(`heroes.${id}.mul.${k}.${mk}`, leap ? 'Время прыжка (с)' : mf[mk], leap ? bs / mul : bs * mul, 'any', bs, leap ? 1 : 0); }).join('')}${F(`heroes.${id}.w.${k}`, 'Замах (с)', s.w[k])}${h.kit[k].pt ? F(`heroes.${id}.rng.${k}`, 'Дальность (до курсора)', s.rng[k]) : ''}</div></div>`; }).join('') + '</details>';
    }).join('');
    const c = this.open(`<h2>Админ-панель</h2><p style="color:var(--dim)">Баланс, который кнопка «Сохранить» сделает базовым для следующих игр (в онлайне — для всех игроков). У каждой способности показаны только параметры, которые на неё реально влияют.</p>
      <h3 class="adm-sec">Поле</h3><div class="adm-grid">${F('arena.ringsAdd', 'Начальные круги: ± к обычному', B.arena.ringsAdd, 1)}${F('arena.shrinkSpeed', 'Скорость распада ×', B.arena.shrinkSpeed)}${F('arena.shrinkStart', 'Распад начинается через (с)', B.arena.shrinkStart)}${F('arena.warnDelay', 'Задержка обрушения плитки (с)', B.arena.warnDelay)}${F('arena.tileHp', 'HP плитки', B.arena.tileHp, 1)}${F('arena.propHp', 'HP декора/пропсов', B.arena.propHp, 1)}</div>
      <h3 class="adm-sec">Руны (в центре поля)</h3><div class="adm-grid">${F('runes.hp', 'HP руны', B.runes.hp, 1)}${F('runes.heal', 'Лечение руны (+HP)', B.runes.heal, 1)}${F('runes.doubleT', 'Двойной урон руны (с)', B.runes.doubleT)}${F('runes.first', 'Первая руна через (с)', B.runes.first, 1)}${F('runes.every', 'Руны каждые (с)', B.runes.every, 1)}</div>
      ${F('blinkCd', 'Скачок (B): КД (с)', B.blinkCd)}
      <h3 class="adm-sec">Персонажи</h3>${heroHtml}
      <div id="admstat" style="color:var(--good);min-height:20px"></div>
      <div class="row"><button class="go save">Сохранить</button><button class="sec reset">Сбросить к исходному</button><button class="sec closeadm">Закрыть</button></div>`);
    c.querySelector('.box').classList.add('wide');
    const stat = c.querySelector('#admstat');
    const collect = () => { const o = {}; for (const inp of c.querySelectorAll('[data-p]')) { let t = o; const ps = inp.dataset.p.split('.'); for (let i = 0; i < ps.length - 1; i++) t = t[ps[i]] ??= {}; let v = parseFloat(inp.value); if (inp.dataset.base) { const bs = +inp.dataset.base; v = inp.dataset.inv ? bs / v : v / bs; } t[ps[ps.length - 1]] = v; } return sanitizeBalance(o); };
    c.querySelector('.save').onclick = () => {
      this.on.saveBalance?.(collect());
      stat.textContent = 'Сохранено как базовый баланс — применится со следующего раунда (в онлайне разошлётся всем игрокам).';
    };
    c.addEventListener('input', () => { const d = collect(); for (const el of c.querySelectorAll('[data-desk]')) { const [hid, k] = el.dataset.desk.split('.'); el.textContent = spellDesc(hid, k, d.heroes[hid].mul[k]); } }); // описание спелла живёт за значениями полей
    c.querySelector('.reset').onclick = () => { this.admin(defaultBalance()); };
    c.querySelector('.closeadm').onclick = () => this.close();
  }
  // ---------- онлайн: комната ожидания
  room(st) {
    this.pickActive = false;
    const rows = (st.players || []).map(p => `<div class="prow"><span>${esc(p.me ? 'Ты' : p.name)}${p.bot ? ' <small>(бот)</small>' : ''}${st.hostId && p.id === st.hostId ? ' 👑' : ''}</span><b>${st.phase === 'finished' ? (p.score ?? 0) : (p.bot ? 'бот' : 'в лобби')}</b></div>`).join('');
    const fin = st.phase === 'finished';
    const c = this.open(`<h2>${fin ? 'Матч окончен' : 'Лобби онлайн'}</h2>${fin ? '' : `<div class="roomcode">${esc(st.code || '')}</div><p style="text-align:center;color:var(--dim)">Дай этот код друзьям — пусть нажмут «Лобби → Войти»</p>`}<div>${rows || '<div class="prow">Пока пусто…</div>'}</div><p style="color:var(--dim)">${fin ? 'Создатель может запустить реванш.' : 'После старта — выбор героя с таймером 20 секунд.'}</p><div class="row"><button class="sec leave">Выйти</button>${st.isHost ? `<button class="go startm">${fin ? 'Реванш' : 'Начать матч'}</button>` : '<span>Ждём создателя…</span>'}</div>`);
    this.bind(c);
    c.querySelector('.leave').onclick = () => this.on.leaveOnline();
    const sb = c.querySelector('.startm'); if (sb) sb.onclick = () => this.on.roomStart();
  }
  // ---------- онлайн: выбор героя (плашки сверху + таймер)
  fmtT(s) { s = Math.max(0, Math.ceil(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  pickSlots(st) { return (st.players || []).map(p => `<div class="pslot ${p.me ? 'me' : ''}" title="${esc(p.name)}">${p.hero && this.img[p.hero] ? `<img alt="" src="${this.img[p.hero]}">` : '<div class="pempty">?</div>'}<b>${esc(p.me ? 'Ты' : p.name)}</b><span>${p.bot ? 'бот' : p.hero ? HEROES[p.hero].n : 'выбирает…'}</span>${p.score != null ? `<em>${p.score}</em>` : ''}</div>`).join(''); }
  pickScreen(st) {
    this.clear(); this.pickActive = st.phase === 'pick'; const S = this.S;
    const l = this.lob = $(`<div id="lobby"><div class="top"><h1 class="logo" aria-label="Обвал"><i>О</i><i>Б</i><i>В</i><i>А</i><i>Л</i></h1><div class="pickbar">${this.pickSlots(st)}</div><div id="netmsg"></div><div class="sp"></div><div class="ptimer">${st.phase === 'pick' ? this.fmtT(st.timeLeft) : '…'}</div></div>
      <div class="heroes">${HERO_IDS.map(h => `<button class="hc" data-h="${h}" style="--hc:${HEROES[h].c}"><img alt="" src="${this.img[h]}">${HEROES[h].isNew ? '<i class="new">NEW</i>' : ''}<b>${HEROES[h].n}</b></button>`).join('')}</div><div class="stage"><div class="keys"></div></div><div class="info"></div>
      <div class="bar"><span class="pinfo">${st.phase === 'waitingNext' ? 'Раунд окончен — ждём остальных…' : 'Выбери героя! Не успел за таймер — будет случайный.'}</span><div class="sp"></div>${st.isHost && st.phase === 'pick' ? '<button class="sec pstart">Старт</button>' : ''}<button class="sec pleave">Выйти</button></div></div>`);
    this.r.append(l);
    l.querySelector('.heroes').onclick = e => { const b = e.target.closest('.hc'); if (b) { S.hero = b.dataset.h; this.info(); this.on.pick(S.hero); } };
    l.querySelector('.pleave').onclick = () => this.on.leaveOnline();
    const sb = l.querySelector('.pstart'); if (sb) sb.onclick = () => this.on.pickStart();
    this.info(); this.keys();
  }
  pickUpdate(st) { if (!this.lob) return; this.pickSt = st; const bar = this.lob.querySelector('.pickbar'); if (bar) bar.innerHTML = this.pickSlots(st); const t = this.lob.querySelector('.ptimer'); if (t) t.textContent = st.timeLeft != null ? this.fmtT(st.timeLeft) : '…'; }
  mine(p) { return !p.bot && (!this.me || !p.u || p.u === this.me); }
  chip(p, i, dead) { return `<div class="pc ${this.mine(p) ? 'me' : ''} ${dead ? 'dead' : ''}" style="--pc:${PCOL[i]}" title="${esc(p.name)}"><img alt="" src="${this.img[p.hero]}"><b>${p.score}</b></div>`; }
  info() { const h = HEROES[this.S.hero], L = SCHEMES[this.S.scheme].lab, el = this.lob.querySelector('.info'); el.style.setProperty('--hc', h.c); el.scrollTop = 0; el.innerHTML = `<h2>${h.n}</h2><div class="ttl">${h.t}</div><div class="role">${h.role} · ${h.hp || 54} HP · ${['', 'легко освоить', 'средняя сложность', 'сложный'][h.hard]}</div>` + ['A', 'Q', 'E', 'F', 'R'].map(k => { const a = h.kit[k]; return `<button class="ab ${k === 'R' ? 'ult' : ''}" data-k="${k}"><span class="ic">${icon(a.i)}</span><span><h3><kbd>${L[k]}</kbd>${a.n}<small>${k === 'A' ? '' : num(a.cd) + ' с'}</small></h3><p>${spellDesc(this.S.hero, k)}</p></span></button>`; }).join(''); el.onclick = e => { const b = e.target.closest('.ab'); if (b) this.on.demo(b.dataset.k); }; this.lob.querySelectorAll('.hc').forEach(b => b.classList.toggle('on', b.dataset.h === this.S.hero)); }
  keys() { const K = [['KeyW', 'W'], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyQ', 'Q'], ['KeyE', 'E'], ['KeyF', 'F'], ['KeyR', 'R'], ['Space', 'Пробел']]; const el = this.lob.querySelector('.keys'); el.innerHTML = `<span>Проверь клавиши:</span>` + K.map(([c, n]) => `<kbd data-c="${c}" class="${this.tested.has(c) ? 'ok' : ''}">${n}</kbd>`).join(''); }
  key(c, d) { if (d) this.tested.add(c); const k = this.lob?.querySelector(`[data-c="${c}"]`); if (k) { k.classList.toggle('dn', d); k.classList.add('ok'); } }
  clear() { this.lob?.remove(); this.hud?.remove(); this.menuEl?.remove(); this.lob = this.hud = this.menuEl = null; this.pickActive = false; this.close(); this.np = null; }
  // ---------- бой
  battle(M, me) {
    this.clear(); this.M = M; this.me = me; const h = HEROES[me.hero], L = SCHEMES[this.S.scheme].lab;
    this.hud = $(`<div id="hud" style="--hc:${h.c}"><div class="veil"></div><div class="plates"></div><div class="chips"></div><div class="clock"></div><div class="goal"></div><div class="feed"></div><div class="ban dg" hidden></div><div class="tip" hidden></div>
      <div class="dock"><div class="me-p"><img alt="" src="${this.img[me.hero]}"></div><div class="mid"><div class="hp"><u></u><i></i><b></b></div><div class="slots">${SL.map(k => `<button class="sl ${k}" data-k="${k}">${icon(k === 'B' ? BLINK.i : h.kit[k].i)}<kbd>${L[k]}</kbd><em></em>${k === 'A' ? '<span class="pips"><i></i><i></i><i></i><i></i></span>' : ''}</button>`).join('')}</div></div></div></div>`);
    this.r.append(this.hud); const q = s => this.hud.querySelector(s); this.e = { chips: q('.chips'), clock: q('.clock'), goal: q('.goal'), feed: q('.feed'), ban: q('.ban'), tip: q('.tip'), hp: q('.hp'), i: q('.hp i'), u: q('.hp u'), b: q('.hp b'), pl: q('.plates'), veil: q('.veil'), sl: Object.fromEntries(SL.map(k => [k, q('.sl.' + k)])), pips: [...this.hud.querySelectorAll('.pips i')] };
    this.e.goal.innerHTML = `Раунд ${M.round}<br>Цель: <b>${M.goal}</b> ${pts(M.goal)}`; this.chips(); const sl = q('.slots');
    sl.onpointerover = e => { const b = e.target.closest('.sl'); if (!b) return; const k = b.dataset.k, a = k === 'B' ? BLINK : h.kit[k]; this.e.tip.hidden = false; this.e.tip.innerHTML = `<b>${a.n}</b><br>${k === 'B' ? a.d : spellDesc(me.hero, k)}`; }; sl.onpointerleave = () => { this.e.tip.hidden = true; }; sl.onclick = e => { const b = e.target.closest('.sl'); if (b && b.dataset.k !== 'A') this.on.arm(b.dataset.k); };
    this.np = new Map(); this.dm = []; this.last = {};
  }
  chips() { this.e.chips.innerHTML = this.M.players.map((p, i) => this.chip(p, i, p.u?.dead)).join(''); }
  plate(u, i) { const el = $(`<div class="np ${u === this.me ? 'me' : ''}"><span class="s"></span>${u === this.me ? 'Ты' : esc(u.name)}<div class="h"><i></i></div></div>`); this.e.pl.append(el); const o = { el, s: el.querySelector('.s'), i: el.querySelector('.h i') }; this.np.set(u, o); return o; }
  frame(w, proj, armed) { // раз в кадр
    const me = this.me, set = (k, v, f) => { if (this.last[k] !== v) { this.last[k] = v; f(v); } };
    for (const u of w.units) { if (u.own) continue; const o = this.np.get(u) || this.plate(u), vis = this.show && !u.dead && !u.falling && !u.hidden && !(u !== me && u.invis > 0 && u.reveal <= 0); if (o.v !== vis) { o.v = vis; o.el.style.display = vis ? '' : 'none'; } if (!vis) continue; const p = proj(u.x, 2.35 * 1 + u.y, u.z); o.el.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - 40).toFixed(1)}px)`; const hp = Math.max(0, u.hp / u.max).toFixed(3); if (o.hp !== hp) { o.hp = hp; o.i.style.transform = `scaleX(${hp})`; } const s = u.sleep > 0 ? 'Сон' : u.stun > 0 ? (u.ice ? 'Лёд' : u.lift > 0 ? 'Невесомость' : 'Оглушение') : u.root > 0 ? 'Обездвижен' : u.sil > 0 ? 'Немота' : u.disarm > 0 ? 'Без атаки' : u.confuse > 0 ? 'Путаница' : u.slowT > 0 && u.slowM < .75 ? 'Замедление' : ''; if (o.st !== s) { o.st = s; o.s.textContent = s; } }
    const hp = Math.max(0, me.hp); set('hp', Math.ceil(hp), v => { this.e.b.textContent = `${v} / ${me.max}`; this.e.i.style.transform = this.e.u.style.transform = `scaleX(${hp / me.max})`; this.e.hp.classList.toggle('low', hp / me.max < .3); });
    for (const k of SL) { const el = this.e.sl[k], lock = k === 'R' && w.time < ULT_AT, cd = Math.max(0, me.cd[k]), m = k === 'B' ? BLINK.cd : me.cdMax?.[k] || 1; let f = lock ? 1 : Math.min(1, cd / m); if (me.hero === 'noks' && k === 'A' && cd > 3) f = 1; const t = lock ? Math.ceil(ULT_AT - w.time) : cd > .05 && k !== 'A' ? (cd < 1 ? num(cd) : Math.ceil(cd)) : ''; set('f' + k, f.toFixed(2), v => el.style.setProperty('--cd', v)); set('t' + k, t, v => { el.querySelector('em').textContent = v; if (v === '' && this.last['p' + k]) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } this.last['p' + k] = v !== ''; }); set('o' + k, lock || (me.sil > 0 && k !== 'A' && k !== 'B') || (me.disarm > 0 && k === 'A'), v => el.classList.toggle('off', v)); set('a' + k, armed === k, v => el.classList.toggle('arm', v)); set('r' + k, !!me.recast[k], v => el.classList.toggle('re', v)); }
    set('pip', me.atkN, v => this.e.pips.forEach((p, i) => p.classList.toggle('x', i < v))); set('veil', me.dead ? 0 : me.falling ? .9 : hp / me.max < .3 ? .4 : 0, v => { this.e.veil.style.opacity = v; });
    const A = w.arena, T = Math.max(0, Math.ceil(A.shrinkStart - A.time)); set('clk', !w.live || T > 999 ? '' : T > 0 ? `Остров начнёт рушиться через ${T}` : A.sudden ? 'Земля рушится под ногами — не стой на месте!' : `Остров рушится: осталось ${Math.round(A.tiles.reduce((n, t) => n + (t.state === 'solid'), 0) / A.total * 100)}%`, v => { this.e.clock.textContent = v; this.e.clock.classList.toggle('hot', A.sudden); });
    for (let i = this.dm.length; i--;) { const d = this.dm[i]; d.t += 1 / 60; if (d.t > .8) { d.el.remove(); this.dm.splice(i, 1); continue; } const p = proj(d.x, d.y + d.t * 1.6, d.z); d.el.style.transform = `translate(${p.x + d.o}px,${p.y}px) translate(-50%,-50%) scale(${1 + Math.max(0, .12 - d.t) * 5})`; d.el.style.opacity = Math.min(1, (.8 - d.t) * 4); }
  }
  pop(u, v, c, s) { if (!this.np || this.dm.length > 40) return; const mine = u === this.me, pre = c === 'heal' ? '+' : c === 'double' ? '×' : ''; const m = this.dm.find(d => d.u === u && d.c === c && d.t < .12); if (m) { m.v += v; m.el.textContent = pre + num(m.v); return; } const el = $(`<div class="dm ${mine && c !== 'heal' ? 'me' : ''} ${c} ${v >= 5 ? 'big' : ''}">${pre}${num(v)}</div>`); this.e.pl.append(el); this.dm.push({ u, c, v, el, t: 0, x: u.x, y: 2.1 + u.y, z: u.z, o: (Math.random() - .5) * 34 }); }
  kill(u, by, cause) { const N = x => `<b style="--k:${PCOL[this.M.players.indexOf(x.p)]}">${x === this.me ? 'Ты' : esc(x.name)}</b>`; const d = $(`<div>${by ? `${N(by)} ${cause === 'fall' ? 'сбросил' + (by === this.me ? ' вниз' : '') : 'убил'} ${u === this.me ? '<b style="--k:' + PCOL[0] + '">тебя</b>' : N(u)}` : `${N(u)} ${u === this.me ? 'упал сам' : 'падает в бездну'}`}</div>`); this.e.feed.append(d); while (this.e.feed.children.length > 5) this.e.feed.firstChild.remove(); setTimeout(() => d.remove(), 6000); this.chips(); }
  ban(t, sub = '', ms = 0) { const b = this.e.ban; clearTimeout(this.bt); if (!t) { b.hidden = true; return; } b.hidden = false; b.classList.remove('low'); b.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); this.bt = setTimeout(() => { if (ms) b.hidden = true; else b.classList.add('low'); }, ms || 1500); }
  press(k) { const el = this.e?.sl[k]; if (el) { el.classList.add('act'); setTimeout(() => el.classList.remove('act'), 110); } }
  // ---------- окна
  open(html) { this.close(); this.cov = $(`<div id="cover"><div class="box">${html}</div></div>`); this.r.append(this.cov); return this.cov; } close() { this.cov?.remove(); this.cov = null; }
  pause() { const c = this.open(`<h2>Пауза</h2><p>${SCHEMES[this.S.scheme].help}. Клавиши работают в любой раскладке.</p>${this.seg('sound', 'Звук', [['on', 'Включён'], ['off', 'Выключен']])}${this.seg('gfx', 'Графика', [['high', 'Высокая'], ['low', 'Быстрая']])}<div class="row"><button class="go">Продолжить</button><button class="sec">Выйти в меню</button></div>`); this.bind(c, k => { if (k === 'scheme') { const L = SCHEMES[this.S.scheme].lab; for (const s of SL) this.e.sl[s].querySelector('kbd').textContent = L[s]; } }); c.querySelector('.go').onclick = () => this.on.resume(); c.querySelector('.sec').onclick = () => this.on.quit(); }
  result(M, win, final) { const P = [...M.players].sort((a, b) => b.score - a.score), meW = this.mine(win); const c = this.open(`<h2 class="dg">${final ? (meW ? 'Матч за тобой!' : `Матч выиграл ${esc(win.name)}`) : (meW ? 'Раунд за тобой!' : `Раунд за игроком ${esc(win.name)}`)}</h2><table class="tb">${P.map(p => `<tr class="${this.mine(p) ? 'me' : ''}"><td style="width:50px"><img alt="" src="${this.img[p.hero]}"></td><td>${this.mine(p) ? 'Ты' : esc(p.name)}, ${HEROES[p.hero].n}</td><td>Убийств: ${p.u.kills}<br>Урон: ${Math.round(p.u.dmgDone)}</td><td><span class="add" style="font:700 17px 'Sofia Sans Condensed'">+${p.score - p.prev}</span> ${p.score}</td></tr>`).join('')}</table>${!final && P[0].score >= M.goal ? `<p style="margin-top:12px">Лимит в ${M.goal} ${pts(M.goal)} взят. Чтобы забрать матч, лидеру осталось выиграть раунд.</p>` : ''}<div class="row"><button class="go">${final ? 'В меню' : 'Дальше'}</button></div>`); c.querySelector('.go').onclick = () => this.on.next(final); }
  focus(on) { if (on) { this.f?.remove(); this.f = null; } else if (!this.f) { this.f = $(`<div id="foc"><div><div class="dg">Игра не в фокусе</div>Кликни сюда, чтобы клавиши снова работали</div></div>`); this.r.append(this.f); } }
}
