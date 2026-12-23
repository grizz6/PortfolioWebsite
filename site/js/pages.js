// Moving between the pages. Every move goes through the marble: a circle opens from where it is, in the
// colour of the next page, and the next page comes up inside it.
import { projects } from "../data/projects.js";
import { calm, root } from "./state.js";
import { build, current, dotPlace, play, redraw, rewind } from "./stage.js";
import { LAST, buildTable, face, measure, table } from "./table.js";

const PAGES = ["home", "work", "about", "contact"];
const GROUND = { home: "#efe8e4", work: "#74101f", about: "#efe8e4", contact: "#74101f" };
const NAMES = { home: "Grishma Gajurel", work: "Work", about: "About", contact: "Contact" };
const OLD = { experience: "about", projects: "work" };     // links to earlier versions of the site
const OPEN = 740, FADE = 420;                              // ms, the same as in css/chrome.css

const $ = (q) => document.querySelector(q);
const hole = $("#hole"), live = $("#live"), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quiet = document.title;
let page = "", busy = false, again = null;

export const here = () => page;
export const moving = () => busy;

/* the address bar */
const addressOf = () => (page === "home" ? "" : table.open && page === "work" ? projects[table.front].id : page);
function read() {
  const h = location.hash.slice(1), to = OLD[h] || h, i = projects.findIndex((p) => p.id === to);
  if (i >= 0) return { to: "work", front: i, open: true };
  return { to: PAGES.includes(to) ? to : "home", front: 0, open: false };
}

function words(note) {
  const p = projects[table.front], open = page === "work" && table.open;
  root.dataset.page = page;
  root.classList.toggle("open", open);
  root.classList.toggle("light", open ? p.dark : page === "work" || page === "contact");   // light words on a dark ground
  document.querySelectorAll("nav [data-to]").forEach((b) => b.setAttribute("aria-current", b.dataset.to === page && page !== "home" ? "page" : "false"));
  document.querySelectorAll("main > section").forEach((s) => { s.hidden = s.id !== page; });
  document.querySelector(".shelf").inert = open;
  document.querySelector(".detail").inert = !open;
  const name = open ? p.title : NAMES[page];
  document.title = page === "home" ? quiet : `${name} | ${quiet}`;
  live.textContent = name;
  const address = addressOf();
  if (note && location.hash.slice(1) !== address) history.pushState(null, "", address ? "#" + address : location.pathname + location.search);
  measure();
  redraw();
}

// go to a page; `front` and `open` say which project on Work, and `note` keeps the step for the Back button
export async function go(to, { front = 0, open = false, note = true } = {}) {
  if (busy) { again = again || (note ? null : [to, { front, open, note }]); return; }
  if (to === page) {
    if (to === "work" && (front !== table.front || open !== table.open)) show(front, open, note);
    return;
  }
  busy = true;
  try {
    if (!page || calm.matches) await enter(to, front, open, note);
    else {
      const from = dotPlace() || { x: 50, y: 50 };
      hole.style.setProperty("--x", from.x + "%");
      hole.style.setProperty("--y", from.y + "%");
      hole.style.background = to === "work" && open ? projects[front].ground : GROUND[to];
      hole.className = "open";
      root.classList.add("away");
      await wait(OPEN);
      await enter(to, front, open, note);
      await wait(50);
      rewind();
      hole.className = "gone";
      root.classList.remove("away");
      await wait(FADE);
    }
  } finally {
    /* if a picture did not load, stay on the page you were on */
    hole.className = "";
    root.classList.remove("away");
    busy = false;
  }
  if (again) { const next = again; again = null; go(...next); }
}
async function enter(to, front, open, note) {
  if (to === "work") { face(front, open); await buildTable(); } else await build(to);
  play(to);
  page = to;
  words(note);
}

// Work: bring a project to the front, open its page or go back to the table
export function show(i, open, note = true) {
  const was = table.open;
  face(i, open);
  words(note && (open || was));
}

// one step of the wheel, a swipe or an arrow key. On Work it goes through the projects first; from a
// project's page either way leads back to the table.
export function step(d) {
  if (busy) return;
  if (page === "work") {
    if (table.open) { show(table.front, false); return; }
    const next = table.front + d;
    if (next >= 0 && next <= LAST) { show(next, false); return; }
  }
  const to = PAGES[(PAGES.indexOf(page) + d + PAGES.length) % PAGES.length];
  go(to, { front: d < 0 ? LAST : 0 });
}

// sideways: the project before or after; the row of pages ends at the first and the last
export function turn(d) {
  if (busy || page !== "work") return;
  const next = table.front + d;
  if (table.open) { if (next >= 0 && next <= LAST) show(next, true); }
  else show((next + projects.length) % projects.length, false);
}

// the marble leads on, wherever it is
export function follow() {
  if (page === "work" && table.open) { if (table.front < LAST) turn(1); else show(table.front, false); }
  else step(1);
}

export async function start() {
  const { to, front, open } = read();
  await go(to, { front, open, note: false });
  window.addEventListener("popstate", () => { const r = read(); go(r.to, { front: r.to === "work" && !r.open ? table.front : r.front, open: r.open, note: false }); });
  root.addEventListener("stage", () => { if (page === "work") buildTable(); });
  return current();
}
