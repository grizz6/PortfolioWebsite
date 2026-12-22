// Shared state: the viewport, the motion and what is on screen. Modules read and write these objects.
export const root = document.documentElement;
export const rmq = window.matchMedia("(prefers-reduced-motion: reduce)");
// a screen you touch rather than point at: the wording says tap and swipe instead of click and scroll
export const touchUI = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

// viewport size, diagonal and centre
export const vp = { W: 0, H: 0, D: 0, C: [0, 0] };

export const st = {
  reduce: rmq.matches,
  at: null,        // the poster you are on, or left last
  leg: null,       // the flight under way: { a, b, pa, key, u, v, acc, to, tw, open, ... }, see motion.js
  base: 0,         // whole flights travelled, so the tunnel keeps its place between them
  peek: { key: "", k: 0 },  // the live view inside a portal at rest: which one, and how far open
  hoverIdx: -1,    // the work block under the pointer
  drift: 0,
  lastLive: null,
  clock: 0, running: true, ready: false
};

// the portal of each poster, by poster id, measured on layout
export const P = {};
