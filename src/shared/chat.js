/** Протокол и лимиты чата — общие для клиента и сервера. Сервер не знает списка фраз:
 *  он проверяет только формат id, поэтому новый контент добавляется без правки сервера. */
export const CHAT_KINDS = ['phrase', 'emote'];
export const CHAT_ID = /^[a-z0-9_-]{1,32}$/;
export const CHAT_LIMIT = { count: 3, windowMs: 5000 };

export const isChatMessage = (kind, id) => CHAT_KINDS.includes(kind) && typeof id === 'string' && CHAT_ID.test(id);

/** Скользящее окно против спама. Возвращает функцию: true — сообщение можно отправить. */
export function createRateLimiter({ count, windowMs } = CHAT_LIMIT) {
  let sent = [];
  return (now = Date.now()) => {
    sent = sent.filter(t => now - t < windowMs);
    if (sent.length >= count) return false;
    sent.push(now);
    return true;
  };
}
