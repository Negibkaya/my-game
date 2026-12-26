import crypto from 'node:crypto';

export const isAdminName = n =>
  String(n || '')
    .trim()
    .toLowerCase() === 'negibkiy';
export const cleanName = n => {
  const s = String(n || '')
    .replace(/[<>"&]/g, '')
    .trim()
    .slice(0, 16);
  return s || 'Игрок';
};
export const rndInt = n => crypto.randomInt(n);
export function shuffled(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = rndInt(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
