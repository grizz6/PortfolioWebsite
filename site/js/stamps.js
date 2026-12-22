// The stamps on About. Each one is a window cut in the engraved skyline: when you arrive, the
// colour comes in, and it stays in until the poster has left the screen.
import { st } from "./state.js";

const BITE = 0.33;   // radius of a perforation, in steps between two of them

let poster;

export function initStamps() {
  poster = document.getElementById("s-about");
}

// The paper frame is drawn as one shape rather than masked, so the browser can zoom into it
// without redrawing a mask on every frame. Each side holds a whole number of perforations.
export function cutStamps() {
  poster.querySelectorAll(".stamp").forEach((stamp) => {
    const p = parseFloat(getComputedStyle(stamp).getPropertyValue("--p"));
    const nx = Math.round(stamp.offsetWidth / p), ny = Math.round(stamp.offsetHeight / p);
    const r = BITE, f = (v) => +v.toFixed(3);
    const side = (n, dx, dy) => {
      let d = "";
      for (let i = 0; i < n; i++) {
        const last = i === n - 1, len = 1 - 2 * r;
        d += `l${f(dx * len)} ${f(dy * len)}`;
        // round the corner on the last one, otherwise a half circle into the paper
        d += last ? `a${r} ${r} 0 0 0 ${f((dx - dy) * r)} ${f((dy + dx) * r)}` : `a${r} ${r} 0 0 0 ${f(dx * 2 * r)} ${f(dy * 2 * r)}`;
      }
      return d;
    };
    const edge = `M${r} 0${side(nx, 1, 0)}${side(ny, 0, 1)}${side(nx, -1, 0)}${side(ny, 0, -1)}z`;
    const svg = stamp.querySelector(".paper");
    svg.setAttribute("viewBox", `0 0 ${nx} ${ny}`);
    svg.firstElementChild.setAttribute("d", edge + `M1 1v${ny - 2}h${nx - 2}v${2 - ny}z`);
  });
}

export function tickStamps() {
  if (st.at === poster && !st.leg) poster.classList.add("in");
  else if (!poster.classList.contains("on")) poster.classList.remove("in");
}
