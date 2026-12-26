// Shared state: how the visitor's browser is set up, and where the pointer is.
export const root = document.documentElement;
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
// a screen you touch rather than point at: the wording says swipe instead of scroll
export const touchUI = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

export const SETTLED = 12;     // seconds into a scene when everything has arrived

// The pointer. tx, ty is where it is, from -1 to 1 with up as positive; x, y follow it softly. `on` runs
// from 0 to 1 while a mouse is over the page, and wx, wy is the point it touches on the plane z = 0.
export const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, over: 0, wx: 99, wy: 99 };
