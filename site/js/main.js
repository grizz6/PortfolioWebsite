// Boot: deal the projects and the stamps, wait for the type, then open the page the address asks for.
import { root } from "./state.js";
import { deal } from "./deck.js";
import { initStage, warm } from "./stage.js";
import { initDetail } from "./detail.js";
import { start } from "./pages.js";
import { rehearse } from "./flight.js";
import { bindInput } from "./input.js";
import { plain } from "./plain.js";
import { esc } from "./util.js";
import { stamps } from "../data/experience.js";

const type = (weight) => document.fonts.load(`${weight} 40px "Inter Tight"`, "Risk 10-K");

async function boot() {
  deal();
  document.getElementById("a-list").innerHTML = stamps.map((s, i) => `<li>
      <h3><button type="button" data-stamp="${i}">${esc(s.lines.join(" "))}</button></h3><p class="when">${esc(s.when)}</p>
      <ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>${s.tools ? `<p class="with">${esc(s.tools)}</p>` : ""}
    </li>`).join("");
  if (!initStage()) { plain(); window.__ready = true; return; }
  initDetail();
  /* the scenes print words on paper, so the type has to be there first; it is optional all the same */
  await Promise.race([Promise.all([type(400), type(800), type(900)]).catch(() => {}), new Promise((ok) => setTimeout(ok, 3500))]);
  await start();
  bindInput();
  root.classList.add("ready");
  window.__ready = true;
  setTimeout(() => warm(rehearse), 1800);       // when the first page has come up
}
boot();
