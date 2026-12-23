// Ввод по ФИЗИЧЕСКИМ клавишам (event.code) — не зависит от раскладки (рус/англ) и Caps Lock.
const RU = { й: 'KeyQ', ц: 'KeyW', у: 'KeyE', к: 'KeyR', ф: 'KeyA', ы: 'KeyS', в: 'KeyD', а: 'KeyF', q: 'KeyQ', w: 'KeyW', e: 'KeyE', r: 'KeyR', a: 'KeyA', s: 'KeyS', d: 'KeyD', f: 'KeyF', ' ': 'Space', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight', escape: 'Escape', enter: 'Enter', shift: 'ShiftLeft', 1: 'Digit1', 2: 'Digit2', 3: 'Digit3', 4: 'Digit4' };
export const codeOf = e => (e.code && e.code !== 'Unidentified') ? e.code : (RU[(e.key || '').toLowerCase()] || '');
export const SCHEMES = {
  wasd: { n: 'WASD', move: { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, slots: { Q: ['KeyQ', 'Digit1'], E: ['KeyE', 'Digit2'], F: ['KeyF', 'Digit3', 'ShiftLeft'], R: ['KeyR', 'Digit4'], B: ['Space'] }, lab: { A: 'ЛКМ', Q: 'Q', E: 'E', F: 'F', R: 'R', B: '␣' }, help: 'WASD — бег, мышь — прицел, ЛКМ — атака, Q E F R — способности, Пробел — скачок' },
};
export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.mouse = { x: 0, y: 0, l: false, r: false, seen: false }; this.scheme = 'wasd'; this.active = false; this.onSlot = () => { }; this.onKey = () => { }; this.onAny = () => { }; this.onFocus = () => { }; this.armed = null; this.canvas = canvas;
    const GAME = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Digit1', 'Digit2', 'Digit3', 'Digit4']);
    addEventListener('keydown', e => {
      const c = codeOf(e); if (!c) return; if (this.active && GAME.has(c) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      const first = !this.keys.has(c); this.keys.add(c); this.onAny(c, true); if (e.repeat || !first) return; if (this.onKey(c, e)) return;
      if (this.active) for (const [s, l] of Object.entries(SCHEMES[this.scheme].slots)) if (l.includes(c)) { this.armed = null; this.onSlot(s); }
    }, true);
    addEventListener('keyup', e => { const c = codeOf(e); this.keys.delete(c); this.onAny(c, false); }, true);
    const drop = () => { for (const c of this.keys) this.onAny(c, false); this.keys.clear(); this.mouse.l = this.mouse.r = this.mouse.lt = this.mouse.rt = false; };
    addEventListener('blur', () => { drop(); this.onFocus(false); }); addEventListener('focus', () => this.onFocus(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
    addEventListener('pointermove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.seen = true; });
    addEventListener('pointerdown', e => { window.focus(); if (!document.hasFocus() || document.activeElement !== document.body) { document.activeElement?.blur?.(); canvas.focus({ preventScroll: true }); } this.onFocus(true); this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (e.target !== canvas) return; e.preventDefault(); if (e.button === 0) { if (this.armed) { const s = this.armed; this.armed = null; this.onSlot(s); } else this.mouse.l = this.mouse.lt = true; } if (e.button === 2) { this.mouse.r = this.mouse.rt = true; } });
    addEventListener('pointerup', e => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    addEventListener('contextmenu', e => e.preventDefault());
  }
  dir() { let x = 0, y = 0; for (const [c, d] of Object.entries(SCHEMES[this.scheme].move)) if (this.keys.has(c)) { x += d[0]; y += d[1]; } return { x: Math.sign(x), y: Math.sign(y) }; }
}
