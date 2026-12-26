// The way from page to page. The page you leave and the next one are drawn once each, without their balls, and
// js/gl/brush.js takes you from one picture to the other, with u running from 0 to 1. The ball you leave with is the
// one of your page, from where it is just then, and the one that lands goes on bouncing where it touches down.
import * as THREE from "./vendor/three.module.min.js";
import { SETTLED, pointer } from "./state.js";
import { SHUT, TURNING, brush, stroke } from "./gl/brush.js";
import { paint, photo, portrait, sit } from "./gl/screen.js";
import { cold, have, play, steer, time, touch } from "./stage.js";
import { foot } from "./edges.js";

const DUR = 1.25;                      // seconds one way takes
const HURRY = 2.2;                     // how much faster it goes when you are in a hurry
const SOFT = 14;                       // how quickly it gets faster, or comes to a halt

let leg = null, way = null, from = null, to = null, old = null, fresh = null;
const px = new THREE.Vector2(), P = new THREE.Vector3(), S = new THREE.Vector3();

export const flying = () => !!leg;
export const hurry = () => { if (leg) leg.goal = HURRY; };

// where a ball is on the screen and how large, in short sides of it, from the middle; when it is out of
// sight, the place on the edge nearest to it
function spot({ ball, cam }, { w, h, foot: f }) {
  ball.updateWorldMatrix(true, false);
  const half = h + f / 2, r = ball.r * ball.getWorldScale(S).z / ball.getWorldPosition(P).distanceTo(cam.position) * cam.projectionMatrix.elements[5] * half;
  P.project(cam);
  return { x: Math.max(-1, Math.min(1, P.x)) * w, y: Math.max(-h, Math.min(h, P.y * half - f / 2)), r, within: ball.within };
}
// A photo of a page without its ball, whose shadow stays. The ball wears something plain meanwhile: its own
// material without colour would be a new one for the graphics card, which takes a moment to get ready.
const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function empty(renderer, s, was, target) {
  const m = s.ball.material;
  s.ball.material = UNSEEN;
  paint(renderer, s, target);
  s.ball.material = m;
  return target ? was : photo(renderer, was);
}

// The heavy work, one piece a frame, while the ball sets off. Each returns whether it is done.
const PIECES = [
  (r, dt) => {
    const s = have(leg.from), was = spot(s, leg);
    s.update(leg.left += dt, dt, pointer, false);                                        // one more frame of the page, which also says how fast its ball is
    from = empty(r, s, from);
    sit(r, s, old);
    leg.seen = { w: leg.w, h: leg.h, foot: leg.foot, a: spot(s, leg) };
    leg.seen.a.vx = dt && (leg.seen.a.x - was.x) / dt * DUR;
    leg.seen.a.vy = dt && (leg.seen.a.y - was.y) / dt * DUR;
    leg.on.leave();
    return true;
  },
  () => {
    /* a page that has never been drawn takes a while: not before the ball has come to rest in the middle */
    if (!leg.built || (leg.cold && leg.wait < 0.6)) return false;
    const s = have(leg.to);
    s.enter(leg.i, true);
    leg.on.dress();
    touch(s);
    s.update(SETTLED, 3, pointer, false);                                                // whatever follows something has caught up with it, and does not start with a jerk
    s.enter(leg.i, true);
    return true;
  },
  (r) => {
    const s = have(leg.to);
    touch(s);
    s.update(SETTLED, 0, pointer, false);
    to = empty(r, s, to);
    leg.b = spot(s, leg);
    return true;
  },
  (r) => { sit(r, have(leg.to), fresh); return true; }
];

function frame(dt, renderer) {
  if (!leg.piece && !have(leg.from)) return;                                             // the graphics card has lost it, and it is on its way
  renderer.getDrawingBufferSize(px);
  const part = window.innerHeight / (window.innerHeight + foot()), m = Math.min(px.x, px.y * part), w = px.x / m / 2, h = px.y * part / m / 2;
  if (leg.piece > 2 && (w !== leg.w || h !== leg.h)) leg.piece = 2;                      // the window has changed: draw the next page again
  leg.w = w;
  leg.h = h;
  leg.foot = px.y / m - 2 * h;
  leg.pace += (leg.goal - leg.pace) * (1 - Math.exp(-dt * SOFT));
  const was = leg.u, all = leg.seen ? dt * leg.pace / DUR : 0, late = leg.piece < PIECES.length;
  if (late && PIECES[leg.piece](renderer, dt)) leg.piece++;
  /* no next page yet: slow down to a halt just before the eye would open, while its blades go on turning */
  leg.wait += ((late && !leg.back && was > SHUT - leg.pace / DUR / SOFT ? 1 : 0) - leg.wait) * (1 - Math.exp(-dt * SOFT));
  if (leg.wait > 0.6) leg.still();
  const step = all * (1 - leg.wait);
  leg.turn += all * leg.wait * TURNING;
  if (leg.back) leg.u = Math.max(0, was - step);
  else leg.u = Math.min(was + step, late ? Math.max(SHUT, was) : 1);
  if (leg.u === (leg.back ? 0 : 1)) { land(); return; }
  /* the picture of the page you leave fills the window, whatever its shape is now, and the ball sets off from the same place in it */
  const { seen } = leg, big = Math.max(w / seen.w, h / seen.h);
  leg.a = { x: seen.a.x * big, y: seen.a.y * big, r: seen.a.r * big, within: seen.a.within, vx: seen.a.vx * big, vy: seen.a.vy * big };
  leg.sheet = [seen.w * big, (seen.h + seen.foot / 2) * big];
  const s = stroke(leg.u, leg.a, leg.b, w, h, leg.foot);
  way.look(from, to || from, old.texture, fresh.texture);
  way.set(s, leg, w, h, 1 / m, leg.foot);
  renderer.render(way.scene, way.cam);
  leg.on.go(leg.u, s, w, h);
}

function land() {
  const done = leg;
  leg = null;
  steer(null);
  if (!done.back) play(done.to, SETTLED);
  else play(done.from, done.left);
  done.end(!done.back);
}

// `built` gets the scene `to` ready; if it never will be, you come back to where you were. It is handed a promise
// that says when the ball has come to rest in the middle. `on` has leave(), called when there is a picture of the page
// you leave, dress(), when the next one can have its words, and go(u, s, w, h) in every frame. Resolves when the ball
// has landed: true on the next page, false on the old one.
export function fly({ from: a, to: b, i, dir, kind, ink, built, on }) {
  const self = leg = { from: a, to: b, i, dir, kind, ink, on, u: 0, pace: 1, goal: 1, turn: 0, wait: 0, piece: 0, back: false, built: false, cold: cold(b), left: time(), seen: null, a: null, sheet: null, b: { x: 0, y: 0, r: 0.02 } };
  built(new Promise((still) => { self.still = still; })).then(() => { self.built = true; }, () => { self.back = true; });
  ready();
  return new Promise((end) => { self.end = end; steer(frame); });
}
// the graphics card has lost everything: be there at once
export function drop() {
  if (!leg) return;
  const { end } = leg;
  leg = null;
  steer(null);
  end(true);
}

function ready() {
  way = way || brush();
  old = old || portrait();
  fresh = fresh || portrait();
}
// in a quiet moment, so that the first flight does not wait: have the pictures, and draw the brush once into `small`
export function rehearse(renderer, s, small) {
  if (leg) return;
  ready();
  const at = { x: 0.2, y: 0.1, r: 0.05 };
  empty(renderer, s, null, small);
  sit(renderer, s, old);
  sit(renderer, s, fresh);
  way.look(old.texture, fresh.texture, old.texture, fresh.texture);
  way.set(stroke(0.5, at, at, 0.5, 0.5), { kind: 0, ink: "black", dir: 1, turn: 0, sheet: [0.5, 0.5] }, 0.5, 0.5, 1 / 32);
  paint(renderer, way, small);
}
