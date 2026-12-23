// The words of Work: the list of projects beside the table, and the page of the one that is open.
import { projects } from "../data/projects.js";
import { calm } from "./state.js";
import { build, current, redraw } from "./stage.js";
import { VIEWS } from "./views.js";
import { esc } from "./util.js";

const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M4 2h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const $ = (id) => document.getElementById(id);
const el = { list: $("w-list"), now: $("w-now"), open: $("w-open"), text: $("p-text"), play: $("p-play"), out: $("p-out"), foot: $("p-foot"), count: $("p-count"), before: $("p-before"), after: $("p-after") };

export const LAST = projects.length - 1;
export const table = { front: 0, open: false };   // the project in front, and whether its page is open

let choice = 0, picked = -1, timer = 0;
const view = () => VIEWS[projects[table.front].view];
const scene = () => (current() && current().pick ? current() : null);

export function initTable() {
  window.addEventListener("resize", measure);
  el.list.innerHTML = projects.map((p, i) => `<li><button type="button" data-i="${i}">${esc(p.lines.join(" "))}</button></li>`).join("");
}

function shelf() {
  const p = projects[table.front];
  el.list.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-current", String(i === table.front)));
  el.now.innerHTML = `<p class="ask">${esc(p.ask)}</p><p class="fig">${esc(p.figure)}</p><p>${esc(p.caption)}</p>`;
  el.open.setAttribute("aria-label", "Open " + p.title);
}

function page() {
  const p = projects[table.front], v = view();
  el.text.innerHTML = `<h2 tabindex="-1">${p.lines.map(esc).join(" <br>")}</h2><p class="ask">${esc(p.ask)}</p><p class="fig">${esc(p.figure)} <span>${esc(p.caption)}</span></p>`;
  el.play.setAttribute("aria-label", v.label);
  el.play.innerHTML = v.options.map((o, i) => `<button type="button" data-choice="${i}">${o.colour ? `<i style="background:${o.colour}"></i>` : ""}${esc(o.name)}</button>`).join("");
  el.foot.innerHTML = p.links.map((l) => `<a class="btn" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ${ARROW}</a>`).join("")
    + `<p class="say">${esc(p.say)}</p><p class="tags">${esc(p.tags.join(", "))}</p>`;
  el.count.textContent = `${table.front + 1} of ${projects.length}`;
  [[el.before, -1, "Previous project"], [el.after, 1, "Next project"]].forEach(([b, d, label]) => {
    const to = projects[table.front + d];
    b.disabled = !to;
    b.setAttribute("aria-label", to ? `${label}: ${to.title}` : label);
  });
}

// what the object shows, and what is said about it
function tell() {
  el.play.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === choice)));
  el.out.innerHTML = view().out(choice, picked);
  if (scene()) scene().show(choice, picked);
  measure();
  redraw();
}
// tell the scene how much of the screen the words leave free
export function measure() {
  const a = el.out.getBoundingClientRect(), b = el.foot.getBoundingClientRect(), h = window.innerHeight;
  if (scene() && a.height && b.height) scene().leave((a.bottom + 6) / h, (b.top + 4) / h);
}
export function choose(i) {
  clearTimeout(timer);
  choice = i;
  if (view().pick) picked = view().pick(i, picked);
  tell();
}
export const chooseNext = () => choose((choice + 1) % view().options.length);
export function pickPart(i) {
  clearTimeout(timer);
  if (i === picked) return;
  picked = i;
  tell();
}
export const partName = (i) => view().name(i);

// bring project i to the front, with its page open or shut
export function face(i, open) {
  clearTimeout(timer);
  table.front = i;
  table.open = open;
  if (scene()) scene().pick(i, open);
  shelf();
  if (open) {
    const v = view();
    page();
    picked = -1;
    choose(0);
    if (v.later !== undefined) {
      if (calm.matches) choose(v.later); else timer = setTimeout(() => choose(v.later), 1700);
    }
  } else if (scene()) scene().show();
  redraw();
}
// the scene is built after the words, so it is told where they are
export async function buildTable() {
  const s = await build("work");
  s.pick(table.front, table.open);
  if (table.open) s.show(choice, picked); else s.show();
}
