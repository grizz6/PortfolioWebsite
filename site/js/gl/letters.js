// Words as thick, round-edged letters, one mesh each, so every letter can move on its own.
import * as THREE from "../vendor/three.module.min.js";
import { letters as FONT } from "../../data/letters.js";
import { whole } from "../util.js";

const DOT_Y = 0.67;   // the middle of the dot of an i or a j, above the line

function draw(path, cmds) {
  for (const [op, ...n] of cmds) {
    if (op === "L") path.lineTo(...n);
    else if (op === "Q") path.quadraticCurveTo(...n);
    else if (op === "C") path.bezierCurveTo(...n);
  }
}

function inside(q, poly) {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) k = !k;
  }
  return k;
}

// a letter as shapes with their holes
function shapes(ch) {
  const rings = [];
  for (const c of FONT[ch].d) { if (c[0] === "M") rings.push([c]); else rings[rings.length - 1].push(c); }
  const all = rings.map((r) => {
    const shape = new THREE.Shape();
    shape.moveTo(r[0][1], r[0][2]);
    draw(shape, r.slice(1));
    const points = shape.getPoints(8);
    return { shape, points, area: THREE.ShapeUtils.area(points) };
  }).sort((x, y) => Math.abs(y.area) - Math.abs(x.area));
  const sign = Math.sign(all[0].area), outer = all.filter((r) => Math.sign(r.area) === sign);
  all.filter((r) => Math.sign(r.area) !== sign).forEach((h) => {
    const o = outer.filter((r) => inside(h.points[0], r.points)).pop();
    if (o) o.shape.holes.push(h.shape);
  });
  return outer.map((r) => r.shape);
}

// Rounds off a shape made of loose triangles: around each corner the faces that meet at less than about 35
// degrees share one normal, and sharper edges stay sharp.
function round(g) {
  const p = g.attributes.position.array, n = p.length / 9, face = new Float32Array(n * 3), out = new Float32Array(p.length);
  /* the corners at each spot, one after the other: `first` by a number made of the place, `next` by the corner */
  let size = 1024;
  while (size < p.length) size *= 2;
  const first = new Int32Array(size).fill(-1), next = new Int32Array(n * 3), spot = new Int32Array(p.length);
  for (let i = 0; i < p.length; i++) spot[i] = Math.round(p[i] * 2e4);
  const slot = (c) => { let h = Math.imul(spot[c * 3], 73856093) ^ Math.imul(spot[c * 3 + 1], 19349663) ^ Math.imul(spot[c * 3 + 2], 83492791); h ^= h >>> 15; return h & (size - 1); };
  for (let f = 0; f < n; f++) {
    const i = f * 9, ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z) || 1;
    face[f * 3] = x / l; face[f * 3 + 1] = y / l; face[f * 3 + 2] = z / l;
    for (let c = f * 3; c < f * 3 + 3; c++) { const s = slot(c); next[c] = first[s]; first[s] = c; }
  }
  for (let c = 0; c < n * 3; c++) {
    const f = (c / 3 | 0) * 3, fx = face[f], fy = face[f + 1], fz = face[f + 2], i = c * 3;
    let x = 0, y = 0, z = 0;
    for (let o = first[slot(c)]; o >= 0; o = next[o]) {
      const k = o * 3, a = (o / 3 | 0) * 3;
      if (spot[k] === spot[i] && spot[k + 1] === spot[i + 1] && spot[k + 2] === spot[i + 2] && face[a] * fx + face[a + 1] * fy + face[a + 2] * fz > 0.825) { x += face[a]; y += face[a + 1]; z += face[a + 2]; }
    }
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return g;
}

// The flat faces stay perfectly flat; only the edges are rounded. `fine` is for letters that fill the screen.
function* solid(ch, depth, fine) {
  const bevel = 0.028, raw = new THREE.ExtrudeGeometry(shapes(ch), { curveSegments: fine ? 14 : 8, bevelSegments: fine ? 5 : 3, depth, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.7 });
  yield;
  const g = round(raw);
  const n = g.attributes.normal, faces = g.groups[0];
  for (let i = faces.start; i < faces.start + faces.count; i++) n.setXYZ(i, 0, 0, n.getZ(i) > 0 ? 1 : -1);
  return g.translate(-FONT[ch].w / 2, -0.27, 0);
}
const cut = {};      // every letter is made once
const letter = (ch, depth, fine) => (cut[ch + depth + fine] = cut[ch + depth + fine] || whole(solid(ch, depth, fine)));
// makes the letters of these lines one after the other, so that setLines() finds them
export function* forge(lines, { depth = 0.17, fine = true } = {}) {
  for (const ch of new Set(lines.join(""))) if (ch !== " " && !cut[ch + depth + fine]) { cut[ch + depth + fine] = yield* solid(ch, depth, fine); yield; }
}

// Lines of text as a list of letters: { m the mesh, ch, x, y its middle, row, n its number, w }.
// .width is the longest line. Each mesh knows its place in the list, for clicks.
export function setLines(lines, mat, { track = -0.03, depth = 0.17, lead = 0.9, indent = 0, fine = true } = {}) {
  const out = [];
  out.width = 0;
  lines.forEach((text, row) => {
    let x = row ? indent : 0;
    [...text].forEach((ch, i) => {
      const w = FONT[ch].w;
      if (ch === " ") { x += w + track; return; }
      const m = new THREE.Mesh(letter(ch, depth, fine), mat);
      m.castShadow = m.receiveShadow = true;
      m.userData.i = out.length;
      out.push({ m, ch, x: x + w / 2, y: 0.27 - row * lead, row, n: i + row * 4, w });
      x += w + track;
    });
    out.width = Math.max(out.width, x - track);
  });
  return out;
}

// unseen plates that cover each letter from edge to edge, holes and gaps included, for clicks
export function plates(letters, { pad = 0.03, group } = {}) {
  const none = new THREE.MeshBasicMaterial({ visible: false });
  return letters.map((l, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l.w + pad * 2, 1.02).translate(0, 0.02, 0), none);
    m.position.set(l.x, l.y, 0.14);
    m.userData.i = i;
    if (group) group.add(m);
    return m;
  });
}

// where a ball fits into a letter: into its hole, or in place of the dot of a j. { x, y } is the middle, in the letter's own
// place, and it reaches rx and ry from there; null if there is neither
export function hole(ch) {
  const all = shapes(ch), h = all.flatMap((s) => s.holes)[0] || ("ij".includes(ch) ? all[1] : null);
  if (!h) return null;
  const p = h.getPoints(16), xs = p.map((v) => v.x), ys = p.map((v) => v.y), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
  return { rx: Math.max(...xs) - x, ry: Math.max(...ys) - y, x: x - FONT[ch].w / 2, y: y - 0.27 };
}

// where the dot of an i or a j belongs
export const dotPlace = (l, z) => new THREE.Vector3(l.x, l.y - 0.27 + DOT_Y, z);
