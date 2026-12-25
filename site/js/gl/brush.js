// The way from page to page, in brush and ink, flat over pictures of both pages. A ring is painted in one
// stroke around what you go through (the marble, or the hole in a letter), swells as it comes to the middle,
// a pattern of blades is laid in it, the blades open onto the next page, and the ring runs off the screen.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, lerp } from "../util.js";

const PAINTED = 0.36;                    // the share of the way in which the ring is painted
const RING = 0.37, WET = 0.84;           // how large it is then, and how far in the brush reaches, in shares of it
const NEARER = 0.34;                     // how much nearer the page you leave comes

const part = (a, b, u) => clamp((u - a) / (b - a));
const swing = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2);

// Where everything is at u, which runs from 0 to 1. Places are from the middle of the screen, up is positive,
// and the short side of the screen is 1. `gate` is { x, y, r }, w and h are half the screen.
export function stroke(u, gate, w, h) {
  const come = swing(part(0, PAINTED, u)), out = Math.pow(part(PAINTED - 0.03, 1, u), 1.75), near = 1 + NEARER * Math.pow(u, 1.5);
  const first = clamp(gate.r * 2.1, 0.09, RING), last = Math.hypot(w, h) / WET + 0.02;
  const x = gate.x * (1 - come), y = gate.y * (1 - come);
  /* the page comes nearer and brings the gate along, as far as its edges stay out of sight */
  const drift = (to, from, half) => clamp(to, half - (half - from) * near, (half + from) * near - half);
  return { x, y, near, r: lerp(lerp(first, RING, come), last, out), pageX: drift(x, gate.x, w), pageY: drift(y, gate.y, h) };
}

export function brush() {
  const u = {
    uFrom: { value: null }, uTo: { value: null }, uU: { value: 0 }, uKind: { value: 0 }, uNight: { value: 0 }, uHalf: { value: new THREE.Vector2() }, uPx: { value: 1 },
    uRing: { value: new THREE.Vector3() }, uGate: { value: new THREE.Vector2() }, uPage: { value: new THREE.Vector3() }
  };
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), size = new THREE.Vector2();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `precision highp float;
      uniform sampler2D uFrom,uTo; uniform float uU,uKind,uNight,uPx; uniform vec2 uHalf,uGate; uniform vec3 uRing,uPage; out vec4 col;
      const float TAU=6.2831853;
      float rnd(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y); }
      float part(float a,float b){ return clamp((uU-a)/(b-a),0.,1.); }
      float soon(float x){ return 1.-pow(1.-x,3.); }
      mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
      float on(float d){ return clamp(d/uPx+.5,0.,1.); }               // d is how far inside something is

      /* the four patterns, one for each page; how far inside a blade z is, in shares of the ring */
      float pin(float r,float a,float n,float turn,float wide){ return (wide-abs(fract((a+turn*r)*n/TAU)-.5))*r*TAU/n; }
      float blades(vec2 z){
        float r=length(z),a=atan(z.y,z.x),d;
        if(uKind<.5){ d=min(pin(r,a,3.,2.7,.4*pow(max(0.,1.-r/.94),.55)),.94-r); d=max(d,.25-r); return min(d,r-.09); }
        if(uKind<1.5){ d=min(pin(r,a,4.,0.,.46*(1.-r/.9)),.9-r); d=max(d,min(pin(r,a+.785,4.,1.9,.2*(1.-r/.72)),.72-r)); d=max(d,.03-abs(r-.6)); return min(d,r-.1); }
        if(uKind<2.5){ d=-min(pin(r,a,5.,1.5,.4*sin(3.1416*clamp((r-.16)/.72,0.,1.))),min(r-.16,.88-r)); return min(d,.95-r); }
        d=-9.; for(int i=0;i<3;i++){ vec2 y=rot(1.0472*float(i)+.35*r)*z; d=max(d,.17*(1.-pow(abs(y.x)/.92,1.6))-abs(y.y+.13*sin(y.x*3.4))); }
        return min(max(d,.2-r),r-.075);
      }
      void main(){
        vec3 ink=mix(vec3(.102,.035,.047),vec3(.973,.945,.933),uNight);
        vec2 q=gl_FragCoord.xy*uPx-uHalf, v=(q-uRing.xy)/uRing.z; float R=uRing.z, r=length(v);
        vec3 from=texture(uFrom,(uGate+(q-uPage.xy)/uPage.z)/(2.*uHalf)+.5).rgb, to=texture(uTo,q/(2.*uHalf)+.5).rgb, c=from;
        if(r<1.){
          c=mix(c,mix(c*vec3(1.,.66,.64),vec3(.62,.09,.16),uNight),on((1.-r)*R)*smoothstep(.05,.3,uU)*.8);                 // a wash of red
          vec2 z=rot(-.9*soon(part(0.,.9)))*v; float d=blades(z), wide=pow(part(.35,.86),1.4)*1.7;
          float dry=noise(vec2(z.x*5.+z.y*30.,z.y*4.-z.x*28.))*.6+noise(z*70.)*.4;
          c=mix(c,ink,on((d-(1.-soon(part(.08,.36)))*.35-.02)*R)*smoothstep(.12,.2,dry));
          float open=d-.05+wide;
          if(wide>0.) c=mix(c,to*mix(.75,1.,smoothstep(0.,.07,open*R)),on(min(open,1.-r)*R));
        }
        if(r>.8&&r<1.2){                                                                     // the ring, from its wet start to its dry end
          float t=fract(.3-atan(v.y,v.x)/TAU), done=part(0.,${PAINTED}), k=(done<.5?4.*done*done*done:1.-pow(2.-2.*done,3.)*.5)*1.04;
          float w=(.1+.05*noise(vec2(t*5.,1.)))*(1.-.45*t)+.012*noise(vec2(t*60.,3.)), hair=noise(vec2(t*9.,r*46.))*.65+noise(vec2(t*24.,r*110.))*.35;
          c=mix(c,ink,on((w-abs(r-1.))*R)*step(t,k)*smoothstep(.1+.38*t*t,.2+.38*t*t,hair+.06)*smoothstep(0.,.02,k-t));
        }
        col=vec4(c,1.);
      }`
  }));
  sheet.frustumCulled = false;
  scene.add(sheet);

  return {
    scene, cam,
    // from and to are pictures of the pages, `s` what stroke() says, kind picks the pattern,
    // and at night the ink is cream, for a page that is as black as the ink
    set(at, s, kind, night, from, to, { width, height }) {
      const m = Math.min(width, height);
      size.set(width, height).divideScalar(2 * m);
      u.uHalf.value.copy(size);
      u.uPx.value = 1 / m;
      u.uU.value = at;
      u.uKind.value = kind;
      u.uNight.value = night ? 1 : 0;
      u.uFrom.value = from.texture;
      u.uTo.value = to.texture;
      u.uRing.value.set(s.x, s.y, s.r);
      u.uGate.value.set(s.gateX, s.gateY);
      u.uPage.value.set(s.pageX, s.pageY, s.near);
    }
  };
}
