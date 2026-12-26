import type { WheelDef } from './types';

export interface ChatLine {
  key: number;
  author: string;
  color: string;
  text: string;
}

export interface ChatState {
  /** Идёт бой: чат виден и доступен. */
  active: boolean;
  /** В тренировке слева панель героев — лог сдвигается. */
  inset: boolean;
  lines: ChatLine[];
  wheel: { def: WheelDef; x: number; y: number; page: number } | null;
}

let state: ChatState = { active: false, inset: false, lines: [], wheel: null };
const listeners = new Set<() => void>();

export const getChatState = () => state;
export const subscribeChat = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const setChatState = (patch: Partial<ChatState>) => {
  state = { ...state, ...patch };
  listeners.forEach(f => f());
};
