// Wet ink you can stir: a small pool of real moving fluid, nx by ny squares. dx and dy say how far the ink in
// every square has come. The ink remembers where it was, so left alone it always finds its way back.
const { max, min, exp, floor, ceil } = Math;

export function pool(nx, ny) {
  const n = nx * ny, map = () => new Float32Array(n), right = nx - 1.51, top = ny - 1.51;
  let u = map(), v = map(), dx = map(), dy = map(), u2 = map(), v2 = map(), dx2 = map(), dy2 = map();     // speed, way, and room to work
  let live = false, calm = 9;                          // is anything moving, and for how long has nobody stirred
  const p = map(), q = map();                          // pressure, and what causes it

  // moves two maps along with the ink; with `own` they also note how far the ink itself has come
  function carry(out, f, out2, g, dt, own) {
    for (let y = 1; y < ny - 1; y++) for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
      const a = u[i] * dt, b = v[i] * dt;
      let X = x - a, Y = y - b;
      if (X < 0.5) X = 0.5; else if (X > right) X = right;
      if (Y < 0.5) Y = 0.5; else if (Y > top) Y = top;
      const x0 = X | 0, y0 = Y | 0, s = X - x0, t = Y - y0, j = y0 * nx + x0;
      const w3 = s * t, w1 = s - w3, w2 = t - w3, w0 = 1 - s - w2;
      out[i] = f[j] * w0 + f[j + 1] * w1 + f[j + nx] * w2 + f[j + nx + 1] * w3 - a * own;
      out2[i] = g[j] * w0 + g[j + 1] * w1 + g[j + nx] * w2 + g[j + nx + 1] * w3 - b * own;
    }
  }

  // pushes the ink around x, y with the speed a, b
  function push(x, y, a, b, r) {
    live = true;
    calm = 0;
    const m = ceil(r * 3);
    for (let Y = max(1, floor(y - m)); Y <= min(ny - 2, y + m); Y++) for (let X = max(1, floor(x - m)); X <= min(nx - 2, x + m); X++) {
      const w = exp(-((X - x) ** 2 + (Y - y) ** 2) / (r * r)), i = Y * nx + X;
      u[i] += (a - u[i]) * w;
      v[i] += (b - v[i]) * w;
    }
  }

  function step(dt) {
    if (!live) return;
    calm += dt;
    const slow = exp(-dt * (calm > 0.5 ? 1.9 + min(6, (calm - 0.5) * 2.5) : 0.7)), back = exp(-dt * (calm < 0.25 ? 0.12 : min(3, (calm - 0.25) * 1.9)));
    for (let i = 0; i < n; i++) { u[i] *= slow; v[i] *= slow; }
    carry(u2, u, v2, v, dt, 0);
    let swap = u; u = u2; u2 = swap;
    swap = v; v = v2; v2 = swap;
    /* ink cannot be squeezed: find the pressure, on the black and the white squares of a chessboard in turn */
    for (let y = 1; y < ny - 1; y++) for (let i = y * nx + 1, e = i + nx - 2; i < e; i++) q[i] = 0.125 * (u[i + 1] - u[i - 1] + v[i + nx] - v[i - nx]);
    for (let k = 0; k < 24; k++) for (let y = 1; y < ny - 1; y++) for (let r = y * nx, i = r + 1 + ((y + k) & 1), e = r + nx - 1; i < e; i += 2)
      p[i] += ((p[i - 1] + p[i + 1] + p[i - nx] + p[i + nx]) * 0.25 - q[i] - p[i]) * 1.6;
    for (let y = 1; y < ny - 1; y++) for (let i = y * nx + 1, e = i + nx - 2; i < e; i++) {
      u[i] -= 0.5 * (p[i + 1] - p[i - 1]);
      v[i] -= 0.5 * (p[i + nx] - p[i - nx]);
    }
    carry(dx2, dx, dy2, dy, dt, 1);
    swap = dx; dx = dx2; dx2 = swap;
    swap = dy; dy = dy2; dy2 = swap;
    let most = 0;
    for (let i = 0; i < n; i++) {
      const a = dx[i] *= back, b = dy[i] *= back, c = a * a + b * b;
      if (c > most) most = c;
    }
    if (most < 1e-4 && calm > 1) live = false;
  }

  return {
    push, step,
    get dx() { return dx; },
    get dy() { return dy; },
    get live() { return live; },
    still() { [u, v, dx, dy, p].forEach((a) => a.fill(0)); live = false; }
  };
}
