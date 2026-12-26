// Режимы, цвета слотов и правила рассадки. Общий модуль клиента и сервера.
export const MODES = {
  ffa: {
    id: 'ffa',
    n: 'FFA',
    title: 'Каждый сам за себя',
    desc: 'До шести одиночек на острове. Матч — по очкам за убийства или по победам в раундах.',
    size: 6,
    teams: 0,
  },
  '2v2': {
    id: '2v2',
    n: '2×2',
    title: 'Два на два',
    desc: 'Союзника нельзя ранить или оттолкнуть способностью. Матч — по очкам команды или по победам в раундах.',
    size: 4,
    teams: 2,
  },
  '3v3': {
    id: '3v3',
    n: '3×3',
    title: 'Три на три',
    desc: 'Командный бой: фокус цели, прикрытие союзников и обрушение острова под соперником. Матч — по очкам команды или по победам в раундах.',
    size: 6,
    teams: 2,
  },
};
export const MODE_IDS = ['ffa', '2v2', '3v3'];
// цвет закреплён за слотом (пригодится и для чата)
export const COLORS = ['#3d8bff', '#3fca74', '#a45cf0', '#f2bc3d', '#ff7b30', '#ff6fae'];
export const COLOR_NAMES = ['Синий', 'Зелёный', 'Фиолетовый', 'Жёлтый', 'Оранжевый', 'Розовый'];
export const TEAM_NAMES = ['Команда 1', 'Команда 2'];
export const MAP_NAMES = ['Лесной остров', 'Стылый шпиль', 'Пепельный кратер', 'Парящие острова']; // порядок как в THEMES
export const BOT_LEVELS = { easy: 'Новичок', normal: 'Боец', hard: 'Мастер' };
// Подсчёт матча — отдельная настройка поверх режима: 'points' (как было в FFA) или 'wins' (по победам в раундах, как в командных).
// Без явного scoring действует прежний дефолт режима: команды — по победам, FFA — по очкам.
export const cleanScoring = (mode, scoring) =>
  scoring === 'wins' || scoring === 'points' ? scoring : MODES[mode].teams ? 'wins' : 'points';
export const goalsFor = (mode, scoring) => (cleanScoring(mode, scoring) === 'wins' ? [3, 5, 7] : [10, 20, 30]);
export function scoringDesc(mode, scoring) {
  if (cleanScoring(mode, scoring) === 'wins')
    return 'Очков за убийства нет: раунд даёт +1 выжившей стороне, матч — до заданного числа побед.';
  return MODES[mode].teams
    ? 'Очки команде: +1 за убийство соперника и +1 за выигранный раунд.'
    : 'Очки: +1 за убийство, +1 каждому выжившему после смерти соперника и +1 победителю раунда.';
}
export const teamOf = (s, i) => (MODES[s.mode].teams ? Math.floor(i / (s.size / 2)) : i);

export function cleanSettings(o = {}) {
  const mode = MODES[o.mode] ? o.mode : 'ffa',
    M = MODES[mode];
  const size = M.teams ? M.size : Math.min(6, Math.max(2, Math.floor(+o.size) || 6));
  const scoring = cleanScoring(mode, o.scoring),
    goals = goalsFor(mode, scoring),
    goal = goals.includes(+o.goal) ? +o.goal : goals[1];
  const theme = o.theme !== null && o.theme !== '' && MAP_NAMES[+o.theme] ? +o.theme : -1;
  return { mode, size, scoring, goal, theme, fill: !!o.fill };
}

// seats: null — открытый слот | { kind: 'human', ... } | { kind: 'bot', level }
// Переносит участников в новую раскладку: люди остаются всегда, лишние боты отбрасываются.
export function reseat(seats, size) {
  const out = Array(size).fill(null),
    rest = [];
  seats.forEach((s, i) => {
    if (!s) return;
    if (i < size && !out[i]) out[i] = s;
    else rest.push(s);
  });
  rest.sort((a, b) => (a.kind === 'bot') - (b.kind === 'bot'));
  for (const s of rest) {
    let j = out.indexOf(null);
    if (j < 0 && s.kind === 'human') j = out.map(x => x?.kind).lastIndexOf('bot');
    if (j >= 0) out[j] = s;
  }
  return out;
}

// можно ли начинать: минимум двое, а в командном режиме — кто-то в каждой команде
export function startProblem(settings, seats) {
  if (settings.fill) return null;
  const filled = seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
  if (filled.length < 2) return 'Нужен хотя бы один соперник — добавь бота или дождись друга.';
  if (MODES[settings.mode].teams && new Set(filled.map(i => teamOf(settings, i))).size < 2)
    return 'В обеих командах должен быть хотя бы один боец.';
  return null;
}
