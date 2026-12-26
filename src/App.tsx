import { ChatOverlay } from './features/chat/ui/ChatOverlay';
import Menus from './ui/menu/Menus';
import { useGame } from './ui/menu/components/kit';

// Canvas арены и слой боевого HUD лежат в index.html (ими управляет game.js), React отвечает за меню.
export default function App() {
  const ready = useGame(s => s.ready);
  const chat = useGame(s => s.chat);
  if (!ready) return null;
  return (
    <>
      <Menus />
      {chat && <ChatOverlay controller={chat} />}
    </>
  );
}
