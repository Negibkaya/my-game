// Патчноут 1.5: облики героев. Арканы — Нерея «Владычица Бездны» и Бабах «Звёздный канонир». Портреты рендерятся из самих моделей.
import { useState } from 'react';
import { SKINS } from '../../../content/skins.js';
import { useGame } from '../components/kit';

const HERO = { nerea: 'Нерея', babah: 'Бабах' } as const;
type HeroId = keyof typeof HERO;
// названия способностей — базовые, как в окне героя
const SLOT: Record<HeroId, Record<string, string>> = {
  nerea: { A: 'Обычная атака', Q: 'Приливная волна', E: 'Омут', F: 'Скольжение', R: 'Цунами' },
  babah: { A: 'Картечь', Q: 'Три петарды', E: 'Ракета-дура', F: 'Ракетный прыжок', R: 'Царь-бомба' },
};
const KEYS = ['A', 'Q', 'E', 'F', 'R'] as const;

export default function Patch15({ tab }: { tab: string }) {
  const img = useGame(s => s.img);
  const [hero, setHero] = useState<HeroId>('nerea');
  const skin = SKINS[hero][0];
  return (
    <>
      <div className="mb-3 mt-1 border-b border-gold/30 pb-2">
        <h3 className="font-display text-[20px] uppercase tracking-wide text-gold">Патч 1.5 · «Облики»</h3>
        <p className="mt-0.5 text-[12.5px] text-mist">Скины меняют модель, анимации и эффекты. Урон, перезарядки и хитбоксы — те же.</p>
        <div className="mt-2 flex gap-2" role="tablist" aria-label="Арканы">
          {(Object.keys(HERO) as HeroId[]).map(id => (
            <button
              key={id}
              role="tab"
              aria-selected={hero === id}
              onClick={() => setHero(id)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-bold transition ${hero === id ? '' : 'border-white/15 text-mist hover:border-white/40'}`}
              style={hero === id ? { borderColor: SKINS[id][0].c, color: SKINS[id][0].c, boxShadow: `0 0 14px ${SKINS[id][0].c}44` } : undefined}
            >
              {HERO[id]}
            </button>
          ))}
        </div>
      </div>
      {tab === 'main' ? (
        <>
          <div className="flex flex-wrap items-center justify-center gap-4 rounded-lg bg-black/20 p-4">
            <img src={img[hero]} alt={`${HERO[hero]}, базовый облик`} className="size-36" />
            <span className="text-[24px] text-mist">→</span>
            <img src={img[`${hero}@${skin.id}`]} alt={skin.n} className="size-36" />
          </div>
          <h4 className="mt-4 text-[16px] font-bold" style={{ color: skin.c }}>
            Аркана {hero === 'nerea' ? 'Нереи' : 'Бабаха'} «{skin.n}»
          </h4>
          <p className="mt-1 text-[13px] leading-relaxed text-[#d5d0e2]">{skin.d}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-[#d5d0e2]">
            <li>Окно выбора героя переделано: облик выбирается там же, перед каждым раундом.</li>
            <li>В онлайне твой облик видят все игроки.</li>
            {skin.extras.map(x => (
              <li key={x}>{x}.</li>
            ))}
          </ul>
        </>
      ) : (
        <div className="space-y-2">
          {KEYS.map(k => (
            <div key={k} className="rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-[11px] uppercase tracking-wider text-mist">{SLOT[hero][k]}</p>
              <p className="text-[14px] font-bold" style={{ color: skin.c }}>
                {skin.slots[k].n}
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#d5d0e2]">{skin.slots[k].d}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
