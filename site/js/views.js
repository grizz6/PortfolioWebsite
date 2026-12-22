// The five project pages. Each has its own picture to play with, made in js/views; this file wires
// them up, and starts each one the first time you land on it.
import { st } from "./state.js";
import { projects } from "../data/projects.js";
import { radar } from "./views/radar.js";
import { filings } from "./views/filings.js";
import { cutoff } from "./views/cutoff.js";
import { mailing } from "./views/mailing.js";
import { hours } from "./views/hours.js";

export const VIEWS = { radar, filings, cutoff, mailing, hours };

const pages = new Map();
let here = null;

export function initViews() {
  projects.forEach((p) => {
    const root = document.getElementById("p-" + p.id), body = root.querySelector(".v");
    const page = { ...VIEWS[p.poster.view].mount(body), timer: 0, seen: false };
    // whoever has already picked something is not interrupted
    body.addEventListener("click", () => { clearTimeout(page.timer); page.seen = true; }, true);
    pages.set(root, page);
    root.querySelectorAll(".go a").forEach(bindLink);
  });
}

// the colour of a link button spreads from where the pointer comes in, and rings out on a click
function bindLink(a) {
  const at = (e) => {
    const r = a.getBoundingClientRect(), key = !e.clientX && !e.clientY;
    a.style.setProperty("--x", (key ? r.width / 2 : e.clientX - r.left).toFixed(1) + "px");
    a.style.setProperty("--y", (key ? r.height / 2 : e.clientY - r.top).toFixed(1) + "px");
  };
  a.addEventListener("pointerenter", at);
  a.addEventListener("pointerdown", at);
  a.addEventListener("click", (e) => {
    at(e);
    a.classList.remove("hit");
    void a.offsetWidth;
    a.classList.add("hit");
  });
  a.addEventListener("animationend", (e) => { if (e.animationName === "hit") a.classList.remove("hit"); });
}

export function tickViews() {
  const at = st.leg ? null : st.at;
  if (at === here) return;
  const was = pages.get(here), now = pages.get(at);
  here = at;
  if (was) { clearTimeout(was.timer); if (was.leave) was.leave(); }
  if (now && !now.seen) now.arrive((ms, go) => { now.timer = setTimeout(() => { now.seen = true; go(); }, st.reduce ? 0 : ms); });
}
