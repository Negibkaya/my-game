import * as THREE from 'three';

export function skyPlane(th) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      a: { value: new THREE.Color(th.sky[0]) },
      b: { value: new THREE.Color(th.sky[1]) },
      c: { value: new THREE.Color(th.sky[2]) },
      lava: { value: th.lava || 0 },
    },
    depthWrite: false,
    vertexShader:
      'varying vec2 p; varying float z; void main(){ p=position.xy; z=-(modelViewMatrix*vec4(position,1.)).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t,lava; uniform vec3 a,b,c; varying vec2 p; varying float z;
      float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);} float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float f(vec2 v){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(v);v=v*2.03+7.;w*=.5;}return s;}
      void main(){ vec2 v=p*.055+vec2(t*.05,t*.02); float q=f(v+f(v*1.3+t*.03)*1.6); float k=lava>.5? smoothstep(.62,.36,q):smoothstep(.25,.72,q);
        vec3 o=lava>.5? mix(a*.35,mix(b,c*1.3,smoothstep(.5,1.,k)),smoothstep(.0,.6,k)) : mix(a,mix(b,c,smoothstep(.45,1.,k)),smoothstep(0.,.75,k)); gl_FragColor=vec4(o,1.); #include <colorspace_fragment>
      }`.replace('gl_FragColor=vec4(o,1.); #include', 'o=mix(o,b,smoothstep(95.,190.,z)); gl_FragColor=vec4(o,1.);\n#include'),
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), m);
  o.rotation.x = -Math.PI / 2;
  o.position.y = -27;
  o.renderOrder = -5;
  o.userData.mat = m;
  return o;
}
