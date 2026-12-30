// Small helpers shared by the scenes and the pages, most of them maths.
import { calm } from "./state.js";

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
// the same, but it sets off and comes to rest even more softly
export const glide = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
export const mod = (i, n) => ((i % n) + n) % n;
// how much of the way to go in this frame, the same at any frame rate
export const ease = (dt, speed, still) => (still ? 1 : 1 - Math.exp(-dt * speed));
// o[k] goes to `to` like something with a weight: it sets off softly, comes to rest softly and never swings past it.
// o[v] keeps its speed; `quick` is how soon it is there, about 5 / quick seconds
export function follow(o, k, v, to, dt, quick) {
  const off = o[k] - to, j = ((o[v] || 0) + quick * off) * dt, e = Math.exp(-quick * dt);
  o[k] = to + (off + j) * e;
  o[v] = ((o[v] || 0) - quick * j) * e;
}
// from 0 to 1, a little past it, and back
export const pop = (t) => { t = clamp(t) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
// the shortest way round from one angle to another
export const around = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
// a number from 0 to 1 that looks random and is the same every time
export const hash = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const num = (n) => n.toLocaleString("en-US");
export const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");

// new words come up softly in the place of the old ones
export const freshen = (e, far = 5) => { if (!calm.matches && e.animate) e.animate([{ opacity: 0, transform: `translateY(${far}px)` }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }); };

// a job that comes in pieces, a generator, from start to end
export const whole = (job) => { let r; do r = job.next(); while (!r.done); return r.value; };
