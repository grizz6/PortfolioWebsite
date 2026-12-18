// Motion: a damped spring on a continuous position that always settles on a stop, eased tweens
// for jumps, the project zooms, and the wheel, keyboard and pointer input that drive them.
import { clamp, lerp, easeIO, mod } from "./util.js";
import { root, rmq, vp, st, P } from "./state.js";
import { el } from "./dom.js";
import { dotOf } from "./glyph.js";
import { mouse } from "./tunnel.js";
import { render, updateNav, layout } from "./render.js";

const K = 16;

function frame(now) {
  const dt = Math.min(0.05, (now - st.clock) / 1000);
  st.clock = now;
  if (!st.running) { requestAnimationFrame(frame); return; }
  if (st.tween) {
    const t = clamp((now - st.tween.t0) / st.tween.dur, 0, 1);
    st.zC = lerp(st.tween.from, st.tween.to, easeIO(t));
    st.zV = 0;
    if (t >= 1) { st.zC = st.zT = st.tween.to; st.tween = null; }
  } else if (st.reduce) {
    st.zC = st.zT; st.zV = 0;
  } else {
    const acc = K * (st.zT - st.zC) - 2 * Math.sqrt(K) * st.zV;
    st.zV += acc * dt;
    st.zC += st.zV * dt;
    if (Math.abs(st.zT - st.zC) < 0.0006 && Math.abs(st.zV) < 0.004) { st.zC = st.zT; st.zV = 0; }
  }
  if (!st.gesture && !st.tween && Math.abs(st.zC - st.zT) < 0.0006) st.zC = st.zT;

  const proj = st.proj;
  if (proj && proj.tw) {
    const t = clamp((now - proj.tw.t0) / proj.tw.dur, 0, 1);
    proj.u = lerp(proj.tw.from, proj.tw.to, easeIO(t));
    if (t >= 1) {
      proj.u = proj.tw.to;
      const done = proj.tw;
      proj.tw = null;
      if (proj.u === 1 && done.focus) {
        const h = el.PJ[proj.i].querySelector("h2");
        setTimeout(() => h.focus({ preventScroll: true }), 30);
      }
      if (proj.u === 0) {
        const after = proj.after, i = proj.i, refocus = done.focus;
        st.proj = null;
        updateNav();
        if (refocus && !after) setTimeout(() => el.blocks[i].querySelector(".b-open").focus({ preventScroll: true }), 30);
        if (after) after();
      }
    }
  }

  if (!st.reduce) { st.time += dt; st.drift += dt * vp.H * 0.22; }
  mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 2.5));
  mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 2.5));

  const { S, PJ, N, WORK } = el;
  if (st.proj) {
    const p = st.proj;
    const dir = p.tw ? Math.sign(p.tw.to - p.tw.from) : 1;
    render(S[WORK], PJ[p.i], p.u, p.pr, dir, dt);
  } else {
    const k = Math.floor(st.zC);
    let u = st.zC - k;
    if (u < 1e-6) u = 0;
    render(S[mod(k, N)], S[mod(k + 1, N)], u, P[mod(k, N)], st.zT >= st.zC ? 1 : -1, dt);
  }
  updateNav();
  requestAnimationFrame(frame);
}

function travelTo(z) {
  if (st.reduce) { st.zC = st.zT = z; st.zV = 0; st.tween = null; return; }
  const dist = Math.abs(z - st.zC);
  if (dist < 1e-6) return;
  st.tween = { from: st.zC, to: z, t0: performance.now(), dur: dist <= 1.01 ? 1600 * Math.max(0.5, dist) : Math.min(5200, 1000 + 620 * dist) };
  st.zT = z;
}
export function goStop(s) {
  const N = el.N;
  const cur = st.tween ? st.tween.to : Math.round(st.zT);
  let d = s - mod(cur, N);
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  travelTo(cur + d);
}
export function step(dir) {
  if (st.proj) { if (!st.proj.tw && st.proj.u === 1) closeProject(); return; }
  const from = st.tween ? st.tween.to : Math.round(st.zT);
  st.tween = null;
  travelTo(from + dir);
}
export function go(s) {
  if (st.proj) {
    if (st.proj.tw) return;
    closeProject(s === el.WORK ? null : () => goStop(s));
    return;
  }
  goStop(s);
}

/* projects: zoom into a block's red circle */
const atRestOnWork = () => !st.proj && !st.tween && st.zC === st.zT && mod(st.zT, el.N) === el.WORK && Number.isInteger(st.zT);
function openProject(i, byKey) {
  if (!atRestOnWork()) return;
  st.proj = { i, u: 0, pr: dotOf(i), tw: null, after: null };
  st.hoverIdx = -1;
  animProj(1, byKey);
  updateNav();
}
function closeProject(after, byKey) {
  const proj = st.proj;
  if (!proj || proj.tw) return;
  proj.after = after || null;
  animProj(0, byKey);
}
function animProj(to, byKey) {
  const proj = st.proj;
  if (st.reduce) { proj.tw = { from: proj.u, to, t0: performance.now() - 10, dur: 1, focus: byKey }; return; }
  proj.tw = { from: proj.u, to, t0: performance.now(), dur: to === 1 ? 1700 : 1400, focus: byKey };
}

export function bindProjects() {
  el.blocks.forEach((blk, i) => {
    const btn = blk.querySelector(".b-open");
    btn.addEventListener("click", (e) => openProject(i, e.detail === 0));
    blk.addEventListener("mouseenter", () => { st.hoverIdx = i; });
    blk.addEventListener("mouseleave", () => { if (st.hoverIdx === i) st.hoverIdx = -1; });
    btn.addEventListener("focus", () => { st.hoverIdx = i; });
    btn.addEventListener("blur", () => { if (st.hoverIdx === i) st.hoverIdx = -1; });
  });
  el.PJ.forEach((poster, i) => {
    poster.querySelector("[data-back]").addEventListener("click", (e) => closeProject(null, e.detail === 0));
    poster.querySelector("[data-next]").addEventListener("click", (e) => {
      const byKey = e.detail === 0;
      closeProject(() => { openProject((i + 1) % el.PJ.length, byKey); }, false);
    });
  });
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(+b.dataset.go)));
}

/* input */
let gBase = 0, wheelTimer = 0, wheelAcc = 0, lastWheelStep = 0;
const STEP_PX = 440;
function endGesture() {
  st.gesture = false;
  const d = st.zT - gBase;
  st.zT = d > 0.12 ? gBase + 1 : d < -0.12 ? gBase - 1 : gBase;
}

export function bindInput() {
  window.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (!st.ready) return;
    let dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (e.deltaMode === 1) dy *= 18; else if (e.deltaMode === 2) dy *= vp.H;
    const proj = st.proj;
    if (proj) {
      if (!proj.tw && proj.u === 1 && Math.abs(dy) > 8) closeProject();
      return;
    }
    if (st.reduce) {
      wheelAcc += dy;
      const now = performance.now();
      if (Math.abs(wheelAcc) > 40 && now - lastWheelStep > 550) { step(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; lastWheelStep = now; }
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { wheelAcc = 0; }, 200);
      return;
    }
    if (!st.gesture) {
      st.gesture = true;
      if (st.tween) { st.zT = st.tween.to; st.tween = null; }
      gBase = Math.round(st.zT);
    }
    st.zT = clamp(st.zT + dy / STEP_PX, gBase - 1, gBase + 1);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(endGesture, 160);
  }, { passive: false });

  /* touch: a swipe moves along the stops like the wheel does, and snaps on release */
  let tY = null, tX = 0, tBase = 0, tMoved = false, tT0 = 0;
  window.addEventListener("touchstart", (e) => {
    if (!st.ready || e.touches.length !== 1) { tY = null; return; }
    tY = e.touches[0].clientY; tX = e.touches[0].clientX; tMoved = false; tT0 = performance.now();
    if (st.proj || st.reduce) return;
    if (st.tween) { st.zT = st.tween.to; st.tween = null; }
    tBase = Math.round(st.zT);
  }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (tY === null || e.touches.length !== 1) return;
    const dy = tY - e.touches[0].clientY, dx = tX - e.touches[0].clientX;
    if (!tMoved && Math.hypot(dx, dy) < 10) return;
    tMoved = true;
    e.preventDefault();
    if (st.proj || st.reduce) return;
    const d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    st.gesture = true;
    gBase = tBase;
    st.zT = clamp(tBase + d / (vp.H * 0.55), tBase - 1, tBase + 1);
  }, { passive: false });
  const touchEnd = (e) => {
    if (tY === null) return;
    const t = e.changedTouches && e.changedTouches[0];
    const dy = t ? tY - t.clientY : 0, dx = t ? tX - t.clientX : 0;
    const d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    const fast = Math.abs(d) > 30 && performance.now() - tT0 < 300;
    tY = null;
    if (!tMoved) return;
    if (st.proj) {
      if (!st.proj.tw && st.proj.u === 1 && Math.abs(d) > 40) closeProject();
      return;
    }
    if (st.reduce) { if (Math.abs(d) > 40) step(d > 0 ? 1 : -1); return; }
    if (fast) { st.gesture = false; st.zT = tBase + Math.sign(d); return; }
    endGesture();
  };
  window.addEventListener("touchend", touchEnd);
  window.addEventListener("touchcancel", touchEnd);

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = (e.clientX / vp.W) * 2 - 1;
    mouse.ty = (e.clientY / vp.H) * 2 - 1;
  });

  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const onControl = e.target.closest && e.target.closest("button, a");
    if (st.proj) {
      if (e.key === "Escape" || e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); closeProject(null, true); }
      return;
    }
    switch (e.key) {
      case "ArrowDown": case "ArrowRight": case "PageDown": step(1); break;
      case "ArrowUp": case "ArrowLeft": case "PageUp": step(-1); break;
      case " ": if (onControl) return; step(e.shiftKey ? -1 : 1); break;
      case "Home": goStop(0); break;
      case "End": goStop(el.CONTACT); break;
      default: return;
    }
    e.preventDefault();
  });

  document.addEventListener("visibilitychange", () => { st.running = !document.hidden; st.clock = performance.now(); });
  const onReduce = (ev) => { st.reduce = ev.matches; st.zT = Math.round(st.zT); st.zC = st.zT; st.tween = null; };
  if (rmq.addEventListener) rmq.addEventListener("change", onReduce); else rmq.addListener(onReduce);
  let rz = 0;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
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
  const hashes = { "#work": el.WORK, "#about": 3, "#experience": 2, "#contact": el.CONTACT };
  const h0 = hashes[location.hash];
  if (h0 !== undefined) { st.zC = st.zT = h0; }
  st.ready = true;
  window.__posterReady = true;
  st.clock = performance.now();
  requestAnimationFrame(frame);
}
