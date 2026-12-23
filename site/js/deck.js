// A new deal on every load: the projects behind the first one change places, and so do the stamps on
// About. The last deal is remembered in the browser, so a reload never gives the same one twice running.
import { projects } from "../data/projects.js";
import { stamps } from "../data/experience.js";

const KEY = "deal";

function last() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}
function keep(deal) {
  try { localStorage.setItem(KEY, JSON.stringify(deal)); } catch (err) { /* private window */ }
}

const ids = (list) => list.map((x) => x.id).join();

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
  for (let k = 0; k < 30 && ids(a) === was; k++) a = shuffle(list);
  return a;
}

export function deal() {
  const was = last(), lead = projects.find((p) => p.lead);
  const rest = fresh(projects.filter((p) => p !== lead), was.rest), sheet = fresh(stamps, was.stamps);
  projects.splice(0, projects.length, lead, ...rest);
  stamps.splice(0, stamps.length, ...sheet);
  keep({ rest: ids(rest), stamps: ids(sheet) });
}
