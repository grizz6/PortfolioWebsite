// The hole inside a glyph, for the counters we fly through. The glyph is drawn large on a
// canvas, the outside is flood filled from the edges, and a distance transform finds the
// point deepest inside the counter: its centre and radius.
import { el } from "./dom.js";

const REF = 400;
const holeCache = {};

export function glyphHole(ch, font) {
  const key = font + "|" + ch;
  if (holeCache[key]) return holeCache[key];
  const size = 680, ox = 140, oy = 520;
  const cv = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.fillStyle = "#000";
  cx.font = font.replace("{S}", REF + "px");
  cx.textBaseline = "alphabetic";
  cx.fillText(ch, ox, oy);
  const data = cx.getImageData(0, 0, size, size).data;
  const n = size * size;
  const ink = new Uint8Array(n);
  for (let i = 0; i < n; i++) ink[i] = data[i * 4 + 3] > 110 ? 1 : 0;
  const outside = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;
  const push = (i) => { if (!ink[i] && !outside[i]) { outside[i] = 1; stack[sp++] = i; } };
  for (let x = 0; x < size; x++) { push(x); push((size - 1) * size + x); }
  for (let y = 0; y < size; y++) { push(y * size); push(y * size + size - 1); }
  while (sp > 0) {
    const i = stack[--sp];
    const x = i % size, y = (i / size) | 0;
    if (x > 0) push(i - 1);
    if (x < size - 1) push(i + 1);
    if (y > 0) push(i - size);
    if (y < size - 1) push(i + size);
  }
  const INF = 1e9;
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i++) dist[i] = !ink[i] && !outside[i] ? INF : 0;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x;
      if (dist[i] === 0) continue;
      dist[i] = Math.min(dist[i], dist[i - 1] + 3, dist[i - size] + 3, dist[i - size - 1] + 4, dist[i - size + 1] + 4);
    }
  }
  let mx = 0, mi = -1;
  for (let y = size - 2; y > 0; y--) {
    for (let x = size - 2; x > 0; x--) {
      const i = y * size + x;
      if (dist[i] === 0) continue;
      dist[i] = Math.min(dist[i], dist[i + 1] + 3, dist[i + size] + 3, dist[i + size + 1] + 4, dist[i + size - 1] + 4);
      if (dist[i] > mx) { mx = dist[i]; mi = i; }
    }
  }
  const best = mi >= 0 ? { x: (mi % size) - ox, y: ((mi / size) | 0) - oy, r: mx / 3 } : { x: REF * 0.28, y: -REF * 0.26, r: REF * 0.06 };
  holeCache[key] = best;
  return best;
}

// where a poster's portal sits on screen: a letter's counter, or a round element
export function portalOf(poster) {
  const tg = poster.querySelector(".tg");
  const tr = tg.getBoundingClientRect();
  if (tg.dataset.kind === "el") return { x: tr.left + tr.width / 2, y: tr.top + tr.height / 2, r: tr.width / 2 * (tg.dataset.inner || 1) };
  const fs = parseFloat(getComputedStyle(tg).fontSize);
  const g = glyphHole(tg.textContent, getComputedStyle(tg).fontWeight + ' {S} "Inter Tight"');
  const base = tg.previousElementSibling.getBoundingClientRect().top;
  const k = fs / REF;
  return { x: tr.left + g.x * k, y: base + g.y * k, r: Math.max(4, g.r * k * (tg.dataset.inner || 0.9)) };
}

// the red dot of a work block, which opens its project poster
export function dotOf(i) {
  const r = Array.from(el.blocks[i].querySelectorAll(".dot")).find((d) => d.offsetWidth).getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
}
