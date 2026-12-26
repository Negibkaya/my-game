/** Боты изредка реагируют на убийства. Только офлайн и вне симуляции, поэтому Math.random здесь безопасен. */
import { NET } from '../context.js';
import { chat } from './chat-bridge.js';

const CHANCE = 0.3;
const WINNER = [
  { kind: 'emote', id: 'laugh' },
  { kind: 'emote', id: 'cool' },
  { kind: 'phrase', id: 'easy' },
];
const LOSER = [
  { kind: 'emote', id: 'cry' },
  { kind: 'emote', id: 'angry' },
  { kind: 'phrase', id: 'nice' },
];
const pick = list => list[Math.floor(Math.random() * list.length)];

export function botReact(victim, killer) {
  if (NET.mode === 'online' || Math.random() >= CHANCE) return;
  const byKiller = killer?.p?.bot && !killer.dead;
  const unit = byKiller ? killer : victim;
  if (!unit.p?.bot) return;
  const item = pick(byKiller ? WINNER : LOSER);
  setTimeout(() => chat.receive(unit.p.color, item), 500);
}
