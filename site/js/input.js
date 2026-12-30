// The controls: buttons, the marble and everything else that can be clicked in the scenes, dragging,
// swiping, the wheel and the keys.
import { pointer, root, touchUI } from "./state.js";
import { current, probe, redraw } from "./stage.js";
import { choose, chooseNext, partName, pickPart } from "./detail.js";
import { copyEmail } from "./copy.js";
import { countClick } from "./count.js";
import { hurry } from "./flight.js";
import { go, here, leave, moving, openProject, step, turn } from "./pages.js";

const tip = document.getElementById("tip");
const onControl = (e) => e.target.closest && e.target.closest("a, button"), onName = (e) => e.target.closest && e.target.closest("#w-list button");

/* ---------- things in the scenes ---------- */
// what a click on it does
const poke = (hit) => current().press(hit);
const DO = {
  gate: (hit) => step(1, false, hit.i),
  project: (hit) => openProject(hit.i),
  next: () => chooseNext(),
  part: (hit) => pickPart(hit.value),
  letter: poke, dome: poke, stamp: poke, ink: poke, cat: poke
};

const AGAIN = 70;                      // ms after which it looks again at what is under a pointer that rests, for the things move too
let moved = false, looked = 0, found = null;
let mouse = null, last = "", under = "", held = null, tapped = -1e9;
const seen = () => (held || moving() ? null : mouse.name && here() === "projects" ? { kind: "project", i: +mouse.name.dataset.i } : mouse.free || mouse.name ? probe(mouse.x, mouse.y) : null);
function look() {
  requestAnimationFrame(look);
  if (held && held.way === "spin" && moving()) letGo();       // the next page is not what you took hold of
  if (!mouse) return;
  const ms = performance.now();
  if (moved || moving() || ms - looked > AGAIN) { moved = false; looked = ms; found = seen(); }
  const hit = found, said = hit && hit.kind === "part" ? partName(hit.value) : "";     // the tip names the pieces of an object, nothing else
  root.classList.toggle("can-click", !!hit && !hit.quiet);
  root.classList.toggle("can-drag", !hit && here() === "project" && mouse.free);
  if (current() && current().hover && !focused) current().hover(hit);
  const on = hit ? hit.kind + hit.i : "";
  if (on !== under) { under = on; redraw(); }
  if (hit && hit.kind === "part") pickPart(hit.value);
  if (said !== last) { last = said; if (said) tip.textContent = said; tip.classList.toggle("on", !!said); }
  if (said) {
    const flip = mouse.x > window.innerWidth - 220;
    tip.style.transform = `translate(${mouse.x + (flip ? -16 : 18)}px,${mouse.y + 20}px)${flip ? " translateX(-100%)" : ""}`;
  }
}
/* a project's button has the focus: its people come closer, the way they do under the pointer; and a stamp comes to the front */
let focused = false;
function focus(e) {
  if (e.type === "focusin" && here() === "about" && e.target.dataset.stamp && e.target.matches(":focus-visible")) { current().bring(+e.target.dataset.stamp); redraw(); }
  const b = e.type === "focusin" && onName(e);
  focused = !!b && b.matches(":focus-visible");
  if (here() === "projects" && current().hover) { current().hover(focused ? { kind: "project", i: +b.dataset.i } : null); redraw(); }
}

/* ---------- pointer: click, turn an object, or swipe to the next page ---------- */
// a second finger, or another button: leave everything as it was before the first
function letGo() {
  const h = held;
  held = null;
  root.classList.remove("dragging");
  if (h && h.way === "spin" && here() === "project") current().release(0);
}
function down(e) {
  if (!e.isPrimary || e.button > 0) { letGo(); return; }
  if (e.pointerType === "mouse" && onControl(e)) return;
  held = { x: e.clientX, y: e.clientY, last: e.clientX, at: performance.now(), from: performance.now(), v: 0, way: "", d: 0, done: false, touch: e.pointerType !== "mouse", control: onControl(e), id: e.pointerId };
}
function move(e) {
  pointer.tx = e.clientX / window.innerWidth * 2 - 1;
  pointer.ty = 1 - e.clientY / window.innerHeight * 2;
  pointer.over = e.pointerType === "mouse" ? 1 : 0;
  moved = true;
  if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY, free: !onControl(e), name: onName(e) };
  if (!held || e.pointerId !== held.id) return;
  const h = held, dx = e.clientX - h.x, dy = e.clientY - h.y, W = window.innerWidth;
  if (!h.way && Math.hypot(dx, dy) > (h.touch ? 10 : 9)) {
    const side = Math.abs(dx) > Math.abs(dy) || !h.touch;
    h.way = side && here() === "project" ? "spin" : h.touch ? "swipe" : "";
  }
  if (h.way === "spin" && here() === "project" && !moving()) {
    const now = performance.now();
    h.v = h.v * 0.6 + (e.clientX - h.last) / W / Math.max(1, now - h.at) * 1000 * 0.4;
    h.last = e.clientX;
    h.at = now;
    root.classList.add("dragging");
    current().pull(dx / W);
    redraw();
  } else if (h.way === "swipe") {
    const d = Math.abs(dy) >= Math.abs(dx) ? -dy : -dx;
    if (!h.d) h.d = Math.sign(d);
    h.go = d * h.d;
    if (!h.done && h.go > 40) { h.done = true; step(h.d); }     // at once, not when the finger lifts
  }
}
function up(e) {
  const h = held;
  held = null;
  root.classList.remove("dragging");
  if (!h || e.pointerId !== h.id) return;
  if (h.way === "spin") { if (here() === "project") current().release(performance.now() - h.at > 90 ? 0 : h.v); return; }
  if (h.way === "swipe") {
    if (!h.done && h.go > 24 && performance.now() - h.from < 320) step(h.d);
    return;
  }
  if (e.type === "pointercancel" || h.control) return;
  if (moving()) { hurry(); return; }
  const hit = probe(e.clientX, e.clientY);
  if (hit) { tapped = e.timeStamp; DO[hit.kind](hit); } else if (current() && current().miss) current().miss();
  redraw();
}

/* ---------- wheel and trackpad: one push is one step ---------- */
// A trackpad keeps sending events for a second or more after the fingers lift; those are ignored until a
// new push stands out from the tail. Pages change at once, so there is also a least time between two steps:
// REST for a wheel that clicks, FADE for a trackpad, whose push has to fade first.
const REST = 380, FADE = 600;
const wheel = { sum: 0, last: -1e9, went: -1e9, armed: true, low: 0 };
function roll(e) {
  if (e.ctrlKey) return;                          // pinch zoom
  e.preventDefault();
  const side = Math.abs(e.deltaX) > Math.abs(e.deltaY);
  let d = side ? e.deltaX : e.deltaY;
  if (e.deltaMode === 1) d *= 18; else if (e.deltaMode === 2) d *= window.innerHeight;
  const gap = e.timeStamp - wheel.last, since = e.timeStamp - wheel.went, size = Math.abs(d);
  wheel.last = e.timeStamp;
  if (gap > 160 || Math.sign(d) !== Math.sign(wheel.sum)) wheel.sum = 0;
  if (!wheel.armed && ((gap > 160 && since > REST) || (since > FADE && size > 30 && size > wheel.low * 2.4))) wheel.armed = true;
  wheel.low = wheel.armed ? size : Math.min(wheel.low, size);
  if (!wheel.armed) return;
  wheel.sum += d;
  if (Math.abs(wheel.sum) < (moving() ? 48 : 36)) return;     // on the way, only a clear push counts
  wheel.armed = false;
  wheel.went = e.timeStamp;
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
  else if (e.key === "Escape" && here() === "about" && !moving()) current().miss();
  else if (e.key === "Escape") leave(true);
  else return;
  e.preventDefault();
}

/* ---------- buttons ---------- */
function click(e) {
  if (e.detail && e.timeStamp - tapped < 250) { e.preventDefault(); return; }      // the same tap, which has just brought up another page under the finger
  if (e.target.closest("#copy")) { e.preventDefault(); copyEmail(); countClick("Email copied"); return; }
  const a = e.target.closest("a[href]");
  if (a) countClick(here() === "project" ? `${document.querySelector("#p-text h2").textContent}: ${a.textContent.trim()}` : a.textContent.trim());
  const b = e.target.closest("button");
  if (!b) return;
  const byKey = e.detail === 0, d = b.dataset;
  if (d.to) go(d.to, byKey);
  else if (d.i) openProject(+d.i, byKey);
  else if (d.stamp) { current().press({ kind: "stamp", i: +d.stamp }); redraw(); }
  else if (d.choice) choose(+d.choice);
  else if (d.turn) turn(+d.turn, byKey);
  else if (d.next) step(1, byKey);
  else if (b.id === "p-back") leave(byKey);
}

export function bindInput() {
  document.addEventListener("click", click);
  document.addEventListener("focusin", focus);
  document.addEventListener("focusout", focus);
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  document.documentElement.addEventListener("pointerleave", () => { pointer.over = 0; if (mouse) mouse.free = mouse.name = false; });
  window.addEventListener("wheel", roll, { passive: false });
  window.addEventListener("keydown", press);
  if (touchUI) document.querySelectorAll(".cue-word").forEach((w) => { w.textContent = "Swipe"; });
  requestAnimationFrame(look);
}
