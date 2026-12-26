import type { EmoteDef } from '../core/types';
import laugh from './stickers/laugh.gif';
import love from './stickers/love.gif';
import angry from './stickers/angry.svg';
import cry from './stickers/cry.svg';
import cool from './stickers/cool.svg';
import sleep from './stickers/sleep.svg';

/**
 * Эмодзи над персонажем. Два способа добавить:
 *  • обычный эмодзи одной строкой: { id: 'fire', label: 'Огонь', emoji: '🔥', animation: 'pulse' }
 *  • своя картинка (gif / webp / apng / svg / png): положи файл в ./stickers, импортируй и укажи image.
 */
export const EMOTES: EmoteDef[] = [
  { id: 'laugh', label: 'Ха-ха', image: laugh },
  { id: 'love', label: 'Обожаю', image: love },
  { id: 'angry', label: 'Злюсь', image: angry },
  { id: 'cry', label: 'Плак', image: cry },
  { id: 'cool', label: 'Круто', image: cool },
  { id: 'sleep', label: 'Скука', image: sleep },
  { id: 'fire', label: 'Огонь', emoji: '🔥', animation: 'pulse' },
  { id: 'skull', label: 'RIP', emoji: '💀', animation: 'shake' },
];
