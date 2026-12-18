// Small maths helpers shared by the motion, the zoom and the tunnel.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const easeIO = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
export const mod = (i, n) => ((i % n) + n) % n;
export const hash = (n) => { const s = Math.sin(n) * 43758.5453123; return s - Math.floor(s); };

// complex numbers as [re, im], for the similarity transform of the zoom
export const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
export const cdiv = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
export function setM(el, lam, tr) {
  el.style.transform = "matrix(" + lam[0].toFixed(6) + "," + lam[1].toFixed(6) + "," + (-lam[1]).toFixed(6) + "," + lam[0].toFixed(6) + "," + tr[0].toFixed(2) + "," + tr[1].toFixed(2) + ")";
}
