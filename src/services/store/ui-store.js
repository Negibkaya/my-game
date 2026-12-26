// Мост между игрой (ваниль + three.js) и React-меню.
let state = {
  ready: false,
  screen: 'none',
  modal: null,
  online: null,
  img: {},
  S: {},
  lobby: null,
  queue: null,
  hero: null,
  heroView: null, // герой, которого просто разглядывают (пик не меняется)
  result: null,
  toast: null,
  chat: null,
};
const subs = new Set();
export const getState = () => state;
export const subscribe = f => {
  subs.add(f);
  return () => subs.delete(f);
};
export const set = patch => {
  state = { ...state, ...patch };
  for (const f of subs) f();
};
let tt = 0;
export function toast(text, ms = 3600) {
  clearTimeout(tt);
  set({ toast: text ? { text, id: Date.now() } : null });
  if (text) tt = setTimeout(() => set({ toast: null }), ms);
}
export const api = {}; // действия, которые меню вызывает у игры (заполняет game.js)
