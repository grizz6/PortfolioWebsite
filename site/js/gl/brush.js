// The way from page to page, in brush and ink, flat over pictures of both pages. A ring is painted in one
// stroke around what you go through (the marble, or the hole in a letter), swells as it comes to the middle,
// a pattern of blades is laid in it, the blades open onto the next page, and the ring runs off the screen.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, lerp, smooth } from "../util.js";

const RING = 0.37, WET = 0.84;           // how large the ring is in the middle, and how far in the brush reaches, in shares of it
const NEARER = 0.34;                     // how much nearer the page you leave comes

const part = (a, b, u) => clamp((u - a) / (b - a));
const soon = (x) => 1 - Math.pow(1 - x, 3);

// Where everything is at u, which runs from 0 to 1. Places are from the middle of the screen, up is positive,
// and the short side of the screen is 1. `gate` is { x, y, r }, w and h are half the screen.
// Each part starts before the one before it has come to rest, so that something always moves and nothing jerks.
export function stroke(u, gate, w, h) {
  const come = smooth(part(0, 0.5, u)), out = Math.pow(part(0.14, 1, u), 2.2);
  const first = clamp(gate.r * 2.1, 0.09, RING), last = Math.hypot(w, h) / WET + 0.02;
  /* the page comes nearer around a place that keeps still, one that takes the gate to the middle, if it can without showing an edge */
  const still = (from, half) => clamp(from * (1 + 1 / NEARER), -half, half);
  return {
    x: gate.x * (1 - come), y: gate.y * (1 - come), r: lerp(lerp(first, RING, come), last, out),
    near: 1 + NEARER * Math.pow(u, 1.5), stillX: still(gate.x, w), stillY: still(gate.y, h),
    painted: smooth(part(0, 0.36, u)), laid: soon(part(0.05, 0.31, u)), turn: -0.9 * soon(part(0, 0.9, u)), open: 1.7 * Math.pow(part(0.29, 0.82, u), 1.5)
  };
}

export function brush() {
  const u = {
    uFrom: { value: null }, uTo: { value: null }, uKind: { value: 0 }, uNight: { value: 0 }, uHalf: { value: new THREE.Vector2() }, uPx: { value: 1 },
    uRing: { value: new THREE.Vector3() }, uPage: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector4() }
  };
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), size = new THREE.Vector2();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `precision highp float;
      uniform sampler2D uFrom,uTo; uniform float uKind,uNight,uPx; uniform vec2 uHalf; uniform vec3 uRing,uPage; uniform vec4 uAt; out vec4 col;   // uAt: painted, laid, turn, open
      const float TAU=6.2831853;
      float rnd(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y); }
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
        vec2 q=gl_FragCoord.xy*uPx-uHalf, v=(q-uRing.xy)/uRing.z, z; float R=uRing.z, r=length(v), d=0., open=-1.;
        if(r<1.){
          z=rot(uAt.z)*v;
          if(uAt.w<1.7) d=blades(z);
          if(uAt.w>0.) open=min(d-.05+uAt.w,1.-r);
          if(r<.8&&open*R>.07){ col=vec4(texture(uTo,q/(2.*uHalf)+.5).rgb,1.); return; }                                 // nothing but the next page
        }
        vec3 ink=mix(vec3(.102,.035,.047),vec3(.973,.945,.933),uNight), c=texture(uFrom,(uPage.xy+(q-uPage.xy)/uPage.z)/(2.*uHalf)+.5).rgb;
        if(r<1.){
          c=mix(c,mix(c*vec3(1.,.66,.64),vec3(.62,.09,.16),uNight),on((1.-r)*R)*uAt.x*.8);                               // a wash of red
          float dry=noise(vec2(z.x*5.+z.y*30.,z.y*4.-z.x*28.))*.6+noise(z*70.)*.4;
          c=mix(c,ink,on((d-(1.-uAt.y)*.35-.02)*R)*smoothstep(.12,.2,dry));
          if(open>-1.) c=mix(c,texture(uTo,q/(2.*uHalf)+.5).rgb*mix(.75,1.,smoothstep(0.,.07,open*R)),on(open*R));
        }
        if(r>.8&&r<1.2){                                                                     // the ring, from its wet start to its dry end
          float t=fract(.3-atan(v.y,v.x)/TAU), k=uAt.x*1.04;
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
    set(s, kind, night, from, to, { width, height }) {
      const m = Math.min(width, height);
      size.set(width, height).divideScalar(2 * m);
      u.uHalf.value.copy(size);
      u.uPx.value = 1 / m;
      u.uKind.value = kind;
      u.uNight.value = night ? 1 : 0;
      u.uFrom.value = from.texture;
      u.uTo.value = to.texture;
      u.uRing.value.set(s.x, s.y, s.r);
      u.uPage.value.set(s.stillX, s.stillY, s.near);
      u.uAt.value.set(s.painted, s.laid, s.turn, s.open);
    }
  };
}
