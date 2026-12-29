import { FaCog, FaPlay, FaSignOutAlt } from 'react-icons/fa';
import { HEROES as H } from '../../../content/heroes/index.js';
import { COLORS, TEAM_NAMES } from '../../../shared/modes.js';
import { api, Overlay, useGame } from '../components/kit';
import type { ResultRow } from '../types';

const HEROES = H as Record<string, { n: string }>;

export function Pause() {
  return (
    <Overlay tone="soft">
      <section className="glass pop-in m-auto w-[min(340px,100%)] p-6 text-center">
        <h2 className="font-display text-[30px]">Пауза</h2>
        <div className="mt-5 flex flex-col gap-2">
          <button className="btn btn-cta go h-11 text-[14px]" onClick={() => api.resume()}>
            <FaPlay /> Продолжить
          </button>
          <button className="btn btn-ghost h-11 text-[14px]" onClick={() => api.openSettings()}>
            <FaCog /> Настройки
          </button>
          <button className="btn btn-ghost h-11 text-[14px]" onClick={() => api.leaveMatch()}>
            <FaSignOutAlt /> Выйти в меню
          </button>
        </div>
      </section>
    </Overlay>
  );
}

export function Result() {
  const r = useGame(s => s.result)!,
    img = useGame(s => s.img);
  const sorted = [...r.players].sort((a, b) => b.score - a.score);
  const groups: { title: string | null; rows: ResultRow[]; score?: number }[] = r.team
    ? [r.myTeam, 1 - r.myTeam].map(t => ({
        title: t === r.myTeam ? `${TEAM_NAMES[t]} · твоя` : TEAM_NAMES[t],
        rows: sorted.filter(p => p.team === t),
        score: sorted.find(p => p.team === t)?.score ?? 0,
      }))
    : [{ title: null, rows: sorted }];
  const title = r.final ? (r.mine ? 'Победа' : 'Поражение') : r.mine ? 'Раунд взят' : 'Раунд проигран';
  const sub = r.team
    ? `${r.final ? 'Матч' : `Раунд ${r.round}`} за командой ${r.winTeam + 1}`
    : r.mine
      ? 'Ты последний на острове'
      : `${r.final ? 'Матч выиграл' : 'Устоял'} ${r.winName}`;
  return (
    <Overlay tone="soft">
      <section className="glass pop-in m-auto w-[min(640px,100%)] overflow-hidden">
        <header
          className={`border-b border-white/10 bg-gradient-to-b px-6 py-5 text-center ${r.mine ? 'from-[#f07434]/30' : 'from-[#6a5a9c]/30'} to-transparent`}
        >
          <h2 className={`font-display text-[34px] leading-none ${r.mine ? 'text-gold' : 'text-white'}`}>{title}</h2>
          <p className="mt-2 text-[13px] text-mist">
            {sub} · матч до {r.goal} {r.scoring === 'wins' ? 'побед' : 'очков'}
          </p>
        </header>
        <div className="scroll max-h-[55vh] overflow-auto px-4 py-3">
          <div className="grid grid-cols-[1fr_52px_60px_70px] gap-2 px-3 pb-1 text-[10.5px] font-bold uppercase tracking-[.1em] text-mist">
            <span>Игрок</span>
            <span className="text-center">Убийств</span>
            <span className="text-center">Урон</span>
            <span className="text-right">{r.scoring === 'wins' ? 'Раунды' : 'Очки'}</span>
          </div>
          {groups.map((g, i) => (
            <div key={i} className="mt-1.5">
              {g.title && (
                <div className="flex items-center justify-between px-3 py-1 text-[12px] font-bold">
                  <span className={i ? 'text-[#ff7a66]' : 'text-[#5cc0ff]'}>{g.title}</span>
                  <span className="font-display text-[18px]">{g.score}</span>
                </div>
              )}
              {g.rows.map(p => (
                <div
                  key={p.color}
                  className={`mb-1 grid grid-cols-[1fr_52px_60px_70px] items-center gap-2 rounded-lg border px-3 py-1.5 ${p.me ? 'border-white/25 bg-white/10' : 'border-white/[.06] bg-white/[.025]'}`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <i className="h-8 w-1 shrink-0 rounded-full" style={{ background: COLORS[p.color] }} />
                    <img src={img[p.hero]} alt="" className="size-9 shrink-0 object-cover" />
                    <span className="min-w-0">
                      <b className="block truncate text-[13px]">{p.me ? 'Ты' : p.name}</b>
                      <small className="block text-[11px] text-mist">{HEROES[p.hero.split('@')[0]].n}</small>
                    </span>
                  </span>
                  <span className="text-center text-[13px] tabular-nums">{p.kills}</span>
                  <span className="text-center text-[13px] tabular-nums">{p.dmg}</span>
                  <span className="text-right font-display text-[18px]">
                    {p.add > 0 && <small className="mr-1.5 font-sans text-[11px] font-bold text-[#6fd88a]">+{p.add}</small>}
                    {!r.team && p.score}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
        <footer className="flex justify-center border-t border-white/10 px-4 py-3.5">
          <button className="btn btn-cta go h-11 min-w-52 text-[14px]" onClick={() => api.next()}>
            {r.final ? 'Продолжить' : 'Следующий раунд'}
          </button>
        </footer>
      </section>
    </Overlay>
  );
}
