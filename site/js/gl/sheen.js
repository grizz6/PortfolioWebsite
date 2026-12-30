// What makes the objects on the pages of the projects sit in their room: a polished top that mirrors what stands on it, less
// light where things are close together, and a beam of light in the air, with the shadows that the object throws in it.
import * as THREE from "../vendor/three.module.min.js";
import { touchUI } from "../state.js";
import { thrift } from "../pace.js";
import { picture } from "./screen.js";

const SHARE = touchUI ? 0.4 : 0.5;       // a reflection is soft, so it needs fewer pixels

// Gives a material more to do. `near` is how much light gets to a place, from 0 to 1; `mirror` is a Mirror for what faces up.
export function polish(m, { near = "", more = "", uniforms = {}, mirror = null, strong = 1 }) {
  const has = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    has.call(m, s, r);
    Object.assign(s.uniforms, uniforms, mirror ? mirror.u : {});
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHere,vSide; varying vec4 vGlass; uniform mat4 uGlass;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvHere=position; vSide=normal; vGlass=uGlass*modelMatrix*vec4(transformed,1.);".replace(mirror ? "" : / vGlass=[^;]*;/, ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vHere,vSide; varying vec4 vGlass; uniform sampler2D uSeen; uniform vec2 uSeenAt; ${more}
        float spin(vec2 p){ return 6.2832*fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`)
      .replace("#include <aomap_fragment>", near ? `{ float near=1.; vec3 p=vHere; ${near} reflectedLight.indirectDiffuse*=near; reflectedLight.indirectSpecular*=near; reflectedLight.directDiffuse*=mix(1.,near,.35); }` : "")
      .replace("#include <opaque_fragment>", mirror ? `if(vSide.y>.9){
          vec2 q=vGlass.xy/vGlass.w; float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.),turn=spin(gl_FragCoord.xy); vec4 seen=vec4(0.);
          for(float i=0.;i<4.;i++){ float a=turn+i*2.4; seen+=texture2D(uSeen,(q+vec2(cos(a),sin(a))*(i+.6)*.0011)*uSeenAt,1.); }
          seen*=.25; vec3 c=seen.rgb/max(seen.a,.001);
          outgoingLight=mix(outgoingLight,c*c*(c*.305+.695),seen.a*${strong.toFixed(2)}*(.13+.87*pow(1.-nv,4.)));
        }\n#include <opaque_fragment>` : "#include <opaque_fragment>");
  };
  const key = `polish${near}${more}${mirror ? strong : "-"}`, was = m.customProgramCacheKey;
  m.customProgramCacheKey = () => was.call(m) + key;
  return m;
}

// What a level top sees when it looks up. draw() takes the picture, from where the camera would be below the top; `only` are the
// things that stand on it.
export class Mirror {
  constructor() {
    this.target = picture({ samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.PerspectiveCamera();
    this.u = { uSeen: { value: this.target.texture }, uGlass: { value: new THREE.Matrix4() }, uSeenAt: { value: new THREE.Vector2(1, 1) } };
    this.size = new THREE.Vector2();
    this.flip = new THREE.Matrix4();
  }
  draw(renderer, scene, cam, high, hidden) {
    const { target, cam: c, u, size } = this, ground = scene.background, alpha = renderer.getClearAlpha(), k = SHARE * (thrift.on ? 0.7 : 1);
    renderer.getDrawingBufferSize(size);
    const w = Math.ceil(size.x * SHARE), h = Math.ceil(size.y * SHARE), x = Math.ceil(size.x * k), y = Math.ceil(size.y * k);
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    target.viewport.set(0, 0, x, y);
    u.uSeenAt.value.set(x / w, y / h);
    /* the camera as it is seen in the top: the same place with its height turned round */
    cam.updateMatrixWorld();
    c.matrixAutoUpdate = false;
    c.matrixWorld.copy(cam.matrixWorld).premultiply(this.flip.makeScale(1, -1, 1).setPosition(0, 2 * high, 0)).multiply(this.flip.makeScale(1, -1, 1));       // turned round twice, so that no shape is inside out
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.matrixWorldAutoUpdate = false;
    c.projectionMatrix.copy(cam.projectionMatrix);
    c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    /* seen from below, up is down in the picture; the view that belongs to it is not in the middle when the stage goes on below the window */
    const e = c.projectionMatrix.elements;
    e[9] = -e[9];
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    u.uGlass.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const seen = hidden.map((o) => o.visible);
    hidden.forEach((o) => { o.visible = false; });
    scene.background = null;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    renderer.render(scene, c);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0, alpha);
    scene.background = ground;
    hidden.forEach((o, i) => { o.visible = seen[i]; });
  }
}

// Light that can be seen in the air: a round beam from the sun `key` onto the place `on`. At every pixel it goes through the beam
// in steps and asks the shadow map which of them are in the light.
const STEPS = touchUI ? 6 : 10;
export function beam(key, { wide, long, floor }) {
  const way = key.position.clone().sub(key.target.position).normalize();
  const u = { uMap: { value: null }, uTo: { value: null }, uWay: { value: way }, uTint: { value: new THREE.Color("#ffe9d6") }, uPower: { value: 0 }, uTime: { value: 0 }, uSteps: { value: STEPS } };
  const m = new THREE.Mesh(new THREE.CylinderGeometry(wide, wide, long, 40).translate(0, long / 2 - 1, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
    fragmentShader: `#include <packing>
      varying vec3 w; uniform sampler2D uMap; uniform mat4 uTo; uniform vec3 uWay,uTint; uniform float uPower,uTime,uSteps;
      float cell(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float mist(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(cell(i),cell(i+vec3(1,0,0)),f.x),mix(cell(i+vec3(0,1,0)),cell(i+vec3(1,1,0)),f.x),f.y),mix(mix(cell(i+vec3(0,0,1)),cell(i+vec3(1,0,1)),f.x),mix(cell(i+vec3(0,1,1)),cell(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        vec3 d=normalize(w-cameraPosition),q=d-uWay*dot(d,uWay),o=w-uWay*dot(w,uWay);
        float a=dot(q,q),b=dot(o,q),far=max(0.,-2.*b/max(a,1e-4));                       // how far it is to the other side of the beam
        if(d.y<0.) far=min(far,(${floor.toFixed(2)}-w.y)/d.y);
        far=min(far,${(wide * 5).toFixed(1)});
        float gap=far/uSteps,s=gap*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),sum=0.;
        for(float i=0.;i<uSteps;i++,s+=gap){
          vec3 p=w+d*s; vec3 off=p-uWay*dot(p,uWay); vec4 m=uTo*vec4(p,1.);
          float lit=step(m.z-.002,unpackRGBAToDepth(texture2D(uMap,m.xy))),e=max(0.,1.-dot(off,off)/${(wide * wide).toFixed(3)});
          sum+=lit*e*(.55+.9*mist(p*1.7+vec3(uTime*.05,-uTime*.09,uTime*.03)))*smoothstep(${(long * 0.62).toFixed(2)},.2,dot(p,uWay));
        }
        gl_FragColor=vec4(uTint*uPower*sum*gap,1.);
      }`
  }));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
  m.renderOrder = 3;
  m.frustumCulled = false;
  // before it is drawn: the shadow map belongs to the light
  m.ready = (power, t) => {
    const { map, matrix } = key.shadow;
    m.visible = power > 0.001;
    u.uMap.value = map && map.texture;
    u.uTo.value = matrix;
    u.uPower.value = power;
    u.uTime.value = t;
    u.uSteps.value = thrift.on ? STEPS - 2 : STEPS;
  };
  return m;
}
