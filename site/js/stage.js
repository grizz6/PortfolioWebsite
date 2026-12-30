// The stage: one canvas behind the words, the scene that plays on it, and what lies under the pointer.
// A scene is { scene, cam, ball, fit(tall), enter(i, settled), update(t, dt, pointer, still), over(ray) }, made in pieces,
// and may have `rare` shadows, one in so many pictures, draw(target), alone(), press(hit), miss(), hover(hit) and rehearse(). It is built the first time it is
// needed, or in a quiet moment before. Its camera sees the window; what the stage has below that is added to the view
// here, except for a scene that is `whole` and sees to it itself.
import * as THREE from "./vendor/three.module.min.js";
import { SETTLED, calm, pointer, root, touchUI } from "./state.js";
import { clamp, follow, smooth, whole } from "./util.js";
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import { shades } from "./gl/light.js";
import { paint, picture } from "./gl/screen.js";
import { pacer, thrift } from "./pace.js";
import { look } from "./sky.js";
import { dig, foot } from "./edges.js";
import home from "./scenes/home.js";
import neighbourhood from "./scenes/projects.js";
import project from "./scenes/project.js";
import about, { prepare } from "./scenes/about.js";
import { prepare as people } from "./gl/people.js";
import contact from "./scenes/contact.js";
import { prepare as cats } from "./gl/cats.js";

export const TALL = 0.85;      // narrower than this, width over height, is a tall screen; css/responsive.css has the same number
const PIXELS = 3e6, FIRST = touchUI ? 0.95e6 : 1.6e6;        // the most a frame may have, and how many it gets at first
const SOFTLY = 0.8;            // seconds until the things on a page you come to move at their full speed
const PIECE = 3, HASTE = 8;    // how many ms of a frame go into getting other pages ready, and into one you wait for: more and more

const canvas = document.getElementById("stage");
const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), at2 = new THREE.Vector2();
let renderer, pace, made = {}, jobs = {}, now = null, clock = 0, from = 0, last = 0, turn = 0, dirty = true, owed = 0, coarser = false, round = 0, dull = false, pilot = null;
let wanted = "", since = 0, worked = 0;   // the page you wait for and since when, and when a piece of one was last made

// what three of the scenes have to load first; if that fails it is tried again the next time
const LOAD = { about: prepare, projects: people, contact: cats }, files = {};
const load = (name) => (files[name] = files[name] || LOAD[name]().catch((err) => { files[name] = null; throw err; }));
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
// bring the people of Projects to its scene when they are there, and try again if they do not come
async function call(s) {
  for (let i = 1; i < 6; i++) {
    const p = await load("projects").catch(() => null);
    if (made.projects !== s) return;
    if (p) { await bits(s.arrive(p), "projects"); shades(s.scene); redraw(); return; }
    await pause(i * 4000);
  }
}
// A page is made in pieces, a few in every frame, so that none comes late; each of these goes on from `yield` to `yield`.
const BUILD = {
  home: () => home(renderer),
  // the page does not wait for its people for long: they can come later
  projects: async () => {
    const sky = look();
    const p = await Promise.race([load("projects").then((q) => sky.then(() => q)).catch(() => null), pause(wanted ? 1500 : 900)]);
    return neighbourhood(renderer, projects, p);
  },
  project: () => project(renderer, projects),
  about: async () => about(renderer, await load("about"), stamps),
  contact: async () => {
    await load("contact");
    return contact(renderer);
  }
};
const door = new MessageChannel(), queue = [];
door.port1.onmessage = () => queue.shift()();
const after = () => new Promise((ok) => requestAnimationFrame(() => { queue.push(ok); door.port2.postMessage(0); }));       // when this frame has been drawn
// do a job in pieces; on the way from page to page only the one that is `wanted` goes on
async function bits(job, name) {
  for (;;) {
    while (pilot && wanted !== name) await after();
    const t = performance.now(), end = now ? t + (wanted === name ? HASTE + (t - since) * 0.1 : PIECE) : Infinity;        // nothing on the screen yet: all at once
    let r;
    do r = job.next(); while (!r.done && performance.now() < end);
    worked = performance.now();
    if (r.done) return r.value;
    await after();
  }
}
async function put(name) {
  const mine = made, s = await bits(await BUILD[name](), name);
  if (mine !== made) throw new Error("lost");            // and so has the graphics card
  shades(s.scene);
  await bits(fitted(s), name);
  made[name] = s;
  if (name === "projects" && !s.full) setTimeout(call, 0, s);
  return s;
}
export const have = (name) => made[name];
export async function build(name, haste) {
  if (haste) { wanted = name; since = performance.now(); }
  if (made[name]) return made[name];
  jobs[name] = jobs[name] || put(name).finally(() => { delete jobs[name]; });
  return jobs[name];
}
export const current = () => now;
export const redraw = () => { dirty = true; };
export const time = () => clock;
// while a pilot is at the controls it draws every frame, see js/flight.js
export const steer = (fn) => { pilot = fn; };

export function play(name, t = 0) {
  now = made[name];
  now.drawn = true;
  clock = from = t;
  dirty = true;
  wanted = "";
  round = 0;                             // the next picture has everything
  if (pace.page(name)) grain();
}

// a scene may take the shape of the window in pieces too
function* fitted(s) {
  const w = window.innerWidth, h = window.innerHeight, all = h + foot();
  s.cam.aspect = w / (s.whole ? all : h);
  s.cam.near = 0.1;
  const more = s.fit(w / h < TALL);
  if (more) yield* more;
  if (all > h && !s.whole) s.cam.setViewOffset(w, h, 0, 0, w, all); else s.cam.clearViewOffset();
  s.cam.updateProjectionMatrix();
}
const fit = (s) => whole(fitted(s));
// how many pixels a frame gets; it empties the canvas
const area = () => window.innerWidth * (window.innerHeight + foot()), fine = () => Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / area()));
const pacing = () => pacer(renderer.getContext(), Math.min(1, Math.sqrt(FIRST / area()) / fine()));
function grain() {
  renderer.setPixelRatio(fine() * pace.share);
  dirty = true;
}
function size() {
  dig();
  renderer.setSize(window.innerWidth, window.innerHeight + foot(), false);
  grain();
  Object.values(made).forEach(fit);
  round = 0;
}

// a point of the window on the whole stage; y goes from 1 at the top to -1 at the bottom
const below = (y) => 1 - (1 - y) * window.innerHeight / (window.innerHeight + foot());
// where the pointer touches the wall of a scene
export function touch({ cam }) {
  ray.setFromCamera(at2.set(pointer.x, below(pointer.y)), cam);
  if (ray.ray.intersectPlane(wall, point)) { pointer.wx = point.x; pointer.wy = point.y; }
}
// what is under a point of the window: { kind, ... } or null
export function probe(x, y) {
  if (!now || pilot) return null;
  at2.set(x / window.innerWidth * 2 - 1, below(1 - y / window.innerHeight * 2));
  ray.setFromCamera(at2, now.cam);
  return now.over(ray);
}

// Get a scene ready for the graphics card, in pieces: its programs, and then what they draw, one thing after the other in a
// small picture. The programs are made next to the page where the browser can do that; without it, the first drawing does it.
const FEED = 3;                // a layer of its own
let small = null;
function* programs(s) {
  if (!renderer.extensions.has("KHR_parallel_shader_compile")) return;
  s.programs = new Set();
  for (const o of [...s.scene.children]) if (!o.isLight) { renderer.compile(o, s.cam, s.scene).forEach((m) => s.programs.add(m)); yield; }
}
const linked = (s) => [...(s.programs || [])].every((m) => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); });
function* feed(s) {
  const all = [], { cam, scene, ball } = s, seen = cam.layers.mask, there = ball.visible;
  ball.visible = true;                   // also where it only shows on the way
  scene.traverseVisible((o) => { if (o.isLight) o.layers.enable(FEED); else if (o.isMesh || o.isPoints || o.isLine) all.push(o); });
  for (const o of all) {
    o.layers.enable(FEED);
    cam.layers.set(FEED);
    renderer.setRenderTarget(small);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    cam.layers.mask = seen;
    o.layers.disable(FEED);
    ball.visible = there;
    yield;
    ball.visible = true;
  }
  ball.visible = there;
}
function shot(s) { paint(renderer, s, small); }
export async function ready(s, name) {
  if (s.drawn) return;
  s.getting = s.getting || (async () => {
    small = small || picture();
    small.setSize(48, 32);
    await bits(programs(s), name);
    for (let i = 0; i < 90 && !linked(s); i++) await after();
    if (now === s) return;
    s.enter(wantedProject, true);
    s.update(SETTLED, 0, pointer, false);
    await bits(feed(s), name);
    if (now === s) return;
    shot(s);
    s.drawn = true;
  })();
  await s.getting;
}
let wantedProject = 0;
// which project is on its page when that is what you wait for
export const wantProject = (i) => { wantedProject = i; };

// Get every other page ready while you look at the first one, so that no move has to wait for anything.
const quiet = async () => { do await after(); while (pilot || !now); };      // never on the way to a page
// `rehearse` draws the way from page to page once into a small picture
export async function warm(rehearse) {
  await quiet();
  small = small || picture();
  small.setSize(48, 32);
  rehearse(renderer, now, small);
  for (const name of ["about", "projects", "project", "contact", "home"]) {
    let s;
    await quiet();
    try { s = await build(name); await ready(s, name); } catch (err) { continue; }
    for (let i = 0; name === "project" && i < projects.length; i++) {       // each project has an object of its own
      await quiet();
      if (now === s) break;
      s.enter(i, true);
      s.update(SETTLED, 0, pointer, false);
      await bits(feed(s), name);
    }
    await quiet();
    if (now !== s && s.rehearse) { s.rehearse(); shot(s); s.enter(0, true); }
  }
}

// How far things move on in a picture, in seconds. The screen shows pictures at even times, so it is a whole number of its
// turns, also after a late one: that keeps every speed even. What the clock says beyond that is made up for little by little.
// After a stall of more than MOST ms things carry on from where they were, unless every picture takes that long.
const MOST = 84;
let stalled = false;
function step(gap) {
  const again = stalled;
  stalled = gap > MOST;
  if (stalled) { owed = 0; return again ? Math.min(gap, 100) / 1000 : 0.034; }
  const turns = Math.max(1, Math.round(gap / pace.beat)) * pace.beat, even = Math.abs(gap - turns) < pace.beat * 0.35 ? turns : gap;
  owed = clamp(owed + gap - even, -8, 8);
  const some = owed * 0.08;
  owed -= some;
  return (even + some) / 1000;
}

function frame(ms) {
  requestAnimationFrame(frame);
  pace.turn(ms - turn);
  turn = ms;
  if (ms - last < pace.every * 0.75) return;             // a screen that is faster than this: not every turn, but evenly
  if (coarser && !pilot) { coarser = false; grain(); }
  const gap = ms - last, dt = step(gap), still = calm.matches;
  last = ms;
  if (document.hidden || !now || (still && !dirty && !pilot)) return;
  dirty = false;
  if (pilot) {
    pilot(dt, renderer);
    if (pilot) return;                   // it has landed: go straight on with the page, so that no frame is lost
  }

  const p = pointer;
  if (still) p.x = p.y = p.on = p.vx = p.vy = p.von = 0;
  else { follow(p, "x", "vx", p.tx, dt, 5.5); follow(p, "y", "vy", p.ty, dt, 5.5); follow(p, "on", "von", p.over, dt, 6); }

  touch(now);
  clock += dt;
  now.update(still ? 6 : clock, dt * smooth(0.12 + (clock - from) / SOFTLY), p, still);
  pace.begin();
  /* shadows and reflections are soft: they take turns, so that no picture has to do both */
  const all = still || !round;
  round = round % ((now.rare || 2) + (thrift.on ? 1 : 0)) + 1;
  dull = !all && round !== 1;
  thrift.mirror = all || round === 2;
  paint(renderer, now);
  dull = false;
  thrift.mirror = true;
  pace.end();
  /* a frame in which something else was done says nothing about how long drawing takes */
  if (gap > 250 || clock < 0.4 || still) return;
  coarser = pace.judge(gap, clock > 1 && performance.now() - worked > 60) || coarser;
}

// false when the browser has no 3D graphics
export function initStage() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (err) { return false; }
  renderer.debug.checkShaderErrors = false;      // asking makes the page wait for the graphics card
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  /* the shadows are drawn first, from the sun. They are soft, so every second picture is enough. */
  const { shadowMap } = renderer, cast = shadowMap.render;
  shadowMap.render = (...a) => { if (!dull) cast.apply(shadowMap, a); };
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  pace = pacing();
  size();
  window.addEventListener("resize", size);
  calm.addEventListener("change", redraw);
  /* the graphics card can drop everything it holds, on phones mostly: build it all again */
  canvas.addEventListener("webglcontextrestored", () => { now = null; made = {}; jobs = {}; pace = pacing(); root.dispatchEvent(new Event("stage")); });
  last = turn = performance.now();
  requestAnimationFrame(frame);
  return true;
}
