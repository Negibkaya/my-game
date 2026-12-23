// Сборка в один автономный index.html (three.js, шрифты и стили внутри)
import { build } from 'esbuild'; import { readFileSync as rd, writeFileSync as wr } from 'fs';
const f = (p, fam, w, u) => `@font-face{font-family:'${fam}';font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${rd('node_modules/@fontsource/' + p).toString('base64')}) format('woff2');unicode-range:${u}}`;
const CY = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', LA = 'U+0000-00FF,U+2013-2026,U+2212';
const css = f('dela-gothic-one/files/dela-gothic-one-cyrillic-400-normal.woff2', 'Dela Gothic One', 400, CY) + f('dela-gothic-one/files/dela-gothic-one-latin-400-normal.woff2', 'Dela Gothic One', 400, LA) + [500, 700].map(w => f(`sofia-sans-condensed/files/sofia-sans-condensed-cyrillic-${w}-normal.woff2`, 'Sofia Sans Condensed', w, CY) + f(`sofia-sans-condensed/files/sofia-sans-condensed-latin-${w}-normal.woff2`, 'Sofia Sans Condensed', w, LA)).join('') + rd('src/style.css', 'utf8');
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
wr('index.html', `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Обвал — арена, которая рушится</title><style>${css}</style></head><body><canvas id="c" tabindex="0" aria-label="Арена"></canvas><div id="ui"></div><div id="load" class="dg">Собираем остров…</div><script>${js}</script></body></html>`);
console.log('index.html', (rd('index.html').length / 1024).toFixed(0) + ' КБ');
