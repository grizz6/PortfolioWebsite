// The ball: a glossy marble that is the dot of an i, or lives in a letter, and the way it bounces. It is what
// takes you from page to page, see js/flight.js.
import * as THREE from "../vendor/three.module.min.js";
import { SETTLED } from "../state.js";
import { clamp } from "../util.js";
import { lacquer } from "./light.js";

const TOUCH = 0.13;   // the part of a beat it spends on the ground
const GIVE = 0.14;    // how much it flattens there

// `target` is a larger, unseen ball around it, so the marble is easy to click while it moves
export function marble(r, material) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 48), material || lacquer({ roughness: 0.16, clearcoatRoughness: 0.03 }));
  m.r = r;
  m.castShadow = true;
  m.target = new THREE.Mesh(new THREE.SphereGeometry(r * 1.9, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  m.add(m.target);
  return m;
}

// One bounce after another, for ever, each `beat` seconds long. n counts them, up is the height from 0 to
// 1, flat how far the marble is pressed together, and s runs from 0 to 1 while it is in the air.
export function bounce(t, beat) {
  const n = Math.floor(t / beat), k = t / beat - n;
  if (k < TOUCH) return { n, s: 0, up: 0, flat: Math.sin(Math.PI * k / TOUCH) * GIVE };
  const s = (k - TOUCH) / (1 - TOUCH);
  return { n, s, up: 4 * s * (1 - s), flat: 0 };
}

// The clock of a ball. It touches down at the moment SETTLED, when it has just come from another page.
export const beats = (t, beat) => Math.max(0, t) + 2 * beat - SETTLED % (2 * beat) + 1e-6;

// A ball that lives in the hole of a letter; `h` is what hole() of js/gl/letters.js says, and z how deep it sits.
export function inmate(h, z, material) {
  const r = Math.min(h.rx * 0.86, h.ry * 0.7), m = marble(r, material), low = h.y - h.ry + r * 1.12, room = Math.max(0, h.ry * 1.9 - r * 2.12);
  m.position.set(h.x, low, z);
  m.live = (t, still) => {
    const q = still ? REST : bounce(beats(t, 1.05), 1.05);
    m.position.y = low + q.up * room;
    m.scale.set(1 + q.flat * 0.6, 1 - q.flat, 1);
  };
  return m;
}

const REST = { n: 0, s: 0, up: 0, flat: 0 };

// Moves the marble along a row of places; at(n) is where it lands the nth time. `rise` is how far above
// the straight line between two of them it goes, and `far` adds to that for every unit it has to cross.
// `out` is how far it comes towards you on the way.
export function hop(ball, at, t, { beat = 1.35, rise = 0.5, far = 0, out = 0, size = 1, still = false }) {
  const q = still ? REST : bounce(beats(t, beat), beat), from = at(q.n), to = at(q.n + 1);
  const wide = from.distanceTo(to), way = Math.sign(to.x - from.x) || 1;
  ball.position.lerpVectors(from, to, q.s);
  ball.position.y += q.up * (rise + far * wide);
  ball.position.z += q.up * out;
  ball.scale.set(1 + q.flat * 0.6, 1 - q.flat, 1).multiplyScalar(clamp(size, 0.001, 2));
  ball.rotation.z = -way * q.s * Math.PI * 2;   // one turn through the air
  return q;
}
