// The controls: buttons, the marble and everything else that can be clicked in the scenes, dragging,
// swiping, the wheel and the keys.
import { projects } from "../data/projects.js";
import { pointer, root, touchUI } from "./state.js";
import { current, probe, redraw } from "./stage.js";
import { choose, chooseNext, partName, pickPart, table } from "./table.js";
import { copyEmail } from "./copy.js";
import { follow, go, here, moving, show, step, turn } from "./pages.js";

const tip = document.getElementById("tip");
const onControl = (e) => e.target.closest && e.target.closest("a, button");

/* ---------- things in the scenes ---------- */
// what a click on it does
const DO = {
  dot: () => follow(),
  stand: (hit) => show(hit.i, hit.i === table.front),
  next: () => chooseNext(),
  part: (hit) => pickPart(hit.value),
  email: (hit) => { current().press(hit); copyEmail(); },
  letter: (hit) => current().press(hit),
  dome: (hit) => current().press(hit),
  stamp: (hit) => current().press(hit)
};
// and what the tip beside the pointer says before that
const SAY = {
  dot: () => (here() === "work" && (table.open || table.front < projects.length - 1) ? "Next project" : { home: "Work", work: "About", about: "Contact", contact: "Back to the name" }[here()]),
  stand: (hit) => (hit.i === table.front ? "Open " : "") + projects[hit.i].title,
  part: (hit) => partName(hit.value),
  email: () => "Copy email"
};

let mouse = null, last = "";
function look() {
  requestAnimationFrame(look);
  if (!mouse) return;
  const hit = mouse.free && !moving() && !held ? probe(mouse.x, mouse.y) : null, said = hit && SAY[hit.kind] ? SAY[hit.kind](hit) : "";
  root.classList.toggle("can-click", !!hit);
  root.classList.toggle("can-drag", !hit && here() === "work" && mouse.free);
  if (current() && current().hover) current().hover(hit);
  if (hit && hit.kind === "part") pickPart(hit.value);
  if (said !== last) { tip.textContent = last = said; tip.classList.toggle("on", !!said); }
  if (said) {
    const flip = mouse.x > window.innerWidth - 220;
    tip.style.transform = `translate(${mouse.x + (flip ? -16 : 18)}px,${mouse.y + 20}px)${flip ? " translateX(-100%)" : ""}`;
  }
}

/* ---------- pointer: click, drag sideways, swipe up and down ---------- */
let held = null;
function down(e) {
  if (!e.isPrimary || e.button > 0) { held = null; return; }
  if (e.pointerType === "mouse" && onControl(e)) return;
  held = { x: e.clientX, y: e.clientY, last: e.clientX, at: performance.now(), v: 0, way: "", touch: e.pointerType !== "mouse", control: onControl(e), id: e.pointerId };
}
function move(e) {
  pointer.tx = e.clientX / window.innerWidth * 2 - 1;
  pointer.ty = 1 - e.clientY / window.innerHeight * 2;
  pointer.over = e.pointerType === "mouse" ? 1 : 0;
  if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY, free: !onControl(e) };
  if (!held || e.pointerId !== held.id) return;
  const dx = e.clientX - held.x, dy = e.clientY - held.y;
  if (!held.way && Math.hypot(dx, dy) > (held.touch ? 10 : 5)) held.way = Math.abs(dx) > Math.abs(dy) || !held.touch ? "side" : "up";
  if (held.way !== "side" || here() !== "work" || moving()) return;
  const now = performance.now(), W = window.innerWidth;
  held.v = held.v * 0.6 + (e.clientX - held.last) / W / Math.max(1, now - held.at) * 1000 * 0.4;
  held.last = e.clientX;
  held.at = now;
  root.classList.add("dragging");
  current().pull(dx / W);
  redraw();
}
function up(e) {
  const h = held;
  held = null;
  root.classList.remove("dragging");
  if (!h || e.pointerId !== h.id) return;
  if (h.way === "side" && here() === "work" && !moving()) {
    const still = performance.now() - h.at > 90, front = current().release(still ? 0 : h.v * 2.4);
    if (!table.open) show(front, false);
    return;
  }
  if (e.type === "pointercancel") return;
  if (h.way) {
    const dy = h.y - e.clientY, dx = h.x - e.clientX;
    if (h.touch && Math.max(Math.abs(dy), Math.abs(dx)) > 44) step(Math.abs(dy) >= Math.abs(dx) ? Math.sign(dy) : Math.sign(dx));
    return;
  }
  if (h.control || moving()) return;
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
  if (moving()) { wheel.armed = false; wheel.low = size; wheel.sum = 0; return; }   // still the push that started this move
  if (gap > 160 || Math.sign(d) !== Math.sign(wheel.sum)) wheel.sum = 0;
  if (!wheel.armed && (gap > 160 || (size > 30 && size > wheel.low * 2.4))) wheel.armed = true;
  wheel.low = wheel.armed ? size : Math.min(wheel.low, size);
  if (!wheel.armed) return;
  wheel.sum += d;
  if (Math.abs(wheel.sum) < 36) return;
  wheel.armed = false;
  wheel.low = size;
  const way = Math.sign(wheel.sum);
  wheel.sum = 0;
  if (side && here() === "work") turn(way); else step(way);
}

/* ---------- keys ---------- */
function press(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key], along = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (side && here() === "work") { if (!e.repeat) turn(side); }
  else if (side || along) { if (!e.repeat) step(side || along); }
  else if (e.key === " " && !onControl(e)) { if (!e.repeat) step(e.shiftKey ? -1 : 1); }
  else if (e.key === "Home") go("home");
  else if (e.key === "End") go("contact");
  else if (e.key === "Escape" && here() === "work" && table.open) back(true);
  else return;
  e.preventDefault();
}

/* ---------- buttons ---------- */
const focus = (q) => { const n = document.querySelector(q); if (n) n.focus({ preventScroll: true }); };
function open(i, byKey) { show(i, true); if (byKey) focus("#p-text h2"); }
function back(byKey) { show(table.front, false); if (byKey) focus("#w-open"); }

function click(e) {
  const b = e.target.closest("button");
  if (!b || moving()) return;
  const byKey = e.detail === 0, d = b.dataset;
  if (d.to) { if (d.to === "work" && here() === "work" && table.open) back(byKey); else go(d.to); }
  else if (d.i) { if (+d.i === table.front) open(+d.i, byKey); else show(+d.i, false); }
  else if (d.choice) choose(+d.choice);
  else if (d.turn) turn(+d.turn);
  else if (d.next) step(1);
  else if (b.id === "w-open") open(table.front, byKey);
  else if (b.id === "p-back") back(byKey);
  else if (b.id === "copy") copyEmail();
}

export function bindInput() {
  document.addEventListener("click", click);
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
