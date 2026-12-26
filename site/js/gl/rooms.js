// The rooms the people on Projects are in: a floor, the wall behind them and the one on their left, open to you, with what
// belongs in each. All of it goes into the kit() of js/gl/acts.js, in the same metres.
import * as THREE from "../vendor/three.module.min.js";
import { hash } from "../util.js";

const INK = "#1d0f12", CREAM = "#f4e8e0", WHITE = "#fbf5ef", BLUSH = "#e7ab9b", GOLD = "#e59a34", WINE = "#6d0c1b", OAK = "#b98a62", WALNUT = "#6b4231", LEAF = "#66713a", STONE = "#cdb9aa";
// how far a room reaches: left, right, back, front and up
export const ROOM = { left: -1.3, right: 1.28, back: -1.18, front: 0.72, high: 1.95 };
export const RUG = -0.12;                  // where the round one lies, for the rings that spread on it
const { left: L, right: R, back: B, front: F, high: H } = ROOM, T = 0.06;

const shade = (c, k) => [c, k];          // a colour, darker or lighter
const round = (r, h, n = 24, top = r) => new THREE.CylinderGeometry(top, r, h, n);

/* floors */
function base(k, col = STONE) { k.box(R - L + T + 0.08, 0.1, F - B + T + 0.08, col, [(L + R - T) / 2, -0.054, (B + F - T) / 2], undefined, 0.012); }
function planks(k, col, seed, wide = 0.127) {
  const rows = Math.round((F - B) / wide), d = (F - B) / rows;
  for (let i = 0; i < rows; i++) for (let x = L - hash(i, seed) * 0.7, j = 0; x < R; j++) {
    const long = 0.7 + hash(i, seed + j + 3) * 0.6, a = Math.max(L, x), b = Math.min(R, x + long);
    if (b - a > 0.02) k.box(b - a - 0.005, 0.02, d - 0.005, shade(col, 0.84 + hash(i * 7 + j, seed) * 0.28), [(a + b) / 2, -0.01, B + (i + 0.5) * d]);
    x += long;
  }
}
function tiles(k, a, b, n = 8) {
  const m = Math.round(n * (F - B) / (R - L)), w = (R - L) / n, d = (F - B) / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.box(w - 0.008, 0.02, d - 0.008, shade((i + j) % 2 ? a : b, 0.95 + hash(i, j) * 0.1), [L + (i + 0.5) * w, -0.01, B + (j + 0.5) * d]);
}
const rug = (k, x, z, w, d, col, edge) => { k.box(w, 0.012, d, edge, [x, 0.006, z], undefined, 0.005); k.box(w - 0.1, 0.004, d - 0.1, col, [x, 0.013, z]); k.box(w - 0.17, 0.004, d - 0.17, edge, [x, 0.0145, z]); k.box(w - 0.2, 0.004, d - 0.2, col, [x, 0.016, z]); };

/* walls: `back` is the one behind them, and the other is on the left. A hole is [from, to, low, high] along the wall. */
function wall(k, back, col, { hole, stripe, panel, rail = WHITE } = {}) {
  const from = back ? L - T : B, to = back ? R : F;
  // a piece of it that stands `out` in front of the plaster, `thick` deep
  const piece = (a, b, low, high, c, out = 0, thick = T) => (back ? k.box(b - a, high - low, thick, c, [(a + b) / 2, (low + high) / 2, B + out - thick / 2]) : k.box(thick, high - low, b - a, c, [L + out - thick / 2, (low + high) / 2, (a + b) / 2]));
  // the same, with the hole left out
  const around = (a, b, low, high, c, out, thick) => {
    if (!hole || b <= hole[0] || a >= hole[1] || high <= hole[2] || low >= hole[3]) { piece(a, b, low, high, c, out, thick); return; }
    const [p, q, y0, y1] = hole;
    if (a < p) piece(a, p, low, high, c, out, thick);
    if (b > q) piece(q, b, low, high, c, out, thick);
    if (low < y0) piece(Math.max(a, p), Math.min(b, q), low, y0, c, out, thick);
    if (high > y1) piece(Math.max(a, p), Math.min(b, q), y1, high, c, out, thick);
  };
  around(from, to, 0, H, col);
  if (stripe) for (let a = from + 0.1; a < to - 0.03; a += 0.16) around(a, a + 0.06, panel || 0.1, H, stripe, 0.002, 0.004);
  if (panel) {
    around(from + (back ? T : 0), to, 0.09, panel, rail, 0.008, 0.01);
    for (let n = Math.round((to - from) / 0.42), i = 0, w = (to - from - 0.06) / n; i < n; i++) { const a = from + 0.06 + i * w; around(a + 0.05, a + w - 0.05, 0.17, panel - 0.09, shade(rail, 0.93), 0.012, 0.01); }
    around(from + (back ? T : 0), to, panel, panel + 0.03, shade(rail, 1.04), 0.022, 0.03);
  }
  piece(from + (back ? T : 0), to, 0, 0.09, rail, 0.018, 0.02);
  if (back) k.box(to - from + 0.02, 0.03, T + 0.025, WHITE, [(from + to) / 2, H + 0.015, B - T / 2]);
  else k.box(T + 0.025, 0.03, to - from + T, WHITE, [L - T / 2, H + 0.015, (from + to - T) / 2]);
  if (hole) {
    const [p, q, y0, y1] = hole, m = (p + q) / 2, bar = (a, b, low, high, out = 0.012, thick = T + 0.03) => piece(a, b, low, high, WHITE, out, thick);
    bar(p - 0.045, p, y0 - 0.02, y1 + 0.045); bar(q, q + 0.045, y0 - 0.02, y1 + 0.045); bar(p, q, y1, y1 + 0.045);
    bar(p - 0.07, q + 0.07, y0 - 0.035, y0, 0.05, T + 0.07);
    bar(m - 0.012, m + 0.012, y0, y1, -0.015, 0.025); bar(p, q, y0 + (y1 - y0) * 0.62, y0 + (y1 - y0) * 0.62 + 0.022, -0.015, 0.025);
  }
}
// curtains beside a window in the back wall
function curtains(k, [p, q, y0, y1], col) {
  k.add(round(0.011, q - p + 0.5, 10), INK, [(p + q) / 2, y1 + 0.1, B + 0.06], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.add(round(0.03, y1 - y0 + 0.4, 8, 0.024), shade(col, 0.86 + (i % 2) * 0.2), [(s < 0 ? p - 0.03 : q + 0.03) + s * (i - 1) * 0.037, (y0 + y1) / 2 - 0.09, B + 0.055 + (i % 2) * 0.014]);
}

/* furniture */
function plant(k, [x, y, z], size, seed, pot = CREAM) {
  k.add(round(0.075 * size, 0.15 * size, 20, 0.095 * size), pot, [x, y + 0.075 * size, z]);
  k.add(round(0.085 * size, 0.01, 20), "#3b2a22", [x, y + 0.146 * size, z]);
  for (let i = 0; i < 22; i++) {
    const g = new THREE.SphereGeometry(1, 8, 6).scale(0.036 * size, 0.15 * size, 0.008 * size).translate(0, 0.13 * size, 0), low = 0.25 + hash(i, seed) * 0.85, up = hash(i, seed + 2) * 0.24 * size;
    k.add(g, shade(LEAF, 0.7 + hash(i, seed + 1) * 0.7), [x, y + 0.15 * size + up, z], [low, i * 2.4, 0]);
    if (up > 0.08) k.add(round(0.004, up, 5), LEAF, [x, y + 0.15 * size + up / 2, z]);
  }
}
function lamp(k, [x, y, z], high, r = 0.13) {
  k.add(round(r * 0.75, 0.018), INK, [x, y + 0.009, z]);
  k.add(round(0.009, high, 10), INK, [x, y + high / 2, z]);
  k.add(round(r, r * 1.35, 28, r * 0.72), shade("#ffd9a4", 1.55), [x, y + high, z]);
}
// a picture on the back wall: a frame, and what `art` puts on its paper, from the middle
function picture(k, x, y, w, h, art, frame = INK, paper = CREAM) {
  k.box(w, h, 0.024, frame, [x, y, B + 0.013], undefined, 0.004);
  k.box(w - 0.035, h - 0.035, 0.004, paper, [x, y, B + 0.0265]);
  art({
    disc: (a, b, r, c) => k.add(round(r, 0.003, 40), c, [x + a, y + b, B + 0.03], [Math.PI / 2, 0, 0]),
    bar: (a, b, u, v, c, turn = 0) => k.box(u, v, 0.003, c, [x + a, y + b, B + 0.03], [0, 0, turn])
  });
}
// books side by side from x to `end`
function books(k, x, end, y, z, high, seed) {
  for (let i = 0; x < end - 0.02; i++) {
    const w = 0.018 + hash(i, seed) * 0.028, h = high * (0.68 + hash(i, seed + 1) * 0.27), d = 0.15 + hash(i, seed + 2) * 0.05, c = [WINE, CREAM, BLUSH, GOLD, WALNUT, WINE, "#8c3b2c", CREAM, INK, "#7d7a4a"][Math.floor(hash(i, seed + 3) * 10)];
    if (hash(i, seed + 4) < 0.05) { x += 0.08; continue; }                    // one has been taken out
    if (x + w > end) break;
    k.box(w - 0.002, h, d, shade(c, 0.85 + hash(i, seed + 5) * 0.25), [x + w / 2, y + h / 2, z]);
    if (hash(i, seed + 6) > 0.5) k.box(w - 0.001, 0.012, 0.002, c === CREAM || c === BLUSH ? WINE : GOLD, [x + w / 2, y + h * 0.78, z + d / 2 + 0.001]);
    x += w;
  }
}

export const ROOMS = {
  // at home, on the phone
  callers(k) {
    const win = [0.28, 0.98, 0.92, 1.62];
    base(k); planks(k, OAK, 3);
    wall(k, true, "#c9c49a", { stripe: "#bdb88b", panel: 0.72, hole: win });
    wall(k, false, "#c9c49a", { stripe: "#bdb88b", panel: 0.72 });
    curtains(k, win, WINE);
    for (const [r, c, y] of [[0.8, WINE, 0.005], [0.75, CREAM, 0.007], [0.52, BLUSH, 0.009], [0.49, CREAM, 0.011], [0.25, BLUSH, 0.013], [0.22, CREAM, 0.015]]) k.add(round(r, 0.006, 56), c, [0.05, y, RUG]);
    k.box(1.0, 0.46, 0.22, WALNUT, [-0.66, 0.35, B + 0.13], undefined, 0.012);
    for (const s of [-1, 0, 1]) { k.box(0.31, 0.38, 0.012, shade(WALNUT, 1.25), [-0.66 + s * 0.325, 0.35, B + 0.243], undefined, 0.004); k.add(new THREE.SphereGeometry(0.011, 10, 8), GOLD, [-0.66 + s * 0.325 + 0.12, 0.38, B + 0.256]); }
    for (const s of [-1, 1]) k.box(0.03, 0.13, 0.03, INK, [-0.66 + s * 0.44, 0.065, B + 0.12]);
    lamp(k, [-1.0, 0.58, B + 0.13], 0.36, 0.115);
    plant(k, [-0.3, 0.58, B + 0.13], 0.95, 4, GOLD);
    books(k, -0.8, -0.52, 0.58, B + 0.13, 0.2, 9);
    picture(k, -0.62, 1.42, 0.42, 0.54, (a) => { a.disc(0.03, 0.05, 0.125, WINE); a.bar(-0.05, -0.17, 0.22, 0.018, INK); a.bar(-0.09, -0.205, 0.14, 0.012, INK); });
  },
  // where the mail goes out
  mail(k) {
    base(k); tiles(k, "#eadccf", "#d8b9a6");
    wall(k, true, "#efd3a0", { rail: "#f7ead6" });
    wall(k, false, "#efd3a0", { rail: "#f7ead6", hole: [-0.62, 0.12, 0.9, 1.6] });
    /* pigeonholes */
    const x0 = -1.12, w = 1.62, y0 = 0.84, h = 0.92, d = 0.2, nx = 9, ny = 5, z = B + d / 2;
    k.box(w, h, 0.01, shade(WALNUT, 0.7), [x0 + w / 2, y0 + h / 2, B + 0.006]);
    for (let i = 0; i <= nx; i++) k.box(0.014, h, d, OAK, [x0 + i * w / nx, y0 + h / 2, z]);
    for (let j = 0; j <= ny; j++) k.box(w + 0.014, 0.014, d, OAK, [x0 + w / 2, y0 + j * h / ny, z]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let n = Math.floor(hash(i, j + 40) * 5), m = 0; m < n; m++) k.box(0.135, 0.012, 0.15, [CREAM, WHITE, BLUSH, CREAM, GOLD][Math.floor(hash(i * 5 + m, j + 50) * 5)], [x0 + (i + 0.5) * w / nx + (hash(m, i + j) - 0.5) * 0.015, y0 + j * h / ny + 0.015 + m * 0.0165, z + 0.018 + hash(m, i * j) * 0.02]);
    /* a clock, and parcels in the corner */
    k.add(round(0.15, 0.03, 40), INK, [0.88, 1.56, B + 0.016], [Math.PI / 2, 0, 0]);
    k.add(round(0.132, 0.004, 40), WHITE, [0.88, 1.56, B + 0.033], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) k.box(0.006, i % 3 ? 0.014 : 0.026, 0.003, INK, [0.88 + Math.sin(i * Math.PI / 6) * 0.112, 1.56 + Math.cos(i * Math.PI / 6) * 0.112, B + 0.036], [0, 0, -i * Math.PI / 6]);
    k.box(0.01, 0.08, 0.003, INK, [0.88 + 0.028, 1.56 + 0.026, B + 0.037], [0, 0, -0.82]);
    k.box(0.007, 0.11, 0.003, WINE, [0.88 - 0.045, 1.56 + 0.025, B + 0.039], [0, 0, 1.06]);
    for (const [x, y, zz, a, b, c, turn] of [[0.98, 0, -0.93, 0.46, 0.36, 0.38, 0.06], [0.62, 0, -0.98, 0.26, 0.24, 0.26, -0.15], [0.95, 0.36, -0.94, 0.36, 0.26, 0.3, -0.12], [1.0, 0.62, -0.95, 0.2, 0.15, 0.2, 0.3], [-1.08, 0, -0.95, 0.32, 0.42, 0.34, 0.1]]) {
      const s = Math.sin(turn), q = Math.cos(turn);
      k.box(a, b, c, shade("#c39a6b", 0.9 + hash(a, b) * 0.25), [x, y + b / 2, zz], [0, turn, 0], 0.006);
      k.box(0.045, b + 0.003, c + 0.003, "#e4c79c", [x, y + b / 2, zz], [0, turn, 0]);
      k.box(a * 0.32, b * 0.3, 0.002, WHITE, [x + a * 0.27 * q + (c / 2 + 0.002) * s, y + b * 0.6, zz + (c / 2 + 0.002) * q - a * 0.27 * s], [0, turn, 0]);
      k.box(a * 0.09, b * 0.1, 0.002, WINE, [x + a * 0.37 * q + (c / 2 + 0.003) * s, y + b * 0.67, zz + (c / 2 + 0.003) * q - a * 0.37 * s], [0, turn, 0]);
    }
  },
  // where the calls come in: the town on a screen
  dispatch(k) {
    const DARK = "#54202b";
    base(k);
    k.box(R - L, 0.02, F - B, "#8b6a62", [(L + R) / 2, -0.01, (B + F) / 2]);
    for (let i = 1; i < 6; i++) k.box(0.006, 0.002, F - B, "#775850", [L + i * (R - L) / 6, 0.0008, (B + F) / 2]);
    for (let j = 1; j < 4; j++) k.box(R - L, 0.002, 0.006, "#775850", [(L + R) / 2, 0.0008, B + j * (F - B) / 4]);
    wall(k, true, DARK, { rail: "#3b141d" });
    wall(k, false, DARK, { rail: "#3b141d" });
    const x = -0.4, y = 1.28, w = 1.44, h = 0.84, z = B + 0.05, line = (a, b, c, d, wide, col) => k.box(Math.hypot(c - a, d - b), wide, 0.002, col, [x + (a + c) / 2, y + (b + d) / 2, z + 0.003], [0, 0, Math.atan2(d - b, c - a)]);
    k.box(w + 0.05, h + 0.05, 0.05, INK, [x, y, B + 0.024], undefined, 0.01);
    k.box(w, h, 0.004, "#2a1218", [x, y, z - 0.001]);
    /* blocks of houses between the streets, a river, and the way there */
    const across = [-0.72, -0.55, -0.36, -0.2, 0, 0.17, 0.36, 0.52, 0.72], up = [-0.42, -0.27, -0.1, 0.07, 0.2, 0.42];
    across.slice(1).forEach((q, i) => up.slice(1).forEach((r, j) => {
      const u = across[i], v = up[j], gap = 0.011;
      if ((i === 2 && j < 3) || (i === 3 && j > 1)) return;                    // the river
      k.box(q - u - gap * 2, r - v - gap * 2, 0.002, shade(hash(i, j) > 0.82 ? "#7d7a4a" : "#8d4a4c", 0.62 + hash(i, j + 9) * 0.5), [x + (u + q) / 2, y + (v + r) / 2, z + 0.002]);
    }));
    for (const [a, b, c, d] of [[-0.29, -0.42, -0.27, -0.02], [-0.28, -0.03, -0.09, 0.13], [-0.1, 0.12, -0.1, 0.42]]) line(a, b, c, d, 0.085, "#c9a79a");
    [[-0.55, 0.15], [-0.55, -0.1], [0.17, -0.1], [0.17, 0.2], [0.36, 0.2], [0.36, -0.27], [0.45, -0.27]].reduce(([a, b], [c, d]) => { k.box(Math.abs(c - a) + 0.016, Math.abs(d - b) + 0.016, 0.003, shade(GOLD, 1.6), [x + (a + c) / 2, y + (b + d) / 2, z + 0.005]); return [c, d]; });
    for (const [a, b, r, c] of [[-0.55, 0.15, 0.026, "#ffe3c4"], [0.45, -0.27, 0.036, "#ff5148"], [0.52, 0.2, 0.018, "#ffe3c4"], [0, -0.27, 0.018, "#ffe3c4"], [-0.36, 0.3, 0.018, "#ffe3c4"]]) k.add(round(r, 0.003, 24), shade(c, 2.1), [x + a, y + b, z + 0.006], [Math.PI / 2, 0, 0]);
    /* two smaller ones beside it, with the voices of who calls */
    for (const j of [0, 1]) {
      const sx = 0.82, sy = 1.5 - j * 0.42;
      k.box(0.6, 0.36, 0.04, INK, [sx, sy, B + 0.02], undefined, 0.008);
      k.box(0.565, 0.325, 0.004, "#2a1218", [sx, sy, B + 0.0405]);
      for (let i = 0; i < 24; i++) k.box(0.011, 0.02 + (hash(i, 7 + j) * 0.7 + 0.3) * 0.2 * Math.sin(Math.PI * (i + 0.5) / 24), 0.003, shade(j ? "#ff6a5c" : "#ffd29a", 1.7), [sx - 0.25 + i * 0.0217, sy, B + 0.044]);
    }
    /* low cupboards with folders */
    k.box(1.44, 0.5, 0.26, "#3b2024", [-0.4, 0.27, B + 0.14], undefined, 0.01);
    k.box(1.48, 0.03, 0.3, OAK, [-0.4, 0.535, B + 0.15], undefined, 0.008);
    for (const s of [-1.5, -0.5, 0.5, 1.5]) { k.box(0.33, 0.42, 0.01, "#4d2b30", [-0.4 + s * 0.35, 0.27, B + 0.275]); k.box(0.09, 0.012, 0.012, GOLD, [-0.4 + s * 0.35, 0.42, B + 0.285]); }
    plant(k, [1.08, 0, -0.96], 1.4, 8, WINE);
  },
  // more books than anyone can read
  readers(k) {
    base(k); planks(k, WALNUT, 11, 0.1);
    wall(k, true, "#c9968a", { rail: WALNUT });
    wall(k, false, "#d9aa9c", { rail: "#f1ddd2", panel: 0.72, hole: [-0.6, 0.06, 0.95, 1.72] });
    const x0 = L + 0.03, w = R - L - 0.06, h = 1.82, n = 6, d = 0.24, z = B + d / 2, cols = 4;
    k.box(w, h, 0.012, shade(WALNUT, 0.62), [x0 + w / 2, h / 2, B + 0.007]);
    for (let i = 0; i <= cols; i++) k.box(0.028, h, d, WALNUT, [x0 + i * w / cols, h / 2, z]);
    for (let j = 0; j <= n; j++) k.box(w + 0.03, 0.022, d + (j === n ? 0.03 : 0), WALNUT, [x0 + w / 2, 0.05 + j * (h - 0.05) / n, z]);
    for (let i = 0; i < cols; i++) for (let j = 0; j < n; j++) books(k, x0 + i * w / cols + 0.02, x0 + (i + 1) * w / cols - 0.02 - (hash(i, j + 70) > 0.7 ? 0.2 : 0), 0.062 + j * (h - 0.05) / n, z + 0.01, (h - 0.05) / n - 0.02, i * 9 + j * 31);
    rug(k, 0, 0.08, 1.75, 0.98, "#8c2433", GOLD);
    /* a ladder leans on the shelves */
    for (const s of [-1, 1]) k.box(0.028, 1.84, 0.04, OAK, [1.02 + s * 0.15, 0.89, B + 0.4], [-0.16, 0, 0], 0.006);
    for (let i = 0; i < 6; i++) k.box(0.3, 0.02, 0.05, OAK, [1.02, 0.18 + i * 0.27, B + 0.5 - i * 0.043], undefined, 0.005);
    lamp(k, [-1.12, 0, -0.76], 1.38, 0.15);
  },
  // a garden in front of a house
  home(k) {
    base(k, "#b7a28c");
    k.box(R - L + 0.02, 0.022, F - B + 0.02, "#a4a35c", [(L + R) / 2, -0.005, (B + F) / 2]);
    const pale = new THREE.Shape([[-0.032, 0], [0.032, 0], [0.032, 0.58], [0, 0.64], [-0.032, 0.58]].map((p) => new THREE.Vector2(...p))), slat = new THREE.ExtrudeGeometry(pale, { depth: 0.018, bevelEnabled: false });
    for (let x = L + 0.02; x < R; x += 0.107) k.add(slat, shade(WHITE, 0.95 + hash(x, 1) * 0.08), [x, 0.02, B + 0.02]);
    for (let z = B + 0.1; z < F; z += 0.107) k.add(slat, shade(WHITE, 0.95 + hash(z, 2) * 0.08), [L, 0.02, z], [0, Math.PI / 2, 0]);
    for (const y of [0.17, 0.46]) { k.box(R - L, 0.045, 0.02, WHITE, [(L + R) / 2, y, B + 0.01]); k.box(0.02, 0.045, F - B, WHITE, [L - 0.01, y, (B + F) / 2]); }
    for (const [x, z] of [[L - 0.005, B + 0.01], [R, B + 0.01], [L - 0.005, F]]) { k.box(0.07, 0.72, 0.07, WHITE, [x, 0.36, z], undefined, 0.008); k.add(new THREE.SphereGeometry(0.042, 16, 12), WHITE, [x, 0.75, z]); }
    /* flowers along the fence, and stones up to the door */
    for (let i = 0; i < 46; i++) {
      const side = i < 32, u = side ? L + 0.1 + (i / 32) * (R - L - 0.12) : L + 0.09 + hash(i, 5) * 0.09, v = side ? B + 0.1 + hash(i, 6) * 0.12 : B + 0.25 + (i - 32) * 0.115, h = 0.13 + hash(i, 7) * 0.17, c = [WINE, GOLD, BLUSH, "#c4203a", CREAM][Math.floor(hash(i, 8) * 5)];
      k.add(round(0.004, h, 5), LEAF, [u, h / 2, v]);
      for (let n = 0; n < 3; n++) k.add(new THREE.SphereGeometry(1, 6, 4).scale(0.014, 0.065, 0.005).translate(0, 0.055, 0), shade(LEAF, 0.8 + hash(i, n) * 0.6), [u, 0.01, v], [0.5 + hash(n, i) * 0.4, i + n * 2.1, 0]);
      for (let n = 0; n < 5; n++) k.add(new THREE.SphereGeometry(1, 7, 5).scale(0.018, 0.01, 0.024).translate(0, 0, 0.02), c, [u, h, v], [-0.25, n * Math.PI * 0.4 + i, 0]);
      k.add(new THREE.SphereGeometry(0.011, 8, 6), c === GOLD ? WALNUT : GOLD, [u, h + 0.006, v]);
    }
    for (let i = 0; i < 3; i++) k.add(round(0.1 + hash(i, 9) * 0.02, 0.02, 9), shade(STONE, 0.95 + hash(i, 10) * 0.1), [0.35 + (i % 2) * 0.05, 0.008, 0.38 + i * 0.145], [0, i, 0]);
    /* a box for the post */
    k.box(0.045, 0.62, 0.045, WALNUT, [-1.05, 0.31, 0.5]);
    k.box(0.15, 0.11, 0.26, WINE, [-1.05, 0.67, 0.5], undefined, 0.02);
    k.add(round(0.075, 0.26, 20), WINE, [-1.05, 0.72, 0.5], [Math.PI / 2, 0, 0]);
    k.box(0.008, 0.11, 0.02, GOLD, [-0.97, 0.76, 0.44]); k.box(0.008, 0.035, 0.06, GOLD, [-0.97, 0.8, 0.46]);
  }
};
