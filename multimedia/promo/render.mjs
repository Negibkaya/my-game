// node promo/render.mjs probe 1.0 2.5 ...  |  node promo/render.mjs full
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const [mode = 'full', ...args] = process.argv.slice(2);
const server = await createServer({ configFile: false, root: process.cwd(), server: { port: +(process.env.PORT || 5177), hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
page.on('console', m => !/GPU stall|GL Driver|\[vite\]/.test(m.text()) && console.log('PAGE', m.text()));
await page.goto('http://localhost:' + (process.env.PORT || 5177) + '/promo/index.html');
await page.waitForFunction('window.R?.ready', null, { timeout: 120000 });
const total = await page.evaluate('R.frames');
if (process.env.SCALE) await page.evaluate(v => (window.OPT = v), 's' + process.env.SCALE);
const cdp = await page.context().newCDPSession(page);
const shot = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true })).data, 'base64');
const t0 = Date.now();
fs.mkdirSync('promo/out', { recursive: true });

if (mode === 'bench') {
 let f=0;
 for(let j=0;j<=200;j++) await page.evaluate(i=>R.renderFrame(i,false),f++);
 for (const v of ['s0.80']) { await page.evaluate(v=>window.OPT=v,v);
   await page.evaluate(i=>R.renderFrame(i,true),f++); await shot();
   const a=Date.now(); for(let k=0;k<4;k++){ await page.evaluate(i=>R.renderFrame(i,true),f++); fs.writeFileSync('promo/out/b_'+(v||'full')+'.jpg', await shot()); }
   console.log(v||'full', (Date.now()-a)/4, 'ms'); }
} else if (mode === 'dbg') { for (let i=0;i<=+args[1]*30;i++){ await page.evaluate(i=>R.renderFrame(i,false),i); if(i>=+args[0]*30 && i%4==0) console.log((i/30).toFixed(2), JSON.stringify(await page.evaluate('dbg()'))) } } else if (mode === 'probe') {
  const want = args.map(a => Math.round(parseFloat(a) * 30));
  const last = Math.max(...want);
  for (let i = 0; i <= last; i++) {
    const w = want.includes(i);
    // рисуем и кадр перед пробным, чтобы DOM и холст совпадали
    await page.evaluate(([i, d]) => window.R.renderFrame(i, d), [i, w]);
    if (w) fs.writeFileSync(`promo/out/p${String(want.indexOf(i)).padStart(2, '0')}.jpg`, await shot());
  }
} else {
  const ranges = args.length ? args.map(a => a.split('-').map(Number)) : [[0, total]];
  const to = Math.max(...ranges.map(r => r[1]));
  fs.mkdirSync('promo/out/frames', { recursive: true });
  for (let i = 0; i < to; i++) {
    const draw = ranges.some(([a, b]) => i >= a && i < b);
    await page.evaluate(([i, d]) => window.R.renderFrame(i, d), [i, draw]);
    if (draw) fs.writeFileSync(`promo/out/frames/${String(i).padStart(4, '0')}.jpg`, await shot());
    if (draw && i % 30 === 0) console.log(i, '/', total, ((Date.now() - t0) / 1000) | 0, 's');
  }
  if (!args.length) {
    const s = await page.evaluate('R.renderSfx()');
    fs.writeFileSync('promo/out/sfx.pcm', Buffer.from(s.pcm, 'base64'));
    console.log('sfx events', s.events);
  }
}
console.log('done', (Date.now() - t0) / 1000, 's');
await browser.close();
await server.close();
