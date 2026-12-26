// The stage: one canvas behind the words, the scene that plays on it, and what lies under the pointer.
// A scene is { scene, cam, ball, fit(tall), enter(i, settled), update(t, dt, pointer, still), over(ray) }
// and may have draw(target), alone(), press(hit), miss(), hover(hit) and rehearse(). It is built the first time it is
// needed, or in a quiet moment before. Its camera sees the window; what the stage has below that is added to the view
// here, except for a scene that is `whole` and sees to it itself.
import * as THREE from "./vendor/three.module.min.js";
import { SETTLED, calm, pointer, root } from "./state.js";
import { clamp } from "./util.js";
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import { paint, picture } from "./gl/screen.js";
import { dig, foot } from "./edges.js";
import home from "./scenes/home.js";
import neighbourhood from "./scenes/projects.js";
import project from "./scenes/project.js";
import about, { prepare } from "./scenes/about.js";
import { prepare as people } from "./gl/people.js";
import contact from "./scenes/contact.js";
import { prepare as cats } from "./gl/cats.js";

export const TALL = 0.85;      // narrower than this, width over height, is a tall screen; css/responsive.css has the same number
const PIXELS = 4e6;            // the most a frame may have
const SLOW = 21;               // a frame longer than this, in ms, is too slow: draw fewer pixels
const LEAST = 0.62, STEP = 0.85; // but never fewer than this share of them, side by side

const canvas = document.getElementById("stage");
const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), at2 = new THREE.Vector2();
let renderer, made = {}, now = null, clock = 0, last = 0, dirty = true, share = 1, usual = 1 / 60, coarser = false;
// how long frames take: one count for a scene at rest, one for scenes with a lot going on (`heavy`)
const counts = [0, 1].map(() => ({ sum: 0, seen: 0, full: 0 }));     // full: the mean with all the pixels
let kept = false, pilot = null;

// what three of the scenes have to load first; if that fails it is tried again the next time
const LOAD = { about: prepare, projects: people, contact: cats }, files = {};
const load = (name) => (files[name] = files[name] || LOAD[name]().catch((err) => { files[name] = null; throw err; }));
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
// bring the people of Projects to its scene when they are there, and try again if they do not come
async function call(s) {
  for (let i = 1; i < 6; i++) {
    const p = await load("projects").catch(() => null);
    if (made.projects !== s) return;
    if (p) { s.arrive(p); redraw(); return; }
    await pause(i * 4000);
  }
}
const BUILD = {
  home: () => home(renderer),
  // the page does not wait for its people for long: they can come later
  projects: async (still) => {
    const p = await Promise.race([load("projects").catch(() => null), pause(still ? 1500 : 900)]);
    await still;
    const s = neighbourhood(renderer, projects, p);
    if (!p) setTimeout(call, 0, s);
    return s;
  },
  project: () => project(renderer, projects),
  about: async (still) => {
    const p = await load("about");
    await still;
    return about(renderer, p, stamps);
  },
  contact: async (still) => {
    await load("contact");
    await still;
    return contact(renderer);
  }
};
export const have = (name) => made[name];
// what the graphics card has not drawn before takes it a while
export const cold = (name) => !made[name] || !made[name].drawn;
// `still`: a scene that has to load something first is not put together before then, for that takes a moment
export async function build(name, still) {
  if (!made[name]) {
    const s = await BUILD[name](still);
    if (!made[name]) { made[name] = s; fit(s); }
  }
  return made[name];
}
export const current = () => now;
export const redraw = () => { dirty = true; };
export const time = () => clock;
// while a pilot is at the controls it draws every frame, see js/flight.js
export const steer = (fn) => { pilot = fn; };

export function play(name, t = 0) {
  now = made[name];
  now.drawn = true;
  clock = t;
  dirty = true;
  counts[0].sum = counts[0].seen = 0;
}

function fit(s) {
  const w = window.innerWidth, h = window.innerHeight, all = h + foot();
  s.cam.aspect = w / (s.whole ? all : h);
  s.cam.near = 0.1;
  s.fit(w / h < TALL);
  if (all > h && !s.whole) s.cam.setViewOffset(w, h, 0, 0, w, all); else s.cam.clearViewOffset();
  s.cam.updateProjectionMatrix();
}
// how many pixels a frame gets; it empties the canvas
function grain() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (window.innerWidth * (window.innerHeight + foot())))) * share);
  dirty = true;
}
function size() {
  dig();
  renderer.setSize(window.innerWidth, window.innerHeight + foot(), false);
  grain();
  Object.values(made).forEach(fit);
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

// Have the graphics card get the programs of a scene ready next to the page. That needs this extension; without
// it the first drawing does it.
export function compile(s) {
  if (!s.ready) s.ready = renderer.extensions.has("KHR_parallel_shader_compile") ? renderer.compileAsync(s.scene, s.cam).catch(() => {}) : Promise.resolve();
  return s.ready;
}

// Build every scene in quiet moments, a piece at a time, and have the graphics card get its
// programs ready, so that no move has to wait for anything.
const idle = () => new Promise((ok) => (window.requestIdleCallback || setTimeout)(ok, { timeout: 700 }));
const quiet = async () => { do { await idle(); if (pilot) await new Promise((ok) => setTimeout(ok, 300)); } while (pilot); };      // never on the way to a page
// `rehearse` draws the way from page to page once into a small picture
export async function warm(rehearse) {
  const small = picture();
  small.setSize(48, 32);
  await quiet();
  rehearse(renderer, now, small);
  for (const name of ["about", "projects", "project", "contact", "home"]) {
    if (LOAD[name]) await load(name).catch(() => {});
    await quiet();
    try { await build(name); } catch (err) { continue; }
    const s = made[name];
    await quiet();
    if (now === s) continue;
    s.enter(0, true);
    s.update(SETTLED, 0, pointer, false);
    await compile(s);
    await quiet();
    if (now !== s) { paint(renderer, s, small); s.drawn = true; }
    for (let i = 1; name === "project" && i < projects.length; i++) {       // each project has an object of its own
      await quiet();
      if (now === s) break;
      s.enter(i, true);
      s.update(SETTLED, 0, pointer, false);
      paint(renderer, s, small);
    }
    if (now !== s && s.rehearse) { s.rehearse(); paint(renderer, s, small); s.enter(0, true); }
  }
  small.dispose();
}

// A screen that cannot keep up gets fewer pixels, a step at a time. If the fewest are no faster than all of
// them were, the pixels were not the reason (a laptop or a phone that saves its battery draws 30 frames a
// second, whatever you give it), and it gets them all back for good.
function pace(c) {
  if (c.seen < 60) return;
  const mean = c.sum / c.seen, was = share;
  c.sum = c.seen = 0;
  if (share === 1) c.full = mean;
  if (mean <= SLOW || kept) return;
  if (share > LEAST) share = Math.max(LEAST, share * STEP);
  else if (c.full && mean > c.full * 0.9) { share = 1; kept = true; }
  if (share === was) return;
  coarser = true;                        // at the start of the next frame
  counts.forEach((k) => { k.sum = k.seen = 0; });
}

function frame(ms) {
  requestAnimationFrame(frame);
  if (coarser && !pilot) { coarser = false; grain(); }
  // a late frame moves things on by little more than a usual one, so that nothing jumps
  const gap = ms - last, real = clamp(gap / 1000, 0, 0.1), dt = Math.min(real, usual * 1.6), still = calm.matches;   // after a stall, carry on from where it was
  last = ms;
  usual += (real - usual) * 0.12;
  if (document.hidden || !now || (still && !dirty && !pilot)) return;
  dirty = false;
  if (pilot) {
    pilot(dt, renderer);
    if (pilot) return;                   // it has landed: go straight on with the page, so that no frame is lost
  }

  const p = pointer, e = 1 - Math.exp(-dt * 3.2);
  if (still) p.x = p.y = p.on = 0;
  else { p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; p.on += (p.over - p.on) * e; }

  touch(now);
  clock += dt;
  now.update(still ? 6 : clock, dt, p, still);
  paint(renderer, now);

  if (gap > 250 || clock < 3) return;
  const c = counts[now.heavy ? 1 : 0];
  c.sum += gap;
  c.seen++;
  counts.forEach(pace);
}

// false when the browser has no 3D graphics
export function initStage() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (err) { return false; }
  renderer.debug.checkShaderErrors = false;      // asking makes the page wait for the graphics card
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  size();
  window.addEventListener("resize", size);
  calm.addEventListener("change", redraw);
  /* the graphics card can drop everything it holds, on phones mostly: build it all again */
  canvas.addEventListener("webglcontextrestored", () => { made = {}; root.dispatchEvent(new Event("stage")); });
  last = performance.now();
  requestAnimationFrame(frame);
  return true;
}
