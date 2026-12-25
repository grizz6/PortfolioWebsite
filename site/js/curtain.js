// The curtain between two pages. A sheet of cloth with a bowed edge rises over the page you leave, bears the name
// of the next one, and goes on up to show it. The cloth only ever moves and stretches, which the browser does
// apart from the scripts and the 3D scene, so it runs smoothly while the next page is put up behind it. Going
// back, everything runs the other way up.
import { root } from "./state.js";

const RISE = 540, LIFT = 700;                          // how long the cloth takes to cover the page, and to leave it, in ms
const RISING = "cubic-bezier(.62,.02,.3,1)", LIFTING = "cubic-bezier(.66,0,.16,1)";
const SLIDE = 24, DIM = 0.35;                          // how far the pages move behind it, in hundredths of the screen, and how dark they get
const HURRY = 2.2;                                     // how much faster it goes when you are in a hurry
const PASS = { low: 0.05, top: 0.94 };                 // how far the edge is when it passes the cue, and the menu

const stage = document.getElementById("stage"), main = document.querySelector("main"), el = document.createElement("div");
el.id = "curtain";
el.setAttribute("aria-hidden", "true");
const bow = (name, d) => `<svg class="${name}" viewBox="0 0 100 100" preserveAspectRatio="none"><path class="shade" d="${d}"/><path d="${d}"/></svg>`;
el.innerHTML = `<div class="dusk"></div><div class="cloth"><div class="sheet">${bow("crest", "M0 100Q50-100 100 100Z")}${bow("hem", "M0 0H100V100Q50-100 0 100Z")}<div class="body"></div></div><p></p></div>`;
main.after(el);
const [dusk, cloth, crest, hem, name] = [".dusk", ".cloth", ".crest", ".hem", "p"].map((q) => el.querySelector(q));

// the bow of an edge: flat, round, flat
const BOW = Array.from({ length: 17 }, (_, i) => ({ transform: `scaleY(${Math.sin(Math.PI * i / 16).toFixed(4)})` }));
const move = (from, to) => [{ transform: `translate3d(0,${from}%,0)` }, { transform: `translate3d(0,${to}%,0)` }];
const fade = (from, to) => [{ opacity: from }, { opacity: to }];

let pace = 0, page = [], sheet = [];
export const drawn = () => pace > 0;
export function hurry() {
  if (!pace) return;
  pace = HURRY;
  page.concat(sheet).forEach((a) => a.updatePlaybackRate(pace));
}
const start = (list, duration, easing) => list.map(([e, frames]) => {
  const a = e.animate(frames, { duration, easing, fill: "both" });
  a.playbackRate = pace;
  return a;
});
const stop = (list) => list.forEach((a) => a.cancel());
const frame = () => new Promise((ok) => requestAnimationFrame(ok));

// Follows one of the edges to its end. `mark` is told when it passes the menu and the cue; they are pale on the cloth.
async function follow(edge, dir, on) {
  for (;;) {
    const p = edge.effect.getComputedTiming().progress ?? 1;
    root.classList.toggle("cloth-low", (p > (dir > 0 ? PASS.low : PASS.top)) === on);
    root.classList.toggle("cloth-top", (p > (dir > 0 ? PASS.top : PASS.low)) === on);
    if (edge.playState === "finished") return;
    await frame();
  }
}

// `dir` is 1 for a push forward and -1 for one back, `cloth` is a class of css/curtain.css, and `swap` puts up the
// next page while the cloth hides it
export async function drawCurtain({ dir, text, cloth: colour, swap }) {
  pace = 1;
  root.classList.add("flying");
  el.className = `${colour} ${dir < 0 ? "back" : ""}`;
  name.textContent = text;
  name.style.setProperty("--n", Math.max(7, text.length));

  sheet = start([[cloth, move(100 * dir, 0)], [crest, BOW], [name, move(60 * dir, 0)], [dusk, fade(0, DIM)]], RISE, RISING);
  page = start([[stage, move(0, -SLIDE * dir)], [main, move(0, -SLIDE * dir)]], RISE, RISING);
  await follow(sheet[0], dir, true);

  stop(page);                                          // the next page is measured where it belongs
  page = [];
  await swap();
  await frame();                                       // and has been drawn once before it is shown
  await frame();

  stop(sheet);
  sheet = start([[cloth, move(0, -100 * dir)], [hem, BOW], [name, move(0, -60 * dir)], [dusk, fade(DIM, 0)]], LIFT, LIFTING);
  page = start([[stage, move(SLIDE * dir, 0)], [main, move(SLIDE * dir, 0)]], LIFT, LIFTING);
  await follow(sheet[0], dir, false);

  stop(page.concat(sheet));
  page = sheet = [];
  root.classList.remove("flying", "cloth-low", "cloth-top");
  pace = 0;
}
