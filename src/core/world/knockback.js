/**
 * Отталкивание: чем меньше HP у цели, тем дальше она летит. Все крутилки — здесь.
 * Множитель: 100% HP → ×1, 50% → ×1,64, 20% → ×2,29, почти 0 → ×2,8.
 */
export const KB = {
  base: 1.35, // общий множитель дальности
  lowHp: 1.8, // прибавка к множителю при нуле HP
  softCap: 7, // дальше этой дистанции прирост режется — чтобы никто не улетал в стратосферу
  softRate: 0.35,
  nudge: 0.42, // толчок ударов без своего отброса: за каждую единицу урона
  nudgeMax: 0.9,
};

export function kbScale(hp, max) {
  const miss = 1 - Math.max(0, Math.min(1, hp / max));
  return 1 + KB.lowHp * miss * Math.sqrt(miss);
}

/** Итоговая дистанция отброса. Притяжение (отрицательный kb) от HP не зависит. */
export function kbDistance(kb, hp, max) {
  if (kb <= 0) return kb * KB.base;
  const d = kb * KB.base * kbScale(hp, max);
  return d > KB.softCap ? KB.softCap + (d - KB.softCap) * KB.softRate : d;
}
