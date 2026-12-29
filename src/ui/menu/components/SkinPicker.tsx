import { FaCheck } from 'react-icons/fa';
import { skinKey, skinsOf } from '../../../content/skins.js';
import { api } from './kit';

/** Выбор облика героя: карточки с рендером модели. Клик сразу надевает скин (это косметика). */
export default function SkinPicker({
  hero,
  name,
  selected,
  img,
}: {
  hero: string;
  name: string;
  selected: string;
  img: Record<string, string>;
}) {
  const list = skinsOf(hero) as { id: string; n: string; rarity: string; c: string; c2: string }[];

  if (list.length < 2)
    return (
      <p className="glass pointer-events-auto rounded-full px-4 py-1.5 text-[11.5px] text-mist">
        У героя «{name}» пока только базовый облик
      </p>
    );

  return (
    <section className="glass pointer-events-auto w-full max-w-[470px] p-2.5 text-left" aria-label="Облики героя">
      <div className="mb-2 flex items-baseline justify-between px-0.5">
        <h3 className="text-[10px] font-bold uppercase tracking-[.18em] text-mist">Облик</h3>
        <span className="text-[10px] text-mist">только внешний вид — урон и перезарядки те же</span>
      </div>
      <div className="grid grid-cols-2 gap-2" role="radiogroup">
        {list.map(s => {
          const on = s.id === selected;
          return (
            <button
              key={s.id || 'base'}
              role="radio"
              aria-checked={on}
              data-skin={s.id || 'base'}
              onClick={() => api.pickSkin(hero, s.id)}
              className={`skin-card group relative flex cursor-pointer items-center gap-2 overflow-hidden rounded-lg border p-1 pr-2 text-left transition ${on ? '' : 'border-white/10 hover:border-white/40'}`}
              style={{
                background: `linear-gradient(105deg, ${s.c}${on ? '55' : '22'}, #221d30 75%)`,
                ...(on ? { borderColor: s.c, boxShadow: `0 0 0 1px ${s.c}, 0 0 18px ${s.c}55` } : {}),
              }}
            >
              <img
                src={img[skinKey(hero, s.id)]}
                alt=""
                className="size-[62px] shrink-0 object-cover transition group-hover:scale-110 max-lg:size-11"
              />
              <span className="min-w-0">
                <span className="block text-[9px] font-bold uppercase tracking-[.14em]" style={{ color: s.id ? s.c2 : '#a8a1bb' }}>
                  {s.rarity}
                </span>
                <span className="block text-[12px] font-semibold leading-tight">{s.n}</span>
              </span>
              {on && (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full text-[9px] text-ink" style={{ background: s.c }}>
                  <FaCheck />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
