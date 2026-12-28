// The way from page to page, in brush and ink. The ball of the page you leave jumps to the middle and draws a
// stroke of ink behind it. There it is an eye: blades turn in it, a ring is painted around it, and the blades
// open onto the next page. The ball that lives there falls out of the middle, down to its own place. All of it
// is one flat drawing over pictures of both pages, so a frame costs the same on every page.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, glide, lerp, smooth } from "../util.js";
import { SHOWN } from "./screen.js";

const EYE = 0.29, WET = 0.9;             // how large the ball gets in the middle, and how far in the ring reaches, in shares of the ring
const NEARER = 0.2, SETTLING = 0.07;     // how much nearer the page you leave comes, and how much the next one is still to go back
const PUPIL = 0.052;                     // the ball that falls out of the eye, before it is on its way
const INKS = { black: [0.102, 0.035, 0.047], pale: [0.949, 0.788, 0.729], red: [0.69, 0.1, 0.18] };
export const SHUT = 0.42;                // until here the eye is shut, and can wait for the next page
export const TURNING = 2.8;              // how fast the blades turn there, for every 1 of u

const part = (a, b, u) => clamp((u - a) / (b - a));
const soon = (x) => 1 - Math.pow(1 - x, 3);
const grow = (a, b, k) => a * Math.pow(b / a, k);      // looks even, from however small to however large

// Where everything is at u, which runs from 0 to 1. Places are from the middle of the screen, up is positive,
// and the short side of the screen is 1. `a` is the ball you leave with and `b` the one that waits on the next
// page, both { x, y, r }, and `within` if it comes out of a letter; w and h are half the screen, and the picture goes on
// below it by `foot`. Each part starts before the one before it has come to
// rest, so that something always moves and nothing jerks.
export function stroke(u, a, b, w, h, foot = 0) {
  const k = glide(part(a.within ? 0.03 : 0, 0.38, u)), long = Math.hypot(a.x, a.y), last = Math.hypot(w, h + foot) / WET + 0.03;
  const bow = Math.min(0.11, long * 0.32), side = a.x > 0 ? -1 : 1, up = 4 * bow * k * (1 - k);          // it jumps in a bow, upwards
  const size = grow(a.r, EYE, glide(part(0, 0.41, u))) * (a.within ? soon(part(0, 0.1, u)) : 1) / WET, out = Math.pow(part(0.4, 0.93, u), 2.1);
  /* the ring begins where the stroke gets to it, so that both are one line */
  const q = clamp(1 - EYE / WET / (long || 1)), rise = 4 * bow * q * (1 - q), joinX = a.x * (1 - q) + (long ? a.y / long * side * rise : 0), joinY = a.y * (1 - q) + (long ? Math.abs(a.x) / long : 1) * rise;
  /* the other one falls out of the middle; sideways it has come to rest when it touches down. Into a letter it
     falls a little sooner, and sinks into it. */
  const s = part(0.55, b.within ? 0.93 : 1, u), g = glide(s), f = Math.pow(s, 1.55), hop = Math.max(0.09, b.y * 0.25 + 0.07);
  /* the ball does not stop dead when it sets off: for a moment it goes on the way it went */
  const on = u * Math.pow(1 - part(0, 0.2, u), 2), vx = on * (a.vx || 0), vy = on * (a.vy || 0);
  return {
    x: a.x * (1 - k) + (long ? a.y / long * side * up : 0) + vx, y: a.y * (1 - k) + (long ? Math.abs(a.x) / long * up : up) + vy, r: lerp(size, last, out),
    iris: smooth(part(0.17, 0.4, u)), painted: smooth(part(0.2, 0.44, u)), laid: soon(part(0.19, 0.46, u)), turn: 1.9 * soon(part(0.12, 0.96, u)),
    open: 1.7 * Math.pow(part(SHUT, 0.82, u), 1.45), bow, tail: long > 0.32 ? k : 0, start: long > 0.32 ? Math.atan2(joinY, joinX) : 1.75,
    near: 1 + NEARER * Math.pow(part(0, 0.9, u), 1.4), still: a, settling: 1 + SETTLING * Math.pow(1 - part(SHUT, 1, u), 3),
    ball: { x: b.x * g, y: b.y * f + 4 * hop * f * (1 - f), r: grow(PUPIL * soon(part(SHUT, 0.56, u)) + 0.0001, b.r, glide(s)) * (b.within ? 1 - smooth(part(0.92, 1, u)) : 1) }
  };
}

export function brush() {
  const u = {
    uFrom: { value: null }, uTo: { value: null }, uOld: { value: null }, uNew: { value: null }, uHalf: { value: new THREE.Vector2() }, uMid: { value: new THREE.Vector2() }, uSheet: { value: new THREE.Vector2() }, uPx: { value: 1 }, uKind: { value: 0 }, uInk: { value: new THREE.Vector3() },
    uPage: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector4() }, uGone: { value: new THREE.Vector4() }, uTail: { value: new THREE.Vector4() }, uThin: { value: new THREE.Vector2() }, uBall: { value: new THREE.Vector3() }
  };
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `precision highp float;
      uniform sampler2D uFrom,uTo,uOld,uNew;                           // both pages, and their balls
      uniform vec2 uHalf,uMid,uSheet; uniform float uPx,uKind;                // half the picture, and where in it the middle of the screen is, from 0 to 1
      uniform vec3 uInk;
      uniform vec4 uPage;                                              // still x and y, near and settling of stroke()
      uniform vec4 uEye,uGone,uTail;                                   // x, y, r and iris; painted, laid, turn and open; where the ball set off, bow and tail
      uniform vec2 uThin;                                              // how wide the stroke is at first, and where the ring begins
      uniform vec3 uBall;                                              // the ball that falls
      out vec4 col;
      const float TAU=6.2831853, WET=${WET.toFixed(2)};
      float rnd(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y); }
      mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
      float on(float d){ return clamp(d/uPx+.5,0.,1.); }               // d is how far inside something is

      /* the four patterns, one for each page; how far inside a blade z is, in shares of the eye */
      float pin(float r,float a,float n,float turn,float wide){ return (wide-abs(fract((a+turn*r)*n/TAU)-.5))*r*TAU/n; }
      float blades(vec2 z){
        float r=length(z),a=atan(z.y,z.x),d;
        if(uKind<.5){ d=min(pin(r,a,3.,2.7,.4*pow(max(0.,1.-r/.94),.55)),.94-r); d=max(d,.25-r); return min(d,r-.09); }
        if(uKind<1.5){ d=min(pin(r,a,4.,0.,.46*(1.-r/.9)),.9-r); d=max(d,min(pin(r,a+.785,4.,1.9,.2*(1.-r/.72)),.72-r)); d=max(d,.03-abs(r-.6)); return min(d,r-.1); }
        if(uKind<2.5){ d=-min(pin(r,a,5.,1.5,.4*sin(3.1416*clamp((r-.16)/.72,0.,1.))),min(r-.16,.88-r)); return min(d,.95-r); }
        d=-9.; for(int i=0;i<3;i++){ vec2 y=rot(1.0472*float(i)+.35*r)*z; d=max(d,.17*(1.-pow(abs(y.x)/.92,1.6))-abs(y.y+.13*sin(y.x*3.4))); }
        return min(max(d,.2-r),r-.075);
      }
      /* how much ink the hairs of the brush leave; "dry" runs from 0 to 1 */
      float hairs(vec2 along,vec2 fine,float dry){ return smoothstep(.1+.38*dry,.2+.38*dry,noise(along)*.65+noise(fine)*.35+.06); }
      vec3 next(vec2 q){ return texture(uTo,q/uPage.w/(2.*uHalf)+uMid).rgb; }

      void main(){
        vec2 q=gl_FragCoord.xy*uPx-2.*uHalf*uMid, v=(q-uEye.xy)/uEye.z; float R=uEye.z, r=length(v), m=min(r/WET,1.), open=-1., d=0.; vec2 z=vec2(0.); vec3 c;
        if(r<.8&&uGone.w>=1.69) open=1.;                                                                      // wide open
        else if(r<1.&&(uEye.w>0.||uGone.w>0.)){                                                               // where the blades are, and how far open
          z=rot(uGone.z)*v/WET; z*=mix(1.,asin(m)/1.5708/max(m,.001),(1.-smoothstep(0.,.5,uGone.w))*.8);
          if(uGone.w<1.69) d=blades(z);
          if(uGone.w>0.) open=min(d-.05+uGone.w,1.-r);
        }
        if(open*R>=.07) c=next(q);                                                                            // nothing but the next page
        else{
          vec4 a=vec4(0.);
          if(r<1.){                                                                                           // the ball
            a=texture(uOld,v/WET*${(SHOWN / 2).toFixed(3)}+.5);
            float k=uEye.w*on((uEye.w*1.15-m)*R);
            if(k>0.){                                                                                         // its iris: red, with the blades in ink, and the light of the ball on it
              float light=.66+.42*dot(vec3(v/WET,sqrt(max(0.,1.-m*m))),vec3(-.47,.57,.67)), blade=on((d-(1.-uGone.y)*.45)*R);
              vec3 i=mix(vec3(.84,.115,.19),vec3(.47,.03,.09),smoothstep(.1,1.,m));
              if(blade>0.) i=mix(i,vec3(.085,.026,.036),blade*smoothstep(.1,.18,noise(vec2(z.x*5.+z.y*30.,z.y*4.-z.x*28.))*.6+noise(z*70.)*.4));
              vec2 g=rot(-.5)*(v/WET-vec2(-.36,.4)); vec3 body=texture(uOld,vec2(.5,.36)).rgb;                 // a pale ball has no light that stands out from it, so it gets one
              float glint=mix(smoothstep(.5,1.,min(a.r,min(a.g,a.b))),smoothstep(.02,-.02,max(abs(g.x),abs(g.y)*1.5)-.11),smoothstep(.2,.4,min(body.r,min(body.g,body.b))));
              float solid=on((WET-r)*R); glint*=1.-smoothstep(0.,.8,uGone.w);
              a=mix(a,vec4((i*mix(1.,light,.85)+glint*.8)*solid,solid),k);
            }
          }
          c=vec3(0.);
          if(a.a<1.){                                                                                         // the page you leave, where the ball does not hide it
            c=texture(uFrom,(uPage.xy+(q-uPage.xy)/uPage.z)/(2.*uSheet)+uMid).rgb;
            if(uTail.w>0.){                                                                                   // the stroke the ball leaves behind
              float L=length(uTail.xy); vec2 e=-uTail.xy/L, n=e.x>0.?vec2(-e.y,e.x):vec2(e.y,-e.x), m=q-uTail.xy; float s=dot(m,e)/L;
              if(s>-.04&&s<uTail.w){
                float bend=4.*uTail.z*(1.-2.*s)/L, y=(dot(m,n)-4.*uTail.z*s*(1.-s))/sqrt(1.+bend*bend), x=s*L;
                float wide=mix(uThin.x,.036,smoothstep(0.,.8,s))*(.85+.3*noise(vec2(x*9.,2.))), tip=smoothstep(-.01,.02,s);
                if(abs(y)<wide) c=mix(c,uInk,on(wide-abs(y))*tip*hairs(vec2(x*6.,y*150.),vec2(x*17.,y*330.),.15+.85*s*s));
              }
            }
          }
          c=c*(1.-a.a)+a.rgb;
          if(r<1.&&open*R>-uPx) c=mix(c,next(q)*mix(.7,1.,smoothstep(0.,.07,open*R)),on(open*R));
        }
        if(r>.8&&r<1.2&&uGone.x>0.){                                                                          // the ring, from its wet start to its dry end
          float t=fract((uThin.y-atan(v.y,v.x))/TAU), k=uGone.x*1.04, w=(.1+.05*noise(vec2(t*5.,1.)))*(1.-.45*t)+.012*noise(vec2(t*60.,3.)); w*=sqrt(clamp(t/.022,0.,1.));
          float ink=on((w-abs(r-1.))*R)*step(t,k);
          if(ink>0.) c=mix(c,uInk,ink*hairs(vec2(t*9.,r*46.),vec2(t*24.,r*110.),t*t)*smoothstep(0.,.02,k-t));
        }
        vec2 b=(q-uBall.xy)/uBall.z;
        if(dot(b,b)<1.4){ vec4 a=texture(uNew,b*${(SHOWN / 2).toFixed(3)}+.5); c=c*(1.-a.a)+a.rgb; }
        col=vec4(c,1.);
      }`
  }));
  sheet.frustumCulled = false;
  scene.add(sheet);

  return {
    scene, cam,
    // `from` and `to` are pictures of the pages and `old` and `fresh` of their balls, all textures
    look(from, to, old, fresh) { u.uFrom.value = from; u.uTo.value = to; u.uOld.value = old; u.uNew.value = fresh; },
    // `s` is what stroke() says, `kind` picks the pattern, `turn` is how far the blades have turned on top of
    // that, and `ink` is one of INKS: black, or another where a page is as black as that;
    // `sheet` is half the size of the picture of the page you leave.
    set(s, { kind, ink, dir, turn, sheet }, w, h, px, foot = 0) {
      u.uHalf.value.set(w, h + foot / 2);
      u.uMid.value.set(0.5, (h + foot) / (2 * h + foot));
      u.uSheet.value.set(...sheet);
      u.uPx.value = px;
      u.uKind.value = kind;
      u.uInk.value.set(...INKS[ink]);
      u.uPage.value.set(s.still.x, s.still.y, s.near, s.settling);
      u.uEye.value.set(s.x, s.y, s.r, s.iris);
      u.uGone.value.set(s.painted, s.laid, -dir * (s.turn + turn), s.open);
      u.uTail.value.set(s.still.x, s.still.y, s.bow, s.tail);
      u.uThin.value.set(s.still.r * 0.8, s.start);
      u.uBall.value.set(s.ball.x, s.ball.y, s.ball.r);
    }
  };
}
