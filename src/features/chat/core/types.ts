export type ChatKind = 'phrase' | 'emote';

export interface PhraseDef {
  /** Уникальный id: латиница, цифры, «-», «_». Уходит по сети. */
  id: string;
  /** Полный текст для чата и озвучки. */
  text: string;
  /** Короткая подпись в секторе колеса. */
  label: string;
  /** Записанная озвучка (import mp3/ogg). Без неё фразу читает синтезатор речи браузера. */
  audio?: string;
  /** Интонация синтезатора: 0.5–2, по умолчанию 1. */
  pitch?: number;
  rate?: number;
}

export type EmoteAnimation = 'bounce' | 'shake' | 'pulse' | 'spin' | 'float';

export type EmoteDef = { id: string; label: string } & (
  { image: string; emoji?: never; animation?: EmoteAnimation } | { emoji: string; image?: never; animation?: EmoteAnimation }
);

export interface WheelItem {
  kind: ChatKind;
  id: string;
}

export interface WheelDef {
  id: string;
  title: string;
  /** id действия из настроек управления (engine/input). */
  action: string;
  /** Больше восьми — колесо само разбивается на страницы. */
  items: WheelItem[];
}
