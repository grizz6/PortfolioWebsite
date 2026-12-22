// A new deal on every load. The pages between the name and Contact change places, and so do the
// projects and the blocks they fill on Work, and the stamps on About. The last deal is remembered
// in the browser, so a reload never gives the same one twice running.
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";

const SLOTS = ["lead", "top", "tall", "mid", "corner"];   // the blocks on Work, in reading order
const SPOTS = ["bridge", "dome", "library", "arch"];     // the pictures on About, see css/stations.css
const KEY = "deal";

function last() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}
function keep(deal) {
  try { localStorage.setItem(KEY, JSON.stringify(deal)); } catch (err) { /* private window */ }
}

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// a shuffle that comes out different from the one before
function fresh(list, was) {
  let a = shuffle(list);
  for (let k = 0; k < 30 && a.map((x) => x.id).join() === was; k++) a = shuffle(list);
  return a;
}

export function deal() {
  const was = last(), ids = (list) => list.map((x) => x.id).join();

  const posters = Array.from(document.querySelectorAll("#stage > .st"));
  const contact = posters[posters.length - 1];
  const pages = fresh(posters.slice(1, -1), was.pages);
  pages.forEach((p) => contact.before(p));

  // the large block goes to one of the projects marked `lead`
  const lead = fresh(projects.filter((p) => p.lead), was.leads);
  const rest = fresh(projects.filter((p) => p !== lead[0]), was.rest);
  projects.splice(0, projects.length, lead[0], ...rest);
  projects.forEach((p, i) => { p.slot = SLOTS[i]; });

  const sheet = fresh(stamps, was.stamps);
  stamps.splice(0, stamps.length, ...sheet);
  stamps.forEach((s, i) => { s.spot = SPOTS[i]; });

  keep({ pages: ids(pages), leads: ids(lead), rest: ids(rest), stamps: ids(sheet) });
}
