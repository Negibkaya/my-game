import type { WheelDef, WheelItem } from '../core/types';
import { EMOTES } from './emotes';
import { PHRASES } from './phrases';

/**
 * Раскладка колёс. По умолчанию в колесо попадает весь контент своего типа; можно перечислить
 * вручную и смешивать фразы с эмодзи: [{ kind: 'phrase', id: 'gg' }, { kind: 'emote', id: 'fire' }].
 */
export const WHEELS: WheelDef[] = [
  { id: 'phrases', title: 'Фразы', action: 'chatWheel', items: PHRASES.map((p): WheelItem => ({ kind: 'phrase', id: p.id })) },
  { id: 'emotes', title: 'Эмодзи', action: 'emoteWheel', items: EMOTES.map((e): WheelItem => ({ kind: 'emote', id: e.id })) },
];
