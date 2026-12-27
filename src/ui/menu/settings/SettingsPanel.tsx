import { useEffect, useState, type ReactNode } from 'react';
import { FaCog, FaDesktop, FaGamepad, FaTv, FaUser, FaVolumeUp } from 'react-icons/fa';
import { ACTIONS, DEFAULT_BINDS, cloneBinds, keyLabel } from '../../../engine/input/input.js';
import { api, CloseButton, Segmented, Overlay, useGame } from '../components/kit';
import type { Binds, Prefs } from '../types';

const TABS = [
  { id: 'game', n: 'Игра', icon: <FaUser />, sub: 'Профиль игрока' },
  { id: 'gfx', n: 'Графика', icon: <FaDesktop />, sub: 'Качество изображения' },
  { id: 'sound', n: 'Звук', icon: <FaVolumeUp />, sub: 'Громкость эффектов' },
  { id: 'keys', n: 'Управление', icon: <FaGamepad />, sub: 'Настройте клавиши управления' },
  { id: 'ui', n: 'Интерфейс', icon: <FaTv />, sub: 'Что показывать в бою' },
] as const;
type Tab = (typeof TABS)[number]['id'];
const actions = ACTIONS as { id: string; n: string; g: string }[];
const DEFAULTS: Partial<Prefs> = { gfx: 'auto', sound: 'on', volume: 70, dmgText: 'on', shake: 'on' };
const onOff: ['on' | 'off', string][] = [
  ['on', 'Включено'],
  ['off', 'Выключено'],
];

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-3.5 py-3">
      <div>
        <div className="text-[13.5px] font-medium">{label}</div>
        {hint && <div className="max-w-[36ch] text-[11.5px] text-mist">{hint}</div>}
      </div>
      <div className="w-60 max-w-full">{children}</div>
    </div>
  );
}

export default function SettingsPanel() {
  const S = useGame(s => s.S);
  const [tab, setTab] = useState<Tab>('keys');
  const [draft, setDraft] = useState<Prefs>(() => ({ ...S, binds: cloneBinds(S.binds) as Binds }));
  const [wait, setWait] = useState<[string, number] | null>(null);
  const [note, setNote] = useState('');
  const patch = (p: Partial<Prefs>) => setDraft(d => ({ ...d, ...p }));

  useEffect(() => {
    if (!wait) return;
    const [id, slot] = wait;
    api.captureKey(code => {
      api.captureKey(null);
      setWait(null);
      if (code === 'Escape') return;
      const binds = cloneBinds(draft.binds) as Binds,
        erase = code === 'Backspace' || code === 'Delete';
      let moved = '';
      if (!erase)
        for (const a of actions)
          for (const k of [0, 1] as const)
            if (binds[a.id][k] === code && !(a.id === id && k === slot)) {
              binds[a.id][k] = '';
              if (a.id !== id) moved = a.n;
            }
      binds[id][slot] = erase ? '' : code;
      setNote(moved ? `«${keyLabel(code)}» снята с действия «${moved}»` : '');
      patch({ binds });
    });
    return () => api.captureKey(null);
  }, [wait, draft.binds]);

  const empty = actions.filter(a => !draft.binds[a.id][0] && !draft.binds[a.id][1]);
  const current = TABS.find(t => t.id === tab)!;
  const close = () => api.closeModal();
  const reset = () => {
    setNote('');
    setWait(null);
    if (tab === 'keys') patch({ binds: cloneBinds(DEFAULT_BINDS) as Binds });
    else patch(DEFAULTS);
  };

  return (
    <Overlay>
      <section className="glass pop-in relative m-auto flex h-[min(560px,100%)] min-h-[420px] w-[min(860px,100%)] flex-col overflow-hidden sm:flex-row">
        <aside className="flex shrink-0 gap-1 overflow-x-auto border-white/[.07] bg-black/15 p-3 sm:w-[210px] sm:flex-col sm:border-r">
          <h2 className="mb-3 hidden items-center gap-3 px-2 pt-2 text-[20px] font-bold sm:flex">
            <FaCog className="text-[24px]" /> Настройки
          </h2>
          {TABS.map(t => (
            <button
              key={t.id}
              data-tab={t.id}
              onClick={() => {
                setTab(t.id);
                setWait(null);
              }}
              className={`btn h-10 !justify-start !gap-3.5 border px-3.5 text-[13px] ${tab === t.id ? 'tab on' : 'border-transparent text-mist hover:bg-white/5 hover:text-white'}`}
            >
              <span className="text-[16px]">{t.icon}</span>
              {t.n}
            </button>
          ))}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col px-5 py-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[18px] font-bold">{current.n}</h3>
              <p className="text-[12.5px] text-mist">{current.sub}</p>
            </div>
            <CloseButton onClick={close} />
          </div>

          <div className="card scroll mt-3 min-h-0 flex-1 overflow-auto">
            {tab === 'keys' && (
              <>
                <div className="sticky top-0 z-10 grid grid-cols-[1fr_104px_104px] gap-2 border-b border-white/10 bg-[#2d263c] px-3.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[.12em] text-mist">
                  <span>Действие</span>
                  <span className="text-center">Основная</span>
                  <span className="text-center">Запасная</span>
                </div>
                {actions.map((a, i) => (
                  <div key={a.id}>
                    {actions[i - 1]?.g !== a.g && <div className="px-3.5 pb-1 pt-3 text-[11px] font-bold text-ember">{a.g}</div>}
                    <div
                      className="grid grid-cols-[1fr_104px_104px] items-center gap-2 border-b border-white/[.06] px-3.5 py-[5px]"
                      data-action={a.id}
                    >
                      <span className="text-[13px]">{a.n}</span>
                      {[0, 1].map(k => {
                        const on = wait?.[0] === a.id && wait[1] === k,
                          code = draft.binds[a.id][k];
                        return (
                          <button
                            key={k}
                            onClick={() => {
                              setNote('');
                              setWait([a.id, k]);
                            }}
                            className={`h-[26px] cursor-pointer truncate rounded-md border px-1 text-[12px] font-semibold transition ${on ? 'animate-pulse border-ember bg-ember/20 text-white' : code ? 'border-white/10 bg-white/[.07] hover:border-white/30' : 'border-dashed border-white/10 text-mist/60 hover:border-white/30'}`}
                          >
                            {on ? 'Нажмите…' : keyLabel(code)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </>
            )}
            {tab === 'game' && (
              <Row label="Никнейм" hint="Виден другим игрокам в лобби и в бою">
                <input
                  className="field h-9 w-full px-3 text-[13px]"
                  maxLength={16}
                  placeholder="Игрок"
                  value={draft.name || ''}
                  onChange={e => patch({ name: e.target.value })}
                />
              </Row>
            )}
            {tab === 'gfx' && (
              <Row label="Качество графики" hint="«Автоматически» стартует с быстрой графики и поднимает качество на сильном железе; «Высокое» и «Быстрое» фиксируют уровень без автоподстройки">
                <Segmented
                  value={draft.gfx}
                  options={[
                    ['auto', 'Автоматически'],
                    ['high', 'Высокое'],
                    ['low', 'Быстрое'],
                  ]}
                  onChange={gfx => patch({ gfx })}
                />
              </Row>
            )}
            {tab === 'sound' && (
              <>
                <Row label="Звук">
                  <Segmented value={draft.sound} options={onOff} onChange={sound => patch({ sound })} />
                </Row>
                <Row label="Громкость эффектов">
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={draft.volume}
                      onChange={e => patch({ volume: +e.target.value })}
                      className="flex-1 cursor-pointer"
                    />
                    <span className="w-10 text-right text-[12.5px] tabular-nums">{draft.volume}%</span>
                  </div>
                </Row>
              </>
            )}
            {tab === 'ui' && (
              <>
                <Row label="Цифры урона и лечения">
                  <Segmented value={draft.dmgText} options={onOff} onChange={dmgText => patch({ dmgText })} />
                </Row>
                <Row label="Тряска камеры">
                  <Segmented value={draft.shake} options={onOff} onChange={shake => patch({ shake })} />
                </Row>
              </>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
            <span className="mr-auto text-[11.5px] text-mist">
              {tab === 'keys' &&
                (note ||
                  (empty.length
                    ? `Без клавиши: ${empty.map(a => a.n).join(', ')}`
                    : wait
                      ? 'Esc — отмена, Delete — очистить'
                      : 'Esc всегда открывает паузу'))}
            </span>
            <button className="btn btn-ghost reset h-9 px-5 text-[13px]" onClick={reset}>
              По умолчанию
            </button>
            <button
              className="btn btn-cta save h-9 px-8 text-[13px]"
              onClick={() => {
                api.applySettings({ ...draft, name: (draft.name || '').trim() });
                close();
              }}
            >
              Сохранить
            </button>
          </div>
        </div>
      </section>
    </Overlay>
  );
}
