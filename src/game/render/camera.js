import { audio } from '../../engine/audio/audio.js';
import { S } from '../config/settings.js';
import { cam, W, H } from './stage.js';
import { fx } from '../context.js';
import { cen, camP } from '../scenes/showcase.js';
import { session } from '../session.js';
import { aim } from './projection.js';

export function camera(dt) {
  let tx, tz;
  let a = session.w.alive();
  const mates = a.filter(u => u.team === session.me.team);
  if (mates.length) a = mates;
  if (!session.me.dead) {
    const p = aim();
    tx = session.me.x + Math.max(-5, Math.min(5, p.x - session.me.x)) * 0.16;
    tz = session.me.z + Math.max(-5, Math.min(5, p.z - session.me.z)) * 0.16;
    if (session.me.falling) {
      tx = session.me.x;
      tz = session.me.z;
    }
  } else {
    tx = a.reduce((s, u) => s + u.x, 0) / (a.length || 1);
    tz = a.reduce((s, u) => s + u.z, 0) / (a.length || 1);
  }
  if (session.state === 'intro') {
    tx *= 0.8;
    tz *= 0.8;
  }
  if (session.state === 'over' && a[0]) {
    tx = a[0].x;
    tz = a[0].z;
  }
  const k = 1 - Math.exp(-dt * 6);
  cen.x += (tx - cen.x) * k;
  cen.z += (tz - cen.z) * k;
  if (S.shake === 'off') fx.sh = 0;
  const D =
    (session.state === 'over' ? 34 : session.state === 'intro' ? 56 - Math.min(8, session.st * 3) : W / H < 1 ? 56 : 44) * session.zoom;
  camP.x = (camP.x || D) + (D - (camP.x || D)) * (1 - Math.exp(-dt * 3));
  const d = camP.x,
    sh = fx.sh * fx.sh * 0.55,
    t = performance.now() * 0.03,
    pitch = 0.88;
  cam.clearViewOffset();
  cam.position.set(cen.x + Math.cos(pitch) * d * Math.SQRT1_2, Math.sin(pitch) * d, cen.z + Math.cos(pitch) * d * Math.SQRT1_2);
  cam.lookAt(cen.x, 0.4, cen.z);
  cam.position.x += Math.sin(t * 1.7) * sh;
  cam.position.y += Math.sin(t * 2.3) * sh;
  cam.position.z += Math.cos(t * 1.9) * sh;
  audio.x = cen.x;
  audio.z = cen.z;
}
addEventListener(
  'wheel',
  e => {
    if (session.state === 'fight' || session.state === 'lab')
      session.zoom = Math.max(0.75, Math.min(1.35, session.zoom * (e.deltaY > 0 ? 1.07 : 0.935)));
  },
  { passive: true },
);
