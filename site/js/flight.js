// The way from page to page. Every move is one flight, a "leg", from place a into its gate (the marble, or
// the hole in a letter), down the tunnel and out into place b, with u running from 0 (on a) to 1 (on b). Going
// back plays the same leg from 1 to 0: you come out of the marble you once fell into. A leg follows a
// curve that starts from whatever speed it already has, so it can be turned round, or let go from a swipe,
// without a jolt.
import * as THREE from "./vendor/three.module.min.js";
import { clamp, lerp, smooth } from "./util.js";
import { plainColour } from "./gl/tunnel.js";
import { portion } from "./gl/screen.js";
import { SETTLED, drawTo, have, newPicture, passage, pixels, play, steer, time } from "./stage.js";

const DUR = 1.7;                   // seconds one full flight takes
const KICK = 0.45;                 // the speed it starts with, so it answers at once
const A_END = 0.5, ARRIVE = 20;    // a is gone at A_END; b starts at 1/ARRIVE of its size
const TWIST = 10 * Math.PI / 180;
const FILL = 1.04;                 // how far the gate has to outgrow the screen
const LONG = 15;                   // how much tunnel one flight goes through
const SLOW = 2.5, TOTAL = 6.5, R0 = 0.34, R1 = 0.54;

const step = (a, b, t) => smooth((t - a) / (b - a));
/* the tunnel moves slowly while the dive does the work and picks up as the gate fills the screen */
const ramp = (u) => { const t = clamp((u - R0) / (R1 - R0)); return (R1 - R0) * (t * t * t - t * t * t * t / 2) + Math.max(0, u - R1); };
const run = (u) => (SLOW * u + (TOTAL - SLOW) * ramp(u) / ramp(1)) / TOTAL;

let leg = null, base = 0, inner, outer;
const size = new THREE.Vector2(), ground = new THREE.Color(), accent = new THREE.Color(), want = new THREE.Color(), under = new THREE.Color();
const on = { cross() {}, land() {}, words() {} };   // js/pages.js fills these in

export const flying = () => leg;
// everything the first flight needs, made beforehand
export function ready() { inner = inner || newPicture(); outer = outer || newPicture(); }
export const listen = (o) => Object.assign(on, o);

/* ---------- the dive ---------- */
const C = new THREE.Vector3(), P = new THREE.Vector3(), W = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), I = new THREE.Quaternion(), R = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

// moves the camera of s from where the scene put it, at e = 0, into its gate, at e = 1. The picture of the
// tunnel in the gate grows with it. Returns where the gate is on screen, in shares of it.
function dive(s, e) {
  const { cam, gate: mesh } = s, g = mesh.gate, tan = Math.tan(cam.fov * Math.PI / 360), wide = tan * cam.aspect, corner = Math.hypot(tan, wide) * FILL;
  mesh.updateWorldMatrix(true, false);
  mesh.getWorldPosition(C);
  const k = mesh.getWorldScale(W).x, rx = g.rx * k, ry = g.ry * k;
  const end = g.round ? rx / Math.sin(Math.atan(corner)) : 0.96 / Math.hypot(wide / rx, tan / ry);
  if (cam.view) { cam.view.offsetX *= 1 - smooth(e); cam.view.offsetY *= 1 - smooth(e); }
  P.copy(cam.position).sub(C);
  const from = P.length();
  P.divideScalar(from);
  Q0.copy(cam.quaternion);
  M.lookAt(cam.position, C, UP);
  Q1.setFromRotationMatrix(M).invert().multiply(Q0);        // how far the camera looks past the gate
  if (!g.round) P.lerp(Z.set(0, 0, 1).transformDirection(mesh.matrixWorld), smooth(e)).normalize();
  const dist = from * Math.pow(end / from, e);
  cam.position.copy(C).addScaledVector(P, dist);
  M.lookAt(cam.position, C, UP);
  cam.quaternion.setFromRotationMatrix(M).multiply(Q1.slerp(I, smooth(e * 1.12))).multiply(R.setFromAxisAngle(Z.set(0, 0, 1), -TWIST * e));
  cam.near = Math.min(0.1, (dist - (g.round ? rx : 0)) * 0.5);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  C.project(cam);
  const x = (C.x + 1) / 2, y = (C.y + 1) / 2;
  g.u.uGateAt.value.set(x * size.x, y * size.y);
  g.u.uGateRes.value.copy(size);
  leg.zoom = g.u.uGateZoom.value = g.round ? Math.tan(Math.asin(Math.min(0.999, rx / dist))) / corner : end / dist;
  g.u.uGateRim.value = 1 - step(0.72, 0.98, e);
  g.u.uGateOpen.value = step(0.03, 0.34, e);
  g.u.uGate.value = inner.texture;
  g.u.uGateShare.value = leg.fine;
  return { x: x * 100, y: 100 - y * 100, e };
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

  /* it takes the colours of the page you are going to, also when you turn round on the way */
  const goal = leg.to === 1 ? b : a, k = leg.new ? 1 : 1 - Math.exp(-dt * 6);
  leg.new = false;
  ground.lerp(plainColour(goal.ground, want), k);
  accent.lerp(plainColour(goal.accent, want), k);
  way.set((base + far) * LONG, TWIST * (2 * u - 1), leg.words, {
    picture: outer.texture, share, size: e1 < 1 ? leg.box.copy(size).multiplyScalar(leg.fine = clamp(leg.zoom * 1.4, 0.3, 1)).ceil() : size, colour: plainColour(b.ground, under), shown: seeB ? step(0.45, 0.6, u) : 0,
    scale: big, turn: TWIST * (1 - e2), open: step(0.45, 1, e2)
  }, p, size.x / size.y, ground, accent);

  let at = null;
  if (e1 < 1) {
    portion(inner, leg.fine);
    drawTo(way, inner);
    shade(A, u < 0.3);
    A.update(leg.ta, dt, p, false);
    at = dive(A, e1);
    drawTo(A, null);
    shut(A);
  } else drawTo(way, null);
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
  leg = { a, b, u: back ? 1 : 0, v: 0, acc: 0, tw: null, scrub: back ? 1 : 0, to: back ? 0 : 1, side: back ? 1 : 0, back, shows: back ? b : a, words: passage().get((back ? a : b).key, words), ta: SETTLED, tb: 0, new: true, zoom: 0.2, fine: 0.3, box: new THREE.Vector2(), ...more };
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
