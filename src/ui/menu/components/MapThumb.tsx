// миниатюра острова в цветах темы арены (theme: -1 — случайная)
const LOOK = [
  { sky: ['#8fc7ee', '#e8c9d8'], cap: '#79b851', alt: '#93cc62', path: '#e2cc9e', rock: '#7b5d4b' },
  { sky: ['#4a5f92', '#c3d6ee'], cap: '#b4cbdd', alt: '#d3e4f0', path: '#7288ab', rock: '#4a5c83' },
  { sky: ['#7a2e2a', '#ff9a45'], cap: '#5b4f5e', alt: '#6d5d6b', path: '#98786a', rock: '#332b37' },
  { sky: ['#343b85', '#d9b3e0'], cap: '#8fc7a8', alt: '#a8dcc0', path: '#cabfde', rock: '#6a597f' },
];
const CELLS = [
  [16, 11],
  [24, 11],
  [32, 11],
  [12, 16],
  [20, 16],
  [28, 16],
  [36, 16],
  [16, 21],
  [24, 21],
  [32, 21],
];
// парящие острова: несколько маленьких кучек с разломами между ними
const ISLES = [
  [22, 16],
  [26, 18],
  [22, 20.5],
  [8, 9],
  [12, 11],
  [37, 8],
  [41, 10],
  [9, 24],
  [38, 23],
  [34, 25],
];
const hex = (x: number, y: number) =>
  `${x},${y - 4.4} ${x + 4},${y - 2.2} ${x + 4},${y + 2.2} ${x},${y + 4.4} ${x - 4},${y + 2.2} ${x - 4},${y - 2.2}`;

export default function MapThumb({ theme, className = '' }: { theme: number; className?: string }) {
  const t = LOOK[theme];
  if (!t)
    return (
      <span
        className={`grid shrink-0 place-items-center rounded-md bg-gradient-to-br from-[#4d7d4a] via-[#5a6c99] to-[#8a4436] text-[13px] font-bold ${className}`}
      >
        ?
      </span>
    );
  return (
    <svg
      viewBox="0 0 48 32"
      preserveAspectRatio="xMidYMid slice"
      className={`shrink-0 rounded-md ${className}`}
      style={{ background: `linear-gradient(${t.sky[0]}, ${t.sky[1]})` }}
      aria-hidden
    >
      {theme !== 3 && <path d="M8 17 L14 27 L21 24 L26 31 L32 24 L37 26 L40 17 Z" fill={t.rock} />}
      {(theme === 3 ? ISLES : CELLS).map(([x, y], i) => (
        <polygon key={i} points={hex(x, y)} fill={i === 4 || i === 5 ? t.path : i % 3 ? t.cap : t.alt} />
      ))}
    </svg>
  );
}
