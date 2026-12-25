// The way from page to page, in brush and ink, flat over pictures of both pages. It begins as the dot you go
// through: the dot swells where it is, a ring is painted around it, a pattern of blades shows in it, and the
// blades open onto a tunnel of painted rings. You fall through that to the next page, which waits at its end.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, lerp, smooth } from "../util.js";

const LONG = 3.6;                        // how long the tunnel is; its walls are one unit from its middle
const FALL = 4.2;                        // how much faster you fall at first, from far away, than at the end
const SMALL = 0.06;                      // a dot smaller than this swells faster at first, so that all of them take the same time
const WET = 0.84;                        // how far in the brush reaches, in shares of a ring
const NEARER = 0.9;                      // how much nearer the page you leave comes

const part = (a, b, u) => clamp((u - a) / (b - a));
const soon = (x) => 1 - Math.pow(1 - x, 3);

// Where everything is at u, which runs from 0 to 1. Places are from the middle of the screen, up is positive,
// and the short side of the screen is 1. `gate` is { x, y, r }, w and h are half the screen.
// `far` is how far away the mouth of the tunnel is, below 0 once you are inside; something at a distance d looks
// 1 / d large. Each part starts before the one before it has come to rest, so that nothing jerks.
export function stroke(u, gate, w, h) {
  const dot = 1 / clamp(gate.r, 0.008, 0.3), first = Math.min(dot, 1 / SMALL), last = LONG - 1 / (Math.hypot(w, h) / WET + 0.02);
  const far = (first + last) * (Math.exp(FALL * (1 - u)) - 1) / (Math.exp(FALL) - 1) - last + (dot - first) * Math.exp(-u * 26), end = 1 / (far + LONG);
  /* the page comes nearer around a place that keeps still, one that takes the gate to the middle, if it can without showing an edge */
  const near = 1 + NEARER * Math.pow(u, 1.5), hold = (from, half) => clamp(from * (1 + 1 / NEARER), -half, half);
  const stillX = hold(gate.x, w), stillY = hold(gate.y, h), come = smooth(part(0.17, 0.5, u)), big = Math.min(1, 2 * end);     // it stays on the dot until it is large
  return {
    x: (stillX + (gate.x - stillX) * near) * (1 - come), y: (stillY + (gate.y - stillY) * near) * (1 - come),
    far, end, size: big * (2 - big),     // the next page is small at the end of the tunnel, and always fills it
    near, stillX, stillY,
    painted: smooth(part(0, 0.24, u)), laid: smooth(part(0.06, 0.27, u)), turn: -1.1 * soon(part(0, 0.95, u)), open: 1.7 * Math.pow(part(0.2, 0.46, u), 1.4)
  };
}

export function brush() {
  const u = {
    uFrom: { value: null }, uTo: { value: null }, uKind: { value: 0 }, uHalf: { value: new THREE.Vector2() }, uPx: { value: 1 }, uDot: { value: new THREE.Color() }, uInk: { value: new THREE.Color() },
    uAt: { value: new THREE.Vector2() }, uDeep: { value: new THREE.Vector3() }, uPage: { value: new THREE.Vector3() }, uGone: { value: new THREE.Vector4() }
  };
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), size = new THREE.Vector2();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `precision highp float;
      uniform sampler2D uFrom,uTo; uniform float uKind,uPx; uniform vec2 uHalf,uAt; uniform vec3 uDot,uInk,uPage;
      uniform vec3 uDeep;                                              // far, end and size of stroke()
      uniform vec4 uGone;                                              // painted, laid, turn and open
      out vec4 col;
      const float TAU=6.2831853;
      float rnd(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y); }
      float loop(float x,float y,float n){                              // the same, but it comes round again after n
        vec2 v=vec2(x*n,y),i=floor(v),f=fract(v); f=f*f*(3.-2.*f); float a=mod(i.x,n),b=mod(i.x+1.,n);
        return mix(mix(rnd(vec2(a,i.y)),rnd(vec2(b,i.y)),f.x),mix(rnd(vec2(a,i.y+1.)),rnd(vec2(b,i.y+1.)),f.x),f.y);
      }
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
      /* a ring, from its wet start to its dry end: how much ink lies at v, for a ring that looks "size" large and is painted as far as k */
      float ring(vec2 v,float size,float k){
        float r=length(v); if(r<.8||r>1.2) return 0.;
        float t=fract(.3-atan(v.y,v.x)/TAU);
        float w=(.1+.05*noise(vec2(t*5.,1.)))*(1.-.45*t)+.012*noise(vec2(t*60.,3.)), hair=noise(vec2(t*9.,r*46.))*.65+noise(vec2(t*24.,r*110.))*.35;
        return on((w-abs(r-1.))*size)*step(t,k)*smoothstep(.1+.38*t*t,.2+.38*t*t,hair+.06)*smoothstep(0.,.02,k-t);
      }
      vec3 page(vec2 v){ return texture(uTo,v/uDeep.z/(2.*uHalf)+.5).rgb; }
      /* the wall of the tunnel, s deep; "fine" is 0 where it is too far away to see its hairs */
      vec3 wall(vec2 v,float p,float s){
        float x=atan(v.y,v.x)/TAU+.5+s*.07-uGone.z*.12, fine=1.-smoothstep(.02,.09,uPx/(p*p));
        float n=floor(s+.5), near=abs(s-n), run=fine>0.?loop(x,s*1.1,30.)*.6+loop(x,s*2.6+9.,84.)*.4:.5;
        vec3 c=mix(vec3(.2,.02,.055),vec3(.62,.07,.14),mix(.5,smoothstep(.25,.8,run),fine));
        c=mix(c,vec3(.95,.62,.55),fine*smoothstep(.74,.82,run)*.35);                             // a few pale hairs run along it
        if(n>.5&&near<.28){                                                                      // a ring at every full unit, each begun somewhere else
          float t=fract(x+rnd(vec2(n,4.))), w=(.235+.035*sin(TAU*x*3.+n*2.3))*(1.-.4*t), hair=fine>0.?loop(x,s*13.,20.)*.65+loop(x,s*30.,52.)*.35:.5;
          c=mix(c,vec3(.085,.02,.035),smoothstep(0.,.035+(1.-fine)*.1,w-near)*mix(.9,smoothstep(.1+.4*t*t,.24+.4*t*t,hair+.05),fine));
        }
        return c*mix(.5,1.15,smoothstep(-.2,${LONG.toFixed(1)},s));                                             // light comes in from its end
      }
      void main(){
        vec2 q=gl_FragCoord.xy*uPx-uHalf, v=q-uAt, z; float p=length(v), far=uDeep.x, end=uDeep.y, r=p*far, d=0., open=-1.;
        if(uGone.w>=1.7&&p<end*.8&&end-p>.07){ col=vec4(page(v),1.); return; }                                     // nothing but the next page
        vec3 c=uInk;
        if(r<1.){
          z=rot(uGone.z)*v*far;
          if(uGone.w<1.7) d=blades(z);
          if(uGone.w>0.) open=min(d-.05+uGone.w,1.-r);
          float k=max(far,.01);
          c=vec3(.66,.075,.15);                                                                // red, under the pattern
          if(open<.3){
            float dry=noise(vec2(z.x*5.+z.y*30.,z.y*4.-z.x*28.))*.6+noise(z*70.)*.4;
            c=mix(c,mix(uDot,uInk,smoothstep(0.,.5,uGone.y)),on((d+(1.-uGone.y)*1.3-.02)/k)*mix(1.,smoothstep(.12,.2,dry),smoothstep(.6,1.,uGone.y)));
          }
          if(open>-1.){
            vec3 b=p<end?page(v)*mix(.72,1.,smoothstep(0.,.07,end-p)):wall(v,p,1./p-far);
            b=mix(b,uInk,ring(v/end,end,1.04));
            c=mix(c,b,on(open/k));
          }
        }
        if(r>=1.||(1.-r)<uPx*far) c=mix(texture(uFrom,(uPage.xy+(q-uPage.xy)/uPage.z)/(2.*uHalf)+.5).rgb,c,on((1.-r)/far));
        if(far>0.) c=mix(c,uInk,ring(v*far,1./far,uGone.x*1.04));
        col=vec4(c,1.);
      }`
  }));
  sheet.frustumCulled = false;
  scene.add(sheet);

  return {
    scene, cam,
    // from and to are pictures of the pages, `s` is what stroke() says, `kind` picks the pattern, `dot` is the
    // colour of the dot, and at night the ink is cream, for a page that is as black as the ink
    set(s, kind, dot, night, from, to, { width, height }) {
      const m = Math.min(width, height);
      size.set(width, height).divideScalar(2 * m);
      u.uHalf.value.copy(size);
      u.uPx.value = 1 / m;
      u.uKind.value = kind;
      dot.getRGB(u.uDot.value, THREE.SRGBColorSpace);          // the pictures hold finished colours, so this must be one too
      u.uInk.value.setRGB(...(night ? [0.973, 0.945, 0.933] : [0.102, 0.035, 0.047]), THREE.LinearSRGBColorSpace);
      u.uFrom.value = from.texture;
      u.uTo.value = to.texture;
      u.uAt.value.set(s.x, s.y);
      u.uDeep.value.set(s.far, s.end, s.size);
      u.uPage.value.set(s.stillX, s.stillY, s.near);
      u.uGone.value.set(s.painted, s.laid, s.turn, s.open);
    }
  };
}
