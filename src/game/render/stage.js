import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { S } from '../config/settings.js';
import { quality, LEVELS } from './quality.js';

export const canvas = document.getElementById('c');
export const loading = document.getElementById('load');
export let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  loading.textContent = 'Нужен WebGL: включи аппаратное ускорение в настройках браузера.';
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(20, 1, 5, 420);
scene.fog = new THREE.Fog('#fff', 62, 96);
export const sun = new THREE.DirectionalLight('#fff', 2.1);
export const hemi = new THREE.HemisphereLight('#fff', '#888', 1.5);
sun.position.set(-9, 22, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 2, far: 48 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target, hemi);
export const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
export const rp = new RenderPass(scene, cam);
export const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.42, 1.02);
composer.addPass(rp);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// финальная цветокоррекция: виньетка, сочность, хроматическая аберрация на тряске
export const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, hit: { value: 0 }, aspect: { value: 1 } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:
    'uniform sampler2D tDiffuse; uniform float hit,aspect; varying vec2 u; void main(){ vec2 d=u-.5; vec2 s=d*hit*.012; vec3 c=vec3(texture2D(tDiffuse,u-s).r, texture2D(tDiffuse,u).g, texture2D(tDiffuse,u+s).b); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.1); c=(c-.5)*1.04+.5; c*=1.-smoothstep(.45,.95,length(d*vec2(min(aspect,1.4),1.)))*.28; gl_FragColor=vec4(c,1.); }',
});
composer.addPass(grade);
export let W = 1;
export let H = 1;
export function resize() {
  W = innerWidth || 1;
  H = innerHeight || 1;
  const pr = quality.ratio(devicePixelRatio);
  renderer.setPixelRatio(pr);
  renderer.setSize(W, H, false);
  composer.setPixelRatio(pr);
  composer.setSize(W, H);
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
  grade.uniforms.aspect.value = W / H;
}
/** Применить текущий уровень качества к рендеру. */
export function applyQuality() {
  const l = LEVELS[quality.level];
  sun.castShadow = l.shadow > 0;
  if (l.shadow && sun.shadow.mapSize.x !== l.shadow) {
    sun.shadow.mapSize.set(l.shadow, l.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  for (const t of [composer.renderTarget1, composer.renderTarget2])
    if (l.msaa && t.samples !== l.msaa) {
      t.samples = l.msaa;
      t.dispose();
    }
  document.body.classList.toggle('lowfx', !l.msaa);
  resize();
}
/** Настройку «Графика» выбрал игрок: автоподстройка начинает заново от неё. */
export function gfx() {
  quality.reset(S.gfx);
  applyQuality();
}
