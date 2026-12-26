import { HEROES } from '../../content/heroes/index.js';
import { SCHEMES, setBinds, getBinds, cloneBinds } from '../../engine/input/input.js';
import { MODES } from '../../shared/modes.js';
import { applyBalance, defaultBalance } from '../../core/balance/balance.js';
import { session } from '../session.js';

export const store = {
  get() {
    try {
      return JSON.parse(localStorage.getItem('obval') || '{}');
    } catch {
      return {};
    }
  },
  set(v) {
    try {
      localStorage.setItem('obval', JSON.stringify(v));
    } catch {}
  },
};
export const S = {
  hero: 'volta',
  bots: 5,
  level: 'normal',
  goal: 20,
  scheme: 'wasd',
  sound: 'on',
  gfx: 'high',
  name: '',
  volume: 70,
  dmgText: 'on',
  shake: 'on',
  mode: '2v2',
  scoring: null,
  binds: null,
  ...store.get(),
};
if (!HEROES[S.hero]) S.hero = 'volta';
if (!SCHEMES[S.scheme]) S.scheme = 'wasd';
if (!MODES[S.mode]) S.mode = '2v2';
if (!['points', 'wins'].includes(S.scoring)) S.scoring = MODES[S.mode].teams ? 'wins' : 'points';
setBinds(S.binds);
S.binds = cloneBinds(getBinds());
// базовый баланс из админ-панели (localStorage; в онлайне сервер пришлёт свой и он применится со следующего раунда)
export const balStore = {
  get() {
    try {
      return JSON.parse(localStorage.getItem('obval-balance-v2') || 'null');
    } catch {
      return null;
    }
  },
  set(v) {
    try {
      localStorage.setItem('obval-balance-v2', JSON.stringify(v));
    } catch {}
  },
};
export function applyPendingBalance() {
  if (!session.pendingBalance) return;
  const b = applyBalance(session.pendingBalance);
  balStore.set(b);
  session.pendingBalance = null;
}
defaultBalance(); // зафиксировать исходный баланс до применения сохранённого
// зафиксировать исходный баланс до применения сохранённого
{
  const savedBal = balStore.get();
  if (savedBal) applyBalance(savedBal);
}
