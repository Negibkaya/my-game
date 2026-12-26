/** Связка чата с игрой: кто говорит, где он на экране, как уходит сообщение. */
import { ChatController } from '../../features/chat/core/chat-controller';
import { COLORS } from '../../shared/modes.js';
import { toast } from '../../services/store/ui-store.js';
import { S } from '../config/settings.js';
import { NET, net, ui } from '../context.js';
import { session } from '../session.js';
import { proj } from '../render/projection.js';

const BATTLE_STATES = ['intro', 'fight', 'over', 'lab'];

export const chat = new ChatController({
  isActive: () => !!session.w && !!session.me && !session.paused && BATTLE_STATES.includes(session.state),
  send(item) {
    if (NET.mode === 'online') net.send({ t: 'chat', kind: item.kind, id: item.id });
    else chat.receive(session.me.p.color, item);
  },
  speaker(color) {
    const unit = session.w?.units.find(u => !u.own && u.p?.color === color) ?? null;
    if (!unit) return null;
    return { unit, color: COLORS[color], name: unit === session.me ? 'Ты' : unit.name };
  },
  // те же правила видимости, что у плашки с HP: чат не должен выдавать невидимку
  locate(u) {
    const me = session.me;
    if (!ui.show || !me || u.dead || u.falling || u.hidden || (u.team !== me.team && u.invis > 0 && u.reveal <= 0)) return null;
    const p = proj(u.x, 2.35 + u.y, u.z);
    return { x: p.x, y: p.y - 44 };
  },
  voiceVolume: () => (S.sound === 'on' ? S.volume / 100 : 0),
  notify: text => toast(text, 1600),
});

export const updateChat = () => chat.update(session.state === 'lab');
