// One frame of the journey between two posters: poster a zooms through its portal (a complex
// similarity transform with a 10 degree twist and a circle clip), the tunnel fills the gap,
// and poster b arrives out of the centre. Also lays the page out and keeps the chrome in step.
import { clamp, lerp, sstep, mod, cmul, cdiv, setM } from "./util.js";
import { root, vp, st, P, touchUI } from "./state.js";
import { el } from "./dom.js";
import { fitAll } from "./fit.js";
import { portalOf, dotOf } from "./glyph.js";
import { resizeTunnel, showMain, showPeek, hideTunnel } from "./tunnel.js";
import { WORDS } from "../data/words.js";

/* timing of one step between two posters */
const A_END = 0.46, R_END = 0.62, B_START = 0.5, ARRIVE = 22;
const TWIST = 10 * Math.PI / 180;

let words = WORDS["s-work"];
let wordsKey = "";
let portalBtns = [];
let dots = [];

/* each main poster gets a round button over its portal, so the detail can be clicked */
export function makePortals(step) {
  const { S, N, CONTACT } = el;
  portalBtns = S.map((poster, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "portal";
    b.style.setProperty("--ring", poster.dataset.field === "white" ? "#000" : "#fff");
    if (poster.querySelector('.tg[data-kind="el"]')) b.style.setProperty("--rs", "1.45");
    b.setAttribute("aria-label", i === CONTACT ? "Fly through the at sign, back to the name" : "Fly through " + poster.dataset.detail + " to " + S[(i + 1) % N].dataset.label);
    b.addEventListener("click", () => step(1));
    poster.appendChild(b);
    return b;
  });
}

/* stop dots */
export function makeDots(go) {
  dots = el.S.map((poster, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.label = poster.dataset.label;
    b.setAttribute("aria-label", "Go to " + poster.dataset.label);
    b.appendChild(document.createElement("i"));
    b.addEventListener("click", () => go(i));
    el.dotsBox.appendChild(b);
    return b;
  });
}

export function layout() {
  vp.W = window.innerWidth;
  vp.H = window.innerHeight;
  vp.D = Math.hypot(vp.W, vp.H);
  vp.MIN = Math.min(vp.W, vp.H);
  vp.C = [vp.W / 2, vp.H / 2];
  el.ALL.forEach((s) => { s.style.transform = "none"; s.style.clipPath = ""; });
  fitAll();
  el.S.forEach((poster, i) => {
    P[i] = portalOf(poster);
    const b = portalBtns[i];
    const r = Math.max(P[i].r, 10);
    b.style.left = P[i].x.toFixed(1) + "px";
    b.style.top = P[i].y.toFixed(1) + "px";
    b.style.width = b.style.height = (r * 2).toFixed(1) + "px";
  });
  resizeTunnel();
  st.lastLive = null;
}

export function render(a, b, u, pa, dir, dt) {
  const { D, MIN, C } = vp;
  const e1 = clamp(u / A_END, 0, 1);
  const e2 = clamp((u - B_START) / (1 - B_START), 0, 1);
  const rl = sstep(A_END, R_END, u);
  el.ALL.forEach((poster) => {
    const on = (poster === a && (u === 0 || e1 < 1)) || (poster === b && u > 0 && e2 > 0);
    poster.classList.toggle("on", on);
    if (on) poster.style.zIndex = poster === b ? 3 : 1;
  });

  /* which words line the tunnel: the poster you are flying toward */
  const dest = dir >= 0 ? b : a;
  if (dest.id !== wordsKey) { wordsKey = dest.id; words = WORDS[dest.id]; }

  let view = null, clip = "", show = false;
  if (u === 0) {
    a.style.transform = "none";
    a.style.clipPath = "";
    /* at rest, the portal shows a small live view of the tunnel */
    const onWork = a === el.S[el.WORK] && st.hoverIdx >= 0;
    const pp = onWork ? dotOf(st.hoverIdx) : pa;
    const key = a.id + (onWork ? st.hoverIdx : "");
    if (key !== st.peekKey) { st.peekKey = key; st.peek = st.reduce ? 1 : 0; }
    st.peek = Math.min(1, st.peek + dt * 1.6);
    const r = pp.r * sstep(0, 1, st.peek);
    if (r > 0.5) {
      show = true;
      clip = "circle(" + r.toFixed(2) + "px at " + pp.x.toFixed(1) + "px " + pp.y.toFixed(1) + "px)";
      view = { cx: pp.x, cy: pp.y, zoom: pp.r / (MIN / 2), roll: -TWIST, peek: r };
    }
  } else if (u === 1) {
    b.style.transform = "none";
    b.style.clipPath = "";
    st.peekKey = "";
  } else {
    st.peekKey = "";
    show = e2 < 1;
    if (e1 < 1) {
      const Smax = (D / 2 * 1.04) / pa.r;
      const s = Math.pow(Smax, e1), th = TWIST * e1;
      const lam = [s * Math.cos(th), s * Math.sin(th)];
      const lamE = [Smax * Math.cos(TWIST), Smax * Math.sin(TWIST)];
      const num = [C[0] - (lamE[0] * pa.x - lamE[1] * pa.y), C[1] - (lamE[1] * pa.x + lamE[0] * pa.y)];
      const Fp = cdiv(num, [1 - lamE[0], -lamE[1]]);
      const T = cmul([1 - lam[0], -lam[1]], Fp);
      setM(a, lam, T);
      const px = lam[0] * pa.x - lam[1] * pa.y + T[0], py = lam[1] * pa.x + lam[0] * pa.y + T[1], pr2 = pa.r * s;
      clip = "circle(" + pr2.toFixed(2) + "px at " + px.toFixed(1) + "px " + py.toFixed(1) + "px)";
      view = { cx: px, cy: py, zoom: pr2 / (MIN / 2) };
    } else {
      view = { cx: C[0], cy: C[1], zoom: lerp(D * 1.04 / MIN, 1, rl) };
    }
    view.roll = TWIST * (e1 + e2) - TWIST;
    if (e2 > 0) {
      const sb = Math.pow(ARRIVE, e2 - 1), th = -TWIST * (1 - e2);
      const lam = [sb * Math.cos(th), sb * Math.sin(th)];
      const T = cmul([1 - lam[0], -lam[1]], C);
      setM(b, lam, T);
      b.style.clipPath = e2 >= 1 ? "" : "circle(" + (D / 2).toFixed(1) + "px at " + C[0].toFixed(1) + "px " + C[1].toFixed(1) + "px)";
    }
  }
  if (show && view) {
    view.travel = (u + (st.proj ? 0 : Math.floor(st.zC))) * vp.H * 6.5 + st.drift;
    if (view.peek) showPeek(view, words, view.cx, view.cy, view.peek);
    else showMain(view, words, clip);
  } else {
    hideTunnel();
  }

  /* the chrome follows whichever field fills the screen */
  let field;
  if (u === 0) field = a.dataset.field;
  else if (u === 1) field = b.dataset.field;
  else field = e2 > 0.55 ? b.dataset.field : (e1 < 0.6 ? a.dataset.field : "red");
  if (root.dataset.chrome !== field) root.dataset.chrome = field;
  root.classList.toggle("moving", u > 0 && u < 1);

  /* the poster you are settled on is the only one you can read and tab into */
  const liveSt = u === 0 ? a : (u === 1 ? b : null);
  if (liveSt !== st.lastLive) {
    el.ALL.forEach((poster) => {
      const isLive = poster === liveSt;
      poster.inert = !isLive;
      poster.classList.toggle("live", isLive);
      poster.classList.toggle("settled", isLive);
    });
    st.lastLive = liveSt;
    if (liveSt) {
      el.live.textContent = liveSt.dataset.label;
      root.dataset.at = liveSt.id.replace(/^s-/, "");
    }
  }
}

export function updateNav() {
  const { S, N, WORK, CONTACT } = el;
  const proj = st.proj;
  const stop = mod(Math.round(st.zT), N);
  if (stop === st.lastStop && !proj === !root.classList.contains("proj")) return;
  st.lastStop = stop;
  root.classList.toggle("proj", !!proj);
  dots.forEach((d, i) => { d.classList.toggle("cur", i === stop); d.setAttribute("aria-current", i === stop ? "true" : "false"); });
  el.navBtns.forEach((b) => { const g = +b.dataset.go; b.setAttribute("aria-current", g === stop && g !== 0 && !proj ? "true" : "false"); });
  el.cue.textContent = "";
  const l1 = document.createElement("span");
  const move = touchUI ? "Swipe" : "Scroll";
  if (proj) l1.textContent = touchUI ? "Swipe, or tap Back to work, to return to the work" : "Scroll back, or press Escape, to return to the work";
  else if (stop === WORK) l1.textContent = touchUI ? "Tap a block to open it, or swipe on through the counter of the o" : "Click a block to open it, or scroll on through the counter of the o";
  else if (stop === CONTACT) l1.textContent = "Keep going and the @ opens back onto the name";
  else l1.textContent = move + " to fly through " + S[stop].dataset.detail + ", next " + S[(stop + 1) % N].dataset.label;
  el.cue.appendChild(l1);
}
