// Motion. Every move is one flight, a "leg", from poster a through its portal to poster b, with u
// running from 0 (on a) to 1 (on b). Going back plays the same leg from 1 to 0. A leg follows a
// minimum-jerk curve that starts from whatever speed it already has, so it can be turned round or
// released from a swipe without a jolt.
import { clamp, mod } from "./util.js";
import { rmq, vp, st } from "./state.js";
import { el } from "./dom.js";
import { dotOf } from "./glyph.js";
import { mouse } from "./tunnel.js";
import { render, updateNav, layout } from "./render.js";
import { tickStamps } from "./stamps.js";
import { tickBounce, portalNow } from "./bounce.js";
import { tickViews } from "./views.js";

const DUR = 1500;      // one full flight, in ms
const KICK = 0.45;     // speed a flight starts with, so it answers the input at once

const isProj = (p) => p.classList.contains("pd");
let queued = 0;

/* ---------- legs ---------- */
function curve(leg, to, kick) {
  const d = to - leg.u;
  const T = DUR * clamp(Math.sqrt(Math.abs(d)), 0.45, 1) / 1000;
  const c1 = (leg.v || 0) * T + (kick ? Math.sign(d) * KICK : 0), c2 = (leg.acc || 0) * T * T / 2;
  leg.to = to;
  leg.scrub = null;
  leg.tw = { t: 0, T, c: [leg.u, c1, c2, 10 * d - 6 * c1 - 3 * c2, -15 * d + 8 * c1 + 3 * c2, 6 * d - 3 * c1 - c2] };
}
function advance(leg, dt) {
  if (leg.tw) {
    const w = leg.tw, c = w.c;
    w.t = Math.min(w.T, w.t + dt);
    const s = w.t / w.T;
    leg.u = clamp(c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * (c[4] + s * c[5])))), 0, 1);
    leg.v = (c[1] + s * (2 * c[2] + s * (3 * c[3] + s * (4 * c[4] + s * 5 * c[5])))) / w.T;
    leg.acc = (2 * c[2] + s * (6 * c[3] + s * (12 * c[4] + s * 20 * c[5]))) / (w.T * w.T);
    if (w.t >= w.T) land();
  } else if (leg.scrub !== null) {
    const was = leg.u;
    leg.u += (leg.scrub - leg.u) * (1 - Math.exp(-dt * 20));
    if (dt > 0) leg.v = (leg.u - was) / dt;
    leg.acc = 0;
  }
}

// open a leg; a backward one starts on b and plays towards a
function makeLeg(a, b, back, block) {
  const leg = { a, b, u: back ? 1 : 0, v: 0, acc: 0, tw: null, scrub: null, to: back ? 0 : 1, block, byKey: false };
  if (block >= 0) {
    a.style.transform = "none";
    el.blocks[block].classList.add("opening");   // holds the lifted block still while we fly through it
    leg.pa = dotOf(block);
    leg.key = a.id + block;
  } else {
    leg.pa = portalNow(a.id);
    leg.key = a.id;
  }
  leg.open = back ? 1 : (st.peek.key === leg.key ? st.peek.k : 0);
  if (back) st.base -= 1;
  st.hoverIdx = -1;
  st.leg = leg;
  updateNav();
  return leg;
}

// the leg that "next" (1) or "back" (-1) means from here. A project is a side trip from Work:
// scrolling either way returns there, and its arrows step to the one before or after.
function begin(dir) {
  const { S, PJ, N, WORK } = el, at = st.at;
  if (isProj(at)) return makeLeg(S[WORK], at, true, PJ.indexOf(at));
  const i = S.indexOf(at);
  return dir > 0 ? makeLeg(at, S[mod(i + 1, N)], false, -1) : makeLeg(S[mod(i - 1, N)], at, true, -1);
}

function land() {
  const leg = st.leg;
  const end = leg.to === 1 ? leg.b : leg.a;
  st.leg = null;
  st.at = end;
  if (leg.to === 1) { st.base += 1; st.peek = { key: "", k: 0 }; }
  else st.peek = { key: leg.key, k: 1 };          // the portal we came back out of is still open
  if (leg.block >= 0) el.blocks[leg.block].classList.remove("opening");
  updateNav();
  if (leg.byKey) {
    const target = isProj(end) ? end.querySelector("h2") : leg.block >= 0 ? el.blocks[leg.block].querySelector(".b-open") : null;
    if (target) setTimeout(() => target.focus({ preventScroll: true }), 30);
  }
  if (queued) { const d = queued; queued = 0; step(d); }
}

function launch(leg, byKey) {
  leg.byKey = !!byKey;
  if (st.reduce) { leg.u = leg.to; land(); return; }
  curve(leg, leg.to, true);
}

export function step(dir, byKey) {
  const leg = st.leg;
  if (!leg) { launch(begin(dir), byKey); return; }
  if (!leg.tw) return;
  if (leg.block >= 0) return;                          // a side trip finishes first
  if ((leg.to === 1 ? 1 : -1) === dir) queued = dir;   // already going that way: one more after this
  else { queued = 0; curve(leg, 1 - leg.to); updateNav(); }
}

// a jump goes straight through this poster's portal to the one asked for, not past those between
function flyTo(dest, byKey) {
  if (st.leg || dest === st.at) return;
  const { S, PJ, N, WORK } = el, at = st.at;
  if (isProj(at) && dest === S[WORK]) { launch(makeLeg(dest, at, true, PJ.indexOf(at)), byKey); return; }
  const back = !isProj(at) && mod(S.indexOf(at) - 1, N) === S.indexOf(dest);
  if (back) launch(begin(-1), byKey);
  else launch(makeLeg(at, dest, false, -1), byKey);
}
export const go = (id, byKey) => flyTo(document.getElementById(id), byKey);

// the project before or after this one; the row stops at both ends
function turn(dir, byKey) {
  const to = el.PJ[el.PJ.indexOf(st.at) + dir];
  if (to) flyTo(to, byKey);
}

function openProject(i, byKey) {
  if (st.leg || st.at !== el.S[el.WORK]) return;
  launch(makeLeg(st.at, el.PJ[i], false, i), byKey);
}

/* ---------- the loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - st.clock) / 1000, 0, 0.05);   // after a stall, carry on from where it was
  st.clock = now;
  if (!st.running) return;
  if (st.leg) advance(st.leg, dt);
  if (!st.reduce) st.drift += dt * vp.H * 0.22;
  const ease = 1 - Math.exp(-dt * 2.5);
  mouse.x += (mouse.tx - mouse.x) * ease;
  mouse.y += (mouse.ty - mouse.y) * ease;
  tickStamps();
  tickBounce(dt);
  tickViews();
  render(dt);
}

/* ---------- controls ---------- */
export function bindProjects() {
  el.blocks.forEach((blk, i) => {
    const btn = blk.querySelector(".b-open");
    const over = () => { if (!st.leg) st.hoverIdx = i; };
    const out = () => { if (st.hoverIdx === i) st.hoverIdx = -1; };
    btn.addEventListener("click", (e) => openProject(i, e.detail === 0));
    blk.addEventListener("mousemove", over);
    blk.addEventListener("mouseleave", out);
    btn.addEventListener("focus", over);
    btn.addEventListener("blur", out);
  });
  el.PJ.forEach((poster) => {
    poster.querySelector("[data-back]").addEventListener("click", (e) => step(-1, e.detail === 0));
    poster.querySelectorAll("[data-turn]").forEach((b) => b.addEventListener("click", (e) => turn(+b.dataset.turn, e.detail === 0)));
  });
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
}

export function bindInput() {
  /* wheel and trackpad: one push is one flight. A trackpad keeps sending events for a second or
     more after the fingers lift; those are ignored until a new push stands out from the tail. */
  const wh = { acc: 0, last: -1e9, armed: true, low: 0, landed: 0 };
  window.addEventListener("wheel", (e) => {
    if (e.ctrlKey) return;                          // pinch zoom
    e.preventDefault();
    if (!st.ready) return;
    let dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (e.deltaMode === 1) dy *= 18; else if (e.deltaMode === 2) dy *= vp.H;
    const now = performance.now(), gap = now - wh.last, mag = Math.abs(dy);
    wh.last = now;
    if (gap > 160 || Math.sign(dy) !== Math.sign(wh.acc)) wh.acc = 0;
    if (!wh.armed && (gap > 160 || (mag > 30 && mag > wh.low * 2.4))) wh.armed = true;
    wh.low = wh.armed ? mag : Math.min(wh.low, mag);
    if (!wh.armed) return;
    wh.acc += dy;
    if (Math.abs(wh.acc) < 36) return;
    wh.armed = false;
    wh.low = mag;
    step(wh.acc > 0 ? 1 : -1);
    wh.acc = 0;
  }, { passive: false });

  /* touch: the flight follows the finger, then finishes or falls back on release */
  let tY = null, tX = 0, tT0 = 0, live = null;
  const pull = (t) => {
    const dy = tY - t.clientY, dx = tX - t.clientX;
    return Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  };
  window.addEventListener("touchstart", (e) => {
    if (!st.ready || e.touches.length !== 1) { tY = null; return; }
    tY = e.touches[0].clientY; tX = e.touches[0].clientX; tT0 = performance.now();
  }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (tY === null || e.touches.length !== 1) return;
    const d = pull(e.touches[0]);
    if (!live && Math.abs(d) < 10) return;
    if (e.cancelable) e.preventDefault();
    if (st.reduce || (st.leg && st.leg !== live)) return;
    const dir = d > 0 ? 1 : -1;
    if (live && live.dir !== dir) { live.u = 1 - live.to; live.to = 1 - live.to; land(); live = null; }
    if (!live) { live = begin(dir); live.dir = dir; live.fwd = live.to === 1; }
    const f = clamp((Math.abs(d) - 10) / (vp.H * 0.7), 0, 0.94);
    live.scrub = live.fwd ? f : 1 - f;
  }, { passive: false });
  const release = (e) => {
    if (tY === null) return;
    const t = e.changedTouches && e.changedTouches[0];
    const d = t ? pull(t) : 0;
    const flick = Math.abs(d) > 24 && performance.now() - tT0 < 320;
    tY = null;
    if (!live) { if (Math.abs(d) > 40 && (st.reduce || st.leg)) step(d > 0 ? 1 : -1); return; }
    const leg = live;
    live = null;
    curve(leg, flick || Math.abs(d) > vp.H * 0.12 ? leg.to : 1 - leg.to);
    updateNav();
  };
  window.addEventListener("touchend", release);
  window.addEventListener("touchcancel", release);

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = (e.clientX / vp.W) * 2 - 1;
    mouse.ty = (e.clientY / vp.H) * 2 - 1;
  });

  window.addEventListener("keydown", (e) => {
    if (!st.ready || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!st.leg && isProj(st.at) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      if (!e.repeat) turn(e.key === "ArrowLeft" ? -1 : 1, true);
      return;
    }
    const onControl = e.target.closest && e.target.closest("button, a");
    switch (e.key) {
      case "ArrowDown": case "ArrowRight": case "PageDown": if (!e.repeat) step(1, true); break;
      case "ArrowUp": case "ArrowLeft": case "PageUp": if (!e.repeat) step(-1, true); break;
      case " ": if (onControl) return; if (!e.repeat) step(e.shiftKey ? -1 : 1, true); break;
      case "Escape": if (!st.leg && isProj(st.at)) step(-1, true); break;
      case "Home": go("s-hero"); break;
      case "End": go("s-contact"); break;
      default: return;
    }
    e.preventDefault();
  });

  document.addEventListener("visibilitychange", () => { st.running = !document.hidden; st.clock = performance.now(); });
  const settle = () => { if (st.leg) { st.leg.u = st.leg.to; queued = 0; live = null; land(); } };
  const onReduce = (ev) => { st.reduce = ev.matches; settle(); };
  if (rmq.addEventListener) rmq.addEventListener("change", onReduce); else rmq.addListener(onReduce);
  let rz = 0;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { settle(); layout(); }, 120); });
}

export async function start() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('900 100px "Inter Tight"', "Grishma@0.726b"),
        document.fonts.load('400 16px "Inter Tight"', "a")
      ]).then(() => document.fonts.ready),
      new Promise((res) => setTimeout(res, 3500))
    ]);
  } catch (err) { /* fonts are optional */ }
  layout();
  const named = { "#work": "s-work", "#about": "s-about", "#experience": "s-about", "#contact": "s-contact" }[location.hash];
  st.at = (named && document.getElementById(named)) || el.S[0];
  st.ready = true;
  window.__posterReady = true;
  st.clock = performance.now();
  updateNav();
  render(0);
  document.documentElement.classList.add("js", "ready");
  requestAnimationFrame(frame);
}
