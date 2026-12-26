// Общий протокол клиента и сервера. Время боя ведёт сервер: 60 тиков/с, ввод игрока = «последнее известное состояние».
export const PROTO = 10,
  TICK_MS = 1000 / 60,
  BATCH = 2,
  INTRO_MS = 3600;
const r2 = v => Math.round(v * 100) / 100,
  num = (v, m) => {
    v = +v;
    return Number.isFinite(v) ? r2(Math.max(-m, Math.min(m, v))) : 0;
  };
export const cleanInput = f =>
  Array.isArray(f)
    ? [
        num(f[0], 1),
        num(f[1], 1),
        num(f[2], 60),
        num(f[3], 60),
        f[4] ? 1 : 0,
        typeof f[5] === 'string' && f[5].length === 1 && 'QEFRB'.includes(f[5]) ? f[5] : 0,
      ]
    : [0, 0, 0, 0, 0, 0];
// Сжатие: 0 вместо кадра игрока = «всё как в прошлом тике, без новых нажатий»; 0 вместо всего тика = не изменился никто.
const same = (a, b) => b && !a[5] && !b[5] && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3] && a[4] === b[4];
export function pack(frames, last) {
  let any = 0;
  const o = frames.map((f, i) => {
    if (!f || same(f, last[i])) return 0;
    last[i] = f[5] ? [...f.slice(0, 5), 0] : f;
    any = 1;
    return f;
  });
  return any ? o : 0;
}
export function unpack(p, last, n) {
  return Array.from({ length: n }, (_, i) => {
    const f = p ? p[i] : 0;
    if (!f) return last[i] || null;
    last[i] = f[5] ? [...f.slice(0, 5), 0] : f;
    return f;
  });
}
// контрольная сумма состояния боя: у всех игроков на одном тике обязана совпадать
export function hashWorld(w) {
  const b = new Float64Array(5),
    u8 = new Uint32Array(b.buffer);
  let h = 2166136261;
  for (const u of w.units) {
    b[0] = u.x;
    b[1] = u.z;
    b[2] = u.y;
    b[3] = u.hp;
    b[4] = u.face;
    for (const v of u8) h = Math.imul(h ^ v, 16777619);
  }
  h = Math.imul(h ^ w.arena.version, 16777619);
  h = Math.imul(h ^ w.projs.length, 16777619);
  return h >>> 0;
}
