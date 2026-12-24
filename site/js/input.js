// The controls: buttons, the marble and everything else that can be clicked in the scenes, dragging,
// stirring, swiping, the wheel and the keys.
import { projects } from "../data/projects.js";
import { pointer, root, touchUI } from "./state.js";
import { current, probe, redraw } from "./stage.js";
import { choose, chooseNext, partName, pickPart } from "./detail.js";
import { copyEmail } from "./copy.js";
import { drop, follow, go, grab, here, moving, nextPage, openProject, pull, step, turn } from "./pages.js";

const tip = document.getElementById("tip");
const onControl = (e) => e.target.closest && e.target.closest("a, button");

/* ---------- things in the scenes ---------- */
// what a click on it does
const poke = (hit) => current().press(hit);
const DO = {
  gate: () => follow(),
  block: (hit) => openProject(hit.i),
  next: () => chooseNext(),
  part: (hit) => pickPart(hit.value),
  letter: poke, dome: poke, stamp: poke, ink: poke
};
// and what the tip beside the pointer says before that
const SAY = {
  gate: () => (here() === "project" ? "Back to work" : nextPage()),
  block: (hit) => "Open " + projects[hit.i].title,
  part: (hit) => partName(hit.value)
};

let mouse = null, last = "", held = null;
function look() {
  requestAnimationFrame(look);
  if (!mouse) return;
  const hit = mouse.free && !moving() && !held ? probe(mouse.x, mouse.y) : null, said = hit && SAY[hit.kind] ? SAY[hit.kind](hit) : "";
  root.classList.toggle("can-click", !!hit && !hit.quiet);
  root.classList.toggle("can-drag", !hit && here() === "project" && mouse.free);
  if (current() && current().hover && !focused) current().hover(hit);
  if (hit && hit.kind === "part") pickPart(hit.value);
  if (said !== last) { last = said; if (said) tip.textContent = said; tip.classList.toggle("on", !!said); }
  if (said) {
    const flip = mouse.x > window.innerWidth - 220;
    tip.style.transform = `translate(${mouse.x + (flip ? -16 : 18)}px,${mouse.y + 20}px)${flip ? " translateX(-100%)" : ""}`;
  }
}
/* a project's button has the focus: its block rises, the way it does under the pointer */
let focused = false;
function focus(e) {
  const b = e.type === "focusin" && e.target.closest && e.target.closest("#w-list button");
  focused = !!b;
  if (here() === "work" && !moving() && current().hover) { current().hover(b ? { kind: "block", i: +b.dataset.i } : null); redraw(); }
}

/* ---------- pointer: click, turn an object, or swipe to the next page ---------- */
// a second finger, or another button: leave everything as it was before the first
function letGo() {
  const h = held;
  held = null;
  pointer.held = 0;
  root.classList.remove("dragging");
  if (h && h.leg) drop(false);
  else if (h && h.way === "spin" && here() === "project" && !moving()) current().release(0);
}
function down(e) {
  if (!e.isPrimary || e.button > 0) { letGo(); return; }
  if (e.pointerType === "mouse" && onControl(e)) return;
  held = { x: e.clientX, y: e.clientY, last: e.clientX, at: performance.now(), from: performance.now(), v: 0, way: "", d: 0, leg: false, touch: e.pointerType !== "mouse", control: onControl(e), id: e.pointerId };
}
function move(e) {
  pointer.tx = e.clientX / window.innerWidth * 2 - 1;
  pointer.ty = 1 - e.clientY / window.innerHeight * 2;
  pointer.over = e.pointerType === "mouse" ? 1 : 0;
  if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY, free: !onControl(e) };
  if (!held || e.pointerId !== held.id) return;
  const h = held, dx = e.clientX - h.x, dy = e.clientY - h.y, W = window.innerWidth;
  if (!h.way && Math.hypot(dx, dy) > (h.touch ? 10 : 9)) {
    const side = Math.abs(dx) > Math.abs(dy) || !h.touch;
    h.way = side && here() === "project" ? "spin" : side && here() === "contact" && !h.control ? "stir" : h.touch ? "swipe" : "";
  }
  pointer.held = h.way === "stir" && !moving() ? 1 : 0;
  if (h.way === "spin" && !moving()) {
    const now = performance.now();
    h.v = h.v * 0.6 + (e.clientX - h.last) / W / Math.max(1, now - h.at) * 1000 * 0.4;
    h.last = e.clientX;
    h.at = now;
    root.classList.add("dragging");
    current().pull(dx / W);
    redraw();
  } else if (h.way === "swipe") {
    const d = Math.abs(dy) >= Math.abs(dx) ? -dy : -dx, way = Math.sign(d);
    if (!h.d && way) { h.d = way; h.leg = grab(way); }
    if (h.leg) pull(Math.max(0, Math.min(0.92, (d * h.d - 10) / (window.innerHeight * 0.75))));
    h.go = d * h.d;
  }
}
function up(e) {
  const h = held;
  held = null;
  pointer.held = 0;
  root.classList.remove("dragging");
  if (!h || e.pointerId !== h.id) return;
  if (h.way === "spin") { if (here() === "project" && !moving()) current().release(performance.now() - h.at > 90 ? 0 : h.v); return; }
  if (h.way === "swipe") {
    const quick = performance.now() - h.from < 320;
    if (h.leg) drop(h.go > window.innerHeight * 0.13 || (quick && h.go > 24));
    else if (h.go > 40) step(h.d);
    return;
  }
  if (h.way === "stir" || e.type === "pointercancel" || h.control || moving()) return;
  const hit = probe(e.clientX, e.clientY);
  if (hit) DO[hit.kind](hit); else if (current().miss) current().miss();
  redraw();
}

/* ---------- wheel and trackpad: one push is one step ---------- */
// A trackpad keeps sending events for a second or more after the fingers lift; those are ignored until a
// new push stands out from the tail.
const wheel = { sum: 0, last: -1e9, armed: true, low: 0 };
function roll(e) {
  if (e.ctrlKey) return;                          // pinch zoom
  e.preventDefault();
  const side = Math.abs(e.deltaX) > Math.abs(e.deltaY);
  let d = side ? e.deltaX : e.deltaY;
  if (e.deltaMode === 1) d *= 18; else if (e.deltaMode === 2) d *= window.innerHeight;
  const gap = e.timeStamp - wheel.last, size = Math.abs(d);
  wheel.last = e.timeStamp;
  if (gap > 160 || Math.sign(d) !== Math.sign(wheel.sum)) wheel.sum = 0;
  if (!wheel.armed && (gap > 160 || (!moving() && size > 30 && size > wheel.low * 2.4))) wheel.armed = true;
  wheel.low = wheel.armed ? size : Math.min(wheel.low, size);
  if (!wheel.armed) return;
  wheel.sum += d;
  if (Math.abs(wheel.sum) < (moving() ? 90 : 36)) return;     // on the way, only a clear push counts
  wheel.armed = false;
  wheel.low = size;
  const way = Math.sign(wheel.sum);
  wheel.sum = 0;
  if (side && here() === "project") turn(way); else step(way);
}

/* ---------- keys ---------- */
function press(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key], along = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (side && here() === "project") { if (!e.repeat) turn(side, true); }
  else if (side || along) { if (!e.repeat) step(side || along, true); }
  else if (e.key === " " && !onControl(e)) { if (!e.repeat) step(e.shiftKey ? -1 : 1, true); }
  else if (e.key === "Home") go("home", true);
  else if (e.key === "End") go("contact", true);
  else if (e.key === "Escape" && here() === "project") step(-1, true);
  else if (e.key === "Escape" && here() === "about" && !moving()) current().miss();
  else return;
  e.preventDefault();
}

/* ---------- buttons ---------- */
function click(e) {
  if (e.target.closest("#copy")) { e.preventDefault(); if (!moving()) copyEmail(); return; }
  const b = e.target.closest("button");
  if (!b || moving()) return;
  const byKey = e.detail === 0, d = b.dataset;
  if (d.to) go(d.to, byKey);
  else if (d.i) openProject(+d.i, byKey);
  else if (d.choice) choose(+d.choice);
  else if (d.turn) turn(+d.turn, byKey);
  else if (d.next) step(1, byKey);
  else if (b.id === "p-back") step(-1, byKey);
}

export function bindInput() {
  document.addEventListener("click", click);
  document.addEventListener("focusin", focus);
  document.addEventListener("focusout", focus);
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  document.documentElement.addEventListener("pointerleave", () => { pointer.over = 0; if (mouse) mouse.free = false; });
  window.addEventListener("wheel", roll, { passive: false });
  window.addEventListener("keydown", press);
  if (touchUI) document.querySelectorAll(".cue-word").forEach((w) => { w.textContent = "Swipe"; });
  requestAnimationFrame(look);
}
