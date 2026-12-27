/**
 * Отталкивание: чем меньше HP у цели, тем дальше она летит — но заметно слабее, чем раньше.
 * Множитель: 100% HP → ×1, 50% → ×1,18, 20% → ×1,36, почти 0 → ×1,5.
 */
export const KB = {
  base: 1.35, // общий множитель дальности
  lowHp: 0.5, // прибавка к множителю при нуле HP (потолок ×1,5)
  softCap: 7, // дальше этой дистанции прирост режется — чтобы никто не улетал в стратосферу
  softRate: 0.35,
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
