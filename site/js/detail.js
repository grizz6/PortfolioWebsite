// The words of a project's page: its question, the choices for the object beside them, and what it says.
import { projects } from "../data/projects.js";
import { calm } from "./state.js";
import { have, redraw } from "./stage.js";
import { VIEWS } from "./views.js";
import { esc, freshen } from "./util.js";

const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M4 2h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const $ = (id) => document.getElementById(id);
const el = { list: $("w-list"), text: $("p-text"), play: $("p-play"), out: $("p-out"), foot: $("p-foot"), count: $("p-count"), before: $("p-before"), after: $("p-after") };

export const LAST = projects.length - 1;
let front = 0, choice = 0, picked = -1, timer = 0;
const view = () => VIEWS[projects[front].view];
const scene = () => have("project");

// the projects as buttons: each is the name below its people, see js/scenes/projects.js
export function initDetail() {
  window.addEventListener("resize", measure);
  el.list.innerHTML = projects.map((p, i) => `<li><button type="button" data-i="${i}" aria-label="${esc(`${p.lines.join(" ")}: ${p.ask}`)}">${esc(p.lines.join(" "))}<span>${esc(p.ask)}</span></button></li>`).join("");
}

function page() {
  const p = projects[front], v = view();
  el.text.innerHTML = `<h2 tabindex="-1">${p.lines.map((l) => `<span>${esc(l)}</span>`).join(" <br>")}</h2><p class="ask">${esc(p.ask)}</p><p class="fig"><b>${esc(p.figure)}</b> <span>${esc(p.caption)}</span></p>`;
  el.play.setAttribute("aria-label", v.label);
  el.play.innerHTML = v.options.map((o, i) => `<button type="button" data-choice="${i}">${o.colour ? `<i style="background:${o.colour}"></i>` : ""}${esc(o.name)}</button>`).join("");
  el.foot.innerHTML = p.links.map((l) => `<a class="btn" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ${ARROW}</a>`).join("")
    + `<p class="say">${esc(p.say)}</p><p class="tags">${esc(p.tags.join(", "))}</p>`;
  el.count.textContent = `${front + 1} of ${projects.length}`;
  [[el.before, -1, "Previous project"], [el.after, 1, "Next project"]].forEach(([b, d, label]) => {
    const to = projects[front + d];
    b.disabled = !to;
    b.setAttribute("aria-label", to ? `${label}: ${to.title}` : label);
  });
}

// its numbers count up when you arrive; until then they wait at nought. Each keeps the room it needs.
let count = 0, wait = null;
export function prime() {
  cancelAnimationFrame(count);
  const f = el.text.querySelector(".fig b"), end = f && f.textContent;
  wait = null;
  if (!f || calm.matches) return;
  f.style.minWidth = `${f.offsetWidth}px`;
  const at = (k) => { f.textContent = end.replace(/[\d.]*\d/g, (n) => (k < 1 ? (+n * k).toFixed((n.split(".")[1] || "").length) : n)); };
  at(0);
  wait = at;
}
export function arrive() {
  const at = wait, t0 = performance.now();
  wait = null;
  if (!at) return;
  const step = (t) => { const k = Math.min(1, Math.max(0, t - t0) / 1000); at(1 - (1 - k) ** 4); if (k < 1) count = requestAnimationFrame(step); };
  count = requestAnimationFrame(step);
}

// what the object shows, and what is said about it
let told = "";
function tell(moving) {
  el.play.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === choice)));
  const words = view().out(choice, picked);
  if (words !== told) { el.out.innerHTML = told = words; if (!moving) freshen(el.out); }
  if (scene()) scene().show(choice, picked);
  measure();
  redraw();
}
// tell the scene how much of the screen the words leave free, and where the name stands
export function measure() {
  const h = window.innerHeight, a = el.out, b = el.foot;
  if (!scene() || !el.text.offsetHeight) return;             // the page is not up; what is said about the object can be squeezed to nothing on a short screen
  const top = $("project").firstElementChild.offsetTop;
  const box = $("project").firstElementChild, size = parseFloat(getComputedStyle(el.text.firstElementChild).fontSize);
  const spots = [...el.text.querySelectorAll("h2 span")].map((l) => ({ x: box.offsetLeft + l.offsetLeft, y: top + l.offsetTop + l.offsetHeight / 2 + size * 0.363, size }));
  scene().leave(front, (top + a.offsetTop + a.offsetHeight + 6) / h, (top + b.offsetTop + 4) / h, spots);
}
export function choose(i, moving) {
  clearTimeout(timer);
  choice = i;
  if (view().pick) picked = view().pick(i, picked);
  tell(moving);
}
export const chooseNext = () => choose((choice + 1) % view().options.length);
export function pickPart(i) {
  clearTimeout(timer);
  if (i === picked) return;
  picked = i;
  tell();
}
export const partName = (i) => view().name(i);

// the page of project i
export function face(i) {
  clearTimeout(timer);
  front = i;
  page();
  picked = -1;
  choose(0, true);
  const { later } = view();
  if (later === undefined) return;
  if (calm.matches) choose(later); else timer = setTimeout(() => choose(later), 2300);
}
