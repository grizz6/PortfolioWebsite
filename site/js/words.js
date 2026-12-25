// A copy of the words of the page you leave. It moves with the picture of that page (js/gl/brush.js) and
// goes where the ring goes over it, while the words of the next page show inside the ring.
import { clamp, smooth } from "./util.js";

const part = (a, b, u) => smooth(clamp((u - a) / (b - a)));

export function copyOf(main) {
  const seen = "section:not([hidden]) *", e = main.cloneNode(true), to = e.querySelectorAll(seen);
  /* the colours of a page belong to the root, which is about to change */
  main.querySelectorAll(seen).forEach((n, i) => { const c = getComputedStyle(n); to[i].style.color = c.color; to[i].style.backgroundColor = c.backgroundColor; });
  e.classList.add("leaving");
  e.setAttribute("aria-hidden", "true");
  e.inert = true;
  return e;
}

// s is where the ring and the page are, see stroke() in js/gl/brush.js
export function follow(u, s, copy, next) {
  const w = window.innerWidth, h = window.innerHeight, m = Math.min(w, h), px = (v) => (v * m).toFixed(1) + "px";
  const X = w / 2 / m, Y = h / 2 / m;
  copy.style.transform = `translate(${px(X + s.pageX - (X + s.gateX) * s.near)},${px(Y - s.pageY - (Y - s.gateY) * s.near)}) scale(${s.near.toFixed(4)})`;
  const x = X + s.gateX + (s.x - s.pageX) / s.near, y = Y - s.gateY - (s.y - s.pageY) / s.near, r = s.r / s.near;
  copy.style.webkitMaskImage = copy.style.maskImage = `radial-gradient(circle at ${px(x)} ${px(y)},rgb(0 0 0 / ${(1 - part(0.04, 0.24, u)).toFixed(3)}) ${px(r * 1.04)},#000 ${px(r * 1.05)})`;
  next.style.opacity = part(0.42, 0.6, u).toFixed(3);
  next.style.clipPath = `circle(${px(s.r * 0.93)} at ${px(X + s.x)} ${px(Y - s.y)})`;
}
