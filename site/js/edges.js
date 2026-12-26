// The strips above and below the page. Safari on an iPhone does not draw the stage behind its bars: it
// fills them with plain colours, the upper one with the background of the page and the lower one with that
// of #low, a bar at the bottom edge that shows nothing itself. So both take the colour the stage has there.
import { root } from "./state.js";

const bar = document.querySelector('meta[name="theme-color"]');     // for the browsers that ask for it here
let low = document.getElementById("low"), now = "";

export function edges([top, bottom = top]) {
  if (now === top + bottom) return;
  now = top + bottom;
  root.style.backgroundColor = bar.content = top;
  const next = low.cloneNode();            // Safari looks at it again only when it is a new one
  next.style.backgroundColor = bottom;
  low.replaceWith(next);
  low = next;
}
