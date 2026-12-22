// Builds the data-driven parts of the page before anything is measured: the Work blocks,
// one poster per project, and the Experience timeline.
import { projects } from "../data/projects.js";
import { timeline } from "../data/experience.js";
import { WORDS } from "../data/words.js";
import { photos, toolkit } from "../data/about.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lines = (arr) => arr.map(esc).join("<br>");
const list = (items, label, cls = "") => `<ul${cls ? ` class="${cls}"` : ""} aria-label="${esc(label)}">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M4 2h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

// a project poster is left through a dot too: the decimal point of its figure, or, where there is
// none, the counter of a letter
function withPortal(arr) {
  const pick = [".", "o", "%", "0"].find((c) => arr.some((l) => l.includes(c)));
  let done = !pick;
  return arr.map((l) => {
    const k = done ? -1 : l.indexOf(pick);
    if (k < 0) return esc(l);
    done = true;
    const mark = pick === "." ? '<span class="sr-only">.</span><span class="pt"><i class="tg" data-kind="el"></i></span>'
      : `<i class="bl"></i><span class="tg" data-kind="counter">${pick}</span>`;
    return esc(l.slice(0, k)) + mark + esc(l.slice(k + 1));
  }).join("<br>");
}

function block(p, i) {
  const b = p.block;
  return `<article class="blk k-${b.tone} slot-${p.slot}" data-p="${i}" aria-labelledby="bt-${p.id}">
    <h3 class="b-title" id="bt-${p.id}">${esc(p.title)}</h3>
    ${b.caption ? `<p class="b-cap">${esc(b.caption)}</p>` : ""}
    ${b.segs ? '<div class="segs" aria-hidden="true"><i></i><i></i><i class="dot"></i></div>' : ""}
    <div class="b-figbox"><p class="b-fig${b.vertical ? " vert" : ""} fit" data-fit>${lines(b.figure)}</p></div>
    ${list(b.tags, b.tagsLabel, "b-tags")}
    ${b.segs ? "" : '<i class="dot" aria-hidden="true"></i>'}
    <button class="b-open" type="button" aria-label="Open ${esc(p.title)}"></button>
  </article>`;
}

// a round arrow to the project before or after; the row ends at the first and the last
function turn(dir, to) {
  const name = dir < 0 ? "Previous project" : "Next project";
  return `<button type="button" class="turn" data-turn="${dir}" aria-label="${name}${to ? ": " + esc(to.title) : ""}"${to ? "" : " disabled"}><svg viewBox="0 0 16 12" aria-hidden="true"><path d="${dir < 0 ? "M15 6H2M6.5 1.5 2 6l4.5 4.5" : "M1 6h13M9.5 1.5 14 6l-4.5 4.5"}" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>`;
}

function poster(p, i) {
  const q = p.poster;
  const links = q.links && q.links.length
    ? `<div class="links">${q.links.map((l) => `<a class="btn" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ${ARROW}</a>`).join("")}</div>`
    : "";
  return `<article class="st pd f-${q.field}" id="p-${p.id}" data-label="${esc(p.title)}" data-field="${q.field}" aria-labelledby="pt-${p.id}">
    ${q.circle ? `<i class="circle pd-c${q.circleTall ? " wide" : ""}" style="${esc(q.circle)}" aria-hidden="true"></i>` : ""}
    ${q.circleTall ? `<i class="circle pd-c tall" style="${esc(q.circleTall)}" aria-hidden="true"></i>` : ""}
    <div class="grid">
      <div class="t-box fitbox"><h2 class="disp fit" id="pt-${p.id}" data-fit tabindex="-1">${lines(q.titleLines)}</h2></div>
      <div class="f-box fitbox"><p class="disp fit"${q.figureColor ? ` style="color:${esc(q.figureColor)}"` : ""} data-fit>${withPortal(q.figure)}</p></div>
      <div class="txt">
        ${q.segs ? '<div class="segs" aria-hidden="true"><i></i><i></i><i></i></div>' : ""}
        <p class="kick">${esc(q.kicker)}</p>
        ${q.caption ? `<p class="cap">${esc(q.caption)}</p>` : ""}
        ${q.figs ? `<ul class="figs" aria-label="Key figures">${q.figs.map(([v, l]) => `<li><b>${esc(v)}</b>${esc(l)}</li>`).join("")}</ul>` : ""}
        <p class="desc">${esc(q.desc)}</p>
        ${list(q.tags, q.tagsLabel)}
        ${links}
        <div class="nav2">
          <button type="button" data-back>Back to work</button>
          ${turn(-1, projects[i - 1])}<span class="count">${i + 1} of ${projects.length}</span>${turn(1, projects[i + 1])}
        </div>
      </div>
    </div>
  </article>`;
}

// a position on the axis as a percentage, cut (not rounded) to two decimals
const pct = (v) => Math.floor(v * 10000) / 100 + "%";

function buildTimeline(tl) {
  const span = tl.last - tl.first + 1;
  const at = (year) => (year - tl.first) / span;
  let h = '<div class="axis" aria-hidden="true"></div>';
  for (let y = tl.first; y <= tl.last; y++) h += `<span class="yr" style="--a:${pct(at(y))}">${y}</span>`;
  tl.roles.forEach((r) => { h += `<i class="bar" style="--a:${pct(at(r.from))};--w:${pct(at(r.to + 1) - at(r.from))}" aria-hidden="true"></i>`; });
  tl.roles.forEach((r) => {
    h += `<div class="lab" style="--a:${pct(at(r.from))}"><b>${esc(r.title)}</b><span>${esc(r.place)}, ${r.from} to ${r.to}</span>${r.note ? `<small>${esc(r.note)}</small>` : ""}</div>`;
  });
  const m = tl.milestone;
  const mx = pct(at(m.year) + 0.5 / span);
  h += `<i class="ms tg" data-kind="el" style="--a:${mx}" aria-hidden="true"></i>`;
  h += `<div class="lab ms-lab" style="--a:${mx}"><b>${esc(m.title)}</b><span>${esc(m.place)}, ${m.year}</span></div>`;
  return h;
}

// one figure per About slot; the shape underneath shows if the photo is missing or fails to load
function photo(ph, i) {
  const img = ph && ph.file
    ? `<img src="${esc(ph.file)}" alt="${esc(ph.alt || "")}" decoding="async" onerror="this.parentNode.classList.remove('has-photo');this.remove()">`
    : "";
  const cap = ph && ph.caption ? ph.caption : "Photo";
  return `<figure class="ph ph${i + 1}${img ? " has-photo" : ""}"><i aria-hidden="true"></i>${img}<figcaption>${esc(cap)}</figcaption></figure>`;
}

export function build() {
  const grid = document.querySelector("#s-work .grid");
  grid.insertAdjacentHTML("beforeend", projects.map(block).join(""));
  document.querySelector("#s-work .w-note").textContent =
    `${COUNT[projects.length] || projects.length} selected projects. Pick one to open it.`;
  document.getElementById("stage").insertAdjacentHTML("beforeend", projects.map(poster).join(""));
  projects.forEach((p) => { WORDS["p-" + p.id] = p.words; });
  document.querySelector("#s-about .tl").innerHTML = buildTimeline(timeline);
  const about = document.querySelector("#s-about .grid");
  about.querySelector(".a-kit").innerHTML = toolkit.map((k) => `<div><h3>${esc(k.kind)}</h3><p>${k.items.map(esc).join(", ")}</p></div>`).join("");
  about.insertAdjacentHTML("beforeend", [0, 1, 2, 3].map((i) => photo(photos[i], i)).join(""));
}
