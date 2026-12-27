import { HEROES, HERO_IDS } from '../../../content/heroes/index.js';
import { SPEED } from '../../../core/world/world.js';
import {
  getBalance,
  sanitizeBalance,
  defaultBalance,
  SLOTS,
  pmRelevant,
  pmBase,
  LEAPDUR,
  spellDesc,
  balanceToText,
  balanceFromText,
} from '../../../core/balance/balance.js';
import { esc } from '../dom.js';

/** Админ-панель баланса. Подмешивается в UI.prototype. */
export const adminMethods = {
  // ---------- админ-панель: только при нике Negibkiy
  admin(srcBal) {
    const B = srcBal ? sanitizeBalance(srcBal) : getBalance(),
      v2 = n => +(+n).toFixed(3);
    const F = (p, l, v, st = 'any', base = 0, inv = 0) =>
      `<label><span>${l}</span><input type="number" data-p="${p}" value="${v2(v)}" step="${st}"${base ? ` data-base="${base}"${inv ? ' data-inv="1"' : ''}` : ''}></label>`;
    const heroHtml = HERO_IDS.map((id, i) => {
      const h = HEROES[id],
        s = B.heroes[id];
      return (
        `<details class="adm-h" style="--hc:${h.c}" ${i === 0 ? 'open' : ''}><summary><span class="adm-port"><img alt="" src="${this.img[id] || ''}"></span><span class="adm-hname"><b style="color:${h.c}">${h.n}</b><small>${h.t}</small></span><span class="adm-hstat">${s.hp} HP · ${v2(SPEED * s.speed)} м/с</span><span class="adm-chev">▾</span></summary><div class="adm-grid adm-stats">${F(`heroes.${id}.hp`, 'HP', s.hp, 1)}${F(`heroes.${id}.speed`, 'Скорость (м/с)', SPEED * s.speed, 'any', SPEED)}</div>` +
        SLOTS.map(k => {
          const mf = { dmg: 'Урон', rad: 'Радиус', kb: 'Отброс', spd: 'Скорость (снаряд/рывок)', dur: 'Длительность / задержка (с)' };
          return `<div class="adm-ab"><div class="adm-ab-h"><kbd>${k}</kbd><b>${esc(h.kit[k].n)}</b></div><p class="adm-d" data-desk="${id}.${k}">${spellDesc(id, k)}</p><div class="adm-grid">${F(`heroes.${id}.cd.${k}`, 'КД (с)', s.cd[k])}${pmRelevant(
            id,
            k,
          )
            .map(mk => {
              const bs = pmBase(id, k, mk),
                leap = mk === 'spd' && LEAPDUR.has(id + '.' + k),
                mul = s.mul[k][mk];
              return F(
                `heroes.${id}.mul.${k}.${mk}`,
                leap ? 'Время прыжка (с)' : mf[mk],
                leap ? bs / mul : bs * mul,
                'any',
                bs,
                leap ? 1 : 0,
              );
            })
            .join(
              '',
            )}${F(`heroes.${id}.w.${k}`, 'Замах (с)', s.w[k])}${h.kit[k].pt ? F(`heroes.${id}.rng.${k}`, 'Дальность', s.rng[k]) : ''}</div></div>`;
        }).join('') +
        '</details>'
      );
    }).join('');
    const c = this
      .open(`<div class="adm-head"><div><h2>Админ-панель</h2><p class="adm-sub">Правки применяются только у тебя до перезапуска игры; в онлайне не применяются и никому не рассылаются. Нужен постоянный результат — скачай .txt и отдай агенту в код. У каждой способности показаны только параметры, которые на неё реально влияют, а описание под ней живёт от значений полей.</p></div><button class="adm-x closeadm" aria-label="Закрыть">✕</button></div>
      <label class="adm-find"><input id="admfind" type="search" placeholder="Найти героя или способность…" autocomplete="off"></label>
      <div class="adm-scroll">
      <section class="adm-card"><h3 class="adm-sec">Поле</h3><div class="adm-grid">${F('arena.ringsAdd', 'Круги: ± к базе', B.arena.ringsAdd, 1)}${F('arena.shrinkSpeed', 'Скорость распада ×', B.arena.shrinkSpeed)}${F('arena.shrinkStart', 'Распад через (с)', B.arena.shrinkStart)}${F('arena.warnDelay', 'Задержка обрушения плитки (с)', B.arena.warnDelay)}${F('arena.tileHp', 'HP плитки', B.arena.tileHp, 1)}${F('arena.propHp', 'HP декора / пропсов', B.arena.propHp, 1)}${F('arena.treeHp', 'HP дерева', B.arena.treeHp, 1)}${F('arena.crateHp', 'HP ящика (атак)', B.arena.crateHp, 1)}</div></section>
      <section class="adm-card"><h3 class="adm-sec">Руны в центре поля</h3><div class="adm-grid">${F('runes.hp', 'HP руны', B.runes.hp, 1)}${F('runes.heal', 'Лечение руны (+HP)', B.runes.heal, 1)}${F('runes.doubleT', 'Двойной урон руны (с)', B.runes.doubleT)}${F('runes.first', 'Первая руна через (с)', B.runes.first, 1)}${F('runes.every', 'Руны каждые (с)', B.runes.every, 1)}${F('blinkCd', 'Скачок (B): КД (с)', B.blinkCd)}</div></section>
      <h3 class="adm-sec adm-heroes">Персонажи</h3>${heroHtml}
      </div>
      <div class="adm-foot"><div id="admstat"></div><div class="adm-foot-btns"><button class="sec export">Скачать .txt</button><button class="sec import">Загрузить .txt</button><input type="file" class="importfile" accept=".txt" hidden><button class="sec reset">Сбросить к исходному</button><button class="sec closeadm">Закрыть</button><button class="go save">Сохранить</button></div></div>`);
    c.querySelector('.box').classList.add('wide');
    const stat = c.querySelector('#admstat');
    const collect = () => {
      const o = {};
      for (const inp of c.querySelectorAll('[data-p]')) {
        let t = o;
        const ps = inp.dataset.p.split('.');
        for (let i = 0; i < ps.length - 1; i++) t = t[ps[i]] ??= {};
        let v = parseFloat(inp.value);
        if (inp.dataset.base) {
          const bs = +inp.dataset.base;
          v = inp.dataset.inv ? bs / v : v / bs;
        }
        t[ps[ps.length - 1]] = v;
      }
      return sanitizeBalance(o);
    };
    c.querySelector('.save').onclick = () => {
      stat.textContent =
        this.on.saveBalance?.(collect()) === false
          ? 'В онлайне правки не применяются: там баланс только из кода.'
          : 'Применено локально до перезапуска игры. Экспорт .txt — для постоянного переноса в код.';
    };
    c.addEventListener('input', () => {
      const d = collect();
      for (const el of c.querySelectorAll('[data-desk]')) {
        const [hid, k] = el.dataset.desk.split('.');
        el.textContent = spellDesc(hid, k, d.heroes[hid].mul[k]);
      }
    }); // описание спелла живёт за значениями полей
    c.querySelector('.reset').onclick = () => {
      this.admin(defaultBalance());
    };
    c.querySelector('.export').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([balanceToText(collect())], { type: 'text/plain' }));
      a.download = 'balance.txt';
      a.click();
      URL.revokeObjectURL(a.href);
    };
    const impFile = c.querySelector('.importfile');
    c.querySelector('.import').onclick = () => impFile.click();
    impFile.onchange = async () => {
      try {
        this.admin(balanceFromText(await impFile.files[0].text()));
      } catch {
        stat.textContent = 'Не удалось прочитать файл баланса.';
      }
    };
    c.querySelectorAll('.closeadm').forEach(b => (b.onclick = () => this.close()));
    const find = c.querySelector('#admfind');
    find.oninput = () => {
      const q = find.value.trim().toLowerCase();
      c.querySelectorAll('.adm-h').forEach(d => {
        const hit = !q || d.textContent.toLowerCase().includes(q);
        d.style.display = hit ? '' : 'none';
        if (q) d.open = hit;
      });
    };
  },
};
