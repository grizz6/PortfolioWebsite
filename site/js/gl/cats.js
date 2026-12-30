// Cats of ten kinds, from one sculpted body with 29 bones: chubby or thin, with long fur, short fur or none, and a coat of
// their own. The fur lies over the body in layers. What they can do is worked out once, frame by frame, and kept in a
// picture, so that all of them together cost four draws.
import * as THREE from "../vendor/three.module.min.js";
import { thrift } from "../pace.js";
const { sin, cos, PI, min, max, abs, hypot, atan2, acos } = Math, TAU = PI * 2, rad = PI / 180;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, mod = (a, n) => ((a % n) + n) % n;
const sm = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };

let data, tale;
export async function prepare() {
  if (data) return;
  const r = await fetch("cats/cat.bin");
  if (!r.ok) throw new Error("could not load the cat");
  const file = await r.arrayBuffer(), long = new DataView(file).getUint32(0, true);
  data = { file, start: 4 + long, head: JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) };
}

/* ---------- the kinds ---------- */
// `form` is how round the body is, how long the fur, how large the head and how much taller the ears; `coat` the hair, its
// darker stripes and how strong those are; `mark` a third colour and where it goes: 1 on the face, the ears, the paws and the
// tail, 2 on the bib, the paws and the muzzle, 3 in patches. Those that are `dark` have a dark nose. `eyes` is their colour.
const KINDS = {
  ginger: { form: [0.33, 1.05, 1.13, -0.08], coat: ["#f2a552", "#c46222", 1], mark: ["#fff1df", 2] },            // the chubby one
  siamese: { form: [-0.085, 0.5, 0.95, 0.24], coat: ["#f7e8d6", "#e9d2b6", 0.3], mark: ["#4a322b", 1], eyes: "#4aa3e8" },
  british: { form: [0.25, 0.85, 1.17, -0.12], coat: ["#a7a3ad", "#8d8995", 0.4], eyes: "#ff9a2a" },
  black: { form: [-0.05, 0.7, 1, 0.08], coat: ["#40322f", "#2c211f", 0.5], dark: true },
  persian: { form: [0.2, 1.5, 1.12, -0.2], coat: ["#fff3e6", "#f3d9bd", 0.4], eyes: "#e8842a" },
  tuxedo: { form: [0.1, 0.9, 1.04, 0], coat: ["#463835", "#30251f", 0.5], mark: ["#fff6ee", 2], eyes: "#a9c94a", dark: true },
  calico: { form: [0.06, 1.05, 1.03, 0], coat: ["#fff3e8", "#fff3e8", 0], mark: ["#ee8f3c", 3], eyes: "#d9b23a" },
  sphynx: { form: [-0.1, 0, 0.98, 0.4], coat: ["#d99d88", "#b87768", 0.6], eyes: "#7fc4c9" },
  coon: { form: [0.12, 1.4, 1.06, 0.2], coat: ["#c79a6b", "#5c3a24", 1], mark: ["#fbe9d6", 2], eyes: "#c8c04a" },
  russian: { form: [-0.06, 0.6, 0.98, 0.14], coat: ["#8f97a6", "#7a8292", 0.3], eyes: "#8fd05a" }
};

const NAMES = Object.keys(KINDS);
// the same for the programs, five times four numbers for each
const looks = () => Object.values(KINDS).flatMap(({ form, coat, mark, eyes, dark }) => {
  const four = (c, w) => new THREE.Vector4(...new THREE.Color(c).toArray(), w);
  return [new THREE.Vector4(...form), four(coat[0], coat[2]), four(coat[1], dark ? 1 : 0), mark ? four(...mark) : four("#000000", 0), eyes ? four(eyes, 1) : four("#000000", 0)];
});

/* ---------- how they move: seen from the side, x to the nose, y up; every bone is put where it belongs ---------- */
export const LOW = new Set(["lie", "lounge", "curl", "doze"]);
const ONCE = new Set(["leap", "stretch"]);       // these have an end
const FPS = 24, B = 29, NECK = [1.72, 2.72, 0];
const LIMB = [/^(lumbar|thorax|neck|head|scap|arm|fore|hand|ftoe)/, /^(thorax|neck|head|scap|arm|fore|hand|ftoe)/, /^(neck|head)/, /^head/];      // what moves with each part of the back
const FAT = { pelvis: 1.12, lumbar: 1.22, thorax: 1.14, neck: 1.12, thighL: 1.1, thighR: 1.1, armL: 1.1, armR: 1.1 };
function rig() {
  const Bn = data.head.bones, rest = {}, bones = Array.from({ length: B }, () => new THREE.Matrix4()), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
  for (const k in Bn) { const [i, a, b] = Bn[k]; rest[k] = { i, a, b, w: atan2(b[1] - a[1], b[0] - a[0]), l: hypot(b[0] - a[0], b[1] - a[1]) }; }
  let plump = null;
  const put = (k, p, w) => { const r = rest[k], f = (plump && plump[k]) || FAT[k] || 1, mid = k.endsWith("L") ? 0.3 : k.endsWith("R") ? -0.3 : 0; bones[r.i].makeTranslation(p[0], p[1], mid).multiply(m1.makeRotationZ(w)).multiply(m1.makeScale(1, f, f)).multiply(m1.makeRotationZ(-r.w)).multiply(m2.makeTranslation(-r.a[0], -r.a[1], -mid)); return [p[0] + cos(w) * r.l, p[1] + sin(w) * r.l]; };
  const carry = (k, p) => { const e = bones[rest[k].i].elements; return [e[0] * p[0] + e[4] * p[1] + e[12], e[1] * p[0] + e[5] * p[1] + e[13]]; };
  const knee = (a, c, l1, l2, s) => { const d = hypot(c[0] - a[0], c[1] - a[1]), w = atan2(c[1] - a[1], c[0] - a[0]), D = clamp(d, abs(l1 - l2) + 0.02, (l1 + l2) * 0.998), k = acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)) * s; return [a[0] + cos(w + k) * l1, a[1] + sin(w + k) * l1]; };
  const near = (h, p, m) => { const d = hypot(p[0] - h[0], p[1] - h[1]); return d > m ? [h[0] + (p[0] - h[0]) * m / d, h[1] + (p[1] - h[1]) * m / d] : p; };
  // back: [x, y] of the root of the tail, then how the pelvis, the loins, the chest and the neck lean, and the head;
  // hind, fore: for left and right [x, y of the paw, how the foot above it stands, how the toes lie]
  const pose = (o) => {
    plump = o.fat;
    const joint = [put("pelvis", o.at, o.p)];
    for (const [k, w] of [["lumbar", o.l], ["thorax", o.t], ["neck", o.n]]) joint.push(put(k, joint.at(-1), w));
    put("head", joint[3], o.h || 0);
    let t = carry("pelvis", rest.tail0.a), z = 0; q.identity(); va.set(-1, 0, 0);
    for (let i = 0; i < 6; i++) { const d = o.tail(i), r = rest["tail" + i]; vb.set(...d).normalize(); q.premultiply(q2.setFromUnitVectors(va, vb)); va.copy(vb); bones[r.i].makeTranslation(t[0], t[1], z).multiply(m1.makeRotationFromQuaternion(q)).multiply(m2.makeTranslation(-r.a[0], -r.a[1], 0)); t = [t[0] + vb.x * r.l, t[1] + vb.y * r.l]; z += vb.z * r.l; }
    ["L", "R"].forEach((k, j) => {
      { const [x, y, w, f] = o.hind[j], h = carry("pelvis", Bn["thigh" + k][1]), l3 = rest["foot" + k].l, l1 = rest["thigh" + k].l, l2 = rest["shin" + k].l, ho = near(h, [x + cos(w) * l3, y + sin(w) * l3], (l1 + l2) * 0.99), kn = knee(h, ho, l1, l2, 1);
        put("thigh" + k, h, atan2(kn[1] - h[1], kn[0] - h[0])); put("shin" + k, kn, atan2(ho[1] - kn[1], ho[0] - kn[0])); put("htoe" + k, put("foot" + k, ho, w + PI), f); }
      { const [x, y, w, f] = o.fore[j], a = carry("thorax", Bn["scap" + k][1]), sh = put("scap" + k, a, rest["scap" + k].w + (o.t - rest.thorax.w) * (o.free ?? 0.55) + clamp((x - a[0]) * 0.22, -0.3, 0.4)), l3 = rest["hand" + k].l, l1 = rest["arm" + k].l, l2 = rest["fore" + k].l, wr = near(sh, [x + cos(w) * l3, y + sin(w) * l3], (l1 + l2) * 0.99), el = knee(sh, wr, l1, l2, -1);
        put("arm" + k, sh, atan2(el[1] - sh[1], el[0] - sh[0])); put("fore" + k, el, atan2(wr[1] - el[1], wr[0] - el[0])); put("ftoe" + k, put("hand" + k, wr, w + PI), f); }
    });
    // `curl`: how far the loins, the chest, the neck and the head turn round the upright, to its right
    if (o.curl) for (let i = 3; i >= 0; i--) {
      const [x, y] = joint[i], e = m1.makeTranslation(x, y, 0).multiply(m2.makeRotationY(-o.curl[i])).multiply(m2.makeTranslation(-x, -y, 0));
      for (const k in rest) if (LIMB[i].test(k)) bones[rest[k].i].premultiply(e);
    }
    return bones;
  };
  const wave = (u, i, k = 0.25) => k * sin(TAU * u - i * 0.75) * (0.3 + i * 0.22);
  // sitting up at an edge, the tail hanging down behind
  const perch = (u) => {
    const b = 0.012 * sin(TAU * 2 * u), y = 0.62 + b, t = 63 * rad;
    return pose({ at: [-1.24, y - 0.1], p: 42 * rad, l: 60 * rad, t: t + b, n: 58 * rad + b * 2, h: 0.02, free: 0.35, fat: { pelvis: 1.45, lumbar: 1.42, thorax: 1.16, thighL: 1.35, thighR: 1.35 },
      hind: [[-0.12, 0.11, 178 * rad, 0], [-0.12, 0.11, 178 * rad, 0]], fore: [[0.36, 0.13, 100 * rad, 0], [0.42, 0.13, 100 * rad, 0]],
      tail: (i) => { const w = wave(u, i, 0.3); return i < 1 ? [-1, -0.35, 0.05] : i < 2 ? [-0.7, -0.9, w * 0.5] : [-0.12 + 0.05 * i, -1, w + (i > 4 ? 0.35 : 0)]; } });
  };
  // lying with its paws out in front
  const lie = (hang) => (u) => {
    const b = 0.018 * sin(TAU * 2 * u);
    return pose({ at: [-1.42, 0.84], p: 0.34, l: 0.12, t: 0.0 + b, n: 50 * rad + b, h: -0.02, free: 0, fat: { pelvis: 1.3, lumbar: 1.32, thorax: 1.2, thighL: 1.25, thighR: 1.25 },
      hind: [[-0.42, 0.11, 176 * rad, 0], [-0.42, 0.11, 176 * rad, 0]], fore: [[1.72, 0.12, 168 * rad, 0], [1.6, 0.12, 168 * rad, 0]],
      tail: hang ? (i) => { const w = wave(u, i, 0.34); return i < 1 ? [-1, -0.5, 0.1] : [-0.35 + 0.05 * i, -1, w]; } : (i) => [[-1, -0.55, 0.15], [-0.9, -0.1, 0.5], [-0.45, 0, 0.9], [0.3, 0, 1], [0.85, 0, 0.5], [1, 0.05 + max(0, wave(u, i, 0.4)), 0]][i] });
  };
  // asleep in a ring, its tail round its nose
  const curl = (u) => {
    const b = 0.022 * sin(TAU * 2 * u);
    return pose({ at: [-0.6, 0.8], p: 0.1, l: 0.04 + b, t: -0.14 - b, n: -0.26, h: -0.12, free: 0, curl: [0.75, 1.0, 0.7, 0.2], fat: { pelvis: 1.28, lumbar: 1.3 + b, thorax: 1.2 + b, thighL: 1.2, thighR: 1.2 },
      hind: [[0.72, 0.11, 178 * rad, 0], [0.6, 0.11, 178 * rad, 0]], fore: [[1.7, 0.12, 178 * rad, 0], [1.6, 0.12, 178 * rad, 0]],
      tail: (i) => [[-0.7, -0.75, 0.55], [-0.45, -0.5, 1], [-0.1, 0, 1], [0.15, 0, 1], [0.6, 0, 0.9], [1, 0.02, 0.5]][i] });
  };
  // asleep with its chin on its paws
  const doze = (u) => {
    const b = 0.024 * sin(TAU * 2 * u);
    return pose({ at: [-1.42, 0.82], p: 0.3, l: 0.1 + b, t: -0.12 - b, n: -0.12, h: -0.16, free: 0, fat: { pelvis: 1.3, lumbar: 1.34 + b, thorax: 1.2 + b, thighL: 1.25, thighR: 1.25 },
      hind: [[-0.42, 0.11, 176 * rad, 0], [-0.42, 0.11, 176 * rad, 0]], fore: [[1.95, 0.12, 176 * rad, 0], [1.85, 0.12, 176 * rad, 0]],
      tail: (i) => { const w = wave(u, i, 0.12); return i < 1 ? [-1, -0.5, 0.1] : [-0.35 + 0.05 * i, -1, w]; } });
  };
  // down in front, up behind, and slowly back again
  const stretch = (u) => {
    const k = sm(sin(PI * u) * 1.5), t = mix(-0.03, -0.62, k);
    return pose({ at: [mix(-1.42, -1.2, k), mix(2.1, 2.28, k)], p: mix(0.15, 0.1, k), l: mix(0.07, -0.42, k), t, n: mix(0.62, 0.42, k), h: mix(0, 0.12, k), free: 0.2,
      hind: [[-1.06, 0.13, 104 * rad, 0], [-1.06, 0.13, 104 * rad, 0]], fore: [[mix(1.02, 2.0, k), 0.13, mix(104, 150, k) * rad, 0], [mix(1.02, 1.86, k), 0.13, mix(104, 150, k) * rad, 0]],
      tail: (i) => { const a = PI - mix(0.1, 0.75, k) - i * mix(0.05, 0.12, k); return [cos(a), sin(a), wave(u * 2, i, 0.12)]; } });
  };
  // low on its paws, ready to jump
  const crouch = (u) => pose({ at: [-1.36, 1.24 + 0.02 * sin(TAU * u)], p: 0.2, l: 0.02, t: -0.12, n: 0.5, h: 0.1, free: 0.3, fat: { thighL: 1.25, thighR: 1.25 },
    hind: [[-0.86, 0.12, 128 * rad, 0], [-0.74, 0.12, 128 * rad, 0]], fore: [[1.15, 0.12, 120 * rad, 0], [1.27, 0.12, 120 * rad, 0]],
    tail: (i) => { const a = PI + 0.25 - i * 0.12; return [cos(a), sin(a), 0.5 * sin(TAU * u - i * 0.8) * (0.2 + i * 0.12)]; } });
  // in the air, from the push to the landing
  const leap = (u) => {
    const k = sm(u * 2.2) * (1 - sm(u * 2.4 - 1.35)), lean = mix(0.75, -0.55, sm(u));
    return pose({ at: [-1.32 * cos(lean), 2.2 - 1.32 * sin(lean) - 0.1], p: lean + 0.1, l: lean, t: lean - 0.08, n: lean * 0.45 + 0.42, h: lean * 0.25, free: 0.5,
      hind: [0, 0.12].map((o) => [mix(-1.0, -3.0, k) + o, mix(0.45, 1.5 - lean * 1.1, k), mix(110, 20, k) * rad, mix(0, -1.6, k)]), fore: [0, 0.16].map((o) => [mix(1.3, 2.75, k) + o, mix(0.5, 2.0 + lean * 1.3, k), mix(110, 185, k) * rad, mix(0, 0.3, k)]),
      tail: (i) => { const a = PI + lean * 0.6 - 0.12 * i * (1 - u) + 0.2 * u * i * 0.4; return [cos(a), sin(a), 0]; } });
  };
  return { perch: [perch, 5], lie: [lie(false), 7], lounge: [lie(true), 5], curl: [curl, 7], doze: [doze, 7], stretch: [stretch, 3.4], crouch: [crouch, 0.7], leap: [leap, 0.8] };
}
// every frame of everything, three texels a bone
function* movements() {
  const r = rig(), rows = {}, names = Object.keys(r);
  let total = 0;
  for (const n of names) { const f = Math.round(r[n][1] * FPS); rows[n] = { at: total, f, len: r[n][1] }; total += f; }
  const T = new Float32Array(total * B * 12);
  for (const n of names) for (let f = 0; f < rows[n].f; f++, f % 48 || (yield)) r[n][0](f / rows[n].f).forEach((m, b) => { const e = m.elements; T.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], ((rows[n].at + f) * B + b) * 12); });
  const tex = new THREE.DataTexture(T, B * 3, total, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  tale = { rows, tex };
}

/* ---------- the fur: a small block of hair roots that repeats: how near the closest hair is, its number, and soft clumps ---------- */
let block;
function* hairs() {
  const n = 64, g = 16, r = ((s) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; })(77), c = []; for (let i = 0; i < g * g * g; i++) c.push(r(), r(), r(), r());
  const g2 = 8, d = []; for (let i = 0; i < g2 ** 3; i++) d.push(r());
  const D = (x, y, z) => d[((z + g2) % g2 * g2 + (y + g2) % g2) * g2 + (x + g2) % g2], o = new Uint8Array(n * n * n * 4); let p = 0;
  for (let z = 0; z < n; z++, yield) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = (x + 0.5) / n * g, Y = (y + 0.5) / n * g, Z = (z + 0.5) / n * g, a = X | 0, b = Y | 0, e = Z | 0; let m = 9, id = 0;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = (((e + k + g) % g * g + (b + j + g) % g) * g + (a + i + g) % g) * 4, u = a + i + c[q] - X, v = b + j + c[q + 1] - Y, w = e + k + c[q + 2] - Z, l = u * u + v * v + w * w; if (l < m) { m = l; id = c[q + 3]; } }
    const U = (x + 0.5) / n * g2 - 0.5, V = (y + 0.5) / n * g2 - 0.5, W = (z + 0.5) / n * g2 - 0.5, i0 = Math.floor(U), j0 = Math.floor(V), k0 = Math.floor(W), fu = sm(U - i0), fv = sm(V - j0), fw = sm(W - k0), L = (k) => mix(mix(D(i0, j0, k), D(i0 + 1, j0, k), fu), mix(D(i0, j0 + 1, k), D(i0 + 1, j0 + 1, k), fu), fv);
    o[p++] = min(255, Math.sqrt(m) * 255); o[p++] = id * 255; o[p++] = mix(L(k0), L(k0 + 1), fw) * 255; o[p++] = 255;
  }
  const t = new THREE.Data3DTexture(o, n, n, n);
  t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  block = t;
}
// what takes a while and is needed only once, in pieces
export function* groom() {
  if (!block) yield* hairs();
  if (!tale) yield* movements();
}

// what every program of a cat starts with: the pose, the turn of the head, and the shape of the kind
const POSE = `uniform highp sampler2D uPose; in vec4 bi, bw; in vec4 aA, aB; in vec4 m0, m1, m2; in vec4 aLook, aSay; uniform vec4 uKind[${Object.keys(KINDS).length * 5}];
  #define kind(i) uKind[int(aB.w + .5) * 5 + i]
  #define form kind(0)
  mat4 row(int b, int r){ b *= 3; return mat4(texelFetch(uPose, ivec2(b, r), 0), texelFetch(uPose, ivec2(b + 1, r), 0), texelFetch(uPose, ivec2(b + 2, r), 0), vec4(0., 0., 0., 1.)); }
  mat4 whole(int r){ return row(int(bi.x), r) * bw.x + row(int(bi.y), r) * bw.y + row(int(bi.z), r) * bw.z + row(int(bi.w), r) * bw.w; }
  mat4 skin(){ mat4 a = whole(int(aA.x)) * (1. - aA.z) + whole(int(aA.y)) * aA.z; if (aA.w > .001) { mat4 b = whole(int(aB.x)) * (1. - aB.z) + whole(int(aB.y)) * aB.z; a = a * (1. - aA.w) + b * aA.w; } return transpose(a); }
  mat4 stand(){ return transpose(mat4(m0, m1, m2, vec4(0., 0., 0., 1.))); }
  float ofHead(){ vec4 h = vec4(equal(ivec4(bi), ivec4(4))); return dot(h, bw); }
  mat3 nod(){ float a = aLook.x, b = aLook.y, c = aLook.w; mat3 Y = mat3(cos(a), 0., -sin(a), 0., 1., 0., sin(a), 0., cos(a)), Z = mat3(cos(b), sin(b), 0., -sin(b), cos(b), 0., 0., 0., 1.), X = mat3(1., 0., 0., 0., cos(c), sin(c), 0., -sin(c), cos(c)); return Y * Z * X * form.z; }
  const vec3 NECK = vec3(${NECK.map((v) => v.toFixed(2)).join()});
  /* the lower jaw, as far down as it says */
  vec3 jaw(vec3 p, float w){ float k = aSay.x * w * smoothstep(2.615, 2.575, p.y) * smoothstep(2.02, 2.24, p.x), c = cos(k * .62), s = sin(k * .62); vec2 h = vec2(2.06, 2.6), d = p.xy - h; p.xy = h + vec2(d.x * c + d.y * s, d.y * c - d.x * s); return p; }
  /* more or less of it around the ribs and the belly, a little on the legs, and the ears */
  vec3 build(vec3 p, vec3 n, float w){
    float body = smoothstep(.95, 1.6, p.y) * smoothstep(-1.95, -1.35, p.x) * (1. - w), legs = (1. - smoothstep(.7, 1.3, p.y)) * smoothstep(.05, .3, p.y) * step(-1.8, p.x);
    p += n * form.x * (body * (1. - .72 * smoothstep(.0, .8, p.x)) + legs * .3 + w * .1 * (1. - smoothstep(3.05, 3.2, p.y)));
    p.y -= max(0., form.x) * .75 * body * smoothstep(2.3, 1.5, p.y) * smoothstep(1., .2, abs(p.x + .45));
    p.y += w * max(0., p.y - 3.12) * form.w * 1.6; return p; }`;
const LIGHT = "const vec3 KEY = normalize(vec3(-.42, .66, .7)), MOON = normalize(vec3(.35, .5, -.85)), FILL = normalize(vec3(.8, .1, .55));";
const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const OUT = "layout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n#include <common>\n";

const FUR = `${POSE} uniform int uLayers;
  in vec4 nor, gro, ext; out vec3 N, G, W, R, M; out float H, O, Len; flat out vec4 vTip, vDark, vMark; flat out float bare, say, awake;
  void main(){ float w = ofHead(); mat3 q = nod(), q1 = q / form.z; vec3 p0 = build(jaw(position, w), nor.xyz, w), n0 = mix(nor.xyz, q1 * nor.xyz, w), g0 = mix(gro.xyz, q1 * gro.xyz, w); p0 = mix(p0, q * (p0 - NECK) + NECK, w);
    float tail = smoothstep(-1.7, -2.3, position.x), ruff = smoothstep(.7, 1.2, position.x) * smoothstep(2.1, 1.6, position.x);
    mat4 st = stand(), m = st * skin(); mat3 r = mat3(m); float size = length(st[0].xyz), L = ext.x * .5 * form.y * (1. + max(0., form.y - 1.2) * (tail * 1.6 + ruff * .6)) * mix(1., min(1., 1.25 / max(1., form.y)), w); vec3 n = normalize(r * n0), g = normalize(r * g0 + 1e-4);
    float h = 1. - float(gl_InstanceID % uLayers) / float(uLayers - 1);       /* the outer layers come first: what they hide does not have to be drawn */ vec4 p = m * vec4(p0, 1.); p.xyz += (n * h * (.72 - .22 * h) + g * (h * .42 + h * h * .62)) * L * size;
    N = n; G = g; R = position; H = h; O = gro.w; M = ext.yzw; Len = L; vTip = kind(1); vDark = kind(2); vMark = kind(3); bare = step(form.y, .01); say = aSay.x; awake = aLook.z; vec4 ww = modelMatrix * p; W = ww.xyz; N = normalize(mat3(modelMatrix) * N); G = normalize(mat3(modelMatrix) * G); gl_Position = projectionMatrix * viewMatrix * ww; }`;

const COAT = `precision highp sampler3D; uniform sampler3D hair; in vec3 N, G, W, R, M; in float H, O, Len; flat in vec4 vTip, vDark, vMark; flat in float bare, say, awake; ${OUT} ${LIGHT}
  void main(){ float inside = smoothstep(.04, .2, say) * smoothstep(2.618, 2.606, R.y) * smoothstep(2.572, 2.584, R.y) * smoothstep(2.12, 2.2, R.x); if (H > 0. && inside > .3) discard;
    float cov = 1.; vec4 a = texture(hair, R * mix(3.1, 4.9, step(.15, M.z))), b = texture(hair, R * .62 + .37); float id = a.g, cl = b.b, len = clamp(.34 + .42 * id + .9 * (cl - .42), .16, 1.);
    if (H > 0.) { float k = H / len; if (k > 1. || Len < .004) discard; float th = .64 - .44 * k, w = max(fwidth(a.r), .02); cov = clamp((th - a.r) / w + .5, 0., 1.); if (cov < .3) discard; }
    float up = mix(H, 1., bare);
    vec3 n = normalize(N), v = normalize(cameraPosition - W), T = normalize(G + n * .55 + (vec3(id, fract(id * 7.3), fract(id * 13.7)) - .5) * .24);
    /* the coat: stripes, and the third colour where the kind has it */
    float stripe = smoothstep(.1, .75, sin(R.x * 8.5 + sin(R.y * 3. + R.z * 2.) * 1.1 + cl * 3.)) * smoothstep(1.1, 1.9, R.y); stripe = mix(stripe, .25, step(.15, M.z)) * vTip.w;
    vec3 col = mix(vTip.rgb, vDark.rgb, stripe); float black = vDark.w, wob = (cl - .45) * .5, paws = 1. - smoothstep(.45, .8, R.y + wob);
    if (vMark.w > 2.5) { float s = texture(hair, R * .115 + vec3(.31, .62, .17)).b, d = texture(hair, R * .1 + vec3(.77, .12, .55)).b; col = mix(col, vMark.rgb, smoothstep(.5, .54, s + wob * .12)); col = mix(col, vec3(.035, .024, .022), smoothstep(.53, .57, d + wob * .12)); col = mix(vec3(.9, .8, .7), col, smoothstep(.9, 1.5, R.y + wob)); }
    else if (vMark.w > 1.5) { float bib = smoothstep(.95, 1.25, R.x + wob * .3) * (1. - smoothstep(1.95, 2.2, R.y - max(0., R.x - 1.2) * .45 + wob * .3)), muzzle = smoothstep(2.18, 2.3, R.x - abs(R.z) * .5) * (1. - smoothstep(2.76, 2.88, R.y + abs(R.z) * 1.1)); col = mix(col, vMark.rgb, max(paws, max(bib, muzzle))); }
    else if (vMark.w > .5) { float face = smoothstep(2.02, 2.36, R.x - abs(R.z) * .35 + wob * .2) * step(2.2, R.y), ears = smoothstep(3.02, 3.16, R.y), tail = smoothstep(-1.55, -2.1, R.x + wob * .4); col = mix(col, vMark.rgb, max(max(face, ears), max(tail, 1. - smoothstep(.35, 1.15, R.y + wob * .5))) * .94); }
    col *= mix(.45, 1., up) * mix(.72 + .5 * id, 1., bare) * mix(2., 1., black + bare * (1. - black)); col *= 1. - bare * .1 * smoothstep(.45, .75, b.r + cl * .4);
    float ao = mix(.45, 1., up) * mix(.45, 1., O), nk = dot(n, KEY), nm = dot(n, MOON), dk = clamp(nk * .62 + .38, 0., 1.), dm = clamp(nm * .7 + .2, 0., 1.);
    vec3 hk = normalize(KEY + v), hf = normalize(FILL + v); float sk = dot(T, hk), sf = dot(T, hf), lit = clamp(nk + .35, 0., 1.);
    float s1 = pow(max(0., 1. - sk * sk), 42.) * lit, s2 = pow(max(0., 1. - sk * sk), 11.) * lit, s3 = pow(max(0., 1. - sf * sf), 16.) * clamp(dot(n, FILL) + .2, 0., 1.), edge = pow(1. - clamp(dot(n, v), 0., 1.), 2.6);
    vec3 x = col * (dk * vec3(1.18, 1.13, 1.08) + vec3(.3, .25, .25) + dm * .3) * ao;
    x += ao * mix(.35, 1., black) * (1. - bare) * (s1 * vec3(.2, .185, .17) * (.6 + id * .5) + s2 * vec3(.055, .045, .04) + s3 * vec3(.07, .026, .024));
    x += edge * ao * (clamp(nm + .6, 0., 1.) * vec3(.62, .5, .4) * mix(.25, .75, black) + clamp(-n.y + .2, 0., 1.) * vec3(.16, .02, .03)) * (.35 + .65 * H);
    vec3 nose = mix(vec3(.5, .2, .18), vec3(.075, .035, .034), black) * (.4 + dk) + pow(max(0., dot(n, hk)), 38.) * .16, ear = mix(vec3(.62, .3, .26), vec3(.13, .05, .043), black) * (.35 + dk * .8) * mix(.5, 1., O), lid = vec3(.012, .008, .008);
    x = mix(x, ear, smoothstep(.35, .95, M.z) * (1. - H * .75)); x = mix(x, lid, smoothstep(.25, .7, M.y) * mix(.25, 1., awake)); x = mix(x, nose, smoothstep(.2, .7, M.x));
    /* in its mouth: dark at the back, with a tongue */
    x = mix(x, mix(vec3(.16, .02, .035), vec3(.82, .3, .32), smoothstep(2.598, 2.588, R.y) * smoothstep(.1, .06, abs(R.z))) * (.45 + dk * .6), inside);
    gl_FragColor = vec4(x, 1.); ${END} }`;

// the eyes: a wet ball with an iris set behind the surface
const BALL = (eye, head) => `${POSE} in float side; uniform mat3 E[2]; out vec3 L, W, Nw, Lv; out float open; flat out vec4 tone, lid;
  void main(){ mat3 e = E[int(side)], q = nod(); vec3 c = vec3(${head[0] + eye.c[0]}, ${head[1] + eye.c[1]}, ${eye.c[2]} * (1. - 2. * side)); mat4 m = modelMatrix * stand() * skin(); vec3 mid = (m * vec4(q * (c - NECK) + NECK, 1.)).xyz; mat3 F = mat3(m) * q * e; float r = ${eye.r.toFixed(4)};
    L = position; vec3 w = mid + F * position * r; W = w; Nw = normalize(F * position); float k = dot(F[0], F[0]); Lv = transpose(F) * (cameraPosition - mid) / (k * r); open = aLook.z; tone = kind(4); lid = kind(3).w > .5 && kind(3).w < 1.5 ? kind(3) : kind(1); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const IRIS = `in vec3 L, W, Nw, Lv; in float open; flat in vec4 tone, lid; ${OUT} ${LIGHT}
  float hs(float x){ return fract(sin(x * 127.1) * 43758.5); } float ns(float x){ float i = floor(x), f = fract(x); return mix(hs(i), hs(i + 1.), f * f * (3. - 2. * f)); }
  void main(){ vec3 n = normalize(L), v = normalize(Lv - L), r = refract(-v, n, .75), p = n + r * (.28 / max(.25, -r.z)); vec2 q = p.xy; float d = length(q), a = atan(q.y, q.x), fib = ns(a * 22. + 3.) * .5 + ns(a * 51.) * .3 + ns(a * 9. + d * 6.) * .35;
    vec3 iris = mix(vec3(.62, .23, .012), vec3(1., .56, .06), smoothstep(.2, .72, d) * .7 + fib * .4); iris = mix(iris, tone.rgb * (.65 + .6 * smoothstep(.2, .72, d)), tone.a) * (.5 + .8 * fib); iris = mix(iris, iris * vec3(.6, .45, .4), smoothstep(.32, .18, d) * .6); iris *= 1. - smoothstep(.72, .88, d) * .96;
    float w = .13, sl = abs(q.y) > .62 ? 1. : smoothstep(0., .035, abs(q.x) / w - (1. - pow(abs(q.y) / .62, 2.))); iris *= sl * mix(.4, 1.2, smoothstep(.75, -.35, q.y));
    vec3 nw = normalize(Nw), vw = normalize(cameraPosition - W); float g = pow(max(0., dot(nw, normalize(KEY + vw))), 300.) * 2.4 + pow(max(0., dot(nw, normalize(FILL + vw))), 120.) * .22;
    vec3 z = iris * (.9 + .4 * max(0., dot(nw, FILL))) + g; /* the lids: they meet low on the eye, in a dark line that curves */
    float line = -.42 + .3 * L.x * L.x, up = L.y - mix(line, 1., open), low = mix(line, -1., open) - L.y, ld = max(up, low);
    vec3 skin = lid.rgb * (clamp(dot(nw, KEY) * .55 + .45, 0., 1.) + .16) * .8; skin = mix(vec3(.012, .008, .008), skin, smoothstep(.05, .2, ld) * smoothstep(.75, .3, open));
    z = mix(z, skin, smoothstep(-.03, .03, ld)); gl_FragColor = vec4(z, 1.); ${END} }`;

// whiskers: thin threads that hang a little
function whiskers(X) {
  const place = [], order = [];
  const hair = (a, b, sag, r) => {
    const m = 7, o = place.length / 3;
    for (let i = 0; i <= m; i++) {
      const u = i / m, q = [0, 1, 2].map((k) => mix(a[k], b[k], u)), w = r * (1 - u * 0.85);
      q[1] -= sag * u * u;
      for (let j = 0; j < 3; j++) place.push(q[0] + cos(j / 3 * TAU) * w * 0.7, q[1] + sin(j / 3 * TAU) * w, q[2] + cos(j / 3 * TAU) * w * 0.7);
    }
    for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) { const A = o + i * 3 + j, C = o + i * 3 + (j + 1) % 3; order.push(A, C, A + 3, C, C + 3, A + 3); }
  };
  const S = 1.12;
  for (const s of [1, -1]) [[-0.09, 0.62, 0.2], [-0.105, 0.72, 0.05], [-0.12, 0.74, -0.08], [-0.135, 0.66, -0.18]].forEach(([y, long, rise], i) =>
    hair([X[0] + (0.42 - i % 3 * 0.035) * S, X[1] + y * S, 0.115 * s * S], [X[0] + (0.42 - long * 0.62 + i * 0.02) * S, X[1] + (y + rise * 0.8) * S, (0.13 + long * 0.86) * s * S], 0.09, 0.009));
  return { place, order };
}

// shells: how many layers the fur has, and it does with fewer where drawing takes too long
export function clowder({ shells = 9 } = {}) {
  for (const all = groom(); !all.next().done;);
  const g = new THREE.Group(), list = [], { head, file, start } = data, lod = head.lod[1], { rows, tex } = tale;
  const at = (K, n, c) => new K(file, start + lod[n], c), own = {}, changing = [], shapes = [], Y = new THREE.Vector3(0, 1, 0);
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), back = new THREE.Quaternion();
  // a shape that is there once for every cat, or `per` times
  const each = (per) => {
    const geo = new THREE.InstancedBufferGeometry();
    for (const k in own) { const a = new THREE.InstancedBufferAttribute(own[k], 4, false, per); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); changing.push(a); }
    geo.instanceCount = 0;
    shapes.push([geo, per]);
    return geo;
  };
  const body = (per) => {
    const b = each(per), n = lod.n;
    b.setAttribute("position", new THREE.BufferAttribute(at(Float32Array, "pos", n * 3), 3));
    for (const [k, K] of [["nor", Int8Array], ["gro", Int8Array], ["bw", Uint8Array], ["ext", Uint8Array]]) b.setAttribute(k, new THREE.BufferAttribute(at(K, k, n * 4), 4, true));
    b.setAttribute("bi", new THREE.BufferAttribute(at(Uint8Array, "bi", n * 4), 4));
    b.setIndex(new THREE.BufferAttribute(at(Uint16Array, "idx", lod.i), 1));
    return b;
  };
  // all of it moves with the head
  const onHead = (geo, n) => {
    geo.setAttribute("bi", new THREE.BufferAttribute(new Float32Array(n * 4).fill(4), 4));
    geo.setAttribute("bw", new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    return geo;
  };
  const program = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader, fragmentShader });

  return Object.assign(g, {
    cats: list,
    add(o) {
      const p = { kind: "black", clip: "perch", mix: 0, over: 0.35, t: 0, x: 0, y: 0, z: 0, turn: 0, size: 1, yaw: 0, nod: 0, tilt: 0, say: 0, shut: 0, blink: Math.random() * 6, far: false, ...o };
      p.was = p.clip;
      p.t0 = p.t;
      p.play = (c, over = 0.35) => {
        if (c === p.clip) return;
        Object.assign(p, { was: p.clip, t0: p.t, clip: c, t: ONCE.has(c) ? 0 : p.t, mix: 1, over });
      };
      list.push(p);
      return p;
    },
    build() {
      for (const k of ["m0", "m1", "m2", "aA", "aB", "aLook", "aSay"]) own[k] = new Float32Array(list.length * 4);
      const pose = { uPose: { value: tex }, uKind: { value: looks() } }, layers = [shells, Math.ceil(shells * 0.58)], furs = layers.map((n) => body(n)), uLayers = { value: shells }, coat = new THREE.Mesh(furs[0], program({ ...pose, hair: { value: block }, uLayers }, FUR, COAT));
      g.thin = (on) => { const k = on ? 1 : 0; coat.geometry = furs[k]; uLayers.value = layers[k]; };

      /* its shadow: only the body */
      const dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), none = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), START = POSE.replace(/\bin vec4/g, "attribute vec4") + "\nattribute vec4 nor;";
      const dyed = (m, key, main) => {
        m.onBeforeCompile = (s) => { Object.assign(s.uniforms, pose); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + START).replace("#include <begin_vertex>", main); };
        m.customProgramCacheKey = () => key;
      };
      dyed(dark, "cat-shadow", "float hw = ofHead(); vec3 pb = build(position, nor.xyz, hw), transformed = (stand() * skin() * vec4(mix(pb, nod() * (pb - NECK) + NECK, hw), 1.)).xyz;");
      dyed(none, "cat-nothing", "vec3 transformed = vec3(0.);");
      const shade = new THREE.Mesh(body(1), none);
      shade.customDepthMaterial = dark;
      shade.castShadow = true;

      const ball = new THREE.SphereGeometry(1, 22, 16), n = ball.attributes.position.count, eg = onHead(each(1), n * 2), place = new Float32Array(n * 6), side = new Float32Array(n * 2), order = [], axes = [];
      for (const s of [0, 1]) {
        place.set(ball.attributes.position.array, s * n * 3);
        side.fill(s, s * n, s * n + n);
        for (const j of ball.index.array) order.push(j + s * n);
        const d = head.eye.d, o = new THREE.Object3D();
        o.lookAt(d[0] + 0.25, d[1], d[2] * (s ? -1 : 1) * 0.75);
        o.updateMatrix();
        axes.push(new THREE.Matrix3().setFromMatrix4(o.matrix));
      }
      eg.setAttribute("position", new THREE.BufferAttribute(place, 3));
      eg.setAttribute("side", new THREE.BufferAttribute(side, 1));
      eg.setIndex(order);
      const eyes = new THREE.Mesh(eg, program({ ...pose, E: { value: axes } }, BALL(head.eye, head.head), IRIS));

      const w = whiskers(head.head), wg = onHead(each(1), w.place.length / 3);
      wg.setAttribute("position", new THREE.Float32BufferAttribute(w.place, 3));
      wg.setIndex(w.order);
      const whisk = new THREE.Mesh(wg, program(pose, `${POSE} void main(){ gl_Position = projectionMatrix * modelViewMatrix * stand() * skin() * vec4(nod() * (position - NECK) + NECK, 1.); }`, `${OUT} void main(){ gl_FragColor = vec4(.8, .7, .62, 1.); ${END} }`));
      for (const m of [coat, shade, eyes, whisk]) { m.frustumCulled = false; THREE.Object3D.prototype.add.call(g, m); }
      return g;
    },
    // turns a head towards a point of the space the cats are in
    aim(p, x, y, z, e, k = 1) {
      const lying = LOW.has(p.clip);
      V.set(x - p.x, y - p.y, z - p.z).applyQuaternion(back.setFromAxisAngle(Y, p.turn).invert()).divideScalar(p.size);
      V.y -= lying ? 1.9 : 2.9;
      V.x -= lying ? 1.9 : 0.4;
      p.yaw += (clamp(-atan2(V.z, V.x), -1.25, 1.25) * k - p.yaw) * e;
      p.nod += (clamp(atan2(V.y, hypot(V.x, V.z)), -0.6, 0.7) * k - p.nod) * e;
    },
    tick(dt) {
      const put = (o, i, clip, t, w) => {
        const r = rows[clip], once = ONCE.has(clip), f = (once ? min(t / r.len, 0.999) : mod(t / r.len, 1)) * r.f, a = Math.floor(f);
        o[i] = r.at + a;
        o[i + 1] = r.at + (once ? min(a + 1, r.f - 1) : (a + 1) % r.f);
        o[i + 2] = f - a;
        o[i + 3] = w;
      };
      g.thin(thrift.on);
      let i = 0;
      list.forEach((p) => {
        p.t += dt;
        if (p.mix > 0) { p.mix = max(0, p.mix - dt / p.over); p.t0 += dt; }
        p.blink -= dt;
        if (p.blink < -0.2) p.blink = 2 + Math.random() * 5;
        if (p.far) return;               // only those you can see are drawn
        put(own.aA, i, p.clip, p.t, sm(p.mix));
        if (p.mix > 0) put(own.aB, i, p.was, p.t0, 0);
        own.aB[i + 3] = NAMES.indexOf(p.kind);
        const e = M.compose(P.set(p.x, p.y, p.z), Q.setFromAxisAngle(Y, p.turn), S.setScalar(p.size)).elements;
        own.m0.set([e[0], e[4], e[8], e[12]], i);
        own.m1.set([e[1], e[5], e[9], e[13]], i);
        own.m2.set([e[2], e[6], e[10], e[14]], i);
        own.aLook.set([p.yaw, p.nod, min(1 - p.shut, p.blink < 0 ? abs(p.blink / 0.1 + 1) : 1), p.tilt], i);
        own.aSay[i] = p.say;
        i += 4;
      });
      for (const [geo, per] of shapes) geo.instanceCount = i / 4 * per;
      for (const a of changing) a.needsUpdate = true;
    }
  });
}
