// Software Mailing: 200 envelopes, one for every ten people on the list. They fly about as a crowd, land
// in the three groups k-means found, or split by who bought.
import { ease, hash, lerp } from "../util.js";
import { THREE, std, many } from "./kit.js";

const N = 200, TALL = 34;   // envelopes, and how many go in one pile
const GROUPS = [[109, -0.86, 0.1, "#f3e6e0"], [52, 0.12, -0.42, "#e79a86"], [39, 0.92, 0.32, "#ffab30"]];
const BUYERS = [[100, -0.55, 0, "#ffab30"], [100, 0.6, 0, "#f3e6e0"]];

// where each envelope lies when the list is split into these groups, and its colour
function piles(groups) {
  const out = [];
  groups.forEach(([n, x, z, colour]) => {
    const count = Math.ceil(n / TALL), c = new THREE.Color(colour);
    for (let k = 0; k < n; k++) {
      const i = out.length, pile = Math.floor(k / TALL), level = k % TALL;
      out.push({ x: x + (hash(i, 1) - 0.5) * 0.05, y: 0.02 + level * 0.041, z: z + (pile - (count - 1) / 2) * 0.4, turn: (hash(i, 2) - 0.5) * 0.35, level: level / TALL, c });
    }
  });
  return out;
}

export function mail() {
  const g = new THREE.Group(), sheet = new THREE.Shape(), fold = new THREE.Shape();
  sheet.moveTo(-0.24, -0.15); sheet.lineTo(0.24, -0.15); sheet.lineTo(0.24, 0.15); sheet.lineTo(-0.24, 0.15); sheet.closePath();
  fold.moveTo(-0.235, 0.148); fold.lineTo(0.235, 0.148); fold.lineTo(0, -0.04); fold.closePath();
  const bodies = many(new THREE.ExtrudeGeometry(sheet, { depth: 0.02, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }).rotateX(-Math.PI / 2), std("#ffffff"), N);
  const flaps = many(new THREE.ExtrudeGeometry(fold, { depth: 0.008, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, 0.026).rotateX(-Math.PI / 2), std("#d9c6be"), N);
  g.add(bodies, flaps);

  const three = piles(GROUPS), two = piles(BUYERS);
  const deal = Array.from({ length: N }, (_, i) => i).sort((a, b) => hash(a, 9) - hash(b, 9));   // buyers come from all three groups
  const o = new THREE.Object3D(), c = new THREE.Color(), up = new Float32Array(N), split = new Float32Array(N);
  let choice;
  return {
    g,
    show(i) { choice = i; },
    tick(t, dt, still) {
      const q = t % 9;
      for (let k = 0; k < N; k++) {
        const a = three[k], b = two[deal[k]];
        const fly = choice === undefined ? !still && q > 4.6 + (1 - a.level) * 0.9 && q < 7.2 + a.level * 0.8 : choice === 0;
        up[k] += ((fly ? 1 : 0) - up[k]) * ease(dt, 2.2 + hash(k, 8) * 1.8, still);
        split[k] += ((choice === 2 ? 1 : 0) - split[k]) * ease(dt, 2.4 + hash(k, 3) * 2, still);
        const u = up[k], w = split[k], arc = Math.sin(Math.PI * w) * 0.9, turn = hash(k, 5) * 6.283 + t * 0.5, r = 0.5 + hash(k, 6);
        o.position.set(lerp(lerp(a.x, b.x, w), Math.cos(turn) * r, u), lerp(lerp(a.y, b.y, w) + arc, 0.5 + hash(k, 7) * 1.6, u), lerp(lerp(a.z, b.z, w), Math.sin(turn) * r, u));
        o.rotation.set(u * Math.sin(t + k) * 0.8, lerp(a.turn, b.turn, w) + u * Math.sin(turn + 1.5) * 2.4, u * Math.cos(t * 0.8 + k) * 0.6);
        o.updateMatrix();
        bodies.setMatrixAt(k, o.matrix);
        flaps.setMatrixAt(k, o.matrix);
        bodies.setColorAt(k, c.copy(a.c).lerp(b.c, w));
        flaps.setColorAt(k, c.multiplyScalar(0.86));
      }
      for (const m of [bodies, flaps]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  };
}
