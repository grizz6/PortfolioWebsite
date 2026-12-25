// Where you are and where you can go. A place is { key, page, scene, i }: one of the four pages,
// or the page of project i, which is a side trip from Projects.
import { projects } from "../data/projects.js";
import { root } from "./state.js";
import { SETTLED, build, have, play, redraw } from "./stage.js";
import { LAST, face, measure } from "./detail.js";
import { untint } from "./tint.js";

const PAGES = ["home", "about", "projects", "contact"];
const NAMES = { home: "Grishma Gajurel", projects: "Projects", about: "About", contact: "Contact" };
const OLD = { experience: "about", work: "projects" };     // links to earlier versions of the site

const $ = (q) => document.querySelector(q);
const live = $("#live"), quiet = document.title;

const pageAt = (page, i = 0) => ({ key: page, page, scene: page, i });
const projectAt = (i) => ({ key: projects[i].id, page: "project", scene: "project", i });
let at = null, waiting = false;

export const here = () => (at ? at.page : "");
export const where = () => at;

/* ---------- the address bar ---------- */
const addressOf = (p) => (p.page === "home" ? "" : p.key);
function read() {
  const h = location.hash.slice(1), to = OLD[h] || h, i = projects.findIndex((p) => p.id === to);
  return i >= 0 ? projectAt(i) : pageAt(PAGES.includes(to) ? to : "home");
}
function note(p) {
  const address = addressOf(p);
  if (location.hash.slice(1) !== address) history.pushState(null, "", address ? "#" + address : location.pathname + location.search);
}

/* ---------- the words ---------- */
// light words on a dark ground; Contact changes its ground while you are there, and has its own colours for them
const light = (p) => (p.page === "project" ? projects[p.i].dark : p.page === "contact" ? have("contact").light : p.page === "projects");

// put up the words of a place
function dress(p) {
  const open = p.page === "project", page = open ? "projects" : p.page;
  if (open) face(p.i);
  root.dataset.page = p.page;
  if (p.page !== "contact") untint();
  document.querySelectorAll("nav [data-to]").forEach((b) => b.setAttribute("aria-current", b.dataset.to === page && page !== "home" ? "page" : "false"));
  document.querySelectorAll("main > section").forEach((s) => { s.hidden = s.id !== p.page; });
  if (open) measure();
}

function settle(p, { noted = true, byKey = false } = {}) {
  const was = at;
  at = p;
  root.classList.toggle("light", light(p));
  root.classList.toggle("typed", p.page === "contact");
  const name = p.page === "project" ? projects[p.i].title : NAMES[p.page];
  document.title = p.page === "home" ? quiet : `${name} | ${quiet}`;
  live.textContent = name;
  if (noted) note(p);
  if (byKey) {
    const q = p.page === "project" ? "#p-text h2" : was && was.page === "project" ? `#w-list button[data-i="${was.i}"]` : "";
    const n = q && $(q);
    if (n) n.focus({ preventScroll: true });
  }
  redraw();
}

/* ---------- moving ---------- */
// The next page is there at once, with everything on it in its place.
async function travel(to, o) {
  if (waiting) return;
  if (!have(to.scene)) {
    waiting = true;
    try { await build(to.scene); } catch (err) { return; } finally { waiting = false; }   // a picture did not load: stay here
  }
  have(to.scene).enter(to.i, true);
  play(to.scene, SETTLED);
  dress(to);
  settle(to, o);
}

// the page that "next" (1) or "back" (-1) means from here
function next(d) {
  if (at.page === "project") return pageAt("projects", at.i);
  const n = PAGES.length;
  return pageAt(PAGES[(PAGES.indexOf(at.page) + d + n) % n]);
}

// one push of the wheel, a swipe or an arrow key: the next page, or the one before. From a project's page
// either way leads back to Projects.
export const step = (d, byKey) => travel(next(d), { byKey });

// straight to a page, from the menu
export function go(page, byKey) {
  if (at.page === "project" && page === "projects") step(1, byKey);
  else if (at.page !== page) travel(pageAt(page), { byKey });
}

export function openProject(i, byKey) { if (i >= 0 && i <= LAST) travel(projectAt(i), { byKey }); }
// the project before or after this one; the row stops at both ends
export const turn = (d, byKey) => { if (at.page === "project") openProject(at.i + d, byKey); };

export async function start() {
  const p = read();
  await build(p.scene);
  have(p.scene).enter(p.i, false);
  play(p.scene, 0);
  dress(p);
  settle(p, { noted: false });
  window.addEventListener("popstate", () => {
    const to = read();
    if (to.key === at.key) return;
    travel(to.page === "projects" ? pageAt("projects", at.i) : to, { noted: false });
  });
  root.addEventListener("stage", async () => { await build(at.scene); have(at.scene).enter(at.i, true); play(at.scene, SETTLED); dress(at); root.classList.toggle("light", light(at)); });
}
