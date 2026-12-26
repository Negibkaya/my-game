import type { EmoteDef } from './types';

export interface ScreenPoint {
  x: number;
  y: number;
}

interface Bubble {
  el: HTMLDivElement;
  until: number;
}

const LIFETIME_MS = 3200;

/** Пузыри над персонажами. Чистый DOM: позиция обновляется каждый кадр, минуя React. */
export class BubbleLayer<Unit> {
  private root: HTMLDivElement | null = null;
  private readonly items = new Map<Unit, Bubble>();

  show(unit: Unit, emote: EmoteDef) {
    this.remove(unit);
    const el = document.createElement('div');
    el.className = 'chat-bubble';
    el.style.display = 'none';
    const body = document.createElement('div');
    body.className = 'chat-bubble-body';
    const art = document.createElement(emote.image ? 'img' : 'span');
    art.className = emote.animation ? `chat-anim-${emote.animation}` : '';
    if (art instanceof HTMLImageElement) {
      art.src = emote.image!;
      art.alt = emote.label;
    } else art.textContent = emote.emoji!;
    body.append(art);
    el.append(body);
    this.mount().append(el);
    this.items.set(unit, { el, until: performance.now() + LIFETIME_MS });
  }

  /** locate возвращает null, если персонажа сейчас не должно быть видно (невидимость, падение). */
  update(locate: (unit: Unit) => ScreenPoint | null) {
    const now = performance.now();
    for (const [unit, bubble] of this.items) {
      if (now > bubble.until) {
        this.remove(unit);
        continue;
      }
      const p = locate(unit);
      bubble.el.style.display = p ? '' : 'none';
      if (p) bubble.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    }
  }

  clear() {
    for (const unit of [...this.items.keys()]) this.remove(unit);
  }

  private remove(unit: Unit) {
    this.items.get(unit)?.el.remove();
    this.items.delete(unit);
  }

  private mount() {
    if (!this.root) {
      this.root = document.createElement('div');
      this.root.id = 'chat-bubbles';
      document.body.append(this.root);
    }
    return this.root;
  }
}
