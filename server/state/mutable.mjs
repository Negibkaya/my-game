import { sanitizeBalance } from '../../src/core/balance/balance.js';
export const state = {
  nextId: 1,
  serverBalance: sanitizeBalance(null),
};
