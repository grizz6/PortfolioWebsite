// The stage: one canvas behind the words, the scene that plays on it, and what lies under the pointer.
// A scene is { scene, cam, gate, fit(tall), enter(i, settled), update(t, dt, pointer, still), over(ray) }
// and may have draw(target), press(hit), miss() and hover(hit). `gate` is the mesh that leads on to the
// next page (js/gl/gate.js). A scene is built the first time it is needed, or in a quiet moment before.
import * as THREE from "./vendor/three.module.min.js";
import { calm, pointer, root } from "./state.js";
import { clamp } from "./util.js";
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import { paint, picture } from "./gl/screen.js";
import { tunnel } from "./gl/tunnel.js";
import home from "./scenes/home.js";
import work from "./scenes/work.js";
import project from "./scenes/project.js";
import about, { prepare } from "./scenes/about.js";
import contact from "./scenes/contact.js";

export const TALL = 0.85;      // narrower than this, width over height, is a tall screen; css/responsive.css has the same number
const PIXELS = 4.6e6;          // the most a frame may have
const SLOW = 26;               // a frame longer than this, in ms, is too slow: draw fewer pixels
const LEAST = 0.62;            // but never fewer than this share of them, side by side
export const SETTLED = 12;     // seconds into a scene when everything has arrived

const canvas = document.getElementById("stage");
const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), at2 = new THREE.Vector2();
let renderer, photos, made = {}, way = null, now = null, clock = 0, last = 0, dirty = true, share = 1, sum = 0, seen = 0, pilot = null;

const BUILD = {
  home: () => home(renderer),
  work: () => work(renderer, projects),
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
export const passage = () => (way = way || tunnel(renderer));
export const drawTo = (s, target) => paint(renderer, s, target);
export const newPicture = picture;
export const pixels = (v) => renderer.getDrawingBufferSize(v);
export const current = () => now;
export const redraw = () => { dirty = true; };
// while a pilot is at the controls it draws every frame: pilot(dt, pointer) returns false when it is done
export const steer = (fn) => { pilot = fn; };

export function play(name, t = 0) {
  now = made[name];
  clock = t;
  sum = seen = 0;
  dirty = true;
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

// build and draw every scene once while nothing else is going on, so that no move has to wait for it
export async function warm() {
  const small = picture();
  small.setSize(48, 32);
  for (const name of ["work", "about", "contact", "project", "home"]) {
    await new Promise((ok) => (window.requestIdleCallback || setTimeout)(ok, { timeout: 1200 }));
    while (pilot) await new Promise((ok) => setTimeout(ok, 200));
    const fresh = !made[name];
    try { await build(name); } catch (err) { continue; }
    if (!fresh || pilot || now === made[name]) continue;
    const s = made[name];
    s.enter(0, true);
    s.update(SETTLED, 0, pointer, false);
    paint(renderer, s, small);
  }
  small.dispose();
}

function frame(ms) {
  requestAnimationFrame(frame);
  const gap = ms - last, dt = clamp(gap / 1000, 0, 0.04), still = calm.matches;   // after a stall, carry on from where it was
  last = ms;
  if (document.hidden || !now || (still && !dirty && !pilot)) return;
  dirty = false;

  const p = pointer, e = 1 - Math.exp(-dt * 3.2);
  if (still) p.x = p.y = p.on = 0;
  else { p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; p.on += (p.over - p.on) * e; }

  if (pilot) { pilot(dt, p); return; }

  ray.setFromCamera(at2.set(p.x, p.y), now.cam);
  if (ray.ray.intersectPlane(wall, point)) { p.wx = point.x; p.wy = point.y; }
  clock += dt;
  now.update(still ? 6 : clock, dt, p, still);
  paint(renderer, now);

  /* a screen that cannot keep up gets fewer pixels, a step at a time */
  if (gap < 250 && clock > 3) {
    sum += gap;
    if (++seen === 60) {
      if (sum / 60 > SLOW && share > LEAST) { share = Math.max(LEAST, share * 0.85); size(); }
      sum = seen = 0;
    }
  }
}

// false when the browser has no 3D graphics
export function initStage() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (err) { return false; }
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
