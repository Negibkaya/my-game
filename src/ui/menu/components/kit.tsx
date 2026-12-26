import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { FaTimes, FaUserFriends } from 'react-icons/fa';
import { FaPeopleGroup, FaUsers } from 'react-icons/fa6';
import { getState, subscribe, api as rawApi } from '../../../services/store/ui-store.js';
import { MODES, MODE_IDS } from '../../../shared/modes.js';
import type { GameState, Api, ModeId } from '../types';

export const api = rawApi as Api;
export function useGame<T>(pick: (s: GameState) => T): T {
  return useSyncExternalStore(subscribe as (f: () => void) => () => void, () => pick(getState() as unknown as GameState));
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <h1
      className={`font-display leading-none tracking-tight text-white drop-shadow-[0_5px_0_rgba(20,14,34,.45)] ${className}`}
      aria-label="Обвал"
    >
      ОБВА<span className="ml-[.02em] inline-block translate-y-[.09em] rotate-[-9deg] text-[#ee5a33]">Л</span>
    </h1>
  );
}

export function Overlay({ children, tone = 'blur' }: { children: ReactNode; tone?: 'blur' | 'soft' }) {
  return (
    <div
      className={`fade-in scroll pointer-events-auto fixed inset-0 flex overflow-auto p-3 sm:p-6 ${tone === 'blur' ? 'bg-[#3a2b55]/45 backdrop-blur-[10px]' : 'bg-[#1c1828]/60 backdrop-blur-[4px]'}`}
    >
      {children}
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Закрыть"
      className="grid size-9 cursor-pointer place-items-center rounded-lg text-mist transition hover:bg-white/10 hover:text-white"
    >
      <FaTimes />
    </button>
  );
}

export function Header({ icon, title, sub, onClose }: { icon: ReactNode; title: string; sub?: string; onClose?: () => void }) {
  return (
    <header className="flex items-start gap-4">
      <span className="mt-0.5 text-[26px] text-white/90">{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[21px] font-bold leading-tight">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-mist">{sub}</p>}
      </div>
      {onClose && <CloseButton onClick={onClose} />}
    </header>
  );
}

export const ModeIcon = ({ mode }: { mode: ModeId }) =>
  mode === 'ffa' ? <FaUsers /> : mode === '2v2' ? <FaUserFriends /> : <FaPeopleGroup />;

export function ModeTabs({
  value,
  onChange,
  disabled,
  size = 'md',
}: {
  value: ModeId;
  onChange: (m: ModeId) => void;
  disabled?: boolean;
  size?: 'md' | 'lg';
}) {
  return (
    <div className={`grid grid-cols-3 ${size === 'lg' ? 'gap-3' : 'gap-2'}`} role="tablist">
      {(MODE_IDS as ModeId[]).map(m => (
        <button
          key={m}
          role="tab"
          aria-selected={value === m}
          data-mode={m}
          disabled={disabled && value !== m}
          onClick={() => value !== m && onChange(m)}
          className={`btn tab disabled:cursor-default disabled:opacity-35 ${value === m ? 'on' : ''} ${size === 'lg' ? 'h-13 text-[15px]' : 'h-9 min-w-[86px] px-3 text-[13px]'}`}
        >
          <ModeIcon mode={m} /> {(MODES as Record<ModeId, { n: string }>)[m].n}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex gap-1">
      {options.map(([v, n]) => (
        <button
          key={v}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={`btn tab h-8 flex-1 px-2.5 text-[12.5px] disabled:cursor-default ${value === v ? 'on' : 'disabled:opacity-40'}`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

// выпадающее меню: закрывается по клику мимо
export function Dropdown({
  trigger,
  children,
  align = 'left',
  width = 'w-52',
}: {
  trigger: (open: boolean, toggle: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  width?: string;
}) {
  const [open, setOpen] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener('mousedown', away, true);
    return () => removeEventListener('mousedown', away, true);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      {trigger(open, () => setOpen(o => !o))}
      {open && (
        <div className={`pop-in glass absolute top-[calc(100%+6px)] z-30 p-1.5 ${width} ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function Item({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-white/10 ${active ? 'text-ember' : ''}`}
    >
      {children}
    </button>
  );
}

export const fmtTime = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;
