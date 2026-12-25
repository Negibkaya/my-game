// Сборка: vite (React-меню + three.js) в один автономный dist/index.html, затем копия в корневой index.html — игра открывается двойным кликом без сервера.
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync as rd } from 'fs';
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'inherit' });
copyFileSync('dist/index.html', 'index.html');
console.log('index.html', (rd('index.html').length / 1024).toFixed(0) + ' КБ');
