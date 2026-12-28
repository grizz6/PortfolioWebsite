// The words on the way from page to page. A copy of the ones you leave comes nearer with the picture of their
// page and fades before the ball is in the middle; the next ones come when the ring has gone past them. Both only
// move and fade, which costs next to nothing.
import { smooth } from "./util.js";

const RISE = 14;           // how many pixels the next ones come up from below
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

// s is where everything is, see stroke() in js/gl/brush.js; w and h are half the screen, whose short side is 1
export function carry(u, s, w, h, copy, next) {
  const m = Math.min(window.innerWidth, window.innerHeight), wide = Math.hypot(w, h);
  copy.style.opacity = (1 - part(0.02, 0.24, u)).toFixed(3);
  copy.style.transformOrigin = `${((w + s.still.x) * m).toFixed(1)}px ${((h - s.still.y) * m).toFixed(1)}px`;
  copy.style.transform = `scale(${s.near.toFixed(4)})`;
  const come = part(0.62 * wide, 1.02 * wide, s.r);
  next.style.opacity = come.toFixed(3);
  next.style.transform = `translate3d(0,${((1 - come) * RISE).toFixed(2)}px,0) scale(${s.settling.toFixed(4)})`;
}
