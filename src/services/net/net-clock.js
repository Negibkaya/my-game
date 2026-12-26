// Часы воспроизведения онлайн-боя (адаптивный jitter-буфер).
// Идея: запас кадров считается не по длине очереди, а по тому, НАСКОЛЬКО НЕРОВНО реально приходят пакеты.
// Игра не «встаёт и копит», а чуть ускоряется или замедляется, чтобы держаться на нужном расстоянии от сервера.
import { TICK_MS, BATCH } from '../../shared/protocol.js';

const WINDOW_MS = 10000,
  MIN_BUF = 20,
  MAX_BUF = 160,
  MARGIN = 8,
  SHRINK_PER_S = 8;

export class NetClock {
  constructor() {
    this.buf = 50;
    this.jitter = 0;
    this.newRound();
  }
  // новый раунд: у сервера часы идут с нуля, но накопленное знание о сети (buf) сохраняем
  newRound() {
    this.samples = [];
    this.base = null;
    this.lastCalc = 0;
    this.lastTrusted = 0;
  }
  // пришёл пакет: first — номер первого тика в нём, count — сколько тиков, now — performance.now()
  // trusted=false — поток только что подвисал, время прихода врёт: в статистику джиттера не берём
  arrive(first, count, now, trusted = true) {
    const d = now - (first + count) * TICK_MS;
    // «ранний» пакет всегда честный; поздним не верим, если клиент подвисал (но не дольше 2 с подряд — слабые ПК тоже должны адаптироваться)
    if (!trusted && this.base !== null && d > this.base && now - this.lastTrusted < 2000) return;
    this.lastTrusted = now;
    this.samples.push({ t: now, d });
    while (this.samples.length > 1 && now - this.samples[0].t > WINDOW_MS) this.samples.shift();
    // сервер сдвинул свои часы (подвис) или сменился маршрут: ВСЕ свежие пакеты поздние — старую точку отсчёта забываем
    const recent = this.samples.filter(s => now - s.t < 1500);
    let base = Infinity,
      recentMin = Infinity;
    for (const s of this.samples) if (s.d < base) base = s.d;
    for (const s of recent) if (s.d < recentMin) recentMin = s.d;
    if (recentMin - base > 120 && recent.length > 20) {
      this.samples = recent;
      base = recentMin;
    }
    this.base = base;
  }
  // нужный запас в мс: 97-й перцентиль опозданий за последние 10 с. Растёт сразу, уменьшается плавно.
  update(now) {
    if (this.base === null || now - this.lastCalc < 100) return;
    const dt = this.lastCalc ? Math.min(1, (now - this.lastCalc) / 1000) : 0;
    this.lastCalc = now;
    const late = this.samples.map(s => s.d - this.base).sort((a, b) => a - b);
    this.jitter = late[Math.floor((late.length - 1) * 0.97)] || 0;
    const want = Math.max(MIN_BUF, Math.min(MAX_BUF, this.jitter + MARGIN));
    this.buf = want > this.buf ? want : Math.max(want, this.buf - SHRINK_PER_S * dt);
  }
  // на сколько тиков мы отстаём от идеальной позиции (плюс — надо ускориться, минус — притормозить)
  error(playhead, now) {
    return this.base === null ? 0 : (now - this.base - this.buf) / TICK_MS - BATCH - playhead;
  }
  // скорость воспроизведения: мёртвая зона ±1 тик, дальше плавно, без скачков
  rate(err) {
    const e = err > 1 ? err - 1 : err < -1 ? err + 1 : 0;
    return 1 + Math.max(-0.1, Math.min(0.35, e * 0.025));
  }
}
