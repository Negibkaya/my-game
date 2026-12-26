import { createRateLimiter, isChatMessage } from '../../../shared/chat';
import { WHEELS } from '../content/wheels';
import { BubbleLayer, type ScreenPoint } from './bubbles';
import { emotes, phrases } from './registry';
import { getChatState, setChatState } from './store';
import type { WheelItem } from './types';
import { speak } from './voice';

export interface Speaker<Unit> {
  unit: Unit | null;
  name: string;
  color: string;
}

/** Всё, что чату нужно от игры. Реализация — game/chat/chat-bridge.js. */
export interface ChatHost<Unit> {
  /** Идёт ли бой, в котором можно писать. */
  isActive(): boolean;
  /** Отправить своё сообщение: онлайн — на сервер, офлайн — сразу вернуть в receive(). */
  send(item: WheelItem): void;
  speaker(colorIndex: number): Speaker<Unit> | null;
  locate(unit: Unit): ScreenPoint | null;
  voiceVolume(): number;
  notify(text: string): void;
}

const LINE_MS = 9000;
const MAX_LINES = 6;

export class ChatController<Unit = unknown> {
  private readonly bubbles = new BubbleLayer<Unit>();
  private readonly allow = createRateLimiter();
  private lineKey = 0;

  constructor(private readonly host: ChatHost<Unit>) {
    addEventListener('blur', () => this.closeWheel(false));
  }

  // ---------- колесо ----------
  openWheel(action: string, x: number, y: number) {
    const def = WHEELS.find(w => w.action === action);
    if (!def || !this.host.isActive() || getChatState().wheel) return false;
    // колесо целиком в пределах экрана
    const clamp = (v: number, size: number) => Math.max(Math.min(190, size / 2), Math.min(size - Math.min(190, size / 2), v));
    setChatState({ wheel: { def, x: clamp(x, innerWidth), y: clamp(y, innerHeight), page: 0 } });
    return true;
  }

  isWheelOpen(action?: string) {
    const wheel = getChatState().wheel;
    return !!wheel && (!action || wheel.def.action === action);
  }

  /** commit = true — отправить сектор, на который наведён курсор. */
  closeWheel(commit: boolean, item: WheelItem | null = this.hovered) {
    if (!getChatState().wheel) return;
    setChatState({ wheel: null });
    this.hovered = null;
    if (commit && item) this.say(item);
  }

  /** Сектор под курсором — сообщает компонент колеса. */
  hovered: WheelItem | null = null;

  // ---------- сообщения ----------
  say(item: WheelItem) {
    if (!this.host.isActive()) return;
    if (!this.allow()) {
      this.host.notify('Не так быстро: чат остывает.');
      return;
    }
    this.host.send(item);
  }

  /** Входящее сообщение (своё эхо, другой игрок или бот). Незнакомые id молча пропускаются. */
  receive(colorIndex: number, { kind, id }: WheelItem) {
    if (!isChatMessage(kind, id) || !this.host.isActive()) return;
    const speaker = this.host.speaker(colorIndex);
    if (!speaker) return;
    if (kind === 'phrase') {
      const phrase = phrases.get(id);
      if (!phrase) return;
      this.addLine(speaker.name, speaker.color, phrase.text);
      speak(phrase, this.host.voiceVolume());
    } else {
      const emote = emotes.get(id);
      if (emote && speaker.unit) this.bubbles.show(speaker.unit, emote);
    }
  }

  // ---------- жизненный цикл ----------
  /** Раз в кадр. */
  update(inset: boolean) {
    const active = this.host.isActive();
    const state = getChatState();
    if (state.active !== active || state.inset !== inset) setChatState({ active, inset });
    if (!active && state.wheel) this.closeWheel(false);
    this.bubbles.update(unit => this.host.locate(unit));
  }

  /** Новый раунд или выход из боя: пузыри убираем, при keepLog = false — и историю. */
  reset(keepLog = true) {
    this.bubbles.clear();
    this.closeWheel(false);
    if (!keepLog) setChatState({ lines: [] });
  }

  private addLine(author: string, color: string, text: string) {
    const key = ++this.lineKey;
    setChatState({ lines: [...getChatState().lines, { key, author, color, text }].slice(-MAX_LINES) });
    setTimeout(() => setChatState({ lines: getChatState().lines.filter(l => l.key !== key) }), LINE_MS);
  }
}
