// Where you are and where you can go. A place is { key, page, scene, i }: one of the four pages,
// or the page of project i, which is a side trip from Projects.
import { projects } from "../data/projects.js";
import { SETTLED, calm, root } from "./state.js";
import { build, have, play, ready, redraw, wantProject } from "./stage.js";
import { drop, fly, flying, hurry } from "./flight.js";
import { carry, copyOf } from "./words.js";
import { LAST, arrive, face, measure, prime } from "./detail.js";
import { untint } from "./tint.js";
import { edges } from "./edges.js";
import { outside } from "./sky.js";
import { countPage } from "./count.js";

const PAGES = ["home", "about", "projects", "contact"];
const NAMES = { home: "Grishma Gajurel", projects: "Projects", about: "About", contact: "Contact" };
const OLD = { experience: "about", work: "projects" };     // links to earlier versions of the site

const $ = (q) => document.querySelector(q);
const live = $("#live"), quiet = document.title, main = $("main"), sections = document.querySelectorAll("main > section");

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
function note(p, how = "pushState") {
  const address = addressOf(p);
  if (location.hash.slice(1) !== address) history[how](null, "", address ? "#" + address : location.pathname + location.search);
}

/* ---------- the words ---------- */
// light words on a dark ground; Contact changes its ground while you are there, and has its own colours for them, and on Projects
// it gets dark in the evening
const light = (p) => (p.page === "project" ? projects[p.i].dark : p.page === "contact" || p.page === "projects" ? !!(have(p.page) || {}).light : false);

// the colour at the top edge of a page, as it looks in the light of its scene
const EDGE = { home: "#e9dad1", about: "#f1ebe8" };
const edge = (p) => (p.page === "project" ? projects[p.i].ground : EDGE[p.page] || (have(p.scene) || {}).edge || EDGE.home);

// put up the words of a place
function dress(p) {
  const open = p.page === "project", page = open ? "projects" : p.page;
  if (open) face(p.i);
  main.classList.toggle("light", light(p));             // the words have their colours at once, long before the menu
  main.classList.toggle("typed", p.page === "contact");
  document.querySelectorAll("nav [data-to]").forEach((b) => b.setAttribute("aria-current", b.dataset.to === page && page !== "home" ? "page" : "false"));
  sections.forEach((s) => { s.hidden = s.id !== p.page; });
  if (open) measure();
}
// and give the menu and the cue its colours; until then they keep those of a whirl on Contact
function tone(p) {
  if (p.page !== "contact") untint();
  edges(edge(p));
  root.dataset.page = p.page;
  root.classList.toggle("light", light(p));
  root.classList.toggle("typed", p.page === "contact");
}

function settle(p, { byKey = false } = {}) {
  const was = at;
  at = p;
  tone(p);
  const name = p.page === "project" ? projects[p.i].title : NAMES[p.page];
  document.title = p.page === "home" ? quiet : `${name} | ${NAMES.home}`;
  live.textContent = name;
  countPage(p.page === "home" ? "/" : p.page === "project" ? `/projects/${p.key}` : `/${p.page}`, name);
  if (byKey) {
    const q = p.page === "project" ? "#p-text h2" : was && was.page === "project" ? `#w-list button[data-i="${was.i}"]` : "";
    const n = q && $(q);
    if (n) n.focus({ preventScroll: true });
  }
  redraw();
}

/* ---------- moving ---------- */
let later = null;                      // what you asked for on the way: it follows when the ball has landed
export const moving = () => waiting || flying();
const wait = (fn) => { later = fn; hurry(); };

// builds the scene of a page and gets its programs ready; fails if its pictures do not load, or not in time
const TIME = 6000;
async function built(to) {
  let t;
  wantProject(to.i);
  try { await Promise.race([build(to.scene, true).then((s) => ready(s, to.scene)), new Promise((_, no) => { t = setTimeout(no, TIME); })]); } finally { clearTimeout(t); }
}

const KIND = { home: 0, projects: 1, about: 2, contact: 3 };                          // the pattern of the blades
const black = (p) => (p.page === "projects" ? outside().dark : p.page === "project" && parseInt(projects[p.i].ground.slice(1, 3), 16) < 48);       // as black as the ink
const inkFor = (a, b) => (black(a) ? "pale" : !black(b) ? "black" : light(a) ? "pale" : "red");         // one that stands out from both pages
// where the ball takes you; true if you get there
async function ride(to, dir) {
  let copy = null, toned = false;
  main.inert = true;
  root.classList.add("flying");
  const there = await fly({
    from: at.scene, to: to.scene, i: to.i, dir, kind: to.page === "project" ? to.i % 4 : KIND[to.page], ink: inkFor(at, to), built: built(to),
    on: {
      leave() { const c = copyOf(main); main.style.opacity = 0; main.after(copy = c); },
      dress() { dress(to); if (to.page === "project") prime(); },
      go(u, s, w, h) {
        carry(u, s, w, h, copy, main);
        if (!toned && s.r > Math.hypot(w * 0.75, h * 0.9)) { toned = true; tone(to); arrive(); }      // the ring has gone over the menu
      }
    }
  });
  if (copy) copy.remove();
  if (!toned) arrive();
  main.style.opacity = main.style.transform = "";
  if (!there) getComputedStyle(main).opacity;            // the words are there again at once, they do not fade in
  main.inert = false;
  root.classList.remove("flying");
  return there;
}

async function travel(to, o = {}) {
  if (moving()) return;
  waiting = true;
  if (o.noted !== false) note(to);                       // at once, so that going back in the browser leads back to here
  const s = have(at.scene);
  if (s && s.pour) s.pour(to.page === "project" ? to.i : -1, o.letter);
  if (!calm.matches) { if (await ride(to, o.dir || 1)) settle(to, o); }
  else if (await built(to).then(() => true, () => false)) {
    have(to.scene).enter(to.i, true);
    play(to.scene, SETTLED);
    dress(to);
    settle(to, o);
  }
  waiting = false;
  if (later) { const go = later; later = null; go(); }
  if (!moving()) note(at, "replaceState");               // whatever happened, the address says where you are
}

// the page that "next" (1) or "back" (-1) means from here
function next(d) {
  if (at.page === "project") return pageAt("projects", at.i);
  const n = PAGES.length;
  return pageAt(PAGES[(PAGES.indexOf(at.page) + d + n) % n]);
}

// one push of the wheel, a swipe or an arrow key: the next page, or the one before. From a project's page
// either way leads back to Projects.
// `letter` is the one you clicked, if it was one.
export function step(d, byKey, letter) {
  if (moving()) wait(() => step(d, byKey));
  else travel(next(d), { byKey, dir: d, letter });
}
// from the page of a project back to Projects, and nothing anywhere else
export function leave(byKey) {
  if (moving()) wait(() => leave(byKey));
  else if (at.page === "project") step(-1, byKey);
}

// straight to a page, from the menu
const rank = (p) => PAGES.indexOf(p.page === "project" ? "projects" : p.page);
export function go(page, byKey) {
  if (moving()) wait(() => go(page, byKey));
  else if (at.page === "project" && page === "projects") leave(byKey);
  else if (at.page !== page) travel(pageAt(page), { byKey, dir: PAGES.indexOf(page) < rank(at) ? -1 : 1 });
}

export function openProject(i, byKey) {
  if (i < 0 || i > LAST) return;
  if (moving()) wait(() => openProject(i, byKey));
  else travel(projectAt(i), { byKey, dir: at.page === "project" && i < at.i ? -1 : 1 });
}
// the project before or after this one; the row stops at both ends
export function turn(d, byKey) {
  if (moving()) wait(() => turn(d, byKey));
  else if (at.page === "project") openProject(at.i + d, byKey);
}

// the browser went back or forward: go where the address says
function follow() {
  const to = read();
  if (moving()) wait(follow);
  else if (to.key !== at.key) travel(to.page === "projects" ? pageAt("projects", at.i) : to, { noted: false, dir: rank(to) < rank(at) || (at.page === "project" && to.page === "projects") ? -1 : 1 });
}

export async function start() {
  const p = read();
  await build(p.scene);
  have(p.scene).enter(p.i, false);
  play(p.scene, 0);
  dress(p);
  settle(p);
  window.addEventListener("popstate", follow);
  window.addEventListener("resize", () => { if (!moving()) edges(edge(at)); });      // the stage has the new shape by now
  /* the sky over Projects has changed */
  root.addEventListener("sky", () => {
    if (at.page !== "projects" || moving()) return;
    main.classList.toggle("light", light(at));
    tone(at);
  });
  /* the graphics card has lost everything: on the way there you are there at once, and the page is built again */
  root.addEventListener("stage", async () => {
    drop();
    await new Promise((ok) => setTimeout(ok));
    await build(at.scene);
    have(at.scene).enter(at.i, true);
    play(at.scene, SETTLED);
    dress(at);
    tone(at);
  });
}
