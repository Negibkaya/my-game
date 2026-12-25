import Menus from './menu/Menus';
import { useGame } from './menu/kit';

// Canvas арены и слой боевого HUD лежат в index.html (ими управляет game.js), React отвечает за меню.
export default function App() {
  const ready = useGame(s => s.ready);
  return ready ? <Menus /> : null;
}
