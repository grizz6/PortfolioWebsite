// Threads of ink. Where each one runs is written into a picture of numbers on every frame (x, y, z and how
// thick it is there), and the graphics card makes round, glossy tubes of them.
import * as THREE from "../vendor/three.module.min.js";
import { lacquer } from "./light.js";

const picture = (numbers, w, h) => {
  const t = new THREE.DataTexture(numbers, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
};

// `tints` says which of four colours each thread has; every thread has `n` points and `round` sides,
// of which only the half that faces you is made.
// .at holds the points, .shade the points that cast the shadow, and .eye is where they are seen from.
export function threads(tints, n, round) {
  const many = tints.length, ring = round / 2 + 1, count = many * n * ring, spot = new Float32Array(count * 3), tint = new Float32Array(count), faces = new Uint32Array(many * (n - 1) * (ring - 1) * 6);
  for (let i = 0, v = 0, f = 0; i < many; i++) for (let k = 0; k < n; k++) for (let r = 0; r < ring; r++, v++) {
    spot[v * 3] = k; spot[v * 3 + 1] = i; spot[v * 3 + 2] = r / round * Math.PI * 2;
    tint[v] = tints[i];
    if (k === n - 1 || r === ring - 1) continue;
    faces[f++] = v; faces[f++] = v + ring; faces[f++] = v + 1; faces[f++] = v + 1; faces[f++] = v + ring; faces[f++] = v + ring + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  g.setAttribute("tint", new THREE.BufferAttribute(tint, 1));
  g.setIndex(new THREE.BufferAttribute(faces, 1));

  const at = new Float32Array(many * n * 4), shade = new Float32Array(many * n * 4), atPic = picture(at, n, many), shadePic = picture(shade, n, many);
  const uEye = { value: new THREE.Vector3(0, 0, 9) }, uInk = { value: [0, 1, 2, 3].map(() => new THREE.Color()) };
  const TUBE = `uniform highp sampler2D uAt;uniform vec3 uEye;
    void tube(out vec3 at,out vec3 no){ int k=int(position.x+.5),i=int(position.y+.5);
      vec4 a=texelFetch(uAt,ivec2(max(k-1,0),i),0),b=texelFetch(uAt,ivec2(k,i),0),c=texelFetch(uAt,ivec2(min(k+1,${n - 1}),i),0);
      vec3 d=normalize(c.xyz-a.xyz+vec3(1e-6,0.,0.)),s=cross(d,normalize(uEye-b.xyz)); s=normalize(s+vec3(0.,1e-5,0.));
      no=s*cos(position.z)+cross(s,d)*sin(position.z); at=b.xyz+no*b.w; }\n`;
  const ink = lacquer({ color: "#ffffff" }), dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ink.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uAt: { value: atPic }, uEye, uInk });
    s.vertexShader = "attribute float tint;uniform vec3 uInk[4];varying vec3 vInk;\n" + TUBE + s.vertexShader
      .replace("#include <beginnormal_vertex>", "vec3 at,objectNormal;tube(at,objectNormal);vInk=uInk[int(tint+.5)];")
      .replace("#include <begin_vertex>", "vec3 transformed=at;");
    s.fragmentShader = "varying vec3 vInk;\n" + s.fragmentShader.replace("#include <color_fragment>", "diffuseColor.rgb=vInk;");
  };
  dark.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uAt: { value: shadePic }, uEye });
    s.vertexShader = TUBE + s.vertexShader.replace("#include <begin_vertex>", "vec3 at,no;tube(at,no);vec3 transformed=at;");
  };
  ink.shadowSide = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, ink);
  mesh.customDepthMaterial = dark;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh, at, shade, eye: uEye.value,
    dye(colours) { colours.forEach((c, i) => uInk.value[i].set(c)); },
    moved() { atPic.needsUpdate = shadePic.needsUpdate = true; }
  };
}
