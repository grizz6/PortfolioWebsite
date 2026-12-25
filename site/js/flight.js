// The way from page to page. Every move is one flight, a "leg", from place a into its gate (the marble, or
// the hole in a letter), down a storm of ribbons and out into place b, with u running from 0 (on a) to 1 (on b). Going
// back plays the same leg from 1 to 0: you come out of the marble you once fell into. A leg follows a
// curve that starts from whatever speed it already has, so it can be turned round, or let go from a swipe,
// without a jolt.
import * as THREE from "./vendor/three.module.min.js";
import { clamp, lerp, smooth } from "./util.js";
import { FAR, plainColour } from "./gl/storm.js";
import { portion } from "./gl/screen.js";
import { BEND } from "./gl/gate.js";
import { SETTLED, drawOver, drawTo, have, newPicture, passage, pixels, play, steer, time } from "./stage.js";

const DUR = 2;                     // seconds one full flight takes
const KICK = 0.45;                 // the speed it starts with, so it answers at once
const A_END = 0.5, ARRIVE = 20;    // a is gone at A_END; b starts at 1/ARRIVE of its size
const TWIST = 10 * Math.PI / 180;
const FILL = 1.04;                 // how far the gate has to outgrow the screen
const HOLD = 6;                    // how long the page you leave stays put
const BURST = 0.74;                // the share of the dive in which the ribbons come out of the gate
const LONG = 15;                   // how much of the storm one flight goes through
const SLOW = 2.5, TOTAL = 6.5, R0 = 0.34, R1 = 0.54;

const step = (a, b, t) => smooth((t - a) / (b - a));
/* the next page hardly comes nearer while the ribbons burst out, and picks up once they have the screen */
const ramp = (u) => { const t = clamp((u - R0) / (R1 - R0)); return (R1 - R0) * (t * t * t - t * t * t * t / 2) + Math.max(0, u - R1); };
const run = (u) => (SLOW * u + (TOTAL - SLOW) * ramp(u) / ramp(1)) / TOTAL;

let leg = null, base = 0, inner, outer;
const size = new THREE.Vector2(), half = new THREE.Vector2(), under = new THREE.Color();
const on = { cross() {}, land() {}, words() {} };   // js/pages.js fills these in

export const flying = () => leg;
// everything the first flight needs, made beforehand
export function ready() { inner = inner || newPicture(); outer = outer || newPicture(); }
export const listen = (o) => Object.assign(on, o);

/* ---------- the dive ---------- */
const C = new THREE.Vector3(), P = new THREE.Vector3(), W = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), I = new THREE.Quaternion(), R = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

// keeps in mind how far the camera of s, where the scene put it, looks past the gate
function sight({ cam, gate: mesh }) {
  mesh.updateWorldMatrix(true, false);
  mesh.getWorldPosition(C);
  M.lookAt(cam.position, C, UP);
  leg.look = leg.look || { q: new THREE.Quaternion() };
  leg.look.q.setFromRotationMatrix(M).invert().multiply(cam.quaternion);
  leg.look.tan = Math.tan(cam.fov * Math.PI / 360);
  leg.look.dx = cam.view && cam.view.enabled ? cam.view.offsetX / cam.view.fullWidth : 0;
  leg.look.dy = cam.view && cam.view.enabled ? cam.view.offsetY / cam.view.fullHeight : 0;
}
// where the gate is on the screen, in shares of it: it goes to the middle as w goes to 1, and turns with e.
// Leaves the turn of the camera, away from the gate, in Q1.
function spot(w, e) {
  const l = leg.look;
  Q1.copy(l.q).slerp(I, w).multiply(R.setFromAxisAngle(Z.set(0, 0, 1), -TWIST * e));
  W.set(0, 0, -1).applyQuaternion(Q0.copy(Q1).invert());
  return { x: 0.5 - W.x / W.z / l.tan / (size.x / size.y) / 2 - l.dx * (1 - w), y: 0.5 - W.y / W.z / l.tan / 2 + l.dy * (1 - w) };
}

// where the ribbons come from: the gate or, when that is out of sight, the edge of the screen nearest to it
function eye(w, e) {
  const g = spot(0, 0), x = clamp(g.x), y = clamp(g.y);
  return x === g.x && y === g.y ? spot(w, e) : { x: lerp(x, 0.5, w), y: lerp(y, 0.5, w) };
}

// moves the camera of s from where the scene put it, at e = 0, into its gate, at e = 1. The picture of the
// storm in the gate grows with it. Returns where the gate is on screen.
function dive(s, e, w) {
  sight(s);
  const { cam, gate: mesh } = s, g = mesh.gate, tan = leg.look.tan, wide = tan * cam.aspect, corner = Math.hypot(tan, wide) * FILL;
  const k = mesh.getWorldScale(W).x, rx = g.rx * k, ry = g.ry * k;
  const end = g.round ? rx / Math.sin(Math.atan(corner)) : 0.96 / Math.hypot(wide / rx, tan / ry);
  if (cam.view) { cam.view.offsetX *= 1 - w; cam.view.offsetY *= 1 - w; }
  P.copy(cam.position).sub(C);
  const from = P.length();
  P.divideScalar(from);
  if (!g.round) P.lerp(Z.set(0, 0, 1).transformDirection(mesh.matrixWorld), smooth(e)).normalize();
  const dist = from * Math.pow(end / from, e);
  cam.position.copy(C).addScaledVector(P, dist);
  M.lookAt(cam.position, C, UP);
  const { x, y } = spot(w, e);
  cam.quaternion.setFromRotationMatrix(M).multiply(Q1);
  cam.near = Math.min(0.1, (dist - (g.round ? rx : 0)) * 0.5);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  g.u.uGateAt.value.set(x * size.x, y * size.y);
  leg.zoom = g.u.uGateZoom.value = g.round ? Math.tan(Math.asin(Math.min(0.999, rx / dist))) / corner : end / dist;
  g.u.uGateRim.value = 1 - step(0.72, 0.98, e);
  g.u.uGateOpen.value = step(0.03, 0.34, e);
  g.u.uGate.value = inner.texture;
  /* the picture in it reaches just as far as can be seen of it, on every side of the gate */
  const bend = g.round ? 1 + BEND * g.u.uGateRim.value : 1, reach = Math.hypot(size.x, size.y) * FILL * 0.75 * bend;
  const sx = 2 * Math.min(reach, Math.max(x, 1 - x) * size.x / leg.zoom * bend), sy = 2 * Math.min(reach, Math.max(y, 1 - y) * size.y / leg.zoom * bend);
  leg.fine = Math.min(leg.zoom, size.x / sx, size.y / sy);        // how large it is drawn: a full screen is 1
  leg.box.set(sx, sy).multiplyScalar(leg.fine);
  g.u.uGateRes.value.set(sx, sy);
  g.u.uGateShare.value.copy(leg.box).divide(size);
  return { x, y };
}
function shut(s) {
  s.gate.gate.u.uGateOpen.value = 0;
  s.cam.near = 0.1;
  s.cam.updateProjectionMatrix();
}

// the shadows of a scene that stands still need not be drawn again
function shade(s, on) {
  s.lamps = s.lamps || s.scene.children.filter((l) => l.isDirectionalLight);
  s.lamps.forEach((l) => { l.shadow.autoUpdate = on; });
}

/* ---------- one frame ---------- */
function draw(dt, p) {
  const { a, b, u } = leg, A = have(a.scene), B = have(b.scene), same = A === B, way = passage();
  pixels(size);
  for (const t of [inner, outer]) if (t.width !== size.x || t.height !== size.y) t.setSize(size.x, size.y);

  /* time slows down in the scene you leave, and starts in the one you come to as it opens */
  leg.ta += dt * (1 - step(0, 0.3, u));
  if (u > 0.6) leg.tb += dt;

  const e1 = clamp(u / A_END), e2 = clamp((u - 0.06) / 0.94), far = run(u), seeB = u > (same ? A_END : 0.43);
  if (same && leg.shows !== (e1 < 1 ? a : b)) { leg.shows = e1 < 1 ? a : b; A.enter(leg.shows.i, e1 < 1 || leg.tb > 1); }
  const big = Math.pow(ARRIVE, far - 1), share = clamp(big * 1.4, 0.3, 1);
  if (seeB) { portion(outer, share); shade(B, true); B.update(leg.tb, dt, p, false); drawTo(B, outer); }

  const wind = (middle, full, reach) => way.set((base + far) * LONG, TWIST * (2 * u - 1), leg.words, {
    picture: outer.texture, share, middle, size: full, colour: plainColour(b.ground, under), shown: seeB ? step(0.45, 0.6, u) : 0,
    scale: big, turn: TWIST * (1 - e2), open: step(0.45, 1, e2), reach, near: e1 < 1 ? Math.log(leg.zoom) : 0
  }, p);

  /* the eye of the storm is where the gate was, and glides to the middle while the next page comes up in it */
  const glide = step(0.08, 0.95, u);
  let at = null;
  if (e1 < 1) {
    shade(A, u < 0.3);
    A.update(leg.ta, dt, p, false);
    /* the ribbons burst out of the gate over a page that hardly moves yet; most of the dive is behind them */
    at = dive(A, Math.pow(e1, HOLD), glide);
    const go = clamp(e1 / BURST), out = (go + smooth(go)) / 2, { x, y } = eye(glide, Math.pow(e1, HOLD)), R = Math.min(size.x, size.y) / 2;
    if (out < 1) {
      wind(leg.box, half.copy(size).multiplyScalar(leg.fine));
      portion(inner, leg.box.x / size.x, leg.box.y / size.y);
      drawTo(way, inner);
      drawTo(A, null);
    }
    shut(A);
    if (out > 0) {
      const edge = Math.log(Math.hypot(size.x, size.y) / 2 * FILL / R), corner = Math.log(Math.hypot(Math.max(x, 1 - x) * size.x, Math.max(y, 1 - y) * size.y) / R / leg.zoom);
      wind(leg.box.set(x, y).multiply(size).multiplyScalar(2), half.copy(size).multiplyScalar(leg.zoom), out < 1 ? lerp(edge - 0.2, corner + 2.7, out) : FAR);
      if (out < 1) drawOver(way);
      else drawTo(way, null);
    }
  } else {
    if (!leg.look) { if (!same) A.update(leg.ta, 0, p, false); sight(A); }
    const { x, y } = eye(glide, 1);
    wind(leg.box.set(x, y).multiply(size).multiplyScalar(2), size);
    drawTo(way, null);
  }
  on.words(u, at, big, TWIST * (1 - e2));
}

/* ---------- legs ---------- */
function curve(to, kick) {
  const d = to - leg.u, T = DUR * clamp(Math.sqrt(Math.abs(d)), 0.45, 1);
  const c1 = leg.v * T + (kick ? Math.sign(d) * KICK : 0), c2 = leg.acc * T * T / 2;
  leg.to = to;
  leg.scrub = null;
  leg.tw = { t: 0, T, c: [leg.u, c1, c2, 10 * d - 6 * c1 - 3 * c2, -15 * d + 8 * c1 + 3 * c2, 6 * d - 3 * c1 - c2] };
}
function advance(dt) {
  if (leg.tw) {
    const w = leg.tw, c = w.c;
    w.t = Math.min(w.T, w.t + dt);
    const s = w.t / w.T;
    leg.u = clamp(c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * (c[4] + s * c[5])))));
    leg.v = (c[1] + s * (2 * c[2] + s * (3 * c[3] + s * (4 * c[4] + s * 5 * c[5])))) / w.T;
    leg.acc = (2 * c[2] + s * (6 * c[3] + s * (12 * c[4] + s * 20 * c[5]))) / (w.T * w.T);
    return w.t >= w.T;
  }
  const was = leg.u;
  leg.u = lerp(leg.u, leg.scrub, 1 - Math.exp(-dt * 20));
  if (dt > 0) leg.v = (leg.u - was) / dt;
  leg.acc = 0;
  return false;
}

function land() {
  const { to, a, b } = leg, end = to === 1 ? b : a, t = to === 1 ? leg.tb : leg.ta;
  if (to === 1) base += 1;
  if (leg.side !== to) on.cross(end);
  if (have(a.scene) === have(b.scene) && leg.shows !== end) have(end.scene).enter(end.i, to === 0);
  const done = leg;
  leg = null;
  steer(null);
  shade(have(end.scene), true);
  play(end.scene, t);
  on.land(end, done);
}

function frame(dt, p) {
  const there = advance(dt);
  const side = leg.u < A_END ? 0 : 1;
  if (side !== leg.side) { leg.side = side; on.cross(side ? leg.b : leg.a); }
  if (there) { on.words(leg.to, null, 1, 0); land(); return; }
  draw(dt, p);
}

// Both scenes have to be built. `back` starts on b and comes out of a. `held` waits for pull() and drop(),
// which follow a finger; without it the flight sets off by itself.
export function fly(a, b, { words, back = false, held = false, ...more }) {
  inner = inner || newPicture();
  outer = outer || newPicture();
  const A = have(a.scene), B = have(b.scene);
  leg = { a, b, u: back ? 1 : 0, v: 0, acc: 0, tw: null, scrub: back ? 1 : 0, to: back ? 0 : 1, side: back ? 1 : 0, back, shows: back ? b : a, words: passage().get((back ? a : b).key, words), ta: SETTLED, tb: 0, zoom: 1, fine: 1, box: new THREE.Vector2(), ...more };
  if (back) { base -= 1; leg.tb = time(); if (A !== B) A.enter(a.i, true); }
  else { leg.ta = time(); if (A !== B) B.enter(b.i, false); }
  steer(frame);
  if (!held) curve(leg.to, true);
  return leg;
}
export function turnRound() { curve(1 - leg.to, false); }
// k runs from 0 to 1 as the finger moves the way the leg goes
export function pull(k) { leg.tw = null; leg.scrub = leg.to === 1 ? k : 1 - k; }
export function drop(go) { curve(go ? leg.to : 1 - leg.to, false); }
