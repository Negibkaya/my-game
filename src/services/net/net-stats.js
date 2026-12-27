// Панель диагностики по F3: показывает, ЧТО тормозит — сеть, сервер или сам компьютер.
export class NetStats {
  constructor() {
    this.on = false;
    this.ping = 0;
    this.lag = 0;
    this.frames = 0;
    this.worst = 0;
    this.long = 0;
    this.since = 0;
    this.el = document.createElement('pre');
    this.el.style.cssText =
      'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:8px 10px;background:#000b;color:#9f9;font:12px/1.5 monospace;pointer-events:none;border-radius:6px;display:none';
    document.body.append(this.el);
    addEventListener('keydown', e => {
      if (e.code !== 'F3') return;
      e.preventDefault();
      this.on = !this.on;
      this.el.style.display = this.on ? 'block' : 'none';
    });
  }
  frame(ms, now, info) {
    this.frames++;
    if (ms > this.worst) this.worst = ms;
    if (ms > 50 && !document.hidden) this.long++;
    if (now - this.since < 1000) return;
    if (this.on)
      this.el.textContent = [
        `FPS ${Math.round((this.frames * 1000) / (now - this.since))} | худший кадр ${Math.round(this.worst)} мс | долгих (>50 мс) ${this.long}`,
        info ? `пинг ${Math.round(this.ping)} мс | джиттер ${Math.round(info.jitter)} мс | буфер ${Math.round(info.buf)} мс` : 'офлайн',
        info ? `в очереди ${info.queue} тик. | остановок ${info.stalls} | пропущено ${info.skipped}` : '',
        info ? `сервер: макс. задержка цикла за 5 с ${Math.round(this.lag)} мс` : '',
        this.render?.() ?? '',
      ].join('\n');
    this.since = now;
    this.frames = 0;
    this.worst = 0;
  }
}
