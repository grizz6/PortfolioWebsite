// The neighbourhood around the rooms on Projects: grass, a street, houses, trees and bushes. There is as much of it as
// fits between the rooms and the words, on any screen; what is far away fades into the haze. It has the season and the weather
// that js/sky.js finds.
import * as THREE from "../vendor/three.module.min.js";
import { painted } from "./surface.js";
import { kit } from "./acts.js";
import { LEAF, RAIN, SNOW, air } from "./air.js";
import { clamp, hash, lerp, smooth } from "../util.js";

const WINE = "#6d0c1b", CREAM = "#f4e8e0", WHITE = "#fbf5ef", BLUSH = "#e7ab9b", GOLD = "#e59a34", INK = "#1d0f12", BARK = "#6a4a3b";
// what colours the trees have, and the bushes
const LEAVES = {
  blossom: ["#f6c3cf", "#f9d5dc", "#f2a9bb", "#f7cdd6", "#a9c163", "#f4b5c6", "#bccd72", "#f8dbe0"], fresh: ["#9dbb55", "#aac765", "#8bad4c", "#b7cf76", "#93b452", "#a3c05c", "#8fae55", "#8a3444"],
  summer: ["#6f9440", "#7ea24a", "#62883c", "#8aa953", "#739646", "#688d3f", "#84a450", "#77303c"], turning: ["#a9b04e", "#c9a83f", "#8da24a", "#d99a35", "#b5b552", "#c4762f", "#9aa84b", "#a8323a"],
  autumn: ["#d99a35", "#c4662c", "#9c2430", "#e0b04a", "#a8a24e", "#cf7f5c", "#8f9447", "#b83a2e"], rust: ["#a5692f", "#8e4a2c", "#b07a3c", "#9c3a30", "#b5853f", "#85503a", "#a8743c", "#94452f"]
};
LEAVES.bare = LEAVES.rust;
const HEDGE = { blossom: ["#e58aa3", "#f3b4c4", "#93a94e", "#a3b75c", "#84994a"], fresh: ["#d24d6a", "#efa3b8", "#86a04a", "#97b056", "#7a9444"], summer: ["#6b8a40", "#7a9849", "#5f7f3b", "#89a354"], turning: ["#8f9447", "#7d8540", "#a8a24e", "#c08a3a"], autumn: ["#8f9447", "#7d8540", "#a8a24e", "#9c8f3f", "#c4662c"], rust: ["#7c8342", "#6e7539", "#8e8a48"] };
HEDGE.bare = ["#6b7641", "#616d3b", "#7a8148", "#6f6a3e"];
const FIRS = ["#5c7346", "#536a41", "#667c4b"], BLOOMS = ["#fff8ec", "#ffd3dc", "#ffe7a8", "#fff8ec"];
// how green the lawn is: in winter, in autumn and in spring, with the dry patches of each
const LAWN = [["#aba877", "#c6b487"], ["#a9b06a", "#cdbf83"], ["#94b058", "#b3bf6c"]].map((p) => p.map((c) => new THREE.Color(c)));
const dice = (n) => { let i = n * 97; return () => hash(i++, n); };

/* A twig full of leaves, or of needles, drawn twice: how light each leaf is, and where there are any. */
function twig(needles) {
  const both = ["#a0a0a0", "#000"].map((ground, k) => {
    const c = document.createElement("canvas"), x = c.getContext("2d"), r = dice(17);
    c.width = c.height = 256;
    x.fillStyle = ground;
    x.fillRect(0, 0, 256, 256);
    for (let i = 0, n = needles ? 150 : 74; i < n; i++) {
      const a = r() * 6.3, far = 104 * Math.sqrt(r()), long = needles ? 24 + r() * 10 : 17 + r() * 9, wide = long * (needles ? 0.13 : 0.42 + r() * 0.16), light = 0.5 + i / n * 0.42 + r() * 0.08, turn = a + (r() - 0.5) * (needles ? 1.1 : 2.2);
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

// Puts twigs together. `keep` says when one is there: from 0 to 1 those on the tree go one after the other, and from 2 to 3 those
// that lie below it.
function twigs(seed) {
  const r = dice(seed), place = [], normal = [], colour = [], uv = [], keep = [], order = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  const any = (o) => { const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); return o.set(Math.cos(a) * s, z, Math.sin(a) * s); };
  // one at `at` that faces `face`, and is lit as if it faced `q`; of the picture it shows all, or a `part`
  const leaf = (at, face, q, big, light, part) => {
    any(u).cross(face).normalize();
    v.crossVectors(face, u);
    const k = place.length / 3, warm = (r() - 0.5) * 0.3, cu = part ? 0.2 + r() * 0.6 : 0.5, cv = part ? 0.2 + r() * 0.6 : 0.5, su = part || 0.5, mine = r() + (part ? 2 : 0);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { place.push(at.x + (u.x * a + v.x * b) * big, at.y + (u.y * a + v.y * b) * big, at.z + (u.z * a + v.z * b) * big); normal.push(q.x, q.y, q.z); colour.push(light, light * (1 + warm), light * (1 + warm * 0.5)); uv.push(cu + a * su, cv + b * su); keep.push(mine); }
    order.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const done = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("keep", new THREE.Float32BufferAttribute(keep, 1));
    g.setIndex(order);
    return g;
  };
  return { r, any, leaf, done };
}
/* n twigs in clouds around the ends of the branches. Each catches the light as the whole crown does. */
function* crown(seed, n, blobs, size, lie = 0) {
  const { r, any, leaf, done } = twigs(seed), p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), f = new THREE.Vector3();
  const middle = blobs.reduce((s, b) => s.add(q.set(b[0], b[1], b[2])), new THREE.Vector3()).divideScalar(blobs.length), wide = Math.max(...blobs.map((b) => Math.hypot(b[0], b[1] - middle.y, b[2]) + b[3]));
  for (let i = 0; i < n; i++) {
    if (i % 250 === 249) yield;
    const b = blobs[i % blobs.length], out = 0.45 + 0.5 * Math.sqrt(r());
    any(d);
    p.set(b[0] + d.x * b[3] * out, b[1] + d.y * b[3] * out * 0.86, b[2] + d.z * b[3] * out);
    q.copy(p).sub(middle).divideScalar(wide);
    const deep = clamp(q.length() * 1.2);                 // inside it is darker, and so it is below
    q.multiplyScalar(1.1).addScaledVector(d, 0.6);
    q.y += 0.2;
    q.normalize();
    any(f).multiplyScalar(0.8).add(d).normalize();
    leaf(p, f, q, size * (0.75 + r() * 0.5), (0.62 + 0.5 * smooth(deep) + 0.2 * q.y) * (0.9 + r() * 0.24));
  }
  for (let i = 0; i < lie; i++) {                          // some have come down
    const a = r() * Math.PI * 2, s = 0.1 + 0.95 * Math.sqrt(r());
    p.set(Math.cos(a) * s, 0.012 + r() * 0.01, Math.sin(a) * s);
    leaf(p, d.set((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), q.set(0, 1, 0), 0.035, 1.05 + r() * 0.3, 0.09);
  }
  return done();
}
/* a fir: rings of branches that hang down a little, each ring wider than the one above it */
function* fir(seed, rings) {
  const { r, leaf, done } = twigs(seed), p = new THREE.Vector3(), q = new THREE.Vector3(), f = new THREE.Vector3(), out = new THREE.Vector3();
  for (let k = 0; k < rings; k++) {
    if (k % 5 === 4) yield;
    const u = k / (rings - 1), y = 0.42 + u * 2.15, wide = 0.74 * (1 - u) ** 0.86 + 0.03, n = Math.round(8 + 22 * (1 - u));
    for (let i = 0; i < n; i++) for (const s of u > 0.8 ? [1] : [0.55, 1]) {
      const a = (i + (k % 2) / 2 + r() * 0.5) / n * Math.PI * 2, far = wide * s * (0.86 + r() * 0.2);
      out.set(Math.cos(a), 0, Math.sin(a));
      p.copy(out).multiplyScalar(far);
      p.y = y - far * 0.34 + (r() - 0.5) * 0.05;
      f.copy(out).multiplyScalar(0.62).setY(0.75 + (r() - 0.5) * 0.4).normalize();
      q.copy(out).setY(0.55).normalize();
      leaf(p, f, q, 0.15 * (1 - 0.45 * u) * (0.85 + r() * 0.3), (0.5 + 0.55 * s) * (0.86 + r() * 0.26));
    }
  }
  return done();
}
// two kinds of trees: a wide one and a tall one
const cloud = (seed, n, y, wide, high, big) => { const r = dice(seed); return Array.from({ length: n }, (_, i) => { const h = 1 - 2 * (i + 0.5) / n, a = i * 2.4 + r() * 0.5, s = Math.sqrt(1 - h * h) * wide * (0.8 + r() * 0.3); return [Math.cos(a) * s, y + h * high, Math.sin(a) * s, big * (0.82 + r() * 0.36)]; }); };
const KINDS = [cloud(31, 15, 1.75, 0.52, 0.5, 0.34), cloud(47, 14, 1.72, 0.31, 0.72, 0.29)];
function* trunk(tops, seed) {
  const k = kit(), r = dice(seed), limb = (a, b, r0, r1, sides = 9) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, sides, 1, sides < 9).translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); k.add(g, BARK, a); };
  limb([0, -0.05, 0], [0.03, 0.6, 0], 0.085, 0.062);
  limb([0.03, 0.58, 0], [0, 1.25, 0.02], 0.063, 0.045);
  const from = (y) => [0.01, 1.05 + (y - 1.6) * 0.25, 0.01], mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  for (const [x, y, z] of tops) limb(from(y), [x * 0.9, y, z * 0.9], 0.034, 0.01);
  yield;
  const all = k.count();
  /* and what is only seen when the leaves are gone */
  for (const [x, y, z, big] of tops) for (let i = 0; i < 6; i++) {
    const a = from(y), end = [x * 0.9, y, z * 0.9], s = mix(a, end, 0.5 + i * 0.1), l = Math.hypot(...end.map((v, j) => v - a[j])), way = end.map((v, j) => (v - a[j]) / l + (r() - 0.5) * 1.5);
    way[1] += 0.25;
    const t = s.map((v, j) => v + way[j] * big * (0.62 + r() * 0.35));
    limb(s, t, 0.0085, 0.004, 4);
    for (const u of [0.45, 0.75]) { const c = mix(s, t, u); limb(c, c.map((v, j) => v + (way[j] + (r() - 0.5) * 1.7) * big * 0.36), 0.005, 0.0025, 3); }
  }
  yield;
  const full = k.done();
  full.leafy = all;                      // how many points do when it is in leaf
  return full;
}
function pole() { const k = kit(); k.add(new THREE.CylinderGeometry(0.03, 0.075, 0.9, 9).translate(0, 0.4, 0), BARK, [0, 0, 0]); return k.done(); }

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
    k.box(ww, hh, 0.03, ["#f3bd72", 1.25 + r() * 0.35], at(0, 0, 0.03), t);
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
  m.smoke = new THREE.Vector3(-door * 1.5, h + up + 0.64, -0.35);
  /* in December there are small lamps along the roof and a wreath on the door */
  const l = kit();
  for (let i = 0; i < 23; i++) l.box(0.05, 0.065, 0.05, ["#ffdca6", 1.5], [(i - 11) * 0.2, h - 0.2 - (i % 2) * 0.03, d / 2 + out + 0.02]);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) l.box(0.05, 0.065, 0.05, ["#ffdca6", 1.5], [door + s * (0.1 + i * 0.125), 1.98 - i * 0.09, z + 0.9]);
  l.add(new THREE.TorusGeometry(0.13, 0.045, 8, 20), "#4f6a3c", [door, 1.0, z + 0.09]); l.box(0.1, 0.06, 0.04, "#b3202f", [door, 0.89, z + 0.13]);
  m.add((m.festive = l.done()));
  m.festive.castShadow = false;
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

// noise that repeats after 32 steps: a lookup costs far less than working it out
const GRASS = `vec2 q=p.xz,o=mat2(.82,.57,-.57,.82)*q,w2=mat2(.31,.95,-.95,.31)*q; float a=NO(vec2(o.x*.17,o.y*.23)),b=NO(vec2(w2.x*1.1,w2.y*.9)+7.3),n=NO(vec2(o.x*6.3,o.y*5.1)+3.1),g=NO(vec2(w2.x*17.,w2.y*15.)),f=texture2D(uNoise,o*.1367).g,near=smoothstep(.9,.2,length(fwidth(q))*17.);
  c=mix(uGreen,uDry,smoothstep(.28,.78,a*.7+b*.3));
  c*=.9+.12*n+(.16*g+.06*f)*near;
  h=(n*.03+g*.022*near);
  float px=fwidth(q.y)*.8,way=abs(q.y-uRoad.x-uRoad.y*sin(q.x*.085)),w=uRoad.z,hard=0.;
  if(way<w*2.){
    float walk=smoothstep(px,-px,way-w*1.5),kerb=smoothstep(px,-px,way-w*1.06),road=smoothstep(px,-px,way-w),dash=smoothstep(px,-px,way-w*.035)*step(.5,fract(q.x*.34)),slab=.86+.14*smoothstep(.01,.03,abs(fract(q.x*.8)-.5));
    c=mix(c,vec3(.72,.62,.55)*(.95+.08*n)*slab,walk); c=mix(c,vec3(.8,.72,.65),kerb); c=mix(c,vec3(.36,.29,.28)*(.92+.1*n+.06*f*near),road); c=mix(c,vec3(.86,.78,.68),dash*.8); h*=1.-walk; hard=walk*.55+road*.45*smoothstep(.2,.32,abs(way-w*.5)/w);
  }
  // the path in front: flat stones with grass between them
  way=abs(q.y-uPath.x-uPath.y*sin(q.x*.21+1.)); w=uPath.z;
  if(way<w*1.3){
    vec2 t=q*3.3,id=floor(t),own; float d1=9.,d2=9.;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ vec2 k=id+vec2(i,j),v=k+.5+.72*(vec2(dice(vec3(k,3.)),dice(vec3(k,8.)))-.5)-t; float d=dot(v,v); if(d<d1){ d2=d1; d1=d; own=k; } else if(d<d2) d2=d; }
    float edge=sqrt(d2)-sqrt(d1),stone=smoothstep(.07,.13+px*3.,edge)*smoothstep(w*1.12,w*.98-px,way+.05*(NO(q*7.)-.5)); id=own;
    c=mix(c,mix(vec3(.70,.60,.52),vec3(.82,.73,.64),dice(vec3(id,9.)))*(.93+.1*n+.05*g*near),stone); h=mix(h,.018,stone); hard=max(hard,stone*.7);
  }
  // rain makes it darker and stones shine; snow lies on the grass first
  float pool=smoothstep(.56,.7,b*.6+a*.4)*uWet;
  c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),uWet*.3)*(1.-uWet*(.26+.16*hard+.12*pool)); r=mix(1.,.34-.2*pool,uWet*smoothstep(.1,.5,hard)); h*=1.-.7*pool;
  float lies=uWhite*(1.-.62*hard)*1.5-.34*(1.-a*.6-n*.4)-.1*f; lies=smoothstep(.12,.42,lies);
  c=mix(c,uSnow*(.93+.05*n+.05*b),lies); h=mix(h,b*.05+n*.012,lies); r=mix(r,.9,lies);
  if(uDapple>.01) c*=1.-uDapple*smoothstep(.45,.85,NO(vec2(q.x*.05-uT*.03,q.y*.09+uT*.01)))*vec3(.2,.19,.14);`;
const LOOK = "\nfloat NO(vec2 v){return texture2D(uNoise,v*.03125).r;}\n";
function noise() {
  const N = 512, M = 32, d = new Uint8Array(N * N * 4), at = Array.from({ length: M * M }, (_, i) => hash(i, 77));
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    const X = x * M / N, Y = y * M / N, a = Math.floor(X), b = Math.floor(Y), u = smooth(X - a), v = smooth(Y - b), c = (a + 1) % M, e = (b + 1) % M;
    d[i] = 255 * lerp(lerp(at[b * M + a], at[b * M + c], u), lerp(at[e * M + a], at[e * M + c], u), v);
    d[i + 1] = 255 * hash(x + y * 1.31, y);
    d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const MOST = { trees: 24, bushes: 34, houses: 6, tufts: 1500, flowers: 90, lamps: 8, benches: 2 };
const SWING = 0.7;                       // how far the road turns to each side
// `sky` is what outside() in js/sky.js says
export function* town(sky) {
  const g = new THREE.Group(), uT = { value: 0 }, uWind = { value: 0 }, uRoad = { value: new THREE.Vector3(1e4, SWING, 1.25) }, uPath = { value: new THREE.Vector3(1e4, 0.18, 0.36) }, uWhite = { value: 0 }, uSnow = { value: new THREE.Color(0.9, 0.9, 0.94) }, uWet = { value: 0 }, uDapple = { value: 0 }, uLamps = { value: 0 }, uAwake = { value: 0 }, uLeaves = { value: new THREE.Vector2(sky.leaves, sky.fallen) }, one = new THREE.Matrix4(), q = new THREE.Quaternion(), dry = new THREE.Color(), lush = new THREE.Color(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 300).rotateX(-Math.PI / 2).translate(0, 0, -90), painted("#ffffff", { roughness: 1, envMapIntensity: 1.1, paint: GRASS, more: LOOK, uniforms: { uT, uRoad, uPath, uNoise: { value: noise() }, uWhite, uWet, uDapple, uSnow, uGreen: { value: lush }, uDry: { value: dry } } }));
  ground.receiveShadow = true;
  ground.renderOrder = 1;                // after what stands on it, which hides a good part of it
  const g1 = sky.green * 2, k0 = g1 < 1 ? 0 : 1;
  lush.copy(LAWN[k0][0]).lerp(LAWN[k0 + 1][0], g1 - k0);
  dry.copy(LAWN[k0][1]).lerp(LAWN[k0 + 1][1], g1 - k0);
  yield;
  // Snow lies on what faces up, rain makes it darker, and what has a colour brighter than white shines when the lamps are on:
  // windows, a few of them late at night, and the lamps in the street.
  const weather = (o) => {
    Object.assign(o.uniforms, { uWhite, uWet, uLamps, uAwake });
    o.fragmentShader = o.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uWhite,uWet,uLamps,uAwake;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor*=1.-.35*uWet;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float up=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.2*uWet),vec3(.92,.92,.96),smoothstep(.3,.72,up)*min(1.,uWhite*1.4));
      float own=step(1.1,vColor.r)*max(step(1.46,vColor.r),step(uAwake,vColor.r)); totalEmissiveRadiance+=vColor.rgb*vec3(1.,.86,.66)*own*uLamps;`);
  };
  // the sun shines through a leaf: the side it does not reach is lit too, in a warmer green, most of all when you look towards it
  const through = (o) => {
    o.fragmentShader = o.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        { vec3 to=directionalLights[0].direction; float at=max(0.,dot(-normal,to)),look=pow(max(0.,dot(-normalize(vViewPosition),to)*.5+.5),6.);
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.12,1.05,.5)*directionalLights[0].color*(.1*at+.05*look); }
      #endif`);
  };
  // leaves move a little, each in its own time, and more when it blows
  const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 1.1, defines: { STANDARD: "", FEW: "" }, ...twig() }), needles = leafy.clone();        // they face outward: those behind the crown are not drawn
  yield;
  Object.assign(needles, twig(true));
  yield;
  // both sides of a blade of grass are lit alike
  const flat = (o) => { o.fragmentShader = o.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0")); };
  const HERE = "\n#include <project_vertex>\nif((keep<1.5?uLeaves.x-keep:uLeaves.y-keep+2.)<0.) gl_Position=vec4(0.,0.,3.,1.);";
  leafy.onBeforeCompile = needles.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, { uT, uWind, uLeaves });
    weather(o);
    through(o);
    o.vertexShader = o.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT,uWind; uniform vec2 uLeaves; attribute float keep;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz; float high=smoothstep(.05,1.4,position.y), gust=.35+uWind;
      transformed.x+=high*gust*(.045*sin(uT*1.1+root.x*.6+root.z*.3)+.02*sin(uT*2.7+position.y*3.+root.x)+.014*sin(uT*7.+position.x*31.+position.z*23.));
      transformed.z+=high*gust*(.02*sin(uT*1.4+root.z)+.014*sin(uT*6.1+position.y*29.+position.x*17.));`).replace("#include <project_vertex>", HERE);
  };
  leafy.customProgramCacheKey = needles.customProgramCacheKey = () => "leaves";
  /* a part of the leaves is enough for the shadow, which is soft anyway */
  const shadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), evergreen = { value: new THREE.Vector2(1, 0) };
  shadow.onBeforeCompile = (o) => {
    o.uniforms.uLeaves = uLeaves;
    o.vertexShader = o.vertexShader.replace("#include <common>", "#include <common>\nuniform vec2 uLeaves; attribute float keep;").replace("#include <project_vertex>", HERE.replace("uLeaves.y-keep+2.", "-1.").replace(")<0.)", ")<0.||fract(keep*7.)>.45)"));
  };
  const cold = shadow.clone();
  needles.onBeforeCompile = (o) => { leafy.onBeforeCompile(o); o.uniforms.uLeaves = evergreen; };
  cold.onBeforeCompile = (o) => { shadow.onBeforeCompile(o); o.uniforms.uLeaves = evergreen; };
  shadow.customProgramCacheKey = cold.customProgramCacheKey = () => "shade";
  const many = (geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  /* a wide one, a tall one, and one that stays green */
  const woods = [];
  for (const [i, tops] of KINDS.entries()) { yield; woods.push(yield* trunk(tops, 61 + i)); }
  const wood = woods[0].material, trees = [];
  for (const [i, tops] of KINDS.entries()) { yield; trees.push(many(yield* crown(5 + i, 680, tops, 0.155, 50), leafy, MOST.trees)); }
  yield;
  trees.push(many(yield* fir(83, 19), needles, MOST.trees));
  woods.push(pole());
  trees.forEach((m, i) => { m.customDepthMaterial = i < 2 ? shadow : cold; });
  woods.slice(0, 2).forEach((w) => { if (sky.leaves > 0.9) w.geometry.setDrawRange(0, w.leafy); });
  wood.onBeforeCompile = weather;
  wood.customProgramCacheKey = () => "weather";
  yield;
  const stems = woods.map((w) => many(w.geometry, wood, MOST.trees));
  const bushes = many(yield* crown(9, 190, [[0, 0.24, 0, 0.32], [0.32, 0.17, 0.05, 0.25], [-0.3, 0.19, 0.02, 0.27], [0.05, 0.2, 0.22, 0.25]], 0.13, 0), needles.clone(), MOST.bushes);
  Object.assign(bushes.material, { map: leafy.map, alphaMap: leafy.alphaMap, onBeforeCompile: needles.onBeforeCompile, customProgramCacheKey: needles.customProgramCacheKey });
  const blade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 1.1, side: THREE.DoubleSide, defines: { STANDARD: "", FEW: "" } });
  blade.onBeforeCompile = (o) => { flat(o); weather(o); };
  blade.customProgramCacheKey = () => "blades";
  const tufts = many(tuft(21, 0), blade, MOST.tufts), flowers = many(tuft(22, 5), blade, MOST.flowers), lamps = many(lantern(), wood, MOST.lamps), benches = many(bench(), wood, MOST.benches), drives = new THREE.Mesh(car(), wood);
  tufts.castShadow = flowers.castShadow = bushes.castShadow = false;       // they are too low for one that counts
  drives.castShadow = true;
  drives.visible = false;
  for (const m of [...trees, bushes, tufts, flowers]) m.setColorAt(0, c);
  const houses = [];
  for (let i = 0; i < MOST.houses; i++) { yield; houses.push(cottage(i)); }
  yield;
  const festive = sky.day > 338 || sky.day < 6;
  houses.forEach((h) => { h.material = h.festive.material = wood; h.festive.visible = festive; });
  /* what stands far away gets a painted shadow */
  const dark = document.createElement("canvas"), x = dark.getContext("2d");
  dark.width = dark.height = 64;
  const soft = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  soft.addColorStop(0, "#fff"); soft.addColorStop(0.45, "#999"); soft.addColorStop(1, "#000");
  x.fillStyle = soft; x.fillRect(0, 0, 64, 64);
  const shades = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3d2b14", transparent: true, opacity: 0.5, depthWrite: false, alphaMap: new THREE.CanvasTexture(dark) }), MOST.trees * 2 + MOST.bushes + MOST.houses + MOST.benches);
  shades.frustumCulled = false;
  shades.renderOrder = 2;
  /* the car has lights in front */
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.3).rotateX(-Math.PI / 2).translate(3.2, 0.03, 0), new THREE.MeshBasicMaterial({ color: "#ffb870", map: shades.material.alphaMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.renderOrder = 4;
  drives.add(beam);
  const above = air();
  g.add(ground, shades, ...trees, ...stems, bushes, tufts, flowers, lamps, benches, drives, ...houses, above);

  const lane = (x) => uRoad.value.x + SWING * Math.sin(x * 0.085);       // the middle of the road at x, in metres
  let unit = 2, reach = 0;

  // `free(x, y, w, h, base)` says whether a thing may be seen in that box of the screen, `clear(p, r)` whether it keeps out of the
  // rooms, `on(x, y)` is the place on the ground under a pixel, `px(p)` how many pixels a unit is there, and `size` how large a
  // metre of the rooms is. `rooms` are those, for the light that falls out of them. `road` and `path` are how low on the screen those two are.
  g.fit = function* ({ W, H, top, on, px, free, clear, size, tall, road, path, rooms }) {
    const nt = [0, 0, 0], pools = [], halos = [], cones = [], tops = [], tint = (all, b) => all[(r() < sky.on ? sky.next : sky.trees)][Math.floor(b * all[sky.trees].length)] || all[sky.trees][0];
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
      m.updateMatrix();
      tops.push(Object.assign(m.smoke.clone().applyMatrix4(m.matrix), { k }));
      pools.push([p.x + 0.3 * k, 0.014 * size, p.z + 2.6 * k, 2.6 * k, 0.5, 0.5]);
    }
    yield;
    /* lamps along the near side of it */
    for (let i = 0, n = Math.floor(reach / 3.1); road && i < 2 * n && nl < MOST.lamps; i++) {
      const x = (i - n + 0.5) * 3.1 + 0.6, p = v.set(x * size, 0, (lane(x) + 1.55) * size).clone(), k = size * 0.95, u = px(p) * k, y = road + 1.55 * k * px(p) * 0.4;
      if (clear(p, 0.3 * k) && free(W / 2 + p.x * px(p) - 0.2 * u, y - 2 * u, 0.4 * u, 2 * u, y)) { lamps.setMatrixAt(nl++, at(p, 0, k)); pools.push([p.x, 0.016 * size, p.z, 1.9 * k, 0.75, 0.9]); halos.push([p.x, 1.735 * k, p.z, 0.7 * k, 0.34]); cones.push([p.x, 1.7 * k, p.z, 1.2 * k, 0.85]); }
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
    for (let i = 0; i < 1100 && nt[0] + nt[1] + nt[2] < MOST.trees; i++) {
      const x = (r() * 1.12 - 0.06) * W, y = top + r() * (H * 1.12 - top), p = on(x, y), k = size * (0.8 + r() * 0.45), u = px(p) * k, w = 1.8 * u, h = 2.65 * u;
      if (!off(p) || !clear(p, 1.12 * k) || !ok(x, y, w, h, 0.72)) continue;
      taken.push([x, y, w, h]);
      const m = one.compose(p, q.setFromEuler(e.set((r() - 0.5) * 0.08, r() * 6.3, (r() - 0.5) * 0.08)), s.set(k, k * (0.92 + r() * 0.2), k));
      const pick = r(), kind = pick < 0.26 ? 2 : pick < 0.72 ? 0 : 1;
      trees[kind].setMatrixAt(nt[kind], m); stems[kind].setMatrixAt(nt[kind], m);
      trees[kind].setColorAt(nt[kind]++, c.set(kind === 2 ? FIRS[Math.floor(r() * 3)] : tint(LEAVES, r())).multiplyScalar((c.b > 0.35 ? 1.35 : 1.1) + r() * 0.25));
      spot(p, 2.5 * k, 2.1 * k);
    }
    yield;
    for (let i = 0; i < 460 && nb < MOST.bushes; i++) {
      const x = (r() * 1.1 - 0.05) * W, y = top + r() * (H * 1.06 - top), p = on(x, y), k = size * (0.7 + r() * 0.5), u = px(p) * k, w = 1.25 * u, h = 0.58 * u;
      if (!off(p, 0.5) || !clear(p, 0.66 * k) || !ok(x, y, w, h, 0.85) || (path && y > path && Math.abs(x / W - 0.5) < (tall ? 0.2 : 0.4))) continue;
      taken.push([x, y, w, h]);
      bushes.setMatrixAt(nb, at(p, r() * 6.3, k, k * (0.8 + r() * 0.4)));
      bushes.setColorAt(nb++, c.set(tint(HEDGE, r())).multiplyScalar(1.1 + r() * 0.2));
      spot(p, 1.5 * k, 1.1 * k);
    }
    yield;
    const bloomy = Math.round(MOST.flowers * sky.flowers);
    for (let i = 0; i < MOST.tufts * 2 && (nu < MOST.tufts || nf < bloomy); i++) {
      const x = (r() * 1.04 - 0.02) * W, y = top + r() * (H * 1.04 - top), p = on(x, y), k = size * (0.8 + r() * 0.9), bloom = i % 13 === 0;
      if (!off(p, -0.3) || !clear(p, 0.16 * k) || !free(x - 9, y - 9, 18, 12, y)) continue;
      if (bloom && nf < bloomy) { flowers.setMatrixAt(nf, at(p, r() * 6.3, k * 1.15)); flowers.setColorAt(nf++, c.set(BLOOMS[Math.floor(r() * BLOOMS.length)])); }
      else if (nu < MOST.tufts) { tufts.setMatrixAt(nu, at(p, r() * 6.3, k)); tufts.setColorAt(nu++, c.copy(lush).lerp(dry, r())); }
    }
    trees.forEach((m, i) => { m.count = stems[i].count = nt[i]; });
    bushes.count = nb; shades.count = ns; lamps.count = nl; benches.count = seats; tufts.count = nu; flowers.count = nf;
    for (const m of [...trees, ...stems, bushes, shades, lamps, benches, tufts, flowers]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    yield;
    for (const { p, k, turn } of rooms) pools.push([p.x + 0.8 * k * Math.sin(turn), 0.018 * size, p.z + 0.8 * k * Math.cos(turn), 1.85 * k, tall ? 0.24 : 0.42, tall ? 0.36 : 0.42]);
    const open = (i) => { for (let n = 0; ; n++) { const p = on((hash(i, n + 11) * 1.12 - 0.06) * W, top * 0.8 + hash(i, n + 31) * (H * 1.12 - top * 0.8)); if (n > 7 || clear(p, 0.14 * size)) return p.clone(); } };
    above.fit({ size, free: open, pools, halos, cones, tops, few: tall });
  };
  /* what comes down: what falls from the trees, or from the sky */
  const down = { kind: LEAF, much: 0 }, dye = new THREE.Color(), dye2 = new THREE.Color(), grey = new THREE.Color(), bright = new THREE.Color("#ffffff");
  // `o` is what outside() says, `m` the light, and `k` how far it may go towards them at once
  g.weather = (o, m, k) => {
    const petals = o.trees === "blossom" ? smooth((o.day - 84) / 8) * smooth((116 - o.day) / 10) : 0, dropping = smooth((o.day - 282) / 14) * smooth((348 - o.day) / 12) * Math.min(1, o.leaves * 3);
    const kind = o.snow > 0 ? SNOW : o.rain > 0 ? RAIN : LEAF, much = kind === SNOW ? 0.25 + 0.75 * o.snow : kind === RAIN ? 0.2 + 0.8 * o.rain : (petals * 0.15 + dropping * 0.07) * (0.6 + 0.9 * o.wind);
    if (down.kind !== kind && down.much > 0.01 && k < 1) down.much = Math.max(0, down.much - k * 1.5); else { if (down.kind !== kind) { down.kind = kind; down.much = 0; } down.much += (much - down.much) * k; }
    const day = 1 - m.lamps * smooth((4 - o.high) / 10);
    if (kind === LEAF) { const p = LEAVES[petals ? "blossom" : "autumn"]; dye.set(p[petals ? 1 : 0]).multiplyScalar(0.25 + 0.75 * day); dye2.set(p[petals ? 2 : 1]).multiplyScalar(0.25 + 0.75 * day); }
    else dye.copy(m.haze).lerp(bright, kind === SNOW ? 0.35 + 0.5 * day : 0.3 + 0.35 * day);
    grey.copy(m.haze).lerp(bright, 0.25 + 0.25 * day);
    uWhite.value += (o.lies - uWhite.value) * k;
    const w = o.dark ? 0.66 : 0.9;       // at night snow is as bright as the rest lets it be
    uSnow.value.setRGB(w, w, w * 1.04);
    uWet.value += (Math.min(1, o.rain * 1.6) - uWet.value) * k;
    uDapple.value += ((o.cloud > 0.12 && o.cloud < 0.7 ? 1 : 0.25) * day - uDapple.value) * k;
    uLamps.value = m.lamps;
    uAwake.value = o.sleep ? 1.33 : 0;
    beam.visible = m.lamps > 0.3;
    beam.material.opacity = m.lamps * 0.6;
    above.set({ kind: down.kind, much: down.much, tint: dye, tint2: dye2, wet: uWet.value, smoke: o.cold ? 0.9 - 0.5 * o.rain : 0, lamps: m.lamps, flies: o.day > 150 && o.day < 214 && o.high < -3 && !o.rain ? 1 : 0, grey });
  };
  g.tick = (t, wind, still) => {
    uT.value = t;
    uWind.value = wind;
    above.tick(t, wind);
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
