// The weather: one wind for everything that moves in it, the loose snow it drives over the ground, and breath in the cold.
// All of it depends on nothing but the time.
import * as THREE from "../vendor/three.module.min.js";
import { hash } from "../util.js";

/* The wind is a sum of slow waves that never meet in the same way twice, squared, so that gusts stand out from the calm.
   A squared sum of waves is a sum of waves too: that is why it is known how far the wind has carried something. */
const WAVES = [[0.4, 0, 0], [0.27, 0.83, 4.1], [0.2, 0.52, 2.2], [0.13, 1.37, 0.6]];      // how strong, how fast, where it starts
const GUSTS = WAVES.flatMap(([a, w, p], i) => WAVES.slice(i).flatMap(([b, v, q], j) => [[a * b * (j ? 1 : 0.5), w - v, p - q], [a * b * (j ? 1 : 0.5), w + v, p + q]]));
const run = (t) => GUSTS.reduce((s, [a, w, p]) => s + (w ? a / w * Math.sin(w * t + p) : a * Math.cos(p) * t), 0), START = run(0);
// how strong it is, from 0 to 1. It blows to the right
export const wind = (t) => GUSTS.reduce((s, [a, w, p]) => s + a * Math.cos(w * t + p), 0);
// how far it has carried things since 0, for a wind of 1 metre a second at its strongest
export const blown = (t) => run(t) - START;

/* soft noise on a small sheet that goes on at its edges: cheap to look at again and again */
let sheet = null;
function haze() {
  if (sheet) return sheet;
  const n = 128, sum = new Float32Array(n * n), soft = (u) => u * u * (3 - 2 * u);
  for (let m = 4, a = 0.5; m <= 64; m *= 2, a /= 2) {
    const dots = Float32Array.from({ length: m * m }, (_, i) => hash(i, m)), at = (x, y) => dots[(y % m) * m + x % m];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i / n * m, y = j / n * m, l = Math.floor(x), o = Math.floor(y), u = soft(x - l), v = soft(y - o);
      sum[j * n + i] += a * ((at(l, o) * (1 - u) + at(l + 1, o) * u) * (1 - v) + (at(l, o + 1) * (1 - u) + at(l + 1, o + 1) * u) * v);
    }
  }
  sheet = new THREE.DataTexture(Uint8Array.from(sum, (s) => 255 * Math.max(0, Math.min(1, (s - 0.48) * 1.7 + 0.5))), n, n, THREE.RedFormat);
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
  sheet.magFilter = THREE.LinearFilter;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.generateMipmaps = sheet.needsUpdate = true;
  return sheet;
}

// Thin sheets of loose snow that run over the ground through everyone's feet when it blows. `shape` is that of the ground:
// field() in js/gl/snow.js puts it there, some centimetres above the snow that lies.
export function spindrift(shape) {
  const u = { uHaze: { value: haze() }, uT: { value: 0 }, uGone: { value: 0 }, uWind: { value: 0 }, uFine: { value: 1 }, uFar: { value: 20 } };
  const m = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `uniform float uT; varying vec3 vAt; varying float vFar;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        w.y+=.13+.05*sin(w.x*.9-uT*.7+w.z*2.1);
        vAt=w.xyz;
        vec4 v=viewMatrix*w;
        vFar=-v.z;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `uniform sampler2D uHaze; uniform float uGone,uWind,uFine,uFar; varying vec3 vAt; varying float vFar;
      void main(){
        vec2 p=vAt.xz*uFine;
        float go=uGone*uFine;
        p.y+=.3*sin((p.x-go)*.5+p.y*.4)+.14*sin((p.x-go*1.4)*1.1-p.y);      // they wind a little
        float some=texture2D(uHaze,vec2((p.x-go*1.5)*.035+.6,p.y*.075+.2)).r;            // here and there
        float wide=texture2D(uHaze,vec2((p.x-go*2.3)*.055,p.y*.26)).r,thin=texture2D(uHaze,vec2((p.x-go*3.)*.12+.37,p.y*.65)).r;
        float grain=texture2D(uHaze,vec2((p.x-go*3.6)*.42,p.y*1.5)).r;
        float a=smoothstep(.3,.8,some+uWind*.12)*smoothstep(.25,.95,wide)*smoothstep(.22,.95,thin*.7+grain*.45)*smoothstep(.02,.6,uWind);
        gl_FragColor=vec4(mix(vec3(.95,.905,.895),vec3(1.,.988,.98),smoothstep(.05,.35,a)),min(a*1.05,.75)*(1.-smoothstep(1.,1.8,vFar/uFar)));
      }`
  }));
  m.renderOrder = 2;
  // `far` is how far away the camera is: from farther away they are larger
  m.fit = (far) => { u.uFar.value = far; u.uFine.value = Math.sqrt(17 / far); };
  m.tick = (t) => {
    u.uT.value = t;
    u.uGone.value = blown(t) + t * 0.05;
    u.uWind.value = wind(t);
    m.visible = u.uWind.value > 0.03;
  };
  return m;
}

// The breath of n people in the cold: each breathes out a few soft clouds, which slow down, grow, go with the wind and
// fade. A cloud keeps the place of the mouth it came from.
const PUFFS = 6, LIFE = 2.7;
export function breath(n) {
  const many = n * PUFFS, g = new THREE.InstancedBufferGeometry(), place = new Float32Array(many * 4), look = new Float32Array(many * 3), from = new Float32Array(many * 7), born = new Float64Array(many).fill(NaN);
  const at = new THREE.InstancedBufferAttribute(place, 4), how = new THREE.InstancedBufferAttribute(look, 3);
  at.setUsage(THREE.DynamicDrawUsage);
  how.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute("at", at);
  g.setAttribute("how", how);
  g.instanceCount = many;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uHaze: { value: haze() } },
    vertexShader: `attribute vec4 at; attribute vec3 how; varying vec2 vQ; varying vec3 vHow;
      void main(){
        vQ=position.xy; vHow=how;
        vec4 v=viewMatrix*vec4(at.xyz,1.);
        v.xy+=position.xy*at.w;
        gl_Position=how.x>0.?projectionMatrix*v:vec4(0.,0.,2.,1.);
      }`,
    fragmentShader: `uniform sampler2D uHaze; varying vec2 vQ; varying vec3 vHow;
      void main(){
        float n=texture2D(uHaze,vQ*.13+vHow.yy*vec2(1.,3.7)+vec2(0.,-vHow.z*.05)).r,d=length(vQ)+(n-.5)*.9;
        float a=(1.-smoothstep(.1,1.,d))*(1.-smoothstep(.8,1.,length(vQ)));
        float shade=smoothstep(-.5,.9,dot(vQ,vec2(.6,-.7))+(.5-n)*1.4);
        gl_FragColor=vec4(mix(vec3(1.,.99,.985),vec3(.71,.62,.615),shade*.8),a*vHow.x);
      }`
  }));
  m.frustumCulled = false;
  m.renderOrder = 3;
  const mouth = new Float32Array(n * 7);       // where each mouth is now, where it points, and the size of who it belongs to
  // `where` is the mouth and `front` where it points, both in the world; `size` is that of the person, 0 for no breath
  m.put = (i, where, front, size = 1) => { where.toArray(mouth, i * 7); front.toArray(mouth, i * 7 + 3); mouth[i * 7 + 6] = size; };
  m.tick = (t) => {
    const all = blown(t);
    for (let i = 0; i < n; i++) {
      const size = mouth[i * 7 + 6], every = 3.7 + hash(i, 3) * 1.3;
      for (let j = 0; j < PUFFS; j++) {
        const o = i * PUFFS + j, since = t + hash(i, 5) * 9 - j * 0.17, nth = Math.floor(since / every), age = since - nth * every, q = o * 7;
        // a new cloud, or the clock has jumped, or the person is somewhere else
        if (born[o] !== nth || Math.abs(from[q] - mouth[i * 7]) + Math.abs(from[q + 1] - mouth[i * 7 + 1]) > size * 0.5) { born[o] = nth; for (let k = 0; k < 7; k++) from[q + k] = mouth[i * 7 + k]; }
        const gone = age / LIFE, alive = size > 0.05 && gone < 1 ? 1 : 0;
        look[o * 3] = alive * Math.min(1, 0.15 + age / 0.6) * (1 - gone) ** 1.8 * (0.58 - j * 0.045) * (1 - 0.65 * Math.max(0, from[q + 5]));       // less from those who face you: it would hide the face
        if (!alive) continue;
        const go = 0.03 + 0.34 * (1 - Math.exp(-age * 2.4)) + age * 0.04, by = (all - blown(t - age)) * 0.9 * (1 - Math.exp(-age * 1.6)), way = hash(nth, o) - 0.5;
        place[o * 4] = from[q] + (from[q + 3] * go + by + way * age * 0.05) * size;
        place[o * 4 + 1] = from[q + 1] + (from[q + 4] * go * 0.4 + age * (0.07 + way * 0.05)) * size;
        place[o * 4 + 2] = from[q + 2] + from[q + 5] * go * size;
        place[o * 4 + 3] = (0.045 + 0.27 * (1 - Math.exp(-age * 0.95))) * size;
        look[o * 3 + 1] = hash(nth, o + 0.5);
        look[o * 3 + 2] = age;
      }
    }
    at.needsUpdate = how.needsUpdate = true;
  };
  return m;
}
