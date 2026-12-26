// Umbrellas of pleated paper, dyed in two colours, open, with a little snow on them. They all share their shapes.
import * as THREE from "../vendor/three.module.min.js";
import { painted, sheet } from "./surface.js";

const RIBS = 32, TAU = Math.PI * 2;
export const WIDE = 2.1;                 // how far the paper reaches
const TOP = 0.9, SLOPE = Math.atan2(TOP, WIDE), RIB = Math.hypot(TOP, WIDE);
const STICK = 2.5;                // how long the stick is below the edge of the paper

// What is dyed: w is 1 where the second colour goes, l the way from the middle to the edge, a the turn. A line between
// two colours is as soft as a pixel is wide.
const from = (at) => `smoothstep(-px_,px_,l-(${at}))`, band = (a, b) => `${from(a)}*(1.-${from(b)})`;
const DYE = {
  eye: `w=${band(".6", ".85")};`,
  ring: `w=${band(".29", ".43")}+${from(".935")};`,
  star: `w=${band(".55+.12*sin(a*7.)", ".925")};`,
  rim: `w=max(${from(".8")},${band(".74", ".765")});`,
  plain: `w=${from(".96")};`
};
const SNOW = "smoothstep(.5,.6,fb(vec3(p.xz*1.25,uSeed))+(.5-length(p.xz)/2.1)*.62)";
const paint = (dye) => `
  float a=atan(p.x,p.z),l=length(p.xz)/${WIDE.toFixed(1)},w=0.,out_=gl_FrontFacing?1.:-1.,px_=max(.0025,length(fwidth(p.xz))/3.2);${DYE[dye]}
  c=mix(c,uDye,clamp(w,0.,1.));
  float f=vn(p*vec3(46.,16.,46.));                       // the fibres of the paper
  float z=max(l,.12),line=px_*${(RIBS * 3.2 / Math.PI / WIDE).toFixed(2)}/max(l,.1);      // how wide a pixel is there
  float k=smoothstep(1.-.027/z-line,1.-.027/z+line,abs(fract(a*${RIBS}./6.28318)-.5)*2.)*min(1.,.04/z/line);     // along a rib; never thinner than a pixel, but fainter
  c*=(.94+.1*fb(p*4.))*(.96+.07*f);
  c=mix(c,c*.58,k*.6*step(0.,out_));
  c*=1.-.3*smoothstep(.012,.0,abs(l-.975));
  e=c*uGlow*.2;
  float s=${SNOW}*step(0.,out_);
  float lies=smoothstep(0.,.35,s);                       // it covers the paper before it is at its full height
  c=mix(c,vec3(.93,.9,.89),lies);
  e*=1.-lies;
  h=mix(k*.012*out_+f*.002,s*.022+vn(p*24.)*.004,s);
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
