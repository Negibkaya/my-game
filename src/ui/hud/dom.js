/** DOM-утилиты и форматирование HUD. */

export const $ = h => {
  const t = document.createElement('template');
  t.innerHTML = h.trim();
  return t.content.firstChild;
};
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const SL = ['A', 'Q', 'E', 'F', 'R', 'B'];
export const num = n => String(+n.toFixed(1)).replace('.', ',');
export const pts = n =>
  n % 10 === 1 && n % 100 !== 11 ? 'очко' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'очка' : 'очков';
