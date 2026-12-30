// People: thirteen of them, from the Rocketbox library (people/LICENSE-rocketbox.txt). people.bin has their bodies, in the
// pose they are kept in, and for each a performance of 14 to 24 seconds that goes round for ever: where the hips are and how
// far every bone has turned from the one it hangs on. people.webp has their clothes and faces on one sheet, so that they all
// share one material.
import * as THREE from "../vendor/three.module.min.js";
import { indoors } from "./lamps.js";
import { clamp, mod, smooth } from "../util.js";

const HANDS = [10, 14], HEAD = 6;        // which bones those are

async function sheet(blob) {
  try { return await createImageBitmap(blob, { premultiplyAlpha: "none" }); } catch (err) {     // a browser that does not know this
    const i = new Image();
    i.src = URL.createObjectURL(blob);
    await i.decode();
    return i;
  }
}
const FEW = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) < 2800 && window.innerWidth < window.innerHeight;      // a phone does with a smaller sheet
const get = async (name) => { const r = await fetch(`people/${name}`); if (!r.ok) throw new Error(name); return r; };
export async function prepare() {
  const [file, picture] = await Promise.all([get("people.bin").then((r) => r.arrayBuffer()), get(FEW ? "people-small.webp" : "people.webp").then((r) => r.blob()).then(sheet)]);
  return { file, picture };
}

// Returns make(name), a person with .place(x, z, turn, start), where it is at home and how far on it begins, and
// .step(t, busy, look), which puts it where it is at a time, also away from home if it walks. `busy` is how much the hands
// tap, as on a keyboard; `look`, 0 to 1, how much it turns to you. After a step .mouth and .front say where its mouth is and
// which way its face points, in the space that it stands in. .steps has every place where a foot comes down in its .long
// seconds, the middle of the foot and the first moment it is flat: [x, z, turn, t].
export function crowd({ file, picture }) {
  const long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))), start = 4 + long, UP = head.up, B = UP.length, WIDE = 7 + (B - 2) * 3;
  const map = new THREE.Texture(picture);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.82, envMapIntensity: 1.6, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.22, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  indoors(material);

  function body(p) {
    const n = p.n, at = (kind, name, count) => new kind(file, start + p[name], count);
    const from = at(Uint16Array, "pos", n * 3), turn = at(Int8Array, "normal", n * 3), bone = at(Uint8Array, "bone", n * 3), weight = at(Uint8Array, "weight", n * 2);
    const place = new Float32Array(n * 3), normal = new Int8Array(n * 4), ids = new Uint8Array(n * 4), share = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        place[i * 3 + k] = p.min[k] + from[i * 3 + k] / 65535 * p.size[k];
        normal[i * 4 + k] = turn[i * 3 + k];
        ids[i * 4 + k] = bone[i * 3 + k];
      }
      share[i * 4 + 1] = weight[i * 2];
      share[i * 4 + 2] = weight[i * 2 + 1];
      share[i * 4] = 255 - share[i * 4 + 1] - share[i * 4 + 2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(place, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute("uv", new THREE.BufferAttribute(at(Uint16Array, "uv", n * 2), 2, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(ids, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(share, 4, true));
    g.setIndex(new THREE.BufferAttribute(at(Uint16Array, "index", p.i), 1));
    return g;
  }

  // these are used by all, one after the other
  const v = new Float64Array(WIDE), Q = new Float64Array(B * 4), P = new Float64Array(B * 3), r = new Float64Array(4);
  // the turn in Q at a becomes: `r`, after the turn at b
  const join = (a, b) => {
    const x = Q[b], y = Q[b + 1], z = Q[b + 2], w = Q[b + 3];
    Q[a] = w * r[0] + x * r[3] + y * r[2] - z * r[1];
    Q[a + 1] = w * r[1] - x * r[2] + y * r[3] + z * r[0];
    Q[a + 2] = w * r[2] + x * r[1] - y * r[0] + z * r[3];
    Q[a + 3] = w * r[3] - x * r[0] - y * r[1] - z * r[2];
  };
  // r from a turn by x, y, z: the axis, as long as the angle
  const turned = (x, y, z) => { const a = Math.hypot(x, y, z), s = a > 1e-7 ? Math.sin(a / 2) / a : 0.5; r[0] = x * s; r[1] = y * s; r[2] = z * s; r[3] = Math.cos(a / 2); };
  // the turn at a, after a turn `up` round the axis (ax, 0, az) and then `yaw` round y
  const after = (a, yaw, up, ax, az) => {
    const s = Math.sin(up / 2), c = Math.cos(up / 2), S = Math.sin(yaw / 2), C = Math.cos(yaw / 2), x = C * ax * s + S * az * s, y = S * c, z = C * az * s - S * ax * s, w = C * c, i = Q[a], j = Q[a + 1], k = Q[a + 2], l = Q[a + 3];
    Q[a] = w * i + x * l + y * k - z * j;
    Q[a + 1] = w * j - x * k + y * l + z * i;
    Q[a + 2] = w * k + x * j - y * i + z * l;
    Q[a + 3] = w * l - x * i - y * j - z * k;
  };

  return (name) => {
    const p = head.people.find((q) => q.id === name), F = p.f, move = new Int16Array(file, start + p.move, F * WIDE), J = p.joints, share = p.look || [];
    const m = new THREE.SkinnedMesh(body(p), material), bones = new THREE.Skeleton(Array.from({ length: B + 1 }, () => new THREE.Bone()), Array.from({ length: B + 1 }, () => new THREE.Matrix4()));
    bones.computeBoneTexture();
    bones.update = () => {};               // step() has done it
    m.bindMode = THREE.DetachedBindMode;
    m.bind(bones, new THREE.Matrix4());
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    const home = { x: 0, z: 0, turn: 0, start: 0, c: 1, s: 0 };
    m.mouth = new THREE.Vector3();
    m.front = new THREE.Vector3(0, 0, 1);
    m.long = F / head.fps;
    m.steps = [];
    m.place = (x, z, turn, start = 0) => {
      Object.assign(home, { x, z, turn, start, c: Math.cos(turn), s: Math.sin(turn) });
      m.steps = (p.steps || []).map(([a, b, y, t]) => [x + a * home.c + b * home.s, z + b * home.c - a * home.s, turn + y, mod(t - start, m.long)]).sort((a, b) => a[3] - b[3]);
      m.step(0);
      return m;
    };
    // how the bones turn, and with `yaw` and `up` how it turns to you, a share in each bone
    const pose = (yaw, up, ax, az) => {
      turned(v[4], v[5], v[6]);
      Q[0] = Q[4] = r[0]; Q[1] = Q[5] = r[1]; Q[2] = Q[6] = r[2]; Q[3] = Q[7] = r[3];
      for (let i = 2; i < B; i++) {
        const k = 1 + i * 3;
        turned(v[k], v[k + 1], v[k + 2]);
        join(i * 4, UP[i] * 4);
        const s = share[i];
        if (s && (yaw || up)) after(i * 4, yaw * s, up * s, ax, az);
      }
    };
    // between two pictures of the movement it goes along a curve through the four around them
    m.step = (t, busy = 0, look = 0) => {
      const own = mod(t + home.start, m.long), at = own * head.fps, f = Math.min(F - 1, Math.floor(at)), u = at - f, u2 = u * u, u3 = u2 * u, out = bones.boneMatrices;
      const a = (2 * u2 - u - u3) / 2, c = (4 * u2 + u - 3 * u3) / 2, d = (u3 - u2) / 2, A = mod(f - 1, F) * WIDE, C = f * WIDE, D = (f + 1) % F * WIDE, E = (f + 2) % F * WIDE;
      for (let k = 0; k < WIDE; k++) {
        const now = move[C + k];
        let x = move[A + k] - now, y = move[D + k] - now, z = move[E + k] - now;
        if (k === 3) { x = x << 16 >> 16; y = y << 16 >> 16; z = z << 16 >> 16; }        // where it turns: the short way round
        v[k] = (now + x * a + y * c + z * d) / 1e4;
      }
      const yaw = v[3] * 1e4 / 32768 * Math.PI;
      m.position.x = home.x + v[0] * home.c + v[2] * home.s;
      m.position.z = home.z + v[2] * home.c - v[0] * home.s;
      m.rotation.y = home.turn + yaw;
      pose(0, 0, 0, 0);
      const h = HEAD * 4;
      let fx = 2 * (Q[h] * Q[h + 2] + Q[h + 1] * Q[h + 3]), fy = 2 * (Q[h + 1] * Q[h + 2] - Q[h] * Q[h + 3]), fz = 1 - 2 * (Q[h] * Q[h] + Q[h + 1] * Q[h + 1]);
      const face = Math.atan2(fx, fz);
      if (look > 0 && share.length) {      // to you, as far as a neck goes, and not when it has its back to you
        const off = mod(-(m.rotation.y + face) + Math.PI, Math.PI * 2) - Math.PI, far = Math.abs(off), k = look * (1 - smooth((far - 1.9) / 0.7));
        pose(Math.sign(off) * Math.min(far, share[0]) * k, clamp(Math.asin(clamp(fy, -1, 1)) - 0.16, -0.7, 0.7) * k, Math.cos(face), -Math.sin(face));
        const to = face + Math.sign(off) * Math.min(far, share[0]) * k;
        after(h, 0, -0.7 * k * Math.asin(clamp(2 * (Q[h] * Q[h + 1] + Q[h + 2] * Q[h + 3]), -1, 1)), Math.sin(to), Math.cos(to));     // and the head comes upright
        fx = 2 * (Q[h] * Q[h + 2] + Q[h + 1] * Q[h + 3]); fy = 2 * (Q[h + 1] * Q[h + 2] - Q[h] * Q[h + 3]); fz = 1 - 2 * (Q[h] * Q[h] + Q[h + 1] * Q[h + 1]);
      }
      let tap = 0;
      if (busy && p.taps) for (let i = 0; i < p.taps.length; i++) tap = Math.max(tap, busy * smooth((own - p.taps[i][0]) * 3) * smooth((p.taps[i][1] - own) * 3));
      for (let i = 0; i < B; i++) {
        const q = i * 4, x = Q[q], y = Q[q + 1], z = Q[q + 2], w = Q[q + 3], o = i * 16, n = i * 3, jx = J[n], jy = J[n + 1], jz = J[n + 2], g = UP[i];
        if (g < 0) { P[0] = P[2] = 0; P[1] = v[1]; } else {
          const e = g * 16, b = g * 3;
          P[n] = out[e] * jx + out[e + 4] * jy + out[e + 8] * jz + out[e + 12];
          P[n + 1] = out[e + 1] * jx + out[e + 5] * jy + out[e + 9] * jz + out[e + 13];
          P[n + 2] = out[e + 2] * jx + out[e + 6] * jy + out[e + 10] * jz + out[e + 14];
        }
        if (tap && (i === HANDS[0] || i === HANDS[1])) P[n + 1] += tap * Math.max(0, Math.sin(t * (i === HANDS[0] ? 17 : 21) + Math.sin(t * 3) * 2));
        const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y + z * w), r2 = 2 * (x * z - y * w), r4 = 2 * (x * y - z * w), r5 = 1 - 2 * (x * x + z * z), r6 = 2 * (y * z + x * w), r8 = 2 * (x * z + y * w), r9 = 2 * (y * z - x * w), r10 = 1 - 2 * (x * x + y * y);
        out[o] = r0; out[o + 1] = r1; out[o + 2] = r2; out[o + 3] = 0;
        out[o + 4] = r4; out[o + 5] = r5; out[o + 6] = r6; out[o + 7] = 0;
        out[o + 8] = r8; out[o + 9] = r9; out[o + 10] = r10; out[o + 11] = 0;
        out[o + 12] = P[n] - (r0 * jx + r4 * jy + r8 * jz); out[o + 13] = P[n + 1] - (r1 * jx + r5 * jy + r9 * jz); out[o + 14] = P[n + 2] - (r2 * jx + r6 * jy + r10 * jz); out[o + 15] = 1;
      }
      // what a hand only holds at times is with the hand then, and nowhere else
      const from = HANDS[1] * 16, to = B * 16;
      let held = 0;
      if (p.held) for (let i = 0; i < p.held.length; i++) if (own >= p.held[i][0] && own < p.held[i][1]) held = 1;
      for (let i = 0; i < 16; i++) out[to + i] = i === 15 ? 1 : out[from + i] * held;
      bones.boneTexture.needsUpdate = true;
      const e = HEAD * 16, x = p.mouth[0], y = p.mouth[1], z = p.mouth[2], c1 = Math.cos(m.rotation.y), s1 = Math.sin(m.rotation.y), mx = out[e] * x + out[e + 4] * y + out[e + 8] * z + out[e + 12], mz = out[e + 2] * x + out[e + 6] * y + out[e + 10] * z + out[e + 14];
      m.mouth.set(m.position.x + mx * c1 + mz * s1, m.position.y + out[e + 1] * x + out[e + 5] * y + out[e + 9] * z + out[e + 13], m.position.z + mz * c1 - mx * s1);
      m.front.set(fx * c1 + fz * s1, fy, fz * c1 - fx * s1);
    };
    m.step(0);
    return m;
  };
}
