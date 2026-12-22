// The record on About. It turns by itself, starts up quickly when you arrive, and can be spun by
// hand; the tracks and the photos on its label take turns until someone picks one.
import { st, touchUI } from "./state.js";
import { photos } from "../data/about.js";

const BASE = 9;               // how fast it turns, in degrees a second
const EVERY = 4.2;            // seconds between photos

let poster, disc, rings, rows, imgs, cap, hit;
let angle = 0, push = 0, wait = 0, pic = -1, picked = -1, was = false;

export function initRecord() {
  poster = document.getElementById("s-about");
  disc = poster.querySelector(".rings");
  rings = Array.from(poster.querySelectorAll(".ring"));
  rows = Array.from(poster.querySelectorAll(".tracks button"));
  imgs = Array.from(poster.querySelectorAll(".label img"));
  cap = poster.querySelector(".cap textPath");
  hit = poster.querySelector(".hit");
  rows.forEach((b, i) => {
    const on = () => play(i, true);
    b.addEventListener("click", on);
    b.addEventListener("focus", on);
    if (!touchUI) b.addEventListener("mouseenter", on);
    b.addEventListener("mouseleave", () => { picked = -1; });
    b.addEventListener("blur", () => { picked = -1; });
  });
  play(0);
  show(0);

  /* drag to spin; a plain click changes the photo */
  let last = null, moved = 0;
  const at = (e) => { const r = hit.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  hit.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return;
    last = { a: at(e), t: e.timeStamp };
    moved = 0;
    hit.setPointerCapture(e.pointerId);
  });
  hit.addEventListener("pointermove", (e) => {
    if (!last) return;
    const a = at(e);
    let d = a - last.a;
    if (d > 180) d -= 360; else if (d < -180) d += 360;
    moved += Math.abs(d);
    turn(d);
    const dt = Math.max(1, e.timeStamp - last.t) / 1000;
    push = push * 0.6 + Math.max(-900, Math.min(900, d / dt)) * 0.4;
    last = { a, t: e.timeStamp };
  });
  const drop = () => { last = null; };
  hit.addEventListener("pointerup", drop);
  hit.addEventListener("pointercancel", drop);
  hit.addEventListener("click", () => { if (moved < 3) { show(pic + 1); if (!st.reduce) push += 240; } moved = 0; });
}

// set each line of type exactly once round its groove; needs the font, so it runs on layout
export function fitRecord() {
  poster.querySelectorAll("[data-len]").forEach((t) => {
    const text = t.parentNode;
    text.style.letterSpacing = "0";
    const gaps = Array.from(t.querySelectorAll("[dx]")).reduce((sum, g) => sum + +g.getAttribute("dx"), 0);
    const extra = (+t.dataset.len - gaps - t.getComputedTextLength()) / t.textContent.length;
    text.style.letterSpacing = Math.max(-4, Math.min(14, extra)).toFixed(2) + "px";
  });
}

function turn(d) {
  angle = (angle + d) % 360;
}

function play(i, byHand) {
  if (byHand) picked = i;
  rows.forEach((b, k) => b.classList.toggle("on", k === i));
  rings.forEach((r, k) => r.classList.toggle("on", k === i));
}

function show(i) {
  if (!imgs.length) return;
  const next = i % imgs.length;
  imgs.forEach((im, k) => { im.classList.toggle("was", k === pic && k !== next); im.classList.toggle("is", k === next); });
  pic = next;
  wait = 0;
  const now = photos.find((p) => imgs[pic].getAttribute("src") === p.file) || {};
  cap.textContent = now.caption || "";
  hit.setAttribute("aria-label", "Photo: " + (now.alt || "") + ". Show the next one.");
}

export function tickRecord(dt) {
  const here = st.at === poster && !st.leg;      // it holds still while the page is flying
  poster.classList.toggle("away", !here);
  if (!here) { was = false; return; }
  if (!was) { was = true; if (!st.reduce) push = 300; }
  if (st.reduce) return;
  push *= Math.exp(-dt * 1.5);
  turn((BASE + push) * dt);
  disc.style.transform = "rotate(" + angle.toFixed(2) + "deg)";
  wait += dt;
  if (wait > EVERY) {
    show(pic + 1);
    if (picked < 0) play((rows.findIndex((b) => b.classList.contains("on")) + 1) % rows.length);
  }
}
