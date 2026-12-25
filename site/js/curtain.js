// The curtain between two pages. A sheet of cloth with a bowed edge rises over the page you leave, bears the name
// of the next one, and goes on up to show it. The cloth only ever moves and stretches, which the browser does
// apart from the scripts and the 3D scene, so it runs smoothly while the next page is put up behind it. Going
// back, everything runs the other way up.
import { root } from "./state.js";

const RISE = 570, LIFT = 700;                          // how long the cloth takes to cover the page, and to leave it, in ms
const RISING = "cubic-bezier(.62,.02,.3,1)", LIFTING = "cubic-bezier(.66,0,.16,1)";
const SLIDE = 24, DIM = 0.35;                          // how far the pages move behind it, in hundredths of the screen, and how dark they get
const MORE = 106, COVERED = 0.97;                      // the cloth is a little higher than the screen, in hundredths of it, so it hides the page before it comes to rest
const NAME = 500, GLIDE = [14.5, -45.5], LONG = 2400;  // how far the name comes, in hundredths of its box; and it glides on slowly all the while, so that it never stands still
const HURRY = 2.2, BEND = 1.16;                        // how much faster it goes when you are in a hurry, and how much of that a frame may add
const PASS = { low: [0.02, 0.08], top: [0.86, 0.965] }; // how far the edge is when it passes the cue, and the menu, on the way up and away

const stage = document.getElementById("stage"), main = document.querySelector("main"), el = document.createElement("div");
el.id = "curtain";
el.setAttribute("aria-hidden", "true");
// the shade is blurred by the picture itself: Safari does not blur a part of one for the style sheet
const bow = (name, top, d) => `<svg class="${name}" viewBox="0 ${top} 100 118" preserveAspectRatio="none"><filter id="soft-${name}" x="-0.2" y="-0.2" width="1.4" height="1.4" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="6"/></filter><path class="shade" filter="url(#soft-${name})" d="${d}"/><path d="${d}"/></svg>`;
el.innerHTML = `<div class="dusk"></div><div class="cloth"><div class="sheet">${bow("crest", -18, "M0 100Q50-100 100 100Z")}${bow("hem", 0, "M0 0H100V100Q50-100 0 100Z")}<div class="body"></div></div></div><div class="name"><p></p></div>`;
main.after(el);
const [dusk, cloth, crest, hem, name, word] = [".dusk", ".cloth", ".crest", ".hem", ".name", "p"].map((q) => el.querySelector(q));

// the bow of an edge: flat, round, flat
const BOW = Array.from({ length: 17 }, (_, i) => ({ transform: `scaleY(${Math.sin(Math.PI * i / 16).toFixed(4)})` }));
const move = (from, to) => [{ transform: `translate3d(0,${from}%,0)` }, { transform: `translate3d(0,${to}%,0)` }];
const fade = (from, to) => [{ opacity: from }, { opacity: to }];

let pace = 0, goal = 1, full = false, page = [], sheet = [];
export const drawn = () => pace > 0;
export const covers = () => full;                      // nothing of the page can be seen
export const hurry = () => { goal = HURRY; };
const start = (list, duration, easing) => list.map(([e, frames]) => {
  const a = e.animate(frames, { duration, easing, fill: "both" });
  a.playbackRate = pace;
  return a;
});
const stop = (list) => list.forEach((a) => a.cancel());
const frame = () => new Promise((ok) => requestAnimationFrame(ok));

// Follows one of the edges to its end, or `until` it is that far. The menu and the cue are pale while they lie on the cloth.
async function follow(edge, dir, on, until = 1) {
  const [low, top] = [PASS.low, PASS.top].map((v) => v[on ? 0 : 1]);
  for (;;) {
    if (pace < goal) {                                 // a hurry sets in over a few frames
      pace = Math.min(goal, pace * BEND);
      page.concat(sheet).forEach((a) => a.updatePlaybackRate(pace));
    }
    const p = edge.effect.getComputedTiming().progress ?? 1;
    root.classList.toggle("cloth-low", (p > (dir > 0 ? low : top)) === on);
    root.classList.toggle("cloth-top", (p > (dir > 0 ? top : low)) === on);
    if (edge.playState === "finished" || p > until) return;
    await frame();
  }
}

// Lays the cloth over the page once in a quiet moment, too faint to be seen and small enough to have both its edges
// on the screen: the graphics card needs a while for the first one.
export async function rehearse() {
  el.classList.add("faint");
  for (let i = 0; i < 4; i++) await frame();
  el.classList.remove("faint");
}

// `dir` is 1 for a push forward and -1 for one back, `cloth` is a class of css/curtain.css, and `swap` puts up the
// next page while the cloth hides it
export async function drawCurtain({ dir, text, cloth: colour, swap }) {
  pace = goal = 1;
  root.classList.add("flying");
  el.className = `${colour} ${dir < 0 ? "back" : ""}`;
  word.textContent = text;
  word.style.setProperty("--n", Math.max(7, text.length));

  sheet = start([[cloth, move(MORE * dir, 0)], [crest, BOW], [name, move(NAME * dir, 0)], [dusk, fade(0, DIM)]], RISE, RISING);
  page = start([[stage, move(0, -SLIDE * dir)], [main, move(0, -SLIDE * dir)]], RISE, RISING);
  const glide = word.animate(move(GLIDE[0] * dir, GLIDE[1] * dir), { duration: LONG, fill: "both" });
  await follow(sheet[0], dir, true, COVERED);

  stop(page);                                          // the next page is measured where it belongs, while the name still settles
  page = [];
  full = true;
  await swap();
  await frame();                                       // and has been drawn once before it is shown
  await frame();
  await follow(sheet[0], dir, true);

  full = false;
  stop(sheet);
  sheet = start([[cloth, move(0, -100 * dir)], [hem, BOW], [name, move(0, -NAME * dir)], [dusk, fade(DIM, 0)]], LIFT, LIFTING);
  page = start([[stage, move(SLIDE * dir, 0)], [main, move(SLIDE * dir, 0)]], LIFT, LIFTING);
  await follow(sheet[0], dir, false);

  stop(page.concat(sheet, glide));
  page = sheet = [];
  root.classList.remove("flying", "cloth-low", "cloth-top");
  pace = 0;
}
