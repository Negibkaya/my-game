import { useState } from 'react';
import { FaCheck, FaChevronDown, FaChevronLeft, FaCrown, FaPlus, FaRegCopy, FaRobot, FaSignInAlt, FaTimes, FaUsers } from 'react-icons/fa';
import {
  BOT_LEVELS,
  COLORS,
  COLOR_NAMES,
  MAP_NAMES,
  MODES,
  TEAM_NAMES,
  goalsFor,
  scoringDesc,
  startProblem,
} from '../../../shared/modes.js';
import { api, CloseButton, Dropdown, Header, Item, ModeTabs, Overlay, Segmented, useGame } from '../components/kit';
import MapThumb from '../components/MapThumb';
import { MAPS } from '../../../content/maps.js';
import type { BotLevel, LobbyView, ModeId, Scoring, Seat } from '../types';

const MAP_IDS = ['forest', 'ice', 'lava', 'sky'] as const; // порядок как в THEMES

const levels = Object.entries(BOT_LEVELS) as [BotLevel, string][];

function SlotCard({ seat, i, host, scores }: { seat: Seat | null; i: number; host: boolean; scores: boolean }) {
  const color = COLORS[i];
  const dot = (
    <span
      className="size-5 shrink-0 rounded-full shadow-[0_0_0_3px_rgba(255,255,255,.06)]"
      style={{ background: color, boxShadow: `0 0 14px ${color}66` }}
      title={COLOR_NAMES[i]}
    />
  );
  const shell = 'relative flex h-[84px] flex-col rounded-lg border';

  if (!seat) {
    return (
      <div className={`${shell} justify-center border-dashed border-white/12 bg-black/10 px-3.5`} data-slot={i}>
        <div className="flex items-center gap-3">
          {dot}
          <span className="flex-1 text-[13px] text-mist">Слот открыт</span>
          {host ? (
            <Dropdown
              align="right"
              width="w-56"
              trigger={(_, toggle) => (
                <button onClick={toggle} aria-label="Заполнить слот" className="btn btn-ghost add size-9 !rounded-full">
                  <FaPlus />
                </button>
              )}
            >
              {close => (
                <>
                  <Item
                    onClick={() => {
                      close();
                      api.seat(i, 'move');
                    }}
                  >
                    <FaSignInAlt className="text-mist" /> Занять слот
                  </Item>
                  <div className="mx-2 my-1 h-px bg-white/10" />
                  {levels.map(([id, n]) => (
                    <Item
                      key={id}
                      onClick={() => {
                        close();
                        api.seat(i, 'bot', id);
                      }}
                    >
                      <FaRobot className="text-mist" /> Бот · {n}
                    </Item>
                  ))}
                </>
              )}
            </Dropdown>
          ) : (
            <button onClick={() => api.seat(i, 'move')} className="btn btn-ghost h-8 px-3 text-[12px]">
              Занять
            </button>
          )}
        </div>
      </div>
    );
  }

  const bot = seat.kind === 'bot';
  // без overflow-hidden на карточке: иначе дропдаун сложности бота клиппится её краем и не виден
  return (
    <div
      className={`${shell} border-white/10 bg-white/[.045]`}
      style={seat.me ? { borderColor: `${color}99`, background: `linear-gradient(90deg, ${color}22, transparent 70%)` } : undefined}
      data-slot={i}
    >
      <div className="flex flex-1 items-center gap-3 px-3.5">
        {dot}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold">
            {seat.name}
            {seat.me && <span className="ml-1.5 text-[11px] font-medium text-mist">(ты)</span>}
          </div>
          <div className={`text-[11.5px] ${seat.host ? 'text-gold' : 'text-mist'}`}>{bot ? 'Бот' : seat.host ? 'Хозяин' : 'Игрок'}</div>
        </div>
        {scores && seat.score != null && <span className="font-display text-[20px] text-gold">{seat.score}</span>}
        {seat.host && <FaCrown className="text-gold" />}
        {bot && host && (
          <button
            onClick={() => api.seat(i, 'open')}
            aria-label="Убрать бота"
            className="grid size-7 cursor-pointer place-items-center rounded-md text-mist hover:bg-white/10 hover:text-white"
          >
            <FaTimes />
          </button>
        )}
      </div>
      {bot && (
        <div className="rounded-b-[7px] border-t border-white/[.07] bg-black/15">
          {host ? (
            <Dropdown
              width="w-44"
              trigger={(open, toggle) => (
                <button
                  onClick={toggle}
                  className="level flex h-8 w-full cursor-pointer items-center gap-2.5 px-3.5 text-[12px] hover:bg-white/5"
                >
                  <FaRobot className="text-mist" /> Сложность: <b className="font-semibold">{BOT_LEVELS[seat.level!]}</b>
                  <FaChevronDown className={`ml-auto text-[10px] text-mist transition ${open ? 'rotate-180' : ''}`} />
                </button>
              )}
            >
              {close =>
                levels.map(([id, n]) => (
                  <Item
                    key={id}
                    active={seat.level === id}
                    onClick={() => {
                      close();
                      api.seat(i, 'bot', id);
                    }}
                  >
                    {n}
                    {seat.level === id && <FaCheck className="ml-auto" />}
                  </Item>
                ))
              }
            </Dropdown>
          ) : (
            <div className="flex h-8 items-center gap-2.5 px-3.5 text-[12px] text-mist">
              <FaRobot /> Сложность: {BOT_LEVELS[seat.level!]}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CodeCard({ lobby }: { lobby: LobbyView }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lobby.code);
    } catch {
      const t = document.createElement('textarea');
      t.value = lobby.code;
      document.body.append(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="card overflow-hidden text-center">
      <div className="flex h-10 items-center justify-between border-b border-white/[.07] pl-3.5 pr-1.5">
        <b className="text-[13.5px]">Код лобби</b>
        <button
          onClick={copy}
          disabled={!lobby.code}
          aria-label="Скопировать код"
          className="copy grid size-8 cursor-pointer place-items-center rounded-md text-[16px] hover:bg-white/10 disabled:cursor-default disabled:opacity-30"
        >
          {copied ? <FaCheck className="text-[#4fd57c]" /> : <FaRegCopy />}
        </button>
      </div>
      <button
        onClick={copy}
        disabled={!lobby.code}
        className="roomcode block w-full cursor-pointer py-2.5 text-[24px] font-bold tracking-[.18em] !select-text disabled:cursor-default disabled:text-white/25"
      >
        {lobby.code || '—————'}
      </button>
      <p className="border-t border-white/[.07] px-3 py-2.5 text-[11.5px] leading-relaxed text-mist">
        {copied
          ? 'Код скопирован'
          : lobby.code
            ? 'Поделитесь кодом с друзьями, чтобы они могли присоединиться'
            : 'Сервер недоступен: это локальное лобби, играть можно с ботами'}
      </p>
    </div>
  );
}

export default function Lobby() {
  const lobby = useGame(s => s.lobby)!;
  const { settings: st, seats, isHost: host, phase } = lobby;
  const M = (MODES as Record<ModeId, { teams: number; title: string }>)[st.mode];
  const botsOnly = lobby.local && !lobby.offlineNote,
    finished = phase === 'finished';
  const problem = startProblem(st, seats) as string | null;
  const half = Math.ceil(st.size / 2);
  const columns = [seats.map((s, i) => [s, i] as const).slice(0, half), seats.map((s, i) => [s, i] as const).slice(half)];
  const title = finished ? 'Матч окончен' : botsOnly ? 'Игра с ботами' : host ? 'Создание лобби' : 'Лобби';
  const close = () => api.leaveLobby();

  return (
    <Overlay>
      <section className="glass pop-in relative m-auto w-[min(880px,100%)]" id="lobby">
        <div className="border-b border-white/[.07] px-5 py-4">
          <Header icon={botsOnly ? <FaRobot /> : <FaUsers />} title={title} />
          <div className="absolute right-3 top-3">
            <CloseButton onClick={close} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-7 gap-y-3 px-5 pt-4">
          <div className="flex items-center gap-4">
            <span className="text-[13px] font-semibold text-mist">Режим</span>
            <ModeTabs value={st.mode} disabled={!host} onChange={mode => api.settings({ mode })} />
          </div>
          <div className="flex items-center gap-3 sm:border-l sm:border-white/10 sm:pl-7">
            <span className="text-[13px] font-semibold text-mist">Карта</span>
            <Dropdown
              width="w-64"
              trigger={(open, toggle) => (
                <button
                  onClick={toggle}
                  disabled={!host}
                  className="btn btn-ghost map h-9 !gap-2.5 py-0 pl-1 pr-3 text-[12.5px] disabled:cursor-default"
                >
                  <MapThumb theme={st.theme} className="h-7 w-11" />
                  {st.theme < 0 ? 'Случайная карта' : MAP_NAMES[st.theme]}
                  {host && <FaChevronDown className={`text-[10px] transition ${open ? 'rotate-180' : ''}`} />}
                </button>
              )}
            >
              {done =>
                [-1, ...MAP_NAMES.map((_, i) => i)].map(t => (
                  <Item
                    key={t}
                    active={st.theme === t}
                    onClick={() => {
                      done();
                      api.settings({ theme: t });
                    }}
                  >
                    <MapThumb theme={t} className="h-7 w-11" />
                    <span className="grid text-left leading-tight">
                      {t < 0 ? 'Случайная карта' : MAP_NAMES[t]}
                      {t >= 0 && <small className="text-[11px] font-normal text-mist">{MAPS[MAP_IDS[t]].tag}</small>}
                    </span>
                  </Item>
                ))
              }
            </Dropdown>
          </div>
        </div>

        <div className="grid gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_240px]">
          <div className="card grid content-start gap-3 p-2.5 sm:grid-cols-2">
            {columns.map((col, t) => (
              <div key={t} className="flex flex-col gap-2.5">
                {M.teams > 0 && (
                  <div className="flex items-center gap-2 px-1 pt-0.5 text-[11px] font-bold uppercase tracking-[.14em] text-mist">
                    {TEAM_NAMES[t]}
                    <span className="h-px flex-1 bg-white/10" />
                    {col.filter(([s]) => s).length}/{col.length}
                  </div>
                )}
                {col.map(([s, i]) => (
                  <SlotCard key={i} seat={s} i={i} host={host} scores={finished} />
                ))}
              </div>
            ))}
          </div>

          <aside className="flex flex-col gap-3">
            {!botsOnly && <CodeCard lobby={lobby} />}
            <div className="card flex flex-col gap-2.5 p-3">
              <span className="text-[11.5px] text-mist">Матч по</span>
              <Segmented
                value={st.scoring}
                disabled={!host}
                options={
                  [
                    ['points', 'Очкам'],
                    ['wins', 'Победам'],
                  ] as [Scoring, string][]
                }
                onChange={scoring => api.settings({ scoring })}
              />
              <span className="text-[11.5px] text-mist">
                {st.scoring === 'wins' ? 'До побед в раундах' : M.teams ? 'До очков команды' : 'До очков'}
              </span>
              <Segmented
                value={st.goal}
                disabled={!host}
                options={(goalsFor(st.mode, st.scoring) as number[]).map(n => [n, String(n)])}
                onChange={goal => api.settings({ goal })}
              />
              <p className="text-[11px] leading-snug text-mist/80">{scoringDesc(st.mode, st.scoring) as string}</p>
              {!M.teams && (
                <>
                  <span className="text-[11.5px] text-mist">Мест в матче</span>
                  <Segmented
                    value={st.size}
                    disabled={!host}
                    options={[2, 3, 4, 5, 6].map(n => [n, String(n)])}
                    onChange={size => api.settings({ size })}
                  />
                </>
              )}
              {!botsOnly && (
                <label className={`mt-0.5 flex items-center gap-2.5 text-[12px] ${host ? 'cursor-pointer' : 'opacity-60'}`}>
                  <input
                    type="checkbox"
                    className="size-4 accent-[#f07434]"
                    disabled={!host}
                    checked={st.fill}
                    onChange={e => api.settings({ fill: e.target.checked })}
                  />
                  Пустые слоты — ботам
                </label>
              )}
            </div>
            <div className="mt-auto">
              {host ? (
                <>
                  {problem && <p className="mb-2 text-[11.5px] leading-snug text-gold/90">{problem}</p>}
                  <button className="btn btn-cta startm h-12 w-full text-[15px]" disabled={!!problem} onClick={() => api.startLobby()}>
                    {finished ? 'Реванш' : 'Начать игру'}
                  </button>
                </>
              ) : (
                <div className="card flex h-12 items-center justify-center gap-2.5 text-[13px] text-mist">
                  <span className="size-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white" /> Ждём хозяина
                </div>
              )}
            </div>
          </aside>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 pb-4">
          <button className="btn btn-ghost back h-9 px-5 text-[13px]" onClick={close}>
            <FaChevronLeft /> {lobby.local ? 'Назад' : 'Выйти из лобби'}
          </button>
          {M.teams > 0 && (
            <span className="text-right text-[11.5px] text-mist">Союзники не получают урона, контроля и отброса от ваших способностей</span>
          )}
        </div>
      </section>
    </Overlay>
  );
}
