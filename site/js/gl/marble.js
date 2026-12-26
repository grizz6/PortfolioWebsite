// The ball: a glossy marble that is the dot of an i, or comes out of a letter, and the way it bounces. It is
// what takes you from page to page, see js/flight.js.
import * as THREE from "../vendor/three.module.min.js";
import { SETTLED } from "../state.js";
import { clamp } from "../util.js";
import { hole } from "./letters.js";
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

// A ball that comes out of one of these letters when you leave, and goes back into one: another one every time, wherever
// there is a hole or the dot of an i or a j. While you are on the page there is none. z is how deep it sits.
export function within(letters, z, material) {
  const m = marble(0.1, material), places = letters.map((l) => ({ l, h: hole(l.ch) })).filter((p) => p.h);
  let last = null;
  // into this one, or into any but the last
  const go = (p) => {
    const free = p ? [p] : places.filter((q) => q !== last && q.l.m.parent.visible);
    last = free[Math.floor(Math.random() * free.length)] || last;
    last.l.m.add(m);
    m.position.set(last.h.x, last.h.y, z);
    m.scale.setScalar(last.h.ry * 10.2);         // it fills the hole
  };
  m.within = true;
  m.visible = false;
  m.has = (l) => places.some((p) => p.l === l);
  m.pick = (i) => go(places.find((p) => p.l === letters[i]));
  m.sink = () => { go(); m.landed = last.l; };   // it goes into `landed`
  m.from = (g, x, y, zz, r) => { g.add(m); m.position.set(x, y, zz); m.scale.setScalar(r * 10); };       // or it comes out of something else
  go(places[0]);
  m.landed = last.l;
  return m;
}
// how much wider the letter is, x seconds after a ball has gone into it
export const gulp = (x) => (x > 0 && x < 1.5 ? 0.09 * Math.exp(-x * 5) * Math.sin(x * 16) : 0);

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
