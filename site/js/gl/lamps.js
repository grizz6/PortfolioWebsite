// Lamps cost a lot if the graphics card has to work out each of them for everything there is. So whatever is in a room gets
// the light of the lamp in that room and no other, painted into its material: warm, from above.
export const lamps = { value: 0 };       // how bright they are

// The corners of a room get less light, and so does what stands close to its walls or its floor: what a wall takes away is as
// much as the place looks towards it, and less the further it is away.
const CORNERS = `{ vec3 far=vec3(vRoom.x+1.3,max(vRoom.y,0.),vRoom.z+1.18),n=vFace; far=max(far,0.); vec3 off=.62*(.5-.5*n)*exp(-far/vec3(.3,.24,.3));
        #ifndef OPEN\nfloat near=(1.-off.x)*(1.-off.y)*(1.-off.z);\n#else\nfloat near=1.-off.y;\n#endif
        reflectedLight.indirectDiffuse*=near; reflectedLight.directDiffuse*=mix(1.,near,.5); totalEmissiveRadiance*=mix(1.,near,.7); }`;

const AT = "vec3(.1,1.8,.05)";           // where the lamp hangs in a room, see js/gl/rooms.js
// `here`: the points of this thing are given in the metres of the room; anything else, like people, gets it from above. `open`: a
// place without walls
export function indoors(m, here, open) {
  if (open) m.defines = { ...m.defines, OPEN: "" };
  m.onBeforeCompile = (s) => {
    s.uniforms.uLamps = lamps;
    if (here) s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLamp,vRoom,vFace; varying float vFar;").replace("#include <project_vertex>", `#include <project_vertex>\nvRoom=position; vFace=normal; vLamp=(modelViewMatrix*vec4(${AT},1.)).xyz-mvPosition.xyz; vFar=distance(position,${AT});`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uLamps;${here ? "varying vec3 vLamp,vRoom,vFace; varying float vFar;" : ""}`)
      .replace("#include <aomap_fragment>", here ? CORNERS : "")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        ${here ? "float reach=1.5/(1.+vFar*vFar*.75),face=max(0.,dot(normal,normalize(vLamp)));" : "float reach=.82,face=max(0.,dot(normal,vec3(.12,.79,.6)));"}
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.73,.45)*(uLamps*reach*(.2+.95*face));`);
  };
  m.customProgramCacheKey = () => "indoors" + !!here;
  return m;
}
