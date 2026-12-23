// The stage: one canvas behind the words, the scene that plays on it, and what lies under the pointer.
// A scene is { scene, cam, dot, ground, fit(tall), update(t, dt, pointer, still), over(ray) } and may have
// enter(), draw(), press(hit) and miss(). It is built the first time it is needed.
import * as THREE from "./vendor/three.module.min.js";
import { calm, pointer, root } from "./state.js";
import { clamp } from "./util.js";
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import home from "./scenes/home.js";
import work from "./scenes/work.js";
import about, { prepare } from "./scenes/about.js";
import contact from "./scenes/contact.js";

export const TALL = 0.85;      // narrower than this, width over height, is a tall screen; css/responsive.css has the same number
const SLOW = 25;               // a frame longer than this, in ms, is too slow: draw fewer pixels
const LEAST = 0.65;

const canvas = document.getElementById("stage");
const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), at2 = new THREE.Vector2();
let renderer, pictures, made = {}, now = null, name = "", t = 0, last = 0, dirty = true, ratio = 1, sum = 0, seen = 0;

const BUILD = {
  home: () => home(renderer),
  work: () => work(renderer, projects),
  about: async () => about(renderer, await photos(), stamps),
  contact: () => contact(renderer)
};
// the pictures on About, loaded once; a load that fails is tried again the next time
function photos() {
  pictures = pictures || prepare().catch((err) => { pictures = null; throw err; });
  return pictures;
}
export const fetchPhotos = () => { photos().catch(() => { /* asked for again when About opens */ }); };

export async function build(which) {
  if (!made[which]) made[which] = await BUILD[which]();
  return made[which];
}
export const current = () => now;
export const redraw = () => { dirty = true; };

export function play(which) {
  now = made[which];
  name = which;
  t = 0;
  sum = seen = 0;
  if (now.enter) now.enter();
  size();
}
// start the scene's own clock again, once it can be seen
export const rewind = () => { t = 0; };

function size() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  if (now) {
    now.cam.aspect = w / h;
    now.fit(w / h < TALL);
    now.cam.updateProjectionMatrix();
  }
  dirty = true;
}

// where the marble is on screen, in percent, or null when it cannot be seen
export function dotPlace() {
  if (!now.dot.visible || now.dot.scale.y < 0.1) return null;
  now.dot.getWorldPosition(point).project(now.cam);
  if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
  return { x: (point.x + 1) * 50, y: (1 - point.y) * 50 };
}

// what is under a point of the window: { kind, ... } or null
export function probe(x, y) {
  if (!now) return null;
  at2.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2);
  ray.setFromCamera(at2, now.cam);
  return now.over(ray);
}

function frame(ms) {
  requestAnimationFrame(frame);
  const gap = ms - last, dt = clamp(gap / 1000, 0, 0.04), still = calm.matches;   // after a stall, carry on from where it was
  last = ms;
  if (document.hidden || !now || (still && !dirty)) return;
  dirty = false;

  const p = pointer, e = 1 - Math.exp(-dt * 3.2);
  if (still) p.x = p.y = p.on = 0;
  else { p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; p.on += (p.over - p.on) * e; }
  ray.setFromCamera(at2.set(p.x, p.y), now.cam);
  if (ray.ray.intersectPlane(wall, point)) { p.wx = point.x; p.wy = point.y; }

  t += dt;
  now.update(still ? 6 : t, dt, p, still);
  if (now.draw) now.draw(); else renderer.render(now.scene, now.cam);

  /* a screen that cannot keep up gets fewer pixels, a step at a time */
  if (gap < 400 && t > 1) {
    sum += gap;
    if (++seen === 40) {
      if (sum / 40 > SLOW && ratio > LEAST) { ratio *= 0.8; size(); }
      sum = seen = 0;
    }
  }
}

// false when the browser has no 3D graphics
export function initStage() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (err) { return false; }
  ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  window.addEventListener("resize", size);
  calm.addEventListener("change", redraw);
  /* the graphics card can drop everything it holds, on phones mostly: build this scene again */
  canvas.addEventListener("webglcontextrestored", async () => {
    made = {};
    await build(name);
    play(name);
    root.dispatchEvent(new Event("stage"));
  });
  last = performance.now();
  requestAnimationFrame(frame);
  return true;
}
