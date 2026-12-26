// What lies behind the bars of Safari on an iPhone. The upper one is above the page, where nothing can be drawn:
// it gets the plain colour the stage has at its top. The lower one shows the page itself, if that goes on below
// the window and nothing `fixed` ends there. So the stage is taller than the window by the foot().
import { root } from "./state.js";

const bar = document.querySelector('meta[name="theme-color"]');     // for the browsers that ask for it here
const phone = CSS.supports("-webkit-touch-callout", "none") && Math.min(screen.width, screen.height) < 500;
const MOST = 200;
let now = "", deep = 0;

export function edges(top) {
  if (now === top) return;
  now = top;
  root.style.backgroundColor = bar.content = top;
}

export const foot = () => deep;
// How tall the lower bar is, Safari does not say. What the window leaves of the screen is never less.
export function dig() {
  const sides = [screen.width, screen.height], w = window.innerWidth, h = window.innerHeight;
  deep = phone ? Math.min(MOST, Math.max(0, (w < h ? Math.max(...sides) : Math.min(...sides)) - h)) : 0;
  root.classList.toggle("deep", phone);
  root.style.setProperty("--foot", deep + "px");
}

// nothing on this page scrolls, but the browser may do it on its own, to show what has the focus
if (phone) window.addEventListener("scroll", () => { if (window.scrollY && (!window.visualViewport || window.visualViewport.scale < 1.02)) window.scrollTo(0, 0); }, { passive: true });
