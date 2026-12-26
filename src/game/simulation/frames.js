import { fx, input, pressQ, ZERO_F, hbufs } from '../context.js';
import { session } from '../session.js';
import { aim } from '../render/projection.js';

export const RIGHT = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
export const UPV = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
export function produceFrame() {
  // сэмпл устройств локального игрока в инпут-фрейм тика: движение, прицел, зажатая атака, нажатия способностей
  if (!session.me || session.me.dead) {
    pressQ.length = 0;
    input.mouse.lt = false;
    return { ...ZERO_F, ax: session.me?.x || 0, az: session.me?.z || 0 };
  }
  if (session.paused) {
    pressQ.length = 0;
    input.mouse.lt = false;
    return { ...ZERO_F, ax: session.me.x, az: session.me.z };
  } // оверлей паузы в онлайне: герой стоит, бой идёт по серверу
  const p = aim();
  session.me.ax = p.x;
  session.me.az = p.z;
  const d = input.dir();
  if (d.x || d.y) {
    session.me.mx = RIGHT.x * d.x + UPV.x * d.y;
    session.me.mz = RIGHT.z * d.x + UPV.z * d.y;
    session.clickTo = null;
  } else {
    if (input.mouse.r || input.mouse.rt) {
      input.mouse.rt = false;
      if (!session.clickTo || Math.hypot(session.clickTo.x - p.x, session.clickTo.z - p.z) > 0.4) {
        if (!session.clickTo?.hold) fx.ring(p.x, p.z, 0.6, '#7fe08a', 0.3);
        session.clickTo = { x: p.x, z: p.z, hold: 1 };
      }
    } else if (session.clickTo) session.clickTo.hold = 0;
    if (session.clickTo) {
      const dx = session.clickTo.x - session.me.x,
        dz = session.clickTo.z - session.me.z,
        l = Math.hypot(dx, dz);
      if (l < 0.25) {
        session.clickTo = null;
        session.me.mx = session.me.mz = 0;
      } else {
        session.me.mx = dx / l;
        session.me.mz = dz / l;
      }
    } else session.me.mx = session.me.mz = 0;
  }
  const press = pressQ.length ? pressQ.shift() : null,
    a = input.attack() ? 1 : 0;
  return { mx: session.me.mx, mz: session.me.mz, ax: p.x, az: p.z, a, press };
}
export function applyFrame(u, f) {
  // применение фрейма одинаково на всех клиентах; буфер нажатий ~0,28 с тоже детерминирован
  if (!f) f = ZERO_F;
  u.mx = f.mx || 0;
  u.mz = f.mz || 0;
  u.ax = f.ax ?? u.x;
  u.az = f.az ?? u.z;
  if (f.press) hbufs.set(u, { k: f.press, t: 17 });
  const b = hbufs.get(u);
  if (b) {
    if (session.w.tryCast(u, b.k, u.ax, u.az)) hbufs.delete(u);
    else if (--b.t <= 0) hbufs.delete(u);
  }
  if (f.a && session.w.ready(u, 'A')) session.w.tryCast(u, 'A', u.ax, u.az);
}
