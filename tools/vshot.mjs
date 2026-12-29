// Визуальная проверка: тренировка в headless-браузере, кадры складываются в контактный лист.
// node tools/vshot.mjs '<json>' out.png   (после npm run build; нужен пакет playwright)
// задание: [{hero, label, cast:'Q', times:[0.1,0.3], move:[x,z], cam:[dist,pitch,yaw], setup:'js'}]
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const jobs = JSON.parse(process.argv[2]),
  out = process.argv[3],
  W = +(process.env.W || 460),
  H = +(process.env.H || 360);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const g = await b.newPage({ viewport: { width: W, height: H } });
const errs = [];
g.on('console', m => m.type() === 'error' && errs.push(m.text()));
g.on('pageerror', e => errs.push(String(e.stack || e)));
await g.addInitScript('window.__noAuto=1');
await g.goto('file://' + root + '/dist/index.html');
await g.waitForFunction(() => window.__g, null, { timeout: 60000 });
const frames = [];
for (const j of jobs) {
  await g.evaluate(j => {
    const G = window.__g;
    G.hold = true;
    G.startLab(j.hero);
    G.LB.auto = false;
    G.run(1.9);
    for (const s of ['#menu-root', '#root', '#hud', '#ui']) document.querySelector(s)?.style.setProperty('display', 'none');
    for (const e of document.body.children) if (e.tagName !== 'CANVAS' && !e.querySelector('canvas')) e.style.display = 'none';
    const me = G.me;
    me.x = me.z = 0;
    const dm = G.w.units.filter(u => u !== me);
    const at = [[2.2, -2.2], [6, 3], [-6, -4]];
    dm.forEach((u, i) => {
      u.x = u.home.x = at[i][0] * (j.near || 1);
      u.z = u.home.z = at[i][1] * (j.near || 1);
    });
    me.face = Math.atan2(dm[0].x, dm[0].z);
    me.ax = dm[0].x;
    me.az = dm[0].z;
    if (j.solo) dm.forEach((u, i) => ((u.x = u.home.x = 40 + i * 3), (u.z = u.home.z = 40)));
    G.run(0.6);
    if (j.solo) me.face = 0.7;
    if (j.setup) new Function('G', 'me', 'dm', j.setup)(G, me, dm);
    if (j.cast) {
      me.cd[j.cast] = 0;
      G.w.time = 100;
      G.w.tryCast(me, j.cast, dm[0].x, dm[0].z);
    }
  }, j);
  let prev = 0;
  for (const t of j.times || [0]) {
    const png = await g.evaluate(
      ([j, d]) => {
        const G = window.__g,
          me = G.me;
        if (j.move) {
          me.mx = j.move[0];
          me.mz = j.move[1];
          G.LB.manual = 0;
        }
        if (d > 0) G.run(d);
        const [dist, pitch, yawRel] = j.cam || [9, 0.55, 0.3];
        const yaw = j.world ? yawRel : me.face + yawRel;
        const c = G.cam;
        c.clearViewOffset();
        const fx = j.focus ? j.focus[0] : me.x,
          fz = j.focus ? j.focus[1] : me.z;
        c.position.set(fx + Math.sin(yaw) * Math.cos(pitch) * dist, 0.8 + Math.sin(pitch) * dist, fz + Math.cos(yaw) * Math.cos(pitch) * dist);
        c.lookAt(fx, 0.8, fz);
        c.near = 0.1;
        c.fov = j.fov || 40;
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        G.draw();
        return G.renderer.domElement.toDataURL('image/png');
      },
      [j, t - prev],
    );
    prev = t;
    frames.push({ png, label: `${j.label || j.hero} ${j.cast || ''} t=${t}` });
  }
}
const cols = +(process.env.COLS || 4);
const p = await b.newPage({ viewport: { width: W * cols, height: H * Math.ceil(frames.length / cols) } });
await p.setContent(
  `<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${W}px);background:#000">` +
    frames.map(f => `<div style="position:relative;width:${W}px;height:${H}px"><img src="${f.png}" style="width:100%;height:100%"><b style="position:absolute;left:4px;top:4px;font:14px sans-serif;color:#fff;background:#000a;padding:2px 5px">${f.label}</b></div>`).join('') +
    '</body>',
);
await p.screenshot({ path: out });
console.log(errs.length ? [...new Set(errs)].slice(0, 8).join('\n') : 'консоль чистая', frames.length, 'кадров');
await b.close();
