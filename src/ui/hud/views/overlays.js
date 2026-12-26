import { $ } from '../dom.js';

/** Модальные окна и индикатор фокуса. Подмешивается в UI.prototype. */
export const overlaysMethods = {
  // ---------- окна
  // оверлей — в body, а не в #ui: иначе React-меню (.menus, z-index 3) перекрывает весь #ui (z-index 2) вместе с панелью
  open(html) {
    this.close();
    this.cov = $(`<div id="cover"><div class="box">${html}</div></div>`);
    document.body.append(this.cov);
    this.cov.onclick = e => {
      if (e.target === this.cov) this.close();
    };
    return this.cov;
  },
  focus(on) {
    if (on) {
      this.f?.remove();
      this.f = null;
    } else if (!this.f) {
      this.f = $(`<div id="foc"><div><div class="dg">Игра не в фокусе</div>Кликни сюда, чтобы клавиши снова работали</div></div>`);
      this.r.append(this.f);
    }
  },
};
