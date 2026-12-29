import { useRef, useState, type ReactNode } from 'react';
import { FaBalanceScale, FaBug, FaChevronDown, FaFlask, FaMountain, FaRunning, FaStar, FaUserNinja } from 'react-icons/fa';
import { HEROES } from '../../../content/heroes/index.js';
import { icon } from '../../hud/icons.js';
import { api, CloseButton, Dropdown, Item, Overlay, useGame } from '../components/kit';
import Patch13 from './Patch13';
import Patch15 from './Patch15';
import { HERO_PATCH, HERO_PATCH_11, HERO_PATCH_12, type HeroPatch, type Tag } from '../patch/data';
import forestOld from '../../../assets/patch/forest_old.jpg';
import forestNew from '../../../assets/patch/forest_new.jpg';
import iceOld from '../../../assets/patch/ice_old.jpg';
import iceNew from '../../../assets/patch/ice_new.jpg';
import lavaOld from '../../../assets/patch/lava_old.jpg';
import lavaNew from '../../../assets/patch/lava_new.jpg';
import skyOld from '../../../assets/patch/sky_old.jpg';
import skyNew from '../../../assets/patch/sky_new.jpg';
import runeOld from '../../../assets/patch/rune_old.jpg';
import runeNew from '../../../assets/patch/rune_new.jpg';
import itemsNew from '../../../assets/patch/items_new.jpg';

interface Ab {
  n: string;
  i: string;
}
interface Hero {
  n: string;
  c: string;
  kit: Record<string, Ab>;
}
const H = HEROES as unknown as Record<string, Hero>;
const num2 = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');

const TAGS: Record<Tag, [string, string]> = {
  rework: ['Переработка', 'bg-[#8b5cf6]'],
  buff: ['Усиление', 'bg-[#2f9e57]'],
  nerf: ['Ослабление', 'bg-[#c8433a]'],
  change: ['Изменения', 'bg-[#4b6bb5]'],
  new: ['Новый герой', 'bg-[#e08a2d]'],
};

const VER = { '1.5': 'Облики', '1.3': 'Живая сталь', '1.2': 'Прилив', '1.1': 'Долгий бой', '1.0': 'Без швов' } as const;
type Ver = keyof typeof VER;
const VERS = Object.keys(VER) as Ver[]; // новый патч — первым в списке
const SECTIONS = [
  ['main', 'Главное', FaStar],
  ['map', 'Ландшафт', FaMountain],
  ['items', 'Сущности', FaFlask],
  ['balance', 'Общий баланс', FaBalanceScale],
  ['heroes', 'Герои', FaUserNinja],
  ['anim', 'Анимации', FaRunning],
  ['fix', 'Исправления', FaBug],
] as const;

function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-3 mt-1 border-b border-gold/30 pb-2">
      <h3 className="font-display text-[20px] uppercase tracking-wide text-gold">{children}</h3>
      {sub && <p className="mt-0.5 text-[12.5px] text-mist">{sub}</p>}
    </div>
  );
}

const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="mb-5 space-y-1.5 text-[13.5px] leading-[1.5] text-bone/90">
    {items.map((t, i) => (
      <li key={i} className="flex gap-2.5">
        <span className="mt-[7px] size-1.5 shrink-0 rotate-45 bg-ember" />
        <span>{t}</span>
      </li>
    ))}
  </ul>
);

/** Шторка «было / стало»: тяни за разделитель. */
function Compare({ a, b, alt }: { a: string; b: string; alt: string }) {
  const [x, setX] = useState(50);
  return (
    <div className="relative aspect-[28/17] overflow-hidden rounded-xl border border-white/10 select-none">
      <img src={b} alt={`${alt}: стало`} className="absolute inset-0 size-full object-cover" />
      <img src={a} alt={`${alt}: было`} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_10px_#000]" style={{ left: `${x}%` }}>
        <span className="absolute left-1/2 top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[13px] font-bold text-ink">
          ⇆
        </span>
      </div>
      <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/65 px-2 py-0.5 text-[11px] font-bold">БЫЛО</span>
      <span className="pointer-events-none absolute right-2 top-2 rounded bg-ember px-2 py-0.5 text-[11px] font-bold">СТАЛО</span>
      <input
        type="range"
        min={0}
        max={100}
        value={x}
        onChange={e => setX(+e.target.value)}
        aria-label={`Сравнить: ${alt}`}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

function WinBar({ v, label, color }: { v: number; label: string; color: string }) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-9 text-mist">{label}</span>
      <div className="relative h-2.5 flex-1 rounded-full bg-black/35">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, (v / 3) * 100)}%`, background: color }} />
        <i className="absolute -inset-y-0.5 left-1/3 w-px bg-white/70" />
      </div>
      <b className="w-9 text-right tabular-nums">{v.toFixed(2).replace('.', ',')}</b>
    </div>
  );
}

function HeroCard({ p, img, showAttack }: { p: HeroPatch; img: string; showAttack?: boolean }) {
  const h = H[p.id],
    [label, bg] = TAGS[p.tag];
  return (
    <article id={`patch-${p.id}`} className="card mb-4 overflow-hidden">
      <header
        className="flex flex-wrap items-center gap-4 border-b border-white/10 p-3"
        style={{ background: `linear-gradient(90deg, ${h.c}30, transparent 70%)` }}
      >
        <img src={img} alt={h.n} className="size-16 rounded-lg bg-black/30 object-cover" style={{ boxShadow: `inset 0 -3px 0 ${h.c}` }} />
        <div className="min-w-[180px] flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-display text-[18px]" style={{ color: h.c }}>
              {h.n}
            </h4>
            <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${bg}`}>{label}</span>
          </div>
          <p className="mt-0.5 text-[12.5px] leading-snug text-mist">{p.note}</p>
          <p className="mt-1 text-[12px]">
            HP{' '}
            {p.hp[0] !== p.hp[1] && (
              <>
                <span className="text-mist line-through">{p.hp[0]}</span> →{' '}
              </>
            )}
            <b>{p.hp[1]}</b>
          </p>
        </div>
        <div className="w-full space-y-1 sm:w-56">
          <WinBar v={p.win[0]} label="было" color="#8a84a0" />
          <WinBar v={p.win[1]} label="стало" color={h.c} />
        </div>
      </header>
      <div className="flex flex-wrap gap-1.5 px-3 pt-3">
        {(['A', 'Q', 'E', 'F', 'R'] as const).map((k, i) => {
          // в 1.0 кд тычки не выводился — показываем ЛКМ только там, где это часть патча
          if (k === 'A' && !showAttack) return null;
          return (
            <span key={k} className="rounded bg-black/30 px-2 py-1 text-[11.5px] tabular-nums">
              <b className="mr-1 text-gold">{k === 'A' ? 'ЛКМ' : k}</b>
              {p.cd[i] !== p.now[i] && (
                <>
                  <span className="text-mist line-through">{num2(p.cd[i])}</span> →{' '}
                </>
              )}
              <b>{num2(p.now[i])} с</b>
            </span>
          );
        })}
      </div>
      <ul className="space-y-2 p-3">
        {p.changes.map(c => {
          const a = h.kit[c.k];
          return (
            <li key={c.k} className="flex gap-3">
              <span
                className="relative grid size-10 shrink-0 place-items-center rounded-lg bg-[#3a3252] [&>svg]:size-6"
                style={{ color: h.c }}
              >
                <span className="contents [&>svg]:size-6" dangerouslySetInnerHTML={{ __html: icon(a.i) }} />
                <b className="absolute -bottom-1 -right-1 rounded bg-white px-1 text-[9px] text-ink">{c.k === 'A' ? 'ЛКМ' : c.k}</b>
              </span>
              <div className="min-w-0 flex-1 text-[12.5px] leading-snug">
                <b className="text-[13px]">{a.n}</b>
                {c.renamed && <span className="ml-2 text-[11px] text-mist">вместо «{c.renamed}»</span>}
                <div className="mt-0.5 grid gap-x-3 sm:grid-cols-[2fr_3fr]">
                  <span className="text-mist">{c.was}</span>
                  <span className="text-[#b8f5c4]">→ {c.now}</span>
                </div>
              </div>
            </li>
          );
        })}
        {!p.changes.length && <li className="text-[12.5px] text-mist">Способности без изменений.</li>}
      </ul>
    </article>
  );
}

export default function PatchNotes() {
  const img = useGame(s => s.img);
  const [tab, setTab] = useState<(typeof SECTIONS)[number][0]>('main');
  const [ver, setVer] = useState<Ver>(VERS[0]); // последний патч открывается первым
  const body = useRef<HTMLDivElement>(null);
  const go = (id: typeof tab) => {
    setTab(id);
    body.current?.scrollTo({ top: 0 });
  };
  const jump = (id: string) => document.getElementById(`patch-${id}`)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <Overlay tone="soft">
      <div id="patch" className="glass pop-in m-auto flex h-[min(760px,100%)] w-[min(1040px,100%)] flex-col overflow-hidden md:flex-row">
        <nav className="flex shrink-0 gap-1 overflow-auto border-white/10 p-3 md:w-52 md:flex-col md:border-r">
          <div className="hidden px-2 pb-3 pt-1 md:block">
            <p className="font-display text-[24px] leading-none">ОБВАЛ</p>
            <p className="mt-1 text-[12px] font-bold text-ember">ПАТЧ {ver} · «{VER[ver]}»</p>
          </div>
          <div className="shrink-0 px-1 pb-1 md:px-2">
            <Dropdown
              width="w-40"
              trigger={(_, toggle) => (
                <button onClick={toggle} className="btn btn-ghost w-full !justify-between px-3 py-1.5 text-[12px]">
                  Патч {ver} <FaChevronDown className="text-[10px] text-mist" />
                </button>
              )}
            >
              {close => (
                <>
                  {VERS.map(v => (
                    <Item
                      key={v}
                      active={ver === v}
                      onClick={() => {
                        close();
                        setVer(v);
                        go('main');
                      }}
                    >
                      <span className="font-bold">Патч {v}</span>
                    </Item>
                  ))}
                </>
              )}
            </Dropdown>
          </div>
          {SECTIONS.filter(([id]) => ver !== '1.5' || id === 'main' || id === 'anim').map(([id, name, Icon]) => (
            <button key={id} onClick={() => go(id)} data-tab={id} className={`btn tab !justify-start px-3 py-2 text-[13px] ${tab === id ? 'on' : ''}`}>
              <Icon /> {ver === '1.3' && id === 'items' ? 'Эффекты' : ver === '1.3' && id === 'heroes' ? 'Модели' : name}
            </button>
          ))}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
            <span className="text-[12px] text-mist">Заметки разработчика</span>
            <CloseButton onClick={() => api.closeModal()} />
          </div>
          <div ref={body} className="scroll min-h-0 flex-1 overflow-auto p-4">
            {ver === '1.5' && <Patch15 tab={tab} />}
            {ver === '1.3' && <Patch13 tab={tab} />}
            {ver === '1.0' && tab === 'main' && (
              <>
                <Title>Коротко о патче</Title>
                <List
                  items={[
                    'Бой решают способности: обычная атака у всех героев — 1 урон.',
                    'Перезарядки: способности 8–15 с, ульты 34–42 с.',
                    'Земля без швов: гексы остались в механике, но не в картинке.',
                    'Из ящиков выпадают зелья. Новые руны и мина.',
                    'Переработаны Вольта, Кицу, Мортис, Сильфа, Бабах.',
                    'Фигурки ожили: жесты, мимика, пружинистый шаг.',
                  ]}
                />
                <Title sub="Доля побед относительно нормы (1,00). Симуляции ботов: 700 раундов до патча, 2000 после. На живых игроках цифры будут другими.">
                  Выравнивание сил
                </Title>
                <div className="mb-2 flex flex-wrap gap-x-4 text-[12px] text-mist">
                  <span>Было: от 0,17 до 2,73</span>
                  <b className="text-[#b8f5c4]">Стало: от 0,85 до 1,12</b>
                </div>
                <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {HERO_PATCH.map(p => (
                    <button
                      key={p.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg p-1 text-left hover:bg-white/5"
                      onClick={() => {
                        go('heroes');
                        setTimeout(() => jump(p.id), 50);
                      }}
                    >
                      <img src={img[p.id]} alt="" className="size-9 rounded-md bg-black/30" />
                      <div className="min-w-0 flex-1">
                        <b className="text-[12px]">{H[p.id].n}</b>
                        <WinBar v={p.win[0]} label="было" color="#8a84a0" />
                        <WinBar v={p.win[1]} label="стало" color={H[p.id].c} />
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
            {ver === '1.0' && tab === 'map' && (
              <>
                <Title sub="Тяни разделитель, чтобы сравнить.">Лесной остров</Title>
                <Compare a={forestOld} b={forestNew} alt="Лесной остров" />
                <div className="h-3" />
                <List items={['Трава с травинками и клевером, песок с галькой, площадь из неровных каменных плит.', 'Вода — цельное озеро: глубина, блики, пена у берега.', 'Высокая трава — изогнутые травинки, перекрывают соседние клетки.']} />
                <Title>Снежная карта · Стылый шпиль</Title>
                <Compare a={iceOld} b={iceNew} alt="Стылый шпиль" />
                <div className="h-3" />
                <List items={['Снежные наносы и искры.', 'Каток — сплошной лёд с прожилками и бегущим бликом.']} />
                <Title>Пепельный кратер</Title>
                <Compare a={lavaOld} b={lavaNew} alt="Пепельный кратер" />
                <div className="h-3" />
                <List items={['Лава течёт: корка, светящиеся разломы, тёмный спёкшийся берег.', 'В пепле тлеют трещины.']} />
                <Title>Парящие острова</Title>
                <Compare a={skyOld} b={skyNew} alt="Парящие острова" />
                <div className="h-3" />
                <Title>Все карты</Title>
                <List
                  items={[
                    'Типы поверхности плавно перетекают друг в друга.',
                    'Берега острова скруглены, кромка плавно уходит в тёмное скальное основание.',
                    'Предупреждение об обрушении и повреждения растекаются мягким пятном.',
                    'Физика, трещины и обрушение по-прежнему считаются по клеткам.',
                  ]}
                />
              </>
            )}
            {ver === '1.0' && tab === 'items' && (
              <>
                <Title sub="Пьедестал убран: руна парит, вращается и видна издалека.">Руны</Title>
                <div className="mb-4">
                  <Compare a={runeOld} b={runeNew} alt="Руна" />
                </div>
                <List items={['Двойной урон — синий кристалл со скрещёнными клинками.', 'Лечение — зелёный кристалл с каплей жизни.', 'Числа не изменились: 10 HP, +50 HP или ×2 урона на 12 с.']} />
                <Title sub="Красное — лечение, жёлтое — скорость, фиолетовое — невидимость, синее — перезарядка.">Зелья и мина</Title>
                <img src={itemsNew} alt="Зелья и мина" className="mb-3 w-full rounded-xl border border-white/10" />
                <List
                  items={[
                    'Ящик больше не выдаёт бонус мгновенно: на его месте крутится зелье. Забирает тот, кто первым наступит.',
                    'Зелье ждёт 20 с и исчезает. Боты за ним ходят.',
                    'Пустой ящик: 25% → 12%. Лечение 20%, остальные эффекты по 16%, мина 20%.',
                    'Мина: новая модель с шипами, мигающей лампой и кольцом опасности.',
                  ]}
                />
                <Title>Башня Tesla</Title>
                <List items={['10 HP, живёт 10 с, радиус 3,2. Раз в 1,4 с: стан 0,25 с и отталкивание.', 'Урона не наносит. Обычная атака снимает с неё 2 HP. Одна на Вольту.']} />
              </>
            )}
            {ver === '1.0' && tab === 'balance' && (
              <>
                <Title>Обычные атаки</Title>
                <List items={['Базовый урон всех героев — 1. Каждое попадание бьёт отдельно: дробь Бабаха, обе пули Нимбы в гневе и чакрам Нокса на возврате наносят свой урон.', 'Убраны скрытые бонусы к тычкам: метка Нокса, двойной кулак Базальта и Кицу.', 'Будящий удар и бонус от хмари Квакса усиливают только способности.', 'Руна двойного урона по-прежнему удваивает всё.']} />
                <Title>Здоровье по ролям</Title>
                <List items={['Было 40 у всех. Ближний бой — 40–47, стрелки — 33–42. Точные значения — в разделе «Герои».']} />
                <Title>Скачок (пробел)</Title>
                <List
                  items={[
                    'Дальность: ~3 гекса → 2 гекса, в падении — та же.',
                    'Перезарядка: 22 → 35 с: редкий «второй шанс».',
                  ]}
                />
                <Title>Темп</Title>
                <List items={['Обычные атаки чуть быстрее, чтобы урон в 1 не растягивал раунд.', 'Медиана раунда в симуляции: 50 → 44 с.']} />
              </>
            )}
            {ver === '1.0' && tab === 'heroes' && (
              <>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {HERO_PATCH.map(p => (
                    <button key={p.id} onClick={() => jump(p.id)} title={H[p.id].n} className="cursor-pointer rounded-lg border border-white/10 hover:border-ember">
                      <img src={img[p.id]} alt={H[p.id].n} className="size-10" />
                    </button>
                  ))}
                </div>
                {HERO_PATCH.map(p => (
                  <HeroCard key={p.id} p={p} img={img[p.id]} />
                ))}
              </>
            )}
            {ver === '1.0' && tab === 'anim' && (
              <>
                <Title>Характер в покое</Title>
                <List
                  items={[
                    'Базальт играет мускулами и отряхивается.',
                    'Бабах и Квакс хохочут и подпрыгивают.',
                    'Нокс и Эон крутят оружие и осматриваются.',
                    'Сильфа потягивается и проверяет лук, Мортис разглядывает меч.',
                    'Инея, Вольта, Икар и Оро слегка парят.',
                  ]}
                />
                <Title>В бою</Title>
                <List items={['Присед на замахе, рывок вверх на ударе.', 'Пружинящий шаг, тяжёлые герои топают сильнее.', 'Глаза: щурятся в атаке, жмурятся от удара, округляются в падении, улыбаются при победе.', 'Девятихвостая: веер из девяти огненных хвостов.']} />
              </>
            )}
            {ver === '1.0' && tab === 'fix' && (
              <>
                <Title>Исправления</Title>
                <List
                  items={[
                    'Мина из ящика становилась невидимой через 0,3 с после появления. Теперь видна, пока не взорвётся.',
                    'Мины и зелья не расталкивают героев.',
                  ]}
                />
              </>
            )}
            {ver === '1.1' && tab === 'main' && (
              <>
                <Title>Коротко о патче</Title>
                <List
                  items={[
                    'Бои стали дольше: урон способностей снижен, обычные атаки реже. HP не накручивали.',
                    'Обычные способности бьют на 2–4 целых урона. Дробных чисел у способностей больше нет.',
                    'Отталкивание на низком HP смягчено: максимум ×1,5 вместо ×2,8.',
                    'Остров шире на одно кольцо, но рушится быстрее.',
                    'Картинка больше не «мылится» после сворачивания окна или разового лага.',
                    'Улучшена оптимизация: игра стала легче для слабых компьютеров.',
                  ]}
                />
                <Title sub="Симуляции ботов, FFA 2–6 игроков. Боты дерутся без передышки, живые игроки обычно выжидают, поэтому у людей бои должны быть ещё дольше.">
                  Медиана раунда
                </Title>
                <div className="mb-5 grid gap-2 sm:grid-cols-3">
                  {[
                    ['Боты «Боец»', '41', '51'],
                    ['Боты «Мастер»', '46', '56'],
                    ['Командные бои', '39', '51'],
                  ].map(([name, was, now]) => (
                    <div key={name} className="card p-3 text-center">
                      <p className="text-[12px] text-mist">{name}</p>
                      <p className="mt-1 text-[20px] tabular-nums">
                        <span className="text-mist line-through">{was}</span> → <b className="text-[#b8f5c4]">{now} с</b>
                      </p>
                    </div>
                  ))}
                </div>
                <Title sub="Доля побед относительно нормы (1,00). Боты «Боец», по 1500 раундов до и после.">Сила героев</Title>
                <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {HERO_PATCH_11.map(p => (
                    <button
                      key={p.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg p-1 text-left hover:bg-white/5"
                      onClick={() => {
                        go('heroes');
                        setTimeout(() => jump(p.id), 50);
                      }}
                    >
                      <img src={img[p.id]} alt="" className="size-9 rounded-md bg-black/30" />
                      <div className="min-w-0 flex-1">
                        <b className="text-[12px]">{H[p.id].n}</b>
                        <WinBar v={p.win[0]} label="было" color="#8a84a0" />
                        <WinBar v={p.win[1]} label="стало" color={H[p.id].c} />
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
            {ver === '1.1' && tab === 'map' && (
              <>
                <Title>Остров</Title>
                <List
                  items={[
                    'Все острова шире на одно кольцо гексов.',
                    'Начало обвала раньше — с 30-й секунды, края осыпаются на 10% быстрее.',
                    'Лава: 1,2 → 1 урона за тик. Огненные смерчи: 1,6 → 1.',
                    'Ивенты: метеорит 6 → 4, молния 4 → 3, сосулька 3 → 2.',
                  ]}
                />
              </>
            )}
            {ver === '1.1' && tab === 'items' && (
              <>
                <Title>Мина из ящика</Title>
                <List items={['Урон 6 → 4. Отброс больше не растёт, когда HP мало.']} />
                <Title>Деревья</Title>
                <List items={['Дерево за сруб даёт 2 HP вместо 1.']} />
              </>
            )}
            {ver === '1.1' && tab === 'balance' && (
              <>
                <Title>Отталкивание</Title>
                <List
                  items={[
                    'Дальность отброса растёт при низком HP, но максимум ×1,5 (было почти ×2,8).',
                    'Удары без своего отброса больше не толкают.',
                  ]}
                />
                <Title>Обычные атаки</Title>
                <List
                  items={[
                    'Перезарядка выросла: было 0,72–1,52 с, стало 1,14–1,48 с. Урон по-прежнему 1.',
                    'Пауза после 4-го удара не изменилась.',
                  ]}
                />
                <Title>Способности</Title>
                <List items={['Урон снижен и округлён до целых. Ульты остались мощными.', 'Перезарядки Q, E, F: +1 с (теперь 9–15 с). Ульты без изменений.', '«Скачок»: дальность 2 → 3 гекса, в падении — 4.']} />
              </>
            )}
            {ver === '1.1' && tab === 'heroes' && (
              <>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {HERO_PATCH_11.map(p => (
                    <button key={p.id} onClick={() => jump(p.id)} title={H[p.id].n} className="cursor-pointer rounded-lg border border-white/10 hover:border-ember">
                      <img src={img[p.id]} alt={H[p.id].n} className="size-10" />
                    </button>
                  ))}
                </div>
                {HERO_PATCH_11.map(p => (
                  <HeroCard key={p.id} p={p} img={img[p.id]} showAttack />
                ))}
              </>
            )}
            {ver === '1.1' && tab === 'anim' && (
              <>
                <Title>Анимации</Title>
                <List items={['В этой теме изменений нет.']} />
              </>
            )}
            {ver === '1.1' && tab === 'fix' && (
              <>
                <Title>Исправления</Title>
                <List items={['Картинка больше не «мылится» после сворачивания окна или разового лага: было до 40% разрешения без возврата, стало не ниже 75%, качество восстанавливается само.']} />
              </>
            )}
            {ver === '1.2' && tab === 'main' && (
              <>
                <Title>Коротко о патче</Title>
                <List
                  items={[
                    'Пять новых героев «Прилива»: Нерея, Атлант, Рысь, Кар и Мухомор (помечены NEW в выборе героя).',
                    'Новые состояния: «Мокрый», «Щит» и «Стойкость», «Кровотечение» и «Добыча», «Страх» и «Слепота», «Яд» и «Хрупкость». Подробности — в разделе «Общий баланс».',
                    'Нерея в воде — дома: скорость и перезарядка быстрее, а не медленнее.',
                  ]}
                />
                <Title sub="Доля побед относительно нормы (1,00), симуляция ботов на 500 раундов. Герои новые — сравнивать не с чем, «было» нет. На живых игроках цифры будут другими.">
                  Сила новых героев
                </Title>
                <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {HERO_PATCH_12.map(p => (
                    <button
                      key={p.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg p-1 text-left hover:bg-white/5"
                      onClick={() => {
                        go('heroes');
                        setTimeout(() => jump(p.id), 50);
                      }}
                    >
                      <img src={img[p.id]} alt="" className="size-9 rounded-md bg-black/30" />
                      <div className="min-w-0 flex-1">
                        <b className="text-[12px]">{H[p.id].n}</b>
                        <WinBar v={p.win[1]} label="стало" color={H[p.id].c} />
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
            {ver === '1.2' && tab === 'map' && (
              <>
                <Title>Ландшафт</Title>
                <List items={['В этой теме изменений нет. Собственно «прилив» — это герои и их состояния, а не карта.']} />
              </>
            )}
            {ver === '1.2' && tab === 'items' && (
              <>
                <Title>Сущности</Title>
                <List items={['В этой теме изменений нет: капкан Рыси и пугало Кара — способности героев, а не предметы на карте.']} />
              </>
            )}
            {ver === '1.2' && tab === 'balance' && (
              <>
                <Title>Новые состояния</Title>
                <List
                  items={[
                    '«Мокрый» (Нерея): огонь гаснет, лёд замораживает с первого удара, «Шок» оглушает на 1,4 с и бьёт на +1 урона.',
                    '«Щит» и «Стойкость» (Атлант): щит поглощает урон до нуля; стойкий герой не поддаётся отбросу, оглушению, сну, страху и замедлению.',
                    '«Кровотечение» и «Добыча» (Рысь): 1 урона за каждые 4 м пути цели, у «добычи» — в 1,5 раза быстрее; невидимость не спасает.',
                    '«Страх» и «Слепота» (Кар): напуганный бежит прочь от источника и не слушается стика; слепой стреляет и кастует мимо.',
                    '«Яд» и «Хрупкость» (Мухомор): до 3 стаков яда, на трёх заражает здоровых врагов рядом; хрупкая цель получает урон ×1,5 и отброс ×1,4.',
                    'Нерея в воде: скорость ×1,2 и перезарядка ×1,25 вместо обычных штрафов воды.',
                  ]}
                />
              </>
            )}
            {ver === '1.2' && tab === 'heroes' && (
              <>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {HERO_PATCH_12.map(p => (
                    <button key={p.id} onClick={() => jump(p.id)} title={H[p.id].n} className="cursor-pointer rounded-lg border border-white/10 hover:border-ember">
                      <img src={img[p.id]} alt={H[p.id].n} className="size-10" />
                    </button>
                  ))}
                </div>
                {HERO_PATCH_12.map(p => (
                  <HeroCard key={p.id} p={p} img={img[p.id]} showAttack />
                ))}
              </>
            )}
            {ver === '1.2' && tab === 'anim' && (
              <>
                <Title>Характер в покое</Title>
                <List
                  items={[
                    'Нерея парит, крутится и машет рукой.',
                    'Атлант играет мускулами, тянется и топает.',
                    'Рысь осматривается, разглядывает добычу и подпрыгивает.',
                    'Кар трясётся, крутится и хохочет.',
                    'Мухомор хохочет, подпрыгивает и кивает.',
                  ]}
                />
              </>
            )}
            {ver === '1.2' && tab === 'fix' && (
              <>
                <Title>Исправления</Title>
                <List items={['Исправлений в этом патче нет — только новые герои и их состояния.']} />
              </>
            )}
          </div>
        </div>
      </div>
    </Overlay>
  );
}
