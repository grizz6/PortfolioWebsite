// Without 3D graphics the site is a plain page to scroll: the same words, with the projects in a list.
import { projects } from "../data/projects.js";
import { root } from "./state.js";
import { esc } from "./util.js";
import { copyEmail } from "./copy.js";

export function plain() {
  document.getElementById("w-list").outerHTML = projects.map((p) => `<article>
      <h3>${esc(p.title)}</h3><p>${esc(p.ask)}</p><p><b>${esc(p.figure)}</b> ${esc(p.caption)}</p><p>${esc(p.tags.join(", "))}</p>
      <p>${p.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(" ")}</p>
    </article>`).join("");
  document.getElementById("project").remove();
  document.querySelectorAll("#a-list button").forEach((b) => b.replaceWith(b.textContent));
  document.querySelectorAll("section[hidden]").forEach((s) => { s.hidden = false; });
  document.querySelectorAll("[data-to]").forEach((b) => b.addEventListener("click", () => document.getElementById(b.dataset.to).scrollIntoView()));
  document.getElementById("copy").addEventListener("click", (e) => { e.preventDefault(); copyEmail(); });
  root.classList.remove("js");
}
