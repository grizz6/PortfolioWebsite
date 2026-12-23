// The dot of the i: a black glass marble with the web of the tunnel inside, and the way it bounces.
import * as THREE from "../vendor/three.module.min.js";
import { clamp } from "../util.js";

const TOUCH = 0.13;   // the part of a beat it spends on the ground
const GIVE = 0.14;    // how much it flattens there

let web;
function drawWeb() {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 1024; c.height = 512;
  x.fillStyle = "#12060a";
  x.fillRect(0, 0, 1024, 512);
  x.translate(256, 256);
  x.strokeStyle = "#f6e6df";
  x.lineWidth = 2.6;
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2 + 0.13;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 118, Math.sin(a) * 118); x.stroke();
  }
  [12, 26, 45, 70, 100].forEach((r, n) => {
    x.beginPath();
    for (let k = 0; k <= 4; k++) { const a = k * Math.PI / 2 + 0.785 + n * 0.1; x.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r); }
    x.stroke();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// `target` is a larger, unseen ball around it, so the marble is easy to click while it moves
export function marble(r) {
  web = web || drawWeb();
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), new THREE.MeshPhysicalMaterial({ map: web, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }));
  m.castShadow = true;
  m.target = new THREE.Mesh(new THREE.SphereGeometry(r * 1.7, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  m.add(m.target);
  return m;
}

// One bounce after another, for ever, each `beat` seconds long. n counts them, up is the height from 0 to
// 1, flat how far the marble is pressed together, and s runs from 0 to 1 while it is in the air.
export function bounce(t, beat) {
  const n = Math.floor(t / beat), k = t / beat - n;
  if (k < TOUCH) return { n, s: 0, up: 0, flat: Math.sin(Math.PI * k / TOUCH) * GIVE };
  const s = (k - TOUCH) / (1 - TOUCH);
  return { n, s, up: 4 * s * (1 - s), flat: 0 };
}

const REST = { n: 0, s: 0, up: 0, flat: 0 };

// Moves the marble back and forth between places a and b. `rise` is how far above the straight line
// between them it goes, `out` how far it comes towards you on the way. Returns the bounce, and which of
// the two places it stands on or has just left.
export function hop(ball, a, b, t, { beat = 1.35, rise = 0.5, out = 0, size = 1, still = false }) {
  const q = still ? REST : bounce(t, beat), back = q.n % 2 !== 0;
  const from = back ? b : a, to = back ? a : b;
  ball.position.lerpVectors(from, to, q.s);
  ball.position.y += q.up * rise;
  ball.position.z += q.up * out;
  ball.scale.set(1 + q.flat * 0.6, 1 - q.flat, 1).multiplyScalar(clamp(size, 0.001, 2));
  ball.rotation.z = -(back ? 1 - q.s : q.s) * Math.min(4, a.distanceTo(b)) * 1.1;   // it rolls through the air
  return { ...q, back };
}
