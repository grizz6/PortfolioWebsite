// Four cats drawn with the same threads of ink. A thread keeps its job from cat to cat (a hair of the back, of
// a paw, of an ear), and where every thread runs is worked out again on every frame, so the cats are alive.
import { lerp, smooth } from "../util.js";

const { sin, cos, exp, sqrt, tanh, min, max, PI } = Math, TAU = PI * 2;
const part = (t, a, b) => smooth((t - a) / (b - a));

function random(seed) {
  let s = seed;
  return () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
}

// The cats are drawn on a sheet of paper with y down; this is where a point of it lies in the scene.
export const art = (x, y) => [(x - 290) / 100, (350 - y) / 100];

// the threads, by the part of the cat they usually are
const PARTS = { body: 23, hindNear: 8, hindFar: 6, foreNear: 8, foreFar: 6, tail: 10, head: 10, lidLeft: 2, lidRight: 2, nose: 2 };
const ID = {};
let many = 0;
for (const k in PARTS) {
  ID[k] = Array.from({ length: PARTS[k] }, (_, i) => many + i);
  many += PARTS[k];
}
const ALL = [...ID.body, ...ID.hindNear, ...ID.hindFar], FORE = [...ID.foreNear, ...ID.foreFar];

// no two threads are quite the same; the order of these numbers matters, it is what makes the cats look as they do
const next = random(77);
const HAIR = Array.from({ length: many }, () => {
  const hair = { aside: (next() - 0.5) * 0.25, start: next(), end: next(), thin: next() < 0.3, from: 0.4 + next() * 0.25, loose: (next() - 0.5) * 0.5 };
  next();
  next();
  return hair;
});

// which of four inks each thread has: most have the first
export const TINT = new Uint8Array(many);
[[1, [4, 13, 20, 25, 33, 40, 48, 54, 59, 67]], [2, [9, 30, 45, 57]], [3, [18, 28, 43]]].forEach(([ink, ids]) => ids.forEach((i) => { TINT[i] = ink; }));

// A stroke is { at, wide, deep, ids, dry }: the points it runs through, how wide it is at each of them, how it
// lies in depth [middle, swing, turns, phase, fan, phase of the fan], its threads, and how dry it runs out.
const stroke = (at, wide, deep, ids, dry) => ({ at, wide, deep, ids, dry });

// the face is the same on all four: h says where it is, how big and how tilted
export const FACE = { x: 298, y: 205 };
const HEAD = [[222, 268], [199, 176], [211, 96], [262, 160], [330, 160], [381, 96], [395, 180], [378, 262], [300, 305], [226, 268], [203, 222]];
const HEAD_WIDE = [24, 27, 11, 28, 30, 11, 28, 40, 46, 36, 15];

export function onFace(h, x, y) {
  const a = (x - FACE.x) * h.s, b = (y - FACE.y) * h.s, c = cos(h.r), s = sin(h.r);
  return [h.x + a * c - b * s, h.y + a * s + b * c];
}

function face(h, z, ear = 0) {
  const put = (points) => points.map(([x, y]) => onFace(h, x, y)), wide = (w) => w.map((v) => v * h.s);
  const head = HEAD.map((p) => [...p]);
  head[5][0] += ear * 9;
  head[5][1] += ear * 13;
  return [
    stroke(put(head), wide(HEAD_WIDE), [0.1 + z, 0.95, 1.6, 1.1, 1.5, 2.1], ID.head, 0.12),
    stroke(put([[236, 226], [256, 214], [280, 232]]), wide([3, 12, 3]), [0.9 + z, 0.1, 1, 0, 0.3, 0], ID.lidLeft, 0),
    stroke(put([[318, 232], [340, 214], [362, 226]]), wide([3, 12, 3]), [-0.7 + z, 0.1, 1, 0, 0.3, 0], ID.lidRight, 0),
    stroke(put([[290, 258], [300, 268], [312, 256]]), wide([4, 12, 4]), [0.45 + z, 0.1, 1, 0, 0.3, 0], ID.nose, 0)
  ];
}

// an ear twitches once in every `every` seconds
function twitch(t, every, at) {
  const u = t % every - at;
  return u < 0 ? 0 : exp(-u * 3) * sin(u * 20) * (1 - exp(-u * 16)) * 1.15;
}
// like abs(v) and like max(0, v), without the sharp corner
const swing = (v) => (sqrt(v * v + 0.0225) - 0.15) * 1.163;
const lift = (v) => (v + sqrt(v * v + 0.02)) / 2;

function sitting(t, x, y) {
  const breath = sin(t * 1.1) * 5, wag = sin(t * 1.4), tip = sin(t * 1.4 - 0.8);
  const h = { x: FACE.x + sin(t * 0.9) * 6 + x * 9, y: FACE.y + sin(t * 1.8) * 2 + y * 3, s: 1, r: sin(t * 0.7) * 0.025 + x * 0.05 };
  return { h, strokes: [
    stroke([[300, 300], [170 - breath, 360], [110 - breath * 1.6, 500], [170, 630], [330, 650], [430, 630]], [40, 84, 104, 92, 60, 8], [-0.25, 0.85, 0.8, 0.4, 2.3, 0.2], ALL, 0.75),
    stroke([[350, 320], [400 + breath * 0.4, 420], [400, 540], [372, 640]], [18, 46, 34, 10], [0.75, 0.8, 0.7, 2.2, 1.5, 1.2], FORE, 0.9),
    stroke([[180, 610], [320, 672], [470 + wag * 6, 650], [545 + wag * 20, 560 + wag * 8], [500 + tip * 56, 480 + wag * 12]], [20, 44, 38, 30, 3], [-0.1, 1, 0.9, 3.6, 1.7, 0.5], ID.tail, 1),
    ...face(h, 0, twitch(t, 7, 3))
  ] };
}

function running(t, x, y) {
  const u = t * 1.05, s = cos(u * TAU), up = sin(u * TAU) * 22, w = sin(t * 5), arch = (1 - s) / 2;
  const hx = 176 - s * 28, hy = 410 + up, sx = 408 + s * 30, sy = 400 + up * 0.7;       // hip and shoulder
  const foot = (X, Y, step, late, hind) => {
    const a = cos(u * TAU + late), fx = X + (hind ? -1 : 1) * a * step + (hind ? 30 : -20), fy = Y + 190 - swing(a) * 70 - lift(sin(u * TAU + late)) * 30;
    return hind
      ? [[X, Y], [lerp(X, fx, 0.4) + 26, lerp(Y, fy, 0.42)], [lerp(X, fx, 0.76) - 20, lerp(Y, fy, 0.78)], [fx, fy], [fx + 24, fy + 8 + 4 * tanh(a * 5)]]
      : [[X, Y], [lerp(X, fx, 0.45) - 14, lerp(Y, fy, 0.5)], [fx, fy], [fx + 28, fy + 2]];
  };
  const h = { x: sx + 96, y: sy - 138, s: 0.8, r: 0.07 + s * 0.06 + x * 0.04 };
  return { h, strokes: [
    stroke([[hx - 34, hy + 14], [hx + 26, hy - 10 - arch * 20], [lerp(hx, sx, 0.5), lerp(hy, sy, 0.5) - 8 - arch * 78], [sx - 26, sy - 2 - arch * 14], [sx + 34, sy - 22], [sx + 78, sy - 58]], [36, 104, 74, 100, 72, 34], [-0.1, 0.8, 0.8, 0.6, 2, 0.4], ID.body, 1.1),
    stroke(foot(hx, hy + 10, 158, 0, true), [82, 50, 25, 19, 6], [0.6, 0.7, 0.8, 2.2, 1.2, 1], ID.hindNear, 0.7),
    stroke(foot(sx + 4, sy + 14, 164, 0, false), [62, 40, 22, 6], [0.6, 0.7, 0.7, 0.4, 1.2, 2], ID.foreNear, 0.7),
    stroke(foot(hx + 22, hy, 152, 0.5, true), [60, 40, 20, 16, 5], [-0.8, 0.6, 0.8, 1.2, 1, 1], ID.hindFar, 0.5),
    stroke(foot(sx - 16, sy + 10, 158, 0.5, false), [50, 31, 18, 5], [-0.8, 0.6, 0.7, 3.2, 1, 2], ID.foreFar, 0.5),
    stroke([[hx - 16, hy - 14], [hx - 76, hy - 50 + w * 5], [hx - 124, hy - 30 - s * 22], [hx - 160, hy - 74 + w * 8], [hx - 196, hy - 128 + w * 16]], [30, 30, 29, 22, 3], [0, 1, 0.9, 3.6, 1.6, 0.5], ID.tail, 1),
    ...face(h, 0.2, -0.9 + s * 0.5)
  ] };
}

function stretching(t, x, y) {
  const b = sin(t * 0.9), e = 0.5 + 0.5 * b, wag = sin(t * 1.3), tip = sin(t * 1.3 - 0.9);
  const h = { x: 418 + e * 6 + x * 6, y: 404 + e * 12 + y * 3, s: 0.86, r: 0.1 + x * 0.05 + b * 0.02 };
  return { h, strokes: [
    stroke([[128, 404], [140, 316 - e * 8], [214, 276 - e * 10], [290, 356 + e * 4], [352, 470 + e * 8], [420, 530 + e * 6]], [50, 106, 112, 98, 84, 40], [-0.1, 0.85, 0.8, 0.4, 2, 0.2], ID.body, 0.7),
    stroke([[140, 372], [186, 462], [166, 548], [156, 632], [204, 648]], [88, 62, 30, 24, 7], [0.6, 0.7, 0.8, 2.2, 1.2, 1], ID.hindNear, 0.7),
    stroke([[384, 508 + e * 6], [430, 590], [508 + e * 8, 636], [600 + e * 12, 646]], [56, 48, 32, 8], [0.6, 0.7, 0.7, 0.4, 1.2, 2], ID.foreNear, 1),
    stroke([[184, 360], [242, 452], [228, 546], [222, 622], [266, 634]], [58, 44, 25, 20, 6], [-0.8, 0.6, 0.8, 1.2, 1, 1], ID.hindFar, 0.5),
    stroke([[366, 500], [420, 566], [482 + e * 8, 602], [556 + e * 12, 606]], [44, 36, 26, 6], [-0.8, 0.6, 0.7, 3.2, 1, 2], ID.foreFar, 0.8),
    stroke([[150, 318], [84, 262], [62 + wag * 8, 176], [112 + wag * 20, 104], [176 + tip * 34, 128 + wag * 8]], [30, 38, 36, 28, 3], [-0.1, 1, 0.9, 3.6, 1.6, 0.5], ID.tail, 1),
    ...face(h, 0.3, twitch(t, 6, 2))
  ] };
}

function curled(t, x) {
  const b = sin(t * 1.25), r = 190 + b * 5, s = sin(t * 1.7) * 7;
  const ring = Array.from({ length: 12 }, (_, i) => {
    const a = (-4 - i * 27.5) * PI / 180;
    return [296 + cos(a) * r * 1.06, 362 + sin(a) * r];
  });
  const h = { x: 322, y: 392 + b * 3, s: 0.8, r: 0.16 + b * 0.012 + x * 0.02 };
  return { h, strokes: [
    stroke(ring, [10, 60, 92, 104, 108, 110, 108, 104, 96, 80, 54, 6], [-0.1, 0.9, 0.9, 0.4, 2.2, 0.2], [...ALL, ...FORE], 1.2),
    stroke([[430, 262], [508, 330], [516 + s * 0.3, 440], [440 + s * 0.6, 540 + b * 2], [330 + s, 570 - s * 0.5]], [8, 40, 46, 36, 4], [0.7, 0.8, 0.9, 3.6, 1.5, 0.5], ID.tail, 1),
    ...face(h, 0.3, twitch(t, 6, 3.4) * 1.2)
  ] };
}

const CATS = [sitting, running, stretching, curled];

// What never changes in a cat, worked out once for each of the n points of every thread: which stretch of the
// stroke it is on, and how far along that, how far out, how deep, how thick, and how the ends are rounded.
function still(cat, n) {
  const at = new Uint16Array(many * n), fix = new Float32Array(many * n * 5);
  for (const { deep: [mid, sway, turns, phase, fan, fanPhase], ids, dry } of cat(0, 0, 0).strokes) ids.forEach((id, b) => {
    const count = ids.length, hair = HAIR[id], tip = count < 3 ? 4 : 7;
    const out = (b + 0.5) / count - 0.5 + hair.aside / count, edge = Math.abs(out) * 2;
    const from = ids === ID.lidLeft || ids === ID.lidRight ? 0 : hair.start * 0.05;
    const to = 1 - dry * hair.end * 0.28 * (0.35 + 0.65 * (1 - edge)) - (dry === 0.12 ? hair.start * 0.04 : 0);
    for (let k = 0, i = id * n, w = i * 5; k < n; k++, i++, w += 5) {
      const u = from + (to - from) * k / (n - 1), q = u * (n - 1), g = min(q | 0, n - 2), e = min(k, n - 1 - k) / tip;
      let thick = 0.76 / 100 / count * (1 - dry * 0.42 * part(u, 0.55, 1));
      if (hair.thin && dry > 0.2) thick *= 1 - 0.62 * min(1, dry) * part(u, hair.from, hair.from + 0.15);
      at[i] = g * 5;
      fix[w] = q - g;
      fix[w + 1] = out * (1 + 0.1 * dry * part(u, 0.7, 1));
      fix[w + 2] = mid + sway * sin(TAU * turns * u + phase) + out * fan * sin(PI * 1.7 * u + fanPhase) + hair.loose * sin(PI * u);
      fix[w + 3] = thick;
      fix[w + 4] = e >= 1 ? 1 : sqrt(1 - (1 - e) * (1 - e));
    }
  });
  return { at, fix };
}

// Returns draw(out, i, t, eye, angle, { x, y, shut }), which writes cat i at the time t into `out`: x, y, z and
// thickness for each of the n points of every thread. Seen from `eye` it is the flat drawing; from anywhere
// else you see that it is not flat. x and y are where it looks, `shut` how closed its eyes are.
export function loom(n) {
  const line = new Float32Array(n * 5), kept = CATS.map((c) => still(c, n));
  return (out, i, t, eye, angle, { x = 0, y = 0, shut = 1 }) => {
    const cat = CATS[i](t, x, y), ca = cos(angle), sa = sin(angle), { at, fix } = kept[i], ex = eye.x, ey = eye.y, ez = eye.z;
    for (const { at: P, wide, ids } of cat.strokes) {
      const last = P.length - 1, open = ids === ID.lidLeft || ids === ID.lidRight ? shut : 1;
      /* the middle of the stroke, a smooth line through its points: x, y, width, and the direction across it */
      for (let k = 0, j = 0; k < n; k++, j += 5) {
        const q = k / (n - 1) * last, g = min(q | 0, last - 1), u = q - g, u2 = u * u, u3 = u2 * u;
        const a = P[max(g - 1, 0)], b = P[g], c = P[g + 1], d = P[min(g + 2, last)];
        const wa = 0.5 * (2 * u2 - u - u3), wb = 0.5 * (2 - 5 * u2 + 3 * u3), wc = 0.5 * (u + 4 * u2 - 3 * u3), wd = 0.5 * (u3 - u2);
        line[j] = a[0] * wa + b[0] * wb + c[0] * wc + d[0] * wd;
        line[j + 1] = a[1] * wa + b[1] * wb + c[1] * wc + d[1] * wd;
        line[j + 2] = max(0, lerp(wide[g], wide[g + 1], u2 * (3 - 2 * u)));
      }
      for (let k = 0; k < n; k++) {
        const p = max(k - 1, 0) * 5, r = min(k + 1, n - 1) * 5, dx = line[r] - line[p], dy = line[r + 1] - line[p + 1], l = sqrt(dx * dx + dy * dy) || 1;
        line[k * 5 + 3] = -dy / l;
        line[k * 5 + 4] = dx / l;
      }
      /* the threads, side by side along it */
      for (let b = 0; b < ids.length; b++) {
        let p = ids[b] * n, w = p * 4, v = p * 5;
        for (let k = 0; k < n; k++, p++, w += 4, v += 5) {
          const j = at[p], f = fix[v], g = 1 - f, wide2 = line[j + 2] * g + line[j + 7] * f, side = fix[v + 1] * wide2, z = fix[v + 2], s = (ez - z) / ez;
          const X = (line[j] * g + line[j + 5] * f + (line[j + 3] * g + line[j + 8] * f) * side - 290) / 100;
          const Y = (350 - line[j + 1] * g - line[j + 6] * f - (line[j + 4] * g + line[j + 9] * f) * side) / 100;
          const px = ex + (X - ex) * s, r = max(wide2 * fix[v + 3], 0.0042);
          out[w] = px * ca + z * sa;
          out[w + 1] = ey + (Y - ey) * s;
          out[w + 2] = z * ca - px * sa;
          out[w + 3] = r * open * fix[v + 4] * s;
        }
      }
    }
    return cat;
  };
}
