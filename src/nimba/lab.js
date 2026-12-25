// Тренировочное лобби: просмотрщик анимаций/эмоций Нимба («Лики»).
import { HEROES, HERO_IDS } from '../heroes.js';
import { MOODS } from './kits.js';

const ANIMS = [['idle', 'Покой'], ['walk', 'Ходьба'], ['run', 'Бег-полёт'], ['jump', 'Прыжок'], ['dash', 'Рывок'], ['A', 'Каст A'], ['Q', 'Каст Q'], ['E', 'Каст E'], ['F', 'Каст F'], ['R', 'Каст R'], ['hurt', 'Урон'], ['stun', 'Оглушение'], ['sleep', 'Сон'], ['lift', 'Подброс'], ['fall', 'Падение'], ['win', 'Победа'], ['dead', 'Гибель']];
const EMOTES = [['', 'Авто'], ['calm', '| |'], ['joy', '^ ^'], ['alert', '! !'], ['fury', '\\ /'], ['dream', '– –'], ['dead', '× ×']];

// состояние рига для выбранной анимации (зацикленно)
export function previewState(p, hero, dt) {
  p.t += dt; const t = p.t, st = { face: Math.PI / 4 + (p.turn ? p.spin += dt * .9 : p.spin), speed: 0, emote: p.emote || undefined, halo: 5 };
  let y = 0; const a = p.anim;
  if (a === 'walk') st.speed = 2; else if (a === 'run') st.speed = 5.4;
  else if (a === 'jump') { const c = t % 1.7; if (c < .85) { st.air = true; y = Math.sin(c / .85 * Math.PI) * 1.3; } }
  else if (a === 'dash') st.dash = t % 1.4 < .6;
  else if (a === 'hurt') st.hurt = t % .9 < .12;
  else if (a === 'stun') st.stun = true; else if (a === 'sleep') { st.stun = true; st.sleep = true; }
  else if (a === 'lift') { st.lift = true; y = 1; } else if (a === 'fall') { st.fall = true; y = .5; }
  else if (a === 'win') st.win = true; else if (a === 'dead') st.dead = t % 3 < 2.2;
  else if ('AQEFR'.includes(a)) {
    const ab = HEROES[hero].kit[a], [n, d0] = ab.act, w = Math.max(.25, ab.w), d = Math.max(d0, w + .4), c = t % (d + .6);
    if (c < d) st.act = { n, t: c, w, d };
  }
  return { st, y };
}

export function nimLabPanel(ui, hero, LB, on) {
  if (!ui.lob || !HEROES[hero].group) return;
  const P = LB.nim, H = HEROES[hero];
  const el = document.createElement('div'); el.id = 'nimlab'; el.style.setProperty('--hc', H.c);
  const btn = (attr, v, label, cur) => `<button class="tg ${cur === v ? 'on' : ''}" data-${attr}="${v}">${label}</button>`;
  el.innerHTML = `<div class="nf-head"><b>${H.full}</b><button class="tg nf-min">${P.min ? '▲' : '▼'}</button></div>
    <div class="nf-body" ${P.min ? 'hidden' : ''}><p>${H.concept} Эмоции по кругу: ${MOODS.map(m => m.n).join(' → ')}. <i>Пассивка «Парение»: полсекунды держится над пропастью.</i></p>
    <div class="nf-row"><label>Анимации</label>${btn('a', '', '✦ Спеллы вживую', P.anim || '')}${ANIMS.map(([v, n]) => btn('a', v, n, P.anim)).join('')}</div>
    <div class="nf-row"><label>Эмоции</label>${EMOTES.map(([v, n]) => btn('e', v, n, P.emote || '')).join('')}<button class="tg ${P.turn ? 'on' : ''}" data-turn="1">⟳ Вращать</button></div></div>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; b.blur();
    const d = b.dataset, mark = key => el.querySelectorAll(`[data-${key}]`).forEach(x => x.classList.toggle('on', x === b));
    if (b.classList.contains('nf-min')) { P.min = !P.min; el.querySelector('.nf-body').hidden = P.min; b.textContent = P.min ? '▲' : '▼'; return; }
    if (d.a !== undefined) { P.anim = d.a; P.t = 0; mark('a'); }
    else if (d.e !== undefined) { P.emote = d.e; mark('e'); if (!P.anim) { P.anim = 'idle'; el.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x.dataset.a === 'idle')); } }
    else if (d.turn) { P.turn = !P.turn; b.classList.toggle('on', P.turn); if (!P.anim) { P.anim = 'idle'; el.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x.dataset.a === 'idle')); } }
  });
  ui.lob.append(el);
}
// порядок в списке лобби: новые герои первыми, чтобы не искать
export const labOrder = () => [...HERO_IDS].sort((a, b) => !!HEROES[b].group - !!HEROES[a].group);
