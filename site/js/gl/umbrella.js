// Umbrellas of pleated paper, dyed in two colours, open, with a little snow on them. They all share their shapes.
import * as THREE from "../vendor/three.module.min.js";
import { painted, sheet } from "./surface.js";

const RIBS = 32, TAU = Math.PI * 2;
export const WIDE = 2.1;                 // how far the paper reaches
const TOP = 0.9, SLOPE = Math.atan2(TOP, WIDE), RIB = Math.hypot(TOP, WIDE);
export const STICK = 2.5;                // how long the stick is below the edge of the paper

// What is dyed: w is 1 where the second colour goes, l the way from the middle to the edge, a the turn
const DYE = {
  eye: "w=smoothstep(.6,.605,l)*smoothstep(.85,.845,l);",
  ring: "w=smoothstep(.29,.295,l)*smoothstep(.43,.425,l)+smoothstep(.935,.94,l);",
  star: "w=smoothstep(.0,.015,l-(.55+.12*sin(a*7.)))*smoothstep(.925,.92,l);",
  rim: "w=max(smoothstep(.8,.805,l),smoothstep(.74,.745,l)*smoothstep(.765,.76,l));",
  plain: "w=smoothstep(.96,.965,l);"
};
const SNOW = "smoothstep(.5,.6,fb(vec3(p.xz*1.25,uSeed))+(.5-length(p.xz)/2.1)*.62)";
const paint = (dye) => `
  float a=atan(p.x,p.z),l=length(p.xz)/${WIDE.toFixed(1)},w=0.,out_=gl_FrontFacing?1.:-1.;${DYE[dye]}
  c=mix(c,uDye,clamp(w,0.,1.));
  float z=max(l,.12),k=smoothstep(1.-.04/z,1.-.014/z,abs(fract(a*${RIBS}./6.28318)-.5)*2.),f=vn(p*vec3(46.,16.,46.));       // k: along a rib, f: the fibres of the paper
  c*=(.94+.1*fb(p*4.))*(.96+.07*f);
  c=mix(c,c*.58,k*.6*step(0.,out_));
  c*=1.-.3*smoothstep(.012,.0,abs(l-.975));
  e=c*uGlow*.2;
  float s=${SNOW}*step(0.,out_);
  c=mix(c,vec3(.93,.9,.89),s);
  e*=1.-s;
  h=mix(k*.012*out_+f*.002,s*.03+vn(p*24.)*.004,s);
  r=mix(r,.95,s);`;

// the paper hangs in a fold from rib to rib
function pleats() {
  const c = Math.cos(SLOPE), s = Math.sin(SLOPE);
  return sheet(RIBS * 6, 20, (u, v, out) => {
    const fold = 1 - Math.abs(((u * RIBS) % 1) - 0.5) * 2, long = v * RIB * (1 - (1 - (1 - fold) ** 2) * 0.03 * v), deep = 0.045 * v * fold;
    const r = Math.max(0.03, long * c + 0.02 - deep * s);
    out[0] = Math.sin(u * TAU) * r;
    out[1] = TOP - long * s - deep * c + 0.09 * Math.sin(Math.PI * v);
    out[2] = Math.cos(u * TAU) * r;
  }, true);
}
// turned on a wheel, from [radius, height] at the top to the bottom
const turned = (points) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(points.length * 4).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)).reverse(), 28);

// Returns a maker: make([paper, dye, pattern], seed) is a group with the middle of the paper's edge at its origin.
// .paper.material.uniforms.uGlow makes it shine a little.
export function umbrellas() {
  const canopy = pleats(), pole = new THREE.CylinderGeometry(0.05, 0.055, STICK + TOP, 14).translate(0, (TOP - STICK) / 2, 0);
  const cap = turned([[0, 1.3], [0.05, 1.28], [0.075, 1.16], [0.12, 1.03], [0.25, 0.9], [0.29, 0.79]]);
  const wood = new THREE.MeshStandardMaterial({ color: "#3a1a16", roughness: 0.6 });
  return ([paper, dye, pattern], seed) => {
    const g = new THREE.Group(), glow = { value: 0 };
    const skin = painted(paper, { paint: paint(pattern), shape: `{vec3 p=position;transformed.y+=${SNOW}*.13;}`, uniforms: { uDye: { value: new THREE.Color(dye) }, uSeed: { value: seed }, uGlow: glow }, roughness: 0.62, side: THREE.DoubleSide });
    g.paper = new THREE.Mesh(canopy, skin);
    g.add(g.paper, new THREE.Mesh(pole, wood), new THREE.Mesh(cap, wood));
    g.children.forEach((m) => { m.castShadow = true; m.receiveShadow = m !== g.paper; });      // its own shadow would make dots of the ribs
    return g;
  };
}
