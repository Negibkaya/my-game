import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Корень проекта (на уровень выше server/). */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PORT = process.env.PORT || 3000;
export const PICK_MS = 20000;
export const TURN_MS = 10000;
export const QUEUE_WAIT_MS = 12000;
export const IDLE_MS = 600;
export const RESULT_MS = 15000;
export const ROUND_MAX_TICKS = 60 * 600;
export const MAX_LATE = 15;
export const BOT_NAMES = [
  'Гроза района',
  'Мармелад',
  'Тётя Зина',
  'Кирпич',
  'Шпрот',
  'Барсук',
  'Капитан Штиль',
  'Пельмень',
  'Лунатик',
  'Сквозняк',
];
