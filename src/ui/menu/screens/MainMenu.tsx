import { skinKey } from '../../../content/skins.js';
import { FaChevronDown, FaChevronRight, FaCog, FaScroll, FaGraduationCap, FaRobot, FaSearch, FaShieldAlt, FaUsers } from 'react-icons/fa';
import { api, Dropdown, Item, Logo, useGame } from '../components/kit';

export default function MainMenu() {
  const S = useGame(s => s.S),
    online = useGame(s => s.online),
    img = useGame(s => s.img);
  const admin = (S.name || '').trim().toLowerCase() === 'negibkiy';
  const row = 'btn btn-menu h-[46px] w-full !justify-start !gap-4 px-5 text-[15px]';
  const ghost = `${row} border border-white/10 bg-[#241f33]/80 text-[#e6e2f0] backdrop-blur-sm hover:translate-x-1 hover:border-white/20 hover:bg-[#332c46]/90`;
  return (
    <div id="menu" className="fade-in">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(90deg,rgba(24,19,38,.86),rgba(30,23,48,.55)_24%,transparent_50%)]" />
      <nav className="scroll pointer-events-auto fixed inset-y-0 left-0 flex w-[min(340px,100vw)] flex-col overflow-auto px-6 py-7 sm:left-5">
        <div className="my-auto flex flex-col">
          <Logo className="mb-7 text-[52px]" />
          <div className="flex flex-col gap-1.5">
            <button className={`${row} btn-cta !h-[50px]`} data-a="quick" onClick={() => api.openSearch()}>
              <FaSearch className="text-[18px]" /> Поиск онлайн <FaChevronRight className="ml-auto" />
            </button>
            <button className={ghost} data-a="lobby" onClick={() => api.openLobby()}>
              <FaUsers className="text-[18px] text-mist" /> Лобби
            </button>
            <button className={ghost} data-a="bots" onClick={() => api.openBots()}>
              <FaRobot className="text-[18px] text-mist" /> Против ботов
            </button>
            <button className={ghost} data-a="lab" onClick={() => api.lab()}>
              <FaGraduationCap className="text-[18px] text-mist" /> Тренировочное лобби
            </button>
            <button className={ghost} data-a="patch" onClick={() => api.openPatch()}>
              <FaScroll className="text-[18px] text-gold" /> Патчноут 1.5
              <span className="ml-auto rounded bg-ember px-1.5 py-0.5 text-[10px] font-bold text-white">NEW</span>
            </button>
            {admin && (
              <button className={ghost} data-a="admin" onClick={() => api.admin()}>
                <FaShieldAlt className="text-[18px] text-gold" /> Админ-панель
              </button>
            )}
            <button className={ghost} data-a="settings" onClick={() => api.openSettings()}>
              <FaCog className="text-[18px] text-mist" /> Настройки
            </button>
          </div>
          <p className="mt-4 max-w-[30ch] text-[12px] leading-[1.55] text-mist/90">
            «Поиск» подберёт матч, в «Лобби» можно создать своё и дать код друзьям. Без сети всегда можно играть против ботов.
          </p>
        </div>
      </nav>

      <div className="pointer-events-auto fixed right-4 top-4 flex items-center gap-3">
        <span className="flex items-center gap-2 rounded-full bg-[#1c1828]/55 px-3.5 py-1.5 text-[12.5px] font-medium backdrop-blur-sm">
          <i className={`size-2 rounded-full ${online != null ? 'bg-[#4fd57c] shadow-[0_0_8px_#4fd57c]' : 'bg-mist/60'}`} />
          {online != null ? `В сети: ${online.toLocaleString('ru-RU')}` : 'Офлайн-режим'}
        </span>
        <Dropdown
          align="right"
          width="w-64"
          trigger={(open, toggle) => (
            <button onClick={toggle} aria-label="Профиль" className="flex cursor-pointer items-center gap-2 text-mist hover:text-white">
              <span className="size-11 overflow-hidden rounded-full border-2 border-white/25 bg-[#2a2439]">
                <img src={img[skinKey(S.hero, S.skins[S.hero])]} alt="" className="size-full scale-125 object-cover" />
              </span>
              <FaChevronDown className={`text-[11px] transition ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        >
          {close => (
            <div className="p-1.5">
              <label className="mb-1 block text-[11px] text-mist" htmlFor="pname">
                Твой ник
              </label>
              <input
                id="pname"
                className="field mb-2 w-full px-2.5 py-2 text-[13px]"
                maxLength={16}
                placeholder="Игрок"
                value={S.name || ''}
                onChange={e => api.setName(e.target.value)}
              />
              <Item
                onClick={() => {
                  close();
                  api.openSettings();
                }}
              >
                <FaCog className="text-mist" /> Настройки
              </Item>
            </div>
          )}
        </Dropdown>
      </div>
    </div>
  );
}
