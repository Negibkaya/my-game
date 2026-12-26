// Бесшовная земля: логика остаётся на гексах, а картинка — одна непрерывная поверхность.
// Тип каждой плитки лежит в data-текстуре (axial q,r), фрагментный шейдер смешивает соседей
// по расстоянию с шумом, поэтому переходы плавные, а сетки гексов не видно.
import * as THREE from 'three';
import { HEX } from '../../core/arena/arena.js';

export const G_TYPE = { cap: 0, path: 1, plaza: 2, water: 3, grass: 4, ice: 5, lava: 6, hot: 7 };

export class GroundData {
  constructor(arena) {
    this.R = arena.R;
    this.N = arena.R * 2 + 1;
    this.data = new Uint8Array(this.N * this.N * 4);
    this.tex = new THREE.DataTexture(this.data, this.N, this.N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
  }
  set(t, type, warn, hurt, solid) {
    const i = ((t.r + this.R) * this.N + (t.q + this.R)) * 4;
    const d = this.data;
    d[i] = type;
    d[i + 1] = warn;
    d[i + 2] = hurt;
    d[i + 3] = solid ? 255 : 0;
    this.tex.needsUpdate = true;
  }
}

const COMMON = /* glsl */ `
uniform sampler2D uMap;
uniform float uR, uTime, uTheme;
uniform vec3 uCapA, uCapB, uPath, uPlaza, uBloom, uAccent;
varying vec2 vSp;
varying vec2 vTile;
varying float vTop;
vec3 gEm = vec3(0.);
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n + 17.1)); }
float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vnz(p) * .55 + vnz(p * 2.07 + 3.1) * .3 + vnz(p * 4.3 + 9.7) * .15; }
// вороной: x — расстояние до ближайшей точки, y — ширина границы, z — случайное число ячейки
vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 o = h22(i + g); vec2 r = g + o - f; float d = dot(r, r);
    if(d < d1){ d2 = d1; d1 = d; id = o.x; } else if(d < d2) d2 = d; }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id); }

vec3 texCap(vec2 p){
  float big = fbm(p * .23), mid = fbm(p * .9 + 5.);
  vec3 c = mix(uCapA, uCapB, smoothstep(.35, .65, big));
  c *= .9 + .22 * mid;
  if(uTheme < .5){ // лесная трава: штрихи травинок и пятна клевера
    float blade = vnz(vec2(p.x * 9. + p.y * 2., p.y * 2.6));
    c *= .9 + .22 * smoothstep(.45, .8, blade);
    c = mix(c, uAccent, smoothstep(.62, .78, fbm(p * .6 + 31.)) * .35);
    vec3 v = vor(p * 2.6); c = mix(c, uBloom, step(.955, v.z) * smoothstep(.2, .1, v.x) * .85);
  } else if(uTheme < 1.5){ // снег: наносы и искры
    float drift = sin(p.x * 1.3 + p.y * .7 + fbm(p * .5) * 5.);
    c = mix(c, vec3(.78, .86, .95), smoothstep(.2, 1., drift) * .45);
    c += vec3(.8) * step(.986, h21(floor(p * 11.))) * (.4 + .6 * sin(uTime * 2. + h21(floor(p * 11.)) * 40.));
  } else if(uTheme < 2.5){ // пепел: тлеющие трещины
    vec3 v = vor(p * 1.25 + fbm(p) * .8);
    c *= .8 + .35 * v.z;
    float cr = smoothstep(.07, .0, v.y) * smoothstep(.52, .72, fbm(p * .42 + 8.));
    c = mix(c, vec3(.05, .02, .02), smoothstep(.1, .0, v.y) * .5);
    gEm += vec3(1., .22, .02) * cr * (.55 + .45 * sin(uTime * 2.2 + v.z * 20.));
  } else { // небесный луг
    float blade = vnz(vec2(p.x * 7. - p.y * 3., p.y * 3.));
    c *= .93 + .16 * smoothstep(.45, .8, blade);
    c = mix(c, uAccent, smoothstep(.6, .8, fbm(p * .5 + 2.)) * .3);
    c += uBloom * step(.99, h21(floor(p * 7.))) * .6;
  }
  return c;
}
vec3 texPath(vec2 p){
  vec3 c = uPath * (.88 + .24 * fbm(p * 1.1));
  float rip = sin(p.x * 2.1 + p.y * 3.7 + fbm(p * .8) * 7.);
  c *= 1. + .07 * smoothstep(.3, 1., rip);
  vec3 v = vor(p * 4.6);
  float peb = step(.9, v.z) * smoothstep(.3, .16, v.x + vnz(p * 14.) * .1);
  c = mix(c, uPath * (1.32 - v.z * .55), peb * .75);
  c *= .95 + .1 * vnz(p * 13.);
  return c;
}
vec3 texPlaza(vec2 p){
  vec3 v = vor(p * 1.15 + vec2(fbm(p * 1.3), fbm(p * 1.3 + 4.)) * .35);
  vec3 c = uPlaza * (.86 + .24 * v.z) * (.92 + .16 * fbm(p * 3.));
  c = mix(uPath * .7, c, smoothstep(.02, .09, v.y));
  return c;
}
vec3 texWater(vec2 p, float depth){
  float a = fbm(p * .8 + vec2(uTime * .25, uTime * .13)), b = fbm(p * 1.6 - vec2(uTime * .2, uTime * .3));
  float caus = smoothstep(.07, 0., abs(a - b));
  vec3 c = mix(vec3(.09, .42, .55), vec3(.012, .14, .36), depth);
  c = mix(c, vec3(.05, .3, .62), a * .6);
  c += vec3(.25, .45, .5) * caus * .7;
  c += vec3(.7) * smoothstep(.77, .84, vnz(p * 2.3 + vec2(uTime * .7, 0.))) * smoothstep(.6, .8, b);
  gEm += c * .18;
  return c;
}
vec3 texTall(vec2 p){
  return mix(vec3(.025, .11, .03), vec3(.07, .24, .05), fbm(p * 2.2));
}
vec3 texIce(vec2 p){
  vec3 c = mix(vec3(.12, .38, .6), vec3(.36, .66, .82), fbm(p * .55));
  vec3 v = vor(p * .9 + fbm(p * 1.7) * .5);
  c += vec3(.35, .45, .5) * smoothstep(.035, 0., v.y);
  c += vec3(.5) * pow(max(0., sin((p.x + p.y) * .8 - uTime * 1.3 + fbm(p) * 2.)), 18.) * .5;
  c += vec3(.06) * smoothstep(.55, .8, vnz(vec2(p.x * 1.2 + p.y * 4., p.x * .2)));
  return c;
}
vec3 texLava(vec2 p, float depth){
  vec2 w = vec2(fbm(p * .7 + uTime * .08), fbm(p * .7 - uTime * .06 + 5.));
  vec3 v = vor(p * 1.35 + w * 1.4);
  float crust = smoothstep(.06, .24, v.y) * smoothstep(.38, .55, fbm(p * .9 + w * 2.));
  vec3 hot = mix(vec3(1.3, .22, .01), vec3(1.6, .75, .06), smoothstep(.45, .75, fbm(p * 2. + vec2(uTime * .3, 0.))));
  vec3 c = mix(hot, vec3(.07, .015, .01), crust);
  gEm += c * (1. - crust) * .75 * (.85 + .15 * sin(uTime * 3. + v.z * 30.));
  return c * .35;
}
`;

const MAIN = /* glsl */ `
{
  vec2 p = vSp;
  vec2 warp = vec2(fbm(p * 1.15 + 11.), fbm(p * 1.15 + 47.)) - .5;
  vec2 q = p + warp * .72;
  float hs = ${HEX.toFixed(3)};
  float rr = q.y / (hs * 1.5), qq = q.x / (hs * 1.7320508) - rr * .5;
  vec3 cube = vec3(qq, rr, -qq - rr), rc = floor(cube + .5), df = abs(rc - cube);
  if(df.x > df.y && df.x > df.z) rc.x = -rc.y - rc.z; else if(df.y > df.z) rc.y = -rc.x - rc.z;
  float w[8]; for(int i = 0; i < 8; i++) w[i] = 0.;
  float wAll = 0., wSolid = 0., wWarn = 0., wHurt = 0.;
  int R = int(uR);
  vec4 own = texelFetch(uMap, ivec2(vTile) + R, 0);
  const ivec2 NB[7] = ivec2[7](ivec2(0,0), ivec2(1,0), ivec2(-1,0), ivec2(0,1), ivec2(0,-1), ivec2(1,-1), ivec2(-1,1));
  for(int k = 0; k < 7; k++){
    ivec2 h = ivec2(int(rc.x), int(rc.y)) + NB[k];
    vec2 c = vec2(hs * 1.7320508 * (float(h.x) + float(h.y) * .5), hs * 1.5 * float(h.y));
    float wt = max(0., 1.36 - distance(q, c)); wt = wt * wt * wt;
    wAll += wt;
    if(abs(h.x) > R || abs(h.y) > R) continue;
    vec4 t = texelFetch(uMap, h + R, 0);
    if(t.a < .5) continue;
    int ty = int(t.r * 255. + .5);
    w[ty] += wt; wSolid += wt; wWarn += wt * t.g; wHurt += wt * t.b;
  }
  float solid = wSolid / max(wAll, 1e-4);
  bool alive = own.a > .5;
  if(!alive){ for(int i = 0; i < 8; i++) w[i] = 0.; w[int(own.r * 255. + .5)] = 1.; wSolid = 1.; solid = 1.; wWarn = own.g; wHurt = own.b; }
  else if(solid < .4) discard;
  if(wSolid < 1e-4){ w[int(own.r * 255. + .5)] = 1.; wSolid = 1.; }
  for(int i = 0; i < 8; i++) w[i] /= wSolid;

  vec3 col = vec3(0.); float sum = 0.;
  float n = fbm(p * 2.4 + 23.);
  #define LAYER(i, e) if(w[i] > .001){ float s = pow(max(0., w[i] + (fbm(p * 3.1 + float(i) * 7.3) - .5) * .3 * min(1., w[i] * 5.)), 3.2); col += s * e; sum += s; }
  float land = w[0] + w[1] + w[2] + w[4];
  LAYER(0, texCap(p))
  LAYER(1, texPath(p))
  LAYER(2, texPlaza(p))
  vec3 emBase = gEm; gEm = vec3(0.);
  LAYER(4, texTall(p))
  LAYER(5, texIce(p))
  if(w[7] > .001){ vec3 base = texCap(p); float crk = smoothstep(.08, 0., abs(vnz(p * 2.4) - .5)); float pulse = .5 + .5 * sin(uTime * 11.);
    float s = pow(w[7], 3.2); col += s * mix(base, vec3(.45, .08, .02), .75); sum += s; gEm += vec3(1.6, .42, .04) * (crk * .9 + .12) * pulse * smoothstep(.2, .7, w[7]); }
  col /= max(sum, 1e-4);
  gEm += emBase * (w[0] + w[1] + w[2]);

  // вода и лава — отдельным слоем поверх суши, с берегом
  for(int li = 0; li < 2; li++){
    int id = li == 0 ? 3 : 6;
    float a = w[id];
    if(a < .02) continue;
    float aa = a + (fbm(p * 2.2 + float(id) + (li == 0 ? uTime * .15 : uTime * .05)) - .5) * .34;
    float inside = smoothstep(.47, .53, aa);
    float shore = smoothstep(.2, .47, aa) * (1. - inside);
    if(li == 0){
      col = mix(col, col * vec3(.55, .62, .6), shore);
      vec3 liq = texWater(p, smoothstep(.55, 1., aa));
      float foam = smoothstep(.1, 0., abs(aa - .54 - .025 * sin(uTime * 2. + p.x * 3.)));
      liq = mix(liq, vec3(.75, .92, .95), foam * .75);
      vec3 em = gEm; col = mix(col, liq, inside); gEm = em * mix(vec3(0.), vec3(1.), inside) ;
    } else {
      col = mix(col, vec3(.035, .012, .01), shore * .92);
      vec3 keep = gEm * (1. - inside); gEm = vec3(0.);
      vec3 liq = texLava(p, aa);
      vec3 le = gEm * inside + vec3(1.4, .35, .02) * smoothstep(.1, 0., abs(aa - .53)) * .9;
      col = mix(col, liq, inside); gEm = keep + le + vec3(.6, .1, 0.) * shore * shore * .5;
    }
  }

  // кромка острова: тёмный обрез и светлая губа
  float rim = alive ? smoothstep(.62, .42, solid + (n - .5) * .1) : 0.;
  col = mix(col, col * 1.28 + .025, smoothstep(.0, .35, rim) * (1. - smoothstep(.55, .8, rim)));
  col = mix(col, col * .5, smoothstep(.65, .95, rim));
  gEm *= 1. - rim * .6;

  // повреждённые и рушащиеся участки тоже перетекают мягко
  float hurt = wHurt / wSolid, warn = wWarn / wSolid;
  col = mix(col, vec3(.23, .03, .02), smoothstep(.05, .9, hurt) * .42);
  float blink = .5 + .5 * sin(uTime * 14. + n * 4.);
  col = mix(col, vec3(.75, .045, .02), smoothstep(.08, .85, warn) * (.35 + .35 * blink));
  diffuseColor.rgb = vTop > .5 ? col : col * .55;
  gEm *= vTop;
}
`;

export function groundMaterial(data, th, time) {
  const theme = { forest: 0, ice: 1, lava: 2, sky: 3 }[th.id] ?? 0;
  const col = c => ({ value: new THREE.Color(c) });
  const m = new THREE.MeshToonMaterial({});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {
      uMap: { value: data.tex },
      uR: { value: data.R },
      uTime: time,
      uTheme: { value: theme },
      uCapA: col(th.cap[0]),
      uCapB: col(th.cap[2]),
      uPath: col(th.path[0]),
      uPlaza: col(th.plaza),
      uBloom: col(th.bloom[1]),
      uAccent: col(th.ground),
    });
    s.vertexShader =
      'attribute vec2 aTile;\nvarying vec2 vSp;\nvarying vec2 vTile;\nvarying float vTop;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTile = aTile;
        vSp = vec2(${(HEX * Math.sqrt(3)).toFixed(5)} * (aTile.x + aTile.y * .5), ${(HEX * 1.5).toFixed(5)} * aTile.y) + position.xz;
        vTop = step(-.04, position.y);`,
      );
    s.fragmentShader =
      COMMON +
      s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + MAIN)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm;');
  };
  m.customProgramCacheKey = () => 'seamless-ground-v2';
  return m;
}
