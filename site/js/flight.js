// The way from page to page. The page you leave becomes a picture, the next one is drawn behind it, and the
// brush of js/gl/brush.js takes you from one to the other, with u running from 0 to 1. A finger can hold it
// anywhere, a push the other way turns it round, and a tap or a push the same way goes straight to the end.
import * as THREE from "./vendor/three.module.min.js";
import { projects } from "../data/projects.js";
import { clamp, lerp } from "./util.js";
import { stroke } from "./gl/brush.js";
import { SETTLED, drawTo, have, hold, newPicture, passage, pixels, play, steer, time } from "./stage.js";

const DUR = 1.25;                  // seconds one full way takes
const PASSED = [0.32, 0.36, 0.84];       // when the words of the next page come, and when the menu is in the tunnel and out of it
const EARLY = 0.1;                 // until here nothing can be seen to move
const KIND = { home: 0, projects: 1, about: 2, contact: 3 };     // the pattern in the ring

const night = (p) => p.page === "project" && new THREE.Color(projects[p.i].ground).getHSL({}).l < 0.1;

let leg = null, inner, outer;
const size = new THREE.Vector2(), P = new THREE.Vector3(), W = new THREE.Vector3();
const on = { leave() {}, pass() {}, words() {}, land() {} };   // js/pages.js fills these in

export const flying = () => leg;
export const listen = (o) => Object.assign(on, o);
// the two pictures, as large as the screen
function ready() {
  inner = inner || newPicture();
  outer = outer || newPicture();
  pixels(size);
  for (const t of [inner, outer]) { if (t.width !== size.x || t.height !== size.y) t.setSize(size.x, size.y); hold(t); }
}
// in a quiet moment: have the pictures, and draw the brush once into a small one, so that the first flight does not wait
export function rehearse(small) {
  ready();
  const way = passage();
  way.set(stroke(0.4, { x: 0, y: 0, r: 0.1 }, 0.5, 0.5), 0, new THREE.Color(), false, inner, outer, small);
  drawTo(way, small);
}

// where the gate is on the screen and how large, in short sides of it, from the middle; when it is out of
// sight, the place on the edge nearest to it
function spot({ gate: mesh, cam }) {
  const m = Math.min(size.x, size.y), w = size.x / m / 2, h = size.y / m / 2;
  mesh.updateWorldMatrix(true, false);
  const r = mesh.gate.r * mesh.getWorldScale(W).x / mesh.getWorldPosition(P).distanceTo(cam.position) / Math.tan(cam.fov * Math.PI / 360) * h;
  P.project(cam);
  return { x: clamp(P.x, -1, 1) * w, y: clamp(P.y, -1, 1) * h, r, w, h, color: mesh.gate.color.clone() };
}

// the next page, only as much of it as shows at the end of the tunnel
function next(dt, p, s) {
  const B = have(leg.to.scene), { width: w, height: h } = outer, m = Math.min(w, h);
  const wide = Math.min(w, Math.ceil(2 * s.end / s.size * m) + 4), high = Math.min(h, Math.ceil(2 * s.end / s.size * m) + 4);
  leg.t += dt;
  B.update(leg.t, dt, p, false);
  outer.scissorTest = true;
  outer.scissor.set(Math.floor((w - wide) / 2), Math.floor((h - high) / 2), wide, high);
  drawTo(B, outer);
}
// The heavy work, one piece a frame, while nothing can be seen to move: a picture of the page you leave, the
// words and the scene of the next one, and its first drawing.
const PIECES = [
  () => { ready(); drawTo(have(leg.from.scene), inner); },
  () => { have(leg.to.scene).enter(leg.to.i, true); on.leave(leg.from, leg.to); },
  next
];

function frame(dt, p) {
  const { from, to, gate } = leg, early = leg.piece < PIECES.length, was = leg.u;
  if (leg.held) {
    leg.u = lerp(was, early ? Math.min(leg.pulled, EARLY) : leg.pulled, 1 - Math.exp(-dt * 20));
    leg.speed = clamp((leg.u - was) / Math.max(dt, 0.001), -3, 3);
  } else {
    /* a change of direction, or a finger that lets go, bends the speed; it never jumps */
    leg.speed += ((leg.end ? 1 : -1) / DUR - leg.speed) * (1 - Math.exp(-dt * 16));
    leg.u = clamp(was + leg.speed * dt, 0, early ? EARLY : 1);
    if (leg.u === leg.end) { land(); return; }
  }
  const s = stroke(leg.u, gate, gate.w, gate.h), way = passage(), passed = PASSED.filter((k) => leg.u > k).length;
  if (early) PIECES[leg.piece++](dt, p, s);
  else if (s.open > 0) next(dt, p, s);
  way.set(s, to.page === "project" ? to.i % 4 : KIND[to.page], gate.color, leg.night, inner, outer, pixels(size));
  drawTo(way, null);
  if (leg.piece < 2) return;
  if (passed !== leg.passed) on.pass(leg.passed = passed, from, to);
  on.words(leg.u, s);
}

function land() {
  if (leg.end && leg.piece < 2) PIECES[1]();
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
  pixels(size);
  leg = { from, to, dir, held, u: 0, speed: 1 / DUR, pulled: 0, end: 1, piece: 0, passed: 0, night: night(from) || night(to), gate: spot(have(from.scene)), left: time(), t: SETTLED, ...more };
  steer(frame);
}
export function turnRound() { leg.end = 1 - leg.end; }
export function finish() { if (leg && !leg.held) land(); }
// k runs from 0 to 1 as the finger moves
export function pull(k) { leg.pulled = k; }
export function drop(go) { leg.held = false; leg.end = go ? 1 : 0; }
