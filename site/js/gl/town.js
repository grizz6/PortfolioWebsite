// The neighbourhood around the rooms on Projects: grass, a street, houses, trees and bushes. There is as much of it as
// fits between the rooms and the words, on any screen; what is far away fades into the light of the morning.
import * as THREE from "../vendor/three.module.min.js";
import { painted } from "./surface.js";
import { kit } from "./acts.js";
import { clamp, hash, smooth } from "../util.js";

const WINE = "#6d0c1b", CREAM = "#f4e8e0", WHITE = "#fbf5ef", BLUSH = "#e7ab9b", GOLD = "#e59a34", INK = "#1d0f12", BARK = "#6a4a3b";
const LEAVES = ["#d99a35", "#c4662c", "#9c2430", "#e0b04a", "#a8a24e", "#cf7f5c", "#8f9447", "#b83a2e"], GREENS = ["#8f9447", "#7d8540", "#a8a24e", "#9c8f3f"];
const dice = (n) => { let i = n * 97; return () => hash(i++, n); };

/* A twig full of leaves, drawn twice: how light each leaf is, and where there are any. */
function twig() {
  const both = ["#a0a0a0", "#000"].map((ground, k) => {
    const c = document.createElement("canvas"), x = c.getContext("2d"), r = dice(17);
    c.width = c.height = 256;
    x.fillStyle = ground;
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 74; i++) {
      const a = r() * 6.3, far = 104 * Math.sqrt(r()), long = 17 + r() * 9, wide = long * (0.42 + r() * 0.16), light = 0.5 + i / 74 * 0.42 + r() * 0.08, turn = a + (r() - 0.5) * 2.2;
      x.save();
      x.translate(128 + Math.cos(a) * far, 128 + Math.sin(a) * far);
      x.rotate(turn);
      x.beginPath();
      x.moveTo(-long, 0);
      x.bezierCurveTo(-long * 0.4, -wide * 1.35, long * 0.4, -wide, long, 0);
      x.bezierCurveTo(long * 0.4, wide, -long * 0.4, wide * 1.35, -long, 0);
      const g = Math.round(light * 255);
      x.fillStyle = k ? "#fff" : `rgb(${g},${g},${g})`;
      x.fill();
      if (!k) { x.strokeStyle = "rgba(0,0,0,.28)"; x.lineWidth = 1.4; x.stroke(); x.beginPath(); x.moveTo(-long, 0); x.lineTo(long * 0.8, 0); x.stroke(); }
      x.restore();
    }
    return new THREE.CanvasTexture(c);
  });
  both.forEach((t) => { t.anisotropy = 4; });
  both[0].colorSpace = THREE.SRGBColorSpace;
  return { map: both[0], alphaMap: both[1], alphaTest: 0.42 };
}

/* n twigs in clouds around the ends of the branches. Each catches the light as the whole crown does. */
function crown(seed, n, blobs, size, lie = 0) {
  const r = dice(seed), place = [], normal = [], colour = [], uv = [], order = [], p = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3();
  const any = (o) => { const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); return o.set(Math.cos(a) * s, z, Math.sin(a) * s); };
  const middle = blobs.reduce((s, b) => s.add(q.set(b[0], b[1], b[2])), new THREE.Vector3()).divideScalar(blobs.length), wide = Math.max(...blobs.map((b) => Math.hypot(b[0], b[1] - middle.y, b[2]) + b[3]));
  const leaf = (at, face, big, light, part) => {
    any(u).cross(face).normalize();
    v.crossVectors(face, u);
    const k = place.length / 3, warm = (r() - 0.5) * 0.3, cu = part ? 0.2 + r() * 0.6 : 0.5, cv = part ? 0.2 + r() * 0.6 : 0.5, su = part || 0.5;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { place.push(at.x + (u.x * a + v.x * b) * big, at.y + (u.y * a + v.y * b) * big, at.z + (u.z * a + v.z * b) * big); normal.push(q.x, q.y, q.z); colour.push(light, light * (1 + warm), light * (1 + warm * 0.5)); uv.push(cu + a * su, cv + b * su); }
    order.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (let i = 0; i < n; i++) {
    const b = blobs[i % blobs.length], out = 0.45 + 0.5 * Math.sqrt(r());
    any(d);
    p.set(b[0] + d.x * b[3] * out, b[1] + d.y * b[3] * out * 0.86, b[2] + d.z * b[3] * out);
    q.copy(p).sub(middle).divideScalar(wide);
    const deep = clamp(q.length() * 1.2);                 // inside it is darker, and so it is below
    q.multiplyScalar(1.1).addScaledVector(d, 0.6);
    q.y += 0.2;
    q.normalize();
    any(u).multiplyScalar(0.8).add(d).normalize();
    leaf(p, u.clone(), size * (0.75 + r() * 0.5), (0.62 + 0.5 * smooth(deep) + 0.2 * q.y) * (0.9 + r() * 0.24));
  }
  for (let i = 0; i < lie; i++) {                          // some have come down
    const a = r() * Math.PI * 2, s = 0.1 + 0.95 * Math.sqrt(r());
    q.set(0, 1, 0);
    p.set(Math.cos(a) * s, 0.012 + r() * 0.01, Math.sin(a) * s);
    leaf(p, d.set((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize().clone(), 0.035, 1.05 + r() * 0.3, 0.09);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(order);
  return g;
}
// two kinds of trees: a wide one and a tall one
const cloud = (seed, n, y, wide, high, big) => { const r = dice(seed); return Array.from({ length: n }, (_, i) => { const h = 1 - 2 * (i + 0.5) / n, a = i * 2.4 + r() * 0.5, s = Math.sqrt(1 - h * h) * wide * (0.8 + r() * 0.3); return [Math.cos(a) * s, y + h * high, Math.sin(a) * s, big * (0.82 + r() * 0.36)]; }); };
const KINDS = [cloud(31, 15, 1.75, 0.52, 0.5, 0.34), cloud(47, 14, 1.72, 0.31, 0.72, 0.29)];
function trunk(tops) {
  const k = kit(), limb = (a, b, r0, r1) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, 9, 1).translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); k.add(g, BARK, a); };
  limb([0, -0.05, 0], [0.03, 0.6, 0], 0.085, 0.062);
  limb([0.03, 0.58, 0], [0, 1.25, 0.02], 0.063, 0.045);
  for (const [x, y, z] of tops) limb([0.01, 1.05 + (y - 1.6) * 0.25, 0.01], [x * 0.9, y, z * 0.9], 0.034, 0.01);
  return k.done();
}

/* a house, 4 wide */
function cottage(seed) {
  const k = kit(), r = dice(seed), w = 4, d = 3, h = 1.75, up = 1.35, wall = ["#f0dfcf", "#e6b9a6", "#e8cf9f", "#efe4d8"][seed % 4], roof = [WINE, "#7b3a2c", "#57303a", "#8c3b2c"][(seed * 3 + 1) % 4], out = 0.28;
  const end = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [d / 2, h], [0, h + up], [-d / 2, h]].map((p) => new THREE.Vector2(...p)));
  k.add(new THREE.ExtrudeGeometry(end, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), wall, [0, 0, 0], [0, Math.PI / 2, 0]);
  for (let y = 0.14; y < h; y += 0.135) k.box(w + 0.02, 0.012, d + 0.02, [wall, 0.86], [0, y, 0]);
  const a = Math.atan2(up, d / 2), long = Math.hypot(up, d / 2) + out, rows = 9;
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const u = (i + 0.5) / rows * long;
    for (let n = 14, j = i % 2 ? -0.5 : 0, t = (w + 0.5) / n; j < n; j++) {
      const from = Math.max(0, j) * t, to = Math.min(n, j + 1) * t;
      k.box(to - from - 0.012, 0.045, long / rows + 0.05, [roof, 0.78 + r() * 0.42], [(from + to) / 2 - (w + 0.5) / 2, h + up - u * Math.sin(a) + 0.05, s * u * Math.cos(a)], [s * (a - 0.07), 0, 0]);
    }
  }
  for (const s of [-1, 1]) k.box(w + 0.46, 0.03, long, [roof, 0.6], [0, h + up - long / 2 * Math.sin(a) + 0.018, s * long / 2 * Math.cos(a)], [s * a, 0, 0]);
  k.box(w + 0.52, 0.07, 0.12, roof, [0, h + up + 0.06, 0], undefined, 0.02);
  const pane = (x, y, z, ww, hh, side = 0) => {
    const c = Math.cos(side), s = Math.sin(side), at = (a, b, o) => [x + a * c + o * s, y + b, z - a * s + o * c], t = [0, side, 0];
    k.box(ww + 0.14, hh + 0.14, 0.05, WHITE, at(0, 0, 0.01), t);
    k.box(ww, hh, 0.03, ["#f3bd72", 1.15 + r() * 0.35], at(0, 0, 0.03), t);
    k.box(0.035, hh, 0.02, WHITE, at(0, 0, 0.05), t); k.box(ww, 0.035, 0.02, WHITE, at(0, hh * 0.12, 0.05), t);
    k.box(ww + 0.24, 0.05, 0.13, WHITE, at(0, -hh / 2 - 0.08, 0.05), t);
  };
  const door = seed % 2 ? 0.85 : -0.85, z = d / 2;
  pane(-door - 0.45 * Math.sign(-door) + 0.55, 0.98, z, 0.52, 0.72);
  pane(-door - 0.45 * Math.sign(-door) - 0.45, 0.98, z, 0.52, 0.72);
  pane(-w / 2, 1.0, 0.25, 0.55, 0.72, -Math.PI / 2); pane(w / 2, 1.0, 0.25, 0.55, 0.72, Math.PI / 2);
  pane(-w / 2, 2.15, 0, 0.45, 0.45, -Math.PI / 2); pane(w / 2, 2.15, 0, 0.45, 0.45, Math.PI / 2);
  k.box(0.74, 1.42, 0.08, WHITE, [door, 0.75, z + 0.01]); k.box(0.58, 1.28, 0.05, seed % 3 ? WINE : INK, [door, 0.7, z + 0.05], undefined, 0.01); k.box(0.05, 0.05, 0.05, GOLD, [door + 0.2, 0.7, z + 0.09], undefined, 0.02);
  /* a porch, a gable above it, and a chimney */
  k.box(1.35, 0.1, 0.75, "#d9c4b2", [door, 0.05, z + 0.38]); k.box(1.0, 0.06, 0.3, "#cdb6a4", [door, 0.02, z + 0.88]);
  for (const s of [-1, 1]) k.box(0.075, 1.5, 0.075, WHITE, [door + s * 0.58, 0.8, z + 0.68]);
  for (const s of [-1, 1]) k.box(0.92, 0.06, 0.95, roof, [door + s * 0.36, 1.78, z + 0.4], [0, 0, -s * 0.62], 0.012);
  k.box(1.3, 0.09, 0.09, WHITE, [door, 1.53, z + 0.72]);
  k.box(0.36, 1.25, 0.36, "#a4574a", [-door * 1.5, h + up - 0.05, -0.35]); k.box(0.44, 0.08, 0.44, "#8b4338", [-door * 1.5, h + up + 0.58, -0.35]);
  const m = k.done();
  m.castShadow = true;
  return m;
}

/* blades of grass that stand out of the lawn, some with a flower */
function tuft(seed, flowers) {
  const r = dice(seed), place = [], normal = [], colour = [], tri = (a, b, c, col) => { for (const q of [a, b, c]) { place.push(...q); normal.push(0, 1, 0); colour.push(...(q === c && !flowers ? col.map((x) => x * 1.2) : col)); } };
  for (let i = 0; i < 15; i++) {
    const a = r() * 6.3, far = 0.085 * Math.sqrt(r()), x = Math.cos(a) * far, z = Math.sin(a) * far, h = 0.028 + r() * 0.04, lean = 0.015 + r() * 0.03, t = r() * 3.1, w = 0.006, g = 0.86 + r() * 0.3;
    tri([x - Math.cos(t) * w, 0, z - Math.sin(t) * w], [x + Math.cos(t) * w, 0, z + Math.sin(t) * w], [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean], flowers ? [0.36 * g, 0.4 * g, 0.13 * g] : [g, g, g * 0.92]);
  }
  for (let i = 0; i < flowers; i++) {
    const a = r() * 6.3, far = 0.11 * Math.sqrt(r()), x = Math.cos(a) * far, z = Math.sin(a) * far, h = 0.07 + r() * 0.04;
    for (let n = 0; n < 5; n++) { const b = n * Math.PI * 0.4 + i, c = b + 0.95; tri([x, h, z], [x + Math.cos(c) * 0.02, h + 0.004, z + Math.sin(c) * 0.02], [x + Math.cos(b) * 0.02, h + 0.004, z + Math.sin(b) * 0.02], [1, 0.97, 0.9]); }
    tri([x - 0.006, h + 0.004, z + 0.006], [x + 0.007, h + 0.004, z + 0.004], [x, h + 0.005, z - 0.008], [0.9, 0.52, 0.09]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  return g;
}

/* what stands in the street and along the path */
function lantern() {
  const k = kit(), rod = (r0, r1, h, y, c = INK) => k.add(new THREE.CylinderGeometry(r1, r0, h, 14), c, [0, y, 0]);
  rod(0.075, 0.06, 0.1, 0.05); rod(0.045, 0.036, 0.22, 0.2); rod(0.022, 0.018, 1.35, 0.95); rod(0.045, 0.045, 0.02, 1.63);
  rod(0.05, 0.085, 0.19, 1.735, ["#ffdca6", 1.5]);
  for (let i = 0; i < 4; i++) k.box(0.008, 0.2, 0.008, INK, [Math.cos(i * 1.571) * 0.07, 1.735, Math.sin(i * 1.571) * 0.07], [Math.sin(i * 1.571) * 0.18, 0, -Math.cos(i * 1.571) * 0.18]);
  rod(0.105, 0.02, 0.09, 1.875); k.add(new THREE.SphereGeometry(0.02, 10, 8), INK, [0, 1.935, 0]);
  return k.done().geometry;
}
function bench() {
  const k = kit();
  for (let i = 0; i < 4; i++) k.box(1.1, 0.026, 0.085, ["#a9764c", 0.9 + hash(i, 4) * 0.2], [0, 0.41, -0.15 + i * 0.1], undefined, 0.006);
  for (let i = 0; i < 3; i++) k.box(1.1, 0.08, 0.024, ["#a9764c", 0.9 + hash(i, 5) * 0.2], [0, 0.52 + i * 0.105, -0.225 - i * 0.03], [-0.25, 0, 0], 0.006);
  for (const s of [-1, 1]) {
    k.box(0.035, 0.41, 0.04, INK, [s * 0.44, 0.2, 0.13]); k.box(0.035, 0.82, 0.04, INK, [s * 0.44, 0.4, -0.245], [-0.16, 0, 0]);
    k.box(0.035, 0.03, 0.42, INK, [s * 0.44, 0.385, -0.03]); k.box(0.04, 0.025, 0.36, INK, [s * 0.5, 0.6, -0.04], undefined, 0.01); k.box(0.03, 0.2, 0.03, INK, [s * 0.5, 0.5, 0.12]);
  }
  return k.done().geometry;
}
// an old small car, 2.7 long; it drives to the right
function car() {
  const k = kit(), side = (pts, wide, c, bevel) => {
    const s = new THREE.Shape();
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((q) => (q.length > 2 ? s.quadraticCurveTo(...q) : s.lineTo(...q)));
    k.add(new THREE.ExtrudeGeometry(s, { depth: wide - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -wide / 2 + bevel), c, [0, 0, 0]);
  }, C = "#7e1626";
  side([[-1.3, 0.24], [-1.38, 0.5, -1.22, 0.66], [-1.0, 0.74, -0.7, 0.74], [0.62, 0.74], [1.12, 0.72, 1.28, 0.52], [1.36, 0.38, 1.3, 0.24]], 1.14, C, 0.1);
  side([[-0.92, 0.7], [-0.78, 1.12, -0.46, 1.18], [0, 1.24, 0.26, 1.16], [0.5, 1.04, 0.72, 0.7]], 0.98, CREAM, 0.1);
  side([[-0.77, 0.74], [-0.66, 1.05, -0.42, 1.09], [-0.12, 1.11], [-0.12, 0.74]], 1.0, "#3a2a2c", 0.02); side([[-0.04, 0.74], [-0.04, 1.11], [0.2, 1.1], [0.36, 1.02, 0.54, 0.74]], 1.0, "#3a2a2c", 0.02);
  k.box(0.02, 0.34, 0.76, "#3a2a2c", [0.545, 0.92, 0], [0, 0, 0.72]); k.box(0.02, 0.3, 0.7, "#3a2a2c", [-0.83, 0.93, 0], [0, 0, -0.42]);
  for (const x of [-0.8, 0.78]) for (const s of [-1, 1]) {
    k.add(new THREE.CylinderGeometry(0.255, 0.255, 0.17, 28), INK, [x, 0.25, s * 0.5], [Math.PI / 2, 0, 0]);
    k.add(new THREE.CylinderGeometry(0.15, 0.15, 0.176, 24), CREAM, [x, 0.25, s * 0.5], [Math.PI / 2, 0, 0]);
    k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.184, 16), "#a99b92", [x, 0.25, s * 0.5], [Math.PI / 2, 0, 0]);
  }
  k.box(0.09, 0.07, 1.16, "#d9cdc4", [1.34, 0.3, 0], undefined, 0.025); k.box(0.09, 0.07, 1.16, "#d9cdc4", [-1.37, 0.3, 0], undefined, 0.025);
  for (const s of [-1, 1]) { k.add(new THREE.SphereGeometry(0.085, 16, 12), ["#ffeccb", 1.3], [1.27, 0.52, s * 0.4]); k.box(0.03, 0.09, 0.07, "#b3202f", [-1.34, 0.52, s * 0.44], undefined, 0.01); k.box(2.1, 0.022, 0.012, "#d9cdc4", [0, 0.56, s * 0.568]); k.box(0.1, 0.02, 0.02, "#d9cdc4", [-0.02, 0.66, s * 0.57]); for (const x of [-0.72, 0.14, 0.6]) k.box(0.008, 0.36, 0.006, "#3a0a12", [x, 0.52, s * 0.571]); }
  return k.done().geometry;
}

const GRASS = `vec2 q=p.xz,o=mat2(.82,.57,-.57,.82)*q,w2=mat2(.31,.95,-.95,.31)*q; float a=vn(vec3(o.x*.17,1.,o.y*.23)),b=vn(vec3(w2.x*1.1,4.,w2.y*.9)),n=vn(vec3(o.x*6.3,2.,o.y*5.1)),g=vn(vec3(w2.x*17.,2.,w2.y*15.)),f=dice(vec3(floor(o.x*70.),7.,floor(o.y*70.))),near=smoothstep(.9,.2,length(fwidth(q))*17.);
  c=mix(uGreen,uDry,smoothstep(.28,.78,a*.7+b*.3));
  c*=.9+.12*n+(.16*g+.06*f)*near;
  h=(n*.03+g*.022*near);
  float px=fwidth(q.y)*.8,way=abs(q.y-uRoad.x-uRoad.y*sin(q.x*.085)),w=uRoad.z;
  if(way<w*2.){
    float walk=smoothstep(px,-px,way-w*1.5),kerb=smoothstep(px,-px,way-w*1.06),road=smoothstep(px,-px,way-w),dash=smoothstep(px,-px,way-w*.035)*step(.5,fract(q.x*.34)),slab=.86+.14*smoothstep(.01,.03,abs(fract(q.x*.8)-.5));
    c=mix(c,vec3(.72,.62,.55)*(.95+.08*n)*slab,walk); c=mix(c,vec3(.8,.72,.65),kerb); c=mix(c,vec3(.36,.29,.28)*(.92+.1*n+.06*f*near),road); c=mix(c,vec3(.86,.78,.68),dash*.8); h*=1.-walk;
  }
  // the path in front: flat stones with grass between them
  way=abs(q.y-uPath.x-uPath.y*sin(q.x*.21+1.)); w=uPath.z;
  if(way<w*1.3){
    vec2 t=q*3.3,id=floor(t),own; float d1=9.,d2=9.;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ vec2 k=id+vec2(i,j),v=k+.5+.72*(vec2(dice(vec3(k,3.)),dice(vec3(k,8.)))-.5)-t; float d=dot(v,v); if(d<d1){ d2=d1; d1=d; own=k; } else if(d<d2) d2=d; }
    float edge=sqrt(d2)-sqrt(d1),stone=smoothstep(.07,.13+px*3.,edge)*smoothstep(w*1.12,w*.98-px,way+.05*(vn(vec3(q*7.,1.))-.5)); id=own;
    c=mix(c,mix(vec3(.70,.60,.52),vec3(.82,.73,.64),dice(vec3(id,9.)))*(.93+.1*n+.05*g*near),stone); h=mix(h,.018,stone);
  }
  float cloud=smoothstep(.45,.85,vn(vec3(q.x*.05-uT*.03,uT*.01,q.y*.09)));
  c*=1.-cloud*vec3(.13,.12,.09);`;

const MOST = { trees: 24, bushes: 34, houses: 6, tufts: 1500, flowers: 90, lamps: 8, benches: 2 };
const SWING = 0.7;                       // how far the road turns to each side
export function* town() {
  const g = new THREE.Group(), uT = { value: 0 }, uWind = { value: 0 }, uRoad = { value: new THREE.Vector3(1e4, SWING, 1.25) }, uPath = { value: new THREE.Vector3(1e4, 0.18, 0.36) }, one = new THREE.Matrix4(), q = new THREE.Quaternion(), dry = new THREE.Color("#cfc184"), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 300).rotateX(-Math.PI / 2).translate(0, 0, -90), painted("#ffffff", { roughness: 1, envMapIntensity: 1.1, paint: GRASS, uniforms: { uT, uRoad, uPath, uGreen: { value: new THREE.Color("#a9b06a") }, uDry: { value: new THREE.Color("#cdbf83") } } }));
  ground.receiveShadow = true;
  // leaves move a little, each in its own time, and more when it blows
  const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 1.1, ...twig() });        // they face outward: those behind the crown are not drawn
  // both sides of a blade of grass are lit alike
  const flat = (o) => { o.fragmentShader = o.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0")); };
  leafy.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, { uT, uWind });
    o.vertexShader = o.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT,uWind;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz; float high=smoothstep(.05,1.4,position.y), gust=.35+uWind;
      transformed.x+=high*gust*(.045*sin(uT*1.1+root.x*.6+root.z*.3)+.02*sin(uT*2.7+position.y*3.+root.x)+.014*sin(uT*7.+position.x*31.+position.z*23.));
      transformed.z+=high*gust*(.02*sin(uT*1.4+root.z)+.014*sin(uT*6.1+position.y*29.+position.x*17.));`);
  };
  leafy.customProgramCacheKey = () => "leaves";
  const many = (geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  yield;
  const woods = KINDS.map(trunk), wood = woods[0], trees = [];
  for (const [i, tops] of KINDS.entries()) { yield; trees.push(many(crown(5 + i, 680, tops, 0.155, 50), leafy, MOST.trees)); }
  yield;
  const stems = woods.map((w) => many(w.geometry, wood.material, MOST.trees));
  const bushes = many(crown(9, 190, [[0, 0.24, 0, 0.32], [0.32, 0.17, 0.05, 0.25], [-0.3, 0.19, 0.02, 0.27], [0.05, 0.2, 0.22, 0.25]], 0.13, 8), leafy, MOST.bushes);
  const blade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 1.1, side: THREE.DoubleSide });
  blade.onBeforeCompile = flat;
  blade.customProgramCacheKey = () => "blades";
  const tufts = many(tuft(21, 0), blade, MOST.tufts), flowers = many(tuft(22, 5), blade, MOST.flowers), lamps = many(lantern(), wood.material, MOST.lamps), benches = many(bench(), wood.material, MOST.benches), drives = new THREE.Mesh(car(), wood.material);
  tufts.castShadow = flowers.castShadow = bushes.castShadow = false;       // they are too low for one that counts
  drives.castShadow = true;
  drives.visible = false;
  for (const m of [...trees, bushes, tufts]) m.setColorAt(0, c);
  const houses = [];
  for (let i = 0; i < MOST.houses; i++) { yield; houses.push(cottage(i)); }
  yield;
  houses.forEach((h) => { h.material = wood.material; });
  /* what stands far away gets a painted shadow */
  const dark = document.createElement("canvas"), x = dark.getContext("2d");
  dark.width = dark.height = 64;
  const soft = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  soft.addColorStop(0, "#fff"); soft.addColorStop(0.45, "#999"); soft.addColorStop(1, "#000");
  x.fillStyle = soft; x.fillRect(0, 0, 64, 64);
  const shades = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3d2b14", transparent: true, opacity: 0.5, depthWrite: false, alphaMap: new THREE.CanvasTexture(dark) }), MOST.trees * 2 + MOST.bushes + MOST.houses + MOST.benches);
  shades.frustumCulled = false;
  g.add(ground, shades, ...trees, ...stems, bushes, tufts, flowers, lamps, benches, drives, ...houses);

  const lane = (x) => uRoad.value.x + SWING * Math.sin(x * 0.085);       // the middle of the road at x, in metres
  let unit = 2, reach = 0;

  // `free(x, y, w, h, base)` says whether a thing may be seen in that box of the screen, `clear(p, r)` whether it keeps out of the
  // rooms, `on(x, y)` is the place on the ground under a pixel, `px(p)` how many pixels a unit is there, and `size` how large a
  // metre of the rooms is. `road` and `path` are how low on the screen those two are.
  g.fit = function* ({ W, H, top, on, px, free, clear, size, tall, road, path }) {
    const nt = [0, 0];
    let nb = 0, nh = 0, ns = 0, nl = 0, seats = 0, nf = 0, nu = 0;
    const taken = [], r = dice(3);
    const ok = (x, y, w, h, gap) => free(x - w / 2, y - h, w, h, y) && taken.every((t) => Math.abs(t[0] - x) > (t[2] + w) / 2 * (t[4] ? 0.8 : gap) || Math.abs(t[1] - y) > Math.max(4, (t[3] + h) * (t[4] ? 0.4 : 0.13)));
    const spot = (p, w, d) => shades.setMatrixAt(ns++, one.compose(v.set(p.x - w * 0.16, 0.012 * size, p.z - d * 0.12), q.identity(), s.set(w, 1, d)));
    const at = (p, turn, k, high = k) => one.compose(p, q.setFromEuler(e.set(0, turn, 0)), s.set(k, high, k));
    const off = (p, near = 0) => Math.min(Math.abs(p.z / size - lane(p.x / size)) - 1.95, Math.abs(p.z / size - uPath.value.x) - 0.6) > near;       // neither in the road nor on the path
    unit = size;
    ground.scale.setScalar(size);
    uRoad.value.x = road ? on(W * 0.5, road).z / size : 1e4;
    uPath.value.x = path ? on(W * 0.5, path).z / size : 1e4;
    reach = road ? on(W * 1.08, road).x / size + 2 : 0;
    houses.forEach((h) => { h.visible = false; });
    /* houses along the far side of the street */
    for (let i = 0; i < 90 && nh < (tall ? 3 : MOST.houses); i++) {
      const x = (r() * 1.1 - 0.05) * W, b = r();
      const y = tall ? top + b * (H - top) * 0.8 : road * (0.84 + b * 0.05);
      const p = on(x, y), k = size * (tall ? 0.6 : 0.62 - (i % 3) * 0.06), u = px(p) * k, w = 4.6 * u, h = 3.7 * u;      // a smaller one may fit where a large one does not
      if (!free(x - w * 0.36, y - h, w * 0.72, h * 0.9, tall ? 1e9 : y) || !clear(p, 3 * k) || taken.some((t) => Math.abs(t[0] - x) < (t[2] + w) * 0.54 && (road || Math.abs(t[1] - y) < h))) continue;
      taken.push([x, y, w, h, 1]);
      const m = houses[nh++];
      m.visible = true;
      m.position.copy(p);
      m.scale.setScalar(k);
      m.rotation.y = -0.24 + (r() - 0.5) * 0.3;
      spot(p, 6.4 * k, 5.2 * k);
    }
    yield;
    /* lamps along the near side of it */
    for (let i = 0, n = Math.floor(reach / 3.1); road && i < 2 * n && nl < MOST.lamps; i++) {
      const x = (i - n + 0.5) * 3.1 + 0.6, p = v.set(x * size, 0, (lane(x) + 1.55) * size).clone(), k = size * 0.95, u = px(p) * k, y = road + 1.55 * k * px(p) * 0.4;
      if (clear(p, 0.3 * k) && free(W / 2 + p.x * px(p) - 0.2 * u, y - 2 * u, 0.4 * u, 2 * u, y)) lamps.setMatrixAt(nl++, at(p, 0, k));
    }
    for (let i = 0; i < 60 && seats < (tall ? 1 : MOST.benches) && path; i++) {
      const x = (0.06 + r() * 0.88) * W, p = on(x, path), k = size * 0.88;
      p.z = (uPath.value.x + 0.18 * Math.sin(p.x / size * 0.21 + 1) - 0.62) * size;
      const u = px(p) * k, y = path - 0.2 * u;
      if (!ok(x, y, 1.3 * u, 0.9 * u, 3.4) || !clear(p, 0.8 * k)) continue;
      taken.push([x, y, 1.3 * u, 0.9 * u, 1]);
      benches.setMatrixAt(seats++, at(p, (r() - 0.5) * 0.12, k));
      spot(p, 1.6 * k, 0.9 * k);
    }
    for (let i = 0; i < 420 && nt[0] + nt[1] < MOST.trees; i++) {
      const x = (r() * 1.12 - 0.06) * W, y = top + r() * (H * 1.12 - top), p = on(x, y), k = size * (0.8 + r() * 0.45), u = px(p) * k, w = 1.8 * u, h = 2.65 * u;
      if (!off(p) || !clear(p, 1.12 * k) || !ok(x, y, w, h, 0.72)) continue;
      taken.push([x, y, w, h]);
      const m = one.compose(p, q.setFromEuler(e.set((r() - 0.5) * 0.08, r() * 6.3, (r() - 0.5) * 0.08)), s.set(k, k * (0.92 + r() * 0.2), k));
      const kind = r() < 0.6 ? 0 : 1;
      trees[kind].setMatrixAt(nt[kind], m); stems[kind].setMatrixAt(nt[kind], m);
      trees[kind].setColorAt(nt[kind]++, c.set(LEAVES[Math.floor(r() * LEAVES.length)]).multiplyScalar(1.1 + r() * 0.25));
      spot(p, 2.5 * k, 2.1 * k);
    }
    yield;
    for (let i = 0; i < 460 && nb < MOST.bushes; i++) {
      const x = (r() * 1.1 - 0.05) * W, y = top + r() * (H * 1.06 - top), p = on(x, y), k = size * (0.7 + r() * 0.5), u = px(p) * k, w = 1.25 * u, h = 0.58 * u;
      if (!off(p, 0.5) || !clear(p, 0.66 * k) || !ok(x, y, w, h, 0.85) || (path && y > path && Math.abs(x / W - 0.5) < (tall ? 0.2 : 0.4))) continue;
      taken.push([x, y, w, h]);
      bushes.setMatrixAt(nb, at(p, r() * 6.3, k, k * (0.8 + r() * 0.4)));
      bushes.setColorAt(nb++, c.set(r() < 0.75 ? GREENS[Math.floor(r() * GREENS.length)] : LEAVES[Math.floor(r() * LEAVES.length)]).multiplyScalar(1.1 + r() * 0.2));
      spot(p, 1.5 * k, 1.1 * k);
    }
    yield;
    for (let i = 0; i < MOST.tufts * 2 && (nu < MOST.tufts || nf < MOST.flowers); i++) {
      const x = (r() * 1.04 - 0.02) * W, y = top + r() * (H * 1.04 - top), p = on(x, y), k = size * (0.8 + r() * 0.9), bloom = i % 13 === 0;
      if (!off(p, -0.3) || !clear(p, 0.16 * k) || !free(x - 9, y - 9, 18, 12, y)) continue;
      if (bloom && nf < MOST.flowers) flowers.setMatrixAt(nf++, at(p, r() * 6.3, k));
      else if (nu < MOST.tufts) { tufts.setMatrixAt(nu, at(p, r() * 6.3, k)); tufts.setColorAt(nu++, c.set("#a3ad60").lerp(dry, r())); }
    }
    trees.forEach((m, i) => { m.count = stems[i].count = nt[i]; });
    bushes.count = nb; shades.count = ns; lamps.count = nl; benches.count = seats; tufts.count = nu; flowers.count = nf;
    for (const m of [...trees, ...stems, bushes, shades, lamps, benches, tufts, flowers]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  };
  g.tick = (t, wind, still) => {
    uT.value = t;
    uWind.value = wind;
    // now and then a car comes by
    const u = still ? 0.33 : ((t - 2.5) % 24) / 11, x = (u * 2 - 1) * (reach + 1.5);
    drives.visible = reach > 0 && u > 0 && u < 1;
    if (!drives.visible) return;
    drives.position.set(x * unit, 0, (lane(x) + 0.58) * unit);
    drives.rotation.y = -Math.atan(SWING * 0.085 * Math.cos(x * 0.085));
    drives.scale.setScalar(unit * 0.66);
  };
  return g;
}
