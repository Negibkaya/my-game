import path from 'node:path';
import { ROOT } from '../config.mjs';
import fs from 'node:fs';
import { sanitizeBalance } from '../../src/core/balance/balance.js';
import { state } from './mutable.mjs';

// базовый баланс из админ-панели: живёт в balance-v3.json, раздаётся всем клиентам (иначе lockstep разойдётся)
export const balPath = path.join(ROOT, 'balance-v3.json');
try {
  state.serverBalance = sanitizeBalance(JSON.parse(fs.readFileSync(balPath, 'utf8')));
} catch {}
export function saveBalanceFile() {
  try {
    fs.writeFileSync(balPath, JSON.stringify(state.serverBalance, null, 1));
  } catch (e) {
    console.error('balance-v3.json', e);
  }
}
