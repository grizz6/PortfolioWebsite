// The way from page to page. The page you leave becomes a picture, the next one is drawn behind it, and the
// brush of js/gl/brush.js takes you from one to the other, with u running from 0 to 1. A finger can hold it
// anywhere, a push the other way turns it round, and a tap or a push the same way goes straight to the end.
import * as THREE from "./vendor/three.module.min.js";
import { projects } from "../data/projects.js";
import { clamp, lerp } from "./util.js";
import { stroke } from "./gl/brush.js";
import { SETTLED, drawTo, have, newPicture, passage, pixels, play, steer, time } from "./stage.js";

const DUR = 1.25;                  // seconds one full way takes
const PASSED = [0.45, 0.88];       // when the ink has reached the words of the next page, and the menu
const SHOWN = 0.3;                 // before this nothing of the next page can be seen
const KIND = { home: 0, projects: 1, about: 2, contact: 3 };     // the pattern in the ring

const night = (p) => p.page === "project" && new THREE.Color(projects[p.i].ground).getHSL({}).l < 0.1;

let leg = null, inner, outer;
const size = new THREE.Vector2(), P = new THREE.Vector3(), W = new THREE.Vector3();
const on = { leave() {}, pass() {}, words() {}, land() {} };   // js/pages.js fills these in

export const flying = () => leg;
export const listen = (o) => Object.assign(on, o);
// made beforehand, so that the first flight does not have to
export function ready() {
  inner = inner || newPicture();
  outer = outer || newPicture();
  pixels(size);
  for (const t of [inner, outer]) if (t.width !== size.x || t.height !== size.y) t.setSize(size.x, size.y);
}

// where the gate is on the screen and how large, in short sides of it, from the middle; when it is out of
// sight, the place on the edge nearest to it
function spot({ gate: mesh, cam }) {
  const m = Math.min(size.x, size.y), w = size.x / m / 2, h = size.y / m / 2;
  mesh.updateWorldMatrix(true, false);
  const r = mesh.gate.r * mesh.getWorldScale(W).x / mesh.getWorldPosition(P).distanceTo(cam.position) / Math.tan(cam.fov * Math.PI / 360) * h;
  P.project(cam);
  return { x: clamp(P.x, -1, 1) * w, y: clamp(P.y, -1, 1) * h, r, w, h };
}

function frame(dt, p) {
  if (leg.held) leg.u = lerp(leg.u, leg.pulled, 1 - Math.exp(-dt * 20));
  else leg.u = clamp(leg.u + (leg.end ? dt : -dt) / DUR);
  const { u, from, to, gate } = leg, passed = PASSED.filter((k) => u > k).length;
  if (passed !== leg.passed) on.pass(leg.passed = passed, from, to);
  if (!leg.held && u === leg.end) { land(); return; }

  /* the next page is drawn once at the start, when nothing moves yet, and then from when it can be seen */
  if (!leg.drawn || u > SHOWN) {
    const B = have(to.scene);
    leg.drawn = true;
    leg.t += dt;
    B.update(leg.t, dt, p, false);
    drawTo(B, outer);
  }
  const s = stroke(u, gate, gate.w, gate.h), way = passage();
  s.gateX = gate.x;
  s.gateY = gate.y;
  way.set(u, s, to.page === "project" ? to.i % 4 : KIND[to.page], leg.night, inner, outer, pixels(size));
  drawTo(way, null);
  on.words(u, s);
}

function land() {
  const done = leg, p = done.end ? done.to : done.from;
  leg = null;
  steer(null);
  if (!done.end && done.from.scene === done.to.scene) have(p.scene).enter(p.i, true);
  play(p.scene, done.end ? done.t : done.left);
  on.land(p, done);
}

// Both scenes have to be built. `dir` is 1 for a push forward and -1 for one back. `held` waits for pull() and
// drop(), which follow a finger; without it the flight sets off by itself.
export function fly(from, to, { dir = 1, held = false, ...more } = {}) {
  ready();
  drawTo(have(from.scene), inner);
  leg = { from, to, dir, held, u: 0, pulled: 0, end: 1, passed: 0, drawn: false, night: night(from) || night(to), gate: spot(have(from.scene)), left: time(), t: SETTLED, ...more };
  have(to.scene).enter(to.i, true);
  on.leave(from, to);
  steer(frame);
}
export function turnRound() { leg.end = 1 - leg.end; }
export function finish() { if (leg && !leg.held) land(); }
// k runs from 0 to 1 as the finger moves
export function pull(k) { leg.pulled = k; }
export function drop(go) { leg.held = false; leg.end = go ? 1 : 0; }
