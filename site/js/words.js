// The words on the way from page to page: a copy of the ones you leave comes nearer with the picture of their
// page (js/gl/brush.js) and fades before it can slide under the menu; those of the next page show inside the ring.
import { smooth } from "./util.js";

const part = (a, b, u) => smooth((u - a) / (b - a));

export function copyOf(main) {
  const seen = "section:not([hidden]) *", e = main.cloneNode(true), to = e.querySelectorAll(seen);
  /* the colours of a page belong to the root, which is about to change */
  main.querySelectorAll(seen).forEach((n, i) => { const c = getComputedStyle(n); to[i].style.color = c.color; to[i].style.backgroundColor = c.backgroundColor; });
  e.classList.add("leaving");
  e.setAttribute("aria-hidden", "true");
  e.inert = true;
  return e;
}

// s is where the ring and the page are, see stroke() in js/gl/brush.js. The copy only moves and fades, which costs
// a phone next to nothing; cutting a round hole in it for the ring would have it painted again in every frame.
export function follow(u, s, copy, next) {
  const w = window.innerWidth, h = window.innerHeight, m = Math.min(w, h), px = (v) => (v * m).toFixed(1) + "px";
  copy.style.opacity = (1 - part(0.05, 0.3, u)).toFixed(3);
  copy.style.transformOrigin = `${px(w / 2 / m + s.stillX)} ${px(h / 2 / m - s.stillY)}`;
  copy.style.transform = `scale(${s.near.toFixed(4)})`;
  next.style.opacity = part(0.4, 0.58, u).toFixed(3);
  next.style.clipPath = u > 0.4 ? `circle(${px(s.r * 0.93)} at ${px(w / 2 / m + s.x)} ${px(h / 2 / m - s.y)})` : "";
}
