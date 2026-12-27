// Бесшовная поверхность острова. Шестиугольники остаются только в логике:
// материал каждой клетки лежит в DataTexture, а шейдер плавно смешивает соседние клетки
// по мировым координатам (с шумовым искажением границ), поэтому берега и переходы получаются «живыми».
import * as THREE from 'three';
import { HEX } from '../../core/arena/arena.js';

/** Коды материалов в альфа-канале текстуры (0 — клетки нет). */
export const MAT = { ground: 1, water: 2, lava: 3, hot: 4, ice: 5, grass: 6, frozen: 7, path: 9, plaza: 10 };
const THEME_ID = { forest: 0, ice: 1, lava: 2, sky: 3 };

export class TerrainData {
  constructor(R) {
    this.R = R;
    this.size = R * 2 + 1;
    this.data = new Float32Array(this.size * this.size * 4);
    this.tex = new THREE.DataTexture(this.data, this.size, this.size, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
  }
  set(q, r, color, type) {
    const i = ((r + this.R) * this.size + q + this.R) * 4,
      d = this.data;
    if (d[i + 3] === type && Math.abs(d[i] - color.r) < 1e-4 && Math.abs(d[i + 1] - color.g) < 1e-4) return;
    d[i] = color.r;
    d[i + 1] = color.g;
    d[i + 2] = color.b;
    d[i + 3] = type;
    this.tex.needsUpdate = true;
  }
  dispose() {
    this.tex.dispose();
  }
}

const HEAD = /* glsl */ `
uniform sampler2D uData;
uniform float uR, uTime, uTheme;
uniform vec3 uAccent;
varying vec3 vTp;    // xz — координата узора (не меняется, когда плитка трясётся или падает), y — локальная высота
varying vec2 vLoc;   // локальные координаты внутри плитки
varying vec2 vState; // x — предупреждение об обрушении, y — повреждение
vec3 gGlow;

float th21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 th22(vec2 p){ float n = th21(p); return vec2(n, th21(p + n + 17.1)); }
float tn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(th21(i), th21(i+vec2(1,0)), f.x), mix(th21(i+vec2(0,1)), th21(i+vec2(1,1)), f.x), f.y); }
// 3 октавы вместо 4 и компенсация амплитуды: на интегрированной графике каждый tn на пиксель — это кадр
float tfbm(vec2 p){ float v = 0., a = .5; for(int i = 0; i < 3; i++){ v += a * tn(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return v * 1.07; }
// шум прежней реализации (ground.js): фактура снега и льда перенесена как была,
// иначе на том же входе tfbm даёт другую картинку
float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(th21(i), th21(i + vec2(1,0)), f.x), mix(th21(i + vec2(0,1)), th21(i + vec2(1,1)), f.x), f.y); }
float cfbm(vec2 p){ return cn(p) * .55 + cn(p * 2.07 + 3.1) * .3 + cn(p * 4.3 + 9.7) * .15; }
// ячейки Вороного: x — расстояние до ближайшей точки, y — до границы ячеек, z — случайное число ячейки
vec3 vor(vec2 p){
  vec2 i = floor(p), f = fract(p); float a = 8., b = 8., id = 0.;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
    vec2 g = vec2(x, y), o = th22(i + g); float d = length(g + o * .85 - f);
    if(d < a){ b = a; a = d; id = th21(i + g + 3.7); } else if(d < b) b = d;
  }
  return vec3(a, b - a, id);
}

vec3 groundTex(vec3 base, vec2 p, float road){
  float n1 = tfbm(p * .45), n2 = tfbm(p * 1.7 + 7.);
  vec3 c = base * (.84 + .34 * n1);
  if(uTheme < .5){            // лес: мягкий газон с травинками и клевером
    vec2 g = p + vec2(tn(p * 2.), tn(p * 2. + 5.)) * .35;
    float blade = tn(vec2(g.x * 17. + g.y * 5., g.y * 6.5 - g.x * 2.));
    float blade2 = tn(vec2(g.x * 6. - g.y * 14., g.y * 5. + g.x * 3.) + 9.);
    c *= .86 + .2 * smoothstep(.25, .8, blade) + .14 * smoothstep(.45, .85, blade2);
    c = mix(c, c * vec3(.62, .82, .55), smoothstep(.52, .68, n2) * .55);
    c = mix(c, uAccent * .72, smoothstep(.6, .82, tfbm(p * .7 + 31.)) * .28);
    vec3 v = vor(p * 5.);
    c = mix(c, c * 1.35 + .03, step(.86, v.z) * smoothstep(.24, .1, v.x) * .7);
  } else if(uTheme < 1.5){    // стужа: прежний снег (наносы-волны и искры), переходы — общие с terrain()
    float drift = sin(p.x * 1.3 + p.y * .7 + cfbm(p * .5) * 5.);
    c = base * (.9 + .22 * cfbm(p * .9 + 5.));
    c = mix(c, vec3(.78, .86, .95), smoothstep(.2, 1., drift) * .45);
    float sp = th21(floor(p * 11.));
    c += vec3(.8) * step(.986, sp) * (.4 + .6 * sin(uTime * 2. + sp * 40.));
  } else if(uTheme < 2.5){    // кратер: пепел и растрескавшийся базальт с редкими жилами жара
    vec3 v = vor(p * 1.15 + vec2(tn(p * 2.3), tn(p * 2.3 + 4.)) * .7);
    c = base * (.68 + .34 * n1) * (.88 + .24 * v.z);
    float crack = smoothstep(.075, .012, v.y) * smoothstep(.36, .58, tfbm(p * .6 + 11.));
    c = mix(c, c * .34, crack);
    float ember = crack * smoothstep(.5, .72, tfbm(p * .33 + 2.));
    gGlow += vec3(.75, .15, .01) * ember * (.65 + .35 * sin(uTime * 1.7 + p.x + p.y));
    c *= .9 + .2 * tn(p * 9.);
  } else {                    // небо: бархатный мох с лиловыми прожилками
    c *= .9 + .2 * n2;
    vec3 v = vor(p * 3.2 + n2);
    c *= .9 + .18 * smoothstep(.55, .1, v.x);
    c = mix(c, uAccent * .8, smoothstep(.62, .84, tfbm(p * .65 + 31.)) * .3);
    c = mix(c, vec3(.45, .3, .62), smoothstep(.07, .0, abs(tfbm(p * .55 + 5.) - .5)) * .35);
  }
  if(road > .001){            // тропы и площадь: плоские камни в швах
    vec3 v = vor(p * 1.9 + vec2(tn(p * 3.), tn(p * 3. + 8.)) * .35);
    vec3 s = base * (.9 + .24 * v.z) * (.9 + .2 * tn(p * 7.));
    s = mix(base * .62, s, smoothstep(.02, .13, v.y));
    s *= 1. + .12 * smoothstep(.55, .15, v.x);
    c = mix(c, s, road);
  }
  return c;
}

vec4 cellAt(vec2 h){
  ivec2 ij = ivec2(h + uR);
  int n = int(uR) * 2;
  if(ij.x < 0 || ij.y < 0 || ij.x > n || ij.y > n) return vec4(0.);
  return texelFetch(uData, ij, 0);
}

vec3 terrain(vec2 p){
  gGlow = vec3(0.);
  const float SX = ${(HEX * Math.sqrt(3)).toFixed(5)}, SZ = ${(HEX * 1.5).toFixed(5)};
  vec2 warp = (vec2(tn(p * 1.35), tn(p * 1.35 + 19.)) - .5) * .56;
  vec3 col = vec3(0.); float W = 0.;
  float road = 0., water = 0., lava = 0., hot = 0., ice = 0., grass = 0.;
  for(int pass = 0; pass < 2 && W < 1e-4; pass++){
    vec2 wp = pass == 0 ? p + warp : p;
    float r = wp.y / SZ, q = wp.x / SX - r * .5;
    float rx = floor(q + .5), rz = floor(r + .5), ry = floor(-q - r + .5);
    float dx = abs(rx - q), dz = abs(rz - r), dy = abs(ry + q + r);
    if(dx > dy && dx > dz) rx = -ry - rz; else if(dz >= dy) rz = -rx - ry;
    for(int i = 0; i < 7; i++){
      vec2 o = i == 0 ? vec2(0,0) : i == 1 ? vec2(1,0) : i == 2 ? vec2(-1,0) : i == 3 ? vec2(0,1) : i == 4 ? vec2(0,-1) : i == 5 ? vec2(1,-1) : vec2(-1,1);
      vec2 h = vec2(rx, rz) + o;
      vec4 c = cellAt(h);
      if(c.a < .5) continue;
      float w = max(0., 1.42 - distance(wp, vec2(SX * (h.x + h.y * .5), SZ * h.y)));
      w *= w * w;
      col += c.rgb * w; W += w;
      int m = int(c.a + .5);
      if(m >= 9) road += w; else if(m == 2) water += w; else if(m == 3) lava += w;
      else if(m == 4) hot += w; else if(m == 5 || m == 7) ice += w; else if(m == 6) grass += w;
    }
  }
  if(W < 1e-4) return vec3(.1);
  col /= W; road /= W; water /= W; lava /= W; hot /= W; ice /= W; grass /= W;
  float edge = tfbm(p * 2.6 + 41.) - .47;
  vec3 c = groundTex(col, p, smoothstep(.32, .68, road + edge * .5));

  if(grass > .001){           // густая трава: тёмная сочная подстилка с рваным краем
    float k = smoothstep(.2, .62, grass + edge * .7);
    vec3 g = mix(vec3(.018,.09,.022), vec3(.09,.25,.045), tfbm(p * 3.2));
    g *= .75 + .5 * tn(vec2(p.x * 15. + p.y * 4., p.y * 6.));
    c = mix(c, g, k);
  }
  if(ice > .001){             // лёд: глубина, трещины, бегущий блик, иней по краю
    float cov = ice + edge * .34;
    float k = smoothstep(.4, .5, cov);
    float frost = smoothstep(.2, .43, cov) * (1. - k);
    c = mix(c, vec3(.62,.8,.92), frost * .8);
    // внутренность — прежний лёд (ground.js texIce), а покрытие/иней по краю выше — новые переходы
    vec3 v = vor(p * .9 + cfbm(p * 1.7) * .5);
    vec3 i = mix(vec3(.12,.38,.6), vec3(.36,.66,.82), cfbm(p * .55));
    i += vec3(.35,.45,.5) * smoothstep(.035, 0., v.y);
    i += vec3(.5) * pow(max(0., sin((p.x + p.y) * .8 - uTime * 1.3 + cfbm(p) * 2.)), 18.) * .5;
    i += vec3(.06) * smoothstep(.55, .8, cn(vec2(p.x * 1.2 + p.y * 4., p.x * .2)));
    i = mix(i, vec3(.66,.86,.96), smoothstep(.62, .46, cov) * .75);
    c = mix(c, i, k);
  }
  if(water > .001){           // вода: мокрый песок → пена → отмель → глубина
    float cov = water + edge * .36;
    float k = smoothstep(.43, .49, cov);
    float shore = smoothstep(.12, .34, cov);
    vec3 sand = mix(vec3(.42,.31,.15), vec3(.62,.5,.28), tn(p * 8.)) * (1. - .42 * smoothstep(.32, .44, cov));
    c = mix(c, sand, shore * (1. - k));
    float a = tn(p * 1.3 + vec2(uTime * .5, uTime * .3)), b = tn(p * 2.4 - vec2(uTime * .4, uTime * .6));
    float caus = smoothstep(.09, 0., abs(a - b));
    vec3 w = mix(vec3(.09,.46,.55), vec3(.015,.13,.36), smoothstep(.5, .92, cov));
    w += caus * vec3(.13,.28,.3) + (a - .5) * vec3(.02,.08,.12);
    float foam = smoothstep(.57, .47, cov) * smoothstep(.25, .7, tn(p * 5. + vec2(uTime * .8, -uTime * .5)) + .25 * sin(uTime * 2. - cov * 30.));
    w = mix(w, vec3(.72,.92,.95), foam);
    c = mix(c, w * .7, k);
    gGlow += w * k * .28;
  }
  if(lava > .001){            // лава: обугленный берег, корка и текущий расплав
    float cov = lava + edge * .34;
    float k = smoothstep(.43, .5, cov);
    float rim = smoothstep(.08, .4, cov);
    c = mix(c, vec3(.028,.012,.012) * (.6 + tn(p * 7.)), rim * (1. - k) * .9);
    gGlow += vec3(.55,.1,.0) * smoothstep(.05, .46, cov) * (1. - k) * .45;
    vec2 f = p * .95 + vec2(tfbm(p * 1.2 + uTime * .13), tfbm(p * 1.2 - uTime * .1 + 9.)) * 1.5;
    float h = tfbm(f + vec2(uTime * .09, -uTime * .06));
    vec3 m = mix(vec3(1.5,.55,.03), vec3(.85,.09,.006), smoothstep(.34, .5, h));
    m = mix(m, vec3(.085,.014,.01), smoothstep(.5, .6, h));
    m += vec3(.6,.3,.02) * smoothstep(.55, .45, cov) * (.8 + .2 * sin(uTime * 4. + p.x * 3.));
    c = mix(c, vec3(0.), k);
    gGlow = mix(gGlow, m, k);
  }
  if(hot > .001){             // перед извержением: пульсирующие раскалённые трещины
    float k = smoothstep(.2, .6, hot + edge * .3);
    vec3 v = vor(p * 2.1);
    float pulse = .55 + .45 * sin(uTime * 11.);
    gGlow += vec3(1.6,.45,.05) * k * (smoothstep(.13, .0, v.y) + .14) * pulse;
    c = mix(c, c * vec3(1.2,.5,.3), k * .6);
  }
  return c;
}
`;

export function terrainMaterial(data, theme, time) {
  const mat = new THREE.MeshToonMaterial({});
  mat.onBeforeCompile = s => {
    s.uniforms.uData = { value: data.tex };
    s.uniforms.uR = { value: data.R };
    s.uniforms.uTime = time;
    s.uniforms.uTheme = { value: THEME_ID[theme.id] ?? 0 };
    s.uniforms.uAccent = { value: new THREE.Color(theme.ground || '#ffffff') };
    s.vertexShader =
      'attribute vec2 aCenter;\nattribute vec2 aState;\nvarying vec3 vTp;\nvarying vec2 vLoc;\nvarying vec2 vState;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTp = vec3(aCenter.x + position.x, position.y, aCenter.y + position.z);\nvLoc = position.xz;\nvState = aState;',
      );
    s.fragmentShader =
      HEAD +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  { vec3 tc = terrain(vTp.xz);
    float side = step(vTp.y, -.004);
    // состояние плитки — мягкое пятно без шестиугольной кромки
    float soft = 1. - smoothstep(.3, .92, length(vLoc) / ${HEX.toFixed(3)} + (tn(vTp.xz * 4.) - .5) * .35);
    tc = mix(tc, vec3(.55,.04,.02), vState.x * soft * .85);
    gGlow += vec3(.5,.04,.0) * vState.x * soft;
    tc = mix(tc, tc * vec3(.75,.38,.3), vState.y * soft * .75);
    diffuseColor.rgb = mix(tc, tc * .5, side);
    gGlow *= 1. - side; }`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;');
  };
  mat.customProgramCacheKey = () => 'terrain1';
  return mat;
}
