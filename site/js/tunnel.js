// The tunnel, drawn in 2D: white grid lines and bands of type receding to one point,
// with a slight parallax that follows the mouse.
import { clamp, mod, hash } from "./util.js";
import { vp } from "./state.js";

const RED = "#e4002b";

export const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
let cv, ctx, dpr = 1;
// the full-screen canvas for the flights, and a small one for the live view inside a portal at
// rest, so an idle poster only repaints a few hundred pixels instead of the whole screen
let main, peek;
let pw = 0, ph = 0;

export function initTunnel(canvas) {
  main = { cv: canvas, ctx: canvas.getContext("2d") };
  const pc = document.createElement("canvas");
  pc.id = "peek";
  pc.setAttribute("aria-hidden", "true");
  canvas.after(pc);
  peek = { cv: pc, ctx: pc.getContext("2d") };
}

export function resizeTunnel() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  main.cv.width = Math.round(vp.W * dpr);
  main.cv.height = Math.round(vp.H * dpr);
  pw = ph = 0;
}

// show the tunnel on the full screen canvas (clip is a CSS clip-path or "")
export function showMain(view, words, clip) {
  peek.cv.style.visibility = "hidden";
  main.cv.style.visibility = view ? "visible" : "hidden";
  main.cv.style.clipPath = clip;
  if (view) { cv = main.cv; ctx = main.ctx; draw(view, words, 0, 0); }
}

// show the tunnel only inside the circle (x, y, r) at rest
export function showPeek(view, words, x, y, r) {
  main.cv.style.visibility = "hidden";
  const size = Math.ceil(r * 2 + 4);
  if (size !== pw) {
    pw = ph = size;
    peek.cv.width = peek.cv.height = Math.round(size * dpr);
    peek.cv.style.width = peek.cv.style.height = size + "px";
  }
  const ox = x - size / 2, oy = y - size / 2;
  peek.cv.style.transform = "translate(" + ox.toFixed(1) + "px," + oy.toFixed(1) + "px)";
  peek.cv.style.clipPath = "circle(" + r.toFixed(2) + "px at 50% 50%)";
  peek.cv.style.visibility = "visible";
  cv = peek.cv; ctx = peek.ctx;
  draw(view, words, ox, oy);
}

export function hideTunnel() {
  main.cv.style.visibility = "hidden";
  peek.cv.style.visibility = "hidden";
}

// draws in screen coordinates; ox, oy is where the target canvas's top left sits on screen
function draw(v, words, ox, oy) {
  const { W, H } = vp;
  ctx.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
  ctx.save();
  ctx.fillStyle = RED;
  ctx.fillRect(ox, oy, cv.width / dpr, cv.height / dpr);
  ctx.translate(v.cx, v.cy);
  ctx.scale(v.zoom, v.zoom);
  ctx.rotate(v.roll);
  const hw = W / 2, hh = H / 2, F = H * 0.95;
  const mx = mouse.x * hw * 0.14, my = mouse.y * hh * 0.14;
  const dN = F * 0.42, dF = F * 17;
  const pr = (x, y, d) => [(x - mx) * F / d, (y - my) * F / d];
  const lw = 1.25 / v.zoom;

  /* lines that run into the distance: twelve columns on floor and ceiling, eight rows on the walls */
  ctx.lineWidth = lw;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const x = -hw + i * W / 12;
    for (const y of [-hh, hh]) { const a = pr(x, y, dN), b = pr(x, y, dF); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  }
  for (let i = 1; i < 8; i++) {
    const y = -hh + i * H / 8;
    for (const x of [-hw, hw]) { const a = pr(x, y, dN), b = pr(x, y, dF); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  }
  ctx.stroke();

  /* cross lines at an even beat along the depth */
  const stepT = F * 0.45;
  const t0 = Math.ceil((v.travel + dN) / stepT), t1 = Math.floor((v.travel + F * 9) / stepT);
  for (let j = t0; j <= t1; j++) {
    const d = j * stepT - v.travel;
    const a = pr(-hw, -hh, d), b = pr(hw, hh, d);
    ctx.strokeStyle = "rgba(255,255,255," + (0.7 * clamp((F * 9 - d) / (F * 3), 0, 1)).toFixed(3) + ")";
    ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }

  /* the vanishing point, a small black disc */
  const vpt = pr(0, 0, dF);
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(vpt[0], vpt[1], H * 0.012, 0, Math.PI * 2);
  ctx.fill();

  /* frames of type, far to near */
  const G = F * 0.82;
  const t = H * 0.2;
  const j0 = Math.ceil((v.travel + dN) / G), j1 = Math.floor((v.travel + dF) / G);
  ctx.textBaseline = "alphabetic";
  ctx.font = '900 ' + (t * 0.98).toFixed(1) + 'px "Inter Tight", Helvetica, Arial, sans-serif';
  if ("letterSpacing" in ctx) ctx.letterSpacing = (-t * 0.055).toFixed(1) + "px";
  for (let j = j1; j >= j0; j--) {
    const d = j * G - v.travel;
    const s = F / d;
    ctx.save();
    ctx.globalAlpha = clamp((dF - d) / (F * 2.5), 0, 1);
    ctx.translate(-mx * s, -my * s);
    ctx.scale(s, s);
    const h1 = hash(j * 12.9898 + 1.7), h2 = hash(j * 78.233 + 0.3), h3 = hash(j * 3.17 + 5.1);
    const side = Math.floor(h1 * 4);
    const col = h2 < 0.42 ? 0 : h2 < 0.84 ? 1 : 2;
    band(side, col, words[mod(j, words.length)], hw, hh, t);
    if (h3 < 0.34) band((side + 2) % 4, col === 1 ? 0 : 1, words[mod(j + 3, words.length)], hw, hh, t);
    ctx.restore();
  }
  ctx.restore();
}

function band(side, col, word, hw, hh, t) {
  const { W, H } = vp;
  let x = -hw, y = -hh, w = W, h = t;
  if (side === 1) y = hh - t;
  else if (side === 2) { w = t; h = H; }
  else if (side === 3) { x = hw - t; w = t; h = H; }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (col < 2) { ctx.fillStyle = col === 0 ? "#fff" : "#000"; ctx.fillRect(x, y, w, h); }
  ctx.fillStyle = col === 0 ? "#000" : "#fff";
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
