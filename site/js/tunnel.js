// The tunnel, drawn in 2D: grid lines and bands of type receding to one point, with a slight
// parallax that follows the mouse.
import { clamp, lerp, mod, hash, sstep } from "./util.js";
import { vp } from "./state.js";

export const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
// the full-screen canvas for the flights, and a small one for the live view inside a portal at
// rest, so an idle poster only repaints a few hundred pixels instead of the whole screen
let main, peek;
let dpr = 1, size = 0, on = null;
const color = {};

export function initTunnel(canvas) {
  const pc = document.createElement("canvas");
  pc.id = "peek";
  pc.setAttribute("aria-hidden", "true");
  canvas.after(pc);
  main = { cv: canvas, ctx: canvas.getContext("2d") };
  peek = { cv: pc, ctx: pc.getContext("2d") };
}

export function resizeTunnel() {
  // sharp on a dense screen, but never more pixels than a frame can afford
  dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(5.2e6 / (vp.W * vp.H))));
  main.cv.width = Math.round(vp.W * dpr);
  main.cv.height = Math.round(vp.H * dpr);
  size = 0;
  const cs = getComputedStyle(document.documentElement), get = (n) => cs.getPropertyValue(n).trim();
  color.accent = get("--accent"); color.paper = get("--paper"); color.ink = get("--ink"); color.on = get("--on");
  color.weight = get("--dw") || "900";
  const rgb = (c) => {
    main.ctx.fillStyle = c;                         // the canvas turns any color into #rrggbb
    const n = parseInt(main.ctx.fillStyle.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
  color.rgb = { accent: rgb(color.accent), ink: rgb(color.ink) };
  color.line = rgb(color.on).join();
}

function show(which) {
  if (on === which) return;
  if (on) on.cv.style.visibility = "hidden";
  if (which) which.cv.style.visibility = "visible";
  on = which;
}
export const hideTunnel = () => show(null);

// the tunnel across the screen, seen through a circle of radius r around the view's centre
export function showMain(view, words, r) {
  draw(main, view, words, r, 0, 0, vp.W, vp.H);
  show(main);
}

// the tunnel inside a resting portal
export function showPeek(view, words, r) {
  const s = Math.ceil(view.zoom * vp.D * 1.04 + 4);
  if (s !== size) {
    size = s;
    peek.cv.width = peek.cv.height = Math.round(s * dpr);
    peek.cv.style.width = peek.cv.style.height = s + "px";
  }
  const ox = view.cx - s / 2, oy = view.cy - s / 2;
  peek.cv.style.transform = "translate(" + ox.toFixed(2) + "px," + oy.toFixed(2) + "px) scale(" + (view.sx || 1) + "," + (view.sy || 1) + ")";
  draw(peek, view, words, r, ox, oy, s, s);
  show(peek);
}

const mix = (a, b, t) => a.map((x, i) => Math.round(lerp(x, b[i], t))).join();

// v.ink, from 0 to 1, is how far the walls take on the black of the letter they sit in.
// Draws in screen coordinates; ox, oy is where the target canvas's top left sits on screen
function draw(target, v, words, r, ox, oy, cw, ch) {
  const { W, H } = vp;
  const ctx = target.ctx;
  ctx.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
  const covers = r >= vp.D / 2 && Math.hypot(v.cx - W / 2, v.cy - H / 2) < 1;
  ctx.save();
  if (!covers) {
    ctx.clearRect(ox, oy, cw, ch);
    ctx.beginPath();
    ctx.arc(v.cx, v.cy, r, 0, Math.PI * 2);
    ctx.clip();
  }
  const ink = v.ink || 0;
  ctx.fillStyle = "rgb(" + mix(color.rgb.accent, color.rgb.ink, ink) + ")";
  ctx.fillRect(ox, oy, cw, ch);
  ctx.translate(v.cx, v.cy);
  ctx.scale(v.zoom, v.zoom);
  ctx.rotate(v.roll);
  /* a small portal shows only the bones of the tunnel; detail comes up as it opens */
  const fine = sstep(0.07, 0.22, v.zoom), type = sstep(0.12, 0.34, v.zoom);
  const hw = W / 2, hh = H / 2, F = H * 0.95;
  const mx = mouse.x * hw * 0.14, my = mouse.y * hh * 0.14;
  const dN = F * 0.42, dF = F * 17;
  const pr = (x, y, d) => [(x - mx) * F / d, (y - my) * F / d];
  const faint = Math.max(ink * 0.55, sstep(0.006, 0.045, v.zoom));   // a dot a few pixels wide stays a clean dot
  const line = (al) => "rgba(" + color.line + "," + (al * faint).toFixed(3) + ")";

  /* lines that run into the distance: twelve columns on floor and ceiling, eight rows on the walls */
  ctx.lineWidth = 1.25 / v.zoom;
  for (const pass of [0, 1]) {
    if (pass && fine < 0.01) break;
    ctx.strokeStyle = line(pass ? 0.7 * fine : 0.7);
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      if ((i % 4 ? 1 : 0) !== pass) continue;
      const x = -hw + i * W / 12;
      for (const y of [-hh, hh]) { const a = pr(x, y, dN), b = pr(x, y, dF); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    }
    for (let i = 1; i < 8; i++) {
      if ((i % 4 ? 1 : 0) !== pass) continue;
      const y = -hh + i * H / 8;
      for (const x of [-hw, hw]) { const a = pr(x, y, dN), b = pr(x, y, dF); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    }
    ctx.stroke();
  }

  /* cross lines at an even beat along the depth */
  const stepT = F * 0.45;
  const t0 = Math.ceil((v.travel + dN) / stepT), t1 = Math.floor((v.travel + F * 9) / stepT);
  for (let j = t0; j <= t1; j++) {
    const d = j * stepT - v.travel;
    const al = 0.7 * clamp((F * 9 - d) / (F * 3), 0, 1) * clamp((d - dN) / (F * 0.2), 0, 1) * (mod(j, 2) ? fine : 1);
    if (al < 0.01) continue;
    const a = pr(-hw, -hh, d), b = pr(hw, hh, d);
    ctx.strokeStyle = line(al);
    ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }

  /* the vanishing point, a small black disc */
  const vpt = pr(0, 0, dF);
  ctx.fillStyle = color.ink;
  ctx.beginPath();
  ctx.arc(vpt[0], vpt[1], H * 0.012, 0, Math.PI * 2);
  ctx.fill();

  /* frames of type, far to near */
  if (type < 0.01) { ctx.restore(); return; }
  const G = F * 0.82;
  const t = H * 0.2;
  const j0 = Math.ceil((v.travel + dN) / G), j1 = Math.floor((v.travel + dF) / G);
  ctx.textBaseline = "alphabetic";
  ctx.font = color.weight + ' ' + (t * 0.98).toFixed(1) + 'px "Inter Tight", Helvetica, Arial, sans-serif';
  if ("letterSpacing" in ctx) ctx.letterSpacing = (-t * 0.055).toFixed(1) + "px";
  for (let j = j1; j >= j0; j--) {
    const d = j * G - v.travel;
    const s = F / d;
    ctx.save();
    ctx.globalAlpha = type * clamp((dF - d) / (F * 2.5), 0, 1) * clamp((d - dN) / (F * 0.16), 0, 1);
    ctx.translate(-mx * s, -my * s);
    ctx.scale(s, s);
    const h1 = hash(j * 12.9898 + 1.7), h2 = hash(j * 78.233 + 0.3), h3 = hash(j * 3.17 + 5.1);
    const side = Math.floor(h1 * 4);
    const col = h2 < 0.42 ? 0 : h2 < 0.84 ? 1 : 2;
    band(ctx, side, col, words[mod(j, words.length)], hw, hh, t);
    if (h3 < 0.34) band(ctx, (side + 2) % 4, col === 1 ? 0 : 1, words[mod(j + 3, words.length)], hw, hh, t);
    ctx.restore();
  }
  ctx.restore();
}

function band(ctx, side, col, word, hw, hh, t) {
  const { W, H } = vp;
  let x = -hw, y = -hh, w = W, h = t;
  if (side === 1) y = hh - t;
  else if (side === 2) { w = t; h = H; }
  else if (side === 3) { x = hw - t; w = t; h = H; }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (col < 2) { ctx.fillStyle = col === 0 ? color.paper : color.ink; ctx.fillRect(x, y, w, h); }
  ctx.fillStyle = col === 0 ? color.ink : col === 1 ? color.paper : color.on;
  if (side < 2) {
    ctx.fillText(word, x + t * 0.1, y + t * 0.86);
  } else if (side === 2) {
    ctx.translate(-hw, hh);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(word, t * 0.1, t * 0.86);
  } else {
    ctx.translate(hw, -hh);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(word, t * 0.1, t * 0.86);
  }
  ctx.restore();
}
