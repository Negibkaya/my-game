// Тонкий WebSocket-клиент: сервер раздаёт сиды/фазы матча и ретранслирует инпуты (lockstep).
export class Net {
  constructor() {
    this.ws = null;
    this.id = null;
    this.pending = [];
    this.onMsg = () => {};
    this.onOpen = () => {};
    this.onClose = () => {};
    this.quiet = false;
    this.waiters = [];
  }
  get online() {
    return !!(this.ws && this.ws.readyState === 1);
  }
  connect(quiet = false) {
    if (this.ws && (this.ws.readyState === 0 || this.online)) {
      if (!quiet) this.quiet = false;
      return true;
    }
    this.quiet = quiet;
    const fail = msg => {
      if (!this.quiet) this.onMsg({ t: 'error', msg });
    };
    if (!location.host) {
      fail('Онлайн работает только с сервера: открой игру по ссылке, а не файлом.');
      return false;
    }
    try {
      const ws = (this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host));
      const done = ok => {
        for (const f of this.waiters.splice(0)) f(ok);
      };
      ws.onopen = () => {
        for (const o of this.pending.splice(0)) ws.send(JSON.stringify(o));
        done(true);
        this.onOpen();
      };
      ws.onmessage = e => {
        let m;
        try {
          m = JSON.parse(e.data);
        } catch {
          return;
        }
        if (m.t === 'welcome') this.id = m.id;
        this.onMsg(m);
      };
      ws.onclose = () => {
        this.pending = [];
        done(false);
        this.onClose();
      };
      ws.onerror = () => {
        done(false);
        fail('Не удалось подключиться к серверу.');
      };
      return true;
    } catch {
      fail('Не удалось подключиться к серверу.');
      return false;
    }
  }
  // есть ли сервер: тихая проверка без всплывающих ошибок
  probe(ms = 3500) {
    if (this.online) return Promise.resolve(true);
    if (!this.connect(true)) return Promise.resolve(false);
    return new Promise(res => {
      this.waiters.push(res);
      setTimeout(() => res(this.online), ms);
    });
  }
  send(o) {
    if (this.online) this.ws.send(JSON.stringify(o));
    else if (this.ws && this.ws.readyState === 0) this.pending.push(o);
  }
  close() {
    try {
      this.ws?.close();
    } catch {}
    this.ws = null;
  }
}
