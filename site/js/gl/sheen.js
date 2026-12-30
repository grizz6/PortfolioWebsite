// What makes the objects on the pages of the projects sit in their room: a polished top that mirrors what stands on it, and
// less light where things are close together.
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
