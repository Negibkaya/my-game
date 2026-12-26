/** Ретрансляция чата участникам комнаты. Автора определяет сервер — подделать чужой цвет нельзя. */
import { createRateLimiter, isChatMessage } from '../../src/shared/chat.js';
import { send } from '../network/transport.mjs';

export function onChat(client, { kind, id }) {
  const room = client.room;
  if (!room || !isChatMessage(kind, id)) return;
  const slot = room.slots?.find(s => s.id === client.id);
  if (!slot) return;
  client.allowChat ??= createRateLimiter();
  if (!client.allowChat()) return;
  for (const member of room.members) send(member, { t: 'chat', color: slot.color, kind, id });
}
