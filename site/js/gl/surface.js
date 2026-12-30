// Surfaces: materials that a small program paints, and shapes that are given point by point. Both use the same soft
// noise, which never changes.
import * as THREE from "../vendor/three.module.min.js";

const rough = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = rough(i, j), q = rough(i, j + 1), top = p + (rough(i + 1, j) - p) * a;
  return top + (q + (rough(i + 1, j + 1) - q) * a - top) * b;
}
// from 0 to 1, with smaller bumps on the larger ones
export const bumps = (x, y) => (noise(x, y) * 4 + noise(x * 2.03 + 7.1, y * 2.03 + 3.7) * 2 + noise(x * 4.1 + 21.5, y * 4.1 + 11.2)) / 7;

// the same for the programs: dice() is a different number at every place, vn() is smooth and fb() has smaller bumps too
const NOISE = `
float dice(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(dice(i),dice(i+vec3(1,0,0)),f.x),mix(dice(i+vec3(0,1,0)),dice(i+vec3(1,1,0)),f.x),f.y),mix(mix(dice(i+vec3(0,0,1)),dice(i+vec3(1,0,1)),f.x),mix(dice(i+vec3(0,1,1)),dice(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec3(7.1,3.7,1.3);a*=.5;}return s/.9375;}
`;
const kind = (v) => (typeof v === "number" ? "float" : v.isTexture ? "sampler2D" : "vec3");

// A material that `paint` draws: it finds the place on the thing in p and may change the colour c, the roughness r, the
// height h, which only the light sees, e, the light it gives off, and near, how much of the light of the room gets there. `shape` moves the points themselves.
export function painted(color, { paint, shape = "", more = "", uniforms = {}, ...rest }) {
  const m = new THREE.MeshStandardMaterial({ color, ...rest }), ask = Object.entries(uniforms).map(([k, u]) => `uniform ${kind(u.value)} ${k};`).join("");
  m.uniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace;${ask}${NOISE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvPlace=position;${shape}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace;${ask}${more}${NOISE}
vec3 tilt(vec3 q,vec3 n,float h){vec3 sx=dFdx(q),sy=dFdy(q),a=cross(sy,n),b=cross(n,sx);float d=dot(sx,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b));}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 p=vPlace,c=diffuseColor.rgb,e=vec3(0.);float r=roughness,h=0.,near=1.;{${paint}}diffuseColor.rgb=c;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=clamp(r,.04,1.);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=tilt(-vViewPosition,normal,h);
        /* bumps smaller than a pixel would glitter: there it is rougher instead */
        vec3 nx=dFdx(normal),ny=dFdy(normal); roughnessFactor=sqrt(min(1.,roughnessFactor*roughnessFactor+min(.2,.5*(dot(nx,nx)+dot(ny,ny)))));")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse*=near;reflectedLight.indirectSpecular*=near;reflectedLight.directDiffuse*=mix(1.,near,.4);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=e;");
  };
  m.customProgramCacheKey = () => paint + shape;
  return m;
}

// nu by nv squares; at(u, v, out) puts the place of each corner in out, u and v run from 0 to 1. `loop`: it closes in u.
export function sheet(nu, nv, at, loop) {
  const place = [], order = [], out = [0, 0, 0], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { at(i / nu, j / nv, out); place.push(...out); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + w; order.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  g.setIndex(order);
  g.computeVertexNormals();
  if (loop) {                            // no seam where the ends meet
    const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) {
      a.fromBufferAttribute(n, j * w).add(b.fromBufferAttribute(n, j * w + nu)).normalize();
      n.setXYZ(j * w, a.x, a.y, a.z);
      n.setXYZ(j * w + nu, a.x, a.y, a.z);
    }
  }
  return g;
}
