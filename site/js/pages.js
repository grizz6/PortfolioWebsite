// Where you are and where you can go. A place is { key, page, scene, i, ground }: one of the four pages,
// or the page of project i, which is a side trip from Work. js/flight.js carries you between them.
import { projects } from "../data/projects.js";
import { WORDS } from "../data/words.js";
import { calm, root } from "./state.js";
import { SETTLED, build, current, have, play, redraw } from "./stage.js";
import { drop, fly, flying, listen, pull, turnRound } from "./flight.js";
import { LAST, face, measure } from "./detail.js";
import { close, untint } from "./tint.js";
import { smooth } from "./util.js";

const PAGES = ["home", "work", "about", "contact"];
const NAMES = { home: "Grishma Gajurel", work: "Work", about: "About", contact: "Contact" };
const GROUND = { home: "#e8dcd3", work: "#74101f", about: "#f1ebe8", contact: "#eee1d9" };   // what a page looks like from far away
const ACCENT = { home: "#e9a08f", work: "#a3172c", about: "#f0b9aa", contact: "#e9a08f" };     // and what goes with it on the way there
const OLD = { experience: "about", projects: "work" };     // links to earlier versions of the site

const $ = (q) => document.querySelector(q);
const main = $("main"), live = $("#live"), quiet = document.title;

const pageAt = (page, i = 0) => ({ key: page, page, scene: page, i, ground: GROUND[page], accent: ACCENT[page] });
const projectAt = (i) => ({ key: projects[i].id, page: "project", scene: "project", i, ground: projects[i].ground, accent: projects[i].block[2] });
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
const light = (p) => (p.page === "project" ? projects[p.i].dark : p.page === "contact" ? have("contact").light : p.page === "work");

// put up the words of a place
function dress(p) {
  const open = p.page === "project", page = open ? "work" : p.page;
  if (open) face(p.i);
  root.dataset.page = p.page;
  if (p.page !== "contact") untint();
  document.querySelectorAll("nav [data-to]").forEach((b) => b.setAttribute("aria-current", b.dataset.to === page && page !== "home" ? "page" : "false"));
  document.querySelectorAll("main > section").forEach((s) => { s.hidden = s.id !== p.page; });
  if (open) measure();
}
// The words of the page you leave come towards you with it; those of the next one arrive with its picture,
// `size` large and turned by `turn`.
function sway(u, gate, size, turn) {
  const out = u < 0.5;
  main.style.opacity = (out ? 1 - smooth(u / 0.1) : smooth((size - 0.5) / 0.4)).toFixed(3);
  main.style.transformOrigin = out && gate ? `${gate.x}% ${gate.y}%` : "50% 50%";
  main.style.transform = out ? `scale(${(1 + 1.5 * smooth(u / 0.2)).toFixed(4)})` : `scale(${size.toFixed(4)}) rotate(${turn.toFixed(4)}rad)`;
  const { a, b, to } = flying();
  close.contact = (u < 0.24 && a.page === "contact") || (u > 0.86 && b.page === "contact");
  root.classList.toggle("light", light(u < 0.24 ? a : u > 0.86 ? b : to === 1 ? b : a));
  root.classList.toggle("typed", close.contact);
  root.classList.toggle("away", u > 0.04 && u < 0.96);
}
function rest() {
  main.style.opacity = main.style.transform = main.style.transformOrigin = "";
  root.classList.remove("away", "flying");
  close.contact = true;
  main.inert = false;
}
function settle(p, { noted = true, byKey = false } = {}) {
  const was = at;
  at = p;
  rest();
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
  if (queued) { const d = queued; queued = 0; step(d); }
}
listen({ cross: dress, words: sway, land: (end, leg) => settle(end, leg) });

/* ---------- moving ---------- */
const wordsFor = (p) => (p.page === "project" ? projects[p.i].words : WORDS[p.page]);

async function travel(a, b, o = {}) {
  if (moving()) return;
  const to = o.back ? a : b;
  if (!have(a.scene) || !have(b.scene)) {
    waiting = true;
    try { await Promise.all([build(a.scene), build(b.scene)]); } catch (err) { return; } finally { waiting = false; }   // a picture did not load: stay here
  }
  if (calm.matches) {
    have(to.scene).enter(to.i, true);
    play(to.scene, SETTLED);
    dress(to);
    settle(to, o);
    return;
  }
  if (have(at.scene).ground) at.ground = have(at.scene).ground;
  main.inert = true;
  root.classList.add("flying");
  fly(a, b, { ...o, words: wordsFor(to) });
}

// the leg that "next" (1) or "back" (-1) means from here
function plan(d) {
  if (at.page === "project") return [at, pageAt("work", at.i)];
  const i = PAGES.indexOf(at.page), n = PAGES.length;
  return d > 0 ? [at, pageAt(PAGES[(i + 1) % n])] : [pageAt(PAGES[(i + n - 1) % n]), at, { back: true }];
}

// one push of the wheel, a swipe or an arrow key: the next page, or the one before. From a project's page
// either way leads back to Work. On the way, a push the other way turns you round.
export function step(d, byKey) {
  const leg = flying();
  if (leg) {
    if (!leg.tw || leg.a.page === "project" || leg.b.page === "project") return;
    if ((leg.to === 1 ? 1 : -1) === d) queued = d; else { queued = 0; turnRound(); }
    return;
  }
  if (waiting) return;
  const [a, b, o = {}] = plan(d);
  travel(a, b, { ...o, byKey });
}

// straight to a page, from the menu
export function go(page, byKey) {
  if (moving() || at.page === page) return;
  if (at.page === "project" && page === "work") { step(1, byKey); return; }
  const [a, b, o = {}] = plan(-1);
  if (o.back && a.page === page && at.page !== "project") travel(a, b, { ...o, byKey });
  else travel(at, pageAt(page), { byKey });
}

// open a project. On Work the marble comes to it first, and you go in through that.
export async function openProject(i, byKey) {
  if (moving() || i < 0 || i > LAST) return;
  if (at.page === "work" && !calm.matches) {
    waiting = true;
    await current().call(i);
    waiting = false;
    if (at.page !== "work") return;
  }
  travel(at.page === "project" || at.page === "work" ? at : pageAt("work", i), projectAt(i), { byKey });
}
// the project before or after this one; the row stops at both ends
export const turn = (d, byKey) => { if (at.page === "project") openProject(at.i + d, byKey); };
// the gate leads on, wherever it is; on the page of a project it leads back to Work
export const follow = () => step(1);

/* ---------- a finger: the flight follows it, then finishes or falls back ---------- */
export function grab(d) {
  if (moving() || calm.matches) return false;
  const [a, b, o = {}] = plan(d);
  if (!have(a.scene) || !have(b.scene)) return false;
  travel(a, b, { ...o, held: true });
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
    travel(at, to.page === "work" ? pageAt("work", at.i) : to, { noted: false });
  });
  root.addEventListener("stage", async () => { await build(at.scene); have(at.scene).enter(at.i, true); play(at.scene, SETTLED); dress(at); root.classList.toggle("light", light(at)); });
}
