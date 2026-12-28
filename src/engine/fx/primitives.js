// VFX-движок: атлас спрайтов, инстансные частицы, ленты-шлейфы, молнии, декали, осколки, шейдеры.
import * as THREE from 'three';

const PI = Math.PI,
  R = Math.random;
export const col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);

// ---------- текстуры (рисуются на canvas при старте) ----------
function canvas(n, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  draw(g, n);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
const radial = (g, x, y, r, stops) => {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, a, c = 255] of stops) q.addColorStop(o, `rgba(${c},${c},${c},${a})`);
  g.fillStyle = q;
  g.beginPath();
  g.arc(x, y, r, 0, PI * 2);
  g.fill();
};
const poly = (g, pts, fill = '#fff') => {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
export const T = {
  glow: 0,
  dot: 1,
  smoke: 2,
  star: 3,
  streak: 4,
  feather: 5,
  leaf: 6,
  ring: 7,
  flame: 8,
  chip: 9,
  snow: 10,
  bubble: 11,
  skull: 12,
  shard: 13,
  plus: 14,
  rune: 15,
};

let atlas;
export function getAtlas() {
  return (atlas ??= canvas(1024, g => {
    const cell = (i, f) => {
      g.save();
      g.translate((i % 4) * 256 + 128, ((i / 4) | 0) * 256 + 128);
      g.beginPath();
      g.rect(-128, -128, 256, 256);
      g.clip();
      f();
      g.restore();
    };
    cell(T.glow, () =>
      radial(g, 0, 0, 124, [
        [0, 1],
        [0.3, 0.55],
        [0.65, 0.14],
        [1, 0],
      ]),
    );
    cell(T.dot, () =>
      radial(g, 0, 0, 120, [
        [0, 1],
        [0.22, 1],
        [0.34, 0.45],
        [0.7, 0.1],
        [1, 0],
      ]),
    );
    cell(T.smoke, () => {
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4,
          d = Math.sqrt(i / 46) * 70,
          x = Math.cos(a) * d,
          y = Math.sin(a) * d;
        radial(g, x, y, 30 + ((i * 37) % 26), [
          [0, 0.3, 215 + ((i * 53) % 40) - (y > 20 ? 55 : 0)],
          [0.6, 0.18, 200],
          [1, 0, 200],
        ]);
      }
    });
    cell(T.star, () => {
      radial(g, 0, 0, 60, [
        [0, 1],
        [0.4, 0.35],
        [1, 0],
      ]);
      for (let k = 0; k < 4; k++) {
        g.rotate(PI / 2);
        poly(g, [
          [-9, 0],
          [0, -124],
          [9, 0],
        ]);
        g.save();
        g.rotate(PI / 4);
        poly(g, [
          [-5, 0],
          [0, -56],
          [5, 0],
        ]);
        g.restore();
      }
    });
    cell(T.streak, () => {
      g.scale(1, 0.18);
      radial(g, 0, 0, 124, [
        [0, 1],
        [0.35, 0.8],
        [1, 0],
      ]);
    });
    cell(T.feather, () => {
      g.rotate(-0.75);
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(0, -112);
      g.bezierCurveTo(56, -60, 40, 40, 4, 80);
      g.bezierCurveTo(-42, 36, -40, -60, 0, -112);
      g.fill();
      g.strokeStyle = 'rgba(150,150,150,1)';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(0, -96);
      g.quadraticCurveTo(8, 10, -4, 118);
      g.stroke();
      g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const y = -60 + i * 24;
        g.beginPath();
        g.moveTo(2, y);
        g.lineTo(30, y - 24);
        g.moveTo(2, y);
        g.lineTo(-26, y - 22);
        g.stroke();
      }
    });
    cell(T.leaf, () => {
      g.rotate(0.7);
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(0, -104);
      g.quadraticCurveTo(70, -20, 0, 90);
      g.quadraticCurveTo(-70, -20, 0, -104);
      g.fill();
      g.strokeStyle = '#a8a8a8';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(0, -80);
      g.lineTo(0, 116);
      g.stroke();
      g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const y = -46 + i * 30;
        g.beginPath();
        g.moveTo(0, y + 16);
        g.lineTo(30, y - 6);
        g.moveTo(0, y + 16);
        g.lineTo(-30, y - 6);
        g.stroke();
      }
    });
    cell(T.ring, () =>
      radial(g, 0, 0, 122, [
        [0, 0],
        [0.62, 0],
        [0.8, 1],
        [0.88, 0.5],
        [1, 0],
      ]),
    );
    cell(T.flame, () => {
      for (let i = 0; i < 20; i++) {
        const t = i / 20,
          x = Math.sin(i * 2.7) * 34 * (1 - t),
          y = 50 - t * 140;
        radial(g, x, y, 66 * (1 - t) + 12, [
          [0, 0.42],
          [0.55, 0.2],
          [1, 0],
        ]);
      }
      radial(g, 0, 40, 42, [
        [0, 1],
        [0.5, 0.6],
        [1, 0],
      ]);
    });
    cell(T.chip, () => {
      poly(
        g,
        [
          [-72, -20],
          [-20, -86],
          [60, -52],
          [84, 30],
          [14, 82],
          [-58, 52],
        ],
        '#bbb',
      );
      poly(
        g,
        [
          [-72, -20],
          [-20, -86],
          [60, -52],
          [6, -8],
        ],
        '#fff',
      );
      poly(
        g,
        [
          [6, -8],
          [84, 30],
          [14, 82],
        ],
        '#888',
      );
    });
    cell(T.snow, () => {
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      radial(g, 0, 0, 90, [
        [0, 0.5],
        [1, 0],
      ]);
      for (let i = 0; i < 6; i++) {
        g.rotate(PI / 3);
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -108);
        g.stroke();
        g.lineWidth = 9;
        for (const y of [-46, -76]) {
          g.beginPath();
          g.moveTo(-24, y - 20);
          g.lineTo(0, y);
          g.lineTo(24, y - 20);
          g.stroke();
        }
      }
    });
    cell(T.bubble, () => {
      radial(g, 0, 0, 108, [
        [0, 0.08],
        [0.7, 0.22],
        [0.88, 1],
        [1, 0],
      ]);
      radial(g, -36, -40, 30, [
        [0, 1],
        [0.5, 0.8],
        [1, 0],
      ]);
    });
    cell(T.skull, () => {
      radial(g, 0, 0, 122, [
        [0, 0.45],
        [1, 0],
      ]);
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(0, -18, 60, 0, PI * 2);
      g.fill();
      g.fillRect(-34, 20, 68, 48);
      g.globalCompositeOperation = 'destination-out';
      for (const x of [-25, 25]) {
        g.beginPath();
        g.arc(x, -10, 18, 0, PI * 2);
        g.fill();
      }
      poly(g, [
        [0, 10],
        [-9, 28],
        [9, 28],
      ]);
      for (const x of [-18, 0, 18]) g.fillRect(x - 3, 44, 6, 26);
    });
    cell(T.shard, () => {
      poly(
        g,
        [
          [0, -120],
          [30, -10],
          [0, 120],
          [-30, -10],
        ],
        '#ddd',
      );
      poly(
        g,
        [
          [0, -120],
          [0, 120],
          [-30, -10],
        ],
        '#fff',
      );
      poly(
        g,
        [
          [0, -120],
          [30, -10],
          [4, -10],
        ],
        '#fff',
      );
    });
    cell(T.plus, () => {
      radial(g, 0, 0, 120, [
        [0, 0.5],
        [1, 0],
      ]);
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(-24, -80, 48, 160, 14);
      g.roundRect(-80, -24, 160, 48, 14);
      g.fill();
    });
    cell(T.rune, () => {
      g.strokeStyle = '#fff';
      g.lineWidth = 12;
      g.lineCap = 'round';
      radial(g, 0, 0, 120, [
        [0, 0.35],
        [1, 0],
      ]);
      g.beginPath();
      g.moveTo(0, -84);
      g.lineTo(0, 84);
      g.moveTo(-48, -46);
      g.lineTo(0, -8);
      g.lineTo(48, -46);
      g.moveTo(-40, 58);
      g.lineTo(0, 24);
      g.lineTo(40, 58);
      g.stroke();
    });
  }));
}

// рунный круг: стиль задаёт герой (число граней, лучи, знаки)
const runeCache = {};
export function runeTex(sides = 6, glyph = 12, star = 0) {
  return (runeCache[sides + '_' + glyph + '_' + star] ??= canvas(512, (g, n) => {
    g.translate(n / 2, n / 2);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    const circle = (r, w, a = 1) => {
      g.globalAlpha = a;
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, PI * 2);
      g.stroke();
    };
    circle(246, 9);
    circle(228, 3, 0.8);
    circle(178, 5);
    circle(70, 4, 0.8);
    g.globalAlpha = 0.9;
    g.lineWidth = 5;
    for (const off of star ? [0, PI / sides] : [0]) {
      g.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = off + (i / sides) * PI * 2,
          x = Math.sin(a) * 176,
          y = -Math.cos(a) * 176;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < glyph; i++) {
      g.save();
      g.rotate((i / glyph) * PI * 2);
      g.translate(0, -203);
      g.lineWidth = 4;
      g.beginPath();
      const k = (i * 7 + sides) % 5;
      if (k === 0) {
        g.moveTo(-8, 14);
        g.lineTo(0, -14);
        g.lineTo(8, 14);
        g.moveTo(-5, 3);
        g.lineTo(5, 3);
      } else if (k === 1) {
        g.arc(0, 0, 10, 0, PI * 1.6);
        g.moveTo(0, -14);
        g.lineTo(0, 14);
      } else if (k === 2) {
        g.moveTo(-9, -13);
        g.lineTo(9, -2);
        g.lineTo(-9, 6);
        g.lineTo(9, 14);
      } else if (k === 3) {
        g.moveTo(0, -14);
        g.lineTo(10, 0);
        g.lineTo(0, 14);
        g.lineTo(-10, 0);
        g.closePath();
      } else {
        g.moveTo(-9, -12);
        g.lineTo(9, -12);
        g.moveTo(0, -12);
        g.lineTo(0, 13);
        g.moveTo(-7, 4);
        g.lineTo(7, 13);
      }
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < sides; i++) {
      g.save();
      g.rotate((i / sides) * PI * 2);
      poly(g, [
        [-9, -100],
        [0, -150],
        [9, -100],
        [0, -82],
      ]);
      g.beginPath();
      g.arc(0, -176, 11, 0, PI * 2);
      g.fill();
      g.restore();
    }
  }));
}
const texCache = {};
export function decalTex(kind) {
  return (texCache[kind] ??= canvas(512, (g, n) => {
    g.translate(n / 2, n / 2);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (kind === 'soft')
      radial(g, 0, 0, 250, [
        [0, 1],
        [0.45, 0.55],
        [1, 0],
      ]);
    if (kind === 'scorch') {
      radial(g, 0, 0, 200, [
        [0, 0.95],
        [0.5, 0.7],
        [1, 0],
      ]);
      for (let i = 0; i < 90; i++) {
        const a = r() * 6.28,
          d = r() * 190;
        radial(g, Math.cos(a) * d, Math.sin(a) * d, 16 + r() * 42, [
          [0, 0.5],
          [1, 0],
        ]);
      }
      for (let i = 0; i < 26; i++) {
        const a = r() * 6.28,
          l = 190 + r() * 64;
        poly(
          g,
          [
            [Math.cos(a - 0.06) * 100, Math.sin(a - 0.06) * 100],
            [Math.cos(a) * l, Math.sin(a) * l],
            [Math.cos(a + 0.06) * 100, Math.sin(a + 0.06) * 100],
          ],
          'rgba(255,255,255,.55)',
        );
      }
    }
    if (kind === 'crack' || kind === 'frost') {
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      if (kind === 'frost') {
        radial(g, 0, 0, 250, [
          [0, 0.5],
          [0.75, 0.35],
          [1, 0],
        ]);
        for (let i = 0; i < 140; i++) {
          const a = r() * 6.28,
            d = Math.sqrt(r()) * 225;
          radial(g, Math.cos(a) * d, Math.sin(a) * d, 8 + r() * 24, [
            [0, 0.35],
            [1, 0],
          ]);
        }
      }
      const branch = (x, y, a, len, w, depth) => {
        g.lineWidth = w;
        g.globalAlpha = 0.5 + depth * 0.16;
        g.beginPath();
        g.moveTo(x, y);
        const nx = x + Math.cos(a) * len,
          ny = y + Math.sin(a) * len;
        g.lineTo(nx, ny);
        g.stroke();
        if (depth > 0) {
          const f = kind === 'frost' ? 1.05 : 0.5;
          branch(nx, ny, a + (r() - 0.5) * 0.9, len * 0.84, w * 0.68, depth - 1);
          if (r() < 0.8 || kind === 'frost') branch(nx, ny, a + f * (r() < 0.5 ? 1 : -1), len * 0.62, w * 0.55, depth - 1);
          if (kind === 'frost') branch(nx, ny, a - f, len * 0.5, w * 0.5, depth - 2);
        }
      };
      const k = kind === 'frost' ? 9 : 8;
      for (let i = 0; i < k; i++) branch(0, 0, (i / k) * 6.283 + r() * 0.4, 62 + r() * 20, kind === 'frost' ? 8 : 13, 3);
    }
    if (kind === 'clock') {
      g.strokeStyle = '#fff';
      for (const [rad, w] of [
        [244, 10],
        [222, 3],
        [150, 4],
        [40, 8],
      ]) {
        g.lineWidth = w;
        g.beginPath();
        g.arc(0, 0, rad, 0, PI * 2);
        g.stroke();
      }
      for (let i = 0; i < 60; i++) {
        g.save();
        g.rotate((i / 60) * PI * 2);
        g.fillStyle = '#fff';
        g.fillRect(i % 5 ? -2 : -6, -218, i % 5 ? 4 : 12, i % 5 ? 18 : 40);
        g.restore();
      }
      g.font = '700 40px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
        const a = (i / 12) * PI * 2;
        g.fillText(t, Math.sin(a) * 144 * 0.82, -Math.cos(a) * 144 * 0.82);
      });
    }
  }));
}

// «мягкое свечение»: premultiplied-смешивание частично перекрывает фон, поэтому цвет не выгорает на светлой траве
export const SOFT = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const PRE = occ => `{ float pa=clamp(gl_FragColor.a,0.,1.); gl_FragColor=vec4(gl_FragColor.rgb*pa, pa*${occ}); }`;

// ---------- инстансные частицы ----------
export class Particles {
  constructor(n, add) {
    this.n = n;
    this.i = 0;
    this.p = Array.from({ length: n }, () => ({ l: 0 }));
    const base = new THREE.PlaneGeometry(1, 1),
      g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    const at = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.pos = at('iPos', 3);
    this.vel = at('iVel', 3);
    this.col = at('iCol', 4);
    this.dat = at('iData', 4);
    g.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      ...(add ? SOFT : {}),
      uniforms: { map: { value: getAtlas() } },
      vertexShader: `attribute vec3 iPos,iVel; attribute vec4 iCol,iData; varying vec2 vUv; varying vec4 vC;
        void main(){ vec4 mv=modelViewMatrix*vec4(iPos,1.); vec2 q=position.xy, off; float sz=iData.x;
          if(iData.w>0.){ vec2 v=(modelViewMatrix*vec4(iVel,0.)).xy; float l=length(v); vec2 d=l>1e-4?v/l:vec2(1.,0.); off=d*q.x*sz*(1.+l*iData.w)+vec2(-d.y,d.x)*q.y*sz; }
          else { float c=cos(iData.y), s=sin(iData.y); off=vec2(q.x*c-q.y*s, q.x*s+q.y*c)*sz; }
          mv.xy+=off; float t=iData.z, cx=mod(t,4.), cy=floor(t/4.);
          vUv=vec2((cx+q.x*.98+.5)/4., 1.-(cy+.5-q.y*.98)/4.); vC=iCol; gl_Position=sz>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vC;
        void main(){ vec4 t=texture2D(map,vUv); gl_FragColor=vec4(vC.rgb*t.rgb, vC.a*t.a); if(gl_FragColor.a<.004) discard;
          ${add ? PRE('.62') : ''}
          #include <colorspace_fragment>
        }`,
    });
    this.o = new THREE.Mesh(g, m);
    this.o.frustumCulled = false;
    this.o.renderOrder = add ? 6 : 5;
  }
  add(o) {
    const p = this.p[(this.i = (this.i + 1) % this.n)];
    p.x = o.x;
    p.y = o.y;
    p.z = o.z;
    p.vx = o.vx || 0;
    p.vy = o.vy || 0;
    p.vz = o.vz || 0;
    p.g = o.g || 0;
    p.dr = o.dr || 0;
    p.r = o.r ?? 1;
    p.gr = o.gr ?? 1;
    p.b = o.b ?? 1;
    p.a = o.a ?? 1;
    p.l = p.L = o.l || 0.5;
    p.sz = o.sz || 0.3;
    p.grow = o.grow || 0;
    p.tex = o.tex || 0;
    p.rot = o.rot ?? 0;
    p.spin = o.spin || 0;
    p.st = o.stretch || 0;
    p.floor = o.floor || 0;
  }
  step(dt) {
    const P = this.pos.array,
      V = this.vel.array,
      C = this.col.array,
      D = this.dat.array;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.l <= 0) {
        D[i * 4] = 0;
        continue;
      }
      p.l -= dt;
      p.vy -= p.g * dt;
      const d = Math.exp(-p.dr * dt);
      p.vx *= d;
      p.vy *= d;
      p.vz *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      if (p.floor && p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
        p.spin *= 0.6;
      }
      const k = Math.max(0, p.l / p.L);
      P[i * 3] = p.x;
      P[i * 3 + 1] = p.y;
      P[i * 3 + 2] = p.z;
      V[i * 3] = p.vx;
      V[i * 3 + 1] = p.vy;
      V[i * 3 + 2] = p.vz;
      C[i * 4] = p.r;
      C[i * 4 + 1] = p.gr;
      C[i * 4 + 2] = p.b;
      C[i * 4 + 3] = p.a * Math.min(1, k * 1.8) * Math.min(1, (1 - k) * 14 + 0.25);
      D[i * 4] = p.l > 0 ? p.sz * (p.grow ? 1 + (1 - k) * p.grow : 0.4 + k * 0.6) : 0;
      D[i * 4 + 1] = p.rot;
      D[i * 4 + 2] = p.tex;
      D[i * 4 + 3] = p.st;
    }
    this.pos.needsUpdate = this.vel.needsUpdate = this.col.needsUpdate = this.dat.needsUpdate = true;
  }
  clear() {
    for (const p of this.p) p.l = 0;
  }
}

// ---------- ленты: шлейфы и молнии ----------
const ribbonMat = (color, k, o = {}) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...(o.normal ? {} : SOFT),
    uniforms: { c: { value: col(color, k) }, o: { value: 1 }, core: { value: o.core ?? 0.7 } },
    vertexShader:
      'attribute float al; attribute vec2 q; varying float a; varying vec2 u; void main(){ a=al; u=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; uniform float o,core; varying float a; varying vec2 u;
    void main(){ float e=1.-abs(u.y*2.-1.); float body=smoothstep(0.,.75,e); vec3 col=mix(c, vec3(1.5), smoothstep(.7,1.,e)*core); gl_FragColor=vec4(col, body*a*o);
      ${o.normal ? '' : PRE('.7')}
      #include <colorspace_fragment>
    }`,
  });
export function ribbonGeo(n) {
  const g = new THREE.BufferGeometry(),
    ix = [],
    q = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    q.set([i / (n - 1), 0, i / (n - 1), 1], i * 4);
    if (i < n - 1) {
      const a = i * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('al', new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('q', new THREE.BufferAttribute(q, 2));
  g.setIndex(ix);
  return g;
}
const tan = new THREE.Vector3(),
  view = new THREE.Vector3(),
  side = new THREE.Vector3();
// заполняет ленту по точкам, разворачивая к камере. w(t), a(t)
export function fillRibbon(g, pts, cam, w, a) {
  const P = g.attributes.position.array,
    A = g.attributes.al.array,
    n = A.length / 2,
    m = pts.length;
  for (let i = 0; i < n; i++) {
    const j = Math.min(i, m - 1),
      p = pts[j],
      t = j / Math.max(1, m - 1);
    tan.subVectors(pts[Math.min(m - 1, j + 1)], pts[Math.max(0, j - 1)]);
    view.subVectors(cam.position, p);
    side
      .crossVectors(tan, view)
      .normalize()
      .multiplyScalar(i < m ? w(t) : 0);
    P[i * 6] = p.x + side.x;
    P[i * 6 + 1] = p.y + side.y;
    P[i * 6 + 2] = p.z + side.z;
    P[i * 6 + 3] = p.x - side.x;
    P[i * 6 + 4] = p.y - side.y;
    P[i * 6 + 5] = p.z - side.z;
    A[i * 2] = A[i * 2 + 1] = a(t);
  }
  g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true;
}
export class Trail {
  constructor(color, width, o = {}) {
    this.n = o.n || 18;
    this.w = width;
    this.pts = [];
    this.life = o.life ?? 0.22;
    this.ages = [];
    this.mesh = new THREE.Mesh(ribbonGeo(this.n), ribbonMat(color, o.k ?? 1.5, o));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.userData.geo = 1;
    this.mesh.material.userData.own = 1;
  }
  step(dt, cam, p) {
    for (let i = this.ages.length; i--;)
      if ((this.ages[i] += dt) > this.life) {
        this.ages.splice(i, 1);
        this.pts.splice(i, 1);
      }
    if (p && (!this.pts.length || this.pts[0].distanceToSquared(p) > 0.01)) {
      this.pts.unshift(p.clone());
      this.ages.unshift(0);
      if (this.pts.length > this.n) {
        this.pts.pop();
        this.ages.pop();
      }
    } else if (p && this.pts.length) this.ages[0] = 0;
    this.mesh.visible = this.pts.length > 1;
    if (this.mesh.visible)
      fillRibbon(
        this.mesh.geometry,
        this.pts,
        cam,
        t => this.w * (1 - t * 0.85),
        t => (1 - t) * (1 - t * 0.3),
      );
    return this.pts.length > 1;
  }
}
export function jagged(a, b, amp, depth = 4) {
  let pts = [a.clone(), b.clone()];
  for (let d = 0; d < depth; d++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const m = pts[i - 1].clone().lerp(pts[i], 0.5 + (R() - 0.5) * 0.2);
      m.x += (R() - 0.5) * amp;
      m.y += (R() - 0.5) * amp * 0.7;
      m.z += (R() - 0.5) * amp;
      out.push(m, pts[i]);
    }
    pts = out;
    amp *= 0.52;
  }
  return pts;
}
export function ribbonMesh(n, color, k, o) {
  const m = new THREE.Mesh(ribbonGeo(n), ribbonMat(color, k, o));
  m.frustumCulled = false;
  m.renderOrder = 4;
  m.userData.geo = 1;
  m.material.userData.own = 1;
  return m;
}

// ---------- осколки с физикой ----------
export class Debris {
  constructor(n, geo, mat) {
    this.n = n;
    this.i = 0;
    this.p = Array.from({ length: n }, () => ({ l: 0 }));
    this.o = new THREE.InstancedMesh(geo, mat, n);
    this.o.frustumCulled = false;
    this.o.castShadow = false;
    this.d = new THREE.Object3D();
    const z = new THREE.Matrix4().makeScale(0, 0, 0),
      c = new THREE.Color('#ffffff');
    for (let i = 0; i < n; i++) {
      this.o.setMatrixAt(i, z);
      this.o.setColorAt(i, c);
    }
  }
  add(x, y, z, color, o = {}) {
    const i = (this.i = (this.i + 1) % this.n),
      a = R() * 6.283,
      s = (o.sp ?? 4) * (0.3 + R() * 0.8),
      sz = (o.sz ?? 0.12) * (0.5 + R());
    this.p[i] = {
      x: x + Math.cos(a) * (o.r || 0) * R(),
      y,
      z: z + Math.sin(a) * (o.r || 0) * R(),
      vx: Math.cos(a) * s,
      vy: (o.up ?? 4) * (0.4 + R() * 0.8),
      vz: Math.sin(a) * s,
      rx: R() * 6,
      ry: R() * 6,
      w: (R() - 0.5) * 14,
      sz,
      l: (o.l ?? 1.1) * (0.7 + R() * 0.6),
      sy: o.sy || 1,
    };
    this.o.setColorAt(i, new THREE.Color(color));
    this.o.instanceColor.needsUpdate = true;
  }
  step(dt) {
    const d = this.d;
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.l <= 0) {
        if (p.on) {
          p.on = 0;
          d.scale.setScalar(0);
          d.updateMatrix();
          this.o.setMatrixAt(i, d.matrix);
          any = true;
        }
        continue;
      }
      p.l -= dt;
      p.on = 1;
      any = true;
      p.vy -= 16 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.w * dt;
      p.ry += p.w * 0.7 * dt;
      if (p.y < p.sz * 0.6) {
        p.y = p.sz * 0.6;
        p.vy = Math.abs(p.vy) > 1.5 ? -p.vy * 0.34 : 0;
        p.vx *= 0.65;
        p.vz *= 0.65;
        p.w *= 0.6;
      }
      const s = p.sz * Math.min(1, Math.max(0, p.l) * 3);
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.rx, p.ry, 0);
      d.scale.set(s, s * p.sy, s);
      d.updateMatrix();
      this.o.setMatrixAt(i, d.matrix);
    }
    if (any) this.o.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (const p of this.p) p.l = 0;
  }
}

// ---------- шейдерные материалы ----------
export const NOISE = `
float h31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .55*vn(p)+.3*vn(p*2.1)+.15*vn(p*4.3); }
`;
const VS =
  'varying vec2 vUv; varying vec3 vP,vN,vV; void main(){ vUv=uv; vP=position; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }';
export function shader(frag, uniforms = {}, o = {}) {
  const u = { t: { value: 0 }, k: { value: 0 }, o: { value: 1 } };
  for (const [key, v] of Object.entries(uniforms)) u[key] = { value: v };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: o.side ?? THREE.DoubleSide,
    ...(o.add === false ? {} : SOFT),
    uniforms: u,
    vertexShader: o.vs || VS,
    fragmentShader: `uniform float t,k,o; varying vec2 vUv; varying vec3 vP,vN,vV;\n${Object.entries(uniforms)
      .map(([key, v]) => `uniform ${v.isColor ? 'vec3' : v.isTexture ? 'sampler2D' : 'float'} ${key};`)
      .join('')}\n${NOISE}\nvoid main(){ ${frag}\n${o.add === false ? '' : PRE('.66')}\n#include <colorspace_fragment>\n}`,
  });
  m.userData.own = 1;
  return m;
}
// ударная волна на земле (плоскость -.5..+.5 -> радиус 1)
export const waveMat = c =>
  shader(
    `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); float e=1.-pow(1.-k,3.);
  float n=fbm(vec3(cos(a)*7.,sin(a)*7.,k*3.)); float d=e*.92-r+(n-.5)*.055;
  float rim=smoothstep(-.012,.0,d)*smoothstep(.05*(1.-k)+.012,.0,d);
  float tail=smoothstep(.0,.02,d)*smoothstep(.26*(1.-k)+.03,.02,d)*smoothstep(.45,.75,fbm(vec3(a*14.,r*3.,k*2.)));
  float al=(rim*(.45+n*.75)+tail*.5)*(1.-k*k); gl_FragColor=vec4(mix(c,vec3(1.5),rim*(1.-k)*.6),al);`,
    { c: col(c, 1) },
  );
// огненный шар с растворением
export const fireMat = (hot, mid, dark) =>
  shader(
    `float n=fbm(vP*3.2+vec3(0.,-t*2.2,t*.7)); float fr=abs(dot(vN,vV));
  float heat=clamp(n*1.5+fr*.5-k*1.25,0.,1.); vec3 c=mix(dark,mid,smoothstep(.12,.45,heat)); c=mix(c,hot,smoothstep(.55,.92,heat));
  float al=smoothstep(k*.95-.12,k*.95+.12,n+.12)*(1.-smoothstep(.7,1.,k)); gl_FragColor=vec4(c,al*(.5+.5*smoothstep(0.,.6,fr)));`,
    { hot: col(hot, 1.9), mid: col(mid, 1.35), dark: col(dark, 1) },
    {
      add: false,
      side: THREE.FrontSide,
      vs:
        NOISE +
        'uniform float t,k; varying vec2 vUv; varying vec3 vP,vN,vV; void main(){ vUv=uv; vP=position; vec3 p=position*(1.+(fbm(position*2.6+vec3(0.,-t*1.8,0.))-.5)*.75); vec4 m=modelViewMatrix*vec4(p,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
    },
  );
// столб света с бегущими прожилками
export const columnMat = c =>
  shader(
    `float a=atan(vP.x,vP.z); float n=fbm(vec3(cos(a)*4.,sin(a)*4.,vP.y*3.-t*9.)); float h=vP.y+.5;
  float al=smoothstep(.35,.85,n)*(1.-h)*(1.-h)*1.6+.18*(1.-h); gl_FragColor=vec4(mix(c,vec3(1.4),smoothstep(.75,.95,n)*(1.-h)),al*o*.75);`,
    { c: col(c, 1) },
  );
// силовое поле: френель + узор. mode: 0 энергия, 1 соты, 2 перья-солнце, 3 циферблат
export const shieldMat = (c, c2, mode) =>
  shader(
    `float fr=pow(1.-abs(dot(vN,vV)),2.2); vec3 p=normalize(vP); float a=atan(p.x,p.z), lat=asin(clamp(p.y,-1.,1.)); float pat=0., fill=0.;
  if(mode<.5){ float n=fbm(p*4.+vec3(0.,t*1.6,0.)); pat=smoothstep(.06,0.,abs(n-.52))*.9; }
  else if(mode<1.5){ vec2 q=vec2(a*3.82,lat*5.8+t*.25); vec2 s=vec2(1.,1.732); vec2 h1=mod(q,s)-s*.5, h2=mod(q-s*.5,s)-s*.5; vec2 g=dot(h1,h1)<dot(h2,h2)?h1:h2; vec2 id=q-g; float e=max(abs(g.x),dot(abs(g),normalize(s))); pat=smoothstep(.40,.49,e); fill=.28*step(.72,h31(vec3(floor(id*2.+.5),floor(t*5.))));}
  else if(mode<2.5){ vec2 q=vec2(a*3.5-t*.7,lat*4.2); q.x+=mod(floor(q.y),2.)*.5; vec2 g=fract(q)-vec2(.5,1.); float d=length(g*vec2(1.,.82)); pat=smoothstep(.12,0.,abs(d-.56))+smoothstep(.05,0.,abs(g.x))*step(d,.56)*.5; fill=step(d,.56)*.07; }
  else { pat=smoothstep(.06,0.,abs(fract(a*1.91+t*.12)-.5)-.0)*.5+smoothstep(.05,0.,abs(fract(lat*3.-t*.6)-.5))*.6; }
  float scan=smoothstep(.14,0.,abs(p.y-(fract(t*.55)*2.4-1.2)))*.45; float al=fr*.85+pat*(.28+fr*.7)+fill+scan*(fr+.25);
  gl_FragColor=vec4(mix(c,c2,clamp(pat+scan,0.,1.))*(1.+fr*.5),al*o);`,
    { c: col(c, 0.95), c2: col(c2, 1.15), mode },
    { side: THREE.FrontSide },
  );
// спиральный диск: порталы, яд, чёрная дыра
export const swirlMat = (c, c2, o = {}) =>
  shader(
    `vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); float s=a+r*tw-t*sp; float n=fbm(vec3(cos(s)*2.4,sin(s)*2.4,r*3.5-t*.6)); float n2=fbm(vec3(p*5.,t*.5));
  float band=smoothstep(.42,.72,n); float edge=smoothstep(1.,.78,r+(n2-.5)*.25); vec3 cl=mix(c,c2,band); float al=(base+band*.8)*edge*smoothstep(hole,hole+.18,r);
  gl_FragColor=vec4(cl,al*o);`,
    { c: col(c, 1), c2: col(c2, 1.4), tw: o.tw ?? 7, sp: o.sp ?? 3, base: o.base ?? 0.28, hole: o.hole ?? -0.2 },
    { add: o.add },
  );
