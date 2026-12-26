// Сквозная проверка управления и переназначения клавиш в бою (нужны: npm i -D playwright && npx playwright install chromium).
// npm run build && node tools/ui-test.mjs
import { chromium } from 'playwright';
(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.setDefaultTimeout(150000);
  const errs = [];
  p.on('pageerror', e => errs.push(e.stack));
  await p.goto(new URL('../dist/index.html', import.meta.url).href);
  await p.waitForSelector('[data-a=quick]');
  await p.evaluate(() => {
    __g.S.gfx = 'low';
    __g.ui.on.set('gfx');
    window.__noAuto = 1;
    __g.hold = true;
  });
  const c = s => p.click(s, { noWaitAfter: true });
  await c('[data-a=bots]');
  await c('.startm');
  await c('.go');
  const run = s => p.evaluate(s => __g.run(s), s);
  const calm = () =>
    p.evaluate(() => {
      const g = __g;
      for (const u of g.w.units) {
        u.bot = null;
        u.mx = u.mz = 0;
      }
      const m = g.me;
      m.x = m.z = 0;
      g.w.props.forEach(x => (x.x = 40));
      g.w.units
        .filter(u => u !== m)
        .forEach((u, i) => {
          u.x = 7 + i;
          u.z = 5;
        });
    });
  const S = () => p.evaluate(() => ({ x: __g.me.x, z: __g.me.z, cd: { ...__g.me.cd }, st: __g.state }));
  const chk = (n, v, x = '') => console.log(v ? 'OK  ' : 'FAIL', n, x);
  await run(4);
  chk('бой начался', (await S()).st === 'fight');
  for (const k of ['w', 's', 'a', 'd']) {
    await calm();
    const a = await S();
    await p.keyboard.down(k);
    await run(0.4);
    await p.keyboard.up(k);
    const z = await S();
    chk('бег ' + k, Math.abs(z.x - a.x) + Math.abs(z.z - a.z) > 1);
  }
  await calm();
  let a = await S();
  await p.mouse.click(800, 300, { button: 'right' });
  await run(0.6);
  let z = await S();
  chk('бег ПКМ', Math.abs(z.x - a.x) + Math.abs(z.z - a.z) > 1);
  for (const [s, k] of [
    ['Q', 'q'],
    ['E', 'e'],
    ['F', 'f'],
    ['B', 'Space'],
  ]) {
    await run(1);
    await calm();
    await p.keyboard.press(k);
    await run(0.4);
    chk('способность ' + s, (await S()).cd[s] > 1);
  }
  await run(3);
  await calm();
  await p.mouse.click(560, 220);
  await run(0.1);
  chk('атака ЛКМ', (await S()).cd.A > 0);
  // переназначение: Q -> боковая кнопка/клавиша X, атака -> J
  await p.evaluate(() => {
    const b = JSON.parse(JSON.stringify(__g.S.binds));
    b.Q = ['KeyX', ''];
    b.A = ['KeyJ', ''];
    __g.S.binds = b;
  });
  await p.keyboard.press('Escape');
  await c('button:has-text("Настройки")');
  await c('[data-action=Q] button >> nth=0');
  await p.keyboard.press('z');
  await c('[data-action=A] button >> nth=0');
  await p.keyboard.press('j');
  await c('.save');
  await c('button:has-text("Продолжить")');
  await p.evaluate(() => {
    __g.me.cd.Q = 0;
    __g.me.cd.A = 0;
  });
  await calm();
  await p.keyboard.press('q');
  await run(0.3);
  chk('старая Q больше не работает', !((await S()).cd.Q > 1));
  await p.keyboard.press('z');
  await run(0.4);
  chk('новая клавиша Z кастует Q', (await S()).cd.Q > 1);
  await run(2);
  await calm();
  await p.evaluate(() => {
    __g.me.cd.A = 0;
  });
  await p.keyboard.down('j');
  await run(0.1);
  await p.keyboard.up('j');
  chk('атака на клавише J', (await S()).cd.A > 0);
  chk('подпись в HUD обновилась', (await p.textContent('.sl.Q kbd')) === 'Z');
  console.log(errs.join('\n') || 'без ошибок на странице');
  await b.close();
})().catch(e => {
  console.log(e.message.slice(0, 600));
  process.exit(1);
});
