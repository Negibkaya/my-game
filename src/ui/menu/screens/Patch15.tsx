// Патчноут 1.5: облики героев. Первый — аркана Нереи. Портреты рендерятся из самих моделей.
import { SKINS } from '../../../content/skins.js';
import { useGame } from '../components/kit';

const SLOT = { A: 'Обычная атака', Q: 'Приливная волна', E: 'Омут', F: 'Скольжение', R: 'Цунами' } as const;

export default function Patch15({ tab }: { tab: string }) {
  const img = useGame(s => s.img);
  const skin = SKINS.nerea[0];
  return (
    <>
      <div className="mb-3 mt-1 border-b border-gold/30 pb-2">
        <h3 className="font-display text-[20px] uppercase tracking-wide text-gold">Патч 1.5 · «Облики»</h3>
        <p className="mt-0.5 text-[12.5px] text-mist">Скины меняют модель, анимации и эффекты. Урон, перезарядки и хитбоксы — те же.</p>
      </div>
      {tab === 'main' ? (
        <>
          <div className="flex flex-wrap items-center justify-center gap-4 rounded-lg bg-black/20 p-4">
            <img src={img.nerea} alt="Нерея, базовый облик" className="size-36" />
            <span className="text-[24px] text-mist">→</span>
            <img src={img[`nerea@${skin.id}`]} alt={skin.n} className="size-36" />
          </div>
          <h4 className="mt-4 text-[16px] font-bold" style={{ color: skin.c }}>
            Аркана Нереи «{skin.n}»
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
          {(Object.keys(SLOT) as (keyof typeof SLOT)[]).map(k => (
            <div key={k} className="rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-[11px] uppercase tracking-wider text-mist">{SLOT[k]}</p>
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
