// Where you are and where you can go. A place is { key, page, scene, i }: one of the four pages,
// or the page of project i, which is a side trip from Projects.
import { projects } from "../data/projects.js";
import { calm, root } from "./state.js";
import { SETTLED, build, have, play, redraw } from "./stage.js";
import { drawCurtain, drawn, hurry } from "./curtain.js";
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
function note(p, how = "pushState") {
  const address = addressOf(p);
  if (location.hash.slice(1) !== address) history[how](null, "", address ? "#" + address : location.pathname + location.search);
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

function settle(p, { byKey = false } = {}) {
  const was = at;
  at = p;
  root.classList.toggle("light", light(p));
  root.classList.toggle("typed", p.page === "contact");
  const name = p.page === "project" ? projects[p.i].title : NAMES[p.page];
  document.title = p.page === "home" ? quiet : `${name} | ${quiet}`;
  live.textContent = name;
  if (byKey) {
    const q = p.page === "project" ? "#p-text h2" : was && was.page === "project" ? `#w-list button[data-i="${was.i}"]` : "";
    const n = q && $(q);
    if (n) n.focus({ preventScroll: true });
  }
  redraw();
}

/* ---------- moving ---------- */
let later = null;                      // what you asked for on the way: it follows when the curtain is up
export const moving = () => waiting || drawn();
const wait = (fn) => { later = fn; hurry(); };

// put up a page, with everything on it in its place. If its pictures do not load, or not in time, you stay where you are.
const TIME = 6000;
async function put(to, o) {
  let t;
  try { await Promise.race([build(to.scene), new Promise((_, no) => { t = setTimeout(no, TIME); })]); } catch (err) { return; } finally { clearTimeout(t); }
  have(to.scene).enter(to.i, true);
  play(to.scene, SETTLED);
  dress(to);
  settle(to, o);
}

// The cloth has the first of these colours that can be told from both pages, or else the one that is furthest from them.
const CLOTHS = { oxblood: [116, 16, 31], black: [23, 9, 11], red: [165, 24, 45] }, APART = 80;
const GROUND = { home: "#efe8e4", about: "#f1ebe8", projects: "#74101f", contact: "#efe8e4" };       // Contact always begins on paper
const ground = (p) => (p.page === "project" ? projects[p.i].ground : p === at && p.page === "contact" ? have("contact").ground : GROUND[p.page]);
const apart = (cloth, hex) => Math.hypot(...cloth.map((v, i) => v - parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16)));
function clothFor(from, to) {
  const all = Object.keys(CLOTHS), far = all.map((n) => Math.min(...[from, to].map((p) => apart(CLOTHS[n], ground(p)))));
  return all[far.some((v) => v >= APART) ? far.findIndex((v) => v >= APART) : far.indexOf(Math.max(...far))];
}

async function travel(to, o = {}) {
  if (moving()) return;
  waiting = true;
  if (o.noted !== false) note(to);                       // at once, so that going back in the browser leads back to here
  if (calm.matches) await put(to, o);
  else {
    const main = $("main");
    main.inert = true;
    await drawCurtain({
      dir: o.dir || 1,
      text: to.page === "project" ? projects[to.i].lines.join(" ") : NAMES[to.page].split(" ")[0],
      cloth: clothFor(at, to),
      swap: () => { main.inert = false; return put(to, o); }
    });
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
export function step(d, byKey) {
  if (moving()) wait(() => step(d, byKey));
  else travel(next(d), { byKey, dir: d });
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
  root.addEventListener("stage", async () => { await build(at.scene); have(at.scene).enter(at.i, true); play(at.scene, SETTLED); dress(at); root.classList.toggle("light", light(at)); });
}
