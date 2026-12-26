import { useSyncExternalStore } from 'react';
import type { ChatController } from '../core/chat-controller';
import { getChatState, subscribeChat } from '../core/store';
import { ChatLog } from './ChatLog';
import { ChatWheel } from './ChatWheel';
import './chat.css';

export function ChatOverlay({ controller }: { controller: ChatController<any> }) {
  const state = useSyncExternalStore(subscribeChat, getChatState);
  if (!state.active) return null;
  return (
    <>
      <ChatLog lines={state.lines} inset={state.inset} />
      {state.wheel && <ChatWheel key={state.wheel.def.id} wheel={state.wheel} controller={controller} />}
    </>
  );
}
