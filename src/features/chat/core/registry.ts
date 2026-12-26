import { EMOTES } from '../content/emotes';
import { PHRASES } from '../content/phrases';
import { CHAT_ID } from '../../../shared/chat';
import type { EmoteDef, PhraseDef } from './types';

/** Индекс контента по id. Ошибки в контенте (дубли, неверный id) видны сразу в консоли. */
function index<T extends { id: string }>(name: string, list: T[]): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const item of list) {
    if (!CHAT_ID.test(item.id) || map.has(item.id)) console.error(`[chat] ${name}: неверный или повторный id «${item.id}»`);
    map.set(item.id, item);
  }
  return map;
}

export const phrases: ReadonlyMap<string, PhraseDef> = index('phrases', PHRASES);
export const emotes: ReadonlyMap<string, EmoteDef> = index('emotes', EMOTES);
