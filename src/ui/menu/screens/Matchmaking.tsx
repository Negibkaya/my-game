import { useEffect, useState } from 'react';
import { FaSearch } from 'react-icons/fa';
import { COLORS, MODES, scoringDesc } from '../../../shared/modes.js';
import { api, fmtTime, Header, ModeTabs, Overlay, Segmented, useGame } from '../components/kit';
import type { ModeId, Scoring } from '../types';

const modes = MODES as Record<ModeId, { n: string; title: string; desc: string; size: number; teams: number }>;

export default function Matchmaking() {
  const S = useGame(s => s.S),
    q = useGame(s => s.queue);
  const [mode, setMode] = useState<ModeId>(S.mode);
  const [scoring, setScoring] = useState<Scoring>(S.scoring);
  const [now, setNow] = useState(Date.now());
  const searching = !!q && !q.failed;
  useEffect(() => {
    if (!searching) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [searching]);
  const M = modes[mode],
    count = q?.count ?? 0;
  const pick = (m: ModeId) => {
    setMode(m);
    if (searching) api.search(m, scoring);
  };
  const pickScoring = (s: Scoring) => {
    setScoring(s);
    if (searching) api.search(mode, s);
  };
  const Seats = ({ filled }: { filled: number }) => (
    <div className="flex items-center gap-2" aria-label={`Набрано ${filled} из ${M.size}`}>
      {Array.from({ length: M.size }, (_, i) => (
        <span key={i} className="contents">
          {M.teams > 0 && i === M.size / 2 && <span className="mx-2 text-[11px] font-bold text-mist">VS</span>}
          <i
            className="size-3.5 rounded-full border-2"
            style={{ borderColor: COLORS[i], background: i < filled ? COLORS[i] : 'transparent' }}
          />
        </span>
      ))}
    </div>
  );

  return (
    <Overlay>
      <section className="glass pop-in relative m-auto flex w-[min(560px,100%)] flex-col p-6">
        <Header icon={<FaSearch />} title="Поиск матча" sub="Выберите режим" onClose={() => api.closeModal()} />
        <div className="mt-5 px-2 sm:px-8">
          <ModeTabs size="lg" value={mode} onChange={pick} />
        </div>
        <div className="mt-4 px-2 sm:px-8">
          <span className="mb-1.5 block text-[12px] font-semibold text-mist">Матч по</span>
          <Segmented
            value={scoring}
            options={
              [
                ['points', 'Очкам'],
                ['wins', 'Победам в раундах'],
              ] as [Scoring, string][]
            }
            onChange={pickScoring}
          />
        </div>

        <div className="my-5 flex min-h-[210px] flex-col items-center justify-center gap-3 rounded-xl border-y border-white/[.07] bg-black/10 px-6 text-center">
          {searching ? (
            <>
              <span className="size-9 animate-spin rounded-full border-[3px] border-white/15 border-t-white/90" />
              <b className="text-[16px]">{q.connecting ? 'Подключаемся к серверу…' : 'Поиск игроков…'}</b>
              <span className="text-[13px] tabular-nums text-mist">
                В поиске: {fmtTime((now - (q.since ?? now)) / 1000)}
                {!q.connecting && ` · в очереди ${count} из ${M.size}`}
              </span>
              <Seats filled={count} />
              <span className="max-w-[40ch] text-[11.5px] text-mist/70">
                Как только найдётся хотя бы два игрока, через 12 секунд свободные места займут боты.
              </span>
            </>
          ) : q?.failed ? (
            <>
              <b className="text-[16px]">Сервер недоступен</b>
              <span className="max-w-[42ch] text-[13px] text-mist">
                Поиск работает, когда игра открыта с игрового сервера. Сейчас можно сыграть в этом режиме с ботами.
              </span>
              <button className="btn btn-ghost mt-1 h-9 px-4 text-[13px]" onClick={() => api.openBots()}>
                Играть с ботами
              </button>
            </>
          ) : (
            <>
              <b className="text-[19px]">{M.title}</b>
              <span className="max-w-[44ch] text-[13px] leading-relaxed text-mist">{M.desc}</span>
              <span className="max-w-[44ch] text-[12px] leading-relaxed text-mist/80">{scoringDesc(mode, scoring) as string}</span>
              <div className="mt-1">
                <Seats filled={1} />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-center gap-3">
          {searching ? (
            <button key="cancel" className="btn btn-ghost qcancel h-11 w-44 text-[14px]" onClick={() => api.cancelSearch()}>
              Отмена
            </button>
          ) : (
            <button key="go" className="btn btn-cta h-11 w-56 text-[15px]" onClick={() => api.search(mode, scoring)}>
              <FaSearch /> {q?.failed ? 'Повторить' : 'Найти матч'}
            </button>
          )}
        </div>
      </section>
    </Overlay>
  );
}
