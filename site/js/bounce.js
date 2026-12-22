// The dot of the i bounces for as long as you stay on the name. It lands on the stem, gives a
// little, and sends out its ring, so the ring and the bounce always keep the same beat. A flight
// starts from wherever the dot is at that moment, and holds it there until you are back.
import { clamp, sstep } from "./util.js";
import { st, P } from "./state.js";

const BEAT = 1.5;      // seconds from one landing to the next
const TOUCH = 0.13;    // the part of a beat spent on the stem
const GIVE = 0.13;     // how much the dot flattens there

let poster, dot, btn;
let gap = 0, hop = 0;            // from rest down to the stem, and from the stem up to the top
let beat = 0, pace = 0, rings = false;
let dy = 0, sx = 1, sy = 1;      // where the dot is now, measured from its place in the type

export function initBounce() {
  poster = document.getElementById("s-hero");
  dot = poster.querySelector(".tittle");
  btn = poster.querySelector(".portal");
}

// before measuring, the dot goes back to its place in the type
export function restDot() { dot.style.transform = "none"; }

// how far it can fall, and how high it can go without touching the words above
export function measureBounce() {
  const d = dot.getBoundingClientRect(), fs = parseFloat(getComputedStyle(dot).fontSize);
  gap = fs * 0.046;
  let room = 1e4;
  const range = document.createRange();
  poster.querySelectorAll(".hero-intro > p").forEach((p) => {
    range.selectNodeContents(p);
    for (const r of range.getClientRects()) if (r.right > d.left - 6 && r.left < d.right + 6) room = Math.min(room, d.top - r.bottom - 8);
  });
  hop = gap + clamp(room, d.height * 0.3, d.height * 0.9);
  if (!beat) beat = TOUCH + (1 - TOUCH) * (1 - Math.sqrt(1 - gap / hop)) / 2;   // starts from its place, going up
  btn.style.setProperty("--reach", hop.toFixed(1) + "px");
  btn.style.setProperty("--land", gap.toFixed(1) + "px");
  place();
}

function place() {
  if (st.reduce) { dy = 0; sx = sy = 1; } else {
    if (beat < TOUCH) {
      const g = Math.sin(Math.PI * beat / TOUCH) * GIVE;
      dy = gap; sy = 1 - g; sx = 1 + g * 0.7;
    } else {
      const s = (beat - TOUCH) / (1 - TOUCH);
      dy = gap - hop * 4 * s * (1 - s); sx = sy = 1;
    }
  }
  dot.style.transform = "translateY(" + dy.toFixed(2) + "px) scale(" + sx.toFixed(4) + "," + sy.toFixed(4) + ")";
  btn.style.setProperty("--hop", dy.toFixed(2) + "px");
}

export function tickBounce(dt) {
  if (st.at !== poster || st.leg) {
    if (pace) { pace = 0; rings = false; btn.style.setProperty("--ring", 1); }
    return;
  }
  if (st.reduce) { if (dy) place(); return; }
  pace = Math.min(1, pace + dt * 2);               // picks up gently after a flight
  beat += dt / BEAT * sstep(0, 1, pace);
  if (beat >= 1) { beat -= 1; rings = true; }
  place();
  if (rings) btn.style.setProperty("--ring", (1 - Math.pow(1 - beat, 3)).toFixed(4));
}

// a poster's portal as it is right now
export function portalNow(id) {
  const p = P[id];
  if (id !== "s-hero") return p;
  return { x: p.x, y: p.y + dy + p.r * (1 - sy), r: p.r, sx, sy };
}
