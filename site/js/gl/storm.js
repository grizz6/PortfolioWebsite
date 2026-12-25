// The way from one page to the next: a storm of ribbons, the ones the marble is wound with. You fall through
// it towards the page at the bottom, past broad ribbons that carry its words. Then the ribbons let go, each at
// its own pace, and the page comes up between their ends until it is the screen.
// Colours here are final ones, as on the screen, so they meet those of the page.
import * as THREE from "../vendor/three.module.min.js";
import { smooth } from "../util.js";
import { INKS, SWIRL } from "./ribbons.js";

const PACE = 0.3;                               // how fast the storm rushes by
export const FAR = 99;                          // a reach that is past every edge
const TALL = 128, WIDE = 4096;                  // the picture of the words, one line

// all the words for one page in one line, which runs round and round
function print(words) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = WIDE; c.height = TALL;
  x.fillStyle = "#fff";
  x.font = '900 100px "Inter Tight"';
  if ("letterSpacing" in x) x.letterSpacing = "-4px";
  let at = 40;
  for (const word of words) {
    const w = x.measureText(word).width;
    if (at + w + 130 > WIDE) break;
    x.fillText(word, at, 99);
    x.beginPath();
    x.arc(at + w + 62, 66, 17, 0, 7);
    x.fill();
    at += w + 124;
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return { t, long: (at - 40) / TALL };
}

// a colour as the screen shows it
export const plainColour = (css, c = new THREE.Color()) => c.setStyle(css, THREE.LinearSRGBColorSpace);

export function storm() {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), prints = {};
  const u = {
    uInk: { value: INKS.map((c) => plainColour(c)) }, uRes: { value: new THREE.Vector2(1, 1) }, uAt: { value: new THREE.Vector2() }, uGo: { value: 0 }, uRoll: { value: 0 },
    uWords: { value: null }, uLong: { value: 1 }, uPic: { value: null }, uShare: { value: 1 }, uShow: { value: 0 }, uGround: { value: new THREE.Color() },
    uS: { value: 1 }, uTurn: { value: 0 }, uOpen: { value: 0 }, uReach: { value: FAR }, uNear: { value: 0 }
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: SWIRL + `uniform sampler2D uWords,uPic;uniform vec3 uGround;uniform vec2 uRes,uAt;uniform float uGo,uRoll,uLong,uShare,uShow,uS,uTurn,uOpen,uReach,uNear;
      const vec3 CREAM=vec3(.98,.9,.855),INK=vec3(.102,.035,.047),BLUSH=vec3(.949,.722,.659),RED=vec3(.9,.16,.27);
      const vec2 SUN=vec2(-.58,.81);
      float rnd(float n){ return fract(sin(n*12.9898+4.1)*43758.5453); }
      /* light on a glossy band; h runs from -1 to 1 across it, and g points that way */
      vec3 gloss(vec3 dye,float h,vec2 g){ vec3 n=normalize(vec3(g*h*.92,sqrt(max(.03,1.-h*h*.85))));
        float l=max(0.,dot(n,normalize(vec3(-.36,.5,.78)))), sh=max(0.,dot(n,normalize(vec3(-.18,.25,.96))));
        return dye*(.4+.62*l)+vec3(.42)*pow(sh,90.)+vec3(.06)*pow(sh,10.); }
      /* how wide a ribbon still is, d past its loose end */
      float left_(float d){ d=clamp(d,0.,1.); return sqrt(1.-(1.-d)*(1.-d)); }
      /* a loose end comes apart in bristles, like the tail of the cat, some longer than others: how much of the
         ribbon is there. x runs from 0 to many across it, late is by how much they differ, and a bristle is
         px pixels wide */
      float hair(float d,float n,float late){ return left_((d-late*rnd(n))*1.6); }
      float bristles(float x,float many,float d,float seed,float late,float px){
        float n=clamp(floor(x),0.,many-1.), z=x-n, side=z>.5?1.:-1., w=hair(d,seed+n,late), edge=(.5-abs(z-.5))*px;
        float mine=1.-smoothstep(-.8,.8,(abs(z-.5)*2.-w)*.5*px)*smoothstep(1.,4.,(1.-w)*px);
        float next=n+side<0.||n+side>many-1.?1.:1.-smoothstep(1.,4.,(1.-hair(d,seed+n+side,late))*px);
        return mix(mine,min(mine,next),.5*(1.-smoothstep(0.,1.,edge)))*smoothstep(0.,.12,w); }
      void main(){
        float R=.5*min(uRes.x,uRes.y); vec2 q=gl_FragCoord.xy-uAt, p=q/R; float r=length(p)+1e-4, a=atan(p.y,p.x), l=log(r); if(l>uReach+.12) discard; vec2 out_=p/r, on=vec2(-out_.y,out_.x);
        float ro=a+uRoll, y=l+uNear, go=uGo;      // y is how far out on the screen, go how far you have come

        /* the page at the bottom, no larger than its picture, with round corners */
        float c=cos(uTurn),s=sin(uTurn); vec2 v=vec2(c*q.x-s*q.y,s*q.x+c*q.y)/uS, hv=abs(v)/length(v+1e-4);
        float low=R*.9, wall=.5*pow(pow(hv.x/uRes.x,6.)+pow(hv.y/uRes.y,6.),-1./6.), rim=log(mix(low,wall*1.02,uOpen)*uS/R), loose=1.-uOpen;
        vec2 past=max(abs(v)/uRes-.5,0.);                                    // past its edges it soon fades
        vec3 col=mix(uGround,texture2D(uPic,clamp(v/uRes+.5,.001,.999)*uShare).rgb,uShow*(1.-smoothstep(0.,.03,length(past))));
        float hold=smoothstep(1.,.75,uOpen);

        /* The swirl. Waves run through it, so it is never round. The ribbons stream along their own curve and
           hardly sweep over the screen: light and dark would take turns too fast for the eye */
        float w1=2.*ro+(y-go*.3)*1.9, w2=3.*ro-(y-go*.25)*1.6;
        float n1=swirl(y-go*.12,ro)+.34*sin(w1)+.2*sin(w2);
        vec2 g1=out_*(PITCH+.34*1.9*cos(w1)-.2*1.6*cos(w2))+on*(ARMS/TAU+.34*2.*cos(w1)+.2*3.*cos(w2)); float m1=length(g1), px=m1/(r*R);
        float k=floor(n1), h=(n1-k)*2.-1., end_=rim-.75-loose*.8*rnd(mod(k,ARMS))+smoothstep(.6,1.,uS), d=min(l-end_,uReach-.9*rnd(mod(k,ARMS)+3.)-l), wide=left_(d*.8);
        float hh=h/max(wide,.02), far_=smoothstep(-3.2,.1,l), dist=(abs(h)-wide)*.5/px;                    // in pixels, outside the ribbon
        col*=mix(vec3(1.),vec3(.3,.12,.12),hold*(.55*exp(-max(dist,0.)/(R*r*.08+1.))*smoothstep(-.5,.4,l-end_)+.2*smoothstep(-1.1,.1,l-rim)*loose));
        /* what is behind them is there up to where they start to thin out; past that you still see the page you are leaving */
        float full=smoothstep(1.,1.25,uReach-.9*rnd(mod(k,ARMS)+3.)-l), cast_=.42*exp(-max(dist,0.)/(R*r*.1+1.))*smoothstep(-.1,.6,d);
        if(wide>0.&&dist<1.){ vec3 dye=gloss(inkOf(k),hh,g1/m1); float x=clamp((hh*.5+.5)*6.,0.,6.), thread=floor(x+.5)+7.*mod(k,ARMS);
          dye*=1.-.34*smoothstep(.55,1.,abs(fract(x)-.5)*2.)*smoothstep(.12,.03,px)*(.35+.65*smoothstep(-.4,.5,sin((y-go)*4.2+thread*2.4)));
          dye*=1.+.13*sin((y-go)*3.4+mod(k,ARMS)*1.9+hh);
          dye*=mix(.62,1.,smoothstep(1.,.72,abs(hh)))*mix(.3,1.,far_);
          float there=(1.-smoothstep(-.8,.8,dist))*bristles(x,6.,d,mod(k,ARMS)*7.,.75,wide/6./px); col=mix(col,dye,there); full=max(full,there); }

        /* nearer: broad ribbons, turning over as they go, with the words running along them, but for one that is plain, to rest the eye */
        float t=y-go*.3, w3=ro+(y-go*.15)*1.3, n2=ro*3./TAU+y*.42+.16*sin(w3)+.5;
        vec2 g2=out_*(.42+.16*1.3*cos(w3))+on*(3./TAU+.16*cos(w3)); float m2=length(g2), px2=m2/(r*R);
        float k2=floor(n2), b=mod(k2,3.), f2=n2-k2-.5, end2=rim+loose*(.35+.5*rnd(b+20.)), d2_=min(l-end2,uReach+.1-.6*rnd(b+30.)-l), slim=.21*(.72+.28*sin((y-go*.15)*2.1+b*2.1))*left_(d2_*.55);
        float fall=(n2+dot(g2,SUN)*.13); fall=abs(fall-floor(fall)-.5)-slim;
        if(slim>0.) col*=1.-.5*smoothstep(.1,-.06,fall)*smoothstep(0.,.05,slim);
        if(slim>.002){ float h2=f2/slim, d2=(abs(f2)-slim)/px2, x2=clamp((h2*.5+.5)*7.,0.,7.); vec3 ground=b<.5?CREAM:b<1.5?INK:BLUSH, ink=b<1.5?RED:INK;
          /* the line of words, true to shape because the ribbon widens as it comes */
          float A=3./TAU,B=.42, run=(t*(A*A+B*B)/A-B*f2/A)/.21; vec2 uv=vec2(run/uLong,.5+f2/.21);
          float word=0.; if(b>.5&&abs(f2)<.105){ float lod=log2(max(1.,px2/.21*${TALL}.)); word=textureLod(uWords,vec2(fract(uv.x)*uLong*${TALL}./${WIDE}.,uv.y),lod).a; }
          vec3 dye=gloss(ground,h2,g2/m2); dye=mix(dye,gloss(ink,h2,g2/m2),word*smoothstep(.105,.135,slim));
          dye*=mix(.55,1.,smoothstep(-2.4,-.2,l));
          float there=(1.-smoothstep(-.8,.8,d2))*bristles(x2,7.,d2_,b*9.+50.,.55,slim*2./7./px2); col=mix(col,dye,there); full=max(full,there); }
        gl_FragColor=vec4(mix(vec3(.12,.03,.03)*cast_,col,full),mix(cast_,1.,full));
      }`
  }));
  sheet.frustumCulled = false;
  scene.add(sheet);

  return {
    scene, cam,
    get: (key, words) => (prints[key] = prints[key] || print(words)),

    // `travel` is how far down you are and `roll` how it is turned. `end` is the page at the bottom:
    // { picture, share, middle, size, colour, shown, scale, turn, open }; share is the part of the picture that
    // is used, size how many pixels a whole screen would have here, middle the size of what is drawn, open runs
    // to 1 as the ribbons let go of it, reach is how far out they come, as the logarithm of a distance, and near
    // is that of how large all this is on the screen.
    set(travel, roll, words, end, pointer) {
      const r = end.size, drift = 0.03 * Math.min(r.x, r.y) * (1 - end.open);      // the far end moves a little with the pointer
      u.uRes.value.copy(r);
      u.uAt.value.set(end.middle.x / 2 - pointer.x * drift, end.middle.y / 2 - pointer.y * drift);
      u.uGo.value = travel * PACE;
      u.uRoll.value = roll;
      u.uWords.value = words.t;
      u.uLong.value = words.long;
      u.uPic.value = end.picture;
      u.uShare.value = end.share;
      u.uShow.value = end.shown;
      u.uGround.value.copy(end.colour);
      u.uS.value = end.scale;
      u.uTurn.value = end.turn;
      u.uOpen.value = smooth(end.open);
      u.uNear.value = end.near;
      u.uReach.value = end.reach === undefined ? FAR : end.reach;
    }
  };
}
