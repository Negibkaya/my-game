import type { PhraseDef } from './types';

/** Озвучка пока выключена: фразы только пишутся в чат. Вернуть — поставить true. */
const VOICE_ENABLED: boolean = false;

/** Озвучка фраз: записанный файл, иначе синтез речи браузера. */
export function speak(phrase: PhraseDef, volume: number) {
  if (!VOICE_ENABLED || volume <= 0 || document.hidden) return;
  if (phrase.audio) {
    const clip = new Audio(phrase.audio);
    clip.volume = Math.min(1, volume);
    void clip.play().catch(() => {});
    return;
  }
  const synth = window.speechSynthesis;
  if (!synth) return;
  synth.cancel(); // новая фраза перебивает старую, а не копится в очереди
  const u = new SpeechSynthesisUtterance(phrase.text);
  u.lang = 'ru-RU';
  u.voice = synth.getVoices().find(v => v.lang.startsWith('ru')) ?? null;
  u.pitch = phrase.pitch ?? 1;
  u.rate = phrase.rate ?? 1.05;
  u.volume = Math.min(1, volume);
  synth.speak(u);
}
