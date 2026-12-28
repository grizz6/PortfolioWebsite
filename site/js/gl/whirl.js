// The whirl that turns one picture into the next: glossy ribbons of ink spread over the page, winding as they
// go, and leave the new picture behind them. The pictures only sway a little, like something seen in water, so
// that the cats stay whole. Lengths are in pixels of the page, from its lower left corner.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, lerp, smooth } from "../util.js";
import { picture } from "./screen.js";

export const SPIN = 3;                   // seconds one whirl takes
const TURNS = 1.7, SWAY = 0.2;           // how far round the ribbons are wound, and, in radians, the pictures
const RIPPLE = 0.09;                     // the share of the waves in the ribbons that the pictures get
const RIBBONS = 7, ROUND = Math.PI * 2;
const CREAM = "#fff3ee";
const seg = (t, a, b) => clamp((t - a) / (b - a));

// `loosen` makes waves in everything near the middle, `whirl` turns it, `base` undoes the move of the camera
const GLSL = `uniform vec2 uHere,uSun;uniform float uFar,uTurn,uRad,uEdge,uWarp,uTime;uniform vec2 uPx;uniform mat3 uView;
  vec2 base(vec2 f){ vec3 v=uView*vec3(f/uPx,1.); return v.xy/v.z; }
  vec2 loosen(vec2 p,float w){ vec2 q=(p-uHere)/uFar; w*=smoothstep(1.,.35,length(q));
    for(int i=1;i<5;i++){ float f=float(i); q+=w*.16/f*vec2(sin(q.y*3.1*f+uTime*.5+f*1.7),cos(q.x*2.7*f-uTime*.4+f*2.3)); } return uHere+q*uFar; }
  vec2 whirl(vec2 p,float a){ vec2 q=p-uHere; float r=dot(q,q)/(uFar*uFar); a*=r<1.?(1.-r)*(1.-r)*(1.-r):0.;
    float c=cos(a),s=sin(a); return uHere+vec2(q.x*c-q.y*s,q.x*s+q.y*c); }\n`;

// the pictures hold the very colours of the page (js/gl/screen.js), so nothing changes when the pouring stops
const pot = (samples, sharp) => {
  const t = picture();
  t.samples = samples;
  t.depthBuffer = samples > 0;
  t.texture.minFilter = THREE.LinearMipmapLinearFilter;
  t.texture.generateMipmaps = true;
  t.texture.anisotropy = sharp;
  return t;
};

export class Whirl {
  constructor(renderer) {
    this.renderer = renderer;
    const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.fresh = pot(4, sharp);
    this.old = pot(0, sharp);
    this.u = {
      uHere: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector2() }, uFar: { value: 1 }, uTurn: { value: 0 },
      uRad: { value: 1e5 }, uEdge: { value: 0 }, uWarp: { value: 0 }, uTime: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) }, uView: { value: new THREE.Matrix3() }
    };
    this.own = {
      uOld: { value: this.old.texture }, uNew: { value: this.fresh.texture },
      uSize: { value: new THREE.Vector2(1, 1) }, uShare: { value: 1 }, uPast: { value: 1 }, uWide: { value: 9 }, uGo: { value: 0 }, uAway: { value: 0 }, uBack: { value: 0 },
      uRibbon: { value: ["#1a090c", "#9c142a", "#f7a328", "#f2b8a8"].map((c) => new THREE.Color(c)) }
    };
    const mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { ...this.u, ...this.own },
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: GLSL + `uniform sampler2D uOld,uNew;uniform vec2 uSize;uniform float uWide,uShare,uPast,uGo,uAway,uBack;uniform vec3 uRibbon[4];
        /* a picture may fill a share of its texture only: never read what lies beyond */
        vec2 part(vec2 p,float k){ p/=uSize; return k<1.?clamp(p*k,vec2(0.),k-.75/vec2(textureSize(uNew,0))):p; }
        /* from the new picture outwards: black, oxblood, black, gold, blush, oxblood, black */
        int ribbon(float n){ int k=int(n+.5); return k==1||k==5?1:k==3?2:k==4?3:0; }
        void main(){ vec2 p=base(gl_FragCoord.xy); vec3 col=vec3(0.);
          if(uGo<.5) col=texture2D(uNew,part(p,uShare)).rgb;
          else { vec2 l=loosen(p,uWarp*${RIPPLE}),a=whirl(l,uAway),b=whirl(l,uBack); float e=distance(whirl(loosen(p,uWarp),uTurn),uSun)-uRad; vec2 g=vec2(dFdx(e),dFdy(e)); float px=max(length(g),.02);
            vec2 ax=dFdx(a)*.574/uSize,ay=dFdy(a)*.574/uSize,bx=dFdx(b)*.574/uSize,by=dFdy(b)*.574/uSize;
            if(e<px) col=textureGrad(uNew,part(b,uShare),bx*uShare,by*uShare).rgb;
            if(e>-px&&e<uEdge+px){ float k=e/uWide,n=floor(k),h=(k-n)*2.-1.;
              vec3 no=normalize(vec3(g/px*h,sqrt(max(.02,1.-h*h)))),li=normalize(vec3(-.36,.5,.78)),half_=normalize(li+vec3(0.,0.,1.)); float shine=max(0.,dot(no,half_));
              vec3 ink=uRibbon[ribbon(n)]*(.35+1.35*max(0.,dot(no,li)))+vec3(.55)*pow(shine,70.)+vec3(.10)*pow(shine,9.);
              ink*=smoothstep(0.,1.6,(1.-abs(h))*.5*uWide/px);
              col=mix(col,linearToOutputTexel(vec4(toneMapping(ink),1.)).rgb,smoothstep(-px,px,e)); }
            if(e>uEdge-px) col=mix(col,textureGrad(uOld,part(a,uPast),ax*uPast,ay*uPast).rgb,smoothstep(-px,px,e-uEdge)); }
          gl_FragColor=vec4(col,1.); }`
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    sheet.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(sheet);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.now = { go: false, along: 1, x: 0, y: 0, rad: 1e5, band: 0 };
  }

  // the page is w by h; the whirl is `far` wide around x, y, and a ribbon is `wide`
  fit(w, h, x, y, far, wide) {
    this.w = w;
    this.h = h;
    this.own.uSize.value.set(w, h);
    this.u.uHere.value.set(x, y);
    this.u.uFar.value = far;
    this.own.uWide.value = wide;
  }

  // `since` seconds into a whirl whose ribbons come out of the point x, y. It gathers speed from nothing and
  // loses it again without a jolt.
  at(since, t, x, y) {
    const { u, w, h, now } = this, s = Math.max(0, since), v = clamp(s / SPIN), full = this.own.uWide.value * RIBBONS;
    const turn = v * v * v * (20 + v * (-45 + v * (36 - 10 * v))), most = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 30;
    now.go = s < SPIN;
    now.along = v;
    now.x = x;
    now.y = y;
    now.rad = now.go ? lerp(-full - 4, most, smooth(seg(v, 0.02, 0.68))) : 1e5;
    now.band = full * lerp(1, 0.2, smooth((now.rad - u.uFar.value * 0.9) / (most * 0.6)));
    u.uSun.value.set(x, y);
    u.uTurn.value = ROUND * TURNS * turn;
    this.own.uAway.value = SWAY * turn;
    this.own.uBack.value = SWAY * (turn - 1);
    u.uWarp.value = now.go ? Math.sin(Math.PI * clamp(v / 0.94)) ** 2 : 0;
    u.uTime.value = t;
    u.uRad.value = now.rad;
    u.uEdge.value = now.band;
    this.own.uGo.value = now.go ? 1 : 0;
  }

  // how far outside the edge of the new picture a point of the page is, the whirl included
  reach(x, y) {
    const { uHere, uFar, uWarp, uTime, uTurn, uSun, uRad } = this.u, o = uHere.value, f = uFar.value, t = uTime.value;
    let a = (x - o.x) / f, b = (y - o.y) / f;
    const w = uWarp.value * smooth((1 - Math.hypot(a, b)) / 0.65);
    for (let i = 1; i < 5; i++) {
      const da = w * 0.16 / i * Math.sin(b * 3.1 * i + t * 0.5 + i * 1.7), db = w * 0.16 / i * Math.cos(a * 2.7 * i - t * 0.4 + i * 2.3);
      a += da;
      b += db;
    }
    const r = a * a + b * b, n = r < 1 ? uTurn.value * (1 - r) ** 3 : 0, c = Math.cos(n), s = Math.sin(n);
    return Math.hypot(o.x + (a * c - b * s) * f - uSun.value.x, o.y + (a * s + b * c) * f - uSun.value.y) - uRad.value;
  }

  // the size of the pictures: that of the screen, up to `most` pixels
  size(px, most) {
    const k = Math.min(1, Math.sqrt(most / (px.x * px.y))), w = Math.ceil(px.x * k), h = Math.ceil(px.y * k);
    if (this.fresh.width === w && this.fresh.height === h) return false;
    this.fresh.setSize(w, h);
    return true;
  }

  // The part of `fresh` to draw in, `share` of it side by side. With `need`, only as much as the new picture
  // has reached is drawn.
  room(share, need) {
    const { fresh, u } = this, o = u.uHere.value, zx = fresh.width * share / this.w, zy = fresh.height * share / this.h, w = Math.ceil(fresh.width * share), h = Math.ceil(fresh.height * share);
    const r = need ? (Math.hypot(u.uSun.value.x - o.x, u.uSun.value.y - o.y) + this.now.rad + 24) * Math.max(zx, zy) : 1e6;
    const x = clamp(Math.floor(o.x * zx - r), 0, w), y = clamp(Math.floor(o.y * zy - r), 0, h);
    this.own.uShare.value = share;
    fresh.viewport.set(0, 0, w, h);
    fresh.scissorTest = true;
    fresh.scissor.set(x, y, Math.min(w, Math.ceil(o.x * zx + r)) - x, Math.min(h, Math.ceil(o.y * zy + r)) - y);
  }

  // puts `fresh` on the page, and around it the picture the whirl started from
  pour(target, from = this.old) {
    /* the screen has whole pixels, so its two sides are not always the same share of the page */
    if (target) size.set(target.viewport.z, target.viewport.w); else this.renderer.getDrawingBufferSize(size);
    this.u.uPx.value.set(size.x / this.w, size.y / this.h);
    this.own.uOld.value = from.texture;
    this.own.uPast.value = from === this.fresh ? this.own.uShare.value : 1;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  // what is in `fresh` becomes the picture the next whirl starts from, as it looks on the page now
  keep() {
    const { old, fresh, u } = this;
    if (old.width !== fresh.width || old.height !== fresh.height) old.setSize(fresh.width, fresh.height);
    u.uView.value.identity();
    this.pour(old, fresh);
  }

  // A lacquer for letters that change from one colour to the other where the ribbons pass. The light takes a
  // little from a colour, so it is given a little more.
  lacquer(mat, from, to) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, { uFrom: { value: from }, uTo: { value: to }, uCream: { value: new THREE.Color(CREAM) } });
      s.fragmentShader = "uniform vec3 uFrom,uTo,uCream;\n" + GLSL + s.fragmentShader.replace("#include <color_fragment>",
        "float edge=distance(whirl(loosen(base(gl_FragCoord.xy),uWarp),uTurn),uSun)-uRad;diffuseColor.rgb=mix(mix(uTo,uCream,smoothstep(-1.,1.,edge)),uFrom,smoothstep(-1.,1.,edge-uEdge))*1.14;");
    };
    return mat;
  }
}
const size = new THREE.Vector2();
