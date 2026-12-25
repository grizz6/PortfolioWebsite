// The stage: one canvas behind the words, the scene that plays on it, and what lies under the pointer.
// A scene is { scene, cam, gate, fit(tall), enter(i, settled), update(t, dt, pointer, still), over(ray) }
// and may have draw(target), press(hit), miss(), hover(hit) and rehearse(). `gate` is the mesh that leads on to the
// next page (js/gl/gate.js). A scene is built the first time it is needed, or in a quiet moment before.
import * as THREE from "./vendor/three.module.min.js";
import { calm, pointer, root } from "./state.js";
import { clamp } from "./util.js";
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import { paint, picture } from "./gl/screen.js";
import { brush } from "./gl/brush.js";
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
let renderer, photos, made = {}, way = null, now = null, clock = 0, last = 0, dirty = true, share = 1, pilot = null, usual = 1 / 60, coarser = false;
// how long frames take: one count for a scene at rest, one for flights and scenes with a lot going on (`heavy`)
const counts = [0, 1].map(() => ({ sum: 0, seen: 0, full: 0 }));     // full: the mean with all the pixels
let kept = false;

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
export const passage = () => (way = way || brush());
export const drawTo = (s, target) => paint(renderer, s, target);
export const newPicture = picture;
export const hold = (t) => renderer.initRenderTarget(t);     // get the room for a picture now, not at its first drawing
export const pixels = (v) => renderer.getDrawingBufferSize(v);
export const current = () => now;
export const redraw = () => { dirty = true; };
// while a pilot is at the controls it draws every frame: pilot(dt, pointer) returns false when it is done
export const steer = (fn) => { pilot = fn; };

export function play(name, t = 0) {
  now = made[name];
  clock = t;
  dirty = true;
  counts[0].sum = counts[0].seen = 0;
}
export const time = () => clock;

function fit(s) {
  const w = window.innerWidth, h = window.innerHeight;
  s.cam.aspect = w / h;
  s.cam.near = 0.1;
  s.fit(w / h < TALL);
  s.cam.updateProjectionMatrix();
}
function size() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (w * h))) * share);
  renderer.setSize(w, h, false);
  Object.values(made).forEach(fit);
  dirty = true;
}

// what is under a point of the window: { kind, ... } or null
export function probe(x, y) {
  if (!now || pilot) return null;
  at2.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2);
  ray.setFromCamera(at2, now.cam);
  return now.over(ray);
}

// Build every scene and the brush in quiet moments, a piece at a time, and have the graphics card get its
// programs ready, so that no move has to wait for anything.
const quiet = () => new Promise((ok) => (window.requestIdleCallback || setTimeout)(ok, { timeout: 700 }));
const free = async () => { do { await quiet(); if (pilot) await new Promise((ok) => setTimeout(ok, 200)); } while (pilot); };
// `rehearse` draws the brush once into the small picture it is given.
export async function warm(rehearse) {
  const small = picture(), way = passage();
  small.setSize(48, 32);
  // compiling next to the page needs this extension; without it the first drawing does it
  const compile = async (s) => {
    if (!renderer.extensions.has("KHR_parallel_shader_compile")) return;
    renderer.setRenderTarget(small);
    const done = renderer.compileAsync(s.scene, s.cam);
    renderer.setRenderTarget(null);
    await done.catch(() => {});
  };
  await free();
  await compile(way);
  await free();
  rehearse(small);
  for (const name of ["about", "projects", "project", "contact", "home"]) {
    await free();
    const fresh = !made[name];
    try { await build(name); } catch (err) { continue; }
    if (!fresh || now === made[name]) continue;
    const s = made[name];
    await free();
    if (now === s) continue;
    s.enter(0, true);
    s.update(SETTLED, 0, pointer, false);
    await compile(s);
    await free();
    if (now !== s) paint(renderer, s, small);
    for (let i = 1; name === "project" && i < projects.length; i++) {       // each project has an object of its own
      await free();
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
  coarser = true;                        // at the start of the next frame: it empties the canvas
  counts.forEach((k) => { k.sum = k.seen = 0; });
}

function frame(ms) {
  requestAnimationFrame(frame);
  if (coarser) { coarser = false; size(); }
  // a late frame moves things on by little more than a usual one, so that nothing jumps
  const gap = ms - last, real = clamp(gap / 1000, 0, 0.04), dt = Math.min(real, usual * 1.6), still = calm.matches;   // after a stall, carry on from where it was
  last = ms;
  usual += (real - usual) * 0.12;
  if (document.hidden || !now || (still && !dirty && !pilot)) return;
  dirty = false;

  const p = pointer, e = 1 - Math.exp(-dt * 3.2);
  if (still) p.x = p.y = p.on = 0;
  else { p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; p.on += (p.over - p.on) * e; }

  if (pilot) {
    pilot(dt, p);
    if (gap < 250) { counts[1].sum += gap; counts[1].seen++; }
    if (pilot) return;                   // it has landed: go straight on with the page, so that no frame is lost
  }

  ray.setFromCamera(at2.set(p.x, p.y), now.cam);
  if (ray.ray.intersectPlane(wall, point)) { p.wx = point.x; p.wy = point.y; }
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
  canvas.addEventListener("webglcontextrestored", () => { made = {}; way = null; root.dispatchEvent(new Event("stage")); });
  last = performance.now();
  requestAnimationFrame(frame);
  return true;
}
