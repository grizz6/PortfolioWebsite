// People: thirteen of them, from the Rocketbox library (people/LICENSE-rocketbox.txt). people.bin has their bodies, in the pose
// they are kept in, and for each a movement of a few seconds that goes round for ever; people.webp has their clothes and
// faces on one sheet, so that they all share one material.
import * as THREE from "../vendor/three.module.min.js";
import { mod } from "../util.js";

const HANDS = [10, 14];                  // which bones those are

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

// Returns make(name), a person with .step(t, busy); `busy` is how much the hands tap, as on a keyboard.
export function crowd({ file, picture }) {
  const long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))), start = 4 + long, B = head.bones;
  const map = new THREE.Texture(picture);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.82, envMapIntensity: 1.6, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.22, alphaTest: 0.42, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });

  function body(p) {
    const n = p.n, at = (kind, name, count) => new kind(file, start + p[name], count);
    const from = at(Uint16Array, "pos", n * 3), turn = at(Int8Array, "normal", n * 3), bone = at(Uint8Array, "bone", n * 3), weight = at(Uint8Array, "weight", n * 2);
    const place = new Float32Array(n * 3), normal = new Int8Array(n * 4), ids = new Uint8Array(n * 4), share = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        place[i * 3 + k] = p.min[k] + from[i * 3 + k] / 65535 * p.size[k] - (k === 1 ? p.low : 0);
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

  return (name) => {
    const p = head.people.find((q) => q.id === name), F = p.f, move = new Int16Array(file, start + p.move, F * B * 7), v = new Float32Array(7);
    const m = new THREE.SkinnedMesh(body(p), material), bones = new THREE.Skeleton(Array.from({ length: B }, () => new THREE.Bone()), Array.from({ length: B }, () => new THREE.Matrix4()));
    bones.computeBoneTexture();
    bones.update = () => {};               // step() has done it
    m.bindMode = THREE.DetachedBindMode;
    m.bind(bones, new THREE.Matrix4());
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    // between two pictures of the movement it goes along a curve through the four around them
    m.step = (t, busy = 0) => {
      const at = mod(t * head.fps, F), f = Math.floor(at), u = at - f, u2 = u * u, u3 = u2 * u, out = bones.boneMatrices;
      const a = (2 * u2 - u - u3) / 2, b = (3 * u3 - 5 * u2 + 2) / 2, c = (4 * u2 + u - 3 * u3) / 2, d = (u3 - u2) / 2;
      const A = mod(f - 1, F) * B * 7, C = f % F * B * 7, D = (f + 1) % F * B * 7, E = (f + 2) % F * B * 7;
      for (let i = 0; i < B; i++) {
        for (let k = 0; k < 7; k++) {
          const o = i * 7 + k, p1 = move[C + o], near = (q) => (k < 4 && turned(move, C + i * 7, q + i * 7) ? -move[q + o] : move[q + o]);
          v[k] = near(A) * a + p1 * b + near(D) * c + near(E) * d;
        }
        const s = 1 / Math.hypot(v[0], v[1], v[2], v[3]), x = v[0] * s, y = v[1] * s, z = v[2] * s, w = v[3] * s, o = i * 16;
        const px = v[4] / 1e4, py = v[5] / 1e4 - p.low + (busy && HANDS.includes(i) ? busy * Math.max(0, Math.sin(t * (i === HANDS[0] ? 17 : 21) + Math.sin(t * 3) * 2)) : 0), pz = v[6] / 1e4;
        const jx = p.joints[i * 3], jy = p.joints[i * 3 + 1] - p.low, jz = p.joints[i * 3 + 2];
        const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y + z * w), r2 = 2 * (x * z - y * w), r4 = 2 * (x * y - z * w), r5 = 1 - 2 * (x * x + z * z), r6 = 2 * (y * z + x * w), r8 = 2 * (x * z + y * w), r9 = 2 * (y * z - x * w), r10 = 1 - 2 * (x * x + y * y);
        out[o] = r0; out[o + 1] = r1; out[o + 2] = r2; out[o + 3] = 0;
        out[o + 4] = r4; out[o + 5] = r5; out[o + 6] = r6; out[o + 7] = 0;
        out[o + 8] = r8; out[o + 9] = r9; out[o + 10] = r10; out[o + 11] = 0;
        out[o + 12] = px - (r0 * jx + r4 * jy + r8 * jz); out[o + 13] = py - (r1 * jx + r5 * jy + r9 * jz); out[o + 14] = pz - (r2 * jx + r6 * jy + r10 * jz); out[o + 15] = 1;
      }
      bones.boneTexture.needsUpdate = true;
    };
    m.step(0);
    return m;
  };
}
// the same turn can be written in two ways: are these two of different kinds?
const turned = (m, a, b) => m[a] * m[b] + m[a + 1] * m[b + 1] + m[a + 2] * m[b + 2] + m[a + 3] * m[b + 3] < 0;
