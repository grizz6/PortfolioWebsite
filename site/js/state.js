// Shared state: the viewport, the motion and what is on screen. Modules read and write these objects.
export const root = document.documentElement;
export const rmq = window.matchMedia("(prefers-reduced-motion: reduce)");
// a screen you touch rather than point at: the wording says tap and swipe instead of click and scroll
export const touchUI = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

// viewport size, diagonal, shorter side and centre
export const vp = { W: 0, H: 0, D: 0, MIN: 0, C: [0, 0] };

// zC is the continuous position along the stops, zT where it is heading
export const st = {
  reduce: rmq.matches,
  zC: 0, zV: 0, zT: 0, tween: null, gesture: false,
  proj: null, hoverIdx: -1,
  peek: 0, peekKey: "",
  time: 0, drift: 0,
  lastLive: null, lastStop: -1,
  clock: performance.now(), running: true, ready: false
};

// the portal of each main poster, measured on layout
export const P = [];
