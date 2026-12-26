// Сглаживание картинки: бой считается шагами по 1/60 с, а экран рисует когда хочет (и тики по сети идут неровно).
// Перед отрисовкой ставим бойцов и снаряды МЕЖДУ прошлым и текущим тиком, после отрисовки возвращаем точные значения —
// симуляция (и синхронность игроков) не меняется.
const JUMP = 1.6; // дальше за один тик — это телепорт, его не размазываем
const saved = [];

export function remember(w) {
  for (const u of w.units) {
    u._px = u.x;
    u._py = u.y;
    u._pz = u.z;
  }
  for (const p of w.projs) {
    p._px = p.x;
    p._pz = p.z;
  }
}

export function blend(w, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  for (const o of w.units) {
    if (o._px === undefined || Math.hypot(o.x - o._px, o.z - o._pz) > JUMP) continue;
    saved.push([o, o.x, o.y, o.z]);
    o.x = o._px + (o.x - o._px) * a;
    o.y = o._py + (o.y - o._py) * a;
    o.z = o._pz + (o.z - o._pz) * a;
  }
  for (const p of w.projs) {
    if (p._px === undefined || Math.hypot(p.x - p._px, p.z - p._pz) > JUMP) continue;
    saved.push([p, p.x, undefined, p.z]);
    p.x = p._px + (p.x - p._px) * a;
    p.z = p._pz + (p.z - p._pz) * a;
    p.v.update(0, p); // переставить модельку снаряда (dt=0 — без новых частиц)
  }
}

export function restore() {
  for (const [o, x, y, z] of saved) {
    o.x = x;
    o.z = z;
    if (y !== undefined) o.y = y;
  }
  saved.length = 0;
}
