// The question beside the Work heading: each project's own, changing with the card under the
// pointer, and moving through them by itself when nobody is choosing.
import { projects } from "../data/projects.js";
import { root, st } from "./state.js";

const EVERY = 3600;

export function initAsk() {
  const box = document.querySelector(".w-ask");
  const cards = Array.from(document.querySelectorAll("#s-work .blk"));
  let now = -1, held = false, last = 0;

  const show = (i) => {
    last = performance.now();
    if (i === now) return;
    now = i;
    box.replaceChildren(...projects[i].ask.split(" ").flatMap((w, k) => {
      const s = document.createElement("span");
      s.textContent = w;
      s.style.animationDelay = k * 45 + "ms";
      return k ? [" ", s] : [s];
    }));
    cards.forEach((c, k) => c.classList.toggle("asked", k === i));
  };

  cards.forEach((c, i) => {
    c.addEventListener("pointerenter", (ev) => { if (ev.pointerType === "mouse") { held = true; show(i); } });
    c.addEventListener("pointerleave", () => { held = false; last = performance.now(); });
    c.addEventListener("focusin", () => { held = true; show(i); });
    c.addEventListener("focusout", () => { held = false; last = performance.now(); });
  });
  show(0);
  setInterval(() => {
    if (held || st.reduce || document.hidden || root.dataset.at !== "work" || performance.now() - last < EVERY) return;
    show((now + 1) % projects.length);
  }, 300);
}
