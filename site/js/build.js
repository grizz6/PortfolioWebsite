// Builds the data-driven parts of the page before anything is measured: the Work blocks,
// one poster per project, and the stamps on About.
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";
import { WORDS } from "../data/words.js";
import { deal } from "./deck.js";
import { VIEWS } from "./views.js";
import { esc, list } from "./views/parts.js";

const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M4 2h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

// two of the five blocks are light, whichever projects land in them
const LIGHT = ["top", "mid"];

function block(p, i) {
  const b = p.block, big = p.slot === "lead";
  const caption = (big && b.long) || b.caption;
  const segs = b.segs && p.slot === "mid";       // only this block has room for the three circles
  return `<article class="blk k-${LIGHT.includes(p.slot) ? "white" : "black"} slot-${p.slot}" data-p="${i}" aria-labelledby="bt-${p.id}">
    <h3 class="b-title" id="bt-${p.id}">${esc(p.title)}</h3>
    <p class="sr-only">${esc(p.ask)}</p>
    ${caption ? `<p class="b-cap">${esc(caption)}</p>` : ""}
    ${segs ? '<div class="segs" aria-hidden="true"><i></i><i></i><i class="dot"></i></div>' : ""}
    <div class="b-figbox"><p class="b-fig${p.slot === "tall" ? " vert" : ""} fit" data-fit>${b.figure.map(esc).join(" <br>")}</p></div>
    ${list(big ? b.tags : b.tags.slice(0, 3), b.tagsLabel, "b-tags")}
    <i class="dot" aria-hidden="true"></i>
    <button class="b-open" type="button" aria-label="Open ${esc(p.title)}"></button>
  </article>`;
}

// a round arrow to the project before or after; the row ends at the first and the last
function turn(dir, to) {
  const name = dir < 0 ? "Previous project" : "Next project";
  return `<button type="button" class="turn" data-turn="${dir}" aria-label="${name}${to ? ": " + esc(to.title) : ""}"${to ? "" : " disabled"}><svg viewBox="0 0 16 12" aria-hidden="true"><path d="${dir < 0 ? "M15 6H2M6.5 1.5 2 6l4.5 4.5" : "M1 6h13M9.5 1.5 14 6l-4.5 4.5"}" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>`;
}

// a project's page: its own picture to play with (js/views), then a row with where to see the real
// thing, what it was made with, and the way to the other projects
function poster(p, i) {
  const q = p.poster;
  return `<article class="st pd f-${q.field}" id="p-${p.id}" data-label="${esc(p.title)}" data-field="${q.field === "sage" ? "white" : q.field}" aria-labelledby="pt-${p.id}">
    <div class="pg">
      <div class="v v-${q.view}">${VIEWS[q.view].html(p)}</div>
      <div class="p-foot">
        ${q.links.length ? `<div class="go">${q.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener"><span>${esc(l.label)}</span>${ARROW}</a>`).join("")}</div>` : ""}
        ${list(q.tags, q.tagsLabel, "p-tags")}
        <div class="nav2">
          <button type="button" data-back>Back to work</button>
          ${turn(-1, projects[i - 1])}<span class="count">${i + 1} of ${projects.length}</span>${turn(1, projects[i + 1])}
        </div>
      </div>
    </div>
  </article>`;
}

// a stamp on About: a perforated frame, its piece of the colour skyline, and the words on top
const stamp = (s) => `<li class="stamp at-${esc(s.spot)}">
    <div class="win" aria-hidden="true"><img src="photos/skyline-color.webp" width="2266" height="902" alt="" decoding="async"></div>
    <svg class="paper" preserveAspectRatio="none" aria-hidden="true"><path fill-rule="evenodd"/></svg>
    <h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
  </li>`;

export function build() {
  deal();
  const grid = document.querySelector("#s-work .grid");
  grid.insertAdjacentHTML("beforeend", projects.map(block).join(""));
  document.getElementById("stage").insertAdjacentHTML("beforeend", projects.map(poster).join(""));
  projects.forEach((p) => { WORDS["p-" + p.id] = p.words; });
  document.querySelector("#s-about .stamps").innerHTML = stamps.map(stamp).join("");
}
