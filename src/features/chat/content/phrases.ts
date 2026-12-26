import type { PhraseDef } from '../core/types';

/**
 * Фразы чата (озвучка пока выключена, см. core/voice.ts). Чтобы добавить новую — допиши строку: она сама появится в колесе.
 * Своя озвучка: `import gg from './audio/gg.mp3'` и `{ id: 'gg', ..., audio: gg }`.
 */
export const PHRASES: PhraseDef[] = [
  { id: 'hello', label: 'Привет!', text: 'Всем привет! Удачной игры!', pitch: 1.1 },
  { id: 'nice', label: 'Красиво!', text: 'Вот это красиво!', pitch: 1.2 },
  { id: 'oops', label: 'Упс…', text: 'Упс, это я не туда нажал.', pitch: 0.9 },
  { id: 'run', label: 'Беги!', text: 'Беги, пока остров не кончился!', rate: 1.25 },
  { id: 'help', label: 'Помоги!', text: 'Помогите, меня тут обижают!', pitch: 1.3, rate: 1.15 },
  { id: 'thanks', label: 'Спасибо', text: 'Спасибо, очень выручил!' },
  { id: 'easy', label: 'Изи', text: 'Это было слишком легко.', pitch: 0.8, rate: 0.9 },
  { id: 'gg', label: 'GG', text: 'Джи джи! Хорошая игра.' },
  { id: 'attack', label: 'В атаку!', text: 'Все вместе, в атаку!', rate: 1.2 },
  { id: 'fall', label: 'Под ноги!', text: 'Смотри под ноги, там обрыв!' },
];
