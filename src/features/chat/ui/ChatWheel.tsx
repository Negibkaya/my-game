import { useEffect, useState, type CSSProperties } from 'react';
import type { ChatController } from '../core/chat-controller';
import { emotes, phrases } from '../core/registry';
import type { ChatState } from '../core/store';
import { setChatState } from '../core/store';
import type { WheelItem } from '../core/types';

const PAGE = 8;
const RADIUS = 128;
const DEAD_ZONE = 42;

/** Колесо в духе Dota 2: зажать клавишу, повести мышью в сторону сектора, отпустить. */
export function ChatWheel({ wheel, controller }: { wheel: NonNullable<ChatState['wheel']>; controller: ChatController<any> }) {
  const { def, x, y } = wheel;
  const pages = Math.max(1, Math.ceil(def.items.length / PAGE));
  const page = wheel.page % pages;
  const items = def.items.slice(page * PAGE, page * PAGE + PAGE);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const dx = e.clientX - x;
      const dy = e.clientY - y;
      // сектор 0 — сверху, дальше по часовой стрелке
      const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      const i = Math.hypot(dx, dy) < DEAD_ZONE ? -1 : Math.round(turn * PAGE) % PAGE;
      setActive(i);
      controller.hovered = items[i] ?? null;
    };
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  });

  const turnPage = (step: number) => {
    controller.hovered = null;
    setActive(-1);
    setChatState({ wheel: { ...wheel, page: (page + step + pages) % pages } });
  };

  return (
    <div
      className="chat-wheel-backdrop"
      onWheel={e => {
        e.stopPropagation(); // иначе камера приблизится
        if (pages > 1) turnPage(Math.sign(e.deltaY));
      }}
      onMouseDown={e => {
        if (e.button === 2 && pages > 1) turnPage(1);
        if (e.button === 0) controller.closeWheel(true);
      }}
    >
      <div className="chat-wheel" style={{ left: x, top: y }}>
        <div className="chat-wheel-hub">
          <b>{def.title}</b>
          {pages > 1 && (
            <small>
              {page + 1}/{pages} · колёсико
            </small>
          )}
        </div>
        {Array.from({ length: PAGE }, (_, i) => {
          const a = (i / PAGE) * Math.PI * 2;
          const style: CSSProperties = { left: Math.sin(a) * RADIUS, top: -Math.cos(a) * RADIUS };
          const item = items[i];
          return (
            <div key={i} className={`chat-sector${i === active && item ? ' is-active' : ''}${item ? '' : ' is-empty'}`} style={style}>
              {item && <SectorContent item={item} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SectorContent({ item }: { item: WheelItem }) {
  if (item.kind === 'phrase') return <span>{phrases.get(item.id)?.label}</span>;
  const emote = emotes.get(item.id);
  if (!emote) return null;
  return (
    <>
      {emote.image ? <img src={emote.image} alt="" /> : <i>{emote.emoji}</i>}
      <small>{emote.label}</small>
    </>
  );
}
