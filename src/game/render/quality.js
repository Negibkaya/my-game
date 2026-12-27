// Автоподстройка графики. Без DOM и three.js — проверяется в Node (tools/quality-test.mjs).
// Главное правило: сначала убираем эффекты и только потом разрешение — «мыло» мешает играть сильнее, чем отсутствие теней.

/** pr — потолок pixelRatio, scale — доля от него, msaa — сэмплы композера (0 = прямой рендер без постобработки). */
export const LEVELS = [
  { pr: 1.75, scale: 1, msaa: 4, shadow: 2048 },
  { pr: 1.25, scale: 1, msaa: 2, shadow: 2048 },
  { pr: 1, scale: 1, msaa: 0, shadow: 1024 },
  { pr: 1, scale: 1, msaa: 0, shadow: 0 },
  { pr: 1, scale: 0.85, msaa: 0, shadow: 0 },
  { pr: 1, scale: 0.75, msaa: 0, shadow: 0 }, // ниже не опускаемся никогда
];
const FIRST_BLUR = 4; // с этого уровня картинка становится мягче экрана

const WINDOW = 3; // с
const WARMUP = 2; // с: компиляция шейдеров в начале боя — не показатель
const HITCH = 2; // с: свёрнутая вкладка или разовый фриз, а не слабая видеокарта
const MIN_FRAMES = 12; // чтобы пара рывков не решала за всё окно

export class Quality {
  constructor() {
    this.reset('auto');
  }
  reset(mode) {
    // «Автоматически»: старт с самого низкого уровня (6/6), подъём обратно по устойчивому высокому FPS;
    // «Высокое»/«Быстрое» — фикс на своём уровне без автоподстройки
    this.auto = mode === 'auto';
    this.base = mode === 'high' ? 0 : LEVELS.length - 1;
    this.level = this.base;
    this.top = this.auto ? 0 : this.base; // лучший уровень, который ещё имеет смысл пробовать
    this.bottom = LEVELS.length - 1;
    this.trialBefore = 0; // FPS перед снижением разрешения: проверяем по следующим двум окнам, что оно помогло
    this.trial = [];
    this.lock = 0; // окон передышки после неудачного снижения разрешения (не вечный запрет)
    this.raised = false;
    this.good = 0;
    this.pause();
  }
  pause() {
    this.frames = [];
    this.time = 0;
    this.skip = WARMUP;
  }
  get pr() {
    return LEVELS[this.level].pr;
  }
  /** Итоговый pixelRatio для экрана с данным devicePixelRatio. */
  ratio(dpr) {
    const l = LEVELS[this.level];
    return Math.min(dpr || 1, l.pr) * l.scale;
  }
  /** Кадр длиной dt секунд. true — уровень сменился, настройки надо применить заново. */
  sample(dt, active) {
    if (!this.auto) return false;
    if (!active) {
      if (this.time || this.skip < WARMUP) this.pause();
      return false;
    }
    if (!(dt > 0) || dt > HITCH) return false;
    if (this.skip > 0) {
      this.skip -= dt;
      return false;
    }
    this.frames.push(dt);
    this.time += dt;
    if (this.time < WINDOW || this.frames.length < MIN_FRAMES) return false;
    // медиана, а не среднее: редкие рывки не должны портить картинку
    const sorted = this.frames.sort((a, b) => a - b);
    const fps = 1 / sorted[sorted.length >> 1];
    this.frames = [];
    this.time = 0;
    return this.judge(fps);
  }
  judge(fps) {
    // проба снижения разрешения: два окна подряд, иначе шум боя (то пусто, то замес) решает за разрешение.
    // Не помогло (потолок 30 FPS, слабый процессор) — назад и передышка, а не вечный запрет
    if (this.trialBefore) {
      this.trial.push(fps);
      if (this.trial.length < 2) return false;
      const got = (this.trial[0] + this.trial[1]) / 2,
        before = this.trialBefore;
      this.trial = [];
      this.trialBefore = 0;
      if (got < before * 1.05) {
        this.level--;
        this.lock = 6;
        return true;
      }
    }
    if (this.lock > 0) this.lock--;
    this.good = fps > 56 ? this.good + 1 : 0;
    // одно окно с медианой ниже 45 — уже повод спуститься: окна боя чередуются с затишьями,
    // и требовать два плохих подряд на практике не давало спуститься ниже отключения эффектов
    if (!this.lock && this.level < this.bottom && fps < 45) {
      if (this.raised) this.top = this.level + 1; // подъём не удержался — не качаемся туда-сюда
      this.raised = false;
      this.level++;
      if (this.level >= FIRST_BLUR) {
        this.trialBefore = fps;
        this.trial = [];
      }
      this.good = 0;
      return true;
    }
    if (this.good >= 4 && this.level > this.top) {
      this.level--;
      this.raised = true;
      this.good = 0;
      return true;
    }
    return false;
  }
}

export const quality = new Quality();
