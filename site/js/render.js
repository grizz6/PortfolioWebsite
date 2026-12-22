// One frame of the journey between two posters: poster a zooms through its portal (a complex
// similarity transform with a 10 degree twist), the tunnel shows through the opening and takes over
// the screen, and poster b arrives out of the centre. Also lays the page out and keeps the chrome
// in step.
import { clamp, sstep, mod, cmul, cdiv, setM } from "./util.js";
import { root, vp, st, P, touchUI } from "./state.js";
import { el } from "./dom.js";
import { fitAll } from "./fit.js";
import { portalOf, dotOf } from "./glyph.js";
import { resizeTunnel, showMain, showPeek, hideTunnel } from "./tunnel.js";
import { WORDS } from "../data/words.js";

/* timing of one flight: a is gone at A_END, b appears at B_START at 1/ARRIVE of its size */
const A_END = 0.5, B_START = 0.46, ARRIVE = 22;
const TWIST = 10 * Math.PI / 180;
const FILL = 1.04;   // the portal's radius over half the diagonal when it has swallowed the screen

/* how far the tunnel runs during a flight, in screen heights. It moves slowly while the zoom does
   the work and picks up as the portal fills the screen, so the sense of speed stays even. */
const SLOW = 2.5, TOTAL = 6.5, R0 = 0.34, R1 = 0.54;
const ramp = (u) => { const t = clamp((u - R0) / (R1 - R0), 0, 1); return (R1 - R0) * (t * t * t - t * t * t * t / 2) + Math.max(0, u - R1); };
const run = (u) => SLOW * u + (TOTAL - SLOW) * ramp(u) / ramp(1);

let portalBtns = [];
let dots = [];
let shown = [];

/* each poster gets a round button over its portal, so the detail can be clicked */
export function makePortals(step) {
  const { S, PJ, N, CONTACT, WORK } = el;
  portalBtns = el.ALL.map((poster, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "portal";
    if (poster.querySelector('.ms.tg')) b.style.setProperty("--rs", "1.45");
    const j = i - N;
    const next = j < 0 ? S[(i + 1) % N] : PJ[j + 1] || S[WORK + 1];
    b.setAttribute("aria-label", i === CONTACT ? "Fly through the at sign, back to the name"
      : "Fly through " + (poster.dataset.detail || "the figure") + " to " + next.dataset.label);
    b.addEventListener("click", (e) => step(1, e.detail === 0));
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
  vp.C = [vp.W / 2, vp.H / 2];
  el.ALL.forEach((s) => { s.style.transform = "none"; });
  fitAll();
  el.ALL.forEach((poster, i) => {
    const p = P[poster.id] = portalOf(poster);
    const b = portalBtns[i], r = Math.max(p.r, 10);
    b.style.left = p.x.toFixed(1) + "px";
    b.style.top = p.y.toFixed(1) + "px";
    b.style.width = b.style.height = (r * 2).toFixed(1) + "px";
  });
  resizeTunnel();
  st.lastLive = null;
}

/* only the posters in play are visible */
function display(a, b) {
  if (shown[0] === a && shown[1] === b) return;
  shown.forEach((p) => { if (p && p !== a && p !== b) { p.classList.remove("on", "fly"); p.style.transform = "none"; p.style.opacity = p.style.borderRadius = ""; } });
  if (a) { a.classList.add("on"); a.classList.remove("fly"); a.style.zIndex = 1; a.style.opacity = a.style.borderRadius = ""; }
  if (b) { b.classList.add("on", "fly"); b.style.zIndex = 3; }
  shown = [a, b];
}

export function render(dt) {
  const { D, C } = vp;
  const leg = st.leg;
  const full = D / 2 * FILL;
  let field, live = null;

  if (!leg) {
    const a = live = st.at;
    display(a, null);
    a.style.transform = "none";
    /* at rest the portal shows a small live view of the tunnel; when the pointer moves to a work
       block the view closes in one place before it opens in the other */
    const onWork = a === el.S[el.WORK];
    const want = a.id + (onWork && st.hoverIdx >= 0 ? st.hoverIdx : "");
    const pk = st.peek;
    if (st.reduce) { pk.key = want; pk.k = 1; }
    else if (pk.key === want) pk.k = Math.min(1, pk.k + dt * 2.2);
    else if (pk.k > 0 && pk.key.indexOf(a.id) === 0) pk.k = Math.max(0, pk.k - dt * 6);
    else { pk.key = want; pk.k = 0; }
    const idx = pk.key.slice(a.id.length);
    const pp = idx === "" ? P[a.id] : dotOf(+idx);
    const r = pp.r * sstep(0, 1, pk.k);
    if (r > 0.5) showPeek({ cx: pp.x, cy: pp.y, zoom: pp.r / full, roll: -TWIST, travel: st.base * TOTAL * vp.H + st.drift }, nextWords(a, idx), r);
    else hideTunnel();
    field = a.dataset.field;
  } else {
    const { a, b, pa, u } = leg;
    const e1 = clamp(u / A_END, 0, 1), e2 = clamp((u - B_START) / (1 - B_START), 0, 1);
    display(e1 < 1 ? a : null, b);
    leg.open = Math.min(1, leg.open + dt * 5);
    let view, r;
    if (e1 < 1) {
      const Smax = full / pa.r;
      const s = Math.pow(Smax, e1), th = TWIST * e1;
      const lam = [s * Math.cos(th), s * Math.sin(th)];
      const lamE = [Smax * Math.cos(TWIST), Smax * Math.sin(TWIST)];
      const num = [C[0] - (lamE[0] * pa.x - lamE[1] * pa.y), C[1] - (lamE[1] * pa.x + lamE[0] * pa.y)];
      const Fp = cdiv(num, [1 - lamE[0], -lamE[1]]);
      const T = cmul([1 - lam[0], -lam[1]], Fp);
      setM(a, lam, T);
      r = pa.r * s;
      view = { cx: lam[0] * pa.x - lam[1] * pa.y + T[0], cy: lam[1] * pa.x + lam[0] * pa.y + T[1], zoom: r / full };
      r *= sstep(0, 1, leg.open);
    } else {
      view = { cx: C[0], cy: C[1], zoom: 1 };
      r = full;
    }
    view.roll = TWIST * (2 * u - 1);
    view.travel = (st.base * TOTAL + run(u)) * vp.H + st.drift;
    if (e2 < 1) showMain(view, WORDS[b.id], r); else hideTunnel();

    /* b waits at its smallest, already painted, and fades up as it starts to arrive */
    const sb = Math.pow(ARRIVE, e2 - 1), th = -TWIST * (1 - e2);
    const lam = [sb * Math.cos(th), sb * Math.sin(th)];
    setM(b, lam, cmul([1 - lam[0], -lam[1]], C));
    b.style.borderRadius = e2 < 1 ? (44 * (1 - sstep(0.6, 1, e2))).toFixed(1) + "px" : "";
    b.style.opacity = Math.max(0.001, sstep(0, 0.12, e2)).toFixed(3);
    field = u > 0.8 ? b.dataset.field : u < 0.32 ? a.dataset.field : "accent";
  }

  /* the chrome follows whichever field fills the screen */
  if (root.dataset.chrome !== field) root.dataset.chrome = field;

  /* the poster you are settled on is the only one you can read and tab into */
  if (live !== st.lastLive) {
    const was = st.lastLive;
    st.lastLive = live;
    root.classList.toggle("moving", !live);
    if (was) { was.inert = true; was.classList.remove("live", "settled"); }
    else el.ALL.forEach((p) => { if (p !== live) p.inert = true; });
    if (live) {
      live.inert = false;
      live.classList.add("live", "settled");
      el.live.textContent = live.dataset.label;
    }
  }
}

// the words waiting in a portal belong to the poster it leads to
function nextWords(a, idx) {
  const { S, PJ, N, WORK } = el;
  if (idx !== "") return WORDS[PJ[+idx].id];
  const j = PJ.indexOf(a);
  return WORDS[(j >= 0 ? PJ[j + 1] || S[WORK + 1] : S[mod(S.indexOf(a) + 1, N)]).id];
}

/* the menu, dots and cue show where you are, or are heading */
export function updateNav() {
  const { S, PJ, N, WORK, CONTACT } = el;
  const leg = st.leg;
  const to = leg ? (leg.to === 1 ? leg.b : leg.a) : st.at;
  const proj = to.classList.contains("pd");
  const stop = proj ? WORK : S.indexOf(to);
  root.classList.toggle("proj", proj);
  root.dataset.at = to.id.replace(/^s-/, "");
  dots.forEach((d, i) => { d.classList.toggle("cur", i === stop); d.setAttribute("aria-current", i === stop ? "true" : "false"); });
  el.navBtns.forEach((b) => { const g = +b.dataset.go; b.setAttribute("aria-current", g === stop && g !== 0 && !proj ? "true" : "false"); });
  const move = touchUI ? "Swipe" : "Scroll";
  let text;
  if (proj) text = move + " on to " + (PJ[PJ.indexOf(to) + 1] ? "the next project" : "Experience") + ", or back to the work";
  else if (stop === WORK) text = (touchUI ? "Tap a block to open it, or swipe" : "Click a block to open it, or scroll") + " on through the counter of the o";
  else if (stop === CONTACT) text = "Keep going and the @ opens back onto the name";
  else text = move + " to fly through " + S[stop].dataset.detail + ", next " + S[(stop + 1) % N].dataset.label;
  if (el.cue.textContent !== text) el.cue.textContent = text;
}
