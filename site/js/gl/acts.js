// The little scenes on Projects: who is in each, and what stands around them. In metres; they face you, and each is
// about 2 wide and 1 deep. To add one, give it people from people.bin and things from the kit below.
import * as THREE from "../vendor/three.module.min.js";
import { hash } from "../util.js";
import { indoors } from "./lamps.js";
import { ROOMS } from "./rooms.js";

const INK = "#1d0f12", CREAM = "#f4e8e0", BLUSH = "#e7ab9b", GOLD = "#e59a34", WINE = "#6d0c1b", STEEL = "#cfc3be";

// Boxes, 1 in size: a plain one, and one whose edges can be made round, for its corners are half a box away from the middle and
// its normals lean outward along the edges.
const HARD = (() => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); return [g.attributes.position.array, g.attributes.normal.array]; })();
const SOFT = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    const o = [0, 1, 2].map((k) => (Math.abs(p[i + k]) > 0.5 - 1e-6 ? Math.sign(p[i + k]) : 0)), l = Math.hypot(...o);
    for (let k = 0; k < 3; k++) { p[i + k] = Math.sign(p[i + k]) / 2; n[i + k] = o[k] / l; }
  }
  return [p, n];
})();

// Everything that stands around is one body with many colours. A box has soft edges, r wide.
export function kit() {
  const all = [new Float32Array(9e4), new Float32Array(9e4), new Float32Array(9e4)], tints = {}, c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  let end = 0;
  // Takes the points of a shape, moved and turned. Of a box they are given as corners of one that is 1 in size and grows to w, h, d.
  const take = (p, n, col, at, turn, w = 1, h = 1, d = 1, r = 0) => {
    const [place, normal, colour] = all.map((a, k) => { if (end + p.length <= a.length) return a; const b = new Float32Array((end + p.length) * 1.6); b.set(a); return (all[k] = b); });
    const [name, light] = typeof col === "string" ? [col, 1] : col, tint = tints[name] || (tints[name] = c.set(name).toArray()), R = tint[0] * light, G = tint[1] * light, B = tint[2] * light;       // or [colour, how light]
    const t = m.compose(v.set(at[0], at[1], at[2]), turn ? q.setFromEuler(e.set(turn[0], turn[1], turn[2], "YXZ")) : q.identity(), one).elements;
    for (let i = 0; i < p.length; i += 3, end += 3) {
      const a = n[i], b = n[i + 1], f = n[i + 2], x = p[i] * w + a * r, y = p[i + 1] * h + b * r, z = p[i + 2] * d + f * r;
      place[end] = t[0] * x + t[4] * y + t[8] * z + t[12]; place[end + 1] = t[1] * x + t[5] * y + t[9] * z + t[13]; place[end + 2] = t[2] * x + t[6] * y + t[10] * z + t[14];
      normal[end] = t[0] * a + t[4] * b + t[8] * f; normal[end + 1] = t[1] * a + t[5] * b + t[9] * f; normal[end + 2] = t[2] * a + t[6] * b + t[10] * f;
      colour[end] = R; colour[end + 1] = G; colour[end + 2] = B;
    }
  };
  const add = (g, col, at, turn) => { const s = g.index ? g.toNonIndexed() : g; take(s.attributes.position.array, s.attributes.normal.array, col, at, turn); };
  const box = (w, h, d, col, at, turn, r = 0) => (r ? take(...SOFT, col, at, turn, w - r * 2, h - r * 2, d - r * 2, r) : take(...HARD, col, at, turn, w, h, d));
  const done = () => {
    const g = new THREE.BufferGeometry();
    ["position", "normal", "color"].forEach((name, k) => g.setAttribute(name, new THREE.BufferAttribute(all[k].slice(0, end), 3)));
    const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  return { add, box, done, count: () => end / 3 };
}

function desk({ box }, w, d, at, high = 0.74) {
  const [x, z] = at;
  box(w, 0.045, d, WINE, [x, high - 0.022, z], undefined, 0.012);
  for (const s of [-1, 1]) for (const t of [-1, 1]) box(0.045, high - 0.04, 0.045, INK, [x + s * (w / 2 - 0.05), (high - 0.04) / 2, z + t * (d / 2 - 0.05)], undefined, 0.01);
}
function chair({ box }, at) {
  const [x, z] = at;
  box(0.44, 0.06, 0.42, INK, [x, 0.44, z], undefined, 0.02);
  box(0.42, 0.42, 0.05, INK, [x, 0.8, z - 0.24], [-0.12, 0, 0], 0.02);
  for (const s of [-1, 1]) for (const t of [-1, 1]) box(0.035, 0.44, 0.035, INK, [x + s * 0.18, 0.21, z + t * 0.17], undefined, 0.008);
}
// a pile of letters, not quite straight
function letters({ box }, n, at, k, w = 0.24, d = 0.13) {
  for (let i = 0; i < n; i++) box(w, 0.013, d, [CREAM, CREAM, BLUSH, CREAM, GOLD][Math.floor(hash(i, k) * 5)], [at[0] + (hash(i, k + 1) - 0.5) * 0.02, at[1] + 0.008 + i * 0.0145, at[2] + (hash(i, k + 2) - 0.5) * 0.02], [0, (hash(i, k + 3) - 0.5) * 0.25, 0]);
  const top = at[1] + n * 0.0145 + 0.002;
  box(0.03, 0.002, 0.036, WINE, [at[0] + w * 0.36, top, at[2] - d * 0.24]);
}
// a pile of thick reports
function reports({ box }, n, at, k) {
  for (let i = 0, y = at[1]; i < n; i++) {
    const h = 0.03 + hash(i, k) * 0.035, turn = [0, (hash(i, k + 1) - 0.5) * 0.5, 0], x = at[0] + (hash(i, k + 2) - 0.5) * 0.03, z = at[2] + (hash(i, k + 3) - 0.5) * 0.03, col = [WINE, GOLD, BLUSH, INK, WINE][Math.floor(hash(i, k + 4) * 5)];
    box(0.225, h, 0.305, CREAM, [x, y + h / 2, z], turn);
    box(0.235, 0.006, 0.315, col, [x, y + h, z], turn);
    y += h + 0.006;
  }
}

// a laptop, seen by who sits at z and by you from behind; on its lid is a letter
function laptop({ box }, [x, y, z]) {
  box(0.36, 0.016, 0.24, STEEL, [x, y + 0.009, z], undefined, 0.006);
  box(0.36, 0.235, 0.012, CREAM, [x, y + 0.125, z + 0.155], [0.25, 0, 0], 0.005);
  const lid = (w, h, col, up, out, tilt = 0) => box(w, h, 0.003, col, [x, y + 0.125 + up * 0.97 - out * 0.25, z + 0.155 + up * 0.25 + out], [0.25, 0, tilt]);
  lid(0.13, 0.085, WINE, 0, 0.007);
  for (const s of [-1, 1]) box(0.075, 0.006, 0.003, CREAM, [x + s * 0.031, y + 0.137, z + 0.168], [0.25, 0, s * 0.55]);
}
function crate(k, [x, z], turn, seed) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c];
  k.box(0.46, 0.02, 0.32, GOLD, at(0, 0.01, 0), [0, turn, 0]);
  for (const t of [-1, 1]) { k.box(0.46, 0.22, 0.018, GOLD, at(0, 0.11, t * 0.151), [0, turn, 0], 0.006); k.box(0.018, 0.22, 0.32, GOLD, at(t * 0.221, 0.11, 0), [0, turn, 0], 0.006); }
  for (let i = 0; i < 11; i++) k.box(0.3 + hash(i, seed) * 0.08, 0.25, 0.012, i % 4 === 1 ? BLUSH : CREAM, at((hash(i, seed + 1) - 0.5) * 0.05, 0.15 + hash(i, seed + 2) * 0.05, -0.12 + i * 0.024), [(hash(i, seed + 3) - 0.5) * 0.12, turn, (hash(i, seed + 4) - 0.5) * 0.1]);
}
// a screen on its foot; `turn` is where it faces
function screen({ box }, [x, y, z], turn) {
  const s = Math.sin(turn), c = Math.cos(turn);
  box(0.2, 0.012, 0.15, INK, [x, y + 0.006, z], [0, turn, 0], 0.004);
  box(0.035, 0.16, 0.025, INK, [x - s * 0.03, y + 0.08, z - c * 0.03], [0, turn, 0], 0.006);
  box(0.5, 0.31, 0.022, INK, [x, y + 0.27, z], [0, turn, 0], 0.008);
  box(0.475, 0.285, 0.003, WINE, [x + s * 0.012, y + 0.27, z + c * 0.012], [0, turn, 0]);
}
// a house as high as a child, with light in its windows
function house({ box, add }, [x, z], turn) {
  const s = Math.sin(turn), c = Math.cos(turn), at = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c], set = [0, turn, 0];
  const w = 0.62, h = 0.46, d = 0.5, up = 0.34, end = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + up], [-w / 2, h]].map((p) => new THREE.Vector2(...p)));
  add(new THREE.ExtrudeGeometry(end, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), CREAM, at(0, 0, 0), set);
  const a = Math.atan2(up, w / 2), long = Math.hypot(up, w / 2) + 0.07;
  for (const t of [-1, 1]) {
    const mid = (lift) => at(t * (w / 4 + 0.02 + Math.sin(a) * lift), h + up / 2 - 0.02 + Math.cos(a) * lift, 0);
    box(long, 0.035, d + 0.1, WINE, mid(0.018), [0, turn, -t * a], 0.006);
    for (let i = 0; i < 6; i++) {                          // rows of tiles
      const u = (i - 2.5) * long / 6.2, m = mid(0.043);
      box(long / 5.6, 0.014, d + 0.11, ["#7d1424", "#6a0d1c"][i % 2], [m[0] + t * u * Math.cos(a) * c, m[1] - u * Math.sin(a), m[2] - t * u * Math.cos(a) * s], [0, turn, -t * (a - 0.07)], 0.004);
    }
  }
  box(0.09, 0.24, 0.09, WINE, at(-0.17, h + 0.27, -0.08), set);
  box(0.11, 0.03, 0.11, INK, at(-0.17, h + 0.4, -0.08), set, 0.006);
  box(0.14, 0.27, 0.02, WINE, at(0.12, 0.135, d / 2 + 0.004), set, 0.006);
  box(0.02, 0.02, 0.02, GOLD, at(0.165, 0.14, d / 2 + 0.02), set, 0.006);
  for (const [a2, y, b] of [[-0.14, 0.25, 0.17], [0, h + 0.1, 0.12]]) { box(b + 0.03, b + 0.03, 0.016, WINE, at(a2, y, d / 2 + 0.002), set); box(b, b, 0.012, GOLD, at(a2, y, d / 2 + 0.008), set); box(b, 0.012, 0.01, WINE, at(a2, y, d / 2 + 0.013), set); box(0.012, b, 0.01, WINE, at(a2, y, d / 2 + 0.013), set); }
}
// the lamp of an ambulance
function lamp({ box, add }, [x, y, z]) {
  box(0.13, 0.03, 0.13, INK, [x, y + 0.015, z], undefined, 0.008);
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.075, 20), "#d3182f", [x, y + 0.066, z]);
  add(new THREE.SphereGeometry(0.05, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#d3182f", [x, y + 0.103, z]);
}

// each: people [name, x, z, turn, start, busy] and what stands around
const ACTS = {
  // three people complain on the phone
  callers: { people: [["caller1", -0.48, -0.46, 0.35, 2.9], ["caller2", 0.14, 0.12, -0.1, 0], ["caller3", 0.79, -0.04, -0.35, 0]] },
  // mail goes out: one writes, one packs, one takes the letters to the crate
  mail: {
    people: [["typist", -0.76, -0.45, 0, 0, 0.012], ["packer", -0.06, -0.5, 0.05, 0], ["poster", 0.46, -0.1, -1.35, 0]],
    things(k) {
      desk(k, 1.3, 0.56, [-0.48, 0.09]);
      chair(k, [-0.74, -0.53]);
      laptop(k, [-0.725, 0.74, -0.05]);
      letters(k, 11, [-0.32, 0.74, -0.04], 3);
      letters(k, 7, [0.03, 0.74, 0.12], 7);
      crate(k, [0.9, 0.26], -0.15, 2);
    }
  },
  // the one who answers, and the one who goes out
  dispatch: {
    people: [["dispatcher", -0.44, -0.25, 0.35, 0, 0.01], ["paramedic", 0.82, 0, -0.3, 0]],
    things(k) {
      desk(k, 1.4, 0.56, [-0.34, 0.26]);
      chair(k, [-0.44, -0.33]);
      screen(k, [0.14, 0.74, 0.24], -2.2);
      lamp(k, [-0.87, 0.74, 0.36]);
    }
  },
  // a couple, a house, and the papers for it
  home: { people: [["buyer1", -0.89, -0.14, 0.4, 0], ["buyer2", -0.35, 0.18, 0.35, 0], ["banker", 0.87, 0.05, -0.5, 0]], things(k) { house(k, [0.25, 0], -0.12); } },
  // two people read what companies have to say, and there is a lot of it
  readers: { people: [["reader1", -0.55, 0, 0.25, 3.2], ["reader2", 0.48, 0.05, -0.3, 0]], things(k) { reports(k, 15, [-0.05, 0, 0.12], 1); reports(k, 7, [-0.98, 0, 0.1], 5); reports(k, 4, [0.88, 0, 0.12], 9); } }
};

// The room one of them is in, which is there before they are
export function room(name) {
  const k = kit();
  (ROOMS[name] || ROOMS.callers)(k);
  const m = k.done();
  indoors(m.material, true, name === "home");
  return m;
}

// Returns make(name), which works in pieces: { g, who, things, step(t, look) } with everything in g; `who` are the people,
// and `look`, 0 to 1, is how much they turn to you.
export function acts(person) {
  return function* (name) {
    const a = ACTS[name] || ACTS.callers, g = new THREE.Group(), who = [];
    for (const [id, x, z, turn, start, busy] of a.people) {
      const m = person(id).place(x, z, turn, start);
      g.add(m);
      who.push({ m, busy });
      yield;
    }
    let things = null;
    if (a.things) { const k = kit(); a.things(k); g.add(things = k.done()); indoors(things.material, true, name === "home"); }
    return { g, who, things, step(t, look = 0) { who.forEach((p) => p.m.step(t, p.busy, look)); } };
  };
}
