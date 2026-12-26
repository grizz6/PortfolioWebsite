// Snow: the ground, and the flakes that come down.
import * as THREE from "../vendor/three.module.min.js";
import { bumps, painted, sheet } from "./surface.js";
import { smooth } from "../util.js";

// how high it lies: almost level where things stand, and in drifts farther back
export const level = (x, z) => bumps(x * 0.11 + 3, z * 0.13 + 7) * 1.1 - 0.55 + smooth((-z - 12) / 24) * bumps(x * 0.05 + 11, z * 0.06) * 2.6;

const white = (more) => painted("#f4f1f1", { roughness: 0.95, paint: "float a=vn(p*vec3(.45,1.,.8)),b=vn(p*vec3(1.3,2.,2.1));c*=.97+a*.05;h=a*.16+b*.035+vn(p*28.)*.003;", ...more });
// the ground, 130 wide, from 37 behind the middle to 25 in front of it
export function field() {
  const g = sheet(140, 90, (u, v, out) => { out[0] = (u - 0.5) * 130; out[2] = v * 62 - 37; out[1] = level(out[0], out[2]); });
  const m = new THREE.Mesh(g, white());
  m.receiveShadow = true;
  return m;
}
// what has gathered at the foot of something that stands in it; it fades into the snow around it
export function heap(r, high) {
  const n = 40, rows = 12, g = sheet(n, rows, (u, v, out) => { const a = u * Math.PI * 2, s = v * r * (1 + 0.12 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 5)); out[0] = Math.sin(a) * s; out[2] = Math.cos(a) * s; out[1] = high * (1 - smooth(v)); }, true);
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: (n + 1) * (rows + 1) }, (_, i) => [1, 1, 1, 1 - smooth((Math.floor(i / (n + 1)) / rows - 0.25) / 0.7)]).flat(), 4));
  const m = new THREE.Mesh(g, white({ vertexColors: true, transparent: true, depthWrite: false }));
  m.receiveShadow = true;
  return m;
}

// n flakes in a box; each has its own size, speed and way of swaying. .tick(t) moves them.
export function flakes(n, [w, h, d], size) {
  const g = new THREE.BufferGeometry(), any = (k) => Float32Array.from({ length: n * k }, Math.random), uT = { value: 0 }, uHigh = { value: 1 }, view = new THREE.Vector4();
  g.setAttribute("position", new THREE.BufferAttribute(any(3), 3));
  g.setAttribute("own", new THREE.BufferAttribute(any(4), 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT, uHigh, uBox: { value: new THREE.Vector3(w, h, d) }, uSize: { value: size } },
    vertexShader: `attribute vec4 own; uniform float uT,uHigh,uSize; uniform vec3 uBox; varying float vSeen;
      void main(){
        float big=.4+.6*own.x;
        vec3 p=fract(position+vec3(.28,-.7,0.)*uT*(.5+big*.5)/uBox)*uBox-uBox*.5;
        vec3 far=abs(p)/(uBox*.5);                       // gone before they start again on the other side
        p+=.5*vec3(sin(uT*.5*big+own.y*6.3),sin(uT*.4*big+own.z*6.3),cos(uT*.45*big+own.w*6.3));
        vSeen=1.-smoothstep(.75,1.,max(far.x,max(far.y,far.z)));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=max(1.2,uSize*big*projectionMatrix[1][1]*uHigh*.5/-v.z);
      }`,
    fragmentShader: `varying float vSeen;
      void main(){ float a=max(1.-length(gl_PointCoord-.5)*2.,0.); gl_FragColor=vec4(1.,1.,1.,a*a*vSeen); }`
  }));
  m.onBeforeRender = (r) => { uHigh.value = r.getCurrentViewport(view).w; };
  m.frustumCulled = false;
  m.renderOrder = 3;
  m.tick = (t) => { uT.value = t; };
  return m;
}
