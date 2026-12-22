// Applies a look from the address, for comparing colors and designs on the real site.
import { palettes } from "../data/looks.js";

export function applyLook(q) {
  const root = document.documentElement;
  const p = palettes[+q.get("look") - 1];
  if (p) {
    const set = { "--red": p.accent, "--paper": p.paper, "--ink": p.ink, "--on": p.on, "--disc": p.disc || p.ink };
    for (const k in set) root.style.setProperty(k, set[k]);
    document.querySelector('meta[name="theme-color"]').content = p.accent;
    if (p.deep) { root.dataset.deep = ""; window.addEventListener("laidout", flip); }
  }
  const d = q.get("design");
  if (d) root.dataset.design = d;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "css/looks.css";
  document.head.append(l);
  return new Promise((ok) => { l.onload = l.onerror = ok; });
}

// a second copy of the name poster's text, in the light color, seen only inside the circle
function flip() {
  const hero = document.getElementById("s-hero");
  const old = hero.querySelector(".flip");
  if (old) old.remove();
  const g = hero.querySelector(".grid").cloneNode(true);
  g.querySelectorAll("[data-fit]").forEach((n) => n.removeAttribute("data-fit"));
  g.querySelectorAll(".sr-only, .tittle").forEach((n) => n.remove());
  const box = document.createElement("div");
  box.className = "flip";
  box.setAttribute("aria-hidden", "true");
  box.append(g);
  hero.querySelector(".grid").after(box);
}
