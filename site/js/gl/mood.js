// The light outside, from how high the sun is and what the weather does: its colour, how strong it is and where it comes from,
// the haze in the distance, and whether the lamps are on.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, lerp, smooth } from "../util.js";

// by the height of the sun: the haze in the evening and in the morning, the colour and strength of the sun or the moon, the
// light of the sky with its strength, how much the light panels of the rooms count, and the lamps
const HOURS = [
  [-90, "#1b172b", "#1b172b", "#aab6f5", 0.8, "#6a70b4", 0.75, 0.13, 1],
  [-11, "#1d182d", "#1f1a30", "#aab6f5", 0.75, "#6a70b4", 0.75, 0.14, 1],
  [-6.5, "#3a2a45", "#3d3048", "#a79bd8", 0.35, "#7d6ea8", 0.85, 0.2, 1],
  [-3, "#7f4d5e", "#865a66", "#e0917f", 0.2, "#ab86a4", 0.95, 0.38, 0.95],
  [-1.21, "#985d64", "#9c6a70", "#f0967a", 0.5, "#ab86a4", 0.95, 0.42, 0.9],
  [-1.2, "#cf8f7c", "#dca79b", "#f0967a", 0.7, "#c39c9c", 0.9, 0.5, 0.75],
  [0.5, "#e2a07f", "#efbaa7", "#ff9c66", 1.15, "#d4a8a0", 0.7, 0.62, 0.6],
  [6, "#f1c9a2", "#f5d1c0", "#ffc08a", 2.0, "#e6cbb8", 0.4, 0.84, 0.2],
  [14, "#f4dec8", "#f4e1d5", "#ffe2c4", 2.4, "#f0e0d2", 0.15, 0.97, 0],
  [30, "#f4e7da", "#f4e7da", "#fffaf5", 2.5, "#ffffff", 0.06, 1, 0],
  [90, "#efebe2", "#efebe2", "#fffdf6", 2.8, "#ffffff", 0.06, 1.04, 0]
].map((h) => h.map((v) => (typeof v === "string" ? new THREE.Color(v) : v)));
const GREY = new THREE.Color("#d3cfd0"), WET = new THREE.Color("#b3afb5"), WHITE = new THREE.Color("#e6e3e6"), NIGHT = new THREE.Color("#2a2636"), CLOUD = new THREE.Color("#d9dfec");
const a = new THREE.Color(), b = new THREE.Color();
const FILL = 1.6, DAYS = 0.34, NIGHTS = 0.09;
const light = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

export const mood = () => ({ haze: new THREE.Color(), sun: new THREE.Color(), sky: new THREE.Color(), way: new THREE.Vector3(4.5, 7.5, 8), power: 2.5, glow: 0, panels: 1, lamps: 0, hard: 1, thick: 0 });

// fills `m` for what outside() in js/sky.js says
export function feel(m, o) {
  const k = Math.max(1, HOURS.findIndex((h) => h[0] > o.high)), p = HOURS[k - 1], q = HOURS[k], u = clamp((o.high - p[0]) / (q[0] - p[0])), mix = (i) => lerp(p[i], q[i], u);
  const side = o.morning ? 2 : 1, cover = smooth(o.cloud), day = o.dark ? 0.3 * smooth((o.high + 10) / 9) : 0.7 + 0.3 * smooth((o.high + 1.2) / 8);
  m.haze.copy(p[side]).lerp(q[side], u);
  /* clouds take the colour out of it */
  a.copy(GREY).lerp(WET, clamp(o.rain * 1.4)).lerp(WHITE, clamp(o.snow * 1.4 + o.lies * 0.4)).lerp(b.copy(NIGHT), 1 - day);
  if (day > 0.02 && day < 0.98) a.lerp(m.haze, 0.35);
  m.haze.lerp(a, cover * 0.78);
  m.sun.copy(p[3]).lerp(q[3], u).lerp(CLOUD, cover * 0.7);
  m.power = mix(4) * (1 - 0.74 * cover);
  m.sky.copy(p[5]).lerp(q[5], u).lerp(CLOUD, cover * 0.5 * day);
  m.glow = mix(6) * (1 - 0.15 * cover) + 0.9 * cover * day * (1 - 0.35 * o.rain);
  m.panels = mix(7) * (1 - (0.1 + 0.2 * o.rain) * cover);
  m.lamps = Math.max(mix(8), cover * (0.25 + 0.4 * o.rain) * (o.high < 30 ? 1 : 0.8));
  m.hard = 1 - 0.72 * cover;             // how dark shadows are
  m.thick = Math.max(o.fog, o.rain * 0.35, o.snow * 0.45);
  /* You look north: the sun comes up on your right and goes down on your left. It never gets behind the rooms, for then
     everybody in them would be dark, and never so low that a shadow has no end. The moon stands still. */
  const up = Math.max(0.36, Math.sin(Math.max(o.high, 0) * Math.PI / 180)), w = o.way * Math.PI / 180, x = clamp(Math.sin(w), -0.8, 0.8), z = Math.max(0.55, -Math.cos(w));
  if (o.high > -4.5) m.way.set(x * 0.9, up * 1.15, z).normalize(); else m.way.set(-0.42, 0.72, 0.62).normalize();
  m.way.multiplyScalar(11.8);
  /* An eye gets used to the light, and so does this: the ground stays bright enough for dark words until the sun has set, and
     from then on it is dark enough for light ones. `seen` is about how bright it is. */
  const ground = lerp(lerp(0.4, 0.42, o.green), o.dark ? 0.62 : 0.86, o.lies) * (1 - 0.3 * Math.min(1, o.rain * 1.6)), seen = 0.3 * ground * (m.power * light(m.sun) * m.way.y / 11.8 + m.glow * light(m.sky) + FILL * m.panels);
  const used = o.dark ? Math.min(1, NIGHTS / seen) : Math.max(1, DAYS * (1 - 0.24 * cover * Math.min(1, o.rain * 2 + 0.3)) / seen);
  m.power *= used;
  m.glow *= used;
  m.panels *= used;
  return m;
}
// `m` goes a part of the way to `to`
export function drift(m, to, k) {
  for (const c of ["haze", "sun", "sky"]) m[c].lerp(to[c], k);
  m.way.lerp(to.way, k);
  for (const n of ["power", "glow", "panels", "lamps", "hard", "thick"]) m[n] = lerp(m[n], to[n], k);
  return m;
}
