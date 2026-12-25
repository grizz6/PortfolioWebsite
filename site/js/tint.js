// The words on the Contact page, and the menu above them, change colour where the ribbons pass: what they
// have not reached keeps its colour, what lies under them is cream, and the rest is ready for the new page.
import { root } from "./state.js";
import { clamp } from "./util.js";

const CREAM = "#fff3ee";
const page = document.getElementById("contact"), main = document.querySelector("main");

// `whole` ones are small, or lie inside the whirl where the edge is not round, and change all at once
const words = [
  ...[...document.querySelectorAll("#contact .way span, #copy")].map((e) => ({ e, whole: false, big: e.id === "copy" })),
  ...[...document.querySelectorAll("nav button, #contact .way svg, #copy small, .cue")].map((e) => ({ e, whole: true }))
];
let plain = true;

// js/pages.js notes here, on the way out, whether you are still close to this page
export const close = { contact: true };

// The link under the pointer, or with the focus: the cat looks at it, and waits.
export const aim = { y: 0, on: false, hold: false };
document.querySelectorAll("#contact a").forEach((e) => {
  const on = (hold) => { const r = e.getBoundingClientRect(); aim.on = true; aim.hold = aim.hold || hold; aim.y = 1 - (r.top + r.height / 2) / window.innerHeight * 2; };
  const off = () => { aim.on = aim.hold = false; };
  e.addEventListener("pointerenter", (v) => { if (v.pointerType === "mouse") on(true); });
  e.addEventListener("pointerleave", off);
  e.addEventListener("focus", () => { if (e.matches(":focus-visible")) on(true); });
  e.addEventListener("blur", off);
});

// where the style sheet wants the heading and the cat, and where the words are, also while the page is hidden
export function layout() {
  const was = page.hidden, h = page.querySelector("h2"), c = page.querySelector(".cat");
  page.hidden = false;
  const moved = main.style.transform;
  main.style.transform = "";                                   // on the way to this page it is drawn small
  words.forEach((o) => { const r = o.e.getBoundingClientRect(); o.x = r.left; o.y = r.top; o.w = r.width; o.h = r.height; });
  main.style.transform = moved;
  const l = { size: parseFloat(getComputedStyle(h).fontSize), x: h.offsetLeft, y: h.offsetTop, w: h.offsetWidth, cat: [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight], h: main.clientHeight };
  page.hidden = was;
  return l;
}

const show = (o, v, ground = "") => {
  if (o.v !== v) { o.v = v; o.e.classList.toggle("cut", v === "cut"); o.e.style.color = v === "cut" ? "" : v; }
  if (ground || o.ground) { o.ground = !!ground; o.e.style.backgroundImage = ground; }
};
export function untint() {
  if (plain) return;
  plain = true;
  words.forEach((o) => show(o, ""));
}
// `now` says how far the ribbons are, see js/gl/whirl.js; the words go from the colours `from` to the colours `to`
export function tint(whirl, from, to) {
  plain = false;
  const { x, y, rad, band } = whirl.now, far = rad + band, down = whirl.h - y;
  for (const o of words) {
    const a = from[o.big ? 0 : 2], b = to[o.big ? 0 : 2];
    if (o.whole) { const e = whirl.reach(o.x + o.w / 2, whirl.h - o.y - o.h / 2); show(o, e < 0 ? b : e < band ? CREAM : a); continue; }
    const cx = x - o.x, cy = down - o.y, near = Math.hypot(cx - clamp(cx, 0, o.w), cy - clamp(cy, 0, o.h)), most = Math.hypot(Math.max(cx, o.w - cx), Math.max(cy, o.h - cy));
    if (near < far && most > rad) show(o, "cut", `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px,${b} ${(rad - 0.6).toFixed(1)}px,${CREAM} ${(rad + 0.6).toFixed(1)}px ${(far - 0.6).toFixed(1)}px,${a} ${(far + 0.6).toFixed(1)}px)`);
    else show(o, most <= rad ? b : a);
  }
}
// the colours of the words from now on: the address wears that of the heading. `light` ones stand on a dark ground.
export const wear = ([big, , type]) => { root.style.setProperty("--big", big); root.style.setProperty("--type", type); };
export const lighten = (light) => { root.classList.toggle("light", light); };
