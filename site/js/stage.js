// The stage: one canvas behind the words, the scene that plays on it, and what lies under the pointer.
// A scene is { scene, cam, fit(tall), enter(i, settled), update(t, dt, pointer, still), over(ray) }
// and may have draw(target), press(hit), miss(), hover(hit) and rehearse(). It is built the first time it is
// needed, or in a quiet moment before.
import * as THREE from "./vendor/three.module.min.js";
import { calm, pointer, root } from "./state.js";
import { clamp } from "./util.js";
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import { covers, drawn, rehearse } from "./curtain.js";
import { paint, picture } from "./gl/screen.js";
import home from "./scenes/home.js";
import row from "./scenes/projects.js";
import project from "./scenes/project.js";
import about, { prepare } from "./scenes/about.js";
import contact from "./scenes/contact.js";

export const TALL = 0.85;      // narrower than this, width over height, is a tall screen; css/responsive.css has the same number
const PIXELS = 4e6;            // the most a frame may have
const SLOW = 21;               // a frame longer than this, in ms, is too slow: draw fewer pixels
const LEAST = 0.62, STEP = 0.85; // but never fewer than this share of them, side by side
export const SETTLED = 12;     // seconds into a scene when everything has arrived

const canvas = document.getElementById("stage");
const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), at2 = new THREE.Vector2();
let renderer, photos, made = {}, now = null, clock = 0, last = 0, dirty = true, share = 1, usual = 1 / 60, coarser = false;
// how long frames take: one count for a scene at rest, one for scenes with a lot going on (`heavy`)
const counts = [0, 1].map(() => ({ sum: 0, seen: 0, full: 0 }));     // full: the mean with all the pixels
let kept = false, late = false, skip = false;

const BUILD = {
  home: () => home(renderer),
  projects: () => row(renderer, projects),
  project: () => project(renderer, projects),
  about: async () => {
    photos = photos || prepare().catch((err) => { photos = null; throw err; });   // a load that fails is tried again the next time
    return about(renderer, await photos, stamps);
  },
  contact: () => contact(renderer)
};
export const have = (name) => made[name];
export async function build(name) {
  if (!made[name]) {
    const s = await BUILD[name]();
    if (!made[name]) { made[name] = s; fit(s); }
  }
  return made[name];
}
export const current = () => now;
export const redraw = () => { dirty = true; };

export function play(name, t = 0) {
  now = made[name];
  clock = t;
  dirty = true;
  counts[0].sum = counts[0].seen = 0;
}

function fit(s) {
  const w = window.innerWidth, h = window.innerHeight;
  s.cam.aspect = w / h;
  s.cam.near = 0.1;
  s.fit(w / h < TALL);
  s.cam.updateProjectionMatrix();
}
// how many pixels a frame gets; it empties the canvas
function grain() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (window.innerWidth * window.innerHeight))) * share);
  dirty = true;
}
function size() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  grain();
  Object.values(made).forEach(fit);
}

// what is under a point of the window: { kind, ... } or null
export function probe(x, y) {
  if (!now) return null;
  at2.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2);
  ray.setFromCamera(at2, now.cam);
  return now.over(ray);
}

// Build every scene in quiet moments, a piece at a time, and have the graphics card get its
// programs ready, so that no move has to wait for anything.
const idle = () => new Promise((ok) => (window.requestIdleCallback || setTimeout)(ok, { timeout: 700 }));
const quiet = async () => { do { await idle(); if (root.classList.contains("flying")) await new Promise((ok) => setTimeout(ok, 300)); } while (root.classList.contains("flying")); };      // never while a page changes
export async function warm() {
  const small = picture();
  small.setSize(48, 32);
  // compiling next to the page needs this extension; without it the first drawing does it
  const compile = async (s) => {
    if (!renderer.extensions.has("KHR_parallel_shader_compile")) return;
    renderer.setRenderTarget(small);
    const done = renderer.compileAsync(s.scene, s.cam);
    renderer.setRenderTarget(null);
    await done.catch(() => {});
  };
  for (const name of ["about", "projects", "project", "contact", "home"]) {
    await quiet();
    const fresh = !made[name];
    try { await build(name); } catch (err) { continue; }
    if (!fresh || now === made[name]) continue;
    const s = made[name];
    await quiet();
    if (now === s) continue;
    s.enter(0, true);
    s.update(SETTLED, 0, pointer, false);
    await compile(s);
    await quiet();
    if (now !== s) paint(renderer, s, small);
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
  await quiet();
  await rehearse();                      // and the curtain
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
  if (coarser && !drawn()) { coarser = false; grain(); }     // not while the curtain runs
  // a machine that cannot keep up draws every second frame while the curtain runs: the cloth and the name come first
  if (!drawn()) late = usual * 1000 > SLOW && !kept;         // not one that saves its battery, see pace()
  else if (late && !dirty && (skip = !skip)) return;
  // a late frame moves things on by little more than a usual one, so that nothing jumps
  const gap = ms - last, real = clamp(gap / 1000, 0, 0.04), dt = Math.min(real, usual * 1.6), still = calm.matches;   // after a stall, carry on from where it was
  last = ms;
  usual += (real - usual) * 0.12;
  if (document.hidden || !now || ((still || covers()) && !dirty)) return;     // behind the curtain a new page is drawn once, to be ready
  dirty = false;

  const p = pointer, e = 1 - Math.exp(-dt * 3.2);
  if (still) p.x = p.y = p.on = 0;
  else { p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; p.on += (p.over - p.on) * e; }

  ray.setFromCamera(at2.set(p.x, p.y), now.cam);
  if (ray.ray.intersectPlane(wall, point)) { p.wx = point.x; p.wy = point.y; }
  clock += dt;
  now.update(still ? 6 : clock, dt, p, still);
  paint(renderer, now);

  if (gap > 250 || clock < 3 || drawn()) return;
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
