import { updateChat } from './chat/chat-bridge.js';
import { S } from './config/settings.js';
import { renderer, scene, cam, composer, grade, applyQuality } from './render/stage.js';
import { quality, LEVELS } from './render/quality.js';
import { fx, input, ui, NET, clock, perf } from './context.js';
import { CFG } from '../core/balance/balance.js';
import { session } from './session.js';
import { proj } from './render/projection.js';
import { blend, restore } from './simulation/smoothing.js';
import { sky, show, stepShow } from './scenes/showcase.js';
import { views } from './match/match-state.js';
import { demoCamera } from './scenes/demo-battle.js';
import { LB, labCamera } from './scenes/training-lab.js';
import { netSkipIntro, netPlay } from './online/lockstep.js';
import { stepGame } from './simulation/step.js';
import { camera } from './render/camera.js';

export const dbg = { hold: false };
export let prev = 0;
export const STEP = 1 / 60;
export function render() {
  renderer.info.reset();
  grade.uniforms.hit.value = fx.sh * fx.sh;
  if (!LEVELS[quality.level].msaa) renderer.render(scene, cam);
  else composer.render();
}
// строка F3: по ней видно, чётко ли рисует игра и на какой видеокарте
const gl = renderer.getContext();
const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = gl.getParameter(dbgInfo ? dbgInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
renderer.info.autoReset = false; // композер рендерит несколько проходов за кадр — считаем кадром целиком, reset() в render()
perf.render = () =>
  `картинка ${renderer.domElement.width}×${renderer.domElement.height} | уровень графики ${quality.level + 1}/${LEVELS.length} | вызовов ${renderer.info.render.calls} · треугольников ${renderer.info.render.triangles}\n${gpu}`;
// плашка текущего HP над руной
export let runePlateEl = null;
export function updateRunePlate() {
  if (!session.w || !['fight', 'intro', 'over'].includes(session.state)) {
    if (runePlateEl) runePlateEl.style.display = 'none';
    return;
  } // вне боя (меню, демо, выбор героя) плашка прячется, а не висит на прошлых координатах
  const p = session.w.props.find(q => q.rune && !q.dead);
  if (!p) {
    if (runePlateEl) runePlateEl.style.display = 'none';
    return;
  }
  if (!runePlateEl) {
    runePlateEl = document.createElement('div');
    runePlateEl.id = 'runeplate';
    runePlateEl.innerHTML = '<b></b><div class="rh"><i></i></div>';
    document.body.append(runePlateEl);
    runePlateEl._b = runePlateEl.querySelector('b');
    runePlateEl._i = runePlateEl.querySelector('.rh i');
  }
  runePlateEl.style.display = '';
  const pr = proj(p.x, p.float ? 2.5 : 1.75, p.z);
  runePlateEl.style.transform = `translate(${pr.x.toFixed(1)}px,${pr.y.toFixed(1)}px)`;
  const hp = Math.max(0, Math.ceil(p.hp));
  if (runePlateEl._hp !== hp) {
    runePlateEl._hp = hp;
    runePlateEl._b.textContent = hp;
    runePlateEl._i.style.transform = `scaleX(${Math.max(0, p.hp / (p.max || CFG.runes.hp))})`;
  }
  if (runePlateEl._kind !== p.kind) {
    runePlateEl._kind = p.kind;
    runePlateEl._i.style.background = p.kind === 'runeHeal' ? '#7fe08a' : '#5fb4ff';
  }
}
export function tick(now) {
  requestAnimationFrame(tick);
  session.lastRaf = performance.now();
  if (dbg.hold) return;
  let dt = Math.min(0.2, (now - prev) / 1000 || 0);
  const real = (now - prev) / 1000 || 0;
  prev = now;
  session.frameGap = real * 1000;
  perf.frame(
    session.frameGap,
    now,
    NET.mode === 'online' && session.w
      ? { jitter: clock.jitter, buf: clock.buf, queue: NET.q.length, stalls: NET.stats.stalls, skipped: NET.stats.skipped }
      : null,
  );
  if (session.paused && NET.mode !== 'online') {
    updateChat();
    render();
    return;
  } // офлайн-пауза замирает; онлайн — только оверлей, кадры сервера продолжают идти (netPlay ниже) slowmo = Math.max(0, slowmo - dt); if (slowmo > .35) dt *= .3;
  if (session.state === 'lobby') {
    if (show) stepShow(dt);
    fx.update(dt);
    updateRunePlate();
  } else if (session.w) {
    fx.time = session.w.time;
    if (NET.mode === 'online' && session.state === 'intro' && NET.q.length > 40) netSkipIntro(); // долго грузились — бой уже идёт
    if (NET.mode === 'online' && session.state === 'fight') netPlay(dt);
    else {
      session.acc += dt * (session.ff ? 5 : 1) * (session.state === 'lab' && LB?.slow ? 0.3 : 1);
      let n = 0;
      while (session.acc >= STEP && n++ < 14 && session.w) {
        session.acc -= STEP;
        stepGame(STEP);
      }
      if (session.acc > 0.2) session.acc = 0;
    }
    if (session.w) {
      if (NET.mode === 'online' && session.state === 'fight') blend(session.w, NET.acc);
      if (session.state !== 'intro') session.av.update(dt);
      session.mv?.update(dt);
      const vdt = session.state === 'lab' && LB?.slow ? dt * 0.3 : dt;
      for (const [u, v] of views) {
        if (v.g.visible) v.update(vdt, fx);
        if (u.dead && v.dead > 2.2) v.g.visible = false;
      }
      fx.update(vdt);
      if (session.state === 'demo') demoCamera(dt);
      else if (session.state === 'lab') labCamera(dt);
      else camera(dt);
      cam.updateMatrixWorld();
      updateRunePlate();
      if (ui.np) ui.frame(session.w, proj, input.armed);
      restore();
    }
  }
  updateChat();
  sky.userData.mat.uniforms.t.value += dt;
  sky.position.x = cam.position.x * 0.5;
  render();
  // автоподстройка качества; настройку игрока не переписывает
  if (quality.sample(real, session.state === 'fight' && !document.hidden && !window.__noAuto)) applyQuality();
}
// отладка/автотесты: __g.hold=true останавливает цикл, __g.run(сек) прокручивает игру, __g.draw() рисует кадр
export function advance(sec) {
  for (let i = 0; i < sec * 60 && session.w; i++) {
    fx.time = session.w.time;
    stepGame(STEP);
    if (!session.w) break;
    if (session.state !== 'intro') session.av.update(STEP);
    session.mv?.update(STEP);
    for (const [u, v] of views) {
      if (v.g.visible) v.update(STEP, fx);
      if (u.dead && v.dead > 2.2) v.g.visible = false;
    }
    fx.update(STEP);
    if (session.state === 'demo') demoCamera(STEP);
    else if (session.state === 'lab') labCamera(STEP);
    else camera(STEP);
    cam.updateMatrixWorld();
    updateRunePlate();
    if (ui.np) ui.frame(session.w, proj, input.armed);
    updateChat();
  }
}
