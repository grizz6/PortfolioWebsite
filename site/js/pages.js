// Where you are and where you can go. A place is { key, page, scene, i }: one of the four pages,
// or the page of project i, which is a side trip from Projects. js/flight.js carries you between them.
import { projects } from "../data/projects.js";
import { calm, root } from "./state.js";
import { SETTLED, build, current, have, play, redraw } from "./stage.js";
import { drop, finish, fly, flying, listen, pull, turnRound } from "./flight.js";
import { copyOf, follow as goWith } from "./words.js";
import { LAST, face, measure } from "./detail.js";
import { close, untint } from "./tint.js";

const PAGES = ["home", "about", "projects", "contact"];
const NAMES = { home: "Grishma Gajurel", projects: "Projects", about: "About", contact: "Contact" };
const OLD = { experience: "about", work: "projects" };     // links to earlier versions of the site

const $ = (q) => document.querySelector(q);
const main = $("main"), live = $("#live"), quiet = document.title;

const pageAt = (page, i = 0) => ({ key: page, page, scene: page, i });
const projectAt = (i) => ({ key: projects[i].id, page: "project", scene: "project", i });
let at = null, waiting = false, queued = 0;

export const here = () => (at ? at.page : "");
export const where = () => at;
export const moving = () => waiting || !!flying();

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
// The root carries the colours of a page. On the way the menu and the cue keep the ones they had until they
// are in the tunnel, are pale in there, and get the new ones as they come out of it.
const bars = document.querySelectorAll("nav, .links, .cue");
function tone(p) {
  root.classList.toggle("light", light(p));
  root.classList.toggle("typed", p.page === "contact");
}
function toneBars(p) {
  root.dataset.page = p.page;
  bars.forEach((b) => { b.style.color = ""; });
}
function holdBars(p, dark) {
  root.dataset.page = p.page;
  bars.forEach((b, i) => { b.style.color = dark ? "#fff3ee" : colours[i]; });
}
/* on the way: a copy of the words you leave, and under it the ones you come to */
let copy = null, colours = [];
function leave(from, to) {
  /* everything is read before anything is changed, so that the browser works out the page only once */
  const c = copyOf(main);
  colours = [...bars].map((b) => getComputedStyle(b).color);
  holdBars(from);
  dress(to);
  root.dataset.page = from.page;
  close.contact = false;
  main.style.opacity = 0;
  document.body.append(copy = c);
}
function rest() {
  if (copy) copy.remove();
  copy = null;
  main.style.opacity = main.style.clipPath = main.style.transform = "";
  root.classList.remove("flying");
  main.inert = false;
}
function settle(p, { noted = true, byKey = false } = {}) {
  const was = at;
  at = p;
  rest();
  tone(p);
  toneBars(p);
  close.contact = p.page === "contact";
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
  if (queued) { const d = queued; queued = 0; step(d); }
}
listen({
  leave,
  pass(n, from, to) {
    tone(n > 0 ? to : from);
    if (n > 2) toneBars(to); else holdBars(from, n > 1);       // the other way round too, if you turn back that late
  },
  words: (u, s) => goWith(u, s, copy, main),
  land(p, leg) { if (!leg.end) { rest(); dress(p); } settle(p, leg); }
});

/* ---------- moving ---------- */
async function travel(to, o = {}) {
  if (moving()) return;
  if (!have(to.scene)) {
    waiting = true;
    try { await build(to.scene); } catch (err) { return; } finally { waiting = false; }   // a picture did not load: stay here
  }
  if (calm.matches) {
    have(to.scene).enter(to.i, true);
    play(to.scene, SETTLED);
    dress(to);
    settle(to, o);
    return;
  }
  main.inert = true;
  root.classList.add("flying");
  fly(at, to, o);
}

// the page that "next" (1) or "back" (-1) means from here
function next(d) {
  if (at.page === "project") return pageAt("projects", at.i);
  const n = PAGES.length;
  return pageAt(PAGES[(PAGES.indexOf(at.page) + d + n) % n]);
}

// one push of the wheel, a swipe or an arrow key: the next page, or the one before. From a project's page
// either way leads back to Projects. On the way, another push goes straight there and on, and one the other way
// turns you round.
export function step(d, byKey) {
  const leg = flying();
  if (leg) {
    if (leg.held) return;
    if ((leg.end ? leg.dir : -leg.dir) === d) { queued = leg.from.page === "project" || leg.to.page === "project" ? 0 : d; finish(); } else { queued = 0; turnRound(); }
    return;
  }
  if (!waiting) travel(next(d), { dir: d, byKey });
}
// a tap on the way: straight there
export function skip() {
  if (!flying()) return false;
  finish();
  return true;
}

// straight to a page, from the menu
export function go(page, byKey) {
  if (moving() || at.page === page) return;
  if (at.page === "project" && page === "projects") { step(1, byKey); return; }
  travel(pageAt(page), { byKey });
}

// open a project. On Projects the marble comes to it first, and you go in through that.
export async function openProject(i, byKey) {
  if (moving() || i < 0 || i > LAST) return;
  if (at.page === "projects" && !calm.matches) {
    waiting = true;
    await current().call(i);
    waiting = false;
    if (at.page !== "projects") return;
  }
  travel(projectAt(i), { byKey });
}
// the project before or after this one; the row stops at both ends
export const turn = (d, byKey) => { if (at.page === "project") openProject(at.i + d, byKey); };
// the gate leads on, wherever it is; on the page of a project it leads back to Projects
export const follow = () => step(1);

/* ---------- a finger: the flight follows it, then finishes or falls back ---------- */
export function grab(d) {
  if (moving() || calm.matches) return false;
  const to = next(d);
  if (!have(to.scene)) return false;
  travel(to, { dir: d, held: true });
  return true;
}
export { pull, drop };

export async function start() {
  const p = read();
  await build(p.scene);
  have(p.scene).enter(p.i, false);
  play(p.scene, 0);
  dress(p);
  settle(p, { noted: false });
  window.addEventListener("popstate", () => {
    const to = read();
    if (moving() || to.key === at.key) return;
    travel(to.page === "projects" ? pageAt("projects", at.i) : to, { noted: false });
  });
  root.addEventListener("stage", async () => { await build(at.scene); have(at.scene).enter(at.i, true); play(at.scene, SETTLED); dress(at); root.classList.toggle("light", light(at)); });
}
