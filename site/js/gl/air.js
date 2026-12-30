// What is in the air of the neighbourhood: rain and where it hits the ground, snow, leaves and petals that come down,
// fireflies, the smoke of the chimneys, and the light around lamps and windows. Three draw calls, and all of it moves on the
// graphics card.
import * as THREE from "../vendor/three.module.min.js";
import { hash } from "../util.js";

const FALLS = 900, SPOTS = 190, LIGHTS = 90;
export const RAIN = 0, SNOW = 1, LEAF = 2;           // what comes down
const POOL = 0, HALO = 1, FLY = 2, CONE = 3;       // light on the ground, light around a lamp, a firefly, and the light in the air below a lamp
const RING = 0, SMOKE = 1;

// n squares, each with four numbers in `at` and four in `own`, for a program that puts their corners where they belong
function squares(n, vertex, fragment, uniforms, more = {}) {
  const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), own = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("at", at);
  g.setAttribute("own", own);
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms, ...more,
    vertexShader: `attribute vec4 at,own; uniform float uT,uWind,uSize; varying vec2 vQ; varying vec4 vC;\n${vertex}`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; uniform float uT;\n${fragment}`
  }));
  m.frustumCulled = false;
  m.put = (i, a, b) => { at.array.set(a, i * 4); own.array.set(b, i * 4); };
  m.done = (count) => { g.instanceCount = count; at.needsUpdate = own.needsUpdate = true; };
  return m;
}

export function air() {
  const g = new THREE.Group(), uT = { value: 0 }, uWind = { value: 0 }, uSize = { value: 2 }, uKind = { value: RAIN }, uMuch = { value: 0 }, uTint = { value: new THREE.Color() }, uTint2 = { value: new THREE.Color() }, uLamps = { value: 0 }, uWet = { value: 0 }, uSmoke = { value: 0 }, uFlies = { value: 0 }, uGrey = { value: new THREE.Color("#cfc7c8") }, base = { uT, uWind, uSize };

  // at: the place on the ground below it, when it starts, and a number of its own; own.x is how high it starts
  const falls = squares(FALLS, `uniform float uKind,uMuch; uniform vec3 uTint,uTint2;
    void main(){
      float s=uSize,top=own.x,id=at.w,on=step(id,uMuch); vec3 p=vec3(at.x,0.,at.y); vec2 q=position.xy; vQ=q;
      vec4 v;
      if(uKind<.5){                                                 // rain: a thin line along the way it falls
        float y=top*(1.-fract(at.z+uT*(5.2+id*1.6)*s/top)); vec3 dir=normalize(vec3(.1+uWind*.5,-1.,0.));
        p+=vec3(-dir.x/dir.y*(y-top*.3)*-1.,y,0.);
        v=modelViewMatrix*vec4(p,1.); vec3 d=normalize((modelViewMatrix*vec4(dir,0.)).xyz),w=normalize(cross(d,vec3(0.,0.,1.)));
        v.xyz+=d*q.y*(.15+.13*own.y)*s+w*q.x*.0046*s*(1.+own.z);
        vC=vec4(uTint,(.3+.36*own.y)*on);
      } else {
        float pace=uKind<1.5?.34+.2*id:.3+.22*id,u=fract(at.z+uT*pace*s/top),y=top*(1.-u),sway=uKind<1.5?.16:.34;
        float a=uT*(.7+own.y*.8)+at.z*40.;
        p+=vec3((sin(a)*sway+(u-.5)*(1.2+2.6*uWind))*s,max(y,.02*s),(cos(a*.8)*sway*.7)*s);
        v=modelViewMatrix*vec4(p,1.);
        if(uKind<1.5){ v.xy+=q*(.013+.013*own.z)*s; vC=vec4(uTint,.92*on); }
        else {                                                      // a leaf turns over on its way
          float r=a*1.7+own.z*6.,l=uT*(1.5+own.y)+own.z*20.; vec2 k=q*vec2(.034,.021)*s*(.8+.5*own.z)*vec2(1.,.25+.75*abs(cos(l)));
          v.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*k; vC=vec4(mix(uTint,uTint2,own.y)*(.82+.3*abs(sin(l))),on);
        }
        vC.a*=smoothstep(0.,.06,u)*smoothstep(1.,.97,u);
      }
      gl_Position=projectionMatrix*v; if(vC.a<.01) gl_Position=vec4(0.,0.,3.,1.);
    }`, `uniform float uKind;
    void main(){ float a=vC.a,r=length(vQ);
      if(uKind<.5) a*=(1.-vQ.y*vQ.y)*(1.-abs(vQ.x));
      else if(uKind<1.5) a*=smoothstep(1.,.35,r);
      else a*=smoothstep(1.02,.9,length(vec2(vQ.x,vQ.y*(1.+.35*vQ.x*vQ.x))));
      gl_FragColor=vec4(vC.rgb,a);
      #include <colorspace_fragment>
    }`, { ...base, uKind, uMuch, uTint, uTint2 });
  falls.renderOrder = 6;

  // rings where drops land, and smoke; own: how large, its beginning, how strong, which of the two
  const mist = squares(SPOTS, `uniform float uWet,uSmoke; uniform vec3 uGrey;
    void main(){
      vQ=position.xy; vec3 p=at.xyz;
      if(own.w<.5){ float u=fract(own.y+uT*(1.1+own.z*.5)); vec4 v=modelViewMatrix*vec4(p+vec3(position.x,0.,-position.y)*own.x*(.2+.8*u),1.); gl_Position=projectionMatrix*v; vC=vec4(uGrey,(1.-u)*.5*step(own.z,uWet)); vQ*=1.+0.*u; }
      else { float u=fract(own.y+uT*.085),k=own.x*(.35+1.5*u); p+=vec3((.25+1.5*uWind)*u*u*uSize+sin(uT*.6+own.y*9.)*.05*uSize*u,1.5*u*uSize*(1.-.3*uWind),0.); vec4 v=modelViewMatrix*vec4(p,1.); v.xy+=position.xy*k; gl_Position=projectionMatrix*v; vC=vec4(uGrey,uSmoke*.4*smoothstep(0.,.1,u)*(1.-u)*(1.-u)); vQ+=vec2(10.); }
      if(vC.a<.004) gl_Position=vec4(0.,0.,3.,1.);
    }`, `void main(){ float r=length(vQ),a; if(vQ.x<5.) a=smoothstep(.62,.8,r)*smoothstep(1.,.86,r); else { r=length(vQ-10.); a=pow(max(0.,1.-r*r),1.6); }
      gl_FragColor=vec4(vC.rgb,vC.a*a);
      #include <colorspace_fragment>
    }`, { ...base, uWet, uSmoke, uGrey });
  mist.renderOrder = 5;

  // light that is added to what is there; own: how large, how strong, how flat, which
  const shine = squares(LIGHTS, `uniform float uLamps,uFlies; varying float vCone;
    void main(){
      vQ=position.xy; vec4 v; float k=own.x,a=own.y*uLamps; vec3 warm=vec3(1.,.62,.3);
      if(own.w<.5) v=modelViewMatrix*vec4(at.xyz+vec3(position.x*k,0.,-position.y*k*own.z),1.);
      else if(own.w<1.5){ v=modelViewMatrix*vec4(at.xyz,1.); v.xy+=position.xy*k; v.z+=.5; }
      else if(own.w>2.5){ v=modelViewMatrix*vec4(at.xyz+vec3(0.,at.y*(position.y-1.)*.5,0.),1.); v.x+=position.x*k; }
      else { float s=at.w*40.; vec3 p=at.xyz+vec3(sin(uT*.31+s)*.7+sin(uT*.17+s*2.)*.5,(.25+.3*sin(uT*.43+s*3.)),cos(uT*.27+s)*.6)*uSize; v=modelViewMatrix*vec4(p,1.); v.xy+=position.xy*k; a=uFlies*pow(max(0.,sin(uT*(.7+.3*own.y)+s*5.)),3.); warm=vec3(.75,1.,.3); }
      gl_Position=projectionMatrix*v; vCone=step(2.5,own.w); vC=vec4(warm,a); if(a<.004) gl_Position=vec4(0.,0.,3.,1.);
    }`, `varying float vCone; void main(){
      float r=dot(vQ,vQ),d=max(0.,1.-r); d*=d;
      if(vCone>.5){ float y=.5-.5*vQ.y,x=vQ.x/mix(.1,1.,y),e=max(0.,1.-x*x); d=e*sqrt(e)*smoothstep(1.,.55,y)*smoothstep(0.,.03,y)/(.35+2.1*y); }
      gl_FragColor=vec4(vC.rgb*vC.a*d,1.);
    }`, { ...base, uLamps, uFlies }, { blending: THREE.AdditiveBlending });
  shine.renderOrder = 4;
  g.add(falls, mist, shine);

  // `free(k)` gives a place on the ground that is not in a room, the same one for the same k; `pools` are [x, y, z, size, power, flat] on
  // the ground, `halos` the same around lamps, `cones` below them, and `tops` the ends of the chimneys
  g.fit = ({ size, free, pools, halos, cones, tops, few }) => {
    uSize.value = size;
    const n = few ? 420 : FALLS;
    for (let i = 0; i < n; i++) { const p = free(i); falls.put(i, [p.x, p.z, hash(i, 2), (i + 0.5) / n], [(3.2 + hash(i, 3) * 2.2) * size, hash(i, 4), hash(i, 5), 0]); }
    falls.done(n);
    let k = 0;
    tops.forEach((p, t) => { for (let i = 0; i < 9 && k < SPOTS; i++) mist.put(k++, [p.x, p.y, p.z, 0], [p.k * 0.34, i / 9 + t * 0.23, 0.5, SMOKE]); });
    for (let i = 0; k < SPOTS - (few ? 60 : 0); i++) { const p = free(i * 3 + 1); mist.put(k++, [p.x, 0.012 * size, p.z, 0], [(0.05 + 0.05 * hash(i, 6)) * size, hash(i, 7), hash(i, 8), RING]); }
    mist.done(k);
    let l = 0;
    pools.forEach(([x, y, z, big, power, flat]) => { if (l < LIGHTS) shine.put(l++, [x, y, z, 0], [big, power, flat, POOL]); });
    halos.forEach(([x, y, z, big, power]) => { if (l < LIGHTS) shine.put(l++, [x, y, z, 0], [big, power, 1, HALO]); });
    cones.forEach(([x, y, z, big, power]) => { if (l < LIGHTS) shine.put(l++, [x, y, z, 0], [big, power, 1, CONE]); });
    for (let i = 0; l < LIGHTS && i < (few ? 14 : 34); i++) { const p = free(i * 7 + 2); shine.put(l++, [p.x, 0.12 * size, p.z, hash(i, 9)], [0.042 * size, hash(i, 10), 1, FLY]); }
    shine.done(l);
  };
  g.tick = (t, wind) => { uT.value = t; uWind.value = wind; };
  // kind and how much comes down, in two colours; how wet it is, how much smoke, how bright the lamps are, how many fireflies
  g.set = ({ kind, much, tint, tint2, wet, smoke, lamps, flies, grey }) => {
    uKind.value = kind; uMuch.value = much; uTint.value.copy(tint); uTint2.value.copy(tint2 || tint); uWet.value = wet; uSmoke.value = smoke; uLamps.value = lamps; uFlies.value = flies; uGrey.value.copy(grey);
    falls.visible = much > 0.004;
    mist.visible = wet > 0.004 || smoke > 0.004;
    shine.visible = lamps > 0.02 || flies > 0.004;
  };
  return g;
}
