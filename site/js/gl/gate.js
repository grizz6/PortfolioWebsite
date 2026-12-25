// A gate is what you fall through on the way to the next page: the marble, or the hole in a letter. Open, it
// shows the picture of the storm of ribbons behind it, which grows with it until it fills the screen.
import * as THREE from "../vendor/three.module.min.js";

export const BEND = 0.35;                // how much the rim of the marble bends what is in it

// makes a gate of a mesh. `rx` and `ry` are how far it reaches from its middle; `round` is a ball,
// and `clear` an open hole: nothing of it can be seen until you fall through.
export function gate(mesh, { rx, ry = rx, round = false, clear = false }) {
  const mat = mesh.material, before = mat.onBeforeCompile, u = {
    uGate: { value: null }, uGateOpen: { value: 0 }, uGateAt: { value: new THREE.Vector2() },
    uGateZoom: { value: 1 }, uGateRes: { value: new THREE.Vector2(1, 1) }, uGateRim: { value: 1 }, uGateShare: { value: new THREE.Vector2(1, 1) }
  };
  mat.transparent = clear;
  mat.onBeforeCompile = (s, r) => {
    before.call(mat, s, r);
    Object.assign(s.uniforms, u);
    s.fragmentShader = "uniform sampler2D uGate;uniform float uGateOpen,uGateZoom,uGateRim;uniform vec2 uGateAt,uGateRes,uGateShare;\n"
      + s.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
      ${clear ? "if(uGateOpen<=0.) discard;" : ""}
      if(uGateOpen>0.){ vec2 gq=(gl_FragCoord.xy-uGateAt)/(uGateZoom*uGateRes); float gk=uGateOpen;
        ${round ? "float gn=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.); gq*=1.+" + BEND + "*uGateRim*(1.-gn); gk*=1.-uGateRim*pow(1.-gn,2.5);" : ""}
        vec3 gt=texture2D(uGate,clamp(gq+.5,0.,.999)*uGateShare).rgb;
        gl_FragColor=${clear ? "vec4(gt,gk)" : "vec4(mix(gl_FragColor.rgb,gt,gk),1.)"}; }`);
  };
  mat.customProgramCacheKey = () => "gate" + round + clear + (mat.userData.kind || "");
  mesh.gate = { u, rx, ry, round };
  return mesh;
}
