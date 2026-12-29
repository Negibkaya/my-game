import { useEffect } from 'react';
import { FaChevronLeft, FaGraduationCap } from 'react-icons/fa';
import { HEROES as H, HERO_IDS } from '../../../content/heroes/index.js';
import { icon } from '../../hud/icons.js';
import { spellDesc } from '../../../core/balance/balance.js';
import { SCHEMES } from '../../../engine/input/input.js';
import { COLORS, TEAM_NAMES } from '../../../shared/modes.js';
import { api, fmtTime, Logo, useGame } from '../components/kit';
import { findSkin, hasSkins, skinKey, skinsOf } from '../../../content/skins.js';
import SkinPicker from '../components/SkinPicker';
import type { PickPlayer } from '../types';

interface Ability {
  n: string;
  i: string;
  cd: number;
}
const HEROES = H as Record<
  string,
  { n: string; t: string; c: string; role: string; hp?: number; hard: number; isNew?: number; kit: Record<string, Ability> }
>;
const HARD = ['', 'легко освоить', 'средняя сложность', 'сложный'];

function Player({ p, img, scores }: { p: PickPlayer; img: Record<string, string>; scores: boolean }) {
  return (
    <div
      className={`w-[92px] overflow-hidden rounded-lg border bg-[#241f33]/90 text-center max-lg:w-[64px] ${p.me ? 'border-white/40' : 'border-white/10'} ${p.turn ? 'ring-2 ring-gold animate-pulse' : ''}`}
    >
      <div className="h-[3px]" style={{ background: COLORS[p.color] }} />
      <div className="relative mx-auto h-[52px]">
        {p.hero && img[p.hero] ? (
          <img src={img[skinKey(p.hero, p.skin)] ?? img[p.hero]} alt="" className={`mx-auto size-[52px] object-cover ${p.gone ? 'opacity-40 grayscale' : ''}`} />
        ) : (
          <span className="grid h-full place-items-center font-display text-[22px] text-white/25">?</span>
        )}
        {p.gone && (
          <span
            className="absolute inset-0 grid place-items-center font-display text-[30px] text-[#ff5a4a] drop-shadow-[0_2px_3px_rgba(0,0,0,.8)]"
            title="Вышел из матча"
          >
            ✕
          </span>
        )}
        {p.hero && findSkin(p.hero, p.skin) && (
          <span className="absolute left-0.5 top-0.5 text-[11px] drop-shadow-[0_1px_2px_#000]" style={{ color: findSkin(p.hero, p.skin)!.c }} title="Аркана">
            ✦
          </span>
        )}
        {p.ready && !p.gone && (
          <span
            className="absolute right-0.5 top-0.5 grid size-[18px] place-items-center rounded-full bg-[#4fd57c] text-[11px] font-bold text-[#1c1828]"
            title="Готов"
          >
            ✓
          </span>
        )}
        {scores && p.score != null && (
          <span className="absolute bottom-0 right-1.5 font-display text-[13px] text-gold drop-shadow-[0_1px_2px_#000]">{p.score}</span>
        )}
      </div>
      <div className="truncate px-1 text-[11.5px] font-semibold" style={{ color: COLORS[p.color] }}>
        {p.me ? 'Ты' : p.name}
      </div>
      <div className="truncate px-1 pb-1.5 text-[10px] text-mist">{p.hero ? HEROES[p.hero].n : p.bot ? 'бот' : 'выбирает…'}</div>
    </div>
  );
}

export default function HeroSelect() {
  const v = useGame(s => s.hero)!,
    S = useGame(s => s.S),
    img = useGame(s => s.img),
    view = useGame(s => s.heroView);
  const shown: string = view ?? S.hero;
  const h = HEROES[shown],
    labels = (SCHEMES as { wasd: { lab: Record<string, string>; help: string } }).wasd;
  const skinId = S.skins[shown] ?? '';
  const skin = findSkin(shown, skinId);
  const accent = skin?.c ?? h.c;
  const me = v.players.find(p => p.me),
    myTeam = me?.team ?? 0;
  const roster = v.team ? [v.players.filter(p => p.team === myTeam), v.players.filter(p => p.team !== myTeam)] : [v.players];
  const picking = !v.online || v.phase === 'pick';
  const scored = v.online ? v.players.some(p => (p.score ?? 0) > 0) : !!v.round;
  const taken = new Set(v.online ? [] : v.players.filter(p => !p.me && !p.bot).map(p => p.hero));
  const myReady = !!me?.ready;
  const canPick = v.online ? v.phase === 'pick' && !myReady && (!v.team || !!me?.turn) : picking; // онлайн: в командном пикаем только в свой ход; залоченный герой больше недоступен
  const lockedHeroes = new Set(v.online ? v.players.filter(p => p.ready && p.hero).map(p => p.hero as string) : []);
  const turnP = v.players.find(p => p.turn);
  const available = (id: string) => !taken.has(id) && !lockedHeroes.has(id);

  // пока ждал очереди, присмотрел героя — с началом хода он сразу становится черновым выбором
  useEffect(() => {
    if (!v.online || !canPick || !view) return;
    if (available(view)) api.pickHero(view);
    else api.previewHero(null);
    // реагируем только на начало своего хода, а не на каждый клик по сетке
    // eslint-disable-next-line
  }, [canPick]);
  const browsing = v.online && view && view !== me?.hero;
  const status =
    browsing && canPick
      ? `${h.n} уже занят — это только просмотр`
      : v.online && v.phase === 'pick' && !myReady && v.team && !me?.turn
        ? `Очередь: ${turnP ? turnP.name : '…'}. Пока можно смотреть героев и их способности`
        : v.phase === 'waitingNext'
          ? 'Раунд окончен — ждём остальных…'
          : v.online && v.phase === 'pick'
            ? myReady
              ? 'Готово — ждём остальных…'
              : v.team
                ? me?.turn
                  ? 'Твой ход: выбери героя и нажми «Готов»'
                  : `Очередь: ${turnP ? (turnP.me ? 'ты' : turnP.name) : '…'} выбирает героя`
                : 'Выбери героя и нажми «Готов»'
            : labels.help;

  return (
    <div
      className="fade-in pointer-events-none fixed inset-0 grid grid-cols-[minmax(230px,300px)_minmax(0,1fr)_minmax(270px,340px)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 p-3 max-md:grid-cols-2 lg:p-4"
      id="hero"
    >
      <header className="pointer-events-auto col-span-full flex flex-wrap items-center gap-4">
        <div className="w-[284px] max-lg:w-auto">
          <Logo className="text-[30px]" />
          <p className="mt-1.5 text-[12px] font-medium text-white/85 drop-shadow">
            {v.online ? 'Выбор героя' : `Раунд ${(v.round ?? 0) + 1} · выбор героя`}
            {v.goal ? ` · матч до ${v.goal} ${v.scoring === 'wins' ? 'побед' : 'очков'}` : ''}
          </p>
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-center gap-1.5">
          {roster.map((list, t) => (
            <div key={t} className="contents">
              {t > 0 && <span className="mx-3 font-display text-[20px] text-white/80 drop-shadow">VS</span>}
              {v.team && <span className="sr-only">{TEAM_NAMES[t]}</span>}
              {list.map(p => (
                <Player key={p.color} p={p} img={img} scores={scored} />
              ))}
            </div>
          ))}
        </div>
        <div className="flex min-w-[110px] justify-end">
          {v.online && (
            <div className="glass px-4 py-2 font-display text-[28px] tabular-nums text-gold">
              {v.timeLeft != null ? fmtTime(v.timeLeft).slice(1) : '…'}
            </div>
          )}
        </div>
      </header>

      <div className="glass pointer-events-auto flex min-h-0 flex-col p-2.5">
        <div className="scroll grid min-h-0 auto-rows-max grid-cols-3 content-start gap-1.5 overflow-auto">
          {(HERO_IDS as string[]).map(id => {
            const x = HEROES[id],
              on = id === shown;
            return (
              <button
                key={id}
                data-h={id}
                onClick={() => (canPick && available(id) ? api.pickHero(id) : api.previewHero(id))}
                title={available(id) ? x.n : `${x.n} — занят (можно посмотреть)`}
                className={`hc group relative aspect-square w-full shrink-0 cursor-pointer overflow-hidden rounded-lg border transition ${on ? '!border-white ring-2 ring-ember' : 'border-white/10 hover:border-white/40'} ${available(id) ? '' : 'opacity-50 grayscale'}`}
                style={{ background: `linear-gradient(180deg, ${x.c}${on ? '88' : '2e'}, #221d30)` }}
              >
                <img src={img[skinKey(id, S.skins[id])]} alt="" className="absolute inset-x-0 -top-1 w-full transition group-hover:scale-110" />
                {!!x.isNew && !hasSkins(id) && (
                  <i className="absolute right-1 top-1 rounded bg-gold px-1 text-[8px] font-bold not-italic text-ink">NEW</i>
                )}
                {hasSkins(id) && (
                  <i
                    className="absolute right-1 top-1 rounded px-1 text-[8px] font-bold not-italic text-ink"
                    style={{ background: skinsOf(id)[1].c }}
                    title="Есть облики"
                  >
                    ✦ {skinsOf(id).length}
                  </i>
                )}
                <b className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171320] to-transparent pb-1 pt-3 text-[11.5px] font-semibold">
                  {x.n}
                </b>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-col items-center justify-between gap-2 text-center max-md:hidden">
        <div>
          <div
            className="font-display text-[clamp(22px,2.4vw,32px)] leading-none drop-shadow-[0_4px_0_rgba(20,14,34,.5)]"
            style={{ color: accent }}
          >
            {h.n}
          </div>
          <div className="mt-1 text-[12.5px] font-semibold drop-shadow-[0_1px_4px_#000]">{skin ? skin.n : h.t}</div>
          {skin && (
            <span className="mt-1 inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-[.18em] text-ink" style={{ background: skin.c }}>
              ✦ {skin.rarity}
            </span>
          )}
        </div>
        <SkinPicker hero={shown} name={h.n} selected={skinId} img={img} />
      </div>

      <div className="glass scroll pointer-events-auto min-h-0 overflow-auto p-4">
        <div className="mb-3 md:hidden">
          <SkinPicker hero={shown} name={h.n} selected={skinId} img={img} />
        </div>
        <h2 className="text-[20px] font-bold" style={{ color: accent }}>
          {h.n}
        </h2>
        <p className="mb-3 text-[11.5px] text-mist">
          {h.role} · {h.hp || 54} HP · {HARD[h.hard]}
        </p>
        <p className="mb-1 text-[10px] font-bold uppercase tracking-[.14em] text-mist">Способности · нажми, чтобы посмотреть</p>
        {['A', 'Q', 'E', 'F', 'R'].map(k => {
          const a = h.kit[k];
          const look = (skin as { slots?: Record<string, { n: string; d: string }> } | null)?.slots?.[k];
          return (
            <button
              key={k}
              onClick={() => api.demo(k)}
              className="group grid w-full cursor-pointer grid-cols-[38px_1fr] gap-3 border-t border-white/[.07] py-2 text-left"
            >
              <span
                className="size-[38px] rounded-lg p-2 transition [&>svg]:size-full"
                style={k === 'R' ? { background: accent, color: '#1c1828' } : { background: '#ffffff12', color: accent }}
                dangerouslySetInnerHTML={{ __html: icon(a.i) }}
              />
              <span>
                <span className="flex items-center gap-2 text-[13px] font-semibold">
                  <kbd className="rounded bg-white/90 px-1.5 text-[10.5px] font-bold text-ink">{labels.lab[k]}</kbd>
                  {a.n}
                  {k !== 'A' && <small className="ml-auto text-[11px] font-medium text-mist">{String(a.cd).replace('.', ',')} с</small>}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-[#c9c3d8] group-hover:text-white">
                  {spellDesc(shown, k) as string}
                </span>
                {look && (
                  <span className="mt-1 block border-l-2 pl-2 text-[11px] leading-snug text-[#e4dcf5]" style={{ borderColor: accent }}>
                    <b style={{ color: accent }}>✦ {look.n}.</b> {look.d}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <footer className="glass pointer-events-auto col-span-full flex flex-wrap items-center gap-3 px-3 py-2.5">
        <button className="btn btn-ghost mback h-10 px-4 text-[13px]" onClick={() => api.leaveMatch()}>
          <FaChevronLeft /> {v.online ? 'Выйти' : 'В меню'}
        </button>
        {!v.online && (
          <button className="btn btn-ghost labbtn h-10 px-4 text-[13px]" onClick={() => api.lab(true)}>
            <FaGraduationCap /> Опробовать героя
          </button>
        )}
        <span className="flex-1 text-center text-[11.5px] text-mist max-lg:hidden">{status}</span>
        <span className="flex-1 lg:hidden" />
        {!v.online && (
          <button className="btn btn-cta go h-11 min-w-48 px-8 text-[15px]" onClick={() => api.fight()}>
            {v.round ? 'Следующий раунд' : 'В бой'}
          </button>
        )}
        {v.online &&
          v.phase === 'pick' &&
          (myReady ? (
            <button className="btn btn-ghost go h-11 min-w-48 px-8 text-[15px]" disabled>
              Готов ✓
            </button>
          ) : (
            <button
              className="btn btn-cta go h-11 min-w-48 px-8 text-[15px]"
              disabled={!me?.hero || (v.team && !me?.turn)}
              onClick={() => api.ready()}
            >
              {me?.hero && me.hero !== shown ? `Готов: ${HEROES[me.hero].n}` : 'Готов'}
            </button>
          ))}
      </footer>
    </div>
  );
}
