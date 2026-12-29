import { HEROES, HERO_IDS } from '../../../content/heroes/index.js';
import { skinsOf, skinKey } from '../../../content/skins.js';
import { SCHEMES } from '../../../engine/input/input.js';
import { icon } from '../icons.js';
import { spellDesc } from '../../../core/balance/balance.js';
import { set } from '../../../services/store/ui-store.js';
import { $, num } from '../dom.js';

/** Панель тренировочного лобби. Подмешивается в UI.prototype. */
export const trainingLabMethods = {
  // ---------- тренировочное лобби: герой против манекенов вживую
  // слева сверху — «Предпоказ» вкл/выкл: вкл = автопоказ способностей по кругу, выкл = обычный режим как в игре
  lab(hero, state, on) {
    this.lob?.remove();
    this.lob = null;
    this.close();
    set({ screen: 'none', modal: null }); // боевой HUD (ui.battle) не сносим — он рисует плашки и док HP
    const h = HEROES[hero],
      L = SCHEMES[this.S.scheme].lab;
    const tg = (k, n) => `<button class="tg ${state[k] ? 'on' : ''}" data-t="${k}">${n}</button>`;
    const l = (this.lob = $(`<div id="lab" style="--hc:${h.c}">
      <button class="tg labprev ${state.auto ? 'on' : ''}" title="Предпоказ: герой сам показывает способности. Выключи — и играй как в бою: WASD, мышь, клавиши">Предпоказ: ${state.auto ? 'вкл' : 'выкл'}</button>
      <div class="lab-heroes">${HERO_IDS.map(id => `<button class="hc ${id === hero ? 'on' : ''}" data-h="${id}" style="--hc:${HEROES[id].c}" title="${HEROES[id].n}"><img alt="" src="${this.img[id]}">${HEROES[id].isNew ? '<i class="new">NEW</i>' : ''}<b>${HEROES[id].n}</b></button>`).join('')}</div>
      <div class="lab-opts">${tg('slow', 'Замедление')}${tg('close', 'Крупный план')}${tg('shoot', 'Обстрел')}<button class="tg exit">← Выйти</button></div>
      <div class="lab-info"><h2>${h.n}</h2><div class="ttl">${h.t}</div><div class="role">${h.role} · ${h.hp || 54} HP · ${['', 'легко освоить', 'средняя сложность', 'сложный'][h.hard]}</div>${skinsOf(hero).length > 1 ? `<div class="lab-skins">${skinsOf(hero)
        .map(s => `<button class="sk ${s.id === (this.S.skins[hero] || '') ? 'on' : ''}" data-sk="${s.id}" style="--sc:${s.c}" title="${s.rarity}"><img alt="" src="${this.img[skinKey(hero, s.id)]}"><span>${s.n}</span></button>`)
        .join('')}</div>` : ''}${[
        'A',
        'Q',
        'E',
        'F',
        'R',
      ]
        .map(k => {
          const a = h.kit[k];
          return `<button class="ab ${k === 'R' ? 'ult' : ''}" data-k="${k}"><span class="ic">${icon(a.i)}</span><span><h3><kbd>${L[k]}</kbd>${a.n}<small>${k === 'A' ? 'ЛКМ' : num(a.cd) + ' с'}</small></h3><p>${spellDesc(hero, k)}</p></span></button>`;
        })
        .join('')}</div></div>`));
    this.r.append(l);
    l.querySelector('.lab-heroes').onclick = e => {
      const b = e.target.closest('.hc');
      if (b) on.hero(b.dataset.h);
    };
    l.querySelector('.lab-opts').onclick = e => {
      const b = e.target.closest('.tg');
      if (!b) return;
      if (b.classList.contains('exit')) return on.exit();
      b.classList.toggle('on');
      on.toggle(b.dataset.t);
    };
    const prev = l.querySelector('.labprev');
    prev.onclick = () => {
      on.toggle('auto');
      const on2 = prev.classList.toggle('on');
      prev.textContent = `Предпоказ: ${on2 ? 'вкл' : 'выкл'}`;
    };
    l.querySelector('.lab-info').onclick = e => {
      const sk = e.target.closest('.sk');
      if (sk) {
        l.querySelectorAll('.lab-skins .sk').forEach(x => x.classList.toggle('on', x === sk));
        on.skin(sk.dataset.sk);
        sk.blur();
        return;
      }
      const b = e.target.closest('.ab');
      if (b) {
        on.cast(b.dataset.k);
        b.blur();
      }
    };
  },
  labFlash(k) {
    const b = this.lob?.querySelector(`.lab-info .ab[data-k="${k}"]`);
    if (!b || k === 'B') return;
    b.classList.remove('hit');
    void b.offsetWidth;
    b.classList.add('hit');
  },
};
