// Snow: the ground, the flakes that come down, and the marks of feet.
import * as THREE from "../vendor/three.module.min.js";
import { bumps, painted, sheet } from "./surface.js";
import { blown, spindrift } from "./weather.js";
import { hash, smooth } from "../util.js";

// how high it lies: almost level where things stand, and in drifts farther back
export const level = (x, z) => bumps(x * 0.11 + 3, z * 0.13 + 7) * 1.1 - 0.55 + smooth((-z - 12) / 24) * bumps(x * 0.05 + 11, z * 0.06) * 2.6;

// what the wind has made of the ground: long drifts across the light, which comes from the left, small ripples on them here
// and there, and the shade of clouds that go over very slowly
const DRIFTS = `vec2 q=vec2(dot(p.xz,vec2(.9,.43)),dot(p.xz,vec2(-.43,.9)));
  q.y+=(vn(p*vec3(.17,0.,.2))-.5)*4.;
  float a=vn(vec3(q.x*.17,3.,q.y*.5)),b=vn(vec3(q.x*.5,8.,q.y*1.6)),some=smoothstep(.35,.7,vn(p*vec3(.13,0.,.21)+5.));
  float cloud=smoothstep(.42,.8,vn(vec3(p.x*.07-uT*.022,uT*.008,p.z*.12+2.)));
  c*=mix(vec3(.93,.895,.89),vec3(1.),a*.7+b*.3)*(1.-cloud*vec3(.085,.1,.095));
  h=a*.3+b*(.03+.07*some)+vn(p*28.)*.003;`;
// the ground, 130 wide, from 37 behind the middle to 25 in front of it
export function field() {
  const g = sheet(140, 90, (u, v, out) => { out[0] = (u - 0.5) * 130; out[2] = v * 62 - 37; out[1] = level(out[0], out[2]); });
  const uT = { value: 0 }, m = new THREE.Mesh(g, painted("#f4f1f1", { roughness: 0.95, uniforms: { uT }, paint: DRIFTS })), low = spindrift(g);
  m.receiveShadow = true;
  m.add(low);                            // what blows over it
  m.fit = low.fit;
  m.tick = (t) => { uT.value = t; low.tick(t); };
  return m;
}

// Falling snow: n flakes in all that the camera sees, from far behind the people to close to the lens, where they are large
// and out of focus. A flake stays as far away as it is, and comes in again on the other side of the view.
export function flakes(n = 2600) {
  const g = new THREE.InstancedBufferGeometry(), place = new Float32Array(n * 3), own = new Float32Array(n * 4), view = new THREE.Vector4(), at = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = hash(i, 3), r = hash(i, 4);
    place[i * 3] = hash(i, 1);
    place[i * 3 + 1] = hash(i, 2);
    place[i * 3 + 2] = u < 0.62 ? 0.6 + r * 0.8 : u < 0.985 ? 0.24 + r * 0.36 : 0.075 + r * 0.11;       // how far away, next to the middle of the page
    for (let k = 0; k < 4; k++) own[i * 4 + k] = hash(i, 5 + k);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute("place", new THREE.InstancedBufferAttribute(place, 3));
  g.setAttribute("own", new THREE.InstancedBufferAttribute(own, 4));
  g.instanceCount = n;
  const u = { uT: { value: 0 }, uGone: { value: 0 }, uFar: { value: 20 }, uHigh: { value: 1 }, uView: { value: new THREE.Vector4() }, uAir: { value: new THREE.Vector3() } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `attribute vec3 place; attribute vec4 own; uniform float uT,uGone,uFar,uHigh; uniform vec4 uView; uniform vec3 uAir; varying vec2 vQ; varying vec4 vTurn; varying vec3 vLook;
      void main(){
        float s=place.z,big=.55+.45*own.x,near=1.-smoothstep(.16,.24,s);
        vec2 room=uView.zw*s*1.2;                         // what is seen at that distance, and some more
        float quick=pow(s,.7);                            // near ones would rush past
        vec2 go=vec2(.012*uT+.075*uGone*(.8+.4*own.y),-(.034+.026*own.z)*uT+.018*uGone)*quick;
        vec2 p=(fract(place.xy+go/room)-.5)*room;
        float slow=uT*(.5+.6*own.w);
        p+=quick*vec2(.0075*sin(slow*1.7+own.y*40.)+.012*sin(slow*.6+own.x*40.),.004*sin(slow*2.1+own.z*40.));      // each sways
        p+=quick*.014*vec2(sin(p.y/quick*21.+uT*.45),cos(p.x/quick*17.-uT*.38));           // and eddies take them along together
        p+=(uView.xy+uView.zw*.5)*s;
        vec2 off=p/s-uAir.xy;
        p+=off*s*uAir.z*exp(-dot(off,off)/.0045);         // the air around the pointer
        float size=mix(.0021,.0034,near)*big,px=size/s*projectionMatrix[1][1]*uHigh*.5;       // how wide, and that in pixels
        vec4 v=vec4(p*uFar,-s*uFar,1.);
        v=mix(v,modelViewMatrix*v,mix(.15,1.,smoothstep(.1,.8,s)));                  // the near ones go along with the camera, or it would leave them behind
        v.xy+=position.xy*size*uFar*.5*max(1.,2./px);
        gl_Position=projectionMatrix*v;
        vQ=position.xy;
        float a=own.w*6.3+uT*(own.y-.5)*2.4,thin=mix(.79+.21*sin(uT*(.6+own.x)+own.z*6.3),1.,near);
        vTurn=vec4(cos(a),sin(a),-sin(a)/thin,cos(a)/thin);
        vLook=vec3(near,min(px/2.,1.)*mix(1.,.55,smoothstep(.8,1.5,s)),own.z*6.3);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vTurn; varying vec3 vLook;
      void main(){
        vec2 q=vQ,f=vec2(dot(q,vTurn.xy),dot(q,vTurn.zw));
        vec2 e=vec2(cos(vLook.z),sin(vLook.z))*.27;       // a few crystals that hang together
        float lump=exp(-dot(f,f)*5.)+.8*exp(-dot(f-e,f-e)*9.)+.7*exp(-dot(f+e.yx*vec2(1.,-.8),f+e.yx*vec2(1.,-.8))*11.);
        float r=length(q),soft=(1.-smoothstep(.35,1.,r))*.5,up=dot(q,vec2(-.55,.8));        // the light comes from the upper left
        float a=mix(smoothstep(.17,.8,lump),soft,vLook.x);
        vec3 c=mix(vec3(.78,.70,.695),vec3(1.),smoothstep(-.7,.05,up));
        gl_FragColor=vec4(c,a*vLook.y);
      }`
  }));
  m.onBeforeRender = (r, _, cam) => {
    const e = cam.projectionMatrix.elements;
    u.uHigh.value = r.getCurrentViewport(view).w;
    u.uView.value.set((e[8] - 1) / e[0], (e[9] - 1) / e[5], 2 / e[0], 2 / e[5]);
  };
  m.frustumCulled = false;
  m.renderOrder = 4;
  // where the camera is at rest, and how far from the middle of the page: all of it scales with that. A narrow screen gets
  // fewer, so that they are as close together as on a wide one
  m.fit = (cam, far) => {
    m.position.copy(cam.position);
    m.quaternion.copy(cam.quaternion);
    m.updateMatrixWorld();
    u.uFar.value = far;
    g.instanceCount = Math.round(n * Math.min(1, 0.14 + window.innerWidth / window.innerHeight * 0.52));
  };
  // the pointer is at x, y, z in the world: flakes make way for it, as if it moved the air. `power` from 0 to 1
  m.air = (x, y, z, power) => { m.worldToLocal(at.set(x, y, z)); u.uAir.value.set(at.x / -at.z, at.y / -at.z, power * 1.2); };
  m.tick = (t) => { u.uT.value = t; u.uGone.value = blown(t); };
  return m;
}

// The marks n feet leave in the snow. Nothing is dug: each is a small picture of a dent, dark towards the light and bright
// on the other side.
export function prints(n) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), deep = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), one = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  deep.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("deep", deep);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute float deep; varying vec2 vQ,vSun; varying float vDeep;
      void main(){
        vQ=position.xz; vDeep=deep;
        vSun=vec2(dot(instanceMatrix[0].xz,vec2(-.49,.87))/dot(instanceMatrix[0].xz,instanceMatrix[0].xz),dot(instanceMatrix[2].xz,vec2(-.49,.87))/dot(instanceMatrix[2].xz,instanceMatrix[2].xz));
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        v.xyz*=1.-.09/length(v.xyz);                      // the ground is not quite as smooth as it is said to be: stay in front of it
        gl_Position=deep>0.?projectionMatrix*v:vec4(0.,0.,2.,1.);
      }`,
    fragmentShader: `varying vec2 vQ,vSun; varying float vDeep;
      // how deep it is there: the sole and the heel, and not much between them
      float dent(vec2 q){
        float sole=length((q-vec2(.015,.15))/vec2(.135+.05*smoothstep(-.12,.1,q.y),.3)),heel=length((q-vec2(0.,-.31))/vec2(.135,.155));
        return max(1.-smoothstep(.72,1.,min(sole,heel)),.45*(1.-smoothstep(.5,1.,length((q-vec2(.03,-.12))/vec2(.1,.2)))));
      }
      void main(){
        float d=dent(vQ),e=dent(vQ+vSun*.03)-dent(vQ-vSun*.03);
        float dark=d*.6+max(-e,0.)*.3,light=max(e,0.)*.8*(1.-d*.8);
        float a=max(dark,light)*vDeep;
        gl_FragColor=vec4(mix(vec3(.52,.36,.36),vec3(1.,.99,.985),light/(dark+light+1e-4)),a);
      }`
  }), n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  m.renderOrder = 1;
  // print i lies at x, y, z on the snow, its tip towards `turn` as a person is turned; every second one is a right foot.
  // `size` is that of the person, `strength` goes from 1, just made, to 0, full of snow again
  m.put = (i, x, y, z, turn, size, strength = 1) => {
    m.setMatrixAt(i, one.compose(p.set(x, y, z), q.setFromAxisAngle(up, turn), s.set(i % 2 ? 0.38 : -0.38, 1, 0.38).multiplyScalar(size)));
    deep.array[i] = strength;
    deep.needsUpdate = m.instanceMatrix.needsUpdate = true;
  };
  return m;
}
