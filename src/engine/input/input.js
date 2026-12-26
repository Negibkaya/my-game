// Ввод по ФИЗИЧЕСКИМ клавишам (event.code) — не зависит от раскладки (рус/англ) и Caps Lock.
const RU = {
  й: 'KeyQ',
  ц: 'KeyW',
  у: 'KeyE',
  к: 'KeyR',
  ф: 'KeyA',
  ы: 'KeyS',
  в: 'KeyD',
  а: 'KeyF',
  q: 'KeyQ',
  w: 'KeyW',
  е: 'KeyT',
  п: 'KeyG',
  t: 'KeyT',
  g: 'KeyG',
  e: 'KeyE',
  r: 'KeyR',
  a: 'KeyA',
  s: 'KeyS',
  d: 'KeyD',
  f: 'KeyF',
  ' ': 'Space',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  escape: 'Escape',
  enter: 'Enter',
  shift: 'ShiftLeft',
  1: 'Digit1',
  2: 'Digit2',
  3: 'Digit3',
  4: 'Digit4',
};
export const codeOf = e => (e.code && e.code !== 'Unidentified' ? e.code : RU[(e.key || '').toLowerCase()] || '');
// ---------- переназначаемые клавиши. Кнопки мыши — такие же коды: Mouse0 (ЛКМ), Mouse2 (ПКМ) и т. д.
export const ACTIONS = [
  { id: 'up', n: 'Движение вверх', g: 'Движение' },
  { id: 'down', n: 'Движение вниз', g: 'Движение' },
  { id: 'left', n: 'Движение влево', g: 'Движение' },
  { id: 'right', n: 'Движение вправо', g: 'Движение' },
  { id: 'move', n: 'Бежать к курсору', g: 'Движение' },
  { id: 'A', n: 'Обычная атака', g: 'Бой' },
  { id: 'Q', n: 'Способность 1', g: 'Бой' },
  { id: 'E', n: 'Способность 2', g: 'Бой' },
  { id: 'F', n: 'Способность 3', g: 'Бой' },
  { id: 'R', n: 'Ультимативная', g: 'Бой' },
  { id: 'B', n: 'Скачок', g: 'Бой' },
  { id: 'chatWheel', n: 'Колесо фраз (зажать)', g: 'Чат' },
  { id: 'emoteWheel', n: 'Колесо эмодзи (зажать)', g: 'Чат' },
  { id: 'zoomIn', n: 'Приблизить камеру', g: 'Камера и прочее' },
  { id: 'zoomOut', n: 'Отдалить камеру', g: 'Камера и прочее' },
  { id: 'mute', n: 'Вкл / выкл звук', g: 'Камера и прочее' },
  { id: 'skip', n: 'Перемотать раунд / далее', g: 'Камера и прочее' },
];
export const DEFAULT_BINDS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  move: ['Mouse2', ''],
  A: ['Mouse0', ''],
  Q: ['KeyQ', 'Digit1'],
  E: ['KeyE', 'Digit2'],
  F: ['KeyF', 'ShiftLeft'],
  R: ['KeyR', 'Digit4'],
  B: ['Space', ''],
  chatWheel: ['KeyT', ''],
  emoteWheel: ['KeyG', ''],
  zoomIn: ['Equal', 'NumpadAdd'],
  zoomOut: ['Minus', 'NumpadSubtract'],
  mute: ['KeyM', ''],
  skip: ['Enter', 'NumpadEnter'],
};
export const cloneBinds = b =>
  Object.fromEntries(ACTIONS.map(({ id }) => [id, Array.isArray(b?.[id]) ? [b[id][0] || '', b[id][1] || ''] : [...DEFAULT_BINDS[id]]]));
let binds = cloneBinds();
export const getBinds = () => binds;
export const setBinds = b => {
  binds = cloneBinds(b);
};
export const bound = (action, code) => !!code && binds[action].includes(code);
const NAMES = {
  Mouse0: 'ЛКМ',
  Mouse1: 'СКМ',
  Mouse2: 'ПКМ',
  Mouse3: 'Мышь 4',
  Mouse4: 'Мышь 5',
  Space: 'Пробел',
  ShiftLeft: 'Shift',
  ShiftRight: 'П. Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'П. Ctrl',
  AltLeft: 'Alt',
  AltRight: 'П. Alt',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Enter: 'Enter',
  NumpadEnter: 'Num Enter',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num −',
  Equal: '+',
  Minus: '−',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Backspace: '⌫',
};
export const keyLabel = c => (!c ? '—' : NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '));
const short = id => {
  const c = binds[id][0] || binds[id][1];
  return c === 'Space' ? '␣' : keyLabel(c);
};
export const SCHEMES = {
  wasd: {
    n: 'WASD',
    get lab() {
      return Object.fromEntries(['A', 'Q', 'E', 'F', 'R', 'B'].map(k => [k, short(k)]));
    },
    get help() {
      return `${['up', 'left', 'down', 'right'].map(short).join(' ')} — бег, мышь — прицел, ${short('A')} — атака, ${['Q', 'E', 'F', 'R'].map(short).join(' ')} — способности, ${keyLabel(binds.B[0] || binds.B[1])} — скачок, ${short('chatWheel')} / ${short('emoteWheel')} — чат`;
    },
  },
};
const SLOT_IDS = ['Q', 'E', 'F', 'R', 'B'],
  ZOOM = ['zoomIn', 'zoomOut'],
  HOLD = ['chatWheel', 'emoteWheel']; // действия «пока зажато»: сообщаем и нажатие, и отпускание
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, l: false, r: false, seen: false };
    this.scheme = 'wasd';
    this.active = false;
    this.onSlot = () => {};
    this.onKey = () => {};
    this.onZoom = () => {};
    this.onHold = () => {};
    this.onAny = () => {};
    this.onFocus = () => {};
    this.armed = null;
    this.canvas = canvas;
    this.capture = null;
    const isGame = c => c === 'Tab' || c === 'Space' || c.startsWith('Arrow') || Object.values(binds).some(l => l.includes(c));
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') && e.target.type !== 'range';
    const press = c => {
      // общий путь для клавиш и кнопок мыши
      if (!this.active) return;
      if (bound('A', c)) this.mouse.l = this.mouse.lt = true;
      if (bound('move', c)) this.mouse.r = this.mouse.rt = true;
      for (const h of HOLD) if (bound(h, c)) this.onHold(h, true);
      for (const z of ZOOM) if (bound(z, c)) this.onZoom(z === 'zoomIn' ? -1 : 1);
      for (const s of SLOT_IDS)
        if (bound(s, c)) {
          this.armed = null;
          this.onSlot(s);
        }
    };
    const release = c => {
      this.keys.delete(c);
      for (const h of HOLD) if (bound(h, c)) this.onHold(h, false);
      if (bound('A', c)) this.mouse.l = binds.A.some(k => this.keys.has(k));
      if (bound('move', c)) this.mouse.r = binds.move.some(k => this.keys.has(k));
    };
    addEventListener(
      'keydown',
      e => {
        const c = codeOf(e);
        if (!c) return;
        if (this.capture) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (!e.repeat) this.capture(c);
          return;
        }
        if (typing(e)) return;
        if (this.active && isGame(c) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
        const first = !this.keys.has(c);
        this.keys.add(c);
        this.onAny(c, true);
        if (e.repeat || !first) return;
        if (this.onKey(c, e)) return;
        press(c);
      },
      true,
    );
    addEventListener(
      'keyup',
      e => {
        const c = codeOf(e);
        release(c);
        this.onAny(c, false);
      },
      true,
    );
    const drop = () => {
      for (const c of this.keys) this.onAny(c, false);
      this.keys.clear();
      this.mouse.l = this.mouse.r = this.mouse.lt = this.mouse.rt = false;
    };
    addEventListener('blur', () => {
      drop();
      this.onFocus(false);
    });
    addEventListener('focus', () => this.onFocus(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) drop();
    });
    addEventListener('pointermove', e => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.seen = true;
    });
    // mouse-события (а не pointer): они приходят по каждой кнопке, даже когда другая уже зажата
    addEventListener(
      'mousedown',
      e => {
        const c = 'Mouse' + e.button;
        if (this.capture) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const eat = ev => {
            ev.preventDefault();
            ev.stopImmediatePropagation();
          };
          addEventListener('click', eat, { capture: true, once: true });
          setTimeout(() => removeEventListener('click', eat, true), 400);
          this.capture(c);
          return;
        }
        window.focus();
        this.onFocus(true);
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
        if (e.target !== canvas) return;
        e.preventDefault();
        document.activeElement?.blur?.();
        canvas.focus({ preventScroll: true });
        if (e.button === 0 && this.armed) {
          const s = this.armed;
          this.armed = null;
          this.onSlot(s);
          return;
        }
        this.keys.add(c);
        press(c);
      },
      true,
    );
    addEventListener('mouseup', e => {
      if (e.button > 2) e.preventDefault();
      release('Mouse' + e.button);
    });
    addEventListener('contextmenu', e => e.preventDefault());
  }
  attack() {
    const v = this.mouse.l || this.mouse.lt;
    this.mouse.lt = false;
    return v;
  }
  dir() {
    const held = id => binds[id].some(c => c && this.keys.has(c));
    return { x: held('right') - held('left'), y: held('up') - held('down') };
  }
}
