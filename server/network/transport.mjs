import path from 'node:path';
import { ROOT } from '../config.mjs';
import http from 'node:http';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';

// Корневой index.html — собранный артефакт в репозитории (build.mjs копирует туда dist/index.html):
// сервер работает и без локальной папки dist/.
export const indexPath = path.join(ROOT, 'index.html');
export const server = http.createServer((req, res) => {
  fs.readFile(indexPath, (err, data) => {
    if (err) {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Сначала выполни npm run build');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(data);
  });
});
export const wss = new WebSocketServer({ server, maxPayload: 16384 });
export const send = (c, o) => {
  if (c.ws.readyState !== 1) return;
  if (c.ws.bufferedAmount > 1024 * 1024) {
    try {
      c.ws.terminate();
    } catch {}
    return;
  }
  c.ws.send(JSON.stringify(o));
};
