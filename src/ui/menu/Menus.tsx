import MainMenu from './screens/MainMenu';
import Matchmaking from './screens/Matchmaking';
import Join from './screens/Join';
import PatchNotes from './screens/PatchNotes';
import Lobby from './screens/Lobby';
import SettingsPanel from './settings/SettingsPanel';
import HeroSelect from './screens/HeroSelect';
import { Pause, Result } from './screens/Battle';
import { useGame } from './components/kit';

export default function Menus() {
  const screen = useGame(s => s.screen),
    modal = useGame(s => s.modal),
    toast = useGame(s => s.toast),
    lobby = useGame(s => s.lobby);
  return (
    <div className="menus">
      {screen === 'menu' && !modal && <MainMenu />}
      {screen === 'hero' && <HeroSelect />}
      {screen === 'pause' && modal !== 'settings' && <Pause />}
      {screen === 'result' && <Result />}
      {modal === 'search' && <Matchmaking />}
      {modal === 'join' && <Join />}
      {modal === 'patch' && <PatchNotes />}
      {modal === 'lobby' && lobby && <Lobby />}
      {modal === 'settings' && <SettingsPanel />}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className="pop-in glass pointer-events-auto fixed bottom-5 left-1/2 z-40 w-max max-w-[92vw] -translate-x-1/2 border-l-4 !border-l-ember px-4 py-3 text-[13px] font-medium"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
