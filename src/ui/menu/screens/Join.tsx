import { useState } from 'react';
import { FaPlus, FaSignInAlt, FaUsers } from 'react-icons/fa';
import { MODES } from '../../../shared/modes.js';
import { api, Header, ModeTabs, Overlay, useGame } from '../components/kit';
import type { ModeId } from '../types';

export default function Join() {
  const S = useGame(s => s.S);
  const [mode, setMode] = useState<ModeId>(S.mode),
    [code, setCode] = useState('');
  const M = (MODES as Record<ModeId, { desc: string }>)[mode];
  return (
    <Overlay>
      <section className="glass pop-in relative m-auto w-[min(720px,100%)] p-6">
        <Header icon={<FaUsers />} title="Лобби" sub="Своя игра с друзьями и ботами" onClose={() => api.closeModal()} />
        <label className="mt-5 flex flex-col gap-1.5 text-[12px] text-mist">
          Твой ник
          <input
            className="field h-10 px-3 text-[14px]"
            maxLength={16}
            placeholder="Игрок"
            value={S.name || ''}
            onChange={e => api.setName(e.target.value)}
          />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1.35fr_1fr]">
          <div className="card flex flex-col gap-3 p-4">
            <h3 className="text-[15px] font-bold">Создать лобби</h3>
            <ModeTabs value={mode} onChange={setMode} />
            <p className="min-h-[56px] text-[12.5px] leading-relaxed text-mist">{M.desc}</p>
            <button className="btn btn-cta create mt-auto h-11 text-[14px]" onClick={() => api.createRoom(mode)}>
              <FaPlus /> Создать лобби
            </button>
          </div>
          <form
            className="card flex flex-col gap-3 p-4"
            onSubmit={e => {
              e.preventDefault();
              api.joinRoom(code);
            }}
          >
            <h3 className="text-[15px] font-bold">Войти по коду</h3>
            <input
              id="code"
              className="field h-14 text-center text-[24px] font-bold uppercase tracking-[.3em] placeholder:text-white/20"
              maxLength={6}
              placeholder="•••••"
              autoComplete="off"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            />
            <p className="text-[12.5px] leading-relaxed text-mist">Код из пяти символов присылает создатель лобби.</p>
            <button type="submit" className="btn btn-ghost join mt-auto h-11 text-[14px]">
              <FaSignInAlt /> Войти
            </button>
          </form>
        </div>
      </section>
    </Overlay>
  );
}
