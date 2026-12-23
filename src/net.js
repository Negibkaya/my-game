// Тонкий WebSocket-клиент: сервер раздаёт сиды/фазы матча и ретранслирует инпуты (lockstep).
export class Net {
  constructor() { this.ws = null; this.id = null; this.pending = []; this.onMsg = () => { }; this.onOpen = () => { }; this.onClose = () => { }; }
  get online() { return !!(this.ws && this.ws.readyState === 1); }
  connect() {
    if (this.ws && (this.ws.readyState === 0 || this.online)) return true;
    if (!location.host) { this.onMsg({ t: 'error', msg: 'Онлайн работает только с сервера: открой игру по ссылке (Render), а не файлом.' }); return false; }
    try {
      const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
      this.ws = new WebSocket(url);
      this.ws.onopen = () => { for (const o of this.pending.splice(0)) this.ws.send(JSON.stringify(o)); this.onOpen(); };
      this.ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'welcome') this.id = m.id; this.onMsg(m); };
      this.ws.onclose = () => { this.onClose(); };
      this.ws.onerror = () => { this.onMsg({ t: 'error', msg: 'Не удалось подключиться к серверу.' }); };
      return true;
    } catch { this.onMsg({ t: 'error', msg: 'Не удалось подключиться к серверу.' }); return false; }
  }
  send(o) { if (this.online) this.ws.send(JSON.stringify(o)); else if (this.ws && this.ws.readyState === 0) this.pending.push(o); }
  close() { try { this.ws?.close(); } catch { } this.ws = null; }
}
